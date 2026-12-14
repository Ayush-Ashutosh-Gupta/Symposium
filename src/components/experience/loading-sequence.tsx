"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";

const BOOT_KEY = "symposium:booted";
const WORD = "SYMPOSIUM";

type Phase = "loading" | "leaving" | "done";

/**
 * First-load sequence. It plays once per browser session, is silent for
 * reduced-motion users and never blocks the page for more than a moment.
 * An inline script in the root layout hides the overlay before paint when the
 * session already saw it, so repeat loads never flash.
 */
export function LoadingSequence() {
  const [phase, setPhase] = useState<Phase>("loading");

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem(BOOT_KEY) === "1";
    } catch {
      seen = false;
    }

    if (seen || reduced) {
      const frame = window.requestAnimationFrame(() => setPhase("done"));
      return () => window.cancelAnimationFrame(frame);
    }

    // Small screens get a shorter hold: the intro must never feel like the
    // app is frozen, least of all on the phones that need it most.
    const small = window.matchMedia("(max-width: 640px)").matches;
    const leaveMs = small ? 320 : 650;
    const finishMs = small ? 560 : 1100;

    const leave = window.setTimeout(() => setPhase("leaving"), leaveMs);
    const finish = window.setTimeout(() => {
      setPhase("done");
      try {
        sessionStorage.setItem(BOOT_KEY, "1");
      } catch {
        // Storage can be blocked. The intro simply plays again next load.
      }
    }, finishMs);

    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(finish);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      className="boot-overlay"
      data-phase={phase}
      role="status"
      aria-live="polite"
    >
      <div className="relative flex w-full max-w-xs flex-col items-center gap-7 px-6">
        <div className="relative grid size-16 place-items-center">
          <span className="absolute inset-0 rounded-full border border-white/10" />
          <span className="boot-ring absolute inset-0 rounded-full border border-transparent border-t-white/50 border-r-white/20" />
          <span className="glass-raised size-8 rounded-full shadow-[0_0_40px_-4px_oklch(1_0_0_/_45%)]" />
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="flex text-[0.82rem] font-medium tracking-[0.55em] text-foreground">
            {WORD.split("").map((letter, index) => (
              <span
                key={`${letter}-${index}`}
                className="boot-letter"
                style={{ animationDelay: `${120 + index * 55}ms` }}
              >
                {letter}
              </span>
            ))}
          </p>
          <p
            className="boot-letter text-[0.65rem] tracking-[0.32em] text-muted-foreground uppercase"
            style={{ animationDelay: "700ms" }}
          >
            {siteConfig.tagline}
          </p>
        </div>

        <div className="w-full">
          <div className="boot-bar">
            <div className="boot-bar-fill" />
          </div>
          <div className="mt-3 flex items-center justify-between font-mono text-[0.6rem] tracking-[0.22em] text-muted-foreground uppercase">
            <span>Preparing workspace</span>
            <span>M00</span>
          </div>
        </div>
      </div>
    </div>
  );
}
