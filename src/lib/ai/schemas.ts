import { z } from "zod";
import { comparisonSchema } from "@/lib/entities/comparison";
import type { Comparison } from "@/lib/entities/comparison";
import {
  cleanVisualList,
  type ObservationVisual,
} from "@/lib/entities/visuals";

/** AI draft output shapes. Kept server-free so tests can import them. */

export { comparisonSchema };
export type { Comparison };

/** AI visual lists: keep valid items, drop malformed ones, never fail the draft. */
export const visualsDraftSchema = z.preprocess(
  (value) => (Array.isArray(value) ? value : []),
  z.array(z.unknown()).transform((items) => cleanVisualList(items)),
);

const shortStringList = (max: number) =>
  z
    .array(z.string())
    .max(max)
    .default([])
    .transform((items) => items.slice(0, max));

/** Models sometimes split prose into a string list; accept both shapes. */
const flexibleText = z
  .union([
    z.string(),
    z.array(z.string()).transform((items) => items.slice(0, 40).join("\n")),
  ])
  .default("");

export const selfStringDraftSchema = z
  .union([
    z.object({
      title: z.string().default(""),
      interpretation: z.string().default(""),
    }),
    z.string().transform((title) => ({ title, interpretation: "" })),
    z.null().transform(() => ({ title: "", interpretation: "" })),
  ])
  .default({ title: "", interpretation: "" });

export const stage1DraftSchema = z.object({
  hook: flexibleText,
  centralQuestion: flexibleText,
  questions: shortStringList(10),
  initialUnderstanding: flexibleText,
  reasonsToInvestigate: shortStringList(10),
});

export const stage2DraftSchema = z.object({
  explanation: flexibleText,
  principles: shortStringList(20),
  mechanisms: flexibleText,
  history: flexibleText,
  mathematics: flexibleText,
  applications: shortStringList(20),
  examples: shortStringList(20),
  relatedConcepts: shortStringList(20),
  furtherQuestions: shortStringList(20),
  sources: z
    .array(z.object({ label: z.string(), url: z.string() }))
    .max(20)
    .default([])
    .transform((items) => items.slice(0, 20)),
  visuals: visualsDraftSchema,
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
  visuals: [] as ObservationVisual[],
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
  summary: flexibleText,
  /** A suggested personal string: usually only the title suggestion. */
  selfString: selfStringDraftSchema,
  /**
   * Titles of entries this Observation relates to, each with the model's
   * claim of what the two share. Matched and checked on the server; the
   * claim is never stored. Only entries that truly share tags, terms, a
   * source or a Connection are linked (ADR 0008).
   */
  relatedTitles: z
    .array(
      z.object({
        title: z.string().trim().max(160),
        /** Model claim. Must name the real shared ground or the link drops. */
        shared: z.string().trim().max(300).default(""),
      }),
    )
    .max(8)
    .default([]),
});

export type ObservationDraft = z.infer<typeof observationDraftSchema> & {
  /** Set when only one part could be made. The other part is empty. */
  partial?: string;
};

/**
 * Comparison draft: the user's answer against the record (ADR 0010).
 * Every point names a quote from the user's own words. The server checks
 * each quote against the answer text and drops points that do not match.
 */
export const comparisonDraftSchema = z.object({
  closeness: z.number().min(0).max(100),
  efficiency: z.number().min(0).max(100),
  right: z
    .array(
      z.object({
        point: z.string().trim().max(1000).default(""),
        quote: z.string().trim().max(600).default(""),
      }),
    )
    .max(20)
    .default([]),
  missed: z
    .array(
      z.object({
        point: z.string().trim().max(1000).default(""),
        quote: z.string().trim().max(600).default(""),
      }),
    )
    .max(20)
    .default([]),
  unsupported: z
    .array(
      z.object({
        point: z.string().trim().max(1000).default(""),
        quote: z.string().trim().max(600).default(""),
      }),
    )
    .max(20)
    .default([]),
});

export type ComparisonDraft = z.infer<typeof comparisonDraftSchema>;
