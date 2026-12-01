export type ErrorCategory =
  | "Network Error"
  | "Timeout Error"
  | "Quota / Rate Limit"
  | "Authentication Error"
  | "Permission Error"
  | "Configuration Error"
  | "Validation Error"
  | "Database Error"
  | "Push Notification Error"
  | "Audio / Media Error"
  | "AI Service Error"
  | "Server Error"
  | "Unexpected Error";

export interface ClassifiedError {
  category: ErrorCategory;
  message: string;
  formatted: string;
  rawMessage: string;
}

/**
 * Extracts a clean string message from any unknown thrown value (Error, ConvexError, string, or object).
 */
export function extractErrorMessage(err: unknown): string {
  if (!err) return "Unknown error occurred";
  if (typeof err === "string") return err.trim() || "Unknown error occurred";

  if (typeof err === "object") {
    const obj = err as {
      data?: unknown;
      message?: unknown;
      error?: unknown;
      statusText?: unknown;
    };

    // ConvexError stores payload in .data
    if (typeof obj.data === "string" && obj.data.trim()) {
      return obj.data.trim();
    }
    if (obj.data && typeof obj.data === "object") {
      const dataObj = obj.data as { message?: unknown; error?: unknown };
      if (typeof dataObj.message === "string" && dataObj.message.trim()) {
        return dataObj.message.trim();
      }
      if (typeof dataObj.error === "string" && dataObj.error.trim()) {
        return dataObj.error.trim();
      }
    }

    if (typeof obj.message === "string" && obj.message.trim()) {
      return obj.message.trim();
    }
    if (typeof obj.error === "string" && obj.error.trim()) {
      return obj.error.trim();
    }
    if (typeof obj.statusText === "string" && obj.statusText.trim()) {
      return obj.statusText.trim();
    }
  }

  return String(err);
}

/**
 * Classifies an error so logs and user-facing messages clearly indicate what type of failure occurred.
 */
export function classifyError(err: unknown, context?: string): ClassifiedError {
  const rawMessage = extractErrorMessage(err);
  const lower = rawMessage.toLowerCase();
  const ctxLower = (context || "").toLowerCase();

  let category: ErrorCategory = "Unexpected Error";
  let cleanMessage = rawMessage;

  if (
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("aborterror") ||
    lower.includes("timeouterror") ||
    lower.includes("504")
  ) {
    category = "Timeout Error";
    cleanMessage =
      rawMessage.length < 180
        ? rawMessage
        : "The request took too long to complete. Please try again.";
  } else if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("network error") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("err_network") ||
    lower.includes("load failed") ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  ) {
    category = "Network Error";
    cleanMessage = "Unable to reach the server. Please check your internet connection.";
  } else if (
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("too many") ||
    lower.includes("database i/o") ||
    lower.includes("free plan")
  ) {
    category = "Quota / Rate Limit";
    cleanMessage = rawMessage.includes("429")
      ? "API quota or rate limit exceeded. Please wait a moment and try again."
      : rawMessage;
  } else if (
    lower.includes("api_key_invalid") ||
    lower.includes("invalid api key") ||
    lower.includes("missing api key") ||
    lower.includes("vapid") ||
    lower.includes("next_public_convex_url") ||
    lower.includes("not configured")
  ) {
    category = "Configuration Error";
  } else if (
    lower.includes("unauthorized") ||
    lower.includes("session") ||
    lower.includes("not authenticated") ||
    lower.includes("401")
  ) {
    category = "Authentication Error";
  } else if (
    lower.includes("notallowederror") ||
    lower.includes("permission") ||
    lower.includes("forbidden") ||
    lower.includes("403") ||
    lower.includes("only the creator") ||
    lower.includes("admin") ||
    lower.includes("owner")
  ) {
    category = "Permission Error";
  } else if (
    ctxLower.includes("push") ||
    lower.includes("pushmanager") ||
    lower.includes("registration failed - push service") ||
    lower.includes("service worker") ||
    lower.includes("notification")
  ) {
    category = "Push Notification Error";
  } else if (
    ctxLower.includes("audio") ||
    ctxLower.includes("microphone") ||
    lower.includes("413") ||
    lower.includes("payload too large") ||
    lower.includes("mediarecorder") ||
    lower.includes("notfounderror")
  ) {
    category = "Audio / Media Error";
  } else if (
    lower.includes("validation") ||
    lower.includes("invalid") ||
    lower.includes("required") ||
    lower.includes("must be") ||
    lower.includes("400")
  ) {
    category = "Validation Error";
  } else if (
    ctxLower.includes("ai") ||
    ctxLower.includes("gemini") ||
    ctxLower.includes("groq") ||
    lower.includes("gemini") ||
    lower.includes("groq")
  ) {
    category = "AI Service Error";
  } else if (
    lower.includes("convex") ||
    lower.includes("writeconflict") ||
    lower.includes("document") ||
    lower.includes("database") ||
    ctxLower.includes("save") ||
    ctxLower.includes("delete") ||
    ctxLower.includes("update")
  ) {
    category = "Database Error";
  } else if (lower.includes("500") || lower.includes("502") || lower.includes("503") || lower.includes("server error")) {
    category = "Server Error";
  }

  // Strip noisy Convex stack prefixes if present so the actual reason stands out
  cleanMessage = cleanMessage
    .replace(/^\[CONVEX [^\]]+\]\s*/i, "")
    .replace(/^Server Error\s*Uncaught Error:\s*/i, "")
    .replace(/\s*at handler\s*\([\s\S]*$/m, "")
    .trim();

  if (!cleanMessage) {
    cleanMessage = rawMessage || "An unexpected error occurred.";
  }

  const prefix = context ? `[${category} - ${context}]` : `[${category}]`;
  return {
    category,
    message: cleanMessage,
    formatted: `${prefix} ${cleanMessage}`,
    rawMessage,
  };
}

/**
 * Formats an error into a clear, actionable string with category and context.
 */
export function formatDetailedError(err: unknown, context?: string): string {
  return classifyError(err, context).formatted;
}
