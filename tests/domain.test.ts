import { describe, expect, it } from "vitest";
import {
  buildGraph,
  emptyContent,
  linkAllowed,
  matchRelatedTitles,
  parseContent,
  parseStage2,
  stage2IsVisible,
  validateLinks,
  revealState,
} from "@/lib/entities/domain";
import {
  cleanTags,
  stage2Schema,
  selfObservationContentSchema,
} from "@/lib/entities/content";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("content shapes (M02, M03, M05)", () => {
  it("starts every type empty and valid", () => {
    for (const type of [
      "observation",
      "self_observation",
      "connection",
      "self_string",
    ] as const) {
      expect(parseContent(type, {})).toBeTruthy();
      expect(emptyContent(type)).toBeTruthy();
    }
  });

  it("falls back to safe defaults on corrupt JSON", () => {
    const content = parseContent("self_observation", { body: 42 } as never);
    expect(content).toMatchObject({ body: "" });
  });

  it("rejects a Self-Observation body over 20000 chars", () => {
    expect(
      selfObservationContentSchema.safeParse({ body: "a".repeat(20001) })
        .success,
    ).toBe(false);
  });

  it("accepts a full Stage 2 shape and rejects bad sources", () => {
    const ok = stage2Schema.safeParse({
      explanation: "Deep",
      sources: [{ label: "Book", url: "https://example.org" }],
    });
    expect(ok.success).toBe(true);
    const bad = stage2Schema.safeParse({
      sources: [{ label: "X", url: "not-a-url" }],
    });
    expect(bad.success).toBe(false);
  });

  it("parses null Stage 2 as null", () => {
    expect(parseStage2(null)).toBeNull();
  });
});

describe("link rules (ADR 0005)", () => {
  it("allows Self-String to Connection but not Observation to Self-Observation", () => {
    expect(linkAllowed("self_string", "connection")).toBe(true);
    expect(linkAllowed("observation", "self_observation")).toBe(false);
    expect(linkAllowed("connection", "observation")).toBe(true);
    expect(linkAllowed("connection", "self_string")).toBe(false);
  });

  it("requires linked ids to exist in the owner's workspace", () => {
    const own = new Map([[id(1), "observation" as const]]);
    expect(
      validateLinks(
        "connection",
        [
          {
            targetId: id(1),
            targetType: "observation",
            note: "Both entries share the tag sky.",
          },
        ],
        own,
      ),
    ).toBeNull();
    expect(
      validateLinks(
        "connection",
        [{ targetId: id(1), targetType: "observation", note: "" }],
        own,
      ),
    ).toBeTruthy();
    expect(
      validateLinks(
        "connection",
        [{ targetId: id(9), targetType: "observation" }],
        own,
      ),
    ).toBeTruthy();
  });

  it("matches AI related titles to owned entries and drops unknown ones", () => {
    const entities = [
      {
        id: id(1),
        title: "Moonlight",
        entityType: "observation" as const,
        note: "Moonlight is sunlight reflected by the moon.",
        content: {
          tags: ["light"],
        },
      },
      {
        id: id(2),
        title: "Private thought",
        entityType: "self_observation" as const,
        note: "A quiet note about mornings.",
        content: { tags: [] },
      },
      {
        id: id(3),
        title: "Source observation",
        entityType: "observation" as const,
        note: "Sunlight scatters in the sky.",
        content: {
          tags: ["light", "sky"],
        },
      },
    ];
    const links = matchRelatedTitles(
      entities,
      [
        { title: "moonlight", shared: 'Both entries use the tag "light".' },
        { title: "Does not exist", shared: 'Both entries mention "light".' },
        {
          title: "Private thought",
          shared: 'Both entries use the tag "light".',
        },
        { title: "Source observation", shared: "" },
      ],
      id(3),
      "observation",
    );
    expect(links).toHaveLength(1);
    expect(links[0].targetId).toBe(id(1));
    expect(links[0].targetType).toBe("observation");
    expect(links[0].note).toContain("light");
    // Wrong claim: drops even though a real ground exists.
    const wrong = matchRelatedTitles(
      entities,
      [{ title: "Moonlight", shared: 'Both entries mention "ocean".' }],
      id(3),
      "observation",
    );
    expect(wrong).toHaveLength(0);
  });

  it("cleans AI tags to lowercase single words and removes duplicates", () => {
    expect(cleanTags([" Light ", "light", "two words", "#sky", "Sky"])).toEqual(
      ["light", "sky"],
    );
  });
});

describe("reveal (ADR 0004)", () => {
  it("shows Stage 2 only when present and revealed", () => {
    expect(stage2IsVisible(revealState(true, "2026-01-01T00:00:00Z"))).toBe(
      true,
    );
    expect(stage2IsVisible(revealState(true, null))).toBe(false);
    expect(stage2IsVisible(revealState(false, "2026-01-01T00:00:00Z"))).toBe(
      false,
    );
  });
});

describe("graph (M06)", () => {
  it("builds edges from links and members, finds orphans and hubs", () => {
    const a = emptyContent("observation");
    const b = emptyContent("self_observation");
    const c = emptyContent("connection");
    const entities = [
      { id: id(1), entityType: "observation" as const, title: "A", content: a },
      {
        id: id(2),
        entityType: "self_observation" as const,
        title: "B",
        content: {
          ...b,
          links: [
            {
              targetId: id(1),
              targetType: "observation" as const,
              note: "Both entries mention light.",
            },
          ],
        },
      },
      {
        id: id(3),
        entityType: "connection" as const,
        title: "C",
        content: { ...c, memberIds: [id(1)] },
      },
      {
        id: id(4),
        entityType: "self_string" as const,
        title: "D",
        content: emptyContent("self_string"),
      },
    ];
    const graph = buildGraph(entities);
    expect(graph.edges).toHaveLength(2);
    expect(graph.orphans.map((n) => n.id)).toEqual([id(4)]);
    expect(graph.hubs[0].id).toBe(id(1));
    expect(graph.hubs[0].degree).toBe(2);
    const member = graph.edges.find((edge) => edge.kind === "member");
    expect(member?.shared).toBe("“A” is a member of the Connection “C”.");
  });

  it("ignores links to entries outside the list", () => {
    const entities = [
      {
        id: id(1),
        entityType: "self_observation" as const,
        title: "A",
        content: {
          ...emptyContent("self_observation"),
          links: [
            {
              targetId: id(99),
              targetType: "observation" as const,
              note: "Both entries mention light.",
            },
          ],
        },
      },
    ];
    expect(buildGraph(entities).edges).toHaveLength(0);
  });
});
