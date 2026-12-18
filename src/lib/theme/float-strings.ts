/**
 * Floating dot field for the third background pattern. Pure math, no DOM
 * code, so tests can import it. Dots drift slowly around fixed, evenly
 * spread bases. Dots inside the cursor radius draw a string to the cursor;
 * the string fades in and out smoothly at the edge of the radius.
 */

export type FloatDot = {
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  amp: number;
  size: number;
};

export type FloatDotPoint = { x: number; y: number };

export type StringThread = {
  index: number;
  x: number;
  y: number;
  falloff: number;
};

export const STRING_RADIUS = 170;
export const MAX_STRING_THREADS = 44;
export const FLOAT_DOT_SPACING = 84;

/** Slow, smooth drift for one dot at time `t` (seconds). */
export function floatDotPosition(
  dot: FloatDot,
  t: number,
  out: FloatDotPoint = { x: 0, y: 0 },
): FloatDotPoint {
  const p = dot.phase;
  const s = dot.speed;
  out.x =
    dot.baseX +
    Math.sin(t * s + p) * dot.amp +
    Math.sin(t * s * 0.61 + p * 2.3) * dot.amp * 0.32;
  out.y =
    dot.baseY +
    Math.cos(t * s * 0.87 + p * 1.3) * dot.amp +
    Math.sin(t * s * 0.43 + p * 0.7) * dot.amp * 0.3;
  return out;
}

/**
 * String strength for a dot at distance `dist` from the cursor.
 * Zero at and beyond the radius, zero slope at the edge, stronger near
 * the cursor. So a string attaches and detaches without a jump.
 */
export function stringFalloff(
  dist: number,
  radius: number = STRING_RADIUS,
): number {
  if (!(radius > 0) || dist >= radius) return 0;
  if (dist <= 0) return 1;
  const t = 1 - dist / radius;
  return t * t * (3 - 2 * t);
}

/**
 * Picks the dots that connect to the cursor. Keeps the nearest dots inside
 * the radius, capped at `maxCount` so the cost stays small.
 */
export function selectStringThreads(
  points: FloatDotPoint[],
  cursorX: number,
  cursorY: number,
  radius: number = STRING_RADIUS,
  maxCount: number = MAX_STRING_THREADS,
): StringThread[] {
  if (maxCount <= 0 || !(radius > 0)) return [];
  const rSq = radius * radius;
  const found: StringThread[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    const dx = cursorX - point.x;
    const dy = cursorY - point.y;
    const dSq = dx * dx + dy * dy;
    if (dSq >= rSq) continue;
    const falloff = stringFalloff(Math.sqrt(dSq), radius);
    if (falloff <= 0) continue;
    found.push({ index: i, x: point.x, y: point.y, falloff });
  }
  if (found.length > maxCount) {
    found.sort((a, b) => b.falloff - a.falloff);
    found.length = maxCount;
  }
  return found;
}

/**
 * Builds the evenly spread dot field for one viewport size. Bases sit on a
 * jittered lattice; the same seed always gives the same field.
 */
export function buildFloatDots(
  width: number,
  height: number,
  spacing: number = FLOAT_DOT_SPACING,
): FloatDot[] {
  const cols = Math.ceil((width + spacing) / spacing) + 1;
  const rows = Math.ceil((height + spacing) / spacing) + 1;
  const dots: FloatDot[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const seed = row * 997 + col * 131;
      const rand = (n: number) => {
        const value = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
        return value - Math.floor(value);
      };
      dots.push({
        baseX: col * spacing - spacing * 0.5 + (rand(1) - 0.5) * spacing * 0.34,
        baseY: row * spacing - spacing * 0.5 + (rand(2) - 0.5) * spacing * 0.34,
        phase: rand(5) * Math.PI * 2,
        speed: 0.16 + rand(6) * 0.16,
        amp: 8 + rand(7) * 8,
        size: 1.2 + rand(8) * 0.9,
      });
    }
  }
  return dots;
}
