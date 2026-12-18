/**
 * Pure helpers for the Symposium-AI gateway. No network, no env reads and no
 * server-only imports, so the same code can be unit tested in isolation and
 * reused by the route handler, the gateway and the browser service.
 */

export const DEFAULT_ANONYMOUS_MODEL = "symposium/free";
export const DEFAULT_FALLBACK_MODELS = ["symposium/free"] as const;

export const MAX_SYSTEM_CHARS = 12000;
export const MAX_USER_CHARS = 40000;
export const MAX_MODEL_CHARS = 120;
export const MAX_MODEL_ATTEMPTS_CAP = 8;

export type ChatMessage = { role: "system" | "user"; content: string };

export type GatewayChatRequest = {
  model?: string;
  messages: ChatMessage[];
};

export type ValidatedChatRequest =
  | { ok: true; value: GatewayChatRequest }
  | { ok: false; code: "bad_request"; error: string };

const MODEL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/~-]{0,119}$/;

export function sanitizeModelId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_MODEL_CHARS) return null;
  if (!MODEL_ID_PATTERN.test(trimmed)) return null;
  return trimmed;
}

/**
 * Models that the gateway may try. A `:free` variant or a free router is free
 * by contract. Paid models must never be used without an explicit server
 * config.
 */
export function isFreeChatModel(model: string | null | undefined): boolean {
  if (!model) return false;
  return model.endsWith(":free") || model.endsWith("/free");
}

export function parseModelList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const id = sanitizeModelId(part);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function parsePositiveInt(
  raw: string | undefined | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export type ModelChainInput = {
  requested?: string | null;
  primary?: string | null;
  fallbacks?: string[];
  maxAttempts?: number;
};

/**
 * Build the ordered list of models to try for one request.
 *
 * - A requested free model is tried first (the user's choice).
 * - A stale, unknown or non-free requested model is ignored, not an error.
 * - The cycle repeats (round-robin) up to `maxAttempts` so a transient
 *   provider error can be retried on a different model, then on the primary.
 */
export function buildModelChain(input: ModelChainInput): string[] {
  const maxAttempts = Math.min(
    MAX_MODEL_ATTEMPTS_CAP,
    Math.max(1, input.maxAttempts ?? 4),
  );
  const requested = sanitizeModelId(input.requested);
  const primary = sanitizeModelId(input.primary) ?? DEFAULT_ANONYMOUS_MODEL;
  const configured = [
    primary,
    ...(input.fallbacks ?? []).map((m) => sanitizeModelId(m)).filter(Boolean),
  ] as string[];
  // A requested free model is pinned first; the server chain follows.
  const pinned = requested && isFreeChatModel(requested) ? requested : null;
  const base = uniqueModels(pinned ? [pinned, ...configured] : configured);
  if (!base.length) base.push(DEFAULT_ANONYMOUS_MODEL);
  const chain: string[] = [];
  let index = 0;
  while (chain.length < maxAttempts) {
    const model = base[index % base.length];
    chain.push(model);
    index += 1;
    if (index > maxAttempts * 2 + base.length) break;
  }
  return chain.slice(0, maxAttempts);
}

export function uniqueModels(models: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const model of models) {
    if (seen.has(model)) continue;
    seen.add(model);
    out.push(model);
  }
  return out;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateChatRequest(body: unknown): ValidatedChatRequest {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      code: "bad_request",
      error: "Body must be a JSON object.",
    };
  }
  const allowedKeys = new Set(["messages", "model", "purpose"]);
  for (const key of Object.keys(body)) {
    if (!allowedKeys.has(key)) {
      return {
        ok: false,
        code: "bad_request",
        error: `Unexpected field: ${key.slice(0, 40)}.`,
      };
    }
  }
  if (body.model !== undefined && body.model !== null) {
    if (
      typeof body.model !== "string" ||
      body.model.length > MAX_MODEL_CHARS + 20
    ) {
      return { ok: false, code: "bad_request", error: "Invalid model field." };
    }
  }
  if (body.purpose !== undefined) {
    if (typeof body.purpose !== "string" || body.purpose.length > 60) {
      return {
        ok: false,
        code: "bad_request",
        error: "Invalid purpose field.",
      };
    }
  }
  const rawMessages = body.messages;
  if (
    !Array.isArray(rawMessages) ||
    rawMessages.length < 1 ||
    rawMessages.length > 8
  ) {
    return {
      ok: false,
      code: "bad_request",
      error: "messages must be an array with 1 to 8 entries.",
    };
  }
  const messages: ChatMessage[] = [];
  let systemChars = 0;
  let userChars = 0;
  for (const item of rawMessages) {
    if (!isPlainObject(item)) {
      return {
        ok: false,
        code: "bad_request",
        error: "Each message must be an object.",
      };
    }
    const role = item.role;
    const content = item.content;
    if (role !== "system" && role !== "user") {
      return {
        ok: false,
        code: "bad_request",
        error: "Only system and user messages are allowed.",
      };
    }
    if (typeof content !== "string" || !content.trim()) {
      return {
        ok: false,
        code: "bad_request",
        error: "Each message needs non-empty text content.",
      };
    }
    if (role === "system") {
      systemChars += content.length;
      if (systemChars > MAX_SYSTEM_CHARS) {
        return {
          ok: false,
          code: "bad_request",
          error: `System prompt exceeds ${MAX_SYSTEM_CHARS} characters.`,
        };
      }
    } else {
      userChars += content.length;
      if (userChars > MAX_USER_CHARS) {
        return {
          ok: false,
          code: "bad_request",
          error: `User prompt exceeds ${MAX_USER_CHARS} characters.`,
        };
      }
    }
    messages.push({ role, content });
  }
  if (!messages.some((m) => m.role === "user")) {
    return {
      ok: false,
      code: "bad_request",
      error: "At least one user message is required.",
    };
  }
  const model = sanitizeModelId(body.model) ?? undefined;
  return { ok: true, value: { model, messages } };
}

export type ExtractedReply = {
  text: string;
  finishReason: string;
  resolvedModel: string;
  reasoningChars: number;
};

/** Remove inline reasoning tags that some free models leak into content. */
export function cleanContentText(raw: string): string {
  if (!raw) return "";
  let text = raw.replace(/^\uFEFF/, "");
  text = text.replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, "");
  text = text.replace(/<(think|thinking|reasoning)>[\s\S]*$/i, "");
  text = text.replace(/<\/?(think|thinking|reasoning)>/gi, "");
  return text.trim();
}

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part === "string") {
      parts.push(part);
      continue;
    }
    if (!isPlainObject(part)) continue;
    const type = typeof part.type === "string" ? part.type : "";
    if (
      typeof part.text === "string" &&
      (type === "" ||
        type === "text" ||
        type === "output_text" ||
        type === "input_text")
    ) {
      parts.push(part.text);
    }
  }
  return parts.join("");
}

/** Extract the assistant text from an chat-completion payload. */
export function extractReply(payload: unknown): ExtractedReply | null {
  if (!isPlainObject(payload)) return null;
  const choices = payload.choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0];
  if (!isPlainObject(first)) return null;
  const message = isPlainObject(first.message) ? first.message : null;
  const rawContent = message
    ? contentToText(message.content)
    : typeof first.text === "string"
      ? first.text
      : "";
  const rawReasoning = message
    ? contentToText(message.reasoning_content) ||
      contentToText(message.reasoning)
    : "";
  const reasoningChars =
    rawReasoning.length +
    (typeof message?.reasoning_details !== "undefined"
      ? JSON.stringify(message.reasoning_details).length
      : 0);
  const text = cleanContentText(rawContent);
  const finishReason =
    typeof first.finish_reason === "string" ? first.finish_reason : "";
  const resolvedModel = typeof payload.model === "string" ? payload.model : "";
  return { text, finishReason, resolvedModel, reasoningChars };
}

export type StreamReplyAccumulator = {
  /** Feed one raw chunk from the upstream body. */
  push(chunk: string, onDelta?: (delta: string) => void): void;
  /** Finish the stream and return the full reply, or null when empty. */
  result(): ExtractedReply | null;
};

/**
 * Accumulate a streamed upstream reply (SSE chunks) into one reply.
 * Also accepts a plain JSON body from an upstream that ignores `stream`.
 * Reasoning deltas are counted but never shown. A chunk may split a line or
 * an event in any place, so a text buffer handles incomplete lines.
 */
export function createStreamReplyAccumulator(): StreamReplyAccumulator {
  let raw = "";
  let buffer = "";
  let sawSse = false;
  let content = "";
  let reasoning = "";
  let finishReason = "";
  let resolvedModel = "";

  const handleEvent = (payload: string, onDelta?: (delta: string) => void) => {
    const trimmed = payload.trim();
    if (!trimmed || trimmed === "[DONE]") return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (!isPlainObject(parsed)) return;
    if (typeof parsed.model === "string" && parsed.model) {
      resolvedModel = parsed.model;
    }
    const choices = parsed.choices;
    if (!Array.isArray(choices) || choices.length === 0) return;
    const first = choices[0];
    if (!isPlainObject(first)) return;
    if (typeof first.finish_reason === "string" && first.finish_reason) {
      finishReason = first.finish_reason;
    }
    const delta = isPlainObject(first.delta) ? first.delta : null;
    const message = isPlainObject(first.message) ? first.message : null;
    const part = delta ?? message;
    if (!part) return;
    const textPart = contentToText(part.content);
    if (textPart) {
      content += textPart;
      onDelta?.(textPart);
    } else if (typeof first.text === "string" && first.text) {
      content += first.text;
      onDelta?.(first.text);
    }
    const reasoningPart =
      contentToText(part.reasoning_content) || contentToText(part.reasoning);
    if (reasoningPart) reasoning += reasoningPart;
  };

  const processLine = (line: string, onDelta?: (delta: string) => void) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    sawSse = true;
    handleEvent(trimmed.slice(5), onDelta);
  };

  return {
    push(chunk, onDelta) {
      if (!chunk) return;
      raw += chunk;
      buffer += chunk;
      if (sawSse || buffer.includes("data:")) {
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) processLine(line, onDelta);
      }
    },
    result() {
      if (sawSse || buffer.includes("data:")) {
        if (buffer.trim()) {
          for (const line of buffer.split(/\r?\n/)) processLine(line);
          buffer = "";
        }
        const text = cleanContentText(content);
        if (!text) return null;
        return {
          text,
          finishReason,
          resolvedModel,
          reasoningChars: reasoning.length,
        };
      }
      if (!raw.trim()) return null;
      try {
        return extractReply(JSON.parse(raw));
      } catch {
        return null;
      }
    },
  };
}

/** Parse a Retry-After header (seconds or HTTP date) into milliseconds. */
export function parseRetryAfterMs(
  header: string | null | undefined,
  nowMs: number = Date.now(),
): number {
  if (!header) return 0;
  const trimmed = header.trim();
  if (!trimmed) return 0;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number.parseFloat(trimmed);
    if (!Number.isFinite(seconds)) return 0;
    return Math.min(120_000, Math.max(0, Math.round(seconds * 1000)));
  }
  const when = Date.parse(trimmed);
  if (!Number.isFinite(when)) return 0;
  return Math.min(120_000, Math.max(0, when - nowMs));
}

export type UpstreamErrorInfo = {
  status: number;
  message: string;
  retryAfterMs: number;
  model: string;
  code: string;
  reasoningMandatory: boolean;
  rateLimited: boolean;
  retryable: boolean;
};

/** Normalize an upstream gateway error into a small, log-safe descriptor. */
export function classifyUpstreamError(input: {
  status: number;
  bodyText: string;
  retryAfter?: string | null;
  model: string;
  nowMs?: number;
}): UpstreamErrorInfo {
  const status = input.status;
  const message = extractUpstreamMessage(input.bodyText).slice(0, 300);
  const lower = message.toLowerCase();
  const reasoningMandatory =
    status === 400 &&
    (lower.includes("reasoning is mandatory") ||
      lower.includes("reasoning mandatory") ||
      lower.includes("cannot be disabled"));
  const rateLimited = status === 429;
  const retryable =
    rateLimited || status === 408 || status === 409 || status >= 500;
  let code = "upstream_error";
  if (rateLimited) code = "rate_limited";
  else if (reasoningMandatory) code = "reasoning_mandatory";
  else if (status === 404) code = "model_not_found";
  else if (status === 401 || status === 403) code = "upstream_auth";
  else if (status === 400 || status === 422) code = "upstream_bad_request";
  else if (status === 408) code = "upstream_timeout";
  return {
    status,
    message,
    retryAfterMs: parseRetryAfterMs(input.retryAfter, input.nowMs),
    model: input.model,
    code,
    reasoningMandatory,
    rateLimited,
    retryable,
  };
}

export function extractUpstreamMessage(bodyText: string): string {
  if (!bodyText) return "";
  try {
    const parsed = JSON.parse(bodyText);
    const error = isPlainObject(parsed) ? parsed.error : null;
    if (isPlainObject(error)) {
      if (typeof error.message === "string") return error.message;
      if (typeof error.code === "string") return error.code;
    }
    if (isPlainObject(parsed) && typeof parsed.message === "string") {
      return parsed.message;
    }
  } catch {
    // Not JSON; use the raw text below.
  }
  return bodyText.replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------
// Loose JSON extraction
// ---------------------------------------------------------------------------

function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

export function extractFencedBlocks(text: string): string[] {
  const blocks: string[] = [];
  const fence =
    /```[ \t]*(?:json|jsonc|javascript|js)?[ \t]*\r?\n?([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(text)) !== null) {
    const body = match[1]?.trim();
    if (body) blocks.push(body);
    if (blocks.length >= 6) break;
  }
  return blocks;
}

/**
 * Find every balanced top-level `{...}` slice in `text`. Strings and escapes
 * are respected so braces inside text do not break the scan. If the text ends
 * while an object is still open, the unfinished slice is returned as well.
 */
export function findObjectSlices(text: string, limit = 8): string[] {
  const slices: string[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escape = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") {
      if (depth === 0) start = i;
      depth += 1;
      continue;
    }
    if (ch === "}") {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && start >= 0) {
          slices.push(text.slice(start, i + 1));
          start = -1;
          if (slices.length >= limit) return slices;
        }
      }
    }
  }
  if (depth > 0 && start >= 0 && slices.length < limit) {
    slices.push(text.slice(start));
  }
  return slices;
}

/**
 * Make a JSON candidate parseable: remove comments, duplicate/trailing commas
 * and escape raw control characters inside strings. Valid JSON is unchanged.
 */
export function cleanJsonCandidate(input: string): string {
  // Fast path: most replies are already valid JSON.
  try {
    JSON.parse(input);
    return input;
  } catch {
    // Repair below.
  }

  let out = "";
  let inString = false;
  let escape = false;
  const len = input.length;

  for (let i = 0; i < len; i += 1) {
    const ch = input[i];

    if (inString) {
      if (escape) {
        out += ch;
        escape = false;
        continue;
      }
      if (ch === "\\") {
        out += ch;
        escape = true;
        continue;
      }
      if (ch === '"') {
        out += ch;
        inString = false;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        if (ch === "\n") out += "\\n";
        else if (ch === "\r") out += "\\r";
        else if (ch === "\t") out += "\\t";
        else out += `\\u${code.toString(16).padStart(4, "0")}`;
        continue;
      }
      out += ch;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === "/" && input[i + 1] === "/") {
      while (i < len && input[i] !== "\n") i += 1;
      if (i < len) out += "\n";
      continue;
    }
    if (ch === "/" && input[i + 1] === "*") {
      i += 2;
      while (i < len && !(input[i] === "*" && input[i + 1] === "/")) i += 1;
      i += 1;
      continue;
    }
    if (ch === ",") {
      let j = i + 1;
      while (j < len && /\s/.test(input[j])) j += 1;
      const next = input[j];
      if (next === "}" || next === "]" || next === ",") {
        // Drop the trailing or duplicate comma.
        continue;
      }
      out += ch;
      continue;
    }
    if ((ch === "}" || ch === "]") && out.trimEnd().endsWith(",")) {
      out = out.trimEnd().slice(0, -1);
    }
    out += ch;
  }
  return out;
}

/**
 * Close an object that was cut off mid-stream: finish an open string, drop a
 * dangling key/colon or comma, then close the open containers in reverse order.
 */
export function closeTruncatedJson(raw: string): string {
  let out = raw.trimEnd();
  if (!out) return out;
  const stack: string[] = [];
  let inString = false;
  let escape = false;

  for (let i = 0; i < out.length; i += 1) {
    const ch = out[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if (ch === "}" || ch === "]") stack.pop();
  }

  if (inString) {
    if (escape) out = out.slice(0, -1);
    out += '"';
  }

  // A dangling key (`"k":` or `, "k":`) cannot be completed reliably.
  if (/:\s*$/.test(out)) {
    out = out.replace(/\s*:\s*$/, "");
    out = out.replace(/(?:,\s*)?"(?:[^"\\]|\\.)*"\s*$/, "");
  }
  out = out.replace(/,\s*$/, "");
  out = out.replace(/([{[])\s*$/, "$1");
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    out += stack[i];
  }
  return out;
}

function parseObjectCandidate(
  candidate: string,
): Record<string, unknown> | null {
  for (const variant of dedupeStrings([
    candidate,
    cleanJsonCandidate(candidate),
  ])) {
    try {
      const parsed: unknown = JSON.parse(variant);
      if (isPlainObject(parsed)) return parsed;
    } catch {
      // Try the next variant.
    }
  }
  return null;
}

const MAX_PARSE_INPUT = 200_000;

/**
 * Parse a strict JSON object out of a model reply. Handles fenced blocks,
 * surrounding prose, inline reasoning tags, comments, trailing commas, raw
 * control characters and replies that were cut off near the end.
 */
export function parseJsonObjectLoose(
  raw: string,
): Record<string, unknown> | null {
  if (typeof raw !== "string") return null;
  const cleaned = cleanContentText(raw);
  if (!cleaned || cleaned.length > MAX_PARSE_INPUT) return null;

  const inputs = dedupeStrings([...extractFencedBlocks(cleaned), cleaned]);
  const complete: string[] = [];
  const truncated: string[] = [];

  for (const input of inputs) {
    const slices = findObjectSlices(input);
    for (const slice of slices) {
      const trimmed = slice.trim();
      if (!trimmed) continue;
      if (isBalancedObject(trimmed)) complete.push(trimmed);
      else truncated.push(trimmed);
    }
  }

  for (const candidate of dedupeStrings(complete)) {
    const parsed = parseObjectCandidate(candidate);
    if (parsed) return parsed;
  }

  for (const candidate of dedupeStrings(truncated).slice(0, 4)) {
    const repaired = closeTruncatedJson(candidate);
    const parsed = parseObjectCandidate(repaired);
    if (parsed) return parsed;
  }
  return null;
}

function isBalancedObject(text: string): boolean {
  if (!text.startsWith("{") || !text.endsWith("}")) return false;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i === text.length - 1;
      if (depth < 0) return false;
    }
  }
  return false;
}
