"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { useGuestOptional } from "@/components/guest/guest-provider";
import { presetForMode } from "@/lib/theme/presets";
import { updateGuestProfile } from "@/lib/guest/store";
import { cn } from "@/lib/utils";

/** Quick light/dark switch for the top bar. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, mode, setTheme } = useTheme();
  const guest = useGuestOptional();

  function toggle() {
    const next = presetForMode(mode === "light" ? "dark" : "light", theme);
    setTheme(next);
    if (guest?.ready) {
      guest.apply((state) => updateGuestProfile(state, { themeId: next }));
    }
  }
  const isLight = mode === "light";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isLight}
      aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
      title={isLight ? "Dark theme" : "Light theme"}
      className={cn(
        "glass-quiet grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none sm:size-9",
        className,
      )}
    >
      {isLight ? <Moon className="size-4" /> : <Sun className="size-4" />}
    </button>
  );
}
