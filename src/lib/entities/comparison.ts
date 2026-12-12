import { z } from "zod";

/**
 * Comparison between the user's own answer and what the record (Stage 2)
 * actually says. Same reliability rule as Stage 2: the whole shape is
 * validated, and every point must point to a quote from the user's words.
 *
 * Stored next to Stage 2 in the same column. The section stays hidden
 * until Stage 2 is revealed, exactly like Stage 2 itself.
 */

const shortText = (max: number) => z.string().trim().max(max);

export const comparisonPointSchema = z.object({
  /** The point, in plain words. */
  point: shortText(1000).min(1),
  /** Exact words from the user's answer that support the point. */
  quote: shortText(600).min(1),
});

export const comparisonSchema = z.object({
  /** How close the user's answer came to the record, 0 to 100. */
  closeness: z.number().int().min(0).max(100),
  /** How efficient the user's answer was, 0 to 100. */
  efficiency: z.number().int().min(0).max(100),
  /** What the user got right, each with a quote from their own words. */
  right: z.array(comparisonPointSchema).max(20),
  /** What the user missed that the record says. */
  missed: z.array(comparisonPointSchema).max(20),
  /** What the user added that the record does not support. */
  unsupported: z.array(comparisonPointSchema).max(20),
  /** Where the user's answer came from: typed, or the Stage 2 answer. */
  source: z.enum(["typed", "stage2"]).default("typed"),
  /** The user's own words that were compared, kept for display. */
  answerText: shortText(20000).default(""),
  createdAt: z.string(),
});

export type Comparison = z.infer<typeof comparisonSchema>;

export type ComparisonPoint = z.infer<typeof comparisonPointSchema>;

/** Normalise whitespace so a quote check is fair to line breaks. */
export function normaliseForQuote(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Every point must quote the user's own words. A point whose quote is not
 * in the answer is dropped, never shown. Returns the cleaned comparison,
 * or null when a required field is empty after cleaning.
 */
export function cleanComparison(
  raw: unknown,
  answerText: string,
): Comparison | null {
  const parsed = comparisonSchema.safeParse(raw);
  if (!parsed.success) return null;
  const data = parsed.data;
  const normalised = normaliseForQuote(answerText);
  if (!normalised) return null;

  const keep = (points: ComparisonPoint[]) =>
    points.filter(
      (p) =>
        p.point.trim().length > 0 &&
        p.quote.trim().length > 0 &&
        normalised.includes(normaliseForQuote(p.quote)),
    );

  const right = keep(data.right ?? []);
  const missed = keep(data.missed ?? []);
  const unsupported = keep(data.unsupported ?? []);

  if (
    !Number.isFinite(data.closeness) ||
    !Number.isFinite(data.efficiency) ||
    right.length === 0 ||
    missed.length === 0
  ) {
    return null;
  }
  return {
    closeness: Math.round(Math.min(100, Math.max(0, data.closeness))),
    efficiency: Math.round(Math.min(100, Math.max(0, data.efficiency))),
    right,
    missed,
    unsupported,
    source: data.source ?? "typed",
    answerText: answerText.slice(0, 20000),
    createdAt: data.createdAt,
  };
}

/** Plain error message when a generated comparison is not complete. */
export function comparisonCompletenessError(
  comparison: Comparison | null,
): string | null {
  if (!comparison) return "The comparison is empty.";
  if (comparison.right.length === 0)
    return "The comparison names nothing the user got right.";
  if (comparison.missed.length === 0)
    return "The comparison names nothing the user missed.";
  return null;
}

export function parseComparison(raw: unknown): Comparison | null {
  if (raw == null) return null;
  const parsed = comparisonSchema.safeParse(raw);
  if (!parsed.success) return null;
  const data = parsed.data;
  if (comparisonCompletenessError(data)) return null;
  return data;
}
