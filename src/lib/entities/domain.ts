import type { EntityType, Json } from "@/lib/supabase/database.types";
import { cleanAttachments } from "@/lib/entities/attachments";
import { cleanComparison } from "@/lib/entities/comparison";
import {
  allowedLinkTargets,
  connectionContentSchema,
  notebookSchema,
  observationContentSchema,
  selfObservationContentSchema,
  selfStringContentSchema,
  stage1Schema,
  stage2Schema,
  type ConnectionContent,
  type Notebook,
  type ObservationContent,
  type SelfObservationContent,
  type SelfStringContent,
  type Stage1,
  type Stage2,
} from "@/lib/entities/content";

/** Pure rules. No database, no React. Everything here is unit-tested. */

export type EntityContent =
  | SelfObservationContent
  | SelfStringContent
  | ObservationContent
  | ConnectionContent;

const emptyNotebook: Notebook = {
  researchNotes: "",
  notes: [],
  equations: [],
  checklist: [],
};

export function emptyStage1(): Stage1 {
  return stage1Schema.parse({});
}

export function emptyStage2(): Stage2 {
  return stage2Schema.parse({});
}

export function emptyContent(type: EntityType): EntityContent {
  switch (type) {
    case "self_observation":
      return selfObservationContentSchema.parse({});
    case "self_string":
      return selfStringContentSchema.parse({});
    case "observation":
      return observationContentSchema.parse({});
    case "connection":
      return connectionContentSchema.parse({});
  }
}

/** Parse stored JSONB for a type. Unknown shapes fall back to safe defaults. */
export function parseContent(type: EntityType, raw: Json): EntityContent {
  const fallback = emptyContent(type);
  const result = schemaFor(type).safeParse(raw ?? {});
  return result.success ? (result.data as EntityContent) : fallback;
}

function schemaFor(type: EntityType) {
  switch (type) {
    case "self_observation":
      return selfObservationContentSchema;
    case "self_string":
      return selfStringContentSchema;
    case "observation":
      return observationContentSchema;
    case "connection":
      return connectionContentSchema;
  }
}

export function parseNotebook(raw: Json): Notebook {
  const result = notebookSchema.safeParse(raw ?? {});
  return result.success ? result.data : emptyNotebook;
}

export function parseStage2(raw: Json | null): Stage2 | null {
  if (raw == null) return null;
  const result = stage2Schema.safeParse(raw);
  return result.success ? result.data : null;
}

export function withNotebook<T extends EntityContent>(
  content: T,
  notebook: Notebook,
): T {
  return { ...content, ...notebook };
}

/** M02 rule (ADR 0005): only allowed target types may be linked. */
export function linkAllowed(
  sourceType: EntityType,
  targetType: EntityType,
): boolean {
  return (allowedLinkTargets[sourceType] ?? []).includes(targetType);
}

/* ---------------------- shared ground for links (ADR 0008) ---------------------- */

/**
 * The plain facts two entries can actually share. A link may exist only when
 * one of these is true, or when the user links the entries by hand and
 * writes what they share (see validateLinks). The AI never decides this:
 * the explanation stored on a link is computed here from the entries
 * themselves, never copied from a model reply.
 */
export type LinkSubject = {
  id: string;
  entityType: EntityType;
  title: string;
  note: string;
  tags: string[];
  sourceUrls: string[];
  sourceLabels: string[];
  memberIds: string[];
  terms: Set<string>;
};

const STOP_WORDS = new Set([
  "that",
  "this",
  "with",
  "from",
  "have",
  "will",
  "your",
  "they",
  "them",
  "then",
  "than",
  "when",
  "what",
  "about",
  "into",
  "over",
  "under",
  "after",
  "before",
  "because",
  "through",
  "between",
  "without",
  "within",
  "there",
  "their",
  "which",
  "would",
  "could",
  "should",
  "these",
  "those",
  "being",
  "been",
  "were",
  "was",
  "are",
  "the",
  "and",
  "for",
  "not",
  "but",
  "all",
  "any",
  "can",
  "had",
  "her",
  "his",
  "its",
  "one",
  "our",
  "out",
  "you",
  "who",
  "how",
  "why",
  "more",
  "most",
  "other",
  "some",
  "such",
  "only",
  "also",
  "just",
  "like",
  "make",
  "made",
  "take",
  "takes",
]);

function collectStrings(value: unknown, out: string[], depth: number): void {
  if (depth > 6 || out.length > 400) return;
  if (typeof value === "string") {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out, depth + 1);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      // Links and members are relationships, not shared text.
      // Signed links and storage paths are not the user's words either.
      if (
        key === "links" ||
        key === "memberIds" ||
        key === "url" ||
        key === "storagePath"
      ) {
        continue;
      }
      collectStrings(item, out, depth + 1);
    }
  }
}

/**
 * Attachment text the app read from the user's own files. It counts as the
 * entry's own text for shared ground, so an uploaded note can support a
 * string (ADR 0009). File bytes and links never count.
 */
export function attachmentTermsOf(content: unknown): Set<string> {
  if (!content || typeof content !== "object") return new Set();
  const raw = (content as Record<string, unknown>).attachments;
  const texts: string[] = [];
  for (const item of cleanAttachments(raw)) {
    texts.push(item.name, item.extractedText, item.summary);
  }
  return termsOf(texts.join("\n"));
}

function termsOf(text: string): Set<string> {
  const terms = new Set<string>();
  for (const match of text.toLowerCase().matchAll(/[a-z0-9][a-z0-9'-]{2,}/g)) {
    const term = match[0];
    if (term.length >= 4 && !STOP_WORDS.has(term)) terms.add(term);
  }
  return terms;
}

/** Build the shareable facts of one entry from its stored record shape. */
export function linkSubjectOf(entity: {
  id: string;
  entityType: EntityType;
  title: string;
  note?: string | null;
  content?: unknown;
}): LinkSubject {
  const content = (entity.content ?? {}) as Record<string, unknown>;
  const tags = Array.isArray(content.tags)
    ? (content.tags as unknown[]).filter(
        (t): t is string => typeof t === "string",
      )
    : [];
  const sources = Array.isArray(content.sources)
    ? (content.sources as { label?: unknown; url?: unknown }[])
    : [];
  const texts: string[] = [entity.title, entity.note ?? ""];
  collectStrings(content, texts, 0);
  const terms = termsOf(texts.join("\n"));
  for (const term of attachmentTermsOf(content)) terms.add(term);
  return {
    id: entity.id,
    entityType: entity.entityType,
    title: entity.title,
    note: entity.note ?? "",
    tags: tags.map((t) => t.toLowerCase()),
    sourceUrls: sources
      .map((s) => (typeof s.url === "string" ? s.url.trim().toLowerCase() : ""))
      .filter(Boolean),
    sourceLabels: sources
      .map((s) =>
        typeof s.label === "string" ? s.label.trim().toLowerCase() : "",
      )
      .filter(Boolean),
    memberIds: Array.isArray(content.memberIds)
      ? (content.memberIds as unknown[]).filter(
          (m): m is string => typeof m === "string",
        )
      : [],
    terms,
  };
}

function quotedList(items: string[]): string {
  const shown = items.slice(0, 3).map((i) => `"${i}"`);
  const tail = items.length > 3 ? ` and ${items.length - 3} more` : "";
  return `${shown.join(", ")}${tail}`;
}

/**
 * The short plain explanation of what two entries share, or null when they
 * share nothing checkable. `all` lets a shared Connection count as ground.
 */
export function explainSharedGround(
  a: LinkSubject,
  b: LinkSubject,
  all?: LinkSubject[],
): string | null {
  const sharedTags = a.tags.filter((t) => b.tags.includes(t));
  if (sharedTags.length > 0) {
    return `Both entries use the tag${sharedTags.length === 1 ? "" : "s"} ${quotedList(sharedTags)}.`;
  }
  const sharedUrls = a.sourceUrls.filter((u) => b.sourceUrls.includes(u));
  if (sharedUrls.length > 0) {
    return "Both entries cite the same source.";
  }
  const sharedLabels = a.sourceLabels.filter((l) => b.sourceLabels.includes(l));
  if (sharedLabels.length > 0) {
    return `Both entries cite the source “${sharedLabels[0]}”.`;
  }
  if (a.entityType === "connection" && a.memberIds.includes(b.id)) {
    return `“${b.title}” is a member of the Connection “${a.title}”.`;
  }
  if (b.entityType === "connection" && b.memberIds.includes(a.id)) {
    return `“${a.title}” is a member of the Connection “${b.title}”.`;
  }
  if (all) {
    const holder = all.find(
      (c) =>
        c.entityType === "connection" &&
        c.memberIds.includes(a.id) &&
        c.memberIds.includes(b.id),
    );
    if (holder) {
      return `Both entries are members of the Connection “${holder.title}”.`;
    }
  }
  const sharedTerms = [...a.terms].filter((t) => b.terms.has(t)).sort();
  if (sharedTerms.length > 0) {
    return `Both entries mention ${quotedList(sharedTerms)}.`;
  }
  return null;
}

function sharedMentionsGround(shared: string, ground: string): boolean {
  const text = shared.toLowerCase();
  if (!text) return false;
  for (const match of ground.toLowerCase().matchAll(/"([^"]+)"/g)) {
    if (text.includes(match[1])) return true;
  }
  return false;
}

/**
 * Data-layer link rule (ADR 0008). Every link must carry a short plain
 * explanation of what the two entries share. A link with a note is a link
 * the user made or kept by hand; links made by the AI path carry the
 * computed explanation instead (see matchRelatedTitles) and are dropped
 * when there is no ground, whatever the model claimed.
 */
export function validateLinks(
  sourceType: EntityType,
  links: { targetId: string; targetType: EntityType; note?: string }[],
  ownIds: Map<string, EntityType>,
): string | null {
  for (const link of links) {
    if (!linkAllowed(sourceType, link.targetType)) {
      return `A ${sourceType.replace("_", " ")} cannot link to that kind of entry.`;
    }
    const actual = ownIds.get(link.targetId);
    if (!actual) return "A linked entry does not exist in your workspace.";
    if (actual !== link.targetType) {
      return "A linked entry changed type. Remove and link it again.";
    }
    if (!link.note?.trim()) {
      return "Every link needs a short note that says what the two entries share.";
    }
  }
  return null;
}

/** One AI-suggested related entry: an exact title plus the model's claim. */
export type RelatedSuggestion = { title: string; shared?: string };

/**
 * Match AI-suggested related titles to entries the user already owns.
 * A suggestion is kept only when all of these hold:
 * - the title matches one of the user's own entries exactly,
 * - the two entries genuinely share tags, terms, a source or a Connection,
 * - when the model gave a reason, that reason names the real shared ground.
 * The stored note is the computed explanation, never the model's words.
 */
export function matchRelatedTitles(
  entities: {
    id: string;
    title: string;
    entityType: EntityType;
    note?: string | null;
    content?: unknown;
  }[],
  suggestions: (string | RelatedSuggestion)[],
  sourceId: string,
  sourceType: EntityType,
  sourceSubject?: LinkSubject,
): { targetId: string; targetType: EntityType; note: string }[] {
  const subjects = entities.map(linkSubjectOf);
  const byTitle = new Map<string, LinkSubject>();
  for (const subject of subjects) {
    byTitle.set(subject.title.trim().toLowerCase(), subject);
  }
  const source =
    sourceSubject ?? subjects.find((s) => s.id === sourceId) ?? null;
  const seen = new Set<string>();
  const links: { targetId: string; targetType: EntityType; note: string }[] =
    [];
  for (const suggestion of suggestions) {
    const title =
      typeof suggestion === "string" ? suggestion : suggestion.title;
    const shared =
      typeof suggestion === "string" ? "" : (suggestion.shared ?? "");
    const found = byTitle.get(title.trim().toLowerCase());
    if (!found || found.id === sourceId || seen.has(found.id)) continue;
    if (!linkAllowed(sourceType, found.entityType)) continue;
    if (!source) continue;
    const ground = explainSharedGround(source, found, subjects);
    if (!ground) continue;
    if (shared && !sharedMentionsGround(shared, ground)) continue;
    seen.add(found.id);
    links.push({
      targetId: found.id,
      targetType: found.entityType,
      note: ground,
    });
  }
  return links;
}

/** M03 reveal (ADR 0004): per-entity, persistent, owner-only. */
export type RevealState = {
  revealed: boolean;
  revealedAt: string | null;
  hasStage2: boolean;
};

export function revealState(
  hasContent: boolean,
  revealedAt: string | null,
): RevealState {
  return { revealed: revealedAt !== null, revealedAt, hasStage2: hasContent };
}

export function stage2IsVisible(state: RevealState): boolean {
  return state.hasStage2 && state.revealed;
}

export function stage2IsEmpty(stage2: Stage2 | null): boolean {
  if (!stage2) return true;
  const lists = [
    stage2.principles,
    stage2.applications,
    stage2.examples,
    stage2.relatedConcepts,
    stage2.furtherQuestions,
    stage2.sources,
  ];
  return (
    !stage2.explanation.trim() &&
    !stage2.mechanisms.trim() &&
    !stage2.history.trim() &&
    !stage2.mathematics.trim() &&
    lists.every((list) => list.length === 0)
  );
}

/** True when Stage 2 has a real deep explanation, not just fields. */
export function stage2IsComplete(stage2: Stage2 | null): boolean {
  if (!stage2) return false;
  if (stage2IsEmpty(stage2)) return false;
  return stage2.explanation.trim().length >= 40;
}

/** Message when a generated Stage 2 is not complete, else null. */
export function stage2CompletenessError(stage2: Stage2 | null): string | null {
  if (!stage2) return "Stage 2 is empty.";
  if (stage2IsEmpty(stage2)) return "Stage 2 is empty.";
  if (stage2.explanation.trim().length < 40) {
    return "The deep explanation came back too short.";
  }
  return null;
}

/**
 * Clean a generated comparison: every point must quote the user's own
 * words, and a partial comparison is never returned (ADR 0010).
 */
export function cleanedComparison(
  raw: unknown,
  answerText: string,
): import("@/lib/entities/comparison").Comparison | null {
  return cleanComparison(raw, answerText);
}

/* --------------------------------- graph M06 -------------------------------- */

export type GraphNode = { id: string; type: EntityType; title: string };
export type GraphEdge = {
  sourceId: string;
  targetId: string;
  kind: "link" | "member";
  /** What the two entries share, in plain words. Empty when none is stored. */
  shared: string;
};

export type GraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  orphans: GraphNode[];
  hubs: { id: string; title: string; degree: number }[];
};

/** Deterministic graph intelligence from links and connection membership. */
export function buildGraph(
  entities: {
    id: string;
    entityType: EntityType;
    title: string;
    content: EntityContent;
  }[],
): GraphData {
  const nodes = entities.map((e) => ({
    id: e.id,
    type: e.entityType,
    title: e.title,
  }));
  const ids = new Set(nodes.map((n) => n.id));
  const titles = new Map(nodes.map((n) => [n.id, n.title]));
  const edges: GraphEdge[] = [];
  const degree = new Map<string, number>();

  function bump(id: string) {
    degree.set(id, (degree.get(id) ?? 0) + 1);
  }

  for (const entity of entities) {
    const links =
      "links" in entity.content && Array.isArray(entity.content.links)
        ? entity.content.links
        : [];
    for (const link of links) {
      if (ids.has(link.targetId) && link.targetId !== entity.id) {
        edges.push({
          sourceId: entity.id,
          targetId: link.targetId,
          kind: "link",
          shared: typeof link.note === "string" ? link.note : "",
        });
        bump(entity.id);
        bump(link.targetId);
      }
    }
    if (entity.entityType === "connection" && "memberIds" in entity.content) {
      for (const memberId of entity.content.memberIds) {
        if (ids.has(memberId) && memberId !== entity.id) {
          edges.push({
            sourceId: entity.id,
            targetId: memberId,
            kind: "member",
            shared: `“${titles.get(memberId) ?? "This entry"}” is a member of the Connection “${entity.title}”.`,
          });
          bump(entity.id);
          bump(memberId);
        }
      }
    }
  }

  const hubs = nodes
    .map((n) => ({ id: n.id, title: n.title, degree: degree.get(n.id) ?? 0 }))
    .sort((a, b) => b.degree - a.degree)
    .slice(0, 5);

  return {
    nodes,
    edges,
    orphans: nodes.filter((n) => !degree.has(n.id)),
    hubs,
  };
}
