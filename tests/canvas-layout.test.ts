import { describe, expect, it } from "vitest";
import {
  canvasBounds,
  clampPos,
  fitTransform,
  layoutCards,
  linkKind,
  linkPath,
  numberLinks,
  rectsOverlap,
  slotPosition,
  CARD_H,
  CARD_W,
} from "@/lib/canvas/layout";

const rect = (x: number, y: number) => ({ x, y, w: CARD_W, h: CARD_H });

describe("grid layout", () => {
  it("places cards in row order, four across", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const placed = layoutCards(ids, {});
    expect(placed.get("a")).toEqual(slotPosition(0, 0));
    expect(placed.get("d")).toEqual(slotPosition(3, 0));
    expect(placed.get("e")).toEqual(slotPosition(0, 1));
    expect(placed.get("f")).toEqual(slotPosition(1, 1));
  });

  it("keeps saved positions and puts new cards in free slots", () => {
    const saved = { b: { x: 5000, y: 4000 } };
    const placed = layoutCards(["a", "b", "c"], saved);
    expect(placed.get("b")).toEqual({ x: 5000, y: 4000 });
    expect(placed.get("a")).toEqual(slotPosition(0, 0));
    expect(placed.get("c")).toEqual(slotPosition(1, 0));
  });

  it("never overlaps an auto-placed card with a saved card", () => {
    const saved = { a: slotPosition(0, 0), b: slotPosition(1, 0) };
    const placed = layoutCards(["a", "b", "c", "d"], saved);
    const all = [...placed.entries()].map(([id, p]) => ({ id, ...p }));
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        expect(
          rectsOverlap(rect(all[i].x, all[i].y), rect(all[j].x, all[j].y)),
        ).toBe(false);
      }
    }
    expect(placed.get("c")).toEqual(slotPosition(2, 0));
  });

  it("keeps a saved card that covers cells its neighbours must avoid", () => {
    // A wide saved card sitting across two grid columns blocks both slots,
    // so the next card takes column 2 in the same row.
    const saved = { wide: { x: 24, y: 24 } };
    const placed = layoutCards(["wide", "next"], saved, { w: 600, h: CARD_H });
    expect(placed.get("next")).toEqual(slotPosition(2, 0));
  });

  it("gives a free slot to a card added later without moving others", () => {
    const first = layoutCards(["a", "b"], {});
    const posA = first.get("a");
    const posB = first.get("b");
    const second = layoutCards(["a", "b", "c"], {
      a: posA!,
      b: posB!,
    });
    expect(second.get("a")).toEqual(posA);
    expect(second.get("b")).toEqual(posB);
    expect(second.get("c")).toEqual(slotPosition(2, 0));
  });

  it("ignores a saved position with non-finite numbers", () => {
    const placed = layoutCards(["a"], { a: { x: NaN, y: 10 } });
    expect(placed.get("a")).toEqual(slotPosition(0, 0));
  });
});

describe("bounds, fit and clamp", () => {
  it("bounds cover every placed card plus the margin", () => {
    const placed = layoutCards(["a", "b", "c", "d", "e"], {});
    const bounds = canvasBounds(placed);
    expect(bounds.w).toBeGreaterThan(placed.get("d")!.x + CARD_W);
    expect(bounds.h).toBeGreaterThan(placed.get("e")!.y + CARD_H);
  });

  it("fit scales down to the viewport and centres", () => {
    const f = fitTransform({ w: 2000, h: 1000 }, { w: 400, h: 800 });
    expect(f.scale).toBeLessThan(1);
    expect(f.tx).toBeGreaterThanOrEqual(0);
    expect(f.ty).toBeGreaterThanOrEqual(0);
  });

  it("clamp keeps a card inside the bounds", () => {
    const c = clampPos({ x: -99999, y: 99999 }, { w: 1000, h: 600 });
    expect(c.x).toBeGreaterThan(-1000);
    expect(c.y).toBeLessThanOrEqual(600 - CARD_H);
  });
});

describe("link numbers", () => {
  it("uses SS when either end is a Self-Observation, CN otherwise", () => {
    expect(linkKind("self_observation", "observation")).toBe("ss");
    expect(linkKind("observation", "self_observation")).toBe("ss");
    expect(linkKind("observation", "observation")).toBe("cn");
    expect(linkKind("connection", "observation")).toBe("cn");
  });

  it("numbers SS and CN separately in creation order", () => {
    const links = numberLinks([
      {
        sourceId: "a",
        targetId: "b",
        sourceType: "self_observation",
        targetType: "observation",
      },
      {
        sourceId: "c",
        targetId: "d",
        sourceType: "observation",
        targetType: "observation",
      },
      {
        sourceId: "e",
        targetId: "f",
        sourceType: "self_observation",
        targetType: "self_observation",
      },
      {
        sourceId: "g",
        targetId: "h",
        sourceType: "connection",
        targetType: "observation",
      },
    ]);
    expect(links.map((l) => l.label)).toEqual([
      "SS-01",
      "CN-01",
      "SS-02",
      "CN-02",
    ]);
  });

  it("drops self links and duplicate pairs", () => {
    const links = numberLinks([
      {
        sourceId: "a",
        targetId: "a",
        sourceType: "observation",
        targetType: "observation",
      },
      {
        sourceId: "a",
        targetId: "b",
        sourceType: "observation",
        targetType: "observation",
      },
      {
        sourceId: "b",
        targetId: "a",
        sourceType: "observation",
        targetType: "observation",
      },
    ]);
    expect(links).toHaveLength(1);
    expect(links[0].label).toBe("CN-01");
  });
});

describe("L routing", () => {
  it("joins same-row cards side to side with a straight line", () => {
    const { d } = linkPath(rect(0, 0), rect(400, 0));
    expect(d).toBe("M 240 66 L 400 66");
  });

  it("joins a lower-right card down, across, then down", () => {
    const a = rect(24, 24);
    const b = slotPosition(1, 1);
    const { d, chip } = linkPath(a, rect(b.x, b.y));
    // down from a's bottom, across at midY, down into b's top
    expect(d).toContain(`L ${24 + CARD_W / 2}`);
    const midY = Number(d.match(/L [\d.]+ ([\d.]+) L/)?.[1]);
    expect(midY).toBeGreaterThan(24 + CARD_H);
    expect(chip.y).toBe(midY);
  });

  it("chip sits on the horizontal run between different columns", () => {
    const a = rect(24, 24);
    const b = rect(24 + 324, 24 + 204);
    const { chip } = linkPath(a, b);
    expect(chip.x).toBeGreaterThan(24);
    expect(chip.x).toBeLessThan(24 + 324);
  });
});

describe("many strings", () => {
  it("places 10 cards without overlap", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `s${i}`);
    const placed = layoutCards(ids, {});
    const all = [...placed.entries()].map(([id, p]) => ({ id, ...p }));
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        expect(
          rectsOverlap(
            { x: all[i].x, y: all[i].y, w: CARD_W, h: CARD_H },
            { x: all[j].x, y: all[j].y, w: CARD_W, h: CARD_H },
          ),
        ).toBe(false);
      }
    }
  });
});
