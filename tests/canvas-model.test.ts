import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCanvasModel, originOf, subjectOf } from "@/lib/canvas/model";
import { emptyContent } from "@/lib/entities/domain";
import type { EntityRecord } from "@/lib/entities/queries";

function record(partial: Partial<EntityRecord> & { id: string }): EntityRecord {
  const entityType = partial.entityType ?? "observation";
  return {
    entityType,
    title: "An entry",
    note: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    content: emptyContent(entityType),
    revealedAt: null,
    hasStage2: false,
    ...partial,
  };
}

describe("originOf", () => {
  it("always reads SELF for a Self-Observation", () => {
    expect(originOf("self_observation", undefined)).toBe("SELF");
    expect(originOf("self_observation", "manual")).toBe("SELF");
  });

  it("reads AI only from a stored ai origin", () => {
    expect(originOf("observation", "ai")).toBe("AI");
    expect(originOf("observation", "manual")).toBe("MANUAL");
    expect(originOf("observation", "self")).toBe("SELF");
    expect(originOf("observation", undefined)).toBe("MANUAL");
  });
});

describe("subjectOf", () => {
  it("uses the first stored tag, uppercased", () => {
    const e = record({ id: "a" });
    (e.content as { tags: string[] }).tags = ["physics", "energy"];
    expect(subjectOf(e)).toBe("PHYSICS");
  });

  it("falls back to a subject word in the title", () => {
    const e = record({ id: "a", title: "Why biology matters in art" });
    expect(subjectOf(e)).toBe("BIOLOGY");
  });

  it("falls back to GENERAL when nothing is named", () => {
    expect(subjectOf(record({ id: "a", title: "A quiet bicycle" }))).toBe(
      "GENERAL",
    );
  });
});

describe("buildCanvasModel", () => {
  it("labels cards from type, origin and first tag", () => {
    const self = record({
      id: "s1",
      entityType: "self_observation",
      title: "A thought about lenses",
      createdAt: "2026-01-02T00:00:00.000Z",
    });
    (self.content as { tags: string[] }).tags = ["optics"];
    const obs = record({
      id: "o1",
      title: "How lenses bend light",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    (obs.content as { links: unknown[] }).links = [
      {
        targetId: "s1",
        targetType: "self_observation",
        note: "Both are about lenses.",
      },
    ];
    const model = buildCanvasModel([self, obs]);
    const card = model.cards.find((c) => c.id === "s1")!;
    expect(card.typeLabel).toBe("SELF-OBSERVATION");
    expect(card.origin).toBe("SELF");
    expect(card.subject).toBe("OPTICS");
    expect(card.linkCount).toBe(1);
    expect(model.cards.find((c) => c.id === "o1")!.typeLabel).toBe(
      "OBSERVATION",
    );
    expect(model.links).toHaveLength(1);
    expect(model.links[0].label).toBe("SS-01");
  });

  it("numbers links oldest-first with separate SS and CN runs", () => {
    const a = record({
      id: "a",
      title: "Alpha physics",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    const b = record({
      id: "b",
      title: "Beta physics",
      createdAt: "2026-01-02T00:00:00.000Z",
    });
    const c = record({
      id: "c",
      entityType: "self_observation",
      title: "Gamma thought",
      createdAt: "2026-01-03T00:00:00.000Z",
    });
    (a.content as { links: unknown[] }).links = [
      { targetId: "b", targetType: "observation", note: "Shared ground one." },
    ];
    (c.content as { links: unknown[] }).links = [
      { targetId: "a", targetType: "observation", note: "Shared ground two." },
    ];
    // Newest first, the way the list query returns them.
    const model = buildCanvasModel([c, b, a]);
    expect(model.links.map((l) => l.label)).toEqual(["CN-01", "SS-01"]);
  });

  it("counts a connection member edge as a CN link and degrees match the chips", () => {
    const conn = record({
      id: "k",
      entityType: "connection",
      title: "Chain and gears",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    (conn.content as { memberIds: string[] }).memberIds = ["a", "b"];
    const a = record({
      id: "a",
      title: "Alpha",
      createdAt: "2026-01-02T00:00:00.000Z",
    });
    const b = record({
      id: "b",
      title: "Beta",
      createdAt: "2026-01-03T00:00:00.000Z",
    });
    const model = buildCanvasModel([b, a, conn]);
    expect(model.links.map((l) => l.label)).toEqual(["CN-01", "CN-02"]);
    expect(model.cards.find((x) => x.id === "k")!.linkCount).toBe(2);
    expect(model.cards.find((x) => x.id === "a")!.linkCount).toBe(1);
  });

  it("leaves unlinked cards bare with a zero count", () => {
    const model = buildCanvasModel([record({ id: "solo", title: "Alone" })]);
    expect(model.cards[0].linkCount).toBe(0);
    expect(model.links).toEqual([]);
  });
});
// Multiple strings render as cards without crashing or duplicating.
describe("multiple strings", () => {
  for (const count of [1, 2, 5, 10]) {
    it(`builds a model with ${count} self-strings`, () => {
      const entities = Array.from({ length: count }, (_, i) =>
        record({
          id: `s${i}`,
          entityType: "self_string",
          title: `String ${i}`,
          createdAt: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00.000Z`,
        }),
      );
      const model = buildCanvasModel(entities);
      expect(model.cards).toHaveLength(count);
      expect(model.links).toBeDefined();
      for (const card of model.cards) {
        expect(Number.isFinite(card.linkCount)).toBe(true);
      }
    });
  }
});

// Canvas detail escape contract (run 2): the open card detail must
// close on Escape, the same as pressing its close button.
describe("canvas card detail escape", () => {
  it("clears the selection on Escape in the canvas screen", () => {
    const src = readFileSync("src/components/canvas/canvas-screen.tsx", "utf8");
    expect(src).toContain('event.key === "Escape"');
    expect(src).toContain("setSelectedId(null)");
    expect(src).toContain("setSelectedLink(null)");
  });
});

describe("canvas view mode switching", () => {
  it("keeps a switchView function and resets selection on Escape", () => {
    const src = readFileSync("src/components/canvas/canvas-screen.tsx", "utf8");
    expect(src).toContain("const switchView");
    expect(src).toContain('event.key === "Escape"');
    expect(src).toContain("setSelectedId(null)");
  });
});
