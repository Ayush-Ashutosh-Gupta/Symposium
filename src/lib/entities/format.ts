import type { EntityType } from "@/lib/supabase/database.types";

export type EntityTypeMeta = {
  value: EntityType;
  label: string;
  plural: string;
  summary: string;
  dotClassName: string;
};

/**
 * One place that names the four entity types. The database key uses
 * underscores; the interface uses readable labels. No hue: tone only.
 */
export const entityTypeMeta: Record<EntityType, EntityTypeMeta> = {
  observation: {
    value: "observation",
    label: "Observation",
    plural: "Observations",
    summary: "Formal knowledge you want to understand and develop.",
    dotClassName: "bg-entity-observation",
  },
  self_observation: {
    value: "self_observation",
    label: "Self-observation",
    plural: "Self-observations",
    summary: "Your own thinking. Private by default.",
    dotClassName: "bg-entity-self-observation",
  },
  connection: {
    value: "connection",
    label: "Connection",
    plural: "Connections",
    summary: "An analytical relationship between observations.",
    dotClassName: "bg-entity-connection",
  },
  self_string: {
    value: "self_string",
    label: "Self-string",
    plural: "Self-strings",
    summary: "A personal relationship between ideas, as you see it.",
    dotClassName: "bg-entity-self-string",
  },
};

export const entityTypes: EntityType[] = [
  "observation",
  "self_observation",
  "connection",
  "self_string",
];

export function entityTypeLabel(type: EntityType) {
  return entityTypeMeta[type].label;
}
