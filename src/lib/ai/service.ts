import { z } from "zod";
import {
  AI_BAD_REPLY_MESSAGE,
  AI_BUSY_MESSAGE,
  AI_ERROR_MESSAGES,
  isAiErrorCode,
  isTerminalFailureCode,
  type AiErrorCode,
} from "@/lib/ai/messages";
import {
  comparisonDraftSchema,
  observationDraftSchema,
  stage1DraftSchema,
  stage2DraftSchema,
  type ComparisonDraft,
  type ObservationDraft,
  type Stage1Draft,
  type Stage2Draft,
} from "@/lib/ai/schemas";
import {
  cleanComparison,
  comparisonCompletenessError,
  type Comparison,
} from "@/lib/entities/comparison";
import { runWithRetry, type RetryOptions } from "@/lib/ai/observation-flow";
import {
  buildFinalReviewPrompt,
  buildPreRevealPrompt,
  guardPreRevealMessage,
  makeGuideReview,
  type GuideWork,
} from "@/lib/guide/guide";
import type { GuidePersona } from "@/lib/guide/personas";
import type { GuideReview } from "@/lib/entities/guide-review";

export {
  comparisonDraftSchema,
  stage1DraftSchema,
  stage2DraftSchema,
  observationDraftSchema,
  type ComparisonDraft,
  type ObservationDraft,
  type Stage1Draft,
  type Stage2Draft,
};

/**
 * Symposium-AI browser service (ADR 0011).
 *
 * Every AI call goes through the same-origin route POST /api/ai/chat. The
 * route (server-only gateway) owns the upstream endpoint, optional keys,
 * model chain, retries, rate limit and logs. The user never sees an
 * endpoint, a model id, a key, a wait time or a retry count. If a reply does
 * not match the schema, the draft fails and nothing is saved.
 *
 * A failure carries a machine code so callers can stop cascading retries on
 * timeout, rate limit or busy answers instead of spending another full call.
 */

export { AI_BUSY_MESSAGE };

const AI_CHAT_ROUTE = "/api/ai/chat";
// Slightly above the gateway's 50s whole-request deadline so a normal
// server-side timeout answer arrives before the browser aborts.
const AI_CLIENT_TIMEOUT_MS = 57_000;

export type AiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      message: string;
      code?: AiErrorCode;
      retryAfterMs?: number;
    };

export type AskJson = (
  system: string,
  user: string,
  model?: string,
) => Promise<AiResult<unknown>>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** True when a failed call must not be repeated right away. */
function isTerminalResult(result: AiResult<unknown>): boolean {
  return !result.ok && !!result.code && isTerminalFailureCode(result.code);
}

function cleanSources(stage2: Stage2Draft): Stage2Draft {
  const sources = stage2.sources.filter((s) => {
    try {
      const u = new URL(s.url);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  });
  return { ...stage2, sources };
}

function cleanDraftTags(tags: string[]): string[] {
  return Array.from(
    new Set(
      tags
        .map((tag) => tag.trim().toLowerCase())
        .filter(
          (tag) => tag.length > 0 && !/\s/.test(tag) && !tag.startsWith("#"),
        )
        .map((tag) => tag.slice(0, 40)),
    ),
  ).slice(0, 12);
}

function emptySelfStringDraft() {
  return { title: "", interpretation: "" };
}

/** One AI-suggested related entry: an exact title, plus what the two share. */
export type RelatedSuggestion = { title: string; shared: string };

function cleanRelatedSuggestions(
  items: { title: string; shared?: string }[],
): RelatedSuggestion[] {
  return items
    .map((item) => ({
      title: item.title.trim(),
      shared: (item.shared ?? "").trim(),
    }))
    .filter((item) => item.title.length > 0)
    .slice(0, 8);
}

function isComplete(stage2: Stage2Draft): boolean {
  return stage2.explanation.trim().length >= 40;
}

const STAGE2_MISSING =
  "Stage 2 came back empty. Nothing was saved. Try the generation again.";

/** One call makes the whole Observation: Stage 1 and Stage 2 together. */
function isStage1Complete(stage1: Stage1Draft): boolean {
  return (
    stage1.hook.trim().length > 0 ||
    stage1.centralQuestion.trim().length > 0 ||
    stage1.initialUnderstanding.trim().length > 0
  );
}

/** One AI request with automatic retries on stalls and failures. */
async function askJsonResilient(
  system: string,
  user: string,
  model: string | undefined,
  askImpl: AskJson,
  retry?: RetryOptions,
): Promise<AiResult<unknown>> {
  return runWithRetry(() => askImpl(system, user, model), retry) as Promise<
    AiResult<unknown>
  >;
}

/** One attempt at the whole Observation, reporting progress 0-100. */
async function draftObservationOnce(
  input: {
    title: string;
    note?: string;
    relatedTitles?: string[];
    context?: string;
    model?: string;
    onProgress?: (value: number) => void;
  },
  askImpl: AskJson = askJson,
  retry?: RetryOptions,
): Promise<AiResult<ObservationDraft>> {
  const progress = input.onProgress;
  const note = (input.note ?? "").trim();
  const related = (input.relatedTitles ?? [])
    .map((title) => title.trim())
    .filter(Boolean)
    .slice(0, 40);
  const userText = `Topic: ${input.title}${note ? `\nNote: ${note}` : ""}${contextBlock(input.context)}${related.length ? `\nExisting related entries in this workspace (use exact titles): ${related.join(" | ")}` : ""}`;
  const startedAt = Date.now();
  progress?.(15);
  const result = await askJsonResilient(
    systemPromptForObservation(),
    userText,
    input.model,
    askImpl,
    retry,
  );
  progress?.(50);
  // Each request above already retried itself on a stall or failure. If it
  // still failed, stop with the plain message instead of repeating the step.
  if (!result.ok) {
    return result;
  }
  {
    const parsed = observationDraftSchema.safeParse(result.data);
    if (
      parsed.success &&
      isStage1Complete(parsed.data.stage1) &&
      isComplete(parsed.data.stage2)
    ) {
      progress?.(100);
      return {
        ok: true,
        data: {
          stage1: parsed.data.stage1,
          stage2: cleanSources(parsed.data.stage2),
          tags: cleanDraftTags(parsed.data.tags),
          summary: parsed.data.summary,
          selfString: parsed.data.selfString.title.trim()
            ? parsed.data.selfString
            : emptySelfStringDraft(),
          relatedTitles: cleanRelatedSuggestions(parsed.data.relatedTitles),
        },
      };
    }
  }
  // The fallback steps each make their own server call. Only start them
  // while enough of the browser deadline is left to finish them.
  if (Date.now() - startedAt > 25_000) {
    return {
      ok: false,
      message:
        "The AI reply did not match the expected fields. Nothing was saved.",
    };
  }
  progress?.(55);
  const [s1, extrasDraft] = await Promise.all([
    draftStage1(input.title, input.context, input.model, askImpl, retry),
    draftObservationExtras(
      { ...input, context: input.context },
      askImpl,
      retry,
    ),
  ]);
  progress?.(70);
  if (isTerminalResult(s1)) return s1 as AiResult<ObservationDraft>;
  if (isTerminalResult(extrasDraft)) {
    return extrasDraft as AiResult<ObservationDraft>;
  }
  let s2 = await draftStage2(
    input.title,
    input.context,
    input.model,
    askImpl,
    retry,
  );
  progress?.(82);
  if (isTerminalResult(s2)) return s2 as AiResult<ObservationDraft>;
  if (s2.ok && !isComplete(s2.data)) {
    progress?.(86);
    s2 = await draftStage2(
      input.title,
      input.context,
      input.model,
      askImpl,
      retry,
    );
    progress?.(90);
  }
  const extras = extrasDraft.ok
    ? extrasDraft.data
    : {
        tags: [],
        summary: "",
        selfString: emptySelfStringDraft(),
        relatedTitles: [] as RelatedSuggestion[],
      };
  if (s1.ok && isStage1Complete(s1.data) && s2.ok && isComplete(s2.data)) {
    progress?.(100);
    return {
      ok: true,
      data: {
        stage1: s1.data,
        stage2: cleanSources(s2.data),
        ...extras,
      },
    };
  }
  if (s1.ok)
    return {
      ok: false,
      message: `Stage 1 was made, but ${STAGE2_MISSING}`,
    };
  return {
    ok: false,
    message:
      "The AI reply did not match the expected fields. Nothing was saved.",
  };
}

export async function draftObservation(input: {
  title: string;
  note?: string;
  relatedTitles?: string[];
  context?: string;
  model?: string;
  onProgress?: (value: number) => void;
  /** Test hook: replaces the browser transport. */
  ask?: AskJson;
  /** Test hook: retry timing and attempt count. */
  retry?: RetryOptions;
}): Promise<AiResult<ObservationDraft>> {
  input.onProgress?.(5);
  const result = await draftObservationOnce(
    input,
    input.ask ?? askJson,
    input.retry,
  );
  if (result.ok) input.onProgress?.(100);
  return result;
}

async function draftObservationExtras(
  input: {
    title: string;
    note?: string;
    relatedTitles?: string[];
    context?: string;
    model?: string;
  },
  askImpl: AskJson = askJson,
  retry?: RetryOptions,
): Promise<
  AiResult<{
    tags: string[];
    summary: string;
    selfString: { title: string; interpretation: string };
    relatedTitles: RelatedSuggestion[];
  }>
> {
  const related = (input.relatedTitles ?? [])
    .map((title) => title.trim())
    .filter(Boolean)
    .slice(0, 40);
  const result = await askJsonResilient(
    `Suggest tags and connections for one Observation. ${JSON_RULES} Keys: tags (3 to 5 short lowercase single words from the topic, no spaces), summary (1 sentence), selfString ({title, interpretation}; one tentative personal connection, editable), relatedTitles (exact titles from the list only with a shared claim, or []). Link only when the entries truly share a tag, a word in both texts, a source, or a Connection. Quote the shared word inside double quotes in the shared field. If unsure, leave relatedTitles empty.`,
    `Topic: ${input.title}${input.note ? `\nNote: ${input.note}` : ""}${contextBlock(input.context)}${related.length ? `\nExisting entries: ${related.join(" | ")}` : ""}`,
    input.model,
    askImpl,
    retry,
  );
  if (!result.ok) return result;
  const parsed = observationDraftSchema.safeParse(result.data);
  if (!parsed.success)
    return {
      ok: false,
      message:
        "The AI reply did not match the expected fields. Nothing was saved.",
    };
  return {
    ok: true,
    data: {
      tags: cleanDraftTags(parsed.data.tags),
      summary: parsed.data.summary,
      selfString: parsed.data.selfString.title.trim()
        ? parsed.data.selfString
        : emptySelfStringDraft(),
      relatedTitles: cleanRelatedSuggestions(parsed.data.relatedTitles),
    },
  };
}

function systemPromptForObservation(): string {
  return `Make one whole Observation in one JSON reply. ${JSON_RULES} Keys: stage1, stage2, tags, summary, selfString, relatedTitles. stage1: hook, centralQuestion, questions, initialUnderstanding, reasonsToInvestigate. stage2: explanation, principles, mechanisms, history, mathematics, applications, examples, relatedConcepts, furtherQuestions, sources. Keep lists short (max 5 items each). rules: 1. tags must come from the topic text itself. 2. Only link to an entry the user already owns, by exact title from the list. Never invent a title. 3. Link only when the two entries truly share a tag, a word in both texts, the same source, or the same Connection. If unsure, do not link. 4. For each suggested title (at most 3), set shared to the exact quoted tag, word, source or Connection name the two entries share, for example "sky". The server checks this and drops the link if it is not true. 5. explanation in stage2 must be a full paragraph of at least 40 characters. If you cannot write it, leave it empty and the whole draft fails. 6. sources: [] unless certain. 7. Self-String: only when truly personal, title must be new.`;
}

const JSON_RULES =
  "Reply with one JSON object only. No markdown. Do not invent sources, links or citations. If you are unsure, use an empty string or an empty list for that field.";

/**
 * One JSON reply through the same-origin server proxy (`/api/ai/chat`).
 *
 * The proxy owns the upstream endpoint, optional keys, model chain, retries
 * and rate limit, so this function never talks to the AI provider directly.
 * The response is mapped to a small code plus a plain message. Unknown or
 * non-JSON answers (for example a static-host 404 page) become a plain
 * unavailable message instead of a thrown error.
 */
async function askJson(
  system: string,
  user: string,
  model?: string,
): Promise<AiResult<unknown>> {
  let response: Response;
  try {
    response = await fetch(AI_CHAT_ROUTE, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: model?.trim() || undefined,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(AI_CLIENT_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    const code: AiErrorCode = timedOut ? "timeout" : "upstream_error";
    return { ok: false, code, message: AI_ERROR_MESSAGES[code] };
  }

  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) {
    if (
      isPlainObject(payload) &&
      payload.ok === true &&
      isPlainObject(payload.data)
    ) {
      return { ok: true, data: payload.data };
    }
    return {
      ok: false,
      code: "bad_reply",
      message: AI_BAD_REPLY_MESSAGE,
    };
  }

  let code: AiErrorCode;
  if (isPlainObject(payload) && isAiErrorCode(payload.code)) {
    code = payload.code;
  } else if (response.status === 429) {
    code = "rate_limited";
  } else if (response.status === 408 || response.status === 504) {
    code = "timeout";
  } else if (response.status === 400) {
    code = "bad_request";
  } else if (response.status === 404 || response.status === 405) {
    // The route is missing on this host (for example a static export).
    code = "upstream_error";
  } else {
    code = "upstream_error";
  }
  let retryAfterMs: number | undefined;
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter && /^\d+$/.test(retryAfter.trim())) {
    retryAfterMs = Math.min(300_000, Number(retryAfter.trim()) * 1000);
  }
  return {
    ok: false,
    code,
    retryAfterMs,
    message: AI_ERROR_MESSAGES[code] ?? AI_BUSY_MESSAGE,
  };
}

const CONTEXT_RULE =
  "Use the Attachment notes when they are given. They are the user's own material. Do not invent facts that are not in the topic, the note, or the attachment notes.";

function contextBlock(context?: string): string {
  const text = (context ?? "").trim();
  if (!text) return "";
  return `\nAttachment notes (the user's own uploaded material):\n${text.slice(0, 12000)}`;
}

export async function draftStage1(
  title: string,
  context?: string,
  model?: string,
  askImpl: AskJson = askJson,
  retry?: RetryOptions,
): Promise<AiResult<Stage1Draft>> {
  const result = await askJsonResilient(
    `You write heuristic introductions that invite curiosity. ${JSON_RULES} ${CONTEXT_RULE} Fields: hook (a short conceptual hook), centralQuestion (one central problem), questions (list of investigative questions), initialUnderstanding (a gentle first explanation), reasonsToInvestigate (list).`,
    `Topic: ${title}${contextBlock(context)}`,
    model,
    askImpl,
    retry,
  );
  if (!result.ok) return result;
  const parsed = stage1DraftSchema.safeParse(result.data);
  if (!parsed.success)
    return {
      ok: false,
      message:
        "The AI draft did not match the expected fields. Nothing was saved.",
    };
  return { ok: true, data: parsed.data };
}

export async function draftStage2(
  title: string,
  context?: string,
  model?: string,
  askImpl: AskJson = askJson,
  retry?: RetryOptions,
): Promise<AiResult<Stage2Draft>> {
  const ask = async () => {
    const result = await askJsonResilient(
      `You write deep explanations. ${JSON_RULES} ${CONTEXT_RULE} Fields: explanation (a full paragraph, at least 40 characters), principles (list), mechanisms, history, mathematics, applications (list), examples (list), relatedConcepts (list), furtherQuestions (list), sources (list of {label,url}; leave empty unless you are certain of the URL).`,
      `Topic: ${title}${contextBlock(context)}`,
      model,
      askImpl,
      retry,
    );
    if (!result.ok) return result;
    const parsed = stage2DraftSchema.safeParse(result.data);
    if (!parsed.success)
      return {
        ok: false as const,
        message:
          "The AI draft did not match the expected fields. Nothing was saved.",
      };
    return { ok: true as const, data: cleanSources(parsed.data) };
  };
  let best = await ask();
  // A wrong shape or an empty deep explanation gets one more try, unless the
  // call failed for a reason another full call cannot fix (timeout, busy,
  // rate limit).
  if (isTerminalResult(best)) return best;
  if (!best.ok || !isComplete(best.data)) {
    const second = await ask();
    if (second.ok && isComplete(second.data)) return second;
    if (isTerminalResult(second)) return second;
    if (second.ok) best = second;
  }
  if (!best.ok) return best;
  if (!isComplete(best.data))
    return {
      ok: false,
      message:
        "Stage 2 came back empty after two tries. Nothing was saved. Try again.",
    };
  return best;
}

export async function draftExpansion(
  text: string,
  model?: string,
): Promise<AiResult<{ expansion: string }>> {
  const result = await askJson(
    `You help develop the user's own notes. ${JSON_RULES} Field: expansion (a short paragraph that develops the note without changing its meaning).`,
    `Note:\n${text.slice(0, 8000)}`,
    model,
  );
  if (!result.ok) return result;
  const parsed = z.object({ expansion: z.string() }).safeParse(result.data);
  if (!parsed.success)
    return {
      ok: false,
      message:
        "The AI draft did not match the expected fields. Nothing was saved.",
    };
  return { ok: true, data: parsed.data };
}

const COMPARISON_MISSING =
  "The comparison came back empty. Nothing was saved. Try again.";

/**
 * Score the user's own answer against the record (Stage 2 text).
 * Same rule as Stage 2: validate the whole shape, regenerate once when a
 * field is empty, never return a partial comparison (ADR 0010).
 */
export type ComparisonInput = {
  title: string;
  recordText: string;
  answerText: string;
  source: "typed" | "stage2";
  model?: string;
};

/**
 * Same comparison flow with an injected transport. The server action uses
 * this with the server-only gateway directly; the browser uses `askJson` via
 * `/api/ai/chat`. Both share the validation and retry rules below.
 */
export async function draftComparisonWith(
  input: ComparisonInput,
  askImpl: AskJson,
): Promise<AiResult<Comparison>> {
  const answer = input.answerText.trim();
  const record = input.recordText.trim();
  if (!answer) {
    return {
      ok: false,
      message: "Write your answer first, or use your Stage 2 answer.",
    };
  }
  if (!record) {
    return {
      ok: false,
      message: "There is no record to compare with yet.",
    };
  }
  const ask = async () => {
    const result = await askImpl(
      `You compare the user's own answer with the record (the deep text). ${JSON_RULES} Fields: closeness (0 to 100, how close the answer came to the record), efficiency (0 to 100, how efficient the answer was: direct, complete, no wasted steps), right (points the user got right; each point is {point, quote} where quote is exact words from the user's answer), missed (points in the record the user missed; each point is {point, quote} where quote is exact words from the user's answer that show the gap, or the user's own related words), unsupported (things the user added that the record does not support; each point is {point, quote} with quotes from the user's answer). Every quote must be copied word for word from the user's answer. Never praise without a quote. If a list has no honest items, leave it empty, except right and missed which must not be empty.`,
      `Topic: ${input.title}\n\nUser answer:\n${answer.slice(0, 12000)}\n\nRecord:\n${record.slice(0, 12000)}`,
      input.model,
    );
    if (!result.ok) return result;
    const parsed = comparisonDraftSchema.safeParse(result.data);
    if (!parsed.success) {
      return {
        ok: false as const,
        message:
          "The comparison did not match the expected fields. Nothing was saved.",
      };
    }
    const cleaned = cleanComparison(
      {
        ...parsed.data,
        source: input.source,
        answerText: answer,
        createdAt: new Date().toISOString(),
      },
      answer,
    );
    if (!cleaned) {
      return {
        ok: false as const,
        message: COMPARISON_MISSING,
      };
    }
    const completeness = comparisonCompletenessError(cleaned);
    if (completeness) {
      return {
        ok: false as const,
        message: `${completeness} Nothing was saved. Try again.`,
      };
    }
    return { ok: true as const, data: cleaned };
  };
  const best = await ask();
  if (best.ok) return best;
  if (isTerminalResult(best)) return best;
  // An empty or partial comparison is regenerated once, then fails loud.
  const second = await ask();
  if (second.ok) return second;
  if (isTerminalResult(second)) return second;
  if (!best.ok && best.message.includes("empty")) return best;
  return best;
}

export async function draftComparison(
  input: ComparisonInput,
): Promise<AiResult<Comparison>> {
  return draftComparisonWith(input, askJson);
}

/* --------------------------- Historical guide --------------------------- */

const guideMessageSchema = z.object({
  message: z.string().trim().min(1).max(4000),
});

const guideReviewDraftSchema = z.object({
  right: z.array(z.string().trim().min(1).max(800)).max(8).default([]),
  close: z.array(z.string().trim().min(1).max(800)).max(8).default([]),
  different: z.array(z.string().trim().min(1).max(800)).max(8).default([]),
  closeness: z.number().min(0).max(100),
  efficiency: z.number().min(0).max(100),
  verdict: z.string().trim().min(1).max(2000),
});

/**
 * Short in-character mid-research feedback before the Stage 2 reveal.
 * The prompt contains only the user's own saved work. When the hidden Stage 2
 * text is known (guest mode), a reply that copies it is rejected.
 */
export async function draftGuideMessage(input: {
  persona: GuidePersona;
  work: GuideWork;
  hiddenStage2?: string | null;
  model?: string;
  ask?: AskJson;
  retry?: RetryOptions;
}): Promise<AiResult<{ message: string }>> {
  const prompt = buildPreRevealPrompt(input.persona, input.work);
  const result = await askJsonResilient(
    prompt.system,
    prompt.user,
    input.model,
    input.ask ?? askJson,
    input.retry,
  );
  if (!result.ok) return result;
  const parsed = guideMessageSchema.safeParse(result.data);
  if (!parsed.success) {
    return {
      ok: false,
      code: "bad_reply",
      message: "The guide paused. Nothing was saved. Try again.",
    };
  }
  const safe = guardPreRevealMessage(parsed.data.message, input.hiddenStage2);
  if (!safe) {
    return {
      ok: false,
      code: "bad_reply",
      message: "The guide held back the answer. Try again.",
    };
  }
  return { ok: true, data: { message: safe } };
}

/** Full in-character review after the Stage 2 reveal. */
export async function draftGuideReview(input: {
  persona: GuidePersona;
  work: GuideWork;
  stage2Text: string;
  model?: string;
  ask?: AskJson;
  retry?: RetryOptions;
}): Promise<AiResult<GuideReview>> {
  const prompt = buildFinalReviewPrompt(
    input.persona,
    input.work,
    input.stage2Text,
  );
  const result = await askJsonResilient(
    prompt.system,
    prompt.user,
    input.model,
    input.ask ?? askJson,
    input.retry,
  );
  if (!result.ok) return result;
  const parsed = guideReviewDraftSchema.safeParse(result.data);
  if (!parsed.success) {
    return {
      ok: false,
      code: "bad_reply",
      message: "The review came back incomplete. Nothing was saved. Try again.",
    };
  }
  return {
    ok: true,
    data: makeGuideReview({
      persona: input.persona,
      right: parsed.data.right,
      close: parsed.data.close,
      different: parsed.data.different,
      closeness: Math.round(parsed.data.closeness),
      efficiency: Math.round(parsed.data.efficiency),
      verdict: parsed.data.verdict,
    }),
  };
}
