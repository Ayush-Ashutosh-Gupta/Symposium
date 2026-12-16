"use client";

import { Settings } from "lucide-react";
import { ThemePicker } from "@/components/theme/theme-picker";
import { PatternPicker } from "@/components/theme/pattern-picker";
import { BackgroundMixPicker } from "@/components/theme/background-mix-picker";
import { GradientPicker } from "@/components/theme/gradient-picker";
import { ModelPicker } from "@/components/profile/model-picker";

export function SettingsScreen() {
  return (
    <div className="flex flex-col gap-6">
      <header className="glass glass-edge-line flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] font-mono text-sm tracking-widest text-[var(--accent-signal)] uppercase"
          >
            <Settings className="size-5" />
          </span>
          <div className="flex flex-col gap-1.5">
            <span className="inline-flex items-center gap-2 font-mono text-[0.55rem] tracking-[0.28em] text-muted-foreground uppercase">
              Settings
            </span>
            <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
            <p className="text-xs text-muted-foreground">
              Theme, background and AI model. Saved in this browser.
            </p>
          </div>
        </div>
      </header>

      <section className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
        <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Theme
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Pick a look. It applies at once and stays saved in this browser. The
          sun and moon button in the top bar switches between light and dark
          quickly.
        </p>
        <ThemePicker />
        <div className="mt-1 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
          <h4 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
            Background
          </h4>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Grid draws fine lines. Dotted draws small even dots. Both use the
            colours of the theme you picked.
          </p>
          <PatternPicker />
          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
            <h4 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Background colours
            </h4>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Choose the colours of the dotted and grid backgrounds, and how
              much of each. The mix updates live.
            </p>
            <BackgroundMixPicker />
          </div>
          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
            <h4 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Background gradient
            </h4>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Replace the flat background with a subtle gradient. It stays
              behind the glass.
            </p>
            <GradientPicker />
          </div>
        </div>
      </section>

      <section className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
        <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Symposium-AI
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          AI drafts use a free model. Pick which one below. The list comes from
          the server, so the picker adds nothing to a page load.
        </p>
        <ModelPicker />
      </section>
    </div>
  );
}
