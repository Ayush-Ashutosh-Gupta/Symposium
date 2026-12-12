import { describe, expect, it } from "vitest";
import {
  createGuestEntity,
  emptyGuestState,
  parseGuestState,
  saveGuestResearchNotes,
} from "@/lib/guest/store";

describe("research notes (between Stage 1 and Stage 2)", () => {
  it("saves research notes on an entry and transits through parse", () => {
    const created = createGuestEntity(emptyGuestState(), {
      entityType: "observation",
      title: "Why is the sky blue?",
      note: "",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const saved = saveGuestResearchNotes(
      created.state,
      created.data.id,
      "Rayleigh scattering: blue light scatters more. See https://example.org/sky",
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    const entity = saved.data;
    const content = entity.content as Record<string, unknown>;
    expect(content.researchNotes).toContain("Rayleigh scattering");

    // Round-trip through storage parse keeps the text.
    const reparsed = parseGuestState(
      JSON.parse(
        JSON.stringify({
          version: 1,
          profile: saved.state.profile,
          entities: saved.state.entities,
          sessions: saved.state.sessions,
          playground: saved.state.playground,
        }),
      ),
    );
    const found = reparsed.entities.find((e) => e.id === entity.id);
    expect(found).toBeTruthy();
    expect((found!.content as Record<string, unknown>).researchNotes).toContain(
      "Rayleigh scattering",
    );
  });

  it("caps research notes at 20000 characters", () => {
    const created = createGuestEntity(emptyGuestState(), {
      entityType: "observation",
      title: "Long notes",
      note: "",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const saved = saveGuestResearchNotes(
      created.state,
      created.data.id,
      "x".repeat(25000),
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const content = saved.data.content as Record<string, unknown>;
    expect((content.researchNotes as string).length).toBe(20000);
  });

  it("fails clearly for a missing entry", () => {
    const result = saveGuestResearchNotes(
      emptyGuestState(),
      "00000000-0000-4000-8000-000000000099",
      "hello",
    );
    expect(result.ok).toBe(false);
  });
});
