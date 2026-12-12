import { describe, expect, it } from "vitest";
import {
  applyPlaygroundNotebookOp,
  createGuestEntity,
  deleteGuestEntity,
  emptyGuestState,
  guestExport,
  logPlaygroundFocus,
  parseGuestState,
  revealGuestStage2,
  saveGuestObservationExtras,
  saveGuestStage1,
  saveGuestStage2,
  saveWholeGuestObservation,
  updateGuestContent,
  updateGuestMeta,
  type GuestState,
} from "@/lib/guest/store";

const emptyStage2 = {
  explanation: "",
  principles: [],
  mechanisms: "",
  history: "",
  mathematics: "",
  applications: [],
  examples: [],
  relatedConcepts: [],
  furtherQuestions: [],
  sources: [],
};

function makeObservation(title: string): GuestState {
  const created = createGuestEntity(emptyGuestState(), {
    entityType: "observation",
    title,
    note: "",
  });
  if (!created.ok) throw new Error("setup failed");
  return created.state;
}

describe("guest store", () => {
  it("creates and updates entries", () => {
    const s1 = makeObservation("First light");
    expect(s1.entities).toHaveLength(1);
    const next = updateGuestMeta(
      s1,
      s1.entities[0].id,
      "First light, revised",
      "Seen at dawn.",
    );
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    expect(next.state.entities[0].title).toBe("First light, revised");
  });

  it("rejects empty titles", () => {
    const s = createGuestEntity(emptyGuestState(), {
      entityType: "observation",
      title: "   ",
      note: "",
    });
    expect(s.ok).toBe(false);
  });

  it("deletes entries", () => {
    const s1 = makeObservation("Gone soon");
    const s2 = deleteGuestEntity(s1, s1.entities[0].id);
    expect(s2.ok).toBe(true);
    if (!s2.ok) return;
    expect(s2.state.entities).toHaveLength(0);
  });

  it("saving Stage 2 never reveals it; only reveal does", () => {
    const s1 = makeObservation("Hidden thought");
    const id = s1.entities[0].id;
    const saved = saveGuestStage2(s1, id, {
      ...emptyStage2,
      explanation:
        "A private reading. This stays hidden until the owner reveals it on purpose.",
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.state.entities[0].revealedAt).toBeNull();
    const revealed = revealGuestStage2(saved.state, id);
    expect(revealed.ok).toBe(true);
    if (!revealed.ok) return;
    expect(revealed.state.entities[0].revealedAt).toBeTruthy();
  });

  it("playground notebook ops add and toggle", () => {
    const added = applyPlaygroundNotebookOp(emptyGuestState(), {
      kind: "note",
      op: "add",
      text: "Try a lens.",
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.state.playground.notes).toHaveLength(1);

    const item = applyPlaygroundNotebookOp(added.state, {
      kind: "checklist",
      op: "add",
      text: "Order film",
    });
    expect(item.ok).toBe(true);
    if (!item.ok) return;
    const id = item.state.playground.checklist[0].id;
    const toggled = applyPlaygroundNotebookOp(item.state, {
      kind: "checklist",
      op: "toggle",
      itemId: id,
    });
    expect(toggled.ok).toBe(true);
    if (!toggled.ok) return;
    expect(toggled.state.playground.checklist[0].done).toBe(true);
  });

  it("logs a focus session", () => {
    const s = logPlaygroundFocus(emptyGuestState(), 1500);
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    expect(s.state.playground.focusSeconds).toBe(1500);
    expect(s.state.playground.focusSessions).toBe(1);
  });

  it("round-trips export and parse; bad data falls back safely", () => {
    const s1 = makeObservation("Export me");
    const payload = guestExport(s1);
    expect(payload.entities).toHaveLength(1);
    const parsed = parseGuestState(JSON.parse(JSON.stringify(s1)));
    expect(parsed.entities).toHaveLength(1);
    expect(parseGuestState({ nope: true }).entities).toHaveLength(0);
    expect(parseGuestState(null).entities).toHaveLength(0);
  });

  it("saves a whole Observation with Stage 2 hidden", () => {
    const s1 = makeObservation("Whole at once");
    const id = s1.entities[0].id;
    const whole = saveWholeGuestObservation(
      s1,
      id,
      {
        hook: "Why blue?",
        centralQuestion: "Why blue?",
        questions: [],
        initialUnderstanding: "Light scatters.",
        reasonsToInvestigate: [],
      },
      {
        ...emptyStage2,
        explanation:
          "Rayleigh scattering. Short waves are scattered much more strongly than long waves by tiny air molecules.",
      },
    );
    expect(whole.ok).toBe(true);
    if (!whole.ok) return;
    expect(whole.state.entities[0].revealedAt).toBeNull();
    expect(whole.state.entities[0].stage2?.explanation).toContain(
      "Rayleigh scattering.",
    );
    const savedStage1 = saveGuestStage1(whole.state, id, {
      hook: "Updated",
      centralQuestion: "",
      questions: [],
      initialUnderstanding: "",
      reasonsToInvestigate: [],
    });
    expect(savedStage1.ok).toBe(true);
  });

  it("saves AI-made tags, summary, links and a Self-String, all editable", () => {
    let s = makeObservation("Why is the sky blue?");
    const moon = createGuestEntity(s, {
      entityType: "observation",
      title: "Moonlight",
      note: "Moonlight is pale blue light reflected by the moon.",
    });
    if (!moon.ok) throw new Error("setup failed");
    s = moon.state;
    const skyId = s.entities.find(
      (e) => e.title === "Why is the sky blue?",
    )!.id;
    const saved = saveGuestObservationExtras(s, skyId, {
      tags: ["Light", "sky", "scattering"],
      summary: "Why the sky looks blue.",
      selfString: {
        title: "Blue mornings",
        interpretation: "I notice light more after learning this.",
      },
      relatedTitles: [
        { title: "Moonlight", shared: 'Both entries mention "blue".' },
        { title: "Not a real entry", shared: 'Both entries mention "blue".' },
      ],
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const sky = saved.state.entities.find((e) => e.id === skyId)!;
    const content = sky.content as unknown as {
      tags: string[];
      links: { targetId: string }[];
    };
    expect(content.tags).toEqual(["light", "sky", "scattering"]);
    expect(sky.note).toBe("Why the sky looks blue.");
    expect(content.links).toHaveLength(1);
    expect(sky.revealedAt).toBeNull();
    const strings = saved.state.entities.filter(
      (e) => e.entityType === "self_string",
    );
    expect(strings).toHaveLength(1);
    expect(strings[0].title).toBe("Blue mornings");
    const stringContent = strings[0].content as unknown as {
      interpretation: string;
      links: { targetId: string }[];
    };
    expect(stringContent.interpretation).toContain("light more");
    expect(stringContent.links[0].targetId).toBe(skyId);
  });

  it("rejects connections whose members are not observations", () => {
    let s = makeObservation("Anchor");
    const conn = createGuestEntity(s, {
      entityType: "connection",
      title: "Bad link",
      note: "",
    });
    expect(conn.ok).toBe(true);
    if (!conn.ok) return;
    s = conn.state;
    const connectionId = s.entities.find(
      (e) => e.entityType === "connection",
    )!.id;
    const bad = updateGuestContent(s, connectionId, {
      memberIds: ["00000000-0000-4000-8000-000000000000"],
    });
    expect(bad.ok).toBe(false);
  });
});
