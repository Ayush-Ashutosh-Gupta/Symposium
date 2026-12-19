import { z } from "zod";

/**
 * Final review from the historical guide, saved on the Observation after the
 * Stage 2 reveal. It lives in `content.guideReview` (JSONB) and is only
 * written after the reveal, so it can never expose hidden Stage 2 text.
 *
 * The rich fields were added after the first reviews. Older saved reviews
 * still parse: the new fields have safe empty defaults, and the reader falls
 * back to `right`, `close` and `different` when the new lists are empty.
 */

const shortText = (max: number) => z.string().trim().max(max).min(1);

export const guideReviewFixSchema = z.object({
  issue: shortText(600),
  fix: shortText(900),
});

export const guideReviewAccuracySchema = z.object({
  score: z.number().int().min(0).max(100).default(0),
  notes: z.array(shortText(800)).max(6).default([]),
});

export const guideReviewSchema = z.object({
  personaKey: shortText(60),
  personaName: shortText(120),
  personaInitial: shortText(4),
  /** Legacy fields, kept so old saved reviews still load and display. */
  right: z.array(shortText(800)).max(8).default([]),
  close: z.array(shortText(800)).max(8).default([]),
  different: z.array(shortText(800)).max(8).default([]),
  /** How close the user came, 0 to 100. */
  closeness: z.number().int().min(0).max(100),
  /** How efficient the path was, 0 to 100. */
  efficiency: z.number().int().min(0).max(100),
  /** Short one-line verdict, then the full verdict in the person's voice. */
  verdictTitle: shortText(160).default(""),
  verdict: shortText(2000),
  /** Rich expert review fields. Defaults keep earlier reviews valid. */
  strengths: z.array(shortText(1000)).max(8).default([]),
  weaknesses: z.array(shortText(1000)).max(8).default([]),
  factualAccuracy: guideReviewAccuracySchema.default({
    score: 0,
    notes: [],
  }),
  historicalContext: z.string().trim().max(2500).default(""),
  fixes: z.array(guideReviewFixSchema).max(8).default([]),
  nextSteps: z.array(shortText(700)).max(8).default([]),
  createdAt: z.string(),
});

export type GuideReview = z.infer<typeof guideReviewSchema>;
export type GuideReviewFix = z.infer<typeof guideReviewFixSchema>;

/**
 * Remove the saved guide review from content when Stage 2 is not revealed
 * (for example after the user hides it again). The database can keep it, but
 * it must not reach the page payload before the reveal is authorized.
 */
export function hideGuideReviewBeforeReveal<T extends Record<string, unknown>>(
  content: T,
  revealed: boolean,
): T {
  if (revealed || !("guideReview" in content)) return content;
  const next = { ...content };
  delete next.guideReview;
  return next as T;
}
