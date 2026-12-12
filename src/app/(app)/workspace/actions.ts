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
  aiDraftSchema,
  type FieldErrors,
} from "@/lib/entities/validation";
import {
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
  getProfile,
  updateProfile,
  updateSettings,
  listEntities,
  saveWholeObservation,
} from "@/lib/entities/queries";
import { parseNotebook } from "@/lib/entities/domain";
import {
  draftStage1,
  draftStage2,
  draftExpansion,
  draftObservation,
} from "@/lib/ai/vireonix";
import type { Stage2 } from "@/lib/entities/content";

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

/**
 * Every action verifies the session itself and parses input again.
 * The client is never trusted for identity or shape.
 */
export async function createEntityAction(input: {
  entityType: string;
  title: string;
  note: string;
  generateWithAi?: boolean;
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
  if (parsed.data.generateWithAi && parsed.data.entityType === "observation") {
    const existing = await listEntities(user.id);
    const draft = await draftObservation({
      title: parsed.data.title,
      note: parsed.data.note,
      relatedTitles: existing.ok ? existing.data.map((e) => e.title) : [],
    });
    if (draft.ok) {
      const saved = await saveWholeObservation(
        user.id,
        result.data.id,
        draft.data.stage1,
        draft.data.stage2,
      );
      if (!saved.ok) {
        aiWarning = "The entry was saved, but the AI text was not stored.";
      } else {
        const extras = await saveObservationExtras(user.id, result.data.id, {
          tags: draft.data.tags,
          summary: draft.data.summary,
          selfString: draft.data.selfString,
          relatedTitles: draft.data.relatedTitles,
        });
        if (!extras.ok) aiWarning = extras.message;
        else if (draft.data.partial) aiWarning = draft.data.partial;
      }
    } else {
      aiWarning =
        "The entry was saved without AI text. Open it and use Generate whole Observation, or write it yourself.";
    }
  }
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
  relatedTitles?: string[];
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

export async function aiDraftAction(
  input: unknown,
): Promise<ActionState & { draft?: unknown }> {
  const user = await requireUser();
  if (!user)
    return { ok: false, message: "Your session ended. Sign in again." };
  const parsed = aiDraftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const { entityId, target, consent } = parsed.data;

  const entity = await getEntity(user.id, entityId);
  if (!entity.ok) return { ok: false, message: entity.message };

  const personal =
    entity.data.entityType === "self_observation" ||
    entity.data.entityType === "self_string";
  if (personal) {
    const profile = await getProfile(user.id, user.email);
    const allowed =
      profile.ok && profile.data.settings.aiConsentForPersonal && consent;
    if (!allowed) {
      return {
        ok: false,
        message:
          "Personal entries are never sent to AI without your consent. Turn on AI consent in Profile and confirm it here.",
      };
    }
  }

  if (target === "observation") {
    if (entity.data.entityType !== "observation")
      return {
        ok: false,
        message: "A whole Observation is for Observations only.",
      };
    const all = await listEntities(user.id);
    const draft = await draftObservation({
      title: entity.data.title,
      note: entity.data.note ?? "",
      relatedTitles: all.ok ? all.data.map((e) => e.title) : [],
    });
    if (!draft.ok) return { ok: false, message: draft.message };
    return { ok: true, draft: draft.data, message: draft.data.partial };
  }
  if (target === "stage1") {
    if (entity.data.entityType !== "observation")
      return { ok: false, message: "Stage 1 is for Observations." };
    const draft = await draftStage1(entity.data.title);
    if (!draft.ok) return { ok: false, message: draft.message };
    return { ok: true, draft: draft.data };
  }
  if (target === "stage2") {
    if (entity.data.entityType !== "observation")
      return { ok: false, message: "Stage 2 is for Observations." };
    const draft = await draftStage2(entity.data.title);
    if (!draft.ok) return { ok: false, message: draft.message };
    return { ok: true, draft: draft.data };
  }
  if (target === "expand") {
    const content = entity.data.content as {
      body?: string;
      interpretation?: string;
      explanation?: string;
    };
    const text =
      content.body ||
      content.interpretation ||
      content.explanation ||
      entity.data.note ||
      "";
    if (!text.trim())
      return {
        ok: false,
        message: "Write some text first, then ask AI to expand it.",
      };
    const draft = await draftExpansion(text);
    if (!draft.ok) return { ok: false, message: draft.message };
    return { ok: true, draft: draft.data };
  }
  // connections: suggest related entries from the user's own list (no AI text is saved)
  const all = await listEntities(user.id);
  if (!all.ok) return { ok: false, message: all.message };
  const others = all.data.filter(
    (e) => e.id !== entityId && e.entityType === "observation",
  );
  return {
    ok: true,
    draft: { candidates: others.map((e) => ({ id: e.id, title: e.title })) },
  };
}
