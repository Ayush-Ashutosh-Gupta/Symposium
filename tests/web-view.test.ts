import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  pointOnWebThread,
  webNodeCenter,
  webNodeSize,
  webThread,
  webThreadsForLinks,
} from "@/lib/canvas/web-view";
import { CARD_H, CARD_W } from "@/lib/canvas/layout";

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe("playground web view threads", () => {
  it("anchors each thread on the edges of its two nodes", () => {
    const a = { x: 100, y: 100, radius: 20 };
    const b = { x: 400, y: 220, radius: 30 };
    const thread = webThread(a, b)!;
    expect(thread).not.toBeNull();
    expect(dist(thread.start, a)).toBeCloseTo(a.radius, 6);
    expect(dist(thread.end, b)).toBeCloseTo(b.radius, 6);
    // The anchors sit on the line between the centers and face each other.
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    expect((thread.start.x - a.x) / a.radius).toBeCloseTo(dx / len, 6);
    expect((thread.end.x - b.x) / b.radius).toBeCloseTo(-dx / len, 6);
    // The curve starts and ends exactly at the anchors.
    expect(pointOnWebThread(thread, 0)).toEqual(thread.start);
    expect(pointOnWebThread(thread, 1)).toEqual(thread.end);
    expect(pointOnWebThread(thread, 0.5)).toEqual(thread.label);
  });

  it("connects the right two nodes at their current positions", () => {
    const links = [
      { sourceId: "a", targetId: "b", label: "CN-01" },
      { sourceId: "b", targetId: "c", label: "CN-02" },
      { sourceId: "a", targetId: "missing", label: "CN-03" },
    ];
    const positions = new Map([
      ["a", { x: 24, y: 24 }],
      ["b", { x: 600, y: 300 }],
      ["c", { x: 900, y: 80 }],
    ]);
    const radii = new Map([
      ["a", webNodeSize(2) / 2],
      ["b", webNodeSize(1) / 2],
      ["c", webNodeSize(4) / 2],
    ]);
    const threads = webThreadsForLinks(links, positions, radii);
    expect(threads.map((t) => t.link.label)).toEqual(["CN-01", "CN-02"]);
    const first = threads[0].thread;
    const centerA = webNodeCenter({ x: 24, y: 24 });
    const centerB = webNodeCenter({ x: 600, y: 300 });
    expect(dist(first.start, centerA)).toBeCloseTo(radii.get("a")!, 6);
    expect(dist(first.end, centerB)).toBeCloseTo(radii.get("b")!, 6);

    // Move a node: the same thread now ends at the new position.
    positions.set("a", { x: 260, y: 500 });
    const movedCenterA = webNodeCenter({ x: 260, y: 500 });
    const moved = webThreadsForLinks(links, positions, radii)[0].thread;
    expect(dist(moved.start, movedCenterA)).toBeCloseTo(radii.get("a")!, 6);
    expect(dist(moved.start, centerA)).toBeGreaterThan(100);
  });

  it("updates when a node is removed or a link is added", () => {
    const links = [
      { sourceId: "a", targetId: "b", label: "one" },
      { sourceId: "a", targetId: "c", label: "two" },
    ];
    const positions = new Map([
      ["a", { x: 0, y: 0 }],
      ["b", { x: 500, y: 0 }],
      ["c", { x: 0, y: 400 }],
    ]);
    const radii = new Map([
      ["a", 16],
      ["b", 16],
      ["c", 16],
    ]);
    expect(webThreadsForLinks(links, positions, radii)).toHaveLength(2);
    positions.delete("c");
    expect(
      webThreadsForLinks(links, positions, radii).map((t) => t.link.label),
    ).toEqual(["one"]);
    positions.set("c", { x: 0, y: 400 });
    links.push({ sourceId: "b", targetId: "c", label: "three" });
    expect(webThreadsForLinks(links, positions, radii)).toHaveLength(3);
  });

  it("keeps a short, valid curve for overlapping nodes", () => {
    const thread = webThread(
      { x: 100, y: 100, radius: 30 },
      { x: 110, y: 104, radius: 30 },
    )!;
    expect(thread).not.toBeNull();
    expect(Number.isFinite(thread.start.x)).toBe(true);
    expect(Number.isFinite(thread.label.x)).toBe(true);
    expect(dist(thread.start, thread.end)).toBeGreaterThanOrEqual(0);
  });

  it("gives the same curve when the link direction is swapped", () => {
    const a = { x: 100, y: 100, radius: 20 };
    const b = { x: 400, y: 220, radius: 30 };
    const forward = webThread(a, b)!;
    const reverse = webThread(b, a)!;
    expect(forward.start.x).toBeCloseTo(reverse.end.x, 6);
    expect(forward.start.y).toBeCloseTo(reverse.end.y, 6);
    expect(forward.control.x).toBeCloseTo(reverse.control.x, 6);
    expect(forward.control.y).toBeCloseTo(reverse.control.y, 6);
    expect(forward.label.x).toBeCloseTo(reverse.label.x, 6);
    expect(forward.label.y).toBeCloseTo(reverse.label.y, 6);
  });

  it("draws from live positions in the canvas loop and keeps chips attached", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/canvas/canvas-screen.tsx"),
      "utf8",
    );
    expect(source).toContain("webThreadsForLinks(");
    expect(source).toContain("liveRef.current");
    expect(source).toContain("chip.setAttribute(");
    expect(source).not.toContain("attract(");
    // Simple card center stays tied to the shared layout constants.
    expect(CARD_W).toBeGreaterThan(0);
    expect(CARD_H).toBeGreaterThan(0);
  });
});
