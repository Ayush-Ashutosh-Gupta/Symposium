import { describe, expect, it } from "vitest";
import {
  getPreset,
  isThemeId,
  parseThemeId,
  presetForMode,
  THEME_PRESETS,
  themeCssVariables,
} from "@/lib/theme/presets";

/** oklch(L C H) or oklch(L C H / A%) to linear sRGB, for contrast maths. */
function parseOklch(value: string): [number, number, number] {
  const m = value.match(/oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (!m) throw new Error(`Not an oklch colour: ${value}`);
  const L = Number(m[1]);
  const C = Number(m[2]);
  const H = (Number(m[3]) * Math.PI) / 180;
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const mm = m_ ** 3;
  const s = s_ ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ];
}

function luminance(rgb: [number, number, number]): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrast(fg: string, bg: string): number {
  const a = luminance(parseOklch(fg));
  const b = luminance(parseOklch(bg));
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

describe("theme presets", () => {
  it("has exactly the six named presets, three light and three dark", () => {
    expect(THEME_PRESETS.map((p) => p.name)).toEqual([
      "Porcelain Light",
      "Frost Glass",
      "Sand Stone",
      "Sepia Warm",
      "Rose Quartz",
      "Platinum Mono",
      "Graphite Dark",
      "Midnight Ink",
      "Slate Teal",
      "Deep Forest",
      "Cobalt Dusk",
      "Plum Velvet",
    ]);
    expect(THEME_PRESETS.filter((p) => p.mode === "light")).toHaveLength(6);
    expect(THEME_PRESETS.filter((p) => p.mode === "dark")).toHaveLength(6);
  });

  it("keeps light-preset body and muted text at 4.5:1 or better", () => {
    for (const preset of THEME_PRESETS.filter((p) => p.mode === "light")) {
      const t = preset.tokens;
      expect(
        contrast(t.text, t.background),
        `${preset.name} text/background`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(t.text, t.surface),
        `${preset.name} text/surface`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(t.mutedText, t.background),
        `${preset.name} muted/background`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(t.mutedText, t.surface),
        `${preset.name} muted/surface`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(t.accent, t.background),
        `${preset.name} accent/background`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps dark-preset body and muted text readable too", () => {
    for (const preset of THEME_PRESETS.filter((p) => p.mode === "dark")) {
      const t = preset.tokens;
      expect(
        contrast(t.text, t.background),
        `${preset.name} text/background`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(t.mutedText, t.background),
        `${preset.name} muted/background`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives every preset a complete token set and CSS variables", () => {
    for (const preset of THEME_PRESETS) {
      const vars = themeCssVariables(preset);
      for (const key of [
        "--background",
        "--foreground",
        "--card",
        "--popover",
        "--border",
        "--border-strong",
        "--muted-foreground",
        "--glass-tint",
        "--glass-highlight",
        "--glass-shadow",
        "--accent-signal",
        "--accent-signal-soft",
        "--entity-observation",
        "--graph-edge",
        "--graph-node-fill",
        "--graph-label",
      ]) {
        expect(vars[key], `${preset.name} ${key}`).toBeTruthy();
      }
      expect(vars["--color-scheme"]).toBe(preset.mode);
    }
  });

  it("switches mode to the matching base preset and keeps the same mode", () => {
    expect(presetForMode("light", "graphite-dark")).toBe("porcelain-light");
    expect(presetForMode("dark", "porcelain-light")).toBe("graphite-dark");
    expect(presetForMode("dark", "midnight-ink")).toBe("midnight-ink");
    expect(presetForMode("light", "frost-glass")).toBe("frost-glass");
  });

  it("parses only known theme ids", () => {
    expect(parseThemeId("sand-stone")).toBe("sand-stone");
    expect(parseThemeId("nope")).toBeNull();
    expect(parseThemeId(undefined)).toBeNull();
    expect(isThemeId("slate-teal")).toBe(true);
    expect(getPreset("frost-glass").name).toBe("Frost Glass");
  });
});
