export const AUTH_BACK_BUTTON_CLASS =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white/90 px-3.5 text-xs font-semibold text-zinc-700 shadow-xs backdrop-blur-md hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.1] dark:bg-[#0e1f29]/90 dark:text-slate-200 dark:hover:bg-[#142b38] dark:hover:text-white transition-all cursor-pointer";

export const AUTH_INPUT_CLASS =
  "h-11 rounded-xl border-zinc-200 bg-white pl-10 text-sm text-zinc-900 placeholder:text-zinc-400 focus-visible:border-[#1d7a8f] focus-visible:ring-2 focus-visible:ring-[#1d7a8f]/20 dark:border-slate-700/80 dark:bg-[#08141c] dark:text-white dark:placeholder:text-slate-500 dark:focus-visible:border-[#10b5aa]";

export const AUTH_LABEL_CLASS =
  "text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-slate-200";

export function AuthBrandLogo() {
  return (
    <div className="relative mx-auto flex h-24 w-28 items-center justify-center">
      {/* Main Speech Bubble with Mic */}
      <svg
        viewBox="0 0 120 104"
        className="h-24 w-28 drop-shadow-[0_10px_25px_rgba(16,181,170,0.18)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Dark Teal Speech Bubble */}
        <path
          d="M52 14C29.9086 14 12 29.8939 12 49.5C12 59.3547 16.5293 68.2683 23.8548 74.7141L18.5 89.5L35.4241 82.0637C40.5924 83.9636 46.185 85 52 85C74.0914 85 92 69.1061 92 49.5C92 29.8939 74.0914 14 52 14Z"
          fill="#1b4357"
        />
        {/* White Microphone Icon */}
        <rect x="44" y="29" width="16" height="26" rx="8" fill="#ffffff" />
        <path
          d="M37 48C37 56.2843 43.7157 63 52 63C60.2843 63 67 56.2843 67 48"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <line
          x1="52"
          y1="63"
          x2="52"
          y2="71"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <line
          x1="43"
          y1="71"
          x2="61"
          y2="71"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        {/* Accent Teal Speech Bubble */}
        <path
          d="M90 10C78.9543 10 70 17.835 70 27.5C70 37.165 78.9543 45 90 45C92.8114 45 95.4872 44.4922 97.9158 43.5754L107.5 47.5L104.351 39.2995C107.856 36.1211 110 32.0209 110 27.5C110 17.835 101.046 10 90 10Z"
          fill="#10b5aa"
        />
      </svg>
    </div>
  );
}
