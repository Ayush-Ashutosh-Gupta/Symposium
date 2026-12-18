import { z } from "zod";
import {
  checklistItemSchema,
  equationSchema,
  noteItemSchema,
  notebookSchema,
  stage2Schema,
  type Notebook,
  type Stage2,
} from "@/lib/entities/content";
import {
  attachmentError,
  attachmentSchema,
  cleanAttachments,
  type Attachment,
} from "@/lib/entities/attachments";
import {
  cleanComparison,
  comparisonCompletenessError,
  parseComparison,
} from "@/lib/entities/comparison";
import {
  emptyContent,
  matchRelatedTitles,
  parseContent,
  parseNotebook,
  parseStage2,
  stage2IsEmpty,
  linkSubjectOf,
  stage2CompletenessError,
  validateLinks,
  type EntityContent,
  type RelatedSuggestion,
} from "@/lib/entities/domain";
import { cleanTags } from "@/lib/entities/content";
import type { EntityRecord } from "@/lib/entities/queries";
import { parseThemeId, type ThemeId } from "@/lib/theme/presets";
import type { EntityType } from "@/lib/supabase/database.types";
import {
  guideReviewSchema,
  type GuideReview,
} from "@/lib/entities/guide-review";

/**
 * Guest mode store (ADR 0007).
 *
 * Pure state transitions for a workspace that lives only in this browser.
 * The shapes are the same validated content shapes the account path uses,
 * so every screen works unchanged. Nothing here touches the network, the
 * DOM or localStorage; the provider owns persistence.
 */

/** How an entry was made, shown on its canvas card. "ai" only when a reply was saved. */
export type EntityOrigin = "self" | "ai" | "manual";

export type GuestEntity = {
  id: string;
  entityType: EntityType;
  title: string;
  note: string;
  /** SELF for your own thinking, AI for a saved reply, MANUAL for the rest. */
  origin?: EntityOrigin;
  content: EntityContent;
  stage2: Stage2 | null;
  revealedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type GuestStudySession = {
  id: string;
  entityId: string | null;
  seconds: number;
  createdAt: string;
};

export type GuestPlayground = {
  title: string;
  researchNotes: string;
  notes: Notebook["notes"];
  equations: Notebook["equations"];
  checklist: Notebook["checklist"];
  focusSessions: number;
  focusSeconds: number;
};

export type GuestState = {
  version: 1;
  /** True only for the seeded demo workspace. Stored user data: false. */
  demo?: boolean;
  profile: {
    displayName: string;
    workspaceName: string;
    /** Demo-only line (class / branch). Empty for real users. */
    subtitle?: string;
    /** Saved theme preset id. Absent means the dark default. */
    themeId?: ThemeId;
    aiConsentForPersonal: boolean;
  };
  entities: GuestEntity[];
  sessions: GuestStudySession[];
  playground: GuestPlayground;
  /** Saved canvas card positions by entry id (piece 2). Absent means auto grid. */
  canvasPositions?: Record<string, { x: number; y: number }>;
};

export type GuestResult<T> =
  { ok: true; state: GuestState; data: T } | { ok: false; message: string };

export function emptyGuestState(): GuestState {
  return {
    version: 1,
    demo: false,
    profile: {
      displayName: "",
      workspaceName: "",
      aiConsentForPersonal: false,
    },
    entities: [],
    sessions: [],
    playground: {
      title: "",
      researchNotes: "",
      notes: [],
      equations: [],
      checklist: [],
      focusSessions: 0,
      focusSeconds: 0,
    },
  };
}

function clone(state: GuestState): GuestState {
  return structuredClone(state);
}

function touch(entity: GuestEntity): void {
  entity.updatedAt = new Date().toISOString();
}

/** The same record shape the account screens render. */
export function toEntityRecord(entity: GuestEntity): EntityRecord {
  return {
    id: entity.id,
    entityType: entity.entityType,
    title: entity.title,
    note: entity.note || null,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
    content: entity.content,
    revealedAt: entity.revealedAt,
    hasStage2: entity.stage2 != null && !stage2IsEmpty(entity.stage2),
  };
}

export function toEntityRecords(state: GuestState): EntityRecord[] {
  return [...state.entities]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toEntityRecord);
}

/* ------------------------------- entities ------------------------------- */

export function createGuestEntity(
  state: GuestState,
  input: {
    entityType: EntityType;
    title: string;
    note?: string;
    origin?: EntityOrigin;
  },
): GuestResult<GuestEntity> {
  const title = input.title.trim();
  if (!title) return { ok: false, message: "Give it a title first." };
  const next = clone(state);
  const now = new Date().toISOString();
  const entity: GuestEntity = {
    id: crypto.randomUUID(),
    entityType: input.entityType,
    origin:
      input.origin ??
      (input.entityType === "self_observation" ? "self" : "manual"),
    title: title.slice(0, 160),
    note: (input.note ?? "").trim().slice(0, 2000),
    content: emptyContent(input.entityType),
    stage2: null,
    revealedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  next.entities.push(entity);
  return { ok: true, state: next, data: entity };
}

function findEntity(state: GuestState, id: string): GuestEntity | null {
  return state.entities.find((e) => e.id === id) ?? null;
}

export function updateGuestMeta(
  state: GuestState,
  id: string,
  title: string,
  summary: string,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  if (!title.trim()) return { ok: false, message: "Give it a title." };
  entity.title = title.trim().slice(0, 160);
  entity.note = summary.trim().slice(0, 2000);
  touch(entity);
  return { ok: true, state: next, data: entity };
}

const contentSchemas = {
  self_observation: undefined,
  self_string: undefined,
  observation: undefined,
  connection: undefined,
} as const;
void contentSchemas;

/** Parse raw content per type, then apply the same link rules as the server. */
export function updateGuestContent(
  state: GuestState,
  id: string,
  raw: unknown,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  const parsed = parseContent(entity.entityType, raw as never);
  // light validation: the parsed shape must keep notebook + type fields usable
  const notebook = notebookSchema.safeParse(parsed);
  if (!notebook.success)
    return { ok: false, message: "The content is not valid." };

  const links =
    "links" in parsed && Array.isArray(parsed.links) ? parsed.links : [];
  if (links.length > 0) {
    const own = new Map(next.entities.map((e) => [e.id, e.entityType]));
    const error = validateLinks(entity.entityType, links, own);
    if (error) return { ok: false, message: error };
  }
  if (entity.entityType === "connection" && "memberIds" in parsed) {
    const own = new Map(next.entities.map((e) => [e.id, e.entityType]));
    for (const memberId of parsed.memberIds) {
      if (own.get(memberId) !== "observation") {
        return {
          ok: false,
          message: "Connection members must be your Observations.",
        };
      }
    }
  }
  entity.content = parsed;
  touch(entity);
  return { ok: true, state: next, data: entity };
}

export function saveGuestStage1(
  state: GuestState,
  id: string,
  stage1: unknown,
): GuestResult<GuestEntity> {
  const existing = findEntity(state, id);
  if (!existing) return { ok: false, message: "That entry does not exist." };
  if (existing.entityType !== "observation")
    return { ok: false, message: "Only Observations have a heuristic stage." };
  return updateGuestContent(state, id, {
    ...(existing.content as object),
    stage1,
  });
}

/**
 * Add one attachment's metadata to an entry (ADR 0009).
 * The same limits as the account path. Bytes stay in IndexedDB.
 */
export function addGuestAttachment(
  state: GuestState,
  id: string,
  attachment: Attachment,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  const current = cleanAttachments(
    (entity.content as Record<string, unknown>).attachments,
  );
  const error = attachmentError({
    name: attachment.name,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    currentCount: current.length,
  });
  if (error) return { ok: false, message: error };
  const parsed = attachmentSchema.safeParse(attachment);
  if (!parsed.success)
    return { ok: false, message: "That attachment is not valid." };
  (entity.content as Record<string, unknown>).attachments = [
    ...current,
    parsed.data,
  ];
  touch(entity);
  return { ok: true, state: next, data: entity };
}

/** Remove one attachment's metadata from an entry. */
export function removeGuestAttachment(
  state: GuestState,
  id: string,
  attachmentId: string,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  const content = entity.content as Record<string, unknown>;
  const current = cleanAttachments(content.attachments);
  content.attachments = current.filter((a) => a.id !== attachmentId);
  touch(entity);
  return { ok: true, state: next, data: entity };
}

/**
 * Save a finished comparison with Stage 2 (ADR 0010). A partial comparison
 * is never saved. This never reveals Stage 2: the reveal flag is untouched.
 */
export function saveGuestComparison(
  state: GuestState,
  id: string,
  comparison: unknown,
  answerText: string,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  if (!entity.stage2 || stage2IsEmpty(entity.stage2)) {
    return {
      ok: false,
      message: "There is no Stage 2 to compare with yet.",
    };
  }
  const cleaned = cleanComparison(comparison, answerText);
  if (!cleaned) {
    return {
      ok: false,
      message: "The comparison is not complete. Nothing was saved. Try again.",
    };
  }
  const err = comparisonCompletenessError(cleaned);
  if (err) {
    return {
      ok: false,
      message: `${err} Nothing was saved. Try again.`,
    };
  }
  entity.stage2 = { ...entity.stage2, comparison: cleaned };
  touch(entity);
  return { ok: true, state: next, data: entity };
}

/** Save Stage 2. This never reveals it (ADR 0004, guest edition). */
export function saveGuestStage2(
  state: GuestState,
  id: string,
  stage2: unknown,
): GuestResult<GuestEntity> {
  const parsed = stage2Schema.safeParse(stage2);
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Stage 2 is not valid.",
    };
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  if (entity.entityType !== "observation" && entity.entityType !== "connection")
    return {
      ok: false,
      message: "Only Observations and Connections have a deep stage.",
    };
  const completeness = stage2CompletenessError(parsed.data);
  if (completeness)
    return {
      ok: false,
      message: `${completeness} Nothing was saved. Write the deep explanation, or generate it again.`,
    };
  entity.stage2 = parsed.data;
  touch(entity);
  return { ok: true, state: next, data: entity };
}

export function saveGuestResearchNotes(
  state: GuestState,
  id: string,
  text: string,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  const cleaned = text.trim().slice(0, 20000);
  const content = entity.content as Record<string, unknown>;
  content.researchNotes = cleaned;
  touch(entity);
  return { ok: true, state: next, data: entity };
}

/** Save Stage 1 and Stage 2 together (one whole generated Observation). */
export function saveWholeGuestObservation(
  state: GuestState,
  id: string,
  stage1: unknown,
  stage2: unknown,
): GuestResult<GuestEntity> {
  const withStage1 = saveGuestStage1(state, id, stage1);
  if (!withStage1.ok) return withStage1;
  return saveGuestStage2(withStage1.state, id, stage2);
}

function summaryText(
  extras: { summary?: string },
  entity: GuestEntity,
): string {
  return extras.summary?.trim() || entity.note;
}

/**
 * Save the AI extras of a whole Observation in guest mode: tags, summary,
 * the suggested Self-String and links to entries the AI named by title.
 * Unknown titles are dropped. This never reveals Stage 2.
 */
export function saveGuestObservationExtras(
  state: GuestState,
  id: string,
  extras: {
    tags?: string[];
    summary?: string;
    selfString?: { title: string; interpretation: string };
    relatedTitles?: (string | RelatedSuggestion)[];
  },
): GuestResult<GuestEntity> {
  const existing = findEntity(state, id);
  if (!existing) return { ok: false, message: "That entry does not exist." };
  if (existing.entityType !== "observation") {
    return {
      ok: false,
      message: "Only Observations carry AI-made strings and tags.",
    };
  }
  const next = clone(state);
  const entity = findEntity(next, id)!;
  const content = entity.content as Record<string, unknown>;
  const tags = cleanTags(extras.tags ?? []);
  content.tags = tags;

  const relatedTitles = extras.relatedTitles ?? [];
  if (relatedTitles.length > 0) {
    const sourceSubject = linkSubjectOf({
      id,
      entityType: "observation",
      title: entity.title,
      note: summaryText(extras, entity),
      content: { ...entity.content, tags },
    });
    const matched = matchRelatedTitles(
      next.entities,
      relatedTitles,
      id,
      "observation",
      sourceSubject,
    );
    const current = Array.isArray(content.links)
      ? (content.links as { targetId: string }[])
      : [];
    const have = new Set(current.map((link) => link.targetId));
    content.links = [
      ...current,
      ...matched.filter((link) => !have.has(link.targetId)),
    ] as never;
  }

  const summary = extras.summary?.trim() ?? "";
  if (summary) entity.note = summary.slice(0, 2000);

  const stringTitle = extras.selfString?.title.trim() ?? "";
  if (stringTitle) {
    const created = createGuestEntity(next, {
      entityType: "self_string",
      title: stringTitle.slice(0, 160),
      note: "",
    });
    if (created.ok) {
      next.entities = created.state.entities;
      const stringEntity = findEntity(next, created.data.id)!;
      const body = extras.selfString?.interpretation.trim() ?? "";
      stringEntity.content = {
        ...stringEntity.content,
        interpretation: body,
        tags,
        links: [
          {
            targetId: id,
            targetType: "observation",
            note: `Created from “${entity.title}”. You can edit or remove this link.`,
          },
        ],
      } as never;
    }
  }
  touch(entity);
  return { ok: true, state: next, data: entity };
}

export function revealGuestStage2(
  state: GuestState,
  id: string,
): GuestResult<Stage2 | null> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  entity.revealedAt = new Date().toISOString();
  touch(entity);
  return { ok: true, state: next, data: entity.stage2 };
}

export function hideGuestStage2(
  state: GuestState,
  id: string,
): GuestResult<boolean> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  entity.revealedAt = null;
  touch(entity);
  return { ok: true, state: next, data: true };
}

export function deleteGuestEntity(
  state: GuestState,
  id: string,
): GuestResult<{ id: string }> {
  const next = clone(state);
  next.entities = next.entities.filter((e) => e.id !== id);
  // drop links/members that pointed at the removed entry
  for (const entity of next.entities) {
    const content = entity.content as Record<string, unknown>;
    if (Array.isArray(content.links)) {
      content.links = content.links.filter(
        (l) => (l as { targetId: string }).targetId !== id,
      );
    }
    if (Array.isArray(content.memberIds)) {
      content.memberIds = content.memberIds.filter((m) => m !== id);
    }
  }
  return { ok: true, state: next, data: { id } };
}

/* ------------------------------- notebook ------------------------------- */

export type NotebookOpInput = {
  kind: "note" | "equation" | "checklist";
  op: "add" | "update" | "delete" | "toggle";
  itemId?: string;
  text?: string;
  label?: string;
};

/** Same operations as the account notebook action, on local state. */
export function applyNotebookOp(
  notebook: Notebook,
  op: NotebookOpInput,
  now: string,
): Notebook {
  const next: Notebook = structuredClone(notebook);
  if (op.kind === "note") {
    if (op.op === "add" && op.text?.trim())
      next.notes.push({
        id: crypto.randomUUID(),
        text: op.text.trim(),
        createdAt: now,
      });
    else if (op.op === "update" && op.itemId && op.text?.trim())
      next.notes = next.notes.map((n) =>
        n.id === op.itemId ? { ...n, text: op.text!.trim() } : n,
      );
    else if (op.op === "delete" && op.itemId)
      next.notes = next.notes.filter((n) => n.id !== op.itemId);
  } else if (op.kind === "equation") {
    if (op.op === "add" && op.text?.trim())
      next.equations.push({
        id: crypto.randomUUID(),
        label: op.label?.trim() ?? "",
        body: op.text.trim(),
      });
    else if (op.op === "update" && op.itemId && op.text?.trim())
      next.equations = next.equations.map((e) =>
        e.id === op.itemId
          ? { ...e, body: op.text!.trim(), label: op.label?.trim() ?? e.label }
          : e,
      );
    else if (op.op === "delete" && op.itemId)
      next.equations = next.equations.filter((e) => e.id !== op.itemId);
  } else {
    if (op.op === "add" && op.text?.trim())
      next.checklist.push({
        id: crypto.randomUUID(),
        text: op.text.trim(),
        done: false,
      });
    else if (op.op === "toggle" && op.itemId)
      next.checklist = next.checklist.map((c) =>
        c.id === op.itemId ? { ...c, done: !c.done } : c,
      );
    else if (op.op === "delete" && op.itemId)
      next.checklist = next.checklist.filter((c) => c.id !== op.itemId);
  }
  return next;
}

export function updateGuestNotebook(
  state: GuestState,
  id: string,
  op: NotebookOpInput,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  const notebook = applyNotebookOp(
    parseNotebook(entity.content as never),
    op,
    new Date().toISOString(),
  );
  entity.content = { ...entity.content, ...notebook } as EntityContent;
  touch(entity);
  return { ok: true, state: next, data: entity };
}

/* ---------------------------- study + profile ---------------------------- */

export function logGuestStudy(
  state: GuestState,
  entityId: string | undefined,
  seconds: number,
): GuestResult<boolean> {
  const next = clone(state);
  if (entityId && !findEntity(next, entityId))
    return { ok: false, message: "That entry does not exist." };
  const clamped = Math.max(1, Math.min(86400, Math.round(seconds) || 0));
  next.sessions.push({
    id: crypto.randomUUID(),
    entityId: entityId ?? null,
    seconds: clamped,
    createdAt: new Date().toISOString(),
  });
  return { ok: true, state: next, data: true };
}

export function guestStudyStats(state: GuestState) {
  const since = Date.now() - 7 * 86400000;
  return {
    totalSeconds: state.sessions.reduce((s, r) => s + r.seconds, 0),
    sessions: state.sessions.length,
    weekSeconds: state.sessions
      .filter((r) => Date.parse(r.createdAt) >= since)
      .reduce((s, r) => s + r.seconds, 0),
  };
}

export function updateGuestProfile(
  state: GuestState,
  patch: {
    displayName?: string;
    workspaceName?: string;
    aiConsentForPersonal?: boolean;
    themeId?: ThemeId;
  },
): GuestResult<GuestState["profile"]> {
  const next = clone(state);
  if (patch.displayName !== undefined)
    next.profile.displayName = patch.displayName.trim().slice(0, 80);
  if (patch.workspaceName !== undefined)
    next.profile.workspaceName = patch.workspaceName.trim().slice(0, 80);
  if (patch.aiConsentForPersonal !== undefined)
    next.profile.aiConsentForPersonal = patch.aiConsentForPersonal === true;
  if (patch.themeId !== undefined) next.profile.themeId = patch.themeId;
  return { ok: true, state: next, data: next.profile };
}

/* ------------------------------- playground ------------------------------ */

export function updatePlayground(
  state: GuestState,
  patch: Partial<GuestPlayground>,
): GuestResult<GuestPlayground> {
  const next = clone(state);
  if (patch.title !== undefined)
    next.playground.title = patch.title.slice(0, 160);
  if (patch.notes) next.playground.notes = patch.notes;
  if (patch.equations) next.playground.equations = patch.equations;
  if (patch.checklist) next.playground.checklist = patch.checklist;
  return { ok: true, state: next, data: next.playground };
}

export function applyPlaygroundNotebookOp(
  state: GuestState,
  op: NotebookOpInput,
): GuestResult<GuestPlayground> {
  const next = clone(state);
  next.playground = {
    ...next.playground,
    ...applyNotebookOp(
      {
        researchNotes: next.playground.researchNotes ?? "",
        notes: next.playground.notes,
        equations: next.playground.equations,
        checklist: next.playground.checklist,
      },
      op,
      new Date().toISOString(),
    ),
  };
  return { ok: true, state: next, data: next.playground };
}

export function logPlaygroundFocus(
  state: GuestState,
  seconds: number,
): GuestResult<GuestPlayground> {
  const next = clone(state);
  next.playground.focusSessions += 1;
  next.playground.focusSeconds += Math.max(1, Math.round(seconds) || 0);
  return { ok: true, state: next, data: next.playground };
}

/** Save where canvas cards were dropped. Only finite numbers are kept. */
export function saveCanvasPositions(
  state: GuestState,
  positions: Record<string, { x: number; y: number }>,
): GuestResult<Record<string, { x: number; y: number }>> {
  const next = clone(state);
  const clean: Record<string, { x: number; y: number }> = {};
  for (const [id, pos] of Object.entries(positions ?? {})) {
    if (
      typeof id === "string" &&
      pos &&
      Number.isFinite(pos.x) &&
      Number.isFinite(pos.y)
    ) {
      clean[id] = { x: Math.round(pos.x), y: Math.round(pos.y) };
    }
  }
  next.canvasPositions = clean;
  return { ok: true, state: next, data: clean };
}

/** Set how an entry was made. Used when a saved reply turns an entry AI-made. */
export function setGuestEntityOrigin(
  state: GuestState,
  id: string,
  origin: EntityOrigin,
): GuestResult<GuestEntity> {
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  entity.origin = origin;
  touch(entity);
  return { ok: true, state: next, data: entity };
}

/* ---------------------------- import / export ---------------------------- */

export type GuestImportRow = {
  entityType: string;
  title: string;
  note?: string;
};

export function importGuestRows(
  state: GuestState,
  rows: GuestImportRow[],
): GuestResult<number> {
  let next = clone(state);
  let count = 0;
  const types: EntityType[] = [
    "observation",
    "self_observation",
    "connection",
    "self_string",
  ];
  for (const row of rows.slice(0, 200)) {
    if (!row || typeof row.title !== "string" || !row.title.trim()) continue;
    const entityType = types.includes(row.entityType as EntityType)
      ? (row.entityType as EntityType)
      : "self_observation";
    const created = createGuestEntity(next, {
      entityType,
      title: row.title,
      note: typeof row.note === "string" ? row.note : "",
    });
    if (created.ok) {
      next = created.state;
      count += 1;
    }
  }
  return { ok: true, state: next, data: count };
}

export function guestExport(state: GuestState) {
  return {
    format: "symposium-guest-export",
    version: 1,
    app: "Symposium",
    by: "AAG Studios - AAG AI Maniac Builder",
    exportedAt: new Date().toISOString(),
    profile: state.profile,
    entities: toEntityRecords(state).map((record) => {
      const guest = findEntity(state, record.id);
      return {
        entityType: record.entityType,
        title: record.title,
        note: record.note ?? "",
        content: record.content,
        stage2: guest?.stage2 ?? null,
        revealedAt: record.revealedAt,
      };
    }),
    sessions: state.sessions,
    playground: state.playground,
    canvasPositions: state.canvasPositions ?? {},
  };
}

/* ------------------------------ persistence ------------------------------ */

const storedEntitySchema = z.object({
  id: z.uuid(),
  entityType: z.enum([
    "observation",
    "self_observation",
    "connection",
    "self_string",
  ]),
  title: z.string().max(400),
  origin: z.enum(["self", "ai", "manual"]).optional(),
  note: z.string().max(4000).default(""),
  content: z.unknown(),
  stage2: stage2Schema.nullable().default(null),
  revealedAt: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const storedStateSchema = z.object({
  version: z.literal(1),
  profile: z.object({
    displayName: z.string().max(160).default(""),
    workspaceName: z.string().max(160).default(""),
    subtitle: z.string().max(160).default(""),
    themeId: z.string().max(40).default(""),
    aiConsentForPersonal: z.boolean().default(false),
  }),
  entities: z.array(storedEntitySchema).max(500).default([]),
  demo: z.boolean().default(false),
  sessions: z
    .array(
      z.object({
        id: z.uuid(),
        entityId: z.uuid().nullable().default(null),
        seconds: z.number().int().min(0).max(86400),
        createdAt: z.string(),
      }),
    )
    .max(1000)
    .default([]),
  canvasPositions: z
    .record(
      z.string(),
      z.object({
        x: z.number().int().min(-10000).max(100000),
        y: z.number().int().min(-10000).max(100000),
      }),
    )
    .default({}),
  playground: z
    .object({
      title: z.string().max(160).default(""),
      researchNotes: z.string().max(20000).default(""),
      notes: z.array(noteItemSchema).max(200).default([]),
      equations: z.array(equationSchema).max(100).default([]),
      checklist: z.array(checklistItemSchema).max(200).default([]),
      focusSessions: z.number().int().min(0).default(0),
      focusSeconds: z.number().int().min(0).default(0),
    })
    .default({
      title: "",
      researchNotes: "",
      notes: [],
      equations: [],
      checklist: [],
      focusSessions: 0,
      focusSeconds: 0,
    }),
});

/** Save the guide's final review on a guest Observation after the reveal. */
export function saveGuestGuideReview(
  state: GuestState,
  id: string,
  raw: unknown,
): GuestResult<GuideReview> {
  const parsed = guideReviewSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "The review is not valid." };
  }
  const next = clone(state);
  const entity = findEntity(next, id);
  if (!entity) return { ok: false, message: "That entry does not exist." };
  if (entity.entityType !== "observation") {
    return { ok: false, message: "Only Observations carry a guide review." };
  }
  const content = entity.content as Record<string, unknown>;
  content.guideReview = parsed.data;
  touch(entity);
  return { ok: true, state: next, data: parsed.data };
}

/**
 * One-off cleanup for guest data saved by the old guessing links:
 * drop every link with no note, and every link to a missing entry.
 * Links with a real note survive. Member lists keep only real entries.
 */
export function cleanGuestLinks(state: GuestState): GuestState {
  const next = clone(state);
  const ids = new Set(next.entities.map((e) => e.id));
  for (const entity of next.entities) {
    const content = entity.content as Record<string, unknown>;
    if (Array.isArray(content.links)) {
      content.links = content.links.filter((link) => {
        const l = link as { targetId?: string; note?: unknown };
        return (
          typeof l.targetId === "string" &&
          ids.has(l.targetId) &&
          typeof l.note === "string" &&
          l.note.trim().length > 0
        );
      });
    }
    if (Array.isArray(content.memberIds)) {
      content.memberIds = content.memberIds.filter(
        (m) => typeof m === "string" && ids.has(m),
      );
    }
    if (entity.stage2 && stage2CompletenessError(entity.stage2)) {
      entity.stage2 = null;
      entity.revealedAt = null;
    }
    if (entity.stage2?.comparison) {
      entity.stage2 = {
        ...entity.stage2,
        comparison: parseComparison(entity.stage2.comparison) ?? undefined,
      };
    }
  }
  return next;
}

/** Parse stored JSON. Anything unexpected falls back to a safe empty state. */
export function parseGuestState(raw: unknown): GuestState {
  const result = storedStateSchema.safeParse(raw);
  if (!result.success) return emptyGuestState();
  const data = result.data;
  const parsed: GuestState = {
    version: 1,
    demo: data.demo === true,
    profile: {
      ...data.profile,
      themeId: parseThemeId(data.profile.themeId) ?? undefined,
    },
    sessions: data.sessions,
    playground: data.playground,
    canvasPositions: data.canvasPositions ?? {},
    entities: data.entities.map((entity) => ({
      id: entity.id,
      entityType: entity.entityType,
      origin:
        entity.origin ??
        (entity.entityType === "self_observation" ? "self" : "manual"),
      title: entity.title,
      note: entity.note,
      content: parseContent(entity.entityType, entity.content as never),
      stage2: (() => {
        const parsedStage2 = parseStage2(entity.stage2);
        if (!parsedStage2) return null;
        const comparison = parseComparison(parsedStage2.comparison);
        return {
          ...parsedStage2,
          ...(comparison ? { comparison } : {}),
        };
      })(),
      revealedAt: entity.revealedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    })),
  };
  return cleanGuestLinks(parsed);
}

export function findGuestEntity(
  state: GuestState,
  id: string,
): GuestEntity | null {
  return findEntity(state, id);
}
