import { describe, expect, it } from "vitest";
import {
  buildCatalog,
  cleanModelLabel,
  isFreeChatModel,
  modelKey,
  publicChoices,
  resolveEntry,
  type RawModel,
} from "@/lib/ai/catalog-pure";
import {
  MODEL_COOKIE,
  modelFromCookieHeader,
  parseModelKey,
  readCookie,
} from "@/lib/ai/model-choice";

const models: RawModel[] = [
  {
    id: "brand-a-large:free",
    display_name: "Brand A Large (Free)",
    owned_by: "brand-a",
    type: "chat",
    free: true,
    context_window: 131072,
  },
  {
    id: "brand-b-small-3b:free",
    display_name: "Brand B Small 3B (Free)",
    owned_by: "brand-b",
    type: "chat",
    free: true,
    context_window: 262144,
  },
  {
    id: "brand-a-paid",
    display_name: "Brand A Paid (Free)",
    owned_by: "brand-a",
    type: "chat",
    free: false,
  },
  {
    id: "brand-a-image",
    display_name: "Brand A Image",
    owned_by: "brand-a",
    type: "image",
    free: true,
  },
  {
    id: "brand-b-large:free",
    display_name: "Brand B Large (Free)",
    owned_by: "brand-b",
    type: "chat",
    free: true,
    context_window: 1048576,
  },
];

describe("free model catalog", () => {
  it("keeps free chat models only", () => {
    const entries = buildCatalog(models);
    const ids = entries.map((entry) => entry.id).sort();
    expect(ids).toEqual([
      "brand-a-large:free",
      "brand-b-large:free",
      "brand-b-small-3b:free",
    ]);
    expect(isFreeChatModel({ id: "x", free: false, type: "chat" })).toBe(false);
    expect(isFreeChatModel({ id: "x", free: true, type: "image" })).toBe(false);
    expect(isFreeChatModel({ id: "", free: true })).toBe(false);
  });

  it("removes the brand and the free tag from a label", () => {
    expect(cleanModelLabel(models[0])).toBe("Large");
    expect(cleanModelLabel(models[1])).toBe("Small 3B");
    // A brand with a version stuck to it goes too.
    expect(
      cleanModelLabel({
        id: "acme",
        display_name: "Acme3.8 Flash (Free)",
        owned_by: "acme",
      }),
    ).toBe("Flash");
    // A label that would start with a bare number gets one word in front.
    expect(
      cleanModelLabel({
        id: "acme-v1:free",
        display_name: "Acme 70B Instruct (Free)",
        owned_by: "acme",
      }),
    ).toBe("Model 70B Instruct");
    // A label is never empty, even when every word is a brand.
    expect(
      cleanModelLabel({
        id: "acme:free",
        display_name: "Acme (Free)",
        owned_by: "acme",
      }),
    ).toBe("Acme");
  });

  it("gives every model a stable key and never the model id", () => {
    const entries = buildCatalog(models);
    const choices = publicChoices(entries);
    expect(choices).toHaveLength(3);
    for (const choice of choices) {
      expect(choice.key).toMatch(/^[a-z0-9]{4,16}$/);
      expect(choice.label).not.toMatch(/free|:|\/|brand/i);
      expect(choice).not.toHaveProperty("id");
    }
    expect(modelKey("brand-a-large:free")).toBe(modelKey("brand-a-large:free"));
    expect(modelKey("brand-a-large:free")).not.toBe(
      modelKey("brand-b-large:free"),
    );
    expect(resolveEntry(entries, choices[0].key)).toMatch(/:free$/);
    expect(resolveEntry(entries, "zzzzzzz")).toBe("");
    expect(resolveEntry(entries, "")).toBe("");
  });

  it("keeps labels unique and inside a fixed order", () => {
    const entries = buildCatalog([
      {
        id: "a-one:free",
        display_name: "Same Name (Free)",
        owned_by: "a",
        type: "chat",
        free: true,
      },
      {
        id: "b-two:free",
        display_name: "Same Name (Free)",
        owned_by: "b",
        type: "chat",
        free: true,
      },
    ]);
    const labels = entries.map((entry) => entry.label);
    expect(new Set(labels).size).toBe(2);
    expect(labels).toEqual(
      [...labels].sort((x, y) => x.localeCompare(y, "en")),
    );
  });

  it("survives a broken list", () => {
    expect(buildCatalog(null)).toEqual([]);
    expect(buildCatalog({ nope: true })).toEqual([]);
    expect(buildCatalog([{}, { id: 5 }, "text"])).toEqual([]);
  });
});

describe("the saved model choice", () => {
  it("reads only a short lowercase key", () => {
    expect(parseModelKey("abc1234")).toBe("abc1234");
    expect(parseModelKey(" ABC1234 ")).toBe("abc1234");
    expect(parseModelKey("a")).toBe("");
    expect(parseModelKey("with space")).toBe("");
    expect(parseModelKey(null)).toBe("");
  });

  it("finds its own cookie and ignores the others", () => {
    const header = `theme=dark; ${MODEL_COOKIE}=k3y4abc; other=1`;
    expect(readCookie(header, MODEL_COOKIE)).toBe("k3y4abc");
    expect(modelFromCookieHeader(header)).toBe("k3y4abc");
    expect(modelFromCookieHeader("theme=dark")).toBe("");
    expect(modelFromCookieHeader(undefined)).toBe("");
  });
});
