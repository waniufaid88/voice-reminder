/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function encodePng(width, height, rgba) {
  const header = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const t = Buffer.from(type);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])));
    return Buffer.concat([len, t, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rawRows = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 4);
    row[0] = 0;
    rgba.copy(row, 1, y * width * 4, (y + 1) * width * 4);
    rawRows.push(row);
  }

  const idatData = zlib.deflateSync(Buffer.concat(rawRows), { level: 9 });
  return Buffer.concat([
    header,
    chunk("IHDR", ihdr),
    chunk("IDAT", idatData),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeIco(pngBuffer, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(1, 4); // 1 image

  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry[2] = 0; // palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuffer.length, 8);
  entry.writeUInt32LE(22, 12); // offset after header + 1 entry

  return Buffer.concat([header, entry, pngBuffer]);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Signed distance to a rounded rectangle centered at (cx, cy) with half-extents (hx, hy) and corner radius r
function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const dx = Math.abs(px - cx) - (hx - r);
  const dy = Math.abs(py - cy) - (hy - r);
  const ox = Math.max(dx, 0);
  const oy = Math.max(dy, 0);
  return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(dx, dy), 0) - r;
}

// Distance from point (px, py) to line segment (ax, ay)-(bx, by)
function distSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? clamp((wx * vx + wy * vy) / lenSq, 0, 1) : 0;
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  return Math.hypot(px - projX, py - projY);
}

// Distance to quadratic bezier sampled densely
function distQuadBezier(px, py, x0, y0, x1, y1, x2, y2, steps = 40) {
  let minDist = Infinity;
  let prevX = x0;
  let prevY = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const cx = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
    const cy = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
    const d = distSegment(px, py, prevX, prevY, cx, cy);
    if (d < minDist) minDist = d;
    prevX = cx;
    prevY = cy;
  }
  return minDist;
}

// Distance to cubic bezier sampled densely
function distCubicBezier(px, py, x0, y0, x1, y1, x2, y2, x3, y3, steps = 48) {
  let minDist = Infinity;
  let prevX = x0;
  let prevY = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const cx =
      mt * mt * mt * x0 +
      3 * mt * mt * t * x1 +
      3 * mt * t * t * x2 +
      t * t * t * x3;
    const cy =
      mt * mt * mt * y0 +
      3 * mt * mt * t * y1 +
      3 * mt * t * t * y2 +
      t * t * t * y3;
    const d = distSegment(px, py, prevX, prevY, cx, cy);
    if (d < minDist) minDist = d;
    prevX = cx;
    prevY = cy;
  }
  return minDist;
}

/**
 * Computes signed distance to a crisp outline Bell icon
 * normalized around (0, 0) in [-0.5, 0.5] coordinates.
 */
function distBellOutline(nx, ny, strokeRadius) {
  const ax = Math.abs(nx);

  // 1. Top hanger loop / knob
  const knobDist = Math.abs(Math.hypot(ax, ny + 0.305) - 0.048);

  // 2. Bell dome + flared skirt
  const bodySideDist = distCubicBezier(
    ax,
    ny,
    0.0,
    -0.255,
    0.20,
    -0.255,
    0.20,
    0.02,
    0.325,
    0.155
  );

  // 3. Bottom horizontal lip
  const lipDist = distSegment(ax, ny, 0.0, 0.155, 0.325, 0.155);

  // 4. Bottom clapper arc
  const clapperDist = distQuadBezier(
    ax,
    ny,
    0.0,
    0.278,
    0.095,
    0.278,
    0.105,
    0.162
  );

  const minCurveDist = Math.min(knobDist, bodySideDist, lipDist, clapperDist);
  return minCurveDist - strokeRadius;
}

/**
 * Renders the VoiceReminder PWA icon:
 * - mode "any": Deep Teal Blue rounded-square (#1d7a8f) with crisp white outline bell (transparent outside corners)
 * - mode "maskable": Full-bleed off-white (#fafafc) background with centered Deep Teal Blue rounded-square (#1d7a8f)
 *   sized inside Android's safe zone and crisp white outline bell
 * - mode "badge": Transparent background with crisp white bell silhouette for Android status bar notifications
 */
function renderIcon(size, mode) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.1;

  const topR = 33,
    topG = 132,
    topB = 154;
  const botR = 25,
    botG = 112,
    botB = 132;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const px = x + 0.5;
      const py = y + 0.5;

      if (mode === "badge") {
        const scale = size * 0.92;
        const nx = (px - size / 2) / scale;
        const ny = (py - size / 2) / scale;
        const dBell = distBellOutline(nx, ny, 0.042);
        const alpha = clamp(0.5 - (dBell * scale) / aa, 0, 1);
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = Math.round(alpha * 255);
        continue;
      }

      const isMaskable = mode === "maskable";
      const boxHalf = isMaskable ? size * 0.305 : size * 0.44;
      const boxRadius = isMaskable ? size * 0.145 : size * 0.21;
      const dBox = sdRoundedBox(
        px,
        py,
        size / 2,
        size / 2,
        boxHalf,
        boxHalf,
        boxRadius
      );
      const boxAlpha = clamp(0.5 - dBox / aa, 0, 1);

      const bellScale = boxHalf * 1.48;
      const nx = (px - size / 2) / bellScale;
      const ny = (py - size / 2) / bellScale;
      const strokeRadius = 0.03;
      const dBell = distBellOutline(nx, ny, strokeRadius);
      const bellAlpha =
        clamp(0.5 - (dBell * bellScale) / aa, 0, 1) * boxAlpha;

      const gradT = clamp((py - (size / 2 - boxHalf)) / (boxHalf * 2), 0, 1);
      const pR = topR + (botR - topR) * gradT;
      const pG = topG + (botG - topG) * gradT;
      const pB = topB + (botB - topB) * gradT;

      if (isMaskable) {
        const bgR = 250,
          bgG = 250,
          bgB = 252;
        const r1 = bgR * (1 - boxAlpha) + pR * boxAlpha;
        const g1 = bgG * (1 - boxAlpha) + pG * boxAlpha;
        const b1 = bgB * (1 - boxAlpha) + pB * boxAlpha;

        rgba[idx] = Math.round(r1 * (1 - bellAlpha) + 255 * bellAlpha);
        rgba[idx + 1] = Math.round(g1 * (1 - bellAlpha) + 255 * bellAlpha);
        rgba[idx + 2] = Math.round(b1 * (1 - bellAlpha) + 255 * bellAlpha);
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = Math.round(pR * (1 - bellAlpha) + 255 * bellAlpha);
        rgba[idx + 1] = Math.round(pG * (1 - bellAlpha) + 255 * bellAlpha);
        rgba[idx + 2] = Math.round(pB * (1 - bellAlpha) + 255 * bellAlpha);
        rgba[idx + 3] = Math.round(boxAlpha * 255);
      }
    }
  }

  return encodePng(size, size, rgba);
}

const pubDir = path.join(__dirname, "..", "public");
const appDir = path.join(__dirname, "..", "app");

const icon192 = renderIcon(192, "any");
const icon512 = renderIcon(512, "any");
const maskable192 = renderIcon(192, "maskable");
const maskable512 = renderIcon(512, "maskable");
const badge72 = renderIcon(72, "badge");
const favicon64 = renderIcon(64, "any");
const faviconIco = encodeIco(favicon64, 64);

fs.writeFileSync(path.join(pubDir, "icon-192.png"), icon192);
fs.writeFileSync(path.join(pubDir, "icon-512.png"), icon512);
fs.writeFileSync(path.join(pubDir, "icon-maskable-192.png"), maskable192);
fs.writeFileSync(path.join(pubDir, "icon-maskable-512.png"), maskable512);
fs.writeFileSync(path.join(pubDir, "badge-72.png"), badge72);
fs.writeFileSync(path.join(pubDir, "favicon.ico"), faviconIco);
fs.writeFileSync(path.join(appDir, "favicon.ico"), faviconIco);

console.log("Generated PWA icons successfully:", {
  "icon-192.png": icon192.length,
  "icon-512.png": icon512.length,
  "icon-maskable-192.png": maskable192.length,
  "icon-maskable-512.png": maskable512.length,
  "badge-72.png": badge72.length,
  "favicon.ico": faviconIco.length,
});
