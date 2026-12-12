import { describe, expect, it } from "vitest";
import {
  createEntitySchema,
  deleteEntitySchema,
  entityTitleSchema,
  toFieldErrors,
} from "@/lib/entities/validation";
import { entityTypeMeta, entityTypes } from "@/lib/entities/format";

describe("entity input", () => {
  it("accepts a title and an optional note", () => {
    const parsed = createEntitySchema.safeParse({
      entityType: "observation",
      title: "  Entanglement  ",
      note: "Bell inequalities",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe("Entanglement");
      expect(parsed.data.note).toBe("Bell inequalities");
    }
  });

  it("treats a missing note as an empty note", () => {
    const parsed = createEntitySchema.safeParse({
      entityType: "self_observation",
      title: "A question about time",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.note).toBe("");
  });

  it("rejects an empty or whitespace title", () => {
    expect(entityTitleSchema.safeParse("   ").success).toBe(false);
    expect(
      createEntitySchema.safeParse({
        entityType: "observation",
        title: "   ",
      }).success,
    ).toBe(false);
  });

  it("rejects a title longer than 160 characters", () => {
    expect(entityTitleSchema.safeParse("a".repeat(161)).success).toBe(false);
  });

  it("rejects an unknown entity type", () => {
    expect(
      createEntitySchema.safeParse({
        entityType: "note",
        title: "Not one of the four",
      }).success,
    ).toBe(false);
  });

  it("rejects a note longer than 2000 characters", () => {
    expect(
      createEntitySchema.safeParse({
        entityType: "connection",
        title: "Within bounds",
        note: "a".repeat(2001),
      }).success,
    ).toBe(false);
  });

  it("requires a uuid to delete", () => {
    expect(deleteEntitySchema.safeParse({ id: "not-a-uuid" }).success).toBe(
      false,
    );
    expect(
      deleteEntitySchema.safeParse({
        id: "3f1a9d3e-6a3f-4c5b-9a3f-2b6a1d4c8e5f",
      }).success,
    ).toBe(true);
  });

  it("maps issues to field errors", () => {
    const parsed = createEntitySchema.safeParse({
      entityType: "observation",
      title: "",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = toFieldErrors(parsed.error);
      expect(errors.title).toBeTruthy();
    }
  });
});

describe("entity presentation", () => {
  it("names all four types exactly once", () => {
    expect(entityTypes).toHaveLength(4);
    const labels = entityTypes.map((type) => entityTypeMeta[type].label);
    expect(new Set(labels).size).toBe(4);
  });

  it("uses monochrome tone classes only", () => {
    for (const type of entityTypes) {
      expect(entityTypeMeta[type].dotClassName).toMatch(
        /^bg-entity-(observation|self-observation|connection|self-string)$/,
      );
    }
  });
});
