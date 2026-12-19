import { describe, expect, it } from "vitest";
import {
  buildFinalReviewPrompt,
  buildPreRevealPrompt,
  buildStage2Text,
  buildUserWorkText,
  guideIconState,
  leaksHiddenText,
  mergeGuideWork,
  workFromEntity,
  type GuideWork,
} from "@/lib/guide/guide";
import { FALLBACK_PERSONA, pickGuidePersona } from "@/lib/guide/personas";
import { draftGuideMessage, draftGuideReview } from "@/lib/ai/service";
import {
  createGuestEntity,
  emptyGuestState,
  parseGuestState,
  revealGuestStage2,
  saveGuestGuideReview,
  saveGuestStage2,
} from "@/lib/guest/store";
import { guideReviewSchema } from "@/lib/entities/guide-review";
import { hideGuideReviewBeforeReveal } from "@/lib/entities/guide-review";

const SECRET =
  "The hidden explanation says that every mass bends the surrounding geometry of space and time.";

const work: GuideWork = {
  title: "Gravity and the Moon",
  note: "Why do things fall?",
  stage1: {
    hook: "An apple falls down, not up.",
    centralQuestion: "What keeps the Moon near the Earth?",
    initialUnderstanding: "Both the apple and the Moon fall toward the Earth.",
    questions: ["Does distance change the pull?"],
  },
  researchNotes: "Tides seem to follow the Moon.",
  attachments: [{ name: "notes.txt", extractedText: "A falling apple." }],
};

describe("guide icon visibility", () => {
  it("shows only inside an Observation saved at least once", () => {
    expect(
      guideIconState({
        entityType: "connection",
        hasBeenSaved: true,
        revealedAt: null,
      }),
    ).toBe("hidden");
    expect(
      guideIconState({
        entityType: "observation",
        hasBeenSaved: false,
        revealedAt: null,
      }),
    ).toBe("hidden");
    expect(
      guideIconState({
        entityType: "observation",
        hasBeenSaved: true,
        revealedAt: null,
      }),
    ).toBe("mid-research");
    expect(
      guideIconState({
        entityType: "observation",
        hasBeenSaved: true,
        revealedAt: "2026-01-01T00:00:00.000Z",
      }),
    ).toBe("final-review");
  });
});

describe("guide persona picker", () => {
  it("picks the real person from the observation", () => {
    expect(
      pickGuidePersona({
        title: "Why does an apple fall?",
        note: "Gravity and the Moon",
      }).name,
    ).toBe("Isaac Newton");
    expect(
      pickGuidePersona({
        title: "How natural selection shapes species",
      }).name,
    ).toBe("Charles Darwin");
    expect(
      pickGuidePersona({
        title: "Electricity and magnetism in a wire",
      }).name,
    ).toBe("Michael Faraday");
    expect(
      pickGuidePersona({
        title: "DNA double helix and x-ray images",
      }).name,
    ).toBe("Rosalind Franklin");
  });

  it("uses a fitting general figure when no single person exists", () => {
    expect(
      pickGuidePersona({
        title: "A quiet idea about fairness",
        note: "No inventor is known.",
      }),
    ).toEqual(FALLBACK_PERSONA);
  });
});

describe("guide pre-reveal safety", () => {
  it("never puts hidden Stage 2 text in the pre-reveal input", () => {
    const entity = {
      title: "Gravity",
      note: "Why things fall",
      content: {
        stage1: work.stage1,
        researchNotes: "My own notes.",
        attachments: work.attachments,
        stage2: { explanation: SECRET },
      } as Record<string, unknown>,
    };
    const built = workFromEntity(entity);
    const prompt = buildPreRevealPrompt(
      pickGuidePersona({ title: "Gravity" }),
      built,
    );
    const all = `${prompt.system}\n${prompt.user}\n${buildUserWorkText(built)}`;
    expect(all).not.toContain("hidden explanation");
    expect(all).not.toContain(SECRET);
    expect(all).toContain("My own notes.");
    expect(all).toContain("A falling apple.");
  });

  it("rejects a pre-reveal reply that copies hidden Stage 2 text", async () => {
    expect(leaksHiddenText(`Indeed, ${SECRET}`, SECRET)).toBe(true);
    expect(
      leaksHiddenText(
        "Keep testing the pull of the Moon and weigh each idea.",
        SECRET,
      ),
    ).toBe(false);

    const result = await draftGuideMessage({
      persona: pickGuidePersona({ title: "Gravity" }),
      work,
      hiddenStage2: SECRET,
      ask: async () => ({ ok: true, data: { message: `Well, ${SECRET}` } }),
      retry: { maxAttempts: 1 },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).not.toContain(SECRET);
  });

  it("accepts a safe in-character mid-research note", async () => {
    let seenSystem = "";
    let seenUser = "";
    const result = await draftGuideMessage({
      persona: pickGuidePersona({ title: work.title }),
      work,
      hiddenStage2: SECRET,
      ask: async (system, user) => {
        seenSystem = system;
        seenUser = user;
        return {
          ok: true,
          data: {
            message:
              "You are right to watch the Moon as well as the apple. Ask what changes with distance.",
          },
        };
      },
      retry: { maxAttempts: 1 },
    });
    expect(result.ok).toBe(true);
    expect(seenSystem).toContain("Isaac Newton");
    expect(seenSystem).not.toContain(SECRET);
    expect(seenUser).not.toContain(SECRET);
    expect(seenUser).toContain("Tides seem to follow the Moon.");
  });
});

describe("guide final review", () => {
  it("builds the review prompt with the revealed record", () => {
    const stage2Text = buildStage2Text({
      explanation: SECRET,
      principles: ["Mass attracts mass."],
    });
    const prompt = buildFinalReviewPrompt(
      pickGuidePersona({ title: work.title }),
      work,
      stage2Text,
    );
    expect(prompt.user).toContain(SECRET);
    expect(prompt.user).toContain("Tides seem to follow the Moon.");
    expect(prompt.system).toContain("closeness");
    expect(prompt.system).toContain("historicalContext");
    expect(prompt.system).toContain("factualAccuracy");
    expect(prompt.user).toContain("Stage 1");
    expect(prompt.user).toContain("Stage 2");
  });

  it("validates and returns a full rich review in the persona voice", async () => {
    const result = await draftGuideReview({
      persona: pickGuidePersona({ title: work.title }),
      work,
      stage2Text: SECRET,
      ask: async () => ({
        ok: true,
        data: {
          verdictTitle: "Sound intuition, missing the inverse-square law.",
          verdict:
            "You are on the right path. Test the pull with distance before you settle on a rule.",
          closeness: 72,
          efficiency: 84,
          strengths: ["You linked the Moon and the tides."],
          weaknesses: ["The Moon does not simply fall down."],
          factualAccuracy: {
            score: 68,
            notes: ["Mass attracts mass is stated correctly."],
          },
          historicalContext:
            "Newton combined Kepler's orbits with a universal pull in the 1680s.",
          fixes: [
            {
              issue: "The pull is described as constant with distance.",
              fix: "State that the pull weakens with the square of the distance.",
            },
          ],
          nextSteps: [
            "Compare the fall of an apple with the orbit of the Moon.",
          ],
        },
      }),
      retry: { maxAttempts: 1 },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.personaName).toBe("Isaac Newton");
    expect(result.data.personaInitial).toBe("I");
    expect(result.data.closeness).toBe(72);
    expect(result.data.efficiency).toBe(84);
    expect(result.data.verdictTitle).toContain("inverse-square");
    expect(result.data.strengths).toEqual([
      "You linked the Moon and the tides.",
    ]);
    expect(result.data.factualAccuracy.score).toBe(68);
    expect(result.data.fixes).toHaveLength(1);
    expect(result.data.nextSteps).toHaveLength(1);
    expect(result.data.right).toEqual(result.data.strengths);
    expect(guideReviewSchema.safeParse(result.data).success).toBe(true);
  });

  it("asks once more when a review is missing required sections, then fails loud", async () => {
    let calls = 0;
    const result = await draftGuideReview({
      persona: pickGuidePersona({ title: work.title }),
      work,
      stage2Text: SECRET,
      ask: async () => {
        calls += 1;
        return {
          ok: true,
          data: { verdict: "Too short.", closeness: 50, efficiency: 50 },
        };
      },
      retry: { maxAttempts: 1 },
    });
    expect(result.ok).toBe(false);
    expect(calls).toBe(2);
    if (!result.ok) expect(result.message).toContain("incomplete");
  });

  it("still reads an older saved review that has only the first fields", () => {
    const old = {
      personaKey: "newton",
      personaName: "Isaac Newton",
      personaInitial: "I",
      right: ["You linked the Moon and tides."],
      close: [],
      different: ["The Moon does not simply fall down."],
      closeness: 72,
      efficiency: 84,
      verdict: "You are on the right path.",
      createdAt: "2026-01-02T00:00:00.000Z",
    };
    const parsed = guideReviewSchema.safeParse(old);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.strengths).toEqual([]);
      expect(parsed.data.fixes).toEqual([]);
      expect(parsed.data.right[0]).toContain("tides");
    }
  });

  it("saves the final review on the Observation and can reopen it", () => {
    let state = emptyGuestState();
    const created = createGuestEntity(state, {
      entityType: "observation",
      title: "Gravity and the Moon",
      note: "Why things fall",
    });
    if (!created.ok) throw new Error("setup failed");
    state = created.state;
    const id = state.entities[0].id;
    const stage2 = {
      explanation: SECRET,
      principles: ["Mass attracts mass."],
      mechanisms: "",
      history: "",
      mathematics: "",
      applications: [],
      examples: [],
      relatedConcepts: [],
      furtherQuestions: [],
      sources: [],
    };
    const savedStage2 = saveGuestStage2(state, id, stage2);
    if (!savedStage2.ok) throw new Error("stage2 failed");
    state = savedStage2.state;
    const revealed = revealGuestStage2(state, id);
    if (!revealed.ok) throw new Error("reveal failed");
    state = revealed.state;

    const review = {
      personaKey: "newton",
      personaName: "Isaac Newton",
      personaInitial: "I",
      right: ["You linked the Moon and the tides."],
      close: [],
      different: ["The Moon does not simply fall down."],
      closeness: 72,
      efficiency: 84,
      verdictTitle: "Sound start.",
      verdict: "You are on the right path. Test the pull with distance.",
      strengths: ["You linked the Moon and the tides."],
      weaknesses: ["The Moon does not simply fall down."],
      factualAccuracy: {
        score: 68,
        notes: ["Mass attracts mass is stated correctly."],
      },
      historicalContext:
        "Newton combined Kepler's orbits with a universal pull in the 1680s.",
      fixes: [
        {
          issue: "The pull is described as constant with distance.",
          fix: "State that the pull weakens with the square of the distance.",
        },
      ],
      nextSteps: ["Compare the falling apple with the Moon's orbit."],
      createdAt: "2026-01-02T00:00:00.000Z",
    };
    const saved = saveGuestGuideReview(state, id, review);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const stored = saved.state.entities[0].content as Record<string, unknown>;
    expect(stored.guideReview).toEqual(review);

    // The saved review survives a reload of guest data.
    const reloaded = parseGuestState(
      JSON.parse(JSON.stringify(saved.state)) as unknown,
    );
    const reopened = reloaded.entities[0].content as Record<string, unknown>;
    expect(guideReviewSchema.safeParse(reopened.guideReview).success).toBe(
      true,
    );
    expect((reopened.guideReview as { verdict: string }).verdict).toContain(
      "right path",
    );
  });

  it("strips a saved review from page content until Stage 2 is revealed", () => {
    const content = {
      title: "Gravity",
      guideReview: { verdict: "You were close." },
    };
    const hidden = hideGuideReviewBeforeReveal(content, false);
    expect("guideReview" in hidden).toBe(false);
    expect(hidden.title).toBe("Gravity");
    const revealed = hideGuideReviewBeforeReveal(content, true);
    expect("guideReview" in revealed).toBe(true);
  });

  it("merges save overrides without losing earlier work", () => {
    const base: GuideWork = {
      title: "Gravity",
      stage1: { hook: "An apple falls." },
      researchNotes: "Old notes",
    };
    const merged = mergeGuideWork(base, {
      researchNotes: "New notes",
      stage1: { centralQuestion: "Why?" },
    });
    expect(merged.researchNotes).toBe("New notes");
    expect(merged.stage1?.hook).toBe("An apple falls.");
    expect(merged.stage1?.centralQuestion).toBe("Why?");
  });
});
