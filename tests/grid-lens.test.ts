import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  GRID_LENS_RADIUS,
  GRID_LENS_STRENGTH,
  gridBend,
  gridBendInto,
  lensPoint,
} from "@/lib/theme/grid-lens";

const cx = 400;
const cy = 300;
const R = GRID_LENS_RADIUS;
const mag = (dx: number, dy: number) => Math.sqrt(dx * dx + dy * dy);

describe("grid lens bend field", () => {
  it("has zero displacement at the center and at or beyond the edge", () => {
    expect(gridBend(cx, cy, cx, cy)).toEqual({ dx: 0, dy: 0 });
    expect(gridBend(cx + R, cy, cx, cy)).toEqual({ dx: 0, dy: 0 });
    expect(gridBend(cx, cy - R, cx, cy)).toEqual({ dx: 0, dy: 0 });
    expect(gridBend(cx + R * 1.5, cy + R, cx, cy)).toEqual({ dx: 0, dy: 0 });
  });

  it("pulls points toward the cursor in every direction", () => {
    const offsets = [
      [40, 0],
      [-40, 0],
      [0, 40],
      [0, -40],
      [30, 30],
      [-30, 30],
      [30, -30],
      [-30, -30],
    ];
    for (const [ox, oy] of offsets) {
      const bend = gridBend(cx + ox, cy + oy, cx, cy);
      // The pull points toward the cursor: positive dot product.
      expect(bend.dx * -ox + bend.dy * -oy, `${ox},${oy}`).toBeGreaterThan(0);
      expect(mag(bend.dx, bend.dy)).toBeLessThan(mag(ox, oy));
    }
  });

  it("is stronger near the cursor and falls smoothly to zero at the edge", () => {
    const near = gridBend(cx + R * 0.4, cy, cx, cy);
    const mid = gridBend(cx + R * 0.7, cy, cx, cy);
    const far = gridBend(cx + R * 0.95, cy, cx, cy);
    expect(mag(near.dx, near.dy)).toBeGreaterThan(mag(mid.dx, mid.dy));
    expect(mag(mid.dx, mid.dy)).toBeGreaterThan(mag(far.dx, far.dy));
    expect(mag(far.dx, far.dy)).toBeLessThan(2);
    // No jump or kink at the edge: steps shrink toward the boundary.
    const inside = gridBend(cx + R * 0.99, cy, cx, cy).dx;
    expect(Math.abs(inside)).toBeLessThan(0.1);
    expect(gridBend(cx + R, cy, cx, cy).dx).toBe(0);
  });

  it("is smooth along a line with no sudden breaks", () => {
    const baseX = cx - 30;
    let prev = lensPoint(baseX, cy - R, cx, cy);
    let maxJump = 0;
    for (let y = cy - R; y <= cy + R; y += 2) {
      const point = lensPoint(baseX, y, cx, cy);
      maxJump = Math.max(maxJump, mag(point.x - prev.x, point.y - prev.y));
      prev = point;
    }
    // Across a 2px step the displacement changes by a small amount.
    expect(maxJump).toBeLessThan(4);
  });

  it("keeps far points in place and never shifts a whole line", () => {
    const baseX = 352;
    // Far above and below the cursor the line stays at its base position.
    expect(lensPoint(baseX, cy - R - 10, cx, cy).x).toBe(baseX);
    expect(lensPoint(baseX, cy + R + 10, cx, cy).x).toBe(baseX);
    // Inside the radius the same line bows toward the cursor.
    const bowed = lensPoint(baseX, cy, cx, cy);
    expect(bowed.x).toBeGreaterThan(baseX);
    expect(bowed.y).toBe(cy);

    const baseY = 264;
    expect(lensPoint(cx - R - 10, baseY, cx, cy).y).toBe(baseY);
    expect(lensPoint(cx + R + 10, baseY, cx, cy).y).toBe(baseY);
    expect(lensPoint(cx, baseY, cx, cy).y).toBeGreaterThan(baseY);
  });

  it("uses the same field for both axes and mirrors around the cursor", () => {
    const right = gridBend(cx + 50, cy + 20, cx, cy);
    const left = gridBend(cx - 50, cy + 20, cx, cy);
    expect(right.dx).toBeCloseTo(-left.dx, 10);
    expect(right.dy).toBeCloseTo(left.dy, 10);
    const up = gridBend(cx + 20, cy - 50, cx, cy);
    const down = gridBend(cx + 20, cy + 50, cx, cy);
    expect(up.dy).toBeCloseTo(-down.dy, 10);
    expect(up.dx).toBeCloseTo(down.dx, 10);
  });

  it("writes into a reused object and lands inside the influence radius", () => {
    const out = { dx: 0, dy: 0 };
    const same = gridBendInto(cx + 20, cy, cx, cy, out);
    expect(same).toBe(out);
    const point = lensPoint(cx + 20, cy, cx, cy);
    expect(mag(point.x - cx, point.y - cy)).toBeLessThan(R);
    expect(GRID_LENS_STRENGTH).toBeGreaterThan(0);
  });

  it("draws the grid as sampled lensed curves and keeps dots as they are", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/experience/ambient-background.tsx"),
      "utf8",
    );
    expect(source).toContain("gridBendInto");
    expect(source).toContain("GRID_LENS_RADIUS");
    expect(source).not.toContain("Shift line toward cursor");
    // Dots keep their expand and push-away behaviour.
    expect(source).toContain("progress * 2.5");
    expect(source).toContain("progress * 14");
  });
});
