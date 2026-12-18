import "server-only";

import type { EntityType, Json } from "@/lib/supabase/database.types";
import {
  attachmentError,
  cleanAttachments,
  type Attachment,
} from "@/lib/entities/attachments";
import {
  cleanComparison,
  comparisonCompletenessError,
  parseComparison,
  type Comparison,
} from "@/lib/entities/comparison";
import { guideReviewSchema } from "@/lib/entities/guide-review";
import { hideGuideReviewBeforeReveal } from "@/lib/entities/guide-review";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { CreateEntityInput } from "@/lib/entities/validation";
import {
  cleanTags,
  connectionContentSchema,
  notebookSchema,
  observationContentSchema,
  selfObservationContentSchema,
  selfStringContentSchema,
  stage2Schema,
  type Notebook,
  type Stage2,
} from "@/lib/entities/content";
import {
  emptyContent,
  matchRelatedTitles,
  parseContent,
  parseStage2,
  linkSubjectOf,
  stage2CompletenessError,
  validateLinks,
  type EntityContent,
  type RelatedSuggestion,
} from "@/lib/entities/domain";

export type Workspace = { id: string; name: string };

export type EntityRecord = {
  id: string;
  entityType: EntityType;
  title: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  content: EntityContent;
  revealedAt: string | null;
  hasStage2: boolean;
};

export type EntityDetail = EntityRecord & {
  stage1: import("@/lib/entities/content").Stage1 | null;
};

/**
 * Save the guide's final review on an Observation. It merges into the latest
 * saved content on the server so it never overwrites fresh user edits.
 */
export async function saveGuideReview(
  userId: string,
  id: string,
  rawReview: unknown,
): Promise<QueryResult<import("@/lib/entities/guide-review").GuideReview>> {
  const parsed = guideReviewSchema.safeParse(rawReview);
  if (!parsed.success) return fail("The review is not valid.");
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  if (existing.data.entityType !== "observation") {
    return fail("Only Observations carry a guide review.");
  }
  if (!existing.data.revealedAt) {
    return fail("Reveal Stage 2 first. The full review opens after that.");
  }
  const content = existing.data.content as Record<string, unknown>;
  const saved = await updateEntityContent(userId, id, {
    ...content,
    guideReview: parsed.data,
  });
  if (!saved.ok) return saved;
  return { ok: true, data: parsed.data };
}

/**
 * Save the AI extras of a whole Observation: tags, summary, the suggested
 * Self-String and links to entries the AI named. The Self-String is created
 * only when it has a title, and already-linked entries are kept. The user
 * can edit or delete everything afterwards. This never reveals Stage 2.
 */
export async function saveObservationExtras(
  userId: string,
  id: string,
  extras: {
    tags?: string[];
    summary?: string;
    selfString?: { title: string; interpretation: string };
    relatedTitles?: (string | RelatedSuggestion)[];
  },
): Promise<QueryResult<EntityRecord>> {
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  if (existing.data.entityType !== "observation") {
    return fail("Only Observations carry AI-made strings and tags.");
  }
  const content = existing.data
    .content as import("@/lib/entities/content").ObservationContent;

  let links =
    (
      content as {
        links?: { targetId: string; targetType: EntityType; note: string }[];
      }
    ).links ?? [];
  const relatedTitles = extras.relatedTitles ?? [];
  if (relatedTitles.length > 0) {
    const all = await listEntities(userId);
    if (!all.ok) return all;
    const sourceSubject = linkSubjectOf({
      id,
      entityType: "observation",
      title: existing.data.title,
      note: extras.summary?.trim() || existing.data.note,
      content: { ...content, tags: cleanTags(extras.tags ?? []) },
    });
    const matched = matchRelatedTitles(
      all.data,
      relatedTitles,
      id,
      "observation",
      sourceSubject,
    );
    const have = new Set(links.map((link) => link.targetId));
    links = [...links, ...matched.filter((link) => !have.has(link.targetId))];
    const own = new Map(all.data.map((e) => [e.id, e.entityType]));
    const linkError = validateLinks("observation", links, own);
    if (linkError) return fail(linkError);
  }

  const nextContent = {
    ...content,
    tags: cleanTags(extras.tags ?? []),
    ...(links.length > 0 ? { links } : {}),
  };
  const saved = await updateEntityContent(userId, id, nextContent);
  if (!saved.ok) return saved;

  const summary = extras.summary?.trim() ?? "";
  if (summary) {
    const noted = await updateEntityMeta(
      userId,
      id,
      existing.data.title,
      summary,
    );
    if (!noted.ok) return noted;
  }

  const stringTitle = extras.selfString?.title.trim() ?? "";
  if (stringTitle) {
    const created = await createEntity(userId, {
      entityType: "self_string",
      title: stringTitle.slice(0, 160),
      note: "",
      generateWithAi: false,
    });
    if (created.ok) {
      const body = extras.selfString?.interpretation.trim() ?? "";
      await updateEntityContent(userId, created.data.id, {
        interpretation: body,
        tags: cleanTags(extras.tags ?? []),
        links: [
          {
            targetId: id,
            targetType: "observation" as const,
            note: `Created from “${existing.data.title}”. You can edit or remove this link.`,
          },
        ],
      });
    }
  }
  return saved;
}

/** Save a whole generated Observation at once. This never reveals Stage 2. */
export async function saveWholeObservation(
  userId: string,
  id: string,
  stage1: import("@/lib/entities/content").Stage1,
  stage2: Stage2,
): Promise<QueryResult<EntityRecord>> {
  const s1 = await saveStage1(userId, id, stage1);
  if (!s1.ok) return s1;
  return saveStage2(userId, id, stage2);
}

export type QueryResult<T> =
  { ok: true; data: T } | { ok: false; message: string };

const GENERIC_ERROR = "The database did not answer. Try again in a moment.";
const LIST_COLUMNS =
  "id, entity_type, title, summary, content, revealed_at, stage2_content, created_at, updated_at";

function fail(message: string): QueryResult<never> {
  return { ok: false, message };
}

export async function getWorkspace(
  userId: string,
): Promise<QueryResult<Workspace | null>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("workspaces")
    .select("id, name")
    .eq("user_id", userId)
    .eq("is_default", true)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  return { ok: true, data: data ?? null };
}

function toRecord(row: {
  id: string;
  entity_type: EntityType;
  title: string;
  summary: string | null;
  content: Json;
  revealed_at: string | null;
  stage2_content: Json | null;
  created_at: string;
  updated_at: string;
}): EntityRecord {
  const parsedContent = parseContent(row.entity_type, row.content);
  const content = hideGuideReviewBeforeReveal(
    parsedContent as unknown as Record<string, unknown>,
    row.revealed_at !== null,
  ) as unknown as EntityRecord["content"];
  return {
    id: row.id,
    entityType: row.entity_type,
    title: row.title,
    note: row.summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    content,
    revealedAt: row.revealed_at,
    hasStage2:
      row.stage2_content != null &&
      stage2CompletenessError(parseStage2(row.stage2_content)) === null,
  };
}

/** List without revealing Stage 2 bodies — only whether one exists. */
export async function listEntities(
  userId: string,
): Promise<QueryResult<EntityRecord[]>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("entities")
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return fail(GENERIC_ERROR);
  return { ok: true, data: (data ?? []).map(toRecord) };
}

export async function getEntity(
  userId: string,
  id: string,
): Promise<QueryResult<EntityRecord>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("entities")
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  if (!data) return fail("That entry does not exist.");
  return { ok: true, data: toRecord(data) };
}

export async function createEntity(
  userId: string,
  input: CreateEntityInput,
): Promise<QueryResult<EntityRecord>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const workspace = await getWorkspace(userId);
  if (!workspace.ok) return workspace;
  if (!workspace.data) return fail("This account has no workspace yet.");

  const content = emptyContent(input.entityType);
  const { data, error } = await supabase
    .from("entities")
    .insert({
      user_id: userId,
      workspace_id: workspace.data.id,
      entity_type: input.entityType,
      title: input.title,
      summary: input.note ? input.note : null,
      content: content as unknown as Json,
    })
    .select(LIST_COLUMNS)
    .single();
  if (error || !data) return fail(GENERIC_ERROR);
  return { ok: true, data: toRecord(data) };
}

export async function updateEntityMeta(
  userId: string,
  id: string,
  title: string,
  summary: string,
): Promise<QueryResult<EntityRecord>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("entities")
    .update({ title, summary: summary ? summary : null })
    .eq("id", id)
    .eq("user_id", userId)
    .select(LIST_COLUMNS)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  if (!data) return fail("That entry does not exist any more.");
  return { ok: true, data: toRecord(data) };
}

const contentSchemaFor = {
  self_observation: selfObservationContentSchema,
  self_string: selfStringContentSchema,
  observation: observationContentSchema,
  connection: connectionContentSchema,
} as const;

export async function updateEntityContent(
  userId: string,
  id: string,
  raw: unknown,
): Promise<QueryResult<EntityRecord>> {
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  const type = existing.data.entityType;

  const parsed = contentSchemaFor[type].safeParse(raw);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "The content is not valid.");
  }

  const links =
    "links" in parsed.data && Array.isArray(parsed.data.links)
      ? parsed.data.links
      : [];
  if (links.length > 0) {
    const all = await listEntities(userId);
    if (!all.ok) return all;
    const own = new Map(all.data.map((e) => [e.id, e.entityType]));
    const linkError = validateLinks(type, links, own);
    if (linkError) return fail(linkError);
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("entities")
    .update({ content: parsed.data as unknown as Json })
    .eq("id", id)
    .eq("user_id", userId)
    .select(LIST_COLUMNS)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  if (!data) return fail("That entry does not exist any more.");
  return { ok: true, data: toRecord(data) };
}

export async function saveStage1(
  userId: string,
  id: string,
  stage1: import("@/lib/entities/content").Stage1,
): Promise<QueryResult<EntityRecord>> {
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  if (existing.data.entityType !== "observation") {
    return fail("Only Observations have a heuristic stage.");
  }
  const content = existing.data
    .content as import("@/lib/entities/content").ObservationContent;
  return updateEntityContent(userId, id, { ...content, stage1 });
}

/** Save Stage 2. This never reveals it: the reveal column is untouched. */
export async function saveStage2(
  userId: string,
  id: string,
  stage2: Stage2,
): Promise<QueryResult<EntityRecord>> {
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  if (
    existing.data.entityType !== "observation" &&
    existing.data.entityType !== "connection"
  ) {
    return fail("Only Observations and Connections have a deep stage.");
  }
  const parsed = stage2Schema.safeParse(stage2);
  if (!parsed.success)
    return fail(parsed.error.issues[0]?.message ?? "Stage 2 is not valid.");
  const completeness = stage2CompletenessError(parsed.data);
  if (completeness)
    return fail(
      `${completeness} Nothing was saved. Write the deep explanation, or generate it again.`,
    );

  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("entities")
    .update({ stage2_content: parsed.data as unknown as Json })
    .eq("id", id)
    .eq("user_id", userId)
    .select(LIST_COLUMNS)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  if (!data) return fail("That entry does not exist any more.");
  return { ok: true, data: toRecord(data) };
}

/**
 * The one path that returns a Stage 2 body (ADR 0004).
 * Owner verified from the session id, then the reveal is recorded.
 */
export async function revealStage2(
  userId: string,
  id: string,
): Promise<QueryResult<{ stage2: Stage2 | null; revealedAt: string | null }>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("entities")
    .update({ revealed_at: now })
    .eq("id", id)
    .eq("user_id", userId)
    .select("stage2_content, revealed_at")
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  if (!data) return fail("That entry does not exist.");

  return {
    ok: true,
    data: {
      stage2: parseStage2(data.stage2_content),
      revealedAt: data.revealed_at,
    },
  };
}

export async function hideStage2(
  userId: string,
  id: string,
): Promise<QueryResult<boolean>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { error } = await supabase
    .from("entities")
    .update({ revealed_at: null })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return fail(GENERIC_ERROR);
  return { ok: true, data: true };
}

export const ATTACHMENTS_BUCKET = "attachments";

/** Path of one file in the private bucket: user, entry, file. */
export function attachmentPath(
  userId: string,
  entityId: string,
  attachmentId: string,
  name: string,
): string {
  const safe = name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 120) || "file";
  return `${userId}/${entityId}/${attachmentId}-${safe}`;
}

/** Signed links for one entry's files, so the browser can show them. */
async function signedAttachmentUrls(
  userId: string,
  attachments: Attachment[],
): Promise<Attachment[]> {
  if (attachments.length === 0) return attachments;
  const supabase = await getSupabaseServerClient();
  if (!supabase) return attachments;
  const paths = attachments.map((a) => a.storagePath).filter(Boolean);
  if (paths.length === 0) return attachments;
  const { data } = await supabase.storage
    .from(ATTACHMENTS_BUCKET)
    .createSignedUrls(paths, 60 * 60);
  const byPath = new Map<string, string>();
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) byPath.set(row.path, row.signedUrl);
  }
  return attachments.map((a) => ({
    ...a,
    url: a.storagePath ? (byPath.get(a.storagePath) ?? "") : "",
  }));
}

/** Attachments of one entry, with fresh signed links (ADR 0009). */
export async function listAttachments(
  userId: string,
  entityId: string,
): Promise<QueryResult<Attachment[]>> {
  const existing = await getEntity(userId, entityId);
  if (!existing.ok) return existing;
  const raw = (existing.data.content as Record<string, unknown>).attachments;
  const cleaned = cleanAttachments(raw);
  const withUrls = await signedAttachmentUrls(userId, cleaned);
  return { ok: true, data: withUrls };
}

/**
 * Save one attachment's metadata after the bytes are in Storage.
 * The same limits as the guest path. The caller uploads bytes first.
 */
export async function addAttachment(
  userId: string,
  entityId: string,
  attachment: Attachment,
): Promise<QueryResult<Attachment[]>> {
  const existing = await getEntity(userId, entityId);
  if (!existing.ok) return existing;
  const content = existing.data.content as Record<string, unknown>;
  const current = cleanAttachments(content.attachments);
  const error = attachmentError({
    name: attachment.name,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    currentCount: current.length,
  });
  if (error) return fail(error);
  const expected = attachmentPath(
    userId,
    entityId,
    attachment.id,
    attachment.name,
  );
  if (attachment.storagePath !== expected) {
    return fail("That file path does not belong to this entry.");
  }
  const next = [...current, { ...attachment, url: "" }];
  const saved = await updateEntityContent(userId, entityId, {
    ...existing.data.content,
    attachments: next,
  });
  if (!saved.ok) return saved;
  const withUrls = await signedAttachmentUrls(userId, next);
  return { ok: true, data: withUrls };
}

/** Remove one attachment: bytes from Storage, then metadata. */
export async function removeAttachment(
  userId: string,
  entityId: string,
  attachmentId: string,
): Promise<QueryResult<Attachment[]>> {
  const existing = await getEntity(userId, entityId);
  if (!existing.ok) return existing;
  const content = existing.data.content as Record<string, unknown>;
  const current = cleanAttachments(content.attachments);
  const found = current.find((a) => a.id === attachmentId);
  if (!found) return fail("That attachment does not exist.");
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  if (found.storagePath) {
    const { error } = await supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .remove([found.storagePath]);
    if (error) return fail("The file could not be removed. Try again.");
  }
  const next = current.filter((a) => a.id !== attachmentId);
  const saved = await updateEntityContent(userId, entityId, {
    ...existing.data.content,
    attachments: next,
  });
  if (!saved.ok) return saved;
  const withUrls = await signedAttachmentUrls(userId, next);
  return { ok: true, data: withUrls };
}

/**
 * Save a finished comparison with Stage 2 (ADR 0010). Authorized the same
 * way as Stage 2: owner only, reveal flag untouched, so the comparison
 * stays hidden until Stage 2 is revealed.
 */
export async function saveComparison(
  userId: string,
  id: string,
  comparison: unknown,
  answerText: string,
): Promise<QueryResult<Comparison>> {
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  if (
    existing.data.entityType !== "observation" &&
    existing.data.entityType !== "connection"
  ) {
    return fail("Only Observations and Connections have a deep stage.");
  }
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("entities")
    .select("stage2_content")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  if (!data) return fail("That entry does not exist.");
  const stage2 = parseStage2(data.stage2_content as Json);
  if (!stage2 || stage2CompletenessError(stage2)) {
    return fail("There is no Stage 2 to compare with yet.");
  }
  const cleaned = cleanComparison(comparison, answerText);
  if (!cleaned) {
    return fail(
      "The comparison is not complete. Nothing was saved. Try again.",
    );
  }
  const err = comparisonCompletenessError(cleaned);
  if (err) return fail(`${err} Nothing was saved. Try again.`);
  const nextStage2 = { ...stage2, comparison: cleaned };
  const { error: updateError } = await supabase
    .from("entities")
    .update({ stage2_content: nextStage2 as unknown as Json })
    .eq("id", id)
    .eq("user_id", userId);
  if (updateError) return fail(GENERIC_ERROR);
  return { ok: true, data: cleaned };
}

/** The saved comparison of an entry. Only returned after reveal. */
export async function getComparison(
  userId: string,
  id: string,
): Promise<QueryResult<Comparison | null>> {
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  if (!existing.data.revealedAt) return { ok: true, data: null };
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("entities")
    .select("stage2_content")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  if (!data) return fail("That entry does not exist.");
  const stage2 = parseStage2(data.stage2_content as Json);
  return { ok: true, data: parseComparison(stage2?.comparison) };
}

export async function deleteEntity(
  userId: string,
  id: string,
): Promise<QueryResult<{ id: string }>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  // Remove the entry's files first, while we can still read their paths.
  const existing = await getEntity(userId, id);
  if (existing.ok) {
    const paths = cleanAttachments(
      (existing.data.content as Record<string, unknown>).attachments,
    )
      .map((a) => a.storagePath)
      .filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from(ATTACHMENTS_BUCKET).remove(paths);
    }
  }
  const { data, error } = await supabase
    .from("entities")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) return fail(GENERIC_ERROR);
  if (!data || data.length === 0)
    return fail("That entry does not exist any more.");
  return { ok: true, data: { id: data[0].id } };
}

/* ------------------------------- notebook -------------------------------- */

export async function updateNotebook(
  userId: string,
  id: string,
  notebook: Notebook,
): Promise<QueryResult<EntityRecord>> {
  const existing = await getEntity(userId, id);
  if (!existing.ok) return existing;
  const parsed = notebookSchema.safeParse(notebook);
  if (!parsed.success) return fail("The notebook entry is not valid.");
  return updateEntityContent(userId, id, {
    ...existing.data.content,
    ...parsed.data,
  });
}

/* -------------------------------- study ---------------------------------- */

export async function logStudySession(
  userId: string,
  entityId: string | undefined,
  seconds: number,
): Promise<QueryResult<boolean>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const workspace = await getWorkspace(userId);
  if (!workspace.ok) return workspace;
  if (!workspace.data) return fail("This account has no workspace yet.");
  if (entityId) {
    const entity = await getEntity(userId, entityId);
    if (!entity.ok) return entity;
  }
  const { error } = await supabase.from("study_sessions").insert({
    user_id: userId,
    workspace_id: workspace.data.id,
    entity_id: entityId ?? null,
    seconds,
  });
  if (error) return fail(GENERIC_ERROR);
  return { ok: true, data: true };
}

export async function studyStats(
  userId: string,
): Promise<
  QueryResult<{ totalSeconds: number; sessions: number; weekSeconds: number }>
> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data, error } = await supabase
    .from("study_sessions")
    .select("seconds, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) return fail(GENERIC_ERROR);
  const rows = data ?? [];
  return {
    ok: true,
    data: {
      totalSeconds: rows.reduce((sum, r) => sum + r.seconds, 0),
      sessions: rows.length,
      weekSeconds: rows
        .filter((r) => r.created_at >= since)
        .reduce((s, r) => s + r.seconds, 0),
    },
  };
}

/* ------------------------------ profile ---------------------------------- */

export type Profile = {
  displayName: string | null;
  email: string;
  settings: { aiConsentForPersonal: boolean };
};

export async function getProfile(
  userId: string,
  email: string,
): Promise<QueryResult<Profile>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, settings")
    .eq("id", userId)
    .maybeSingle();
  if (error) return fail(GENERIC_ERROR);
  const settings = (data?.settings ?? {}) as { aiConsentForPersonal?: boolean };
  return {
    ok: true,
    data: {
      displayName: data?.display_name ?? null,
      email,
      settings: {
        aiConsentForPersonal: settings.aiConsentForPersonal === true,
      },
    },
  };
}

export async function updateProfile(
  userId: string,
  displayName: string,
): Promise<QueryResult<boolean>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName })
    .eq("id", userId);
  if (error) return fail(GENERIC_ERROR);
  return { ok: true, data: true };
}

export async function updateSettings(
  userId: string,
  patch: { workspaceName?: string; aiConsentForPersonal?: boolean },
): Promise<QueryResult<boolean>> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return fail("Supabase is not configured.");
  const profile = await supabase
    .from("profiles")
    .select("settings")
    .eq("id", userId)
    .maybeSingle();
  const merged = {
    ...((profile.data?.settings as object | null) ?? {}),
    ...patch,
  };
  const { error } = await supabase
    .from("profiles")
    .update({ settings: merged as Json })
    .eq("id", userId);
  if (error) return fail(GENERIC_ERROR);

  if (patch.workspaceName) {
    const workspace = await getWorkspace(userId);
    if (workspace.ok && workspace.data) {
      await supabase
        .from("workspaces")
        .update({ name: patch.workspaceName })
        .eq("id", workspace.data.id)
        .eq("user_id", userId);
    }
  }
  return { ok: true, data: true };
}

/* ------------------------------- export ---------------------------------- */

export async function exportEntities(
  userId: string,
): Promise<QueryResult<EntityRecord[]>> {
  return listEntities(userId);
}

/** Import many entries (Live Download / import). Validates each row. */
export async function importEntities(
  userId: string,
  rows: { entityType: EntityType; title: string; note?: string }[],
): Promise<QueryResult<number>> {
  let count = 0;
  for (const row of rows.slice(0, 200)) {
    const result = await createEntity(userId, {
      entityType: row.entityType,
      title: row.title,
      note: row.note ?? "",
      generateWithAi: false,
    });
    if (!result.ok) return result;
    count += 1;
  }
  return { ok: true, data: count };
}

export { parseStage2 };
