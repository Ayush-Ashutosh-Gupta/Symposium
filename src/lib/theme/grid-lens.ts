/**
 * Smooth lens displacement field for the grid background.
 *
 * Pure math, no DOM code, so tests can import it. Every grid point inside a
 * circular radius around the cursor is pulled toward the cursor. The pull is
 * the smooth radial field
 *
 *   F(p) = (cursor - p) * strength * (1 - (d / radius)^2)^2
 *
 * where d is the distance from p to the cursor. It is zero at the center and
 * at the radius edge, and its derivative is zero at the edge. So the bend
 * fades to nothing without a kink, and far from the cursor the grid stays in
 * place.
 */

export type GridBend = {
  dx: number;
  dy: number;
};

export const GRID_LENS_RADIUS = 150;
export const GRID_LENS_STRENGTH = 0.85;

/**
 * Writes the displacement for the point (x, y) into `out`.
 * Outside the radius the displacement is exactly zero.
 */
export function gridBendInto(
  x: number,
  y: number,
  cursorX: number,
  cursorY: number,
  out: GridBend,
  radius: number = GRID_LENS_RADIUS,
  strength: number = GRID_LENS_STRENGTH,
): GridBend {
  const ox = cursorX - x;
  const oy = cursorY - y;
  const distSq = ox * ox + oy * oy;
  const radiusSq = radius * radius;
  if (distSq >= radiusSq || distSq === 0) {
    out.dx = 0;
    out.dy = 0;
    return out;
  }
  const falloffSq = 1 - distSq / radiusSq;
  const falloff = falloffSq * falloffSq;
  out.dx = ox * strength * falloff;
  out.dy = oy * strength * falloff;
  return out;
}

/** Convenience form that returns a fresh point displacement. */
export function gridBend(
  x: number,
  y: number,
  cursorX: number,
  cursorY: number,
  radius: number = GRID_LENS_RADIUS,
  strength: number = GRID_LENS_STRENGTH,
): GridBend {
  return gridBendInto(
    x,
    y,
    cursorX,
    cursorY,
    { dx: 0, dy: 0 },
    radius,
    strength,
  );
}

/**
 * Returns where the point (x, y) is drawn after lensing.
 */
export function lensPoint(
  x: number,
  y: number,
  cursorX: number,
  cursorY: number,
  radius: number = GRID_LENS_RADIUS,
  strength: number = GRID_LENS_STRENGTH,
): { x: number; y: number } {
  const bend = gridBend(x, y, cursorX, cursorY, radius, strength);
  return { x: x + bend.dx, y: y + bend.dy };
}
