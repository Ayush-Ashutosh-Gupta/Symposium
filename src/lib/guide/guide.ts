import type { Stage1 } from "@/lib/entities/content";
import type { GuideReview } from "@/lib/entities/guide-review";
import type { ObservationVisual } from "@/lib/entities/visuals";

/** The user's own saved work on one Observation. Never holds Stage 2 text. */
export type GuideWork = {
  title: string;
  note?: string | null;
  stage1?: Partial<Stage1>;
  researchNotes?: string;
  tags?: string[];
  attachments?: {
    name?: string;
    extractedText?: string;
    summary?: string;
  }[];
};

export type GuideAttachment = NonNullable<GuideWork["attachments"]>[number];

export type GuideIconState = "hidden" | "mid-research" | "final-review";

/**
 * When the guide icon shows:
 * - only inside an Observation that has been saved at least once.
 * - before the Stage 2 reveal it works as mid-research feedback.
 * - after the reveal it stays for the saved final review.
 */
export function guideIconState(input: {
  entityType: string;
  hasBeenSaved: boolean;
  revealedAt: string | null;
}): GuideIconState {
  if (input.entityType !== "observation" || !input.hasBeenSaved)
    return "hidden";
  return input.revealedAt ? "final-review" : "mid-research";
}

export function workFromEntity(entity: {
  title: string;
  note?: string | null;
  content?: Record<string, unknown>;
}): GuideWork {
  const content = entity.content ?? {};
  const stage1Raw = content.stage1 as Partial<Stage1> | undefined;
  return {
    title: entity.title,
    note: entity.note ?? "",
    stage1: stage1Raw ?? {},
    researchNotes:
      typeof content.researchNotes === "string" ? content.researchNotes : "",
    tags: Array.isArray(content.tags) ? (content.tags as string[]) : [],
    attachments: Array.isArray(content.attachments)
      ? (content.attachments as GuideAttachment[])
      : [],
  };
}

export function mergeGuideWork(
  base: GuideWork,
  override?: Partial<GuideWork>,
): GuideWork {
  if (!override) return base;
  return {
    ...base,
    ...override,
    stage1: override.stage1
      ? { ...base.stage1, ...override.stage1 }
      : base.stage1,
    attachments: override.attachments ?? base.attachments,
  };
}

/**
 * Text sent to Symposium-AI before the reveal. It is built only from fields
 * the user wrote or saved. A Stage 2 field on the input object is ignored.
 */
export function buildUserWorkText(work: GuideWork): string {
  const lines: string[] = [];
  lines.push(`Title: ${work.title}`);
  if (work.note?.trim())
    lines.push(`Summary: ${work.note.trim().slice(0, 2000)}`);
  const s1 = work.stage1 ?? {};
  if (s1.hook?.trim()) lines.push(`Stage 1 hook: ${s1.hook.trim()}`);
  if (s1.centralQuestion?.trim())
    lines.push(`Stage 1 central question: ${s1.centralQuestion.trim()}`);
  if (s1.initialUnderstanding?.trim())
    lines.push(
      `Stage 1 initial understanding: ${s1.initialUnderstanding.trim().slice(0, 4000)}`,
    );
  if (s1.questions?.length)
    lines.push(`Stage 1 questions: ${s1.questions.join(" | ").slice(0, 2000)}`);
  if (s1.reasonsToInvestigate?.length)
    lines.push(
      `Reasons to investigate: ${s1.reasonsToInvestigate.join(" | ").slice(0, 2000)}`,
    );
  if (work.researchNotes?.trim())
    lines.push(
      `My research notes:\n${work.researchNotes.trim().slice(0, 10000)}`,
    );
  if (work.tags?.length) lines.push(`Tags: ${work.tags.join(", ")}`);
  if (work.attachments?.length) {
    const files = work.attachments
      .map((a) => {
        const text = (a.extractedText ?? "").trim();
        const summary = (a.summary ?? "").trim();
        return text
          ? `[${a.name ?? "file"}]\n${text.slice(0, 6000)}`
          : summary
            ? `[${a.name ?? "file"}] ${summary}`
            : "";
      })
      .filter(Boolean)
      .join("\n\n");
    if (files) lines.push(`My attachments:\n${files.slice(0, 10000)}`);
  }
  return lines.join("\n\n");
}

export const GUIDE_JSON_RULES =
  "Reply with one JSON object only. No markdown or code fences. Do not invent facts, sources or quotes. Never mention AI, models, prompts, hidden notes or the symposium software.";

export function buildPreRevealPrompt(
  persona: import("@/lib/guide/personas").GuidePersona,
  work: GuideWork,
): { system: string; user: string } {
  const system = `You are ${persona.name}, a real historical figure (${persona.era}). Write in the first person, in your own era and tone: ${persona.voice}. A student is working on an Observation titled "${work.title}". Read only the student's own saved work below. Give short mid-research feedback: (1) one thing the student is on the right track with, (2) one thing you would question or push further, and (3) one hint in your own voice and era. Keep it to 2 or 3 sentences, under 90 words. Important: do NOT reveal the final answer, the hidden Stage 2 text, or the full modern explanation. Do not state the solution or spoon-feed it. Only guide the student's own thinking. ${GUIDE_JSON_RULES} Key: message (string).`;
  const user = `Student's saved work so far:\n\n${buildUserWorkText(work).slice(0, 20000)}`;
  return { system, user };
}

export function buildFinalReviewPrompt(
  persona: import("@/lib/guide/personas").GuidePersona,
  work: GuideWork,
  stage2Text: string,
): { system: string; user: string } {
  const system = `You are ${persona.name}, a real historical figure (${persona.era}), speaking in the first person in your own era and tone: ${persona.voice}. The student has revealed the record and now receives your complete expert review of their research. Read the student's Stage 1 work, saved notes and attachments, and compare them with the Stage 2 record below. Write like a demanding but fair expert teacher in your own voice and era. Be specific: name or quote the student's own claims and the record's facts. Use only the student's work and the record below. Do not invent facts, dates, names, sources or quotes. ${GUIDE_JSON_RULES} Reply with one JSON object with exactly these keys:
- verdictTitle (string, under 12 words: a clear one-line verdict)
- verdict (string, 2 to 4 sentences: a clear final verdict in your voice)
- closeness (whole number 0 to 100: how close the student came to the record)
- efficiency (whole number 0 to 100: how direct and complete the student's path was)
- strengths (list of 3 to 6 specific strings: what the student got right, with evidence from their work)
- weaknesses (list of 3 to 6 specific strings: gaps, vague parts, unsupported claims or misconceptions)
- factualAccuracy ({ score: whole number 0 to 100, notes: list of 2 to 5 specific strings checking which facts match the record and which differ from it })
- historicalContext (string, 2 to 5 sentences: the real history behind the topic, how the idea developed, and where the student's work sits in it; use the record and do not invent dates or names)
- fixes (list of 3 to 6 objects { issue, fix }: name one concrete problem in the student's work and the exact correction or step that fixes it)
- nextSteps (list of 3 to 5 short actionable strings: what to study or do next, in order)
Be honest and specific, and stay in character.`;
  const user = `Student's Stage 1 work, notes and attachments:\n${buildUserWorkText(work).slice(0, 14000)}\n\nStage 2 record (what really happened):\n${stage2Text.slice(0, 16000)}`;
  return { system, user };
}

function significantWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

/**
 * True when a reply copies a meaningful run of words from the hidden Stage 2
 * text. Used as a guard so a pre-reveal message can never leak the answer.
 */
export function leaksHiddenText(message: string, hidden: string): boolean {
  if (!hidden.trim() || !message.trim()) return false;
  const a = significantWords(message);
  const b = significantWords(hidden);
  const window = 7;
  if (a.length < window || b.length < window) {
    return (
      hidden.trim().length >= 24 &&
      message.toLowerCase().includes(hidden.toLowerCase().trim())
    );
  }
  const grams = new Set<string>();
  for (let i = 0; i + window <= b.length; i += 1) {
    grams.add(b.slice(i, i + window).join(" "));
  }
  for (let i = 0; i + window <= a.length; i += 1) {
    if (grams.has(a.slice(i, i + window).join(" "))) return true;
  }
  return false;
}

/** Return the message only when it does not leak hidden Stage 2 text. */
export function guardPreRevealMessage(
  message: string,
  hiddenStage2?: string | null,
): string | null {
  if (!hiddenStage2) return message;
  return leaksHiddenText(message, hiddenStage2) ? null : message;
}

export function buildStage2Text(
  stage2:
    | {
        explanation?: string;
        principles?: string[];
        mechanisms?: string;
        history?: string;
        mathematics?: string;
        applications?: string[];
        examples?: string[];
        furtherQuestions?: string[];
        relatedConcepts?: string[];
        visuals?: ObservationVisual[];
      }
    | null
    | undefined,
): string {
  if (!stage2) return "";
  return [
    stage2.explanation,
    ...(stage2.principles ?? []),
    stage2.mechanisms,
    stage2.history,
    stage2.mathematics,
    ...(stage2.applications ?? []),
    ...(stage2.examples ?? []),
    ...(stage2.furtherQuestions ?? []),
    ...(stage2.relatedConcepts ?? []),
    ...(stage2.visuals ?? []).map(visualToText),
  ]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Plain-text summary of one visual, for the guide review prompt. */
function visualToText(visual: ObservationVisual): string {
  if (visual.kind === "table") {
    const rows = visual.rows
      .map((row) =>
        visual.columns
          .map((column, index) => `${column}: ${row[index] ?? ""}`)
          .join("; "),
      )
      .join(" | ");
    return `Table "${visual.title}": ${rows}`;
  }
  if (visual.kind === "graph") {
    const series = visual.series
      .map(
        (row) =>
          `${row.name || "values"}: ${visual.labels
            .map((label, index) => ({
              label,
              value: row.values[index],
            }))
            .map(({ label, value }) => `${label} ${value}${visual.unit}`)
            .join(", ")}`,
      )
      .join("; ");
    return `Graph "${visual.title}" (${visual.chart}): ${series}`;
  }
  const nodes = visual.nodes
    .map((node) =>
      node.detail ? `${node.label} (${node.detail})` : node.label,
    )
    .join("; ");
  return `Diagram "${visual.title}" (${visual.diagram}): ${nodes}`;
}

/** Build the saved review object from validated AI fields and the persona. */
export function makeGuideReview(input: {
  persona: import("@/lib/guide/personas").GuidePersona;
  strengths: string[];
  weaknesses: string[];
  factualAccuracy: { score: number; notes: string[] };
  historicalContext: string;
  fixes: { issue: string; fix: string }[];
  nextSteps: string[];
  closeness: number;
  efficiency: number;
  verdictTitle?: string;
  verdict: string;
  createdAt?: string;
}): GuideReview {
  return {
    personaKey: input.persona.key,
    personaName: input.persona.name,
    personaInitial: input.persona.initial,
    // Legacy fields mirror the rich ones so older readers stay useful.
    right: input.strengths,
    close: [],
    different: input.weaknesses,
    closeness: input.closeness,
    efficiency: input.efficiency,
    verdictTitle: input.verdictTitle ?? "",
    verdict: input.verdict,
    strengths: input.strengths,
    weaknesses: input.weaknesses,
    factualAccuracy: input.factualAccuracy,
    historicalContext: input.historicalContext,
    fixes: input.fixes,
    nextSteps: input.nextSteps,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}
