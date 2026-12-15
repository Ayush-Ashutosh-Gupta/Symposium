"use client";

import { useState } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import {
  defaultBackgroundMix,
  entryWeights,
  mixTotal,
  readSavedBackgroundMix,
  saveBackgroundMix,
  type BackgroundColourEntry,
  type BackgroundMix,
} from "@/lib/theme/background-mix";

function MixEditor({
  title,
  entries,
  onChange,
}: {
  title: string;
  entries: BackgroundColourEntry[];
  onChange: (next: BackgroundColourEntry[]) => void;
}) {
  const total = mixTotal(entries);
  const weights = entryWeights(entries);

  function updatePercent(index: number, value: string) {
    const next = entries.map((entry, i) =>
      i === index ? { ...entry, percent: Number(value) } : entry,
    );
    onChange(next);
  }

  function updateColor(index: number, value: string) {
    const next = entries.map((entry, i) =>
      i === index ? { ...entry, color: value } : entry,
    );
    onChange(next);
  }

  function remove(index: number) {
    onChange(entries.filter((_, i) => i !== index));
  }

  function add() {
    onChange([...entries, { color: "#a0a0a0", percent: 0 }]);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          {title}
        </h4>
        <span className="font-mono text-[0.6rem] text-muted-foreground">
          Total {Math.round(total)}%
        </span>
      </div>

      <div className="flex h-2 overflow-hidden rounded-full border border-[var(--border)] bg-foreground/5">
        {entries.map((entry, index) => (
          <span
            key={`${entry.color}-${index}`}
            style={{
              width: `${(weights[index] ?? 0) * 100}%`,
              backgroundColor: entry.color,
            }}
          />
        ))}
      </div>

      <ul className="flex flex-col gap-2">
        {entries.map((entry, index) => (
          <li
            key={`${entry.color}-${index}`}
            className="flex items-center gap-2"
          >
            <input
              type="color"
              value={entry.color.startsWith("#") ? entry.color : "#808080"}
              onChange={(event) => updateColor(index, event.target.value)}
              aria-label={`${title} colour ${index + 1}`}
              className="size-9 shrink-0 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent"
            />
            <input
              type="number"
              min={0}
              max={100}
              value={Number.isFinite(entry.percent) ? entry.percent : 0}
              onChange={(event) => updatePercent(index, event.target.value)}
              aria-label={`${title} percentage ${index + 1}`}
              className="h-9 w-20 rounded-lg border border-[var(--border)] bg-foreground/4 px-2 text-xs text-foreground focus:outline-none"
            />
            <span className="text-xs text-muted-foreground">%</span>
            <button
              type="button"
              onClick={() => remove(index)}
              aria-label={`Remove ${title} colour ${index + 1}`}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--border)] text-muted-foreground transition-colors hover:text-foreground"
            >
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={add}
        className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <Plus className="size-3.5" /> Add colour
      </button>
    </div>
  );
}

export function BackgroundMixPicker() {
  const { theme } = useTheme();
  const [savedMix, setSavedMix] = useState<BackgroundMix | null>(() =>
    readSavedBackgroundMix(),
  );
  const mix = savedMix ?? defaultBackgroundMix(theme);

  function commit(next: BackgroundMix) {
    setSavedMix(next);
    saveBackgroundMix(next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("symposium:background-mix"));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <MixEditor
        title="Dotted colours"
        entries={mix.dots}
        onChange={(dots) => commit({ ...mix, dots })}
      />
      <MixEditor
        title="Grid colours"
        entries={mix.grid}
        onChange={(grid) => commit({ ...mix, grid })}
      />
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
        <button
          type="button"
          onClick={() => commit(defaultBackgroundMix(theme))}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <RotateCcw className="size-3.5" /> Reset to default
        </button>
        <p className="text-[0.65rem] leading-relaxed text-muted-foreground">
          Percentages are normalised to a full mix. Live preview updates at the
          top of each list.
        </p>
      </div>
    </div>
  );
}
