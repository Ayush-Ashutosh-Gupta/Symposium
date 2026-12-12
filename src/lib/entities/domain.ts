import type { EntityType, Json } from "@/lib/supabase/database.types";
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

const emptyNotebook: Notebook = { notes: [], equations: [], checklist: [] };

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

export function validateLinks(
  sourceType: EntityType,
  links: { targetId: string; targetType: EntityType }[],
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
  }
  return null;
}

/**
 * Match AI-suggested related titles to entries the user already owns.
 * Exact title match only (case-insensitive). Unknown titles are dropped,
 * so the AI can never invent a link to an entry that does not exist.
 */
export function matchRelatedTitles(
  entities: { id: string; title: string; entityType: EntityType }[],
  relatedTitles: string[],
  sourceId: string,
  sourceType: EntityType,
): { targetId: string; targetType: EntityType; note: string }[] {
  const byTitle = new Map<string, (typeof entities)[number]>();
  for (const entity of entities) {
    byTitle.set(entity.title.trim().toLowerCase(), entity);
  }
  const seen = new Set<string>();
  const links: { targetId: string; targetType: EntityType; note: string }[] =
    [];
  for (const title of relatedTitles) {
    const found = byTitle.get(title.trim().toLowerCase());
    if (!found || found.id === sourceId || seen.has(found.id)) continue;
    if (!linkAllowed(sourceType, found.entityType)) continue;
    seen.add(found.id);
    links.push({ targetId: found.id, targetType: found.entityType, note: "" });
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

/* --------------------------------- graph M06 -------------------------------- */

export type GraphNode = { id: string; type: EntityType; title: string };
export type GraphEdge = {
  sourceId: string;
  targetId: string;
  kind: "link" | "member";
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
