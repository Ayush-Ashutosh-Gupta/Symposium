import "server-only";

import { z } from "zod";
import {
  observationDraftSchema,
  stage1DraftSchema,
  stage2DraftSchema,
  type ObservationDraft,
  type Stage1Draft,
  type Stage2Draft,
} from "@/lib/ai/schemas";

export {
  stage1DraftSchema,
  stage2DraftSchema,
  observationDraftSchema,
  type Stage1Draft,
  type Stage2Draft,
  type ObservationDraft,
};

/**
 * Vireonix Keyless AI — verified 2026-12-12 (ADR 0006).
 *
 * Facts read from https://vireonix.ai/docs and proven with a live request:
 * - POST https://vireonix.ai/v1/chat/completions, OpenAI-compatible JSON.
 * - No account, no API key, no authorization header.
 * - model "auto" routes server-side. choices[0].message.content is the reply.
 * - Fair-use rate limits per IP; HTTP 429 on excess.
 *
 * No other endpoint is invented here. If a reply does not match the schema,
 * the draft fails and nothing is saved.
 */

const ENDPOINT =
  process.env.VIREONIX_URL?.trim() || "https://vireonix.ai/v1/chat/completions";

const replySchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string() }),
      }),
    )
    .min(1),
});

export type AiResult<T> =
  { ok: true; data: T } | { ok: false; message: string };

function emptyStage1Draft(): Stage1Draft {
  return {
    hook: "",
    centralQuestion: "",
    questions: [],
    initialUnderstanding: "",
    reasonsToInvestigate: [],
  };
}

function emptyStage2Draft(): Stage2Draft {
  return {
    explanation: "",
    principles: [],
    mechanisms: "",
    history: "",
    mathematics: "",
    applications: [],
    examples: [],
    relatedConcepts: [],
    furtherQuestions: [],
    sources: [],
  };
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

/** One call makes the whole Observation: Stage 1 and Stage 2 together. */
export async function draftObservation(input: {
  title: string;
  note?: string;
  relatedTitles?: string[];
}): Promise<AiResult<ObservationDraft>> {
  const note = (input.note ?? "").trim();
  const related = (input.relatedTitles ?? [])
    .map((title) => title.trim())
    .filter(Boolean)
    .slice(0, 40);
  const result = await askJson(
    systemPromptForObservation(),
    `Topic: ${input.title}${note ? `\nNote: ${note}` : ""}${related.length ? `\nExisting related entries in this workspace (use exact titles): ${related.join(" | ")}` : ""}`,
  );
  if (result.ok) {
    const parsed = observationDraftSchema.safeParse(result.data);
    if (parsed.success) {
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
          relatedTitles: parsed.data.relatedTitles
            .map((title) => title.trim())
            .filter(Boolean)
            .slice(0, 8),
        },
      };
    }
  }
  // The free model can miss the combined shape. Fall back to two calls joined.
  const [s1, s2, extrasDraft] = await Promise.all([
    draftStage1(input.title),
    draftStage2(input.title),
    draftObservationExtras(input),
  ]);
  const extras = extrasDraft.ok
    ? extrasDraft.data
    : {
        tags: [],
        summary: "",
        selfString: emptySelfStringDraft(),
        relatedTitles: [],
      };
  if (s1.ok && s2.ok)
    return {
      ok: true,
      data: {
        stage1: s1.data,
        stage2: cleanSources(s2.data),
        ...extras,
      },
    };
  if (s1.ok)
    return {
      ok: true,
      data: {
        stage1: s1.data,
        stage2: emptyStage2Draft(),
        ...extras,
        partial:
          "Stage 2 could not be made. Open the deep stage and try one draft there.",
      },
    };
  if (s2.ok)
    return {
      ok: true,
      data: {
        stage1: emptyStage1Draft(),
        stage2: cleanSources(s2.data),
        ...extras,
        partial:
          "Stage 1 could not be made. Use the whole-Observation button to fill the first look.",
      },
    };
  return {
    ok: false,
    message: !result.ok
      ? result.message
      : "The AI reply did not match the expected fields. Nothing was saved.",
  };
}

async function draftObservationExtras(input: {
  title: string;
  note?: string;
  relatedTitles?: string[];
}): Promise<
  AiResult<{
    tags: string[];
    summary: string;
    selfString: { title: string; interpretation: string };
    relatedTitles: string[];
  }>
> {
  const related = (input.relatedTitles ?? [])
    .map((title) => title.trim())
    .filter(Boolean)
    .slice(0, 40);
  const result = await askJson(
    `Suggest tags and connections for one Observation. ${JSON_RULES} Keys: tags (3 to 5 short lowercase single words from the topic, no spaces), summary (1 sentence), selfString ({title, interpretation}; one tentative personal connection, editable), relatedTitles (exact titles from the list only, or []).`,
    `Topic: ${input.title}${input.note ? `\nNote: ${input.note}` : ""}${related.length ? `\nExisting entries: ${related.join(" | ")}` : ""}`,
  );
  if (!result.ok) return result;
  const parsed = z
    .object({
      tags: z.array(z.string()).max(12).default([]),
      summary: z.string().default(""),
      selfString: z
        .object({
          title: z.string().default(""),
          interpretation: z.string().default(""),
        })
        .default({ title: "", interpretation: "" }),
      relatedTitles: z.array(z.string()).max(8).default([]),
    })
    .safeParse(result.data);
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
      relatedTitles: parsed.data.relatedTitles
        .map((title) => title.trim())
        .filter(Boolean)
        .slice(0, 8),
    },
  };
}

function systemPromptForObservation(): string {
  return `Make one whole Observation in one JSON reply. ${JSON_RULES} Keys: stage1, stage2, tags, summary, selfString, relatedTitles. stage1: hook, centralQuestion, questions, initialUnderstanding, reasonsToInvestigate. stage2: explanation, principles, mechanisms, history, mathematics, applications, examples, relatedConcepts, furtherQuestions, sources. Keep lists short (max 5 items each). sources: [] unless certain. tags: 3-5 short lowercase single words from the topic. summary: 1 sentence. selfString: {title, interpretation} one tentative personal connection. relatedTitles: [] or exact titles from the user list only.`;
}

function parseJson(text: string): unknown {
  const fenced = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start < 0 || end < 0) return null;
  try {
    return JSON.parse(fenced.slice(start, end + 1)) as unknown;
  } catch {
    return null;
  }
}

async function askJson(
  system: string,
  user: string,
): Promise<AiResult<unknown>> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "auto",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.4,
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    return {
      ok: false,
      message: "The AI service did not answer. Try again in a moment.",
    };
  }

  if (response.status === 429) {
    return {
      ok: false,
      message: "The free AI limit for now is used. Try again later.",
    };
  }
  if (!response.ok) {
    return { ok: false, message: "The AI service returned an error." };
  }

  const payload: unknown = await response.json().catch(() => null);
  const parsed = replySchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, message: "The AI reply had an unexpected shape." };
  }
  const content = parsed.data.choices[0].message.content;
  const json = parseJson(content);
  if (json == null) {
    return {
      ok: false,
      message: "The AI reply was not structured data. Nothing was saved.",
    };
  }
  return { ok: true, data: json };
}

const JSON_RULES =
  "Reply with one JSON object only. No markdown. Do not invent sources, links or citations. If you are unsure, use an empty string or an empty list for that field.";

export async function draftStage1(
  title: string,
): Promise<AiResult<Stage1Draft>> {
  const result = await askJson(
    `You write heuristic introductions that invite curiosity. ${JSON_RULES} Fields: hook (a short conceptual hook), centralQuestion (one central problem), questions (list of investigative questions), initialUnderstanding (a gentle first explanation), reasonsToInvestigate (list).`,
    `Topic: ${title}`,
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
): Promise<AiResult<Stage2Draft>> {
  const result = await askJson(
    `You write deep explanations. ${JSON_RULES} Fields: explanation, principles (list), mechanisms, history, mathematics, applications (list), examples (list), relatedConcepts (list), furtherQuestions (list), sources (list of {label,url}; leave empty unless you are certain of the URL).`,
    `Topic: ${title}`,
  );
  if (!result.ok) return result;
  const parsed = stage2DraftSchema.safeParse(result.data);
  if (!parsed.success)
    return {
      ok: false,
      message:
        "The AI draft did not match the expected fields. Nothing was saved.",
    };
  return { ok: true, data: cleanSources(parsed.data) };
}

export async function draftExpansion(
  text: string,
): Promise<AiResult<{ expansion: string }>> {
  const result = await askJson(
    `You help develop the user's own notes. ${JSON_RULES} Field: expansion (a short paragraph that develops the note without changing its meaning).`,
    `Note:\n${text.slice(0, 8000)}`,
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
