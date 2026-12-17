import { describe, expect, it } from "vitest";
import {
  observationDraftSchema,
  stage1DraftSchema,
  stage2DraftSchema,
} from "@/lib/ai/schemas";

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
});
