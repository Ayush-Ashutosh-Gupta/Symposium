import { describe, expect, it } from "vitest";
import { buildGraph } from "@/lib/entities/domain";
import { buildDemoGuestState } from "@/lib/guest/demo";
import {
  emptyGuestState,
  parseGuestState,
  toEntityRecords,
} from "@/lib/guest/store";

describe("demo seed (guest)", () => {
  it("seeds a believable project across all four entity types", () => {
    const s = buildDemoGuestState();
    expect(s.demo).toBe(true);
    expect(s.profile.displayName).toBe("Sample Student");
    expect(s.entities.length).toBeGreaterThanOrEqual(6);
    expect(s.entities.length).toBeLessThanOrEqual(10);
    const types = new Set(s.entities.map((e) => e.entityType));
    expect(types).toEqual(
      new Set(["observation", "self_observation", "connection", "self_string"]),
    );
    for (const e of s.entities) {
      expect(e.note.trim().length).toBeGreaterThan(20);
      expect(Number.isNaN(Date.parse(e.createdAt))).toBe(false);
    }
    // Observations carry source labels with real-looking https URLs.
    const observations = s.entities.filter(
      (e) => e.entityType === "observation",
    );
    expect(observations.length).toBe(4);
    for (const e of s.entities) {
      const sources = (e.content as { sources?: { url: string }[] }).sources;
      if (sources) {
        for (const src of sources) expect(src.url).toMatch(/^https:\/\//);
      }
    }
    // One observation has a complete, hidden Stage 2.
    const withStage2 = s.entities.find((e) => e.stage2);
    expect(withStage2).toBeTruthy();
    expect(withStage2!.stage2!.explanation.length).toBeGreaterThanOrEqual(40);
    expect(withStage2!.revealedAt).toBeNull();
  });

  it("graph has real edges from links and connection members, no orphans", () => {
    const s = buildDemoGuestState();
    const graph = buildGraph(
      s.entities.map((e) => ({
        id: e.id,
        entityType: e.entityType,
        title: e.title,
        content: e.content,
      })),
    );
    expect(graph.edges.length).toBeGreaterThanOrEqual(6);
    expect(graph.orphans).toHaveLength(0);
    expect(graph.hubs[0].degree).toBeGreaterThan(1);
  });

  it("playground checklist is a sensible mix (about 60% done)", () => {
    const s = buildDemoGuestState();
    const list = s.playground.checklist;
    expect(list.length).toBe(10);
    const done = list.filter((i) => i.done).length;
    expect(done / list.length).toBeGreaterThanOrEqual(0.5);
    expect(done / list.length).toBeLessThanOrEqual(0.7);
    expect(s.playground.notes.length).toBeGreaterThan(0);
    expect(s.playground.equations.length).toBeGreaterThan(0);
    expect(s.sessions.length).toBeGreaterThan(0);
    const seconds = s.sessions.map((x) => x.seconds);
    expect(new Set(seconds).size).toBe(seconds.length); // meaningful, not flat
  });

  it("round-trips through parseGuestState with the demo flag intact", () => {
    const s = buildDemoGuestState();
    const parsed = parseGuestState(JSON.parse(JSON.stringify(s)));
    expect(parsed.demo).toBe(true);
    expect(parsed.entities).toHaveLength(s.entities.length);
    expect(parsed.profile.displayName).toBe("Sample Student");
    expect(parsed.profile.subtitle).toContain("Class 9");
    expect(toEntityRecords(parsed).length).toBe(s.entities.length);
  });

  it("stored user data is never re-seeded: empty state parses empty", () => {
    const parsed = parseGuestState(
      JSON.parse(JSON.stringify(emptyGuestState())),
    );
    expect(parsed.demo).toBe(false);
    expect(parsed.entities).toHaveLength(0);
    expect(parsed.profile.displayName).toBe("");
  });
});
