/**
 * Background colour mix for the animated dotted and grid backgrounds.
 *
 * Pure data, no DOM code, so tests can import it. The mix is stored in
 * localStorage (like the theme and pattern) and read by the canvas.
 */

import { getPreset, type ThemeId } from "@/lib/theme/presets";

export type BackgroundColourEntry = {
  color: string;
  percent: number;
};

export type BackgroundMix = {
  dots: BackgroundColourEntry[];
  grid: BackgroundColourEntry[];
};

export type BackgroundColorEntry = BackgroundColourEntry;
export type BackgroundColorMix = BackgroundMix;

export const BACKGROUND_MIX_STORAGE_KEY = "symposium:background-mix:v1";
export const BACKGROUND_COLOR_STORAGE_KEY = BACKGROUND_MIX_STORAGE_KEY;

const MAX_ENTRIES = 8;

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function cleanEntry(entry: unknown): BackgroundColourEntry | null {
  if (!entry || typeof entry !== "object") return null;
  const record = entry as Record<string, unknown>;
  const color = typeof record.color === "string" ? record.color.trim() : "";
  if (!color) return null;
  return { color, percent: clampPercent(Number(record.percent)) };
}

function cleanEntries(value: unknown): BackgroundColourEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(cleanEntry)
    .filter((entry): entry is BackgroundColourEntry => entry !== null)
    .slice(0, MAX_ENTRIES);
}

export function isBackgroundMix(value: unknown): value is BackgroundMix {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.dots) && Array.isArray(record.grid);
}

export function parseBackgroundMix(value: unknown): BackgroundMix | null {
  if (typeof value === "string") {
    try {
      return parseBackgroundMix(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (!isBackgroundMix(value)) return null;
  const record = value as Record<string, unknown>;
  const dots = cleanEntries(record.dots);
  const grid = cleanEntries(record.grid);
  if (dots.length === 0 || grid.length === 0) return null;
  return { dots, grid };
}

export function mixTotal(entries: BackgroundColourEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.percent, 0);
}

/**
 * Normalised weights for a mix, summing to 1. A zero or empty mix falls
 * back to equal weights so the preview never divides by zero.
 */
export function normaliseEntries(
  entries: BackgroundColourEntry[],
): BackgroundColourEntry[] {
  const total = mixTotal(entries);
  if (total <= 0 || entries.length === 0) {
    const equal = entries.length > 0 ? 100 / entries.length : 0;
    return entries.map((entry) => ({ ...entry, percent: equal }));
  }
  return entries.map((entry) => ({
    ...entry,
    percent: (entry.percent / total) * 100,
  }));
}

export function normaliseMix(mix: BackgroundMix): BackgroundMix {
  return {
    dots: normaliseEntries(mix.dots),
    grid: normaliseEntries(mix.grid),
  };
}

export function entryWeights(entries: BackgroundColourEntry[]): number[] {
  const total = mixTotal(entries);
  if (total <= 0) {
    return entries.map(() => (entries.length > 0 ? 1 / entries.length : 0));
  }
  return entries.map((entry) => entry.percent / total);
}

export function defaultBackgroundMix(themeId: ThemeId): BackgroundMix {
  const tokens = getPreset(themeId).tokens;
  return {
    dots: [
      { color: tokens.graphNodeStroke, percent: 70 },
      { color: tokens.accent, percent: 30 },
    ],
    grid: [
      { color: tokens.graphEdgeFaint, percent: 80 },
      { color: tokens.glassHighlight, percent: 20 },
    ],
  };
}

export function getDefaultBackgroundMix(themeId: ThemeId): BackgroundMix {
  return defaultBackgroundMix(themeId);
}

export function readSavedBackgroundMix(): BackgroundMix | null {
  if (typeof window === "undefined") return null;
  try {
    return parseBackgroundMix(
      window.localStorage.getItem(BACKGROUND_MIX_STORAGE_KEY),
    );
  } catch {
    return null;
  }
}

export function saveBackgroundMix(mix: BackgroundMix): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      BACKGROUND_MIX_STORAGE_KEY,
      JSON.stringify(mix),
    );
  } catch {
    // Storage blocked: the mix lives for this visit only.
  }
}

export function readBackgroundMix(themeId: ThemeId): BackgroundMix {
  return readSavedBackgroundMix() ?? defaultBackgroundMix(themeId);
}
