/**
 * Canvas layout and link numbers for the merged graph/playground screen.
 * Pure rules, no React and no DOM. Everything here is unit-tested.
 *
 * Cards sit on an invisible grid. A saved position always wins. A card with
 * no saved position takes the first free grid slot, scanning row by row, so
 * new cards never land on top of a card that is already placed.
 */

export type CardPos = { x: number; y: number };

export type SavedLayout = Record<string, CardPos>;

export const CARD_W = 240;
export const CARD_H = 132;
export const GRID_GAP_X = 84;
export const GRID_GAP_Y = 72;
export const STEP_X = CARD_W + GRID_GAP_X;
export const STEP_Y = CARD_H + GRID_GAP_Y;
export const GRID_COLS = 4;
export const ORIGIN_X = 24;
export const ORIGIN_Y = 24;

/** The grid slot at column/row: the card's top-left corner. */
export function slotPosition(col: number, row: number): CardPos {
  return { x: ORIGIN_X + col * STEP_X, y: ORIGIN_Y + row * STEP_Y };
}

/** Every grid cell a card covers, given its pixel size. */
export function cellsOf(pos: CardPos, w: number, h: number): string[] {
  const col0 = Math.max(0, Math.floor((pos.x - ORIGIN_X) / STEP_X));
  const row0 = Math.max(0, Math.floor((pos.y - ORIGIN_Y) / STEP_Y));
  const col1 = Math.max(col0, Math.floor((pos.x + w - ORIGIN_X - 1) / STEP_X));
  const row1 = Math.max(row0, Math.floor((pos.y + h - ORIGIN_Y - 1) / STEP_Y));
  const cells: string[] = [];
  for (let r = row0; r <= row1; r++) {
    for (let c = col0; c <= col1; c++) cells.push(`${c}:${r}`);
  }
  return cells;
}

/** True when two pixel rectangles overlap. */
export function rectsOverlap(
  a: CardPos & { w: number; h: number },
  b: CardPos & { w: number; h: number },
): boolean {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

/**
 * Place every card once. Saved positions are kept. Each card without one
 * takes the first free slot in row order (columns 0..3, then the next row),
 * skipping slots taken by a saved card or an already placed card. The
 * result covers every id in `ids`, in the order `ids` is given.
 */
export function layoutCards(
  ids: string[],
  saved: SavedLayout,
  size: { w: number; h: number } = { w: CARD_W, h: CARD_H },
): Map<string, CardPos> {
  const placed = new Map<string, CardPos>();
  const taken = new Set<string>();

  for (const id of ids) {
    const pos = saved[id];
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      placed.set(id, { x: pos.x, y: pos.y });
      for (const cell of cellsOf(pos, size.w, size.h)) taken.add(cell);
    }
  }

  for (const id of ids) {
    if (placed.has(id)) continue;
    for (let row = 0; ; row++) {
      let done = false;
      for (let col = 0; col < GRID_COLS; col++) {
        if (taken.has(`${col}:${row}`)) continue;
        const pos = slotPosition(col, row);
        placed.set(id, pos);
        taken.add(`${col}:${row}`);
        done = true;
        break;
      }
      if (done) break;
    }
  }

  return placed;
}

/** The full canvas size for a set of placed cards, with a quiet margin. */
export function canvasBounds(
  positions: Map<string, CardPos>,
  size: { w: number; h: number } = { w: CARD_W, h: CARD_H },
): { w: number; h: number } {
  let w = ORIGIN_X * 2;
  let h = ORIGIN_Y * 2;
  for (const pos of positions.values()) {
    w = Math.max(w, pos.x + size.w + ORIGIN_X);
    h = Math.max(h, pos.y + size.h + ORIGIN_Y);
  }
  return { w, h };
}

/** The scale and offset that fits the whole canvas inside a viewport. */
export function fitTransform(
  bounds: { w: number; h: number },
  viewport: { w: number; h: number },
  pad = 16,
): { scale: number; tx: number; ty: number } {
  const scale = Math.min(
    (viewport.w - pad * 2) / Math.max(bounds.w, 1),
    (viewport.h - pad * 2) / Math.max(bounds.h, 1),
    1,
  );
  const s = Math.max(scale, 0.05);
  return {
    scale: s,
    tx: (viewport.w - bounds.w * s) / 2,
    ty: (viewport.h - bounds.h * s) / 2,
  };
}

/** Keep a dragged card inside the canvas bounds (with some slack). */
export function clampPos(
  pos: CardPos,
  bounds: { w: number; h: number },
  size: { w: number; h: number } = { w: CARD_W, h: CARD_H },
): CardPos {
  const slack = 240;
  return {
    x: Math.min(Math.max(pos.x, -slack), Math.max(bounds.w - size.w, -slack)),
    y: Math.min(Math.max(pos.y, -slack), Math.max(bounds.h - size.h, -slack)),
  };
}

/* ------------------------------- links ------------------------------- */

export type CanvasLink = {
  sourceId: string;
  targetId: string;
  /** "ss" = the link touches a Self-Observation. "cn" = a concept link. */
  kind: "ss" | "cn";
  /** Creation order number inside its kind, starting at 1. */
  order: number;
  /** The chip label shown on the connector, for example "SS-01". */
  label: string;
  shared: string;
};

function linkLabel(kind: "ss" | "cn", order: number): string {
  const prefix = kind === "ss" ? "SS" : "CN";
  return `${prefix}-${String(order).padStart(2, "0")}`;
}

/** SS when either end is a Self-Observation, otherwise CN. */
export function linkKind(sourceType: string, targetType: string): "ss" | "cn" {
  return sourceType === "self_observation" || targetType === "self_observation"
    ? "ss"
    : "cn";
}

/**
 * Number every link in creation order. `ordered` must already be in
 * creation order (oldest first); numbers run separately for SS and CN.
 * Duplicate pairs keep only their first entry.
 */
export function numberLinks(
  ordered: {
    sourceId: string;
    targetId: string;
    sourceType: string;
    targetType: string;
    shared?: string;
  }[],
): CanvasLink[] {
  const seen = new Set<string>();
  const counters = { ss: 0, cn: 0 };
  const out: CanvasLink[] = [];
  for (const link of ordered) {
    if (link.sourceId === link.targetId) continue;
    const key =
      link.sourceId < link.targetId
        ? `${link.sourceId}|${link.targetId}`
        : `${link.targetId}|${link.sourceId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const kind = linkKind(link.sourceType, link.targetType);
    counters[kind] += 1;
    out.push({
      sourceId: link.sourceId,
      targetId: link.targetId,
      kind,
      order: counters[kind],
      label: linkLabel(kind, counters[kind]),
      shared: link.shared ?? "",
    });
  }
  return out;
}

/* ------------------------------ L routing ------------------------------ */

export type Anchor = {
  x: number;
  y: number;
  side: "left" | "right" | "top" | "bottom";
};

/**
 * The two card edge points a connector starts and ends at. Cards in the
 * same row join side to side. Cards in the same column join top to bottom.
 * Every other pair joins through the gap between the rows: the bottom of
 * the higher card, across, then down into the top of the lower card.
 */
export function linkAnchors(
  a: CardPos & { w: number; h: number },
  b: CardPos & { w: number; h: number },
): { from: Anchor; to: Anchor; midY: number } {
  const aCx = a.x + a.w / 2;
  const bCx = b.x + b.w / 2;
  const rowGap = 48;
  const sameRow = Math.abs(a.y - b.y) < a.h * 0.6;
  const sameCol = Math.abs(aCx - bCx) < a.w * 0.5 && !sameRow;

  if (sameRow) {
    const left = a.x <= b.x ? a : b;
    const right = a.x <= b.x ? b : a;
    const midY = (a.y + a.h / 2 + (b.y + b.h / 2)) / 2;
    return {
      from: { x: left.x + left.w, y: midY, side: "right" },
      to: { x: right.x, y: midY, side: "left" },
      midY,
    };
  }
  if (sameCol) {
    const top = a.y <= b.y ? a : b;
    const bottom = a.y <= b.y ? b : a;
    const cx = (aCx + bCx) / 2;
    return {
      from: { x: cx, y: top.y + top.h, side: "bottom" },
      to: { x: cx, y: bottom.y, side: "top" },
      midY: (top.y + top.h + bottom.y) / 2,
    };
  }
  const topCard = a.y <= b.y ? a : b;
  const midY = topCard.y + topCard.h + rowGap / 2;
  return {
    from: { x: aCx, y: a.y + a.h, side: "bottom" },
    to: { x: bCx, y: b.y, side: "top" },
    midY,
  };
}

/** The SVG path for one connector, plus the point where its chip sits. */
export function linkPath(
  a: CardPos & { w: number; h: number },
  b: CardPos & { w: number; h: number },
): { d: string; chip: CardPos } {
  const { from, to, midY } = linkAnchors(a, b);
  const points: CardPos[] =
    from.x === to.x
      ? [from, to]
      : [from, { x: from.x, y: midY }, { x: to.x, y: midY }, to];
  const clean = points.filter(
    (p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y,
  );
  const d = clean
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");
  const chip = {
    x: (from.x + to.x) / 2,
    y: from.x !== to.x && from.y !== to.y ? midY : (from.y + to.y) / 2,
  };
  return { d, chip };
}
