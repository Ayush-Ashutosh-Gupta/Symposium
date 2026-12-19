import { z } from "zod";

/**
 * Structured tables, graphs and diagrams generated with an Observation.
 * Stored with Stage 2, so they stay hidden until the learner reveals it.
 * The shapes are small and strict enough to render reliably on desktop and
 * on phones. Invalid items are dropped, never shown half-built.
 */

const shortText = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value ?? "");

const cellSchema = z
  .union([z.string(), z.number(), z.boolean()])
  .transform((value) => String(value).trim().slice(0, 300));

export const visualTableSchema = z
  .object({
    kind: z.literal("table"),
    title: shortText(160).min(1),
    caption: optionalText(400),
    columns: z.array(shortText(80).min(1)).min(2).max(8),
    rows: z.array(z.array(cellSchema).min(1).max(8)).min(1).max(20),
  })
  .transform((item) => {
    const columns = item.columns.slice(0, 8);
    const rows = item.rows
      .slice(0, 20)
      .map((row) =>
        Array.from({ length: columns.length }, (_, index) => row[index] ?? ""),
      );
    return { ...item, columns, rows };
  });

export const visualGraphSchema = z
  .object({
    kind: z.literal("graph"),
    chart: z.enum(["bar", "line", "pie"]),
    title: shortText(160).min(1),
    caption: optionalText(400),
    xLabel: optionalText(80),
    yLabel: optionalText(80),
    unit: optionalText(24),
    labels: z.array(shortText(60).min(1)).min(1).max(12),
    series: z
      .array(
        z.object({
          name: optionalText(60),
          values: z.array(z.number().finite()).min(1).max(12),
        }),
      )
      .min(1)
      .max(4),
  })
  .transform((item) => {
    const labels = item.labels.slice(0, 12);
    const count = labels.length;
    const series = item.series
      .slice(0, 4)
      .map((row) => ({
        name: row.name,
        values: Array.from({ length: count }, (_, index) => {
          const value = row.values[index];
          return typeof value === "number" && Number.isFinite(value)
            ? value
            : 0;
        }),
      }))
      .filter((row) => row.values.length > 0);
    return { ...item, labels, series };
  });

export const visualDiagramSchema = z
  .object({
    kind: z.literal("diagram"),
    diagram: z.enum(["flow", "cycle", "layers", "concept"]),
    title: shortText(160).min(1),
    caption: optionalText(400),
    nodes: z
      .array(
        z.object({
          id: shortText(40).min(1),
          label: shortText(120).min(1),
          detail: optionalText(300),
        }),
      )
      .min(2)
      .max(10),
    edges: z
      .array(
        z.object({
          from: shortText(40).min(1),
          to: shortText(40).min(1),
          label: optionalText(80),
        }),
      )
      .max(16)
      .optional()
      .transform((value) => value ?? []),
  })
  .transform((item) => {
    const seen = new Set<string>();
    const nodes = item.nodes
      .filter((node) => {
        if (seen.has(node.id)) return false;
        seen.add(node.id);
        return true;
      })
      .slice(0, 10);
    let edges = item.edges.filter(
      (edge) =>
        seen.has(edge.from) && seen.has(edge.to) && edge.from !== edge.to,
    );
    if (
      edges.length === 0 &&
      (item.diagram === "flow" || item.diagram === "cycle")
    ) {
      edges = nodes.slice(1).map((node, index) => ({
        from: nodes[index].id,
        to: node.id,
        label: "",
      }));
      if (item.diagram === "cycle" && nodes.length > 2) {
        edges.push({
          from: nodes[nodes.length - 1].id,
          to: nodes[0].id,
          label: "",
        });
      }
    }
    return { ...item, nodes, edges };
  })
  .refine(
    (item) => item.nodes.length >= 2,
    "A diagram needs at least two distinct nodes.",
  );

export const observationVisualSchema = z.union([
  visualTableSchema,
  visualGraphSchema,
  visualDiagramSchema,
]);

export type ObservationVisual = z.infer<typeof observationVisualSchema>;
export type VisualKind = ObservationVisual["kind"];

const REQUIRED_VISUAL_KINDS: VisualKind[] = ["table", "graph", "diagram"];

/** Keep only valid visuals, in order, capped at six. */
export function cleanVisualList(raw: unknown): ObservationVisual[] {
  if (!Array.isArray(raw)) return [];
  const out: ObservationVisual[] = [];
  for (const item of raw) {
    const parsed = observationVisualSchema.safeParse(item);
    if (parsed.success) out.push(parsed.data);
    if (out.length >= 6) break;
  }
  return out;
}

/** The visual kinds that are still missing from a generated list. */
export function missingVisualKinds(visuals: ObservationVisual[]): VisualKind[] {
  const present = new Set(visuals.map((visual) => visual.kind));
  return REQUIRED_VISUAL_KINDS.filter((kind) => !present.has(kind));
}
