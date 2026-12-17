export const AI_ERROR_CODES = [
  "bad_request",
  "rate_limited",
  "busy",
  "timeout",
  "upstream_error",
  "bad_reply",
  "not_configured",
  "internal_error",
] as const;

export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export type AiFailure = {
  ok: false;
  code: AiErrorCode;
  message: string;
  status?: number;
  retryAfterMs?: number;
};

export const AI_BUSY_MESSAGE =
  "Symposium-AI is busy right now. Try again in a moment.";
export const AI_LIMIT_MESSAGE =
  "Symposium-AI is busy right now (free limit reached). Try again in a few minutes.";
export const AI_TIMEOUT_MESSAGE =
  "Symposium-AI took too long to answer. Try again in a moment.";
export const AI_BAD_REPLY_MESSAGE =
  "The AI reply was not structured data. Nothing was saved.";
export const AI_UNAVAILABLE_MESSAGE =
  "Symposium-AI is not reachable right now. Try again in a moment.";
export const AI_BAD_REQUEST_MESSAGE =
  "The AI request was not valid. Nothing was saved.";

export const AI_ERROR_MESSAGES: Record<AiErrorCode, string> = {
  bad_request: AI_BAD_REQUEST_MESSAGE,
  rate_limited: AI_LIMIT_MESSAGE,
  busy: AI_BUSY_MESSAGE,
  timeout: AI_TIMEOUT_MESSAGE,
  upstream_error: AI_UNAVAILABLE_MESSAGE,
  bad_reply: AI_BAD_REPLY_MESSAGE,
  not_configured: AI_UNAVAILABLE_MESSAGE,
  internal_error: AI_UNAVAILABLE_MESSAGE,
};

export const AI_ERROR_HTTP_STATUS: Record<AiErrorCode, number> = {
  bad_request: 400,
  rate_limited: 429,
  busy: 503,
  timeout: 504,
  upstream_error: 502,
  bad_reply: 502,
  not_configured: 503,
  internal_error: 500,
};

/** Failure codes where a second full draft attempt cannot help. */
export function isTerminalFailureCode(code: AiErrorCode): boolean {
  return (
    code === "rate_limited" ||
    code === "busy" ||
    code === "timeout" ||
    code === "bad_request" ||
    code === "not_configured" ||
    code === "internal_error"
  );
}

export function isAiErrorCode(value: unknown): value is AiErrorCode {
  return (
    typeof value === "string" &&
    (AI_ERROR_CODES as readonly string[]).includes(value)
  );
}
