import { describe, expect, it } from "vitest";
import {
  cleanComparison,
  comparisonCompletenessError,
  parseComparison,
} from "@/lib/entities/comparison";
import {
  createGuestEntity,
  emptyGuestState,
  parseGuestState,
  revealGuestStage2,
  saveGuestComparison,
  saveGuestStage2,
  type GuestState,
} from "@/lib/guest/store";
import { cleanedComparison } from "@/lib/entities/domain";

const answer =
  "Light scatters in the air. Blue waves scatter most, so the sky looks blue.";

function rawComparison(overrides: Record<string, unknown> = {}) {
  return {
    closeness: 72,
    efficiency: 64,
    right: [
      {
        point: "Named scattering as the cause.",
        quote: "Light scatters in the air",
      },
    ],
    missed: [
      {
        point: "Did not name Rayleigh scattering or air molecules.",
        quote: "Blue waves scatter most",
      },
    ],
    unsupported: [],
    source: "typed",
    answerText: answer,
    createdAt: "2026-12-12T00:00:00.000Z",
    ...overrides,
  };
}

describe("comparison cleaning", () => {
  it("keeps quoted points and rejects out-of-range scores", () => {
    expect(
      cleanComparison(rawComparison({ closeness: 140 }), answer),
    ).toBeNull();
    const cleaned = cleanComparison(rawComparison(), answer);
    expect(cleaned?.closeness).toBe(72);
    expect(cleaned?.right).toHaveLength(1);
    expect(comparisonCompletenessError(cleaned)).toBeNull();
  });

  it("drops points whose quote is not in the user's words", () => {
    const cleaned = cleanComparison(
      rawComparison({
        right: [
          {
            point: "Invented praise with no quote.",
            quote: "the user never wrote this",
          },
          {
            point: "Named scattering as the cause.",
            quote: "Light scatters in the air",
          },
        ],
      }),
      answer,
    );
    expect(cleaned?.right).toHaveLength(1);
    expect(cleaned?.right[0].point).toContain("scattering");
  });

  it("never returns a partial comparison", () => {
    expect(cleanComparison(rawComparison({ right: [] }), answer)).toBeNull();
    expect(cleanComparison(rawComparison({ missed: [] }), answer)).toBeNull();
    expect(cleanComparison({ nope: true }, answer)).toBeNull();
    expect(cleanComparison(rawComparison(), "")).toBeNull();
  });

  it("matches quotes regardless of line breaks and case", () => {
    const cleaned = cleanComparison(
      rawComparison({
        right: [
          {
            point: "Named scattering as the cause.",
            quote: "light   SCATTERS in the air",
          },
        ],
      }),
      answer,
    );
    expect(cleaned?.right).toHaveLength(1);
  });

  it("parses only complete saved comparisons", () => {
    expect(parseComparison(rawComparison())?.closeness).toBe(72);
    expect(parseComparison(rawComparison({ right: [] }))).toBeNull();
    expect(parseComparison(null)).toBeNull();
  });

  it("is exposed through the domain cleaner", () => {
    const cleaned = cleanedComparison(rawComparison(), answer);
    expect(cleaned?.efficiency).toBe(64);
  });
});

function makeWithStage2(): GuestState {
  const created = createGuestEntity(emptyGuestState(), {
    entityType: "observation",
    title: "Why is the sky blue?",
    note: "",
  });
  if (!created.ok) throw new Error("setup failed");
  const id = created.state.entities[0].id;
  const saved = saveGuestStage2(created.state, id, {
    explanation:
      "Rayleigh scattering. Short blue waves are scattered much more strongly than long red waves by tiny air molecules in the atmosphere.",
    principles: ["Scattering strength depends on wavelength."],
    mechanisms: "",
    history: "",
    mathematics: "",
    applications: [],
    examples: [],
    relatedConcepts: [],
    furtherQuestions: [],
    sources: [],
  });
  if (!saved.ok) throw new Error("setup failed");
  return saved.state;
}

describe("guest comparison save", () => {
  it("saves a complete comparison and never reveals Stage 2 by saving", () => {
    const s1 = makeWithStage2();
    const id = s1.entities[0].id;
    const saved = saveGuestComparison(s1, id, rawComparison(), answer);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.data.stage2?.comparison?.closeness).toBe(72);
    expect(saved.data.revealedAt).toBeNull();
  });

  it("refuses a partial comparison and asks for a retry", () => {
    const s1 = makeWithStage2();
    const id = s1.entities[0].id;
    const saved = saveGuestComparison(
      s1,
      id,
      rawComparison({ missed: [] }),
      answer,
    );
    expect(saved.ok).toBe(false);
    if (!saved.ok) expect(saved.message).toContain("Try again");
  });

  it("refuses when there is no Stage 2 to compare with", () => {
    const created = createGuestEntity(emptyGuestState(), {
      entityType: "observation",
      title: "No record yet",
      note: "",
    });
    if (!created.ok) throw new Error("setup failed");
    const id = created.state.entities[0].id;
    const saved = saveGuestComparison(
      created.state,
      id,
      rawComparison(),
      answer,
    );
    expect(saved.ok).toBe(false);
  });

  it("keeps the comparison hidden until reveal, then shows it", () => {
    const s1 = makeWithStage2();
    const id = s1.entities[0].id;
    const saved = saveGuestComparison(s1, id, rawComparison(), answer);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.data.stage2?.comparison).toBeTruthy();

    const revealed = revealGuestStage2(saved.state, id);
    expect(revealed.ok).toBe(true);
    if (!revealed.ok || !revealed.data) return;
    expect(revealed.data?.comparison?.right[0].quote).toContain(
      "Light scatters",
    );
  });

  it("drops a partial comparison on parse instead of showing it", () => {
    const s1 = makeWithStage2();
    const id = s1.entities[0].id;
    const saved = saveGuestComparison(s1, id, rawComparison(), answer);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const broken = JSON.parse(JSON.stringify(saved.state));
    broken.entities[0].stage2.comparison.right = [];
    const parsed = parseGuestState(broken);
    expect(parsed.entities[0].stage2?.comparison).toBeUndefined();
  });
});
