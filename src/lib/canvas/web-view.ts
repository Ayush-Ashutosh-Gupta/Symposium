/**
 * Web view geometry for the playground graph. Pure math, no DOM code, so
 * tests can import it. Every thread is built from the current card centers
 * and node radii, so it stays attached to both nodes while they move.
 */

import { CARD_H, CARD_W, type CardPos } from "@/lib/canvas/layout";

export type WebPoint = { x: number; y: number };

export type WebThread = {
  /** Point on the edge of the source node. */
  start: WebPoint;
  /** Point on the edge of the target node. */
  end: WebPoint;
  /** Quadratic curve control point. */
  control: WebPoint;
  /** Point on the curve where the label chip sits. */
  label: WebPoint;
};

export type WebLinkLike = {
  sourceId: string;
  targetId: string;
  label: string;
};

export type WebNodeCircle = {
  x: number;
  y: number;
  radius: number;
};

/** Diameter of a node: deeper hubs get a larger glass bead. */
export function webNodeSize(linkCount: number): number {
  return 32 + Math.min(Math.max(0, linkCount), 7) * 4.5;
}

/** Center of the web node for a card at top-left `pos`. */
export function webNodeCenter(pos: CardPos): WebPoint {
  return { x: pos.x + CARD_W / 2, y: pos.y + CARD_H / 2 };
}

/** Point on a quadratic curve at t in [0, 1]. */
export function pointOnWebThread(thread: WebThread, t: number): WebPoint {
  const u = 1 - t;
  return {
    x:
      u * u * thread.start.x +
      2 * u * t * thread.control.x +
      t * t * thread.end.x,
    y:
      u * u * thread.start.y +
      2 * u * t * thread.control.y +
      t * t * thread.end.y,
  };
}

/**
 * Builds one clean bowed thread between two circular nodes. The curve starts
 * and ends on the node edges, on the line between the centers.
 */
export function webThread(
  a: WebNodeCircle,
  b: WebNodeCircle,
): WebThread | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return null;
  const ux = dx / len;
  const uy = dy / len;
  const gap = len - a.radius - b.radius;
  // When two nodes overlap, keep the anchors between the centers so the
  // curve stays short and does not flip.
  const aEdge = gap >= 0 ? a.radius : Math.max(0, len / 2);
  const bEdge = gap >= 0 ? b.radius : Math.max(0, len / 2);
  const start = { x: a.x + ux * aEdge, y: a.y + uy * aEdge };
  const end = { x: b.x - ux * bEdge, y: b.y - uy * bEdge };
  const sag = gap > 0 ? Math.min(76, len * 0.14) : 0;
  let nx = -uy;
  let ny = ux;
  // Same bow direction no matter which node is the source.
  if (ny < -1e-9 || (Math.abs(ny) <= 1e-9 && nx < 0)) {
    nx = -nx;
    ny = -ny;
  }
  const control = {
    x: (start.x + end.x) / 2 + nx * sag,
    y: (start.y + end.y) / 2 + ny * sag,
  };
  const label = pointOnWebThread({ start, end, control, label: start }, 0.5);
  return { start, end, control, label };
}

/**
 * Builds every link thread from the live card positions. A link whose node
 * is missing from the layout is skipped.
 */
export function webThreadsForLinks<T extends WebLinkLike>(
  links: T[],
  positions: Map<string, CardPos>,
  radiusById: Map<string, number>,
): { link: T; thread: WebThread }[] {
  const result: { link: T; thread: WebThread }[] = [];
  for (const link of links) {
    const aPos = positions.get(link.sourceId);
    const bPos = positions.get(link.targetId);
    if (!aPos || !bPos) continue;
    const ac = webNodeCenter(aPos);
    const bc = webNodeCenter(bPos);
    const thread = webThread(
      { x: ac.x, y: ac.y, radius: radiusById.get(link.sourceId) ?? 16 },
      { x: bc.x, y: bc.y, radius: radiusById.get(link.targetId) ?? 16 },
    );
    if (!thread) continue;
    result.push({ link, thread });
  }
  return result;
}
