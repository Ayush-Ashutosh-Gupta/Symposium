import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  FLOAT_DOT_SPACING,
  MAX_STRING_THREADS,
  STRING_RADIUS,
  buildFloatDots,
  floatDotPosition,
  selectStringThreads,
  stringFalloff,
  type FloatDotPoint,
} from "@/lib/theme/float-strings";

describe("floating strings background field", () => {
  it("drifts a dot slowly and smoothly around its base", () => {
    const dot = {
      baseX: 200,
      baseY: 150,
      phase: 0.4,
      speed: 0.22,
      amp: 12,
      size: 1.5,
    };
    const a = floatDotPosition(dot, 0);
    const b = floatDotPosition(dot, 0.016);
    const far = floatDotPosition(dot, 10);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(0.2);
    expect(Math.abs(far.x - dot.baseX)).toBeLessThanOrEqual(dot.amp * 1.4);
    expect(Math.abs(far.y - dot.baseY)).toBeLessThanOrEqual(dot.amp * 1.4);
  });

  it("fades a string in and out smoothly at the radius edge", () => {
    expect(stringFalloff(STRING_RADIUS)).toBe(0);
    expect(stringFalloff(STRING_RADIUS + 50)).toBe(0);
    expect(stringFalloff(0)).toBe(1);
    const mid = stringFalloff(STRING_RADIUS / 2);
    const near = stringFalloff(STRING_RADIUS * 0.2);
    expect(near).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(0);
    // Near the edge the value is tiny and the change per pixel is tiny: no
    // sudden jump when a dot leaves or enters the radius.
    const inside = stringFalloff(STRING_RADIUS - 0.5);
    const outside = stringFalloff(STRING_RADIUS + 0.5);
    expect(inside).toBeLessThan(0.0001);
    expect(Math.abs(inside - outside)).toBeLessThan(0.0001);
    let prev = stringFalloff(0);
    for (let d = 1; d <= STRING_RADIUS; d += 1) {
      const next = stringFalloff(d);
      expect(next).toBeLessThanOrEqual(prev + 1e-12);
      prev = next;
    }
  });

  it("selects only dots inside the radius, nearest first, up to the cap", () => {
    const points: FloatDotPoint[] = [];
    for (let i = 0; i < 120; i += 1) {
      points.push({ x: i * 10, y: 0 });
    }
    const threads = selectStringThreads(points, 0, 0, 100, 5);
    expect(threads).toHaveLength(5);
    expect(threads.every((t) => t.x < 100)).toBe(true);
    // Nearest dots win the cap.
    const xs = threads.map((t) => t.x).sort((a, b) => a - b);
    expect(xs).toEqual([0, 10, 20, 30, 40]);
    // A dot outside the radius has no string.
    expect(selectStringThreads([{ x: 500, y: 500 }], 0, 0)).toEqual([]);
    expect(selectStringThreads(points, 0, 0, 100, 0)).toEqual([]);
  });

  it("never returns more threads than the cap", () => {
    const points: FloatDotPoint[] = [];
    for (let i = 0; i < 300; i += 1) {
      points.push({ x: Math.cos(i) * (i % 40), y: Math.sin(i) * (i % 40) });
    }
    const threads = selectStringThreads(points, 0, 0);
    expect(threads.length).toBeLessThanOrEqual(MAX_STRING_THREADS);
    expect(MAX_STRING_THREADS).toBeLessThanOrEqual(48);
  });

  it("spreads dots evenly over the viewport with stable output", () => {
    const dots = buildFloatDots(1280, 800);
    const expected =
      (Math.ceil((1280 + FLOAT_DOT_SPACING) / FLOAT_DOT_SPACING) + 1) *
      (Math.ceil((800 + FLOAT_DOT_SPACING) / FLOAT_DOT_SPACING) + 1);
    expect(dots.length).toBe(expected);
    expect(buildFloatDots(1280, 800)[0]).toEqual(dots[0]);
    // Bases cover the full screen with roughly even gaps.
    for (let i = 1; i < dots.length; i += 1) {
      const sameRow = Math.abs(dots[i].baseY - dots[i - 1].baseY) < 1;
      if (sameRow) {
        const gap = dots[i].baseX - dots[i - 1].baseX;
        expect(gap).toBeGreaterThan(FLOAT_DOT_SPACING * 0.6);
        expect(gap).toBeLessThan(FLOAT_DOT_SPACING * 1.4);
      }
    }
  });

  it("is a desktop canvas pattern with simple per-frame math", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/experience/ambient-background.tsx"),
      "utf8",
    );
    expect(source).toContain('pattern === "strings"');
    expect(source).toContain("selectStringThreads(");
    expect(source).toContain("MAX_STRING_THREADS");
    expect(source).toContain("floatDotPosition(");
    expect(source).toContain("if (phone)");
    // Cursor leaves the window: strings detach.
    expect(source).toContain("mouseleave");
  });
});
