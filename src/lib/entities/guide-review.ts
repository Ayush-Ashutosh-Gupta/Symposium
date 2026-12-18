import { z } from "zod";

/**
 * Final review from the historical guide, saved on the Observation after the
 * Stage 2 reveal. It lives in `content.guideReview` (JSONB) and is only
 * written after the reveal, so it can never expose hidden Stage 2 text.
 */

const shortText = (max: number) => z.string().trim().max(max).min(1);

export const guideReviewSchema = z.object({
  personaKey: shortText(60),
  personaName: shortText(120),
  personaInitial: shortText(4),
  /** What the user got right, from the person's point of view. */
  right: z.array(shortText(800)).max(8).default([]),
  /** Where the user's answer is close to what really happened. */
  close: z.array(shortText(800)).max(8).default([]),
  /** Where the user's answer is different from what really happened. */
  different: z.array(shortText(800)).max(8).default([]),
  /** How close the user came, 0 to 100. */
  closeness: z.number().int().min(0).max(100),
  /** How efficient the path was, 0 to 100. */
  efficiency: z.number().int().min(0).max(100),
  /** Final verdict in the person's own voice. */
  verdict: shortText(2000),
  createdAt: z.string(),
});

export type GuideReview = z.infer<typeof guideReviewSchema>;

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
