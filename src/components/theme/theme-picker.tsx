"use client";

import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { useGuestOptional } from "@/components/guest/guest-provider";
import { updateGuestProfile } from "@/lib/guest/store";
import { THEME_PRESETS, type ThemePreset } from "@/lib/theme/presets";
import { cn } from "@/lib/utils";

/**
 * Live swatch for one preset: a small card painted with the preset's own
 * background, surface, border, text and accent. It does not follow the
 * active theme, so each card previews its own colours.
 */
function Swatch({ preset }: { preset: ThemePreset }) {
  const t = preset.tokens;
  const style: CSSProperties = {
    backgroundColor: t.background,
    borderColor: t.borderStrong,
    color: t.text,
  };
  return (
    <span
      aria-hidden="true"
      className="relative block h-14 w-full overflow-hidden rounded-xl border"
      style={style}
    >
      <span
        className="absolute inset-x-2 top-2 h-6 rounded-lg border"
        style={{
          backgroundColor: t.surface,
          borderColor: t.border,
          boxShadow: `0 6px 14px -8px ${t.shadow}`,
        }}
      />
      <span
        className="absolute top-3.5 left-3.5 size-1.5 rounded-full"
        style={{ backgroundColor: t.text }}
      />
      <span
        className="absolute top-3.5 left-6 h-1.5 w-8 rounded-full"
        style={{ backgroundColor: t.mutedText }}
      />
      <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1">
        <span
          className="size-2 rounded-full"
          style={{ backgroundColor: t.accent }}
        />
        <span
          className="h-1.5 w-10 rounded-full"
          style={{ backgroundColor: t.borderStrong }}
        />
      </span>
      <span
        className="absolute right-2.5 bottom-2.5 size-2.5 rounded-full border"
        style={{
          backgroundColor: t.accentSoft,
          borderColor: t.accent,
        }}
      />
    </span>
  );
}

/** Full preset grid for the profile menu. */
export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const guest = useGuestOptional();

  function pick(id: ThemePreset["id"]) {
    setTheme(id);
    if (guest?.ready) {
      guest.apply((state) => updateGuestProfile(state, { themeId: id }));
    }
  }
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
    >
      {THEME_PRESETS.map((preset) => {
        const active = preset.id === theme;
        return (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => pick(preset.id)}
            title={preset.description}
            className={cn(
              "group relative flex min-h-11 flex-col gap-1.5 rounded-2xl border p-2 text-left transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none",
              active
                ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)]"
                : "border-[var(--border)] bg-transparent hover:border-[var(--border-strong)]",
            )}
          >
            <Swatch preset={preset} />
            <span className="flex w-full items-center justify-between gap-1 px-0.5">
              <span className="text-xs font-medium text-foreground">
                {preset.name}
              </span>
              {active ? (
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-[var(--accent-signal)] text-[var(--background)]">
                  <Check className="size-3" aria-hidden="true" />
                </span>
              ) : null}
            </span>
            <span className="px-0.5 text-[0.65rem] leading-snug text-muted-foreground">
              {preset.description}
            </span>
          </button>
        );
      })}
    </div>
  );
}
