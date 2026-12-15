"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import {
  BACKGROUND_GRADIENTS,
  type BackgroundGradient,
  type BackgroundGradientId,
} from "@/lib/theme/gradient";
import { cn } from "@/lib/utils";

const LABELS: Record<BackgroundGradientId, string> = {
  none: "Flat",
  "soft-mesh": "Soft mesh",
  diagonal: "Diagonal",
  "radial-glow": "Radial glow",
  custom: "Custom",
};

export function GradientPicker() {
  const { gradient, setGradient } = useTheme();
  const [colors, setColors] = useState<string[]>(
    gradient.colors ?? ["#808080", "#202020"],
  );
  const [angle, setAngle] = useState<number>(gradient.angle ?? 135);

  function pickBuiltIn(id: Exclude<BackgroundGradientId, "custom">) {
    setGradient({ id });
  }

  function commitCustom(nextColors: string[], nextAngle: number) {
    setColors(nextColors);
    setAngle(nextAngle);
    const cleaned = nextColors.filter(Boolean);
    if (cleaned.length === 0) return;
    const g: BackgroundGradient = {
      id: "custom",
      colors: cleaned,
      angle: nextAngle,
    };
    setGradient(g);
  }

  const isCustom = gradient.id === "custom";

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Background gradient"
        className="flex flex-wrap gap-1.5"
      >
        {BACKGROUND_GRADIENTS.map((option) => {
          const active = option.id === gradient.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() =>
                pickBuiltIn(
                  option.id as Exclude<BackgroundGradientId, "custom">,
                )
              }
              title={option.description}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none sm:min-h-0",
                active
                  ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] text-foreground"
                  : "border-[var(--border)] text-muted-foreground hover:border-[var(--border-strong)] hover:text-foreground",
              )}
            >
              {LABELS[option.id]}
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={isCustom}
          onClick={() => commitCustom(colors, angle)}
          className={cn(
            "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none sm:min-h-0",
            isCustom
              ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] text-foreground"
              : "border-[var(--border)] text-muted-foreground hover:border-[var(--border-strong)] hover:text-foreground",
          )}
        >
          {LABELS.custom}
        </button>
      </div>

      {isCustom ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-foreground/3 p-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">Angle</label>
            <input
              type="number"
              min={0}
              max={360}
              value={angle}
              onChange={(e) => commitCustom(colors, Number(e.target.value))}
              className="h-9 w-20 rounded-lg border border-[var(--border)] bg-foreground/4 px-2 text-xs text-foreground focus:outline-none"
            />
            <span className="text-xs text-muted-foreground">deg</span>
          </div>
          <ul className="flex flex-col gap-2">
            {colors.map((color, index) => (
              <li key={index} className="flex items-center gap-2">
                <input
                  type="color"
                  value={color.startsWith("#") ? color : "#808080"}
                  onChange={(e) => {
                    const next = colors.map((c, i) =>
                      i === index ? e.target.value : c,
                    );
                    commitCustom(next, angle);
                  }}
                  aria-label={`Gradient colour ${index + 1}`}
                  className="size-9 shrink-0 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent"
                />
                <input
                  type="text"
                  value={color}
                  onChange={(e) => {
                    const next = colors.map((c, i) =>
                      i === index ? e.target.value : c,
                    );
                    setColors(next);
                  }}
                  onBlur={() => commitCustom(colors, angle)}
                  placeholder="#00bfff"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-foreground/4 px-3 text-xs text-foreground focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = colors.filter((_, i) => i !== index);
                    commitCustom(next.length ? next : colors, angle);
                  }}
                  aria-label={`Remove gradient colour ${index + 1}`}
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--border)] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => commitCustom([...colors, "#808080"], angle)}
            className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <Plus className="size-3.5" /> Add colour
          </button>
          <p className="text-[0.65rem] leading-relaxed text-muted-foreground">
            Colours mix into a linear gradient. Hex values are supported.
          </p>
        </div>
      ) : null}
    </div>
  );
}
