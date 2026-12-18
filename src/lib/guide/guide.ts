import type { Stage1 } from "@/lib/entities/content";
import type { GuideReview } from "@/lib/entities/guide-review";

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
  const system = `You are ${persona.name}, a real historical figure (${persona.era}), speaking in the first person in your own era and tone: ${persona.voice}. The student has revealed the record and now receives your full review of their research. Use only the student's work and the record below. ${GUIDE_JSON_RULES} Keys: right (list of short strings: what the student got right), close (list: where the student's answer is close to what really happened), different (list: where the student's answer is different from what really happened), closeness (whole number 0 to 100: how close the student came), efficiency (whole number 0 to 100: how efficient the path was, direct and complete), verdict (a short final verdict in character). Be honest and specific, and stay in character.`;
  const user = `Student's work:\n${buildUserWorkText(work).slice(0, 14000)}\n\nThe record (what really happened):\n${stage2Text.slice(0, 14000)}`;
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
  ]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Build the saved review object from validated AI fields and the persona. */
export function makeGuideReview(input: {
  persona: import("@/lib/guide/personas").GuidePersona;
  right: string[];
  close: string[];
  different: string[];
  closeness: number;
  efficiency: number;
  verdict: string;
  createdAt?: string;
}): GuideReview {
  return {
    personaKey: input.persona.key,
    personaName: input.persona.name,
    personaInitial: input.persona.initial,
    right: input.right,
    close: input.close,
    different: input.different,
    closeness: input.closeness,
    efficiency: input.efficiency,
    verdict: input.verdict,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}
