"use client";

import { Grid3x3, Grip, Share2 } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import {
  BACKGROUND_PATTERNS,
  type BackgroundPattern,
} from "@/lib/theme/pattern";
import { cn } from "@/lib/utils";

const LABELS: Record<BackgroundPattern, string> = {
  grid: "Grid",
  dots: "Dotted",
  strings: "Strings",
};

function Icon({ pattern }: { pattern: BackgroundPattern }) {
  if (pattern === "dots") {
    return <Grip className="size-3.5" aria-hidden="true" />;
  }
  if (pattern === "strings") {
    return <Share2 className="size-3.5" aria-hidden="true" />;
  }
  return <Grid3x3 className="size-3.5" aria-hidden="true" />;
}

/**
 * Background pattern switch. It sits with the appearance controls, right
 * beside the theme picker. A chosen pattern is saved in this browser and
 * applied before first paint by the script in the root layout, so the
 * page never flashes the other one.
 */
export function PatternPicker({ className }: { className?: string }) {
  const { pattern, setPattern } = useTheme();

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        role="radiogroup"
        aria-label="Background pattern"
        className="flex w-fit gap-1.5"
      >
        {BACKGROUND_PATTERNS.map((option) => {
          const active = option === pattern;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPattern(option)}
              title={`${LABELS[option]} background`}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none sm:min-h-0",
                active
                  ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] text-foreground"
                  : "border-[var(--border)] text-muted-foreground hover:border-[var(--border-strong)] hover:text-foreground",
              )}
            >
              <Icon pattern={option} />
              {LABELS[option]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
