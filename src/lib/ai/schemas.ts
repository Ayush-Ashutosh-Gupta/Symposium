import { z } from "zod";

/** AI draft output shapes. Kept server-free so tests can import them. */

export const stage1DraftSchema = z.object({
  hook: z.string().default(""),
  centralQuestion: z.string().default(""),
  questions: z.array(z.string()).max(10).default([]),
  initialUnderstanding: z.string().default(""),
  reasonsToInvestigate: z.array(z.string()).max(10).default([]),
});

export const stage2DraftSchema = z.object({
  explanation: z.string().default(""),
  principles: z.array(z.string()).max(20).default([]),
  mechanisms: z.string().default(""),
  history: z.string().default(""),
  mathematics: z.string().default(""),
  applications: z.array(z.string()).max(20).default([]),
  examples: z.array(z.string()).max(20).default([]),
  relatedConcepts: z.array(z.string()).max(20).default([]),
  furtherQuestions: z.array(z.string()).max(20).default([]),
  sources: z
    .array(z.object({ label: z.string(), url: z.string() }))
    .max(20)
    .default([]),
});

export type Stage1Draft = z.infer<typeof stage1DraftSchema>;
export type Stage2Draft = z.infer<typeof stage2DraftSchema>;

export const emptyStage1Draft = {
  hook: "",
  centralQuestion: "",
  questions: [] as string[],
  initialUnderstanding: "",
  reasonsToInvestigate: [] as string[],
};

export const emptyStage2Draft = {
  explanation: "",
  principles: [] as string[],
  mechanisms: "",
  history: "",
  mathematics: "",
  applications: [] as string[],
  examples: [] as string[],
  relatedConcepts: [] as string[],
  furtherQuestions: [] as string[],
  sources: [] as { label: string; url: string }[],
};

/**
 * One whole Observation in one reply: heuristic stage, deep stage, tags,
 * a short summary, a suggested Self-String and titles of related entries.
 */
export const observationDraftSchema = z.object({
  stage1: stage1DraftSchema.default(emptyStage1Draft),
  stage2: stage2DraftSchema.default(emptyStage2Draft),
  /** Short topic tags. Lowercase, single words where possible. */
  tags: z.array(z.string()).max(12).default([]),
  /** One or two sentences that describe the Observation. */
  summary: z.string().default(""),
  /** A suggested personal string: usually only the title suggestion. */
  selfString: z
    .object({
      title: z.string().default(""),
      interpretation: z.string().default(""),
    })
    .default({ title: "", interpretation: "" }),
  /** Titles of entries this Observation relates to. Matched on the server only. */
  relatedTitles: z.array(z.string()).max(8).default([]),
});

export type ObservationDraft = z.infer<typeof observationDraftSchema> & {
  /** Set when only one part could be made. The other part is empty. */
  partial?: string;
};
