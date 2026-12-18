/**
 * Background pattern choice. Pure data, no DOM code, so tests can import it.
 *
 * The pattern is painted by CSS from the theme tokens, so switching it
 * costs one attribute write and no frames of work. Colours come from the
 * active theme: dots use the graph node stroke, the grid uses the glass
 * highlight.
 */

export type BackgroundPattern = "grid" | "dots" | "strings";

export const BACKGROUND_PATTERNS: BackgroundPattern[] = [
  "grid",
  "dots",
  "strings",
];

export const DEFAULT_PATTERN: BackgroundPattern = "grid";

/** Same versioned style as the theme key, so both live together. */
export const PATTERN_STORAGE_KEY = "symposium:pattern:v1";

export function isPattern(value: unknown): value is BackgroundPattern {
  return value === "grid" || value === "dots" || value === "strings";
}

export function parsePattern(value: unknown): BackgroundPattern | null {
  return isPattern(value) ? value : null;
}

export function patternLabel(pattern: BackgroundPattern): string {
  if (pattern === "dots") return "Dotted";
  if (pattern === "strings") return "Strings";
  return "Grid";
}

/** Read the saved choice. Client only. */
export function readSavedPattern(): BackgroundPattern | null {
  try {
    return parsePattern(window.localStorage.getItem(PATTERN_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function savePattern(pattern: BackgroundPattern): void {
  try {
    window.localStorage.setItem(PATTERN_STORAGE_KEY, pattern);
  } catch {
    // Storage blocked: the pattern lives for this visit only.
  }
}

/** Apply the pattern to the page root. The CSS does the drawing. */
export function applyPattern(pattern: BackgroundPattern): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.pattern = pattern;
}
