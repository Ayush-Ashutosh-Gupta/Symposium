"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";

/** Replays the first-load sequence by clearing the session flag. */
export function IntroReplay() {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        setPending(true);
        try {
          sessionStorage.removeItem("symposium:booted");
        } catch {
          // Storage blocked: reload still replays the sequence.
        }
        window.location.reload();
      }}
      className="glass group inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground"
    >
      <RotateCcw
        className={`size-3.5 transition-transform duration-500 group-hover:-rotate-180 ${pending ? "animate-spin" : ""}`}
      />
      Replay the intro
    </button>
  );
}
