"use client";

import { useEffect, useState } from "react";
import type { ModelChoice } from "@/lib/ai/catalog-pure";
import {
  fetchModelChoices,
  getSelectedModelId,
  setSelectedModelId,
} from "@/lib/ai/model-store";

export function ModelPicker() {
  const [models, setModels] = useState<ModelChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string>("");

  useEffect(() => {
    let off = false;
    (async () => {
      const choices = await fetchModelChoices();
      if (off) return;
      setModels(choices);
      setSelected(getSelectedModelId());
      setLoading(false);
    })();
    return () => {
      off = true;
    };
  }, []);

  function choose(next: string) {
    const key = models.some((entry) => entry.key === next) ? next : "";
    setSelectedModelId(key);
    setSelected(key);
  }

  if (loading) {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        Loading Symposium-AI options…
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
          value={selected}
          onChange={(event) => choose(event.target.value)}
          className="h-11 w-full appearance-none rounded-xl border border-border/10 bg-foreground/4 px-3.5 pr-9 text-sm text-foreground transition-colors duration-300 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
        >
          <option value="">Automatic (default)</option>
          {models.map((entry) => (
            <option key={entry.key} value={entry.key}>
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
        Symposium-AI uses free options only. Your choice is saved in this
        browser and used for your next draft. Free options may log prompts — do
        not put private personal data in them. Automatic is the default.
      </p>
    </div>
  );
}
