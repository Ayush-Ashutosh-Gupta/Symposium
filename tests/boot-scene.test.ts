import { describe, expect, it } from "vitest";
import {
  BOOT_STAGE,
  BOOT_TIMELINE,
  BOOT_WORD,
  buildBootScene,
} from "@/lib/boot/scene";

describe("boot scene", () => {
  it("stays on the required timeline", () => {
    const t = BOOT_TIMELINE;
    expect(BOOT_WORD).toBe("Symposium");
    expect(t.doneAtMs).toBeGreaterThan(0);
    expect(t.doneAtMs).toBeLessThanOrEqual(2600);
    expect(t.hardCapMs).toBeLessThanOrEqual(2600);
    expect(t.hardCapMs).toBeGreaterThan(t.doneAtMs);
    expect(t.leaveAtMs).toBeLessThan(t.doneAtMs);
    // Story order: seed, wave 1, wave 2, wave 3, fall, form, word strings.
    expect(t.wave1StartMs).toBeGreaterThan(t.seedArriveMs);
    expect(t.wave2StartMs).toBeGreaterThan(t.wave1StartMs);
    expect(t.wave3StartMs).toBeGreaterThan(t.wave2StartMs);
    expect(t.fallStartMs).toBeGreaterThan(t.wave3StartMs);
    expect(t.formStartMs).toBeGreaterThan(t.fallStartMs);
    expect(t.wordLinksStartMs).toBeGreaterThan(t.formStartMs);
    expect(t.reducedDoneMs).toBeLessThan(t.doneAtMs);
  });

  it("builds a bounded three-wave web with three fallers", () => {
    const scene = buildBootScene();
    expect(scene.nodes.length).toBeLessThanOrEqual(48);
    expect(scene.nodes.filter((n) => n.wave === 0)).toHaveLength(1);
    expect(scene.nodes.filter((n) => n.wave === 1)).toHaveLength(7);
    expect(scene.nodes.filter((n) => n.wave === 2)).toHaveLength(14);
    expect(scene.nodes.filter((n) => n.wave === 3)).toHaveLength(22);
    expect(scene.fallIds).toHaveLength(3);
    expect(scene.survivorIds).toHaveLength(scene.nodes.length - 3);
    const landed = scene.nodes.filter((n) => !n.falls).map((n) => n.wordIndex);
    expect(landed.every((i) => i >= 0)).toBe(true);
    expect(new Set(landed).size).toBe(landed.length);
    expect(
      scene.nodes.filter((n) => n.falls).every((n) => n.wordIndex === -1),
    ).toBe(true);
    for (const string of scene.strings) {
      expect(scene.nodes.some((n) => n.id === string.a)).toBe(true);
      expect(scene.nodes.some((n) => n.id === string.b)).toBe(true);
      expect(string.length).toBeGreaterThan(0);
    }
    expect(scene.strings.some((s) => s.withFaller)).toBe(true);
  });

  it("draws each letter of the word from stroke points and strings", () => {
    const scene = buildBootScene();
    expect(scene.points.length).toBeGreaterThanOrEqual(BOOT_WORD.length * 2);
    // One surviving orb per word point, so orbs alone carry the word.
    expect(scene.survivorIds.length).toBe(scene.points.length);
    for (let letter = 0; letter < BOOT_WORD.length; letter++) {
      const lone = scene.points.filter((p) => p.letter === letter);
      expect(lone.length).toBeGreaterThan(0);
      // Each letter has at least one string, never crossing to another.
      expect(
        scene.wordLinks.some((link) => scene.points[link.a]?.letter === letter),
      ).toBe(true);
    }
    for (const point of scene.points) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(BOOT_STAGE.width);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(BOOT_STAGE.height);
    }
    for (const link of scene.wordLinks) {
      const a = scene.points[link.a];
      const b = scene.points[link.b];
      expect(a).toBeDefined();
      expect(b).toBeDefined();
      if (!a || !b) continue;
      expect(a.letter).toBe(b.letter);
      expect(link.length).toBeGreaterThan(0);
    }
  });

  it("is deterministic", () => {
    expect(buildBootScene()).toEqual(buildBootScene());
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("boot CSS contract", () => {
  it("grows strings by clip-path, never by per-frame stroke paint", () => {
    const css = readFileSync(
      join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    const bootBlock = css.slice(css.indexOf(".boot-overlay"));
    expect(bootBlock).toContain("clip-path: inset(-6px 100%");
    expect(bootBlock).not.toContain("stroke-dashoffset: var(--boot-length)");
    expect(bootBlock).not.toContain("stroke-dasharray: var(--boot-length");
  });

  it("keeps a CSS-only exit so the overlay can never stick", () => {
    const css = readFileSync(
      join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    expect(css).toContain("boot-force-clear");
    expect(css).toContain("boot-hold");
    const timeline = BOOT_TIMELINE;
    expect(timeline.doneAtMs).toBeLessThanOrEqual(2600);
    expect(timeline.hardCapMs).toBeLessThanOrEqual(2600);
  });
});

describe("boot interactive gate", () => {
  it("waits for the page, then plays the whole story inside the cap", () => {
    const t = BOOT_TIMELINE;
    expect(t.interactiveWaitMs).toBeGreaterThan(0);
    // Worst case: full wait + full story still ends inside 2.6s of boot.
    expect(t.interactiveWaitMs + t.doneAtMs).toBeLessThanOrEqual(2600);
    expect(t.interactiveWaitMs + t.hardCapMs).toBeLessThanOrEqual(6000);
    const css = readFileSync(
      join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    expect(css).toContain('[data-phase="waiting"]');
    expect(css).toContain("animation-play-state: paused");
  });
});
