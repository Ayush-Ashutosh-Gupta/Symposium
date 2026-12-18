import type { AiErrorCode } from "@/lib/ai/messages";

export type ObservationProgress = { percent: number; label: string };

export type FlowFailure = {
  ok: false;
  message: string;
  code?: AiErrorCode;
  retryAfterMs?: number;
};

export type FlowResult<T> = { ok: true; data: T } | FlowFailure;

export type RetryOptions = {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (info: {
    attempt: number;
    nextAttempt: number;
    delayMs: number;
    message: string;
    code?: AiErrorCode;
  }) => void;
};

export const DEFAULT_MAX_ATTEMPTS = 3;
export const DEFAULT_RETRY_DELAY_MS = 700;
export const MAX_RETRY_DELAY_MS = 4000;

/** Clamp a progress value to a whole number from 0 to 100. */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Keeps progress honest. Percent never goes down and the same label at the
 * same percent is not emitted twice. A new label at the same percent (for
 * example a retry note) is allowed.
 */
export function createProgressTracker(
  onProgress?: (update: ObservationProgress) => void,
) {
  let lastPercent = -1;
  let lastLabel = "";
  return {
    report(percent: number, label: string) {
      const next = clampPercent(percent);
      if (next < lastPercent) return lastPercent;
      if (next === lastPercent && label === lastLabel) return lastPercent;
      lastPercent = next;
      lastLabel = label;
      onProgress?.({ percent: next, label });
      return next;
    },
    get percent() {
      return lastPercent;
    },
  };
}

/**
 * True when another automatic try can help. A bad request or missing setup
 * cannot be fixed by a retry. A short rate-limit wait can.
 */
export function isRetryableFailure(result: FlowFailure): boolean {
  const code = result.code;
  if (!code) return false;
  if (code === "bad_request" || code === "not_configured") return false;
  if (code === "rate_limited") return (result.retryAfterMs ?? 0) <= 10_000;
  return true;
}

/**
 * Runs one request with automatic retries on a stall, timeout or failure.
 * Success returns at once. Retryable failures wait a growing delay, with a
 * short extra wait when the server asks for one.
 */
export async function runWithRetry<T>(
  attempt: (attemptNumber: number) => Promise<FlowResult<T>>,
  options: RetryOptions = {},
): Promise<FlowResult<T>> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
  const baseDelay = Math.max(0, options.baseDelayMs ?? DEFAULT_RETRY_DELAY_MS);
  const maxDelay = Math.max(
    baseDelay,
    options.maxDelayMs ?? MAX_RETRY_DELAY_MS,
  );
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let last: FlowResult<T> = {
    ok: false,
    message: "The AI request failed. Nothing was saved. Try again.",
  };
  for (
    let attemptNumber = 1;
    attemptNumber <= maxAttempts;
    attemptNumber += 1
  ) {
    last = await attempt(attemptNumber);
    if (last.ok) return last;
    if (attemptNumber >= maxAttempts || !isRetryableFailure(last)) return last;
    const askedWait = last.retryAfterMs ?? 0;
    const delayMs = Math.min(
      maxDelay,
      Math.max(askedWait, baseDelay * 2 ** (attemptNumber - 1)),
    );
    options.onRetry?.({
      attempt: attemptNumber,
      nextAttempt: attemptNumber + 1,
      delayMs,
      message: last.message,
      code: last.code,
    });
    if (delayMs > 0) await sleep(delayMs);
  }
  return last;
}

/**
 * One-click whole Observation pipeline. It drafts the whole record once
 * (the draft step owns its own automatic retries), then saves it with the
 * caller's save step. A failed draft never starts a save. Progress is
 * mapped so it follows the real work and never repeats a finished step.
 */
export async function runObservationFlow<T>(input: {
  draft: (onProgress: (value: number) => void) => Promise<FlowResult<T>>;
  save: (
    data: T,
    reportStep: (percent: number, label: string) => void,
  ) => Promise<{ ok: boolean; message?: string }>;
  onProgress?: (update: ObservationProgress) => void;
}): Promise<FlowResult<T>> {
  const tracker = createProgressTracker(input.onProgress);
  tracker.report(3, "Starting the Observation");

  let draftResult: FlowResult<T>;
  try {
    draftResult = await input.draft((value) => {
      const bounded = Math.max(0, Math.min(100, value));
      const mapped = 5 + (bounded / 100) * 60;
      tracker.report(
        mapped,
        bounded >= 100 ? "Draft ready" : "Generating the Observation",
      );
    });
  } catch {
    draftResult = {
      ok: false,
      message:
        "Symposium-AI could not be reached. Nothing was saved. Check your connection and try again.",
    };
  }
  if (!draftResult.ok) return draftResult;

  tracker.report(68, "Draft ready");
  let saved: { ok: boolean; message?: string };
  try {
    saved = await input.save(draftResult.data, (percent, label) =>
      tracker.report(percent, label),
    );
  } catch {
    saved = { ok: false, message: "The entry was not saved. Try again." };
  }
  if (!saved.ok) {
    return {
      ok: false,
      message: saved.message ?? "The entry was not saved. Try again.",
    };
  }
  tracker.report(100, "Saved");
  return draftResult;
}
