import type { EntityType } from "@/lib/supabase/database.types";
import type { EntityRecord } from "@/lib/entities/queries";
import { buildGraph } from "@/lib/entities/domain";
import { numberLinks, type CanvasLink } from "@/lib/canvas/layout";

/**
 * The merged canvas model: cards + numbered links from real entries.
 * Pure rules, no React and no DOM. Everything here is unit-tested.
 *
 * A card's link count is its degree in `buildGraph` (deduped pairs are
 * counted once by the canvas numbering, so the count matches the chips
 * actually drawn).
 */

export type CanvasOrigin = "SELF" | "AI" | "MANUAL";

export type CanvasCard = {
  id: string;
  entityType: EntityType;
  /** Top row, left: `OBSERVATION` or `SELF-OBSERVATION` (or the other labels). */
  typeLabel: string;
  /** Top row, right: `SELF` / `AI` / `MANUAL`. */
  origin: CanvasOrigin;
  title: string;
  /** Bottom tag: first stored tag, else a subject word in the title, else GENERAL. */
  subject: string;
  /** Real number of drawn links touching this card. */
  linkCount: number;
  createdAt: string;
};

export type CanvasModel = {
  cards: CanvasCard[];
  links: CanvasLink[];
};

const SUBJECT_WORDS = [
  "physics",
  "mathematics",
  "maths",
  "biology",
  "chemistry",
  "computing",
  "computer",
  "arts",
  "art",
  "history",
  "geography",
  "economics",
  "literature",
  "psychology",
  "astronomy",
  "music",
  "design",
];

function typeLabelFor(type: EntityType): string {
  switch (type) {
    case "self_observation":
      return "SELF-OBSERVATION";
    case "observation":
      return "OBSERVATION";
    case "connection":
      return "CONNECTION";
    case "self_string":
      return "SELF-STRING";
  }
}

/**
 * Subject tag under the title: the first stored tag, uppercased. When an
 * entry has no tags, a known subject word found in its title is used.
 * Anything else reads `GENERAL` — a quiet placeholder, never invented data.
 */
export function subjectOf(
  entity: Pick<EntityRecord, "title" | "content">,
): string {
  const content = entity.content as { tags?: unknown };
  const tags = Array.isArray(content.tags)
    ? content.tags.filter(
        (t): t is string => typeof t === "string" && t.trim().length > 0,
      )
    : [];
  if (tags.length > 0) return tags[0].trim().toUpperCase();
  const lower = ` ${entity.title.toLowerCase()} `;
  for (const word of SUBJECT_WORDS) {
    if (lower.includes(` ${word}`) || lower.includes(`${word} `)) {
      return word.toUpperCase();
    }
  }
  return "GENERAL";
}

/**
 * Where an entry came from, for the card's top-right corner.
 * A Self-Observation is always `SELF` (your own thinking). A stored `ai`
 * origin (a reply you saved) reads `AI`. Everything else is `MANUAL`.
 */
export function originOf(
  entityType: EntityType,
  storedOrigin: string | undefined,
): CanvasOrigin {
  if (entityType === "self_observation") return "SELF";
  if (storedOrigin === "ai") return "AI";
  if (storedOrigin === "self") return "SELF";
  return "MANUAL";
}

/**
 * Build cards and numbered links from the same records the workspace
 * list uses. `entities` may arrive newest-first (as the list query
 * returns them); links are numbered oldest-first, in creation order.
 * `origins` carries stored guest origins by id for the account path,
 * which has no origin column and falls back to type-only rules.
 */
export function buildCanvasModel(
  entities: EntityRecord[],
  origins?: Map<string, string>,
): CanvasModel {
  const typeById = new Map(entities.map((e) => [e.id, e.entityType]));
  const graph = buildGraph(
    entities.map((e) => ({
      id: e.id,
      entityType: e.entityType,
      title: e.title,
      content: e.content,
    })),
  );

  // Creation order: oldest entry first, then its links in stored order.
  const oldestFirst = [...entities].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  const ordered: {
    sourceId: string;
    targetId: string;
    sourceType: string;
    targetType: string;
    shared?: string;
  }[] = [];
  for (const entity of oldestFirst) {
    // Edges stored on this entry (member edges belong to the Connection).
    for (const edge of graph.edges) {
      if (edge.sourceId !== entity.id) continue;
      ordered.push({
        sourceId: edge.sourceId,
        targetId: edge.targetId,
        sourceType: typeById.get(edge.sourceId) ?? entity.entityType,
        targetType: typeById.get(edge.targetId) ?? "observation",
        shared: edge.shared,
      });
    }
  }
  const links = numberLinks(ordered);

  const degree = new Map<string, number>();
  for (const link of links) {
    degree.set(link.sourceId, (degree.get(link.sourceId) ?? 0) + 1);
    degree.set(link.targetId, (degree.get(link.targetId) ?? 0) + 1);
  }

  const cards: CanvasCard[] = entities.map((entity) => ({
    id: entity.id,
    entityType: entity.entityType,
    typeLabel: typeLabelFor(entity.entityType),
    origin: originOf(entity.entityType, origins?.get(entity.id)),
    title: entity.title,
    subject: subjectOf(entity),
    linkCount: degree.get(entity.id) ?? 0,
    createdAt: entity.createdAt,
  }));

  return { cards, links };
}
