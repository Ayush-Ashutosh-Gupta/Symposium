/**
 * Background gradient choice. Pure data, no DOM code, so tests can import it.
 *
 * A gradient is an optional layer behind the glass and the dotted or grid
 * pattern. "none" keeps the flat theme background. Built-in presets are
 * soft and low contrast so text stays readable.
 */

export type BackgroundGradientId =
  "none" | "soft-mesh" | "diagonal" | "radial-glow" | "custom";

export type BackgroundGradient = {
  id: BackgroundGradientId;
  colors?: string[];
  angle?: number;
};

export type BackgroundGradientPreset = {
  id: BackgroundGradientId;
  name: string;
  description: string;
};

export const BACKGROUND_GRADIENTS: BackgroundGradientPreset[] = [
  { id: "none", name: "Flat", description: "The flat theme background." },
  {
    id: "soft-mesh",
    name: "Soft mesh",
    description: "Gentle radial colour wash, low contrast.",
  },
  {
    id: "diagonal",
    name: "Diagonal",
    description: "A soft diagonal blend of two tones.",
  },
  {
    id: "radial-glow",
    name: "Radial glow",
    description: "A quiet glow from the centre.",
  },
];

export const GRADIENTS = BACKGROUND_GRADIENTS;
export const GRADIENT_PRESETS = BACKGROUND_GRADIENTS;
export const BACKGROUND_GRADIENT_PRESETS = BACKGROUND_GRADIENTS;

export const DEFAULT_GRADIENT: BackgroundGradientId = "none";
export const DEFAULT_BACKGROUND_GRADIENT: BackgroundGradientId = "none";

export const GRADIENT_STORAGE_KEY = "symposium:gradient:v1";
export const BACKGROUND_GRADIENT_STORAGE_KEY = "symposium:gradient:v1";

export function isGradientId(value: unknown): value is BackgroundGradientId {
  return (
    value === "none" ||
    value === "soft-mesh" ||
    value === "diagonal" ||
    value === "radial-glow" ||
    value === "custom"
  );
}

export function isBackgroundGradient(
  value: unknown,
): value is BackgroundGradient {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return isGradientId(record.id);
}

export function parseGradient(value: unknown): BackgroundGradient | null {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object") {
        return parseGradient(parsed);
      }
    } catch {
      // Fall through to id parsing.
    }
    if (isGradientId(value)) return { id: value };
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (!isGradientId(record.id)) return null;
  const colors = Array.isArray(record.colors)
    ? record.colors.filter((c): c is string => typeof c === "string")
    : undefined;
  const angle =
    typeof record.angle === "number" && Number.isFinite(record.angle)
      ? record.angle
      : undefined;
  return { id: record.id, colors, angle };
}

export function parseBackgroundGradient(
  value: unknown,
): BackgroundGradient | null {
  return parseGradient(value);
}

export function gradientLabel(id: BackgroundGradientId): string {
  switch (id) {
    case "soft-mesh":
      return "Soft mesh";
    case "diagonal":
      return "Diagonal";
    case "radial-glow":
      return "Radial glow";
    case "custom":
      return "Custom";
    default:
      return "Flat";
  }
}

export function gradientCss(
  grad: BackgroundGradient | BackgroundGradientId,
): string {
  const g = typeof grad === "string" ? { id: grad } : grad;
  if (g.id === "custom" && g.colors && g.colors.length > 0) {
    const angle = g.angle ?? 135;
    return `linear-gradient(${angle}deg, ${g.colors.join(", ")})`;
  }
  return `var(--background-gradient, var(--background))`;
}

export function readSavedGradient(): BackgroundGradient | null {
  if (typeof window === "undefined") return null;
  try {
    return parseGradient(window.localStorage.getItem(GRADIENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveGradient(grad: BackgroundGradient): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GRADIENT_STORAGE_KEY, JSON.stringify(grad));
  } catch {
    // Storage blocked: the gradient lives for this visit only.
  }
}

export function applyGradient(
  grad: BackgroundGradient | BackgroundGradientId,
): void {
  if (typeof document === "undefined") return;
  const g = typeof grad === "string" ? { id: grad } : grad;
  const root = document.documentElement;
  if (g.id === "custom" && g.colors && g.colors.length > 0) {
    const angle = g.angle ?? 135;
    root.style.setProperty(
      "--background-gradient",
      `linear-gradient(${angle}deg, ${g.colors.join(", ")})`,
    );
  } else {
    root.style.removeProperty("--background-gradient");
  }
  root.dataset.gradient = g.id;
}

export function applyBackgroundGradient(
  grad: BackgroundGradient | BackgroundGradientId,
): void {
  applyGradient(grad);
}

export function readBackgroundGradient(): BackgroundGradient | null {
  return readSavedGradient();
}

export function saveBackgroundGradient(grad: BackgroundGradient): void {
  saveGradient(grad);
}
