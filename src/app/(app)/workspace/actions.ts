"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/session";
import {
  toFieldErrors,
  firstError,
  createEntitySchema,
  deleteEntitySchema,
  updateEntitySchema,
  updateContentSchema,
  saveStage1Schema,
  saveStage2Schema,
  observationExtrasSchema,
  notebookOpSchema,
  studySessionSchema,
  profileSchema,
  settingsSchema,
  type FieldErrors,
} from "@/lib/entities/validation";
import {
  addAttachment,
  createEntity,
  deleteEntity,
  updateEntityMeta,
  updateEntityContent,
  saveStage1,
  saveStage2,
  saveObservationExtras,
  revealStage2 as revealStage2Query,
  hideStage2 as hideStage2Query,
  updateNotebook,
  logStudySession,
  getEntity,
  removeAttachment,
  saveComparison,
  saveGuideReview,
  updateProfile,
  updateSettings,
} from "@/lib/entities/queries";
import { z } from "zod";
import { parseNotebook, stage2CompletenessError } from "@/lib/entities/domain";
import { stage2Schema } from "@/lib/entities/content";
import { attachmentSchema, type Attachment } from "@/lib/entities/attachments";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ATTACHMENTS_BUCKET, attachmentPath } from "@/lib/entities/queries";
import type { Stage2 } from "@/lib/entities/content";
import { draftComparisonServer } from "@/lib/ai/server-comparison";

export type CreateEntityState = {
  status: "idle" | "saved" | "error";
  message?: string;
  fieldErrors?: FieldErrors;
  entityId?: string;
  aiWarning?: string;
};

export type ActionState = {
  ok: boolean;
  message?: string;
  stage2?: Stage2 | null;
};

async function requireUser() {
  return getSessionUser();
}

export type AttachmentState =
  { ok: true; attachments: Attachment[] } | { ok: false; message: string };

function failAction(message: string): { ok: false; message: string } {
  return { ok: false, message };
}

/**
 * Upload one file's bytes to the private bucket, then save its metadata
 * (ADR 0009). The path is fixed on the server: user, entry, file — so a
 * client cannot place a file in someone else's folder.
 */
export async function uploadAttachmentAction(input: {
  entityId: string;
  attachment: Attachment;
  fileBase64: string;
}): Promise<AttachmentState> {
  const user = await requireUser();
  if (!user) return failAction("You need an account for that.");
  const parsedAttachment = attachmentSchema.safeParse(input.attachment);
  if (!parsedAttachment.success)
    return failAction("That attachment is not valid.");
  const attachment = parsedAttachment.data;
  const entity = await getEntity(user.id, input.entityId);
  if (!entity.ok) return failAction(entity.message);
  const path = attachmentPath(
    user.id,
    input.entityId,
    attachment.id,
    attachment.name,
  );
  if (attachment.storagePath && attachment.storagePath !== path) {
    return failAction("That file path does not belong to this entry.");
  }
  let bytes: Buffer;
  try {
    bytes = Buffer.from(input.fileBase64, "base64");
  } catch {
    return failAction("That file could not be read.");
  }
  if (bytes.byteLength === 0) return failAction("That file is empty.");
  const supabase = await getSupabaseServerClient();
  if (!supabase) return failAction("Supabase is not configured.");
  const { error: uploadError } = await supabase.storage
    .from(ATTACHMENTS_BUCKET)
    .upload(path, bytes, {
      contentType: attachment.mimeType || undefined,
      upsert: true,
    });
  if (uploadError) {
    return failAction("The file could not be uploaded. Try again.");
  }
  const saved = await addAttachment(user.id, input.entityId, {
    ...attachment,
    storagePath: path,
    url: "",
  });
  if (!saved.ok) {
    await supabase.storage.from(ATTACHMENTS_BUCKET).remove([path]);
    return failAction(saved.message);
  }
  return { ok: true, attachments: saved.data };
}

/** Remove one attachment from an entry (bytes and metadata). */
export async function removeAttachmentAction(input: {
  entityId: string;
  attachmentId: string;
}): Promise<AttachmentState> {
  const user = await requireUser();
  if (!user) return failAction("You need an account for that.");
  const result = await removeAttachment(
    user.id,
    input.entityId,
    input.attachmentId,
  );
  if (!result.ok) return failAction(result.message);
  return { ok: true, attachments: result.data };
}

/**
 * Every action verifies the session itself and parses input again.
 * The client is never trusted for identity or shape.
 */
export async function createEntityAction(input: {
  entityType: string;
  title: string;
  note: string;
  generateWithAi?: boolean;
  attachmentContextText?: string;
}): Promise<CreateEntityState> {
  const user = await requireUser();
  if (!user)
    return {
      status: "error",
      message: "Your session ended. Sign in again to continue.",
    };
  const parsed = createEntitySchema.safeParse(input);
  if (!parsed.success)
    return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  const result = await createEntity(user.id, parsed.data);
  if (!result.ok) return { status: "error", message: result.message };
  let aiWarning: string | undefined;
  revalidatePath("/workspace");
  revalidatePath("/graph");
  return { status: "saved", entityId: result.data.id, aiWarning };
}

export async function deleteEntityAction(input: {
  id: string;
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = deleteEntitySchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "That entry could not be identified." };
  const result = await deleteEntity(user.id, parsed.data.id);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  revalidatePath("/graph");
  return { ok: true };
}

export async function updateEntityAction(input: {
  id: string;
  title: string;
  summary: string;
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = updateEntitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const result = await updateEntityMeta(
    user.id,
    parsed.data.id,
    parsed.data.title,
    parsed.data.summary,
  );
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  return { ok: true };
}

export async function updateContentAction(input: {
  id: string;
  content: Record<string, unknown>;
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = updateContentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const result = await updateEntityContent(
    user.id,
    parsed.data.id,
    parsed.data.content,
  );
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  revalidatePath("/graph");
  return { ok: true };
}

export async function saveStage1Action(input: unknown): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = saveStage1Schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const result = await saveStage1(user.id, parsed.data.id, parsed.data.stage1);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  return { ok: true };
}

/** Save only the research notes text (max 20000 chars). Never reveals Stage 2. */
export async function saveResearchNotesAction(input: {
  id: string;
  text: string;
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const idResult = z.uuid().safeParse(input.id);
  if (!idResult.success)
    return { ok: false, message: "That entry does not exist." };
  const text = (input.text ?? "").trim().slice(0, 20000);
  const existing = await getEntity(user.id, input.id);
  if (!existing.ok) return { ok: false, message: existing.message };
  const content = existing.data.content as Record<string, unknown>;
  const parsed = updateContentSchema.safeParse({
    id: input.id,
    content: { ...content, researchNotes: text },
  });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const result = await updateEntityContent(
    user.id,
    parsed.data.id,
    parsed.data.content,
  );
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  return { ok: true };
}

export async function saveStage2Action(input: unknown): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = saveStage2Schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const result = await saveStage2(user.id, parsed.data.id, parsed.data.stage2);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  return { ok: true };
}

/** The only action that returns a Stage 2 body. Authorization happens here. */
export async function revealStage2Action(input: {
  id: string;
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = deleteEntitySchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "That entry could not be identified." };
  const result = await revealStage2Query(user.id, parsed.data.id);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  return { ok: true, stage2: result.data.stage2 };
}

export async function hideStage2Action(input: {
  id: string;
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = deleteEntitySchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "That entry could not be identified." };
  const result = await hideStage2Query(user.id, parsed.data.id);
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true };
}

export async function notebookAction(input: unknown): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = notebookOpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const op = parsed.data;

  const existing = await getEntity(user.id, op.id);
  if (!existing.ok) return { ok: false, message: existing.message };
  const notebook = { ...parseNotebook(existing.data.content as never) };
  const now = new Date().toISOString();

  if (op.kind === "note") {
    notebook.notes = [...notebook.notes];
    if (op.op === "add") {
      if (!op.text?.trim())
        return { ok: false, message: "Write the note first." };
      notebook.notes.push({
        id: crypto.randomUUID(),
        text: op.text.trim(),
        createdAt: now,
      });
    } else if (op.op === "update" && op.itemId && op.text?.trim()) {
      notebook.notes = notebook.notes.map((n) =>
        n.id === op.itemId ? { ...n, text: op.text!.trim() } : n,
      );
    } else if (op.op === "delete" && op.itemId) {
      notebook.notes = notebook.notes.filter((n) => n.id !== op.itemId);
    }
  } else if (op.kind === "equation") {
    notebook.equations = [...notebook.equations];
    if (op.op === "add") {
      if (!op.text?.trim())
        return { ok: false, message: "Write the equation first." };
      notebook.equations.push({
        id: crypto.randomUUID(),
        label: op.label?.trim() ?? "",
        body: op.text.trim(),
      });
    } else if (op.op === "update" && op.itemId && op.text?.trim()) {
      notebook.equations = notebook.equations.map((e) =>
        e.id === op.itemId
          ? { ...e, body: op.text!.trim(), label: op.label?.trim() ?? e.label }
          : e,
      );
    } else if (op.op === "delete" && op.itemId) {
      notebook.equations = notebook.equations.filter((e) => e.id !== op.itemId);
    }
  } else {
    notebook.checklist = [...notebook.checklist];
    if (op.op === "add") {
      if (!op.text?.trim())
        return { ok: false, message: "Write the item first." };
      notebook.checklist.push({
        id: crypto.randomUUID(),
        text: op.text.trim(),
        done: false,
      });
    } else if (op.op === "toggle" && op.itemId) {
      notebook.checklist = notebook.checklist.map((c) =>
        c.id === op.itemId ? { ...c, done: !c.done } : c,
      );
    } else if (op.op === "delete" && op.itemId) {
      notebook.checklist = notebook.checklist.filter((c) => c.id !== op.itemId);
    }
  }

  const result = await updateNotebook(user.id, op.id, notebook);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  return { ok: true };
}

export async function studyAction(input: unknown): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = studySessionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const result = await logStudySession(
    user.id,
    parsed.data.entityId,
    parsed.data.seconds,
  );
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  revalidatePath("/profile");
  return { ok: true };
}

export async function profileAction(input: unknown): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  if (parsed.data.displayName !== undefined) {
    const name = profileSchema.safeParse({
      displayName: parsed.data.displayName,
    });
    if (!name.success) return { ok: false, message: firstError(name.error) };
    const r = await updateProfile(user.id, name.data.displayName);
    if (!r.ok) return { ok: false, message: r.message };
  }
  const result = await updateSettings(user.id, {
    workspaceName: parsed.data.workspaceName,
    aiConsentForPersonal: parsed.data.aiConsentForPersonal,
  });
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/profile");
  revalidatePath("/workspace");
  return { ok: true };
}

/* ----------------------------------- AI (M04) ----------------------------------- */

export async function saveObservationExtrasAction(input: {
  id: string;
  tags?: string[];
  summary?: string;
  selfString?: { title: string; interpretation: string };
  relatedTitles?: { title: string; shared?: string }[];
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = observationExtrasSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const result = await saveObservationExtras(
    user.id,
    parsed.data.id,
    parsed.data,
  );
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  revalidatePath("/graph");
  return { ok: true };
}

export type ComparisonActionState =
  | { ok: true; comparison: import("@/lib/entities/comparison").Comparison }
  | { ok: false; message: string };

/** Save the guide's final review after the Stage 2 reveal. */
export async function saveGuideReviewAction(input: {
  id: string;
  review: unknown;
}): Promise<ActionState> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const idResult = z.uuid().safeParse(input.id);
  if (!idResult.success)
    return { ok: false, message: "That entry does not exist." };
  const result = await saveGuideReview(user.id, input.id, input.review);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/workspace");
  return { ok: true };
}

/**
 * Compare the user's own answer with the record, and save the result with
 * Stage 2 (ADR 0010). Hidden until Stage 2 is revealed; never saves a
 * partial comparison; offers the same loud failure as Stage 2.
 */
export async function compareAction(input: {
  id: string;
  source: "typed" | "stage2";
  answerText?: string;
  model?: string;
}): Promise<ComparisonActionState> {
  const user = await requireUser();
  if (!user) return { ok: false, message: "You need an account for that." };
  const idResult = z.uuid().safeParse(input.id);
  if (!idResult.success)
    return { ok: false, message: "That entry does not exist." };
  const entity = await getEntity(user.id, input.id);
  if (!entity.ok) return { ok: false, message: entity.message };
  if (!entity.data.revealedAt) {
    return {
      ok: false,
      message: "Reveal Stage 2 first. The comparison opens after that.",
    };
  }
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };
  const { data, error } = await supabase
    .from("entities")
    .select("stage2_content")
    .eq("id", input.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error)
    return {
      ok: false,
      message: "The comparison could not be saved. Try again.",
    };
  if (!data) return { ok: false, message: "That entry does not exist." };
  const stage2 = stage2Schema.safeParse(data.stage2_content).success
    ? (stage2Schema.parse(data.stage2_content) as Stage2)
    : null;
  if (!stage2 || stage2CompletenessError(stage2)) {
    return { ok: false, message: "There is no Stage 2 to compare with yet." };
  }
  const recordText = [
    stage2.explanation,
    stage2.mechanisms,
    stage2.history,
    stage2.mathematics,
    ...stage2.principles,
    ...stage2.applications,
    ...stage2.examples,
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n\n");
  const answerText =
    input.source === "stage2" ? recordText : (input.answerText ?? "").trim();
  if (!answerText) {
    return {
      ok: false,
      message:
        input.source === "stage2"
          ? "There is no Stage 2 answer to use yet."
          : "Write your answer first, or use your Stage 2 answer.",
    };
  }
  // If the user picks the Stage 2 answer, compare their saved Stage 1
  // understanding with the record when no typed answer is given.
  const effectiveAnswer =
    input.source === "stage2" && !(input.answerText ?? "").trim()
      ? (entity.data.note ?? "").trim() || answerText
      : answerText;
  const drafted = await draftComparisonServer({
    title: entity.data.title,
    recordText,
    answerText: effectiveAnswer,
    source: input.source,
    model: input.model,
  });
  if (!drafted.ok) return { ok: false, message: drafted.message };
  const saved = await saveComparison(
    user.id,
    input.id,
    drafted.data,
    effectiveAnswer,
  );
  if (!saved.ok) return { ok: false, message: saved.message };
  return { ok: true, comparison: saved.data };
}
