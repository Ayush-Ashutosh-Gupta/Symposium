import { z } from "zod";
import {
  checklistItemSchema,
  connectionKindSchema,
  equationSchema,
  linkSchema,
  noteItemSchema,
  sourceSchema,
  stage1Schema,
  stage2Schema,
  tagsSchema,
} from "@/lib/entities/content";

export const entityTypeSchema = z.enum([
  "observation",
  "self_observation",
  "connection",
  "self_string",
]);

export const entityTitleSchema = z
  .string()
  .trim()
  .min(1, "Give it a title so you can find it later.")
  .max(160, "Keep the title to 160 characters or fewer.");

export const entityNoteSchema = z
  .string()
  .trim()
  .max(2000, "Keep the note to 2000 characters or fewer.");

export const createEntitySchema = z.object({
  entityType: entityTypeSchema,
  title: entityTitleSchema,
  note: entityNoteSchema.optional().default(""),
  /** Observations only: make Stage 1 and Stage 2 in the same step. */
  generateWithAi: z.boolean().optional().default(false),
});

export const observationExtrasSchema = z.object({
  id: z.uuid(),
  tags: z.array(z.string().trim().max(40)).max(12).default([]),
  summary: z.string().trim().max(2000).default(""),
  selfString: z
    .object({
      title: z.string().trim().max(160).default(""),
      interpretation: z.string().trim().max(20000).default(""),
    })
    .default({ title: "", interpretation: "" }),
  relatedTitles: z
    .array(
      z.object({
        title: z.string().trim().max(160),
        shared: z.string().trim().max(300).default(""),
      }),
    )
    .max(8)
    .default([]),
});

export const deleteEntitySchema = z.object({ id: z.uuid() });

export const updateEntitySchema = z.object({
  id: z.uuid(),
  title: entityTitleSchema,
  summary: entityNoteSchema.default(""),
});

/** Free-form content payload; the server re-parses it per entity type. */
export const updateContentSchema = z.object({
  id: z.uuid(),
  content: z.record(z.string(), z.unknown()),
});

export const saveStage1Schema = z.object({
  id: z.uuid(),
  stage1: stage1Schema,
});
export const saveStage2Schema = z.object({
  id: z.uuid(),
  stage2: stage2Schema,
});

export const notebookOpSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["note", "equation", "checklist"]),
  op: z.enum(["add", "update", "delete", "toggle"]),
  itemId: z.uuid().optional(),
  text: z.string().trim().max(4000).optional(),
  label: z.string().trim().max(120).optional(),
});

export const studySessionSchema = z.object({
  entityId: z.uuid().optional(),
  seconds: z.number().int().min(1).max(86400),
});

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Give a display name.")
    .max(80, "Keep it to 80 characters or fewer."),
});

export const settingsSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  workspaceName: z.string().trim().min(1).max(80).optional(),
  aiConsentForPersonal: z.boolean().optional(),
});

export const aiDraftSchema = z.object({
  entityId: z.uuid(),
  target: z.enum(["stage1", "stage2", "expand", "connections", "observation"]),
  /** Must be true when personal content is sent. Checked on the server. */
  consent: z.boolean().default(false),
});

export {
  checklistItemSchema,
  connectionKindSchema,
  equationSchema,
  linkSchema,
  noteItemSchema,
  sourceSchema,
  stage1Schema,
  stage2Schema,
  tagsSchema,
};

export type CreateEntityInput = z.infer<typeof createEntitySchema>;
export type FieldErrors = Record<string, string>;

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the values and try again.";
}
