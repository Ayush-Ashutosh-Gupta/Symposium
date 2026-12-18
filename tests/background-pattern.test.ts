import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BACKGROUND_PATTERNS,
  DEFAULT_PATTERN,
  isPattern,
  parsePattern,
  patternLabel,
  PATTERN_STORAGE_KEY,
} from "@/lib/theme/pattern";
import { THEME_PRESETS } from "@/lib/theme/presets";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
const layout = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");

describe("background pattern choice", () => {
  it("offers grid, dots and strings, grid by default", () => {
    expect(BACKGROUND_PATTERNS).toEqual(["grid", "dots", "strings"]);
    expect(DEFAULT_PATTERN).toBe("grid");
    expect(patternLabel("dots")).toBe("Dotted");
    expect(patternLabel("grid")).toBe("Grid");
    expect(patternLabel("strings")).toBe("Strings");
  });

  it("parses only known patterns and keeps a versioned key", () => {
    expect(parsePattern("dots")).toBe("dots");
    expect(parsePattern("grid")).toBe("grid");
    expect(parsePattern("strings")).toBe("strings");
    expect(parsePattern("waves")).toBeNull();
    expect(parsePattern(undefined)).toBeNull();
    expect(isPattern("dots")).toBe(true);
    expect(PATTERN_STORAGE_KEY).toBe("symposium:pattern:v1");
  });

  it("draws dots as real dots, coloured from the theme tokens", () => {
    const start = css.indexOf('html[data-pattern="dots"]');
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("}", start));
    // A real dotted field: radial gradient, even spacing, round dots.
    expect(block).toMatch(/radial-gradient\(\s*circle/);
    expect(block).toContain("background-size");
    // Colour comes from the tokens, never a hard-coded colour.
    expect(block).toContain("var(--graph-node-stroke)");
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(block).not.toMatch(/\brgba?\(/i);
  });

  it("keeps a grid pattern too, from theme tokens", () => {
    const block = css.slice(
      css.indexOf(".ambient-pattern {"),
      css.indexOf('html[data-pattern="dots"]'),
    );
    expect(block).toContain("linear-gradient");
    expect(block).toContain("var(--graph-edge-faint)");
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("applies the saved look before first paint", () => {
    expect(layout).toContain("symposium:pattern:v1");
    expect(layout).toContain("dataset.pattern");
    expect(layout).toContain("strings");
    expect(layout).toContain("symposium:theme:v1");
    expect(layout).toContain("dataset.theme");
  });

  it("keeps one token block per preset in the stylesheet", () => {
    for (const preset of THEME_PRESETS) {
      const block = `:root[data-theme="${preset.id}"]`;
      expect(css, `${preset.name} block`).toContain(block);
      const start = css.indexOf(block);
      const body = css.slice(start, css.indexOf("}", start));
      for (const token of [
        "--background",
        "--foreground",
        "--graph-node-stroke",
      ]) {
        expect(body, `${preset.name} ${token}`).toContain(token);
      }
    }
  });
});
