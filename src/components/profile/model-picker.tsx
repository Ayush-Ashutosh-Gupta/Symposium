"use client";

import { useEffect, useState } from "react";
import { buildCatalog, type ModelEntry } from "@/lib/ai/catalog-pure";
import {
  ensureKiloModels,
  getSelectedModelId,
  setSelectedModelId,
} from "@/lib/ai/model-store";

const AUTOMATIC_ID = "kilo-auto/free";

export function ModelPicker() {
  const [models, setModels] = useState<ModelEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string>("");

  useEffect(() => {
    let off = false;
    (async () => {
      const raw = await ensureKiloModels();
      if (off) return;
      const payload =
        raw && typeof raw === "object" && "data" in (raw as object)
          ? (raw as { data: unknown }).data
          : raw;
      const entries = buildCatalog(
        Array.isArray(payload) ? payload : payload,
      ).filter((e) => e.id !== AUTOMATIC_ID);
      setModels(entries);
      setSelected(getSelectedModelId());
      setLoading(false);
    })();
    return () => {
      off = true;
    };
  }, []);

  function choose(next: string) {
    if (next === AUTOMATIC_ID || next === "") {
      setSelectedModelId("");
      setSelected("");
    } else {
      setSelectedModelId(next);
      setSelected(next);
    }
  }

  const value = selected || AUTOMATIC_ID;

  if (loading) {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        Loading the free model list…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor="ai-model"
        className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase"
      >
        Model
      </label>
      <div className="relative">
        <select
          id="ai-model"
          value={value}
          onChange={(event) => choose(event.target.value)}
          className="h-11 w-full appearance-none rounded-xl border border-border/10 bg-foreground/4 px-3.5 pr-9 text-sm text-foreground transition-colors duration-300 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
        >
          <option value={AUTOMATIC_ID}>Automatic (default)</option>
          {models.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label} — Free
            </option>
          ))}
        </select>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
        >
          ▾
        </span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Free models only. Your choice is saved in this browser and used for your
        next draft. Free models may log prompts — do not put private personal
        data in them. Automatic is the default.
      </p>
    </div>
  );
}
