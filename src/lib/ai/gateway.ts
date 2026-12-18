import "server-only";

import {
  aiBaseUrl,
  defaultFallbackModels,
  defaultPrimaryModel,
} from "@/lib/ai/config";
import {
  buildModelChain,
  classifyUpstreamError,
  createStreamReplyAccumulator,
  extractFencedBlocks,
  extractUpstreamMessage,
  parseJsonObjectLoose,
  parseModelList,
  parsePositiveInt,
  sanitizeModelId,
  validateChatRequest,
  type GatewayChatRequest,
  type UpstreamErrorInfo,
} from "@/lib/ai/gateway-pure";
import {
  AI_ERROR_HTTP_STATUS,
  AI_ERROR_MESSAGES,
  type AiErrorCode,
} from "@/lib/ai/messages";

/**
 * Server-only Symposium-AI gateway.
 *
 * Every AI call from the browser goes through POST /api/ai/chat, which calls
 * `runGatewayChat` below. This keeps the upstream endpoint, the optional key
 * pool, wait times and model names on the server. Anonymous free options work
 * without any key. Env tuning (all optional, server-only):
 *
 *   AI_URL               endpoint or base URL (default free Symposium-AI gateway)
 *   AI_KEYS              comma-separated keys; rotate + cool down on 401/403/429
 *   AI_MODEL             primary model (must be free; server default applies)
 *   AI_FALLBACK_MODELS   comma-separated fallbacks (server defaults apply)
 *   AI_MAX_ATTEMPTS      models tried per request, 1..8 (default 4)
 *   AI_TIMEOUT_MS        idle stall timeout per attempt, 3000..30000 (default 20000).
 *                        The timer resets on every streamed chunk, so a long
 *                        reply that keeps streaming stays safe.
 *   AI_TOTAL_BUDGET_MS   whole request deadline, 5000..55000 (default 50000)
 *   AI_MAX_TOKENS        completion budget, 512..6000 (default 3000)
 *   AI_RATE_LIMIT_MAX    requests per client IP per window (default 40)
 *   AI_RATE_WINDOW_MS    rate-limit window, 10000..3600000 (default 60000)
 *   AI_DEBUG             "1" to log detailed per-step events
 */

const MAX_BODY_ATTEMPTS = 8;
const MIN_ATTEMPT_MS = 2000;
const DEFAULT_PRIMARY_MODEL = defaultPrimaryModel();
const DEFAULT_FALLBACKS = defaultFallbackModels().join(",");
const DEFAULT_CHAT_ENDPOINT = `${aiBaseUrl()}/chat/completions`;

export type GatewayConfig = {
  endpoint: string;
  primaryModel: string;
  fallbacks: string[];
  maxAttempts: number;
  attemptTimeoutMs: number;
  totalBudgetMs: number;
  maxTokens: number;
  keys: string[];
  rateLimitMax: number;
  rateWindowMs: number;
  debug: boolean;
};

function resolveEndpoint(raw: string | undefined): string {
  const value = (raw ?? "").trim().replace(/\/+$/, "");
  if (!value) return DEFAULT_CHAT_ENDPOINT;
  if (value.endsWith("/chat/completions")) return value;
  return `${value}/chat/completions`;
}

function parseKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const key = part.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
    if (keys.length >= 8) break;
  }
  return keys;
}

export function readGatewayConfig(
  env: Record<string, string | undefined> = process.env,
): GatewayConfig {
  const primaryCandidate = sanitizeModelId(env.AI_MODEL);
  const primaryModel = primaryCandidate ?? DEFAULT_PRIMARY_MODEL;
  const fallbacks = parseModelList(env.AI_FALLBACK_MODELS ?? DEFAULT_FALLBACKS);
  return {
    endpoint: resolveEndpoint(env.AI_URL),
    primaryModel,
    fallbacks,
    maxAttempts: parsePositiveInt(env.AI_MAX_ATTEMPTS, 4, 1, 8),
    attemptTimeoutMs: parsePositiveInt(
      env.AI_TIMEOUT_MS,
      20_000,
      3_000,
      30_000,
    ),
    totalBudgetMs: parsePositiveInt(
      env.AI_TOTAL_BUDGET_MS,
      50_000,
      5_000,
      55_000,
    ),
    maxTokens: parsePositiveInt(env.AI_MAX_TOKENS, 3_000, 512, 6_000),
    keys: parseKeys(env.AI_KEYS),
    rateLimitMax: parsePositiveInt(env.AI_RATE_LIMIT_MAX, 40, 1, 1000),
    rateWindowMs: parsePositiveInt(
      env.AI_RATE_WINDOW_MS,
      60_000,
      10_000,
      3_600_000,
    ),
    debug: env.AI_DEBUG === "1" || env.AI_DEBUG === "true",
  };
}

// ---------------------------------------------------------------------------
// Structured logs (no keys, no prompts, no endpoint in log lines)
// ---------------------------------------------------------------------------

type LogValue = string | number | boolean | null | undefined;

function logEvent(
  level: "info" | "warn" | "error",
  event: string,
  fields: Record<string, LogValue>,
  alwaysLog = false,
  debug = true,
): void {
  if (!alwaysLog && !debug) return;
  const line: Record<string, unknown> = {
    ts: new Date().toISOString(),
    scope: "symposium-ai",
    event,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) line[key] = value;
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(line);
  } catch {
    serialized = JSON.stringify({ ts: line.ts, scope: "symposium-ai", event });
  }
  if (level === "error") console.error(serialized);
  else if (level === "warn") console.warn(serialized);
  else console.log(serialized);
}

export function newRequestId(): string {
  try {
    const id = globalThis.crypto?.randomUUID?.();
    if (id) return `ai_${id.replace(/-/g, "").slice(0, 20)}`;
  } catch {
    // Fall through to the random id below.
  }
  return `ai_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

// ---------------------------------------------------------------------------
// In-memory rate limiter (best effort per serverless instance)
// ---------------------------------------------------------------------------

type RateBucket = { count: number; resetAt: number };
const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(
  clientId: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now(),
): { allowed: boolean; retryAfterMs: number; remaining: number } {
  if (rateBuckets.size > 10_000) {
    for (const [key, bucket] of rateBuckets) {
      if (bucket.resetAt <= nowMs) rateBuckets.delete(key);
    }
    if (rateBuckets.size > 10_000) rateBuckets.clear();
  }
  const bucket = rateBuckets.get(clientId);
  if (!bucket || bucket.resetAt <= nowMs) {
    rateBuckets.set(clientId, { count: 1, resetAt: nowMs + windowMs });
    return { allowed: true, retryAfterMs: 0, remaining: limit - 1 };
  }
  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterMs: Math.max(0, bucket.resetAt - nowMs),
      remaining: 0,
    };
  }
  bucket.count += 1;
  return {
    allowed: true,
    retryAfterMs: 0,
    remaining: Math.max(0, limit - bucket.count),
  };
}

/** Test helper: clear the per-process rate limiter buckets. */
export function resetRateLimiter(): void {
  rateBuckets.clear();
}

// ---------------------------------------------------------------------------
// Key pool (optional) with cooldown
// ---------------------------------------------------------------------------

const keyCooldownUntil = new Map<string, number>();

function keySlot(key: string, index: number): string {
  // Do not keep the raw key in a map key; a small non-crypto hash is enough
  // to distinguish slots for cooldown bookkeeping.
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return `${index}:${(hash >>> 0).toString(16)}`;
}

function pickKey(
  keys: string[],
  nowMs: number,
): { key: string | null; slot: string | null } {
  for (let i = 0; i < keys.length; i += 1) {
    const slot = keySlot(keys[i], i);
    const until = keyCooldownUntil.get(slot) ?? 0;
    if (until <= nowMs) return { key: keys[i], slot };
  }
  return { key: null, slot: null };
}

function coolDownKey(slot: string | null, ms: number, nowMs: number): void {
  if (!slot || ms <= 0) return;
  keyCooldownUntil.set(slot, nowMs + Math.min(ms, 10 * 60_000));
  if (keyCooldownUntil.size > 100) {
    for (const [key, until] of keyCooldownUntil) {
      if (until <= nowMs) keyCooldownUntil.delete(key);
    }
  }
}

/** Test helper: clear key cooldowns. */
export function resetKeyCooldowns(): void {
  keyCooldownUntil.clear();
}

// ---------------------------------------------------------------------------
// Attempts
// ---------------------------------------------------------------------------

type AttemptOutcome =
  | "success"
  | "timeout"
  | "rate_limited"
  | "reasoning_mandatory"
  | "bad_reply"
  | "upstream"
  | "network";

export type AttemptLog = {
  index: number;
  model: string;
  outcome: AttemptOutcome;
  durationMs: number;
  status?: number;
  finishReason?: string;
  contentChars?: number;
  reasoningChars?: number;
  errorCode?: string;
  retryable?: boolean;
  retryAfterMs?: number;
  keyed: boolean;
  detail?: string;
};

export type GatewaySuccess = {
  ok: true;
  data: Record<string, unknown>;
  requestId: string;
  model: string;
  attempts: AttemptLog[];
  durationMs: number;
};

export type GatewayFailure = {
  ok: false;
  code: AiErrorCode;
  status: number;
  requestId: string;
  retryAfterMs?: number;
  attempts: AttemptLog[];
  durationMs: number;
};

export type GatewayResult = GatewaySuccess | GatewayFailure;

function buildUpstreamBody(
  model: string,
  request: GatewayChatRequest,
  maxTokens: number,
): string {
  return JSON.stringify({
    model,
    messages: request.messages,
    // Stream the reply so the stall timer resets on every chunk. A long
    // answer that keeps streaming keeps its full deadline.
    stream: true,
    max_tokens: maxTokens,
    // Free reasoning models otherwise spend the token budget thinking and
    // return truncated or empty content. Models that require reasoning
    // reject this with HTTP 400; the loop skips those models.
    reasoning: { enabled: false },
  });
}

function summarizeAttempts(attempts: AttemptLog[]): string {
  return attempts
    .map(
      (a) =>
        `#${a.index}:${a.outcome}${a.status ? `/${a.status}` : ""}@${a.durationMs}ms`,
    )
    .join(", ");
}

/**
 * Run one chat request through the gateway with a model chain, per-attempt
 * timeout, whole-request deadline, optional key rotation and retries.
 */
export async function runGatewayChat(input: {
  rawBody: unknown;
  clientId: string;
  requestId?: string;
  config?: GatewayConfig;
  now?: () => number;
  /** "text" returns plain text for the helper chat; "json" parses an object. */
  mode?: "json" | "text";
  /** Called with each streamed text delta when the upstream streams. */
  onDelta?: (delta: string) => void;
  /** Called before a fresh model attempt clears earlier streamed text. */
  onReset?: () => void;
}): Promise<GatewayResult> {
  const config = input.config ?? readGatewayConfig();
  const mode = input.mode ?? "json";
  const now = input.now ?? Date.now;
  const requestId = input.requestId ?? newRequestId();
  const startedAt = now();
  const attempts: AttemptLog[] = [];
  const log = (
    level: "info" | "warn" | "error",
    event: string,
    fields: Record<string, LogValue>,
    always = false,
  ) => logEvent(level, event, fields, always, config.debug);

  log(
    "info",
    "request.start",
    {
      requestId,
      client: input.clientId.slice(0, 64),
      keysConfigured: config.keys.length,
      maxAttempts: config.maxAttempts,
      budgetMs: config.totalBudgetMs,
      attemptTimeoutMs: config.attemptTimeoutMs,
    },
    true,
  );

  // 1. Validate the body before spending rate limit or upstream time.
  const validated = validateChatRequest(input.rawBody);
  if (!validated.ok) {
    log(
      "warn",
      "request.invalid",
      {
        requestId,
        error: validated.error,
        durationMs: now() - startedAt,
      },
      true,
    );
    return {
      ok: false,
      code: "bad_request",
      status: AI_ERROR_HTTP_STATUS.bad_request,
      requestId,
      attempts,
      durationMs: now() - startedAt,
    };
  }
  const request = validated.value;

  // 2. Rate limit per client.
  const rate = checkRateLimit(
    input.clientId,
    config.rateLimitMax,
    config.rateWindowMs,
    startedAt,
  );
  if (!rate.allowed) {
    log(
      "warn",
      "request.rate_limited",
      {
        requestId,
        retryAfterMs: rate.retryAfterMs,
      },
      true,
    );
    return {
      ok: false,
      code: "rate_limited",
      status: AI_ERROR_HTTP_STATUS.rate_limited,
      requestId,
      retryAfterMs: rate.retryAfterMs,
      attempts,
      durationMs: now() - startedAt,
    };
  }

  // 3. Build the model chain. Requested models that are unknown or not free
  // are ignored, not an error: the configured free chain is used instead.
  const chain = buildModelChain({
    requested: request.model,
    primary: config.primaryModel,
    fallbacks: config.fallbacks,
    maxAttempts: Math.min(config.maxAttempts, MAX_BODY_ATTEMPTS),
  });
  log("info", "request.plan", {
    requestId,
    messageCount: request.messages.length,
    systemChars: request.messages
      .filter((m) => m.role === "system")
      .reduce((sum, m) => sum + m.content.length, 0),
    userChars: request.messages
      .filter((m) => m.role === "user")
      .reduce((sum, m) => sum + m.content.length, 0),
  });

  const deadline = startedAt + config.totalBudgetMs;
  let sawRateLimit = false;
  let maxRetryAfterMs = 0;
  let lastFailureCode: AiErrorCode = "timeout";
  let lastFailureFactor: "timeout" | "rate" | "other" = "timeout";
  let deadlineHit = false;

  for (let index = 0; index < chain.length; index += 1) {
    const remaining = deadline - now();
    if (remaining < MIN_ATTEMPT_MS) {
      deadlineHit = true;
      log(
        "warn",
        "budget.exhausted",
        {
          requestId,
          index,
          remainingMs: remaining,
          attempts: summarizeAttempts(attempts),
        },
        true,
      );
      break;
    }
    const model = chain[index];
    if (mode === "text" && index > 0) input.onReset?.();
    const timeoutMs = Math.min(config.attemptTimeoutMs, remaining);
    const { key, slot } = pickKey(config.keys, now());
    const attemptStarted = now();
    const controller = new AbortController();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // Idle stall timer: it resets on response headers and on every streamed
    // chunk. Nothing for timeoutMs means the attempt is stalled and aborts.
    const armTimer = () => {
      if (timedOut) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
    };
    armTimer();

    let response: Response | null = null;
    let bodyText = "";
    let fetchError: unknown = null;
    const accumulator = createStreamReplyAccumulator();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream, application/json",
    };
    if (key) headers.Authorization = `Bearer ${key}`;

    try {
      response = await fetch(config.endpoint, {
        method: "POST",
        headers,
        body: buildUpstreamBody(model, request, config.maxTokens),
        signal: controller.signal,
        cache: "no-store",
      });
      armTimer();
      if (!response.ok) {
        bodyText = await response.text();
      } else if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          if (chunk.value?.byteLength) {
            armTimer();
            accumulator.push(
              decoder.decode(chunk.value, { stream: true }),
              mode === "text" ? input.onDelta : undefined,
            );
          }
        }
        accumulator.push(
          decoder.decode(),
          mode === "text" ? input.onDelta : undefined,
        );
      } else {
        accumulator.push(
          await response.text(),
          mode === "text" ? input.onDelta : undefined,
        );
      }
    } catch (error) {
      fetchError = error;
    } finally {
      if (timer) clearTimeout(timer);
    }

    const durationMs = now() - attemptStarted;

    if (!response || (fetchError && response.ok)) {
      const isTimeout =
        timedOut ||
        (fetchError instanceof Error &&
          (fetchError.name === "TimeoutError" ||
            fetchError.name === "AbortError"));
      const attempt: AttemptLog = {
        index,
        model,
        outcome: isTimeout ? "timeout" : "network",
        durationMs,
        timeoutMs,
        keyed: Boolean(key),
        detail:
          fetchError instanceof Error
            ? `${fetchError.name}: ${fetchError.message}`.slice(0, 160)
            : "no response",
      } as AttemptLog;
      attempts.push(attempt);
      // A real timeout keeps its code. A network/DNS/TLS failure is an
      // upstream error, not a slow model, so the next model still gets a try.
      lastFailureCode = isTimeout ? "timeout" : "upstream_error";
      lastFailureFactor = isTimeout ? "timeout" : "other";
      log(
        "warn",
        "attempt.failed",
        {
          requestId,
          index,
          outcome: attempt.outcome,
          durationMs,
          timeoutMs,
          keyed: Boolean(key),
          detail: attempt.detail,
        },
        true,
      );
      continue;
    }

    const status = response.status;

    if (!response.ok) {
      const info: UpstreamErrorInfo = classifyUpstreamError({
        status,
        bodyText,
        retryAfter: response.headers.get("retry-after"),
        model,
        nowMs: now(),
      });
      const outcome: AttemptOutcome =
        status === 429
          ? "rate_limited"
          : info.reasoningMandatory
            ? "reasoning_mandatory"
            : "upstream";

      if (key && (status === 429 || status === 401 || status === 403)) {
        coolDownKey(
          slot,
          status === 429 ? Math.max(info.retryAfterMs, 60_000) : 10 * 60_000,
          now(),
        );
      }

      if (status === 429) {
        sawRateLimit = true;
        maxRetryAfterMs = Math.max(maxRetryAfterMs, info.retryAfterMs);
      }

      const attempt: AttemptLog = {
        index,
        model,
        outcome,
        durationMs,
        status,
        errorCode: info.code,
        retryable: info.retryable,
        retryAfterMs: info.retryAfterMs || undefined,
        keyed: Boolean(key),
        detail: info.message,
      };
      attempts.push(attempt);
      log(
        "warn",
        "attempt.failed",
        {
          requestId,
          index,
          outcome,
          status,
          durationMs,
          errorCode: info.code,
          retryable: info.retryable,
          retryAfterMs: info.retryAfterMs || undefined,
          keyed: Boolean(key),
          detail: info.message,
        },
        true,
      );

      lastFailureCode =
        outcome === "rate_limited"
          ? "rate_limited"
          : info.reasoningMandatory
            ? "upstream_error"
            : status === 408
              ? "timeout"
              : "upstream_error";
      lastFailureFactor =
        outcome === "rate_limited"
          ? "rate"
          : status === 408
            ? "timeout"
            : "other";

      // A gateway-level 429 with a long wait means further attempts will not
      // help inside this request's budget; return the free-limit message.
      if (status === 429 && info.retryAfterMs > Math.max(0, deadline - now())) {
        log(
          "warn",
          "attempt.stop_rate_limited",
          {
            requestId,
            retryAfterMs: info.retryAfterMs,
            remainingMs: Math.max(0, deadline - now()),
          },
          true,
        );
        break;
      }
      continue;
    }

    // 2xx: take the accumulated streamed reply (or plain JSON body).
    const reply = accumulator.result();
    if (!reply) {
      const payloadError = bodyText ? extractUpstreamMessage(bodyText) : "";
      const attempt: AttemptLog = {
        index,
        model,
        outcome: "bad_reply",
        durationMs,
        status,
        errorCode: "empty_response",
        retryable: true,
        keyed: Boolean(key),
        detail: (payloadError || "no choices in response").slice(0, 160),
      };
      attempts.push(attempt);
      log(
        "warn",
        "attempt.failed",
        {
          requestId,
          index,
          outcome: attempt.outcome,
          status,
          durationMs,
          errorCode: attempt.errorCode,
          keyed: Boolean(key),
          detail: attempt.detail,
        },
        true,
      );
      lastFailureCode = "bad_reply";
      lastFailureFactor = "other";
      continue;
    }

    const baseAttempt = {
      index,
      model,
      durationMs,
      status,
      finishReason: reply.finishReason || undefined,
      contentChars: reply.text.length,
      reasoningChars: reply.reasoningChars || undefined,
      keyed: Boolean(key),
    };

    if (!reply.text) {
      const attempt: AttemptLog = {
        ...baseAttempt,
        outcome: "bad_reply",
        errorCode: "empty_content",
        retryable: true,
        detail: `empty content (finish=${reply.finishReason || "none"})`,
      };
      attempts.push(attempt);
      log(
        "warn",
        "attempt.failed",
        {
          requestId,
          index,
          outcome: attempt.outcome,
          status,
          durationMs,
          finishReason: reply.finishReason || undefined,
          contentChars: 0,
          reasoningChars: reply.reasoningChars || undefined,
          errorCode: attempt.errorCode,
          keyed: Boolean(key),
        },
        true,
      );
      lastFailureCode = "bad_reply";
      lastFailureFactor = "other";
      continue;
    }

    let parsed: Record<string, unknown> | null = null;
    if (mode === "text") {
      parsed = { text: reply.text };
    } else {
      parsed = parseJsonObjectLoose(reply.text);
    }
    if (!parsed) {
      const head = reply.text.slice(0, 80).replace(/\s+/g, " ");
      const fenced = extractFencedBlocks(reply.text).length;
      const attempt: AttemptLog = {
        ...baseAttempt,
        outcome: "bad_reply",
        errorCode:
          mode === "text"
            ? "empty_content"
            : reply.finishReason === "length"
              ? "truncated_json"
              : "unparseable_json",
        retryable: true,
        detail:
          mode === "text"
            ? "empty text reply"
            : `json parse failed (finish=${reply.finishReason || "none"}, fenced=${fenced}, head=${head})`,
      };
      attempts.push(attempt);
      log(
        "warn",
        "attempt.failed",
        {
          requestId,
          index,
          outcome: attempt.outcome,
          status,
          durationMs,
          finishReason: reply.finishReason || undefined,
          contentChars: reply.text.length,
          reasoningChars: reply.reasoningChars || undefined,
          errorCode: attempt.errorCode,
          keyed: Boolean(key),
          detail: attempt.detail,
        },
        true,
      );
      lastFailureCode = "bad_reply";
      lastFailureFactor = "other";
      continue;
    }

    attempts.push({ ...baseAttempt, outcome: "success" });
    const totalMs = now() - startedAt;
    log(
      "info",
      "request.success",
      {
        requestId,
        finishReason: reply.finishReason || undefined,
        attempts: attempts.length,
        durationMs: totalMs,
        contentChars: reply.text.length,
        reasoningChars: reply.reasoningChars || undefined,
        keyed: Boolean(key),
      },
      true,
    );
    return {
      ok: true,
      data: parsed,
      requestId,
      model,
      attempts,
      durationMs: totalMs,
    };
  }

  // 4. No attempt succeeded. Keep the final code useful for retry gating.
  let code: AiErrorCode;
  const onlyRateLimits =
    sawRateLimit &&
    attempts.length > 0 &&
    attempts.every((a) => a.outcome === "rate_limited");

  if (onlyRateLimits) code = "rate_limited";
  else if (sawRateLimit && lastFailureFactor === "timeout")
    code = "rate_limited";
  else if (deadlineHit && lastFailureFactor === "timeout") code = "timeout";
  else if (
    lastFailureCode === "bad_reply" ||
    lastFailureCode === "upstream_error"
  ) {
    code =
      deadlineHit && lastFailureFactor === "timeout"
        ? "timeout"
        : lastFailureCode;
  } else code = lastFailureCode;

  const status =
    code === "rate_limited"
      ? AI_ERROR_HTTP_STATUS.rate_limited
      : AI_ERROR_HTTP_STATUS[code];
  const totalMs = now() - startedAt;
  log(
    "error",
    "request.failed",
    {
      requestId,
      code,
      status,
      sawRateLimit,
      maxRetryAfterMs: maxRetryAfterMs || undefined,
      attempts: attempts.length,
      summary: summarizeAttempts(attempts),
      durationMs: totalMs,
    },
    true,
  );
  return {
    ok: false,
    code,
    status,
    requestId,
    retryAfterMs:
      code === "rate_limited" && maxRetryAfterMs > 0
        ? maxRetryAfterMs
        : undefined,
    attempts,
    durationMs: totalMs,
  };
}

/** Public, log-safe error message for a failed gateway result. */
export function gatewayFailureMessage(code: AiErrorCode): string {
  return AI_ERROR_MESSAGES[code] ?? AI_ERROR_MESSAGES.internal_error;
}
