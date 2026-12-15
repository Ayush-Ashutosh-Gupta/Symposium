"use client";

import { useTheme } from "@/components/theme/theme-provider";
import { getPreset } from "@/lib/theme/presets";

const FOCUS_KEY = "symposium:focus-duration:v1";

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function HomeStatus() {
  const { theme } = useTheme();
  const preset = getPreset(theme);
  let duration = 25 * 60;
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(FOCUS_KEY);
      if (saved !== null) {
        const n = Number(saved);
        if (Number.isFinite(n))
          duration = Math.max(60, Math.min(24 * 3600, Math.round(n)));
      }
    } catch {
      // ignore
    }
  }
  return (
    <div className="glass-quiet rounded-2xl p-4">
      <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
        Timer and theme
      </p>
      <p className="mt-2 text-sm text-foreground">Theme: {preset.name}</p>
      <p className="text-sm text-muted-foreground">
        Focus duration: {formatDuration(duration)}
      </p>
    </div>
  );
}
