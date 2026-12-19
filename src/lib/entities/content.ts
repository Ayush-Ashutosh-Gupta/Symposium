import { z } from "zod";
import {
  attachmentSchema,
  MAX_ATTACHMENTS_PER_ENTRY,
} from "@/lib/entities/attachments";
import { comparisonSchema } from "@/lib/entities/comparison";
import { guideReviewSchema } from "@/lib/entities/guide-review";
import { observationVisualSchema } from "@/lib/entities/visuals";

/**
 * Validated content shapes stored in `entities.content` (JSONB).
 *
 * One shape per entity type (ADR 0003). Every write parses with these schemas
 * on the server, so the database only holds shapes the product understands.
 * Stage 2 has its own schema and its own column (ADR 0004).
 */

const shortText = (max: number) => z.string().trim().max(max);

export const tagSchema = shortText(40).regex(
  /^[^\s#]+$/,
  "Tags have no spaces or #.",
);

export function cleanTags(input: unknown[]): string[] {
  return Array.from(
    new Set(
      input
        .filter((tag): tag is string => typeof tag === "string")
        .map((tag) => tag.trim().toLowerCase())
        .filter(
          (tag) => tag.length > 0 && !/\s/.test(tag) && !tag.startsWith("#"),
        )
        .map((tag) => tag.slice(0, 40)),
    ),
  ).slice(0, 20);
}

export const tagsSchema = z
  .array(tagSchema)
  .max(20)
  .transform((items) => Array.from(new Set(items.map((t) => t.toLowerCase()))));

export const linkSchema = z.object({
  targetId: z.uuid(),
  targetType: z.enum([
    "observation",
    "self_observation",
    "connection",
    "self_string",
  ]),
  note: shortText(500)
    .optional()
    .transform((v) => v ?? "")
    .default(""),
});

export const sourceSchema = z.object({
  label: shortText(200).min(1),
  url: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => {
      try {
        const u = new URL(v);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    }, "Use a full http or https link."),
});

export const noteItemSchema = z.object({
  id: z.uuid(),
  text: shortText(4000).min(1),
  createdAt: z.string(),
});

export const equationSchema = z.object({
  id: z.uuid(),
  label: shortText(120).default(""),
  body: shortText(2000).min(1),
});

export const checklistItemSchema = z.object({
  id: z.uuid(),
  text: shortText(500).min(1),
  done: z.boolean().default(false),
});

/** Shared notebook fields (M07), present on every type. */
export const notebookSchema = z.object({
  /**
   * The user's own research or notes text between Stage 1 and Stage 2.
   * One running text, saved with the entry. Max 20000 characters.
   */
  researchNotes: shortText(20000).default(""),
  notes: z.array(noteItemSchema).max(200).default([]),
  equations: z.array(equationSchema).max(100).default([]),
  checklist: z.array(checklistItemSchema).max(200).default([]),
});

/** Uploaded files on an entry (ADR 0009). Metadata only; bytes live in storage. */
export const attachmentsField = z
  .array(attachmentSchema)
  .max(MAX_ATTACHMENTS_PER_ENTRY)
  .default([]);

/* ------------------------------ per-type ------------------------------ */

export const selfObservationContentSchema = notebookSchema.extend({
  body: shortText(20000).default(""),
  tags: tagsSchema.default([]),
  links: z.array(linkSchema).max(50).default([]),
  attachments: attachmentsField,
});

export const selfStringContentSchema = notebookSchema.extend({
  interpretation: shortText(20000).default(""),
  tags: tagsSchema.default([]),
  links: z.array(linkSchema).max(50).default([]),
  attachments: attachmentsField,
});

export const stage1Schema = z.object({
  hook: shortText(2000).default(""),
  centralQuestion: shortText(1000).default(""),
  questions: z.array(shortText(500)).max(30).default([]),
  initialUnderstanding: shortText(20000).default(""),
  reasonsToInvestigate: z.array(shortText(500)).max(30).default([]),
});

export const stage2Schema = z.object({
  explanation: shortText(40000).default(""),
  principles: z.array(shortText(1000)).max(50).default([]),
  mechanisms: shortText(40000).default(""),
  history: shortText(20000).default(""),
  mathematics: shortText(20000).default(""),
  applications: z.array(shortText(1000)).max(50).default([]),
  examples: z.array(shortText(2000)).max(50).default([]),
  relatedConcepts: z.array(shortText(200)).max(50).default([]),
  furtherQuestions: z.array(shortText(500)).max(50).default([]),
  sources: z.array(sourceSchema).max(50).default([]),
  /** Tables, graphs and diagrams generated with the deep explanation. */
  visuals: z.array(observationVisualSchema).max(6).default([]),
  /**
   * Your answer against the record, scored. Lives with Stage 2, so it is
   * hidden until Stage 2 is revealed (ADR 0004, ADR 0010).
   */
  comparison: comparisonSchema.optional(),
});

export const connectionKinds = [
  "shared-principle",
  "similarity",
  "difference",
  "mechanism",
  "cross-disciplinary",
  "application",
  "contradiction",
  "implication",
  "hypothesis",
] as const;

export const connectionKindSchema = z.enum(connectionKinds);

export const observationContentSchema = notebookSchema.extend({
  tags: tagsSchema.default([]),
  links: z.array(linkSchema).max(50).default([]),
  attachments: attachmentsField,
  stage1: stage1Schema.default({
    hook: "",
    centralQuestion: "",
    questions: [],
    initialUnderstanding: "",
    reasonsToInvestigate: [],
  }),
  sources: z.array(sourceSchema).max(50).default([]),
  /** Final review from the historical guide, saved after the Stage 2 reveal. */
  guideReview: guideReviewSchema.optional(),
});

export const connectionContentSchema = notebookSchema.extend({
  kind: connectionKindSchema.default("shared-principle"),
  explanation: shortText(20000).default(""),
  analysis: shortText(20000).default(""),
  memberIds: z.array(z.uuid()).max(30).default([]),
  attachments: attachmentsField,
  sources: z.array(sourceSchema).max(50).default([]),
});

/** Which entity types a link may point at, per source type (ADR 0005). */
export const allowedLinkTargets: Record<string, string[]> = {
  self_observation: ["self_observation", "observation", "self_string"],
  self_string: ["self_observation", "observation", "self_string", "connection"],
  observation: ["observation", "connection"],
  connection: ["observation"],
};

export type SelfObservationContent = z.infer<
  typeof selfObservationContentSchema
>;
export type SelfStringContent = z.infer<typeof selfStringContentSchema>;
export type ObservationContent = z.infer<typeof observationContentSchema>;
export type ConnectionContent = z.infer<typeof connectionContentSchema>;
export type Stage1 = z.infer<typeof stage1Schema>;
export type Stage2 = z.infer<typeof stage2Schema>;
export type Notebook = z.infer<typeof notebookSchema>;
export type { Attachment } from "@/lib/entities/attachments";
export type { Comparison } from "@/lib/entities/comparison";
