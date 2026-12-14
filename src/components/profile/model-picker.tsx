"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ModelChoice } from "@/lib/ai/catalog-pure";
import {
  browserModelChoice,
  parseModelKey,
  saveModelChoice,
} from "@/lib/ai/model-choice";

// The cookie is outside React. subscribe does nothing because nothing in
// the app notifies it; the value is read again on each render, and the
// picker's own write gives the new value with a re-render.
function subscribe(): () => void {
  return () => undefined;
}

function serverSnapshot(): string {
  return "";
}

/**
 * Free-model picker (Symposium-AI).
 *
 * The list is fetched in this browser from a server route (see
 * `/api/ai-models`, cached an hour on the server), so the picker works
 * no matter how the page was built. Each choice carries a short key,
 * never a model id, so no provider name and no endpoint can appear on
 * screen. The choice is saved in this browser and used for the next
 * draft. No choice means the server default.
 */
export function ModelPicker({ choices: initial }: { choices?: ModelChoice[] }) {
  const [fetched, setFetched] = useState<ModelChoice[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (initial && initial.length > 0) return;
    let off = false;
    fetch("/api/ai-models", { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (off || !data || !Array.isArray(data.choices)) return;
        setFetched(data.choices as ModelChoice[]);
      })
      .catch(() => undefined);
    return () => {
      off = true;
    };
  }, [initial]);

  const choices = initial && initial.length > 0 ? initial : (fetched ?? []);

  // The saved choice is in a cookie, so it is read outside React. The
  // server sees the same cookie and uses it for the next draft.
  const savedKey = useSyncExternalStore(
    subscribe,
    browserModelChoice,
    serverSnapshot,
  );
  const key = picked ?? savedKey;

  function choose(next: string) {
    saveModelChoice(next);
    setPicked(parseModelKey(next));
  }

  if (choices.length === 0) {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        The free model list is loading. Drafts still work on the standard model.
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
          value={key}
          onChange={(event) => choose(event.target.value)}
          className="h-11 w-full appearance-none rounded-xl border border-border/10 bg-foreground/4 px-3.5 pr-9 text-sm text-foreground transition-colors duration-300 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
        >
          <option value="">Automatic</option>
          {choices.map((choice) => (
            <option key={choice.key} value={choice.key}>
              {choice.label}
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
        next draft. Automatic uses the standard model.
      </p>
    </div>
  );
}
