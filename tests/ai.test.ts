import { describe, expect, it } from "vitest";
import {
  observationDraftSchema,
  stage1DraftSchema,
  stage2DraftSchema,
} from "@/lib/ai/schemas";
import { draftStage2 } from "@/lib/ai/service";
import { missingVisualKinds } from "@/lib/entities/visuals";

const tableVisual = {
  kind: "table",
  title: "Planet surface gravity",
  caption: "Real values",
  columns: ["Planet", "Gravity (m/s^2)"],
  rows: [
    ["Earth", 9.81],
    ["Moon", 1.62],
  ],
};
const graphVisual = {
  kind: "graph",
  chart: "bar",
  title: "Gravity compared",
  caption: "",
  xLabel: "Body",
  yLabel: "Gravity",
  unit: "",
  labels: ["Earth", "Moon"],
  series: [{ name: "Surface gravity", values: [9.81, 1.62] }],
};
const diagramVisual = {
  kind: "diagram",
  diagram: "flow",
  title: "Falling process",
  caption: "",
  nodes: [
    { id: "a", label: "Mass attracts mass", detail: "" },
    { id: "b", label: "Distance weakens pull", detail: "" },
  ],
  edges: [{ from: "a", to: "b", label: "then" }],
};

describe("AI draft schemas (M04, ADR 0011)", () => {
  it("accepts a Stage 1 draft with defaults for missing fields", () => {
    const parsed = stage1DraftSchema.safeParse({ hook: "A hook" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.centralQuestion).toBe("");
      expect(parsed.data.questions).toEqual([]);
    }
  });

  it("accepts a Stage 2 draft with sources", () => {
    const parsed = stage2DraftSchema.safeParse({
      explanation: "Deep",
      sources: [{ label: "Book", url: "https://example.org/book" }],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects a draft with the wrong field types", () => {
    expect(
      stage1DraftSchema.safeParse({ questions: "not-a-list" }).success,
    ).toBe(false);
    expect(stage2DraftSchema.safeParse({ principles: 42 }).success).toBe(false);
  });

  it("accepts prose split into lists and a plain self-string", () => {
    const parsed = observationDraftSchema.safeParse({
      stage2: { mechanisms: ["First step", "Second step"] },
      selfString: "Blue mornings",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.stage2.mechanisms).toBe("First step\nSecond step");
    expect(parsed.data.selfString.title).toBe("Blue mornings");
  });

  it("caps lists so an AI reply cannot flood the editor", () => {
    expect(
      stage1DraftSchema.safeParse({ questions: Array(11).fill("q") }).success,
    ).toBe(false);
  });

  it("accepts a whole Observation draft in one shape (Stage 1 + Stage 2)", () => {
    const parsed = observationDraftSchema.safeParse({
      stage1: { hook: "Why is the sky blue?", questions: ["Light?"] },
      stage2: {
        explanation: "Rayleigh scattering",
        principles: ["Short waves scatter more"],
      },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.stage1.hook).toBe("Why is the sky blue?");
      expect(parsed.data.stage2.explanation).toBe("Rayleigh scattering");
    }
  });

  it("fills a missing Stage 2 when only Stage 1 came back", () => {
    const parsed = observationDraftSchema.safeParse({
      stage1: { hook: "A hook" },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.stage2.explanation).toBe("");
    }
  });

  it("accepts tags, summary, a suggested Self-String and related titles", () => {
    const parsed = observationDraftSchema.safeParse({
      stage1: { hook: "Hook" },
      stage2: { explanation: "Deep" },
      tags: ["light", "sky", "scattering"],
      summary: "Why the sky looks blue.",
      selfString: {
        title: "Blue mornings",
        interpretation: "I notice light more.",
      },
      relatedTitles: [
        { title: "Moonlight", shared: 'Both entries mention "light".' },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.tags).toEqual(["light", "sky", "scattering"]);
      expect(parsed.data.summary).toContain("blue");
      expect(parsed.data.selfString.title).toBe("Blue mornings");
      expect(parsed.data.relatedTitles).toEqual([
        { title: "Moonlight", shared: 'Both entries mention "light".' },
      ]);
    }
  });

  it("fills empty tags, summary, Self-String and related titles when absent", () => {
    const parsed = observationDraftSchema.safeParse({
      stage1: { hook: "Hook" },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.tags).toEqual([]);
      expect(parsed.data.summary).toBe("");
      expect(parsed.data.selfString.title).toBe("");
      expect(parsed.data.relatedTitles).toEqual([]);
    }
  });

  it("parses real tables, graphs and diagrams and drops malformed visuals", () => {
    const parsed = stage2DraftSchema.safeParse({
      explanation: "Gravity pulls masses together.",
      visuals: [
        tableVisual,
        graphVisual,
        diagramVisual,
        { kind: "table", title: "Broken", columns: ["Only one"], rows: [1] },
        { kind: "unknown" },
      ],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.visuals.map((visual) => visual.kind)).toEqual([
      "table",
      "graph",
      "diagram",
    ]);
    expect(missingVisualKinds(parsed.data.visuals)).toEqual([]);
    const table = parsed.data.visuals[0];
    if (table.kind === "table") {
      expect(table.columns).toEqual(["Planet", "Gravity (m/s^2)"]);
      expect(table.rows[0]).toEqual(["Earth", "9.81"]);
    }
  });

  it("auto-links flow and cycle diagrams and drops a one-node diagram", () => {
    const parsed = stage2DraftSchema.safeParse({
      explanation: "A process.",
      visuals: [
        {
          kind: "diagram",
          diagram: "cycle",
          title: "Water cycle",
          nodes: [
            { id: "a", label: "Evaporation" },
            { id: "b", label: "Condensation" },
            { id: "c", label: "Rain" },
          ],
        },
        {
          kind: "diagram",
          diagram: "flow",
          title: "Too small",
          nodes: [{ id: "x", label: "Only one" }],
        },
        {
          kind: "diagram",
          diagram: "flow",
          title: "Duplicate ids",
          nodes: [
            { id: "x", label: "One" },
            { id: "x", label: "Two" },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.visuals).toHaveLength(1);
    const cycle = parsed.data.visuals[0];
    if (cycle.kind === "diagram") {
      expect(cycle.edges).toHaveLength(3);
    }
  });

  it("keeps old Stage 2 records usable with an empty visual list", () => {
    const parsed = stage2DraftSchema.safeParse({
      explanation: "Older saved Stage 2 text.",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.visuals).toEqual([]);
  });

  it("repairs missing visuals with one focused call during Stage 2 generation", async () => {
    let calls = 0;
    let repairSystem = "";
    const result = await draftStage2(
      "Gravity",
      "",
      undefined,
      async (system) => {
        calls += 1;
        if (calls === 1) {
          return {
            ok: true,
            data: {
              explanation:
                "Gravity pulls masses together and weakens with distance squared.",
              visuals: [tableVisual],
            },
          };
        }
        repairSystem = system;
        return {
          ok: true,
          data: { visuals: [graphVisual, diagramVisual] },
        };
      },
      { maxAttempts: 1 },
    );
    expect(calls).toBe(2);
    expect(repairSystem).toContain("graph, diagram");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.visuals.map((visual) => visual.kind)).toEqual([
      "table",
      "graph",
      "diagram",
    ]);
  });
});
