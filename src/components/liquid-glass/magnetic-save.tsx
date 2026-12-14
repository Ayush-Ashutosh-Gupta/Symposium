"use client";

import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Bookmark } from "lucide-react";
import { cn } from "@/lib/utils";

const PULL = 7;

type Props = {
  /** Controlled state. Omit both props for the demo button. */
  saved?: boolean;
  onToggle?: () => void;
  idleLabel?: string;
  savedLabel?: string;
  detailIdle?: string;
  detailSaved?: string;
  busy?: boolean;
  disabled?: boolean;
  className?: string;
  hint?: string;
};

/**
 * Magnetic save: the capsule leans toward the pointer while it is near, then
 * locks into the saved state with a light pulse. Used on real screens as the
 * save control of a draft.
 */
export function MagneticSave({
  saved,
  onToggle,
  idleLabel = "Save",
  savedLabel = "Saved",
  detailIdle = "Tap to save",
  detailSaved = "In library",
  busy = false,
  disabled = false,
  className,
  hint,
}: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const frameRef = useRef(0);
  const [demoSaved, setDemoSaved] = useState(true);
  const [pulse, setPulse] = useState(0);

  const isSaved = saved ?? demoSaved;
  const isDisabled = disabled || busy;

  function handleMove(event: PointerEvent<HTMLButtonElement>) {
    const node = ref.current;
    if (!node || isDisabled) return;
    const rect = node.getBoundingClientRect();
    const dx =
      (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy =
      (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const x = Math.max(-1, Math.min(1, dx)) * PULL;
    const y = Math.max(-1, Math.min(1, dy)) * PULL * 0.6;
    if (!frameRef.current) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        const current = ref.current;
        if (current) {
          current.style.transform = `translate(${x}px, ${y}px) scale(1.02)`;
        }
      });
    }
  }

  function handleLeave() {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    const node = ref.current;
    if (node) node.style.transform = "";
  }

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      <button
        ref={ref}
        type="button"
        aria-pressed={isSaved}
        aria-busy={busy}
        disabled={isDisabled}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        onBlur={handleLeave}
        onClick={() => {
          if (onToggle) onToggle();
          else setDemoSaved((value) => !value);
          setPulse((value) => value + 1);
        }}
        style={undefined}
        className={cn(
          "glass-raised glass-spec group relative flex h-14 w-full items-center gap-3 overflow-hidden rounded-full px-5",
          "transition-[transform,background-color,border-color,box-shadow,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          "hover:border-border-strong/22 hover:shadow-[inset_0_1px_0_var(--glass-highlight),0_30px_60px_-30px_var(--glass-highlight)]",
          "focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
          "disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        <span
          key={pulse}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_50%,var(--glass-highlight),transparent_60%)] opacity-0"
          style={{ animation: "fade-in 520ms ease-out reverse" }}
        />
        <span
          className={cn(
            "relative grid size-8 shrink-0 place-items-center rounded-full transition-all duration-500",
            isSaved
              ? "bg-foreground text-background shadow-[0_0_24px_-4px_var(--glass-highlight)]"
              : "bg-foreground/8 text-foreground/80",
          )}
        >
          <Bookmark
            className={cn(
              "size-4 transition-transform duration-500 group-hover:-translate-y-0.5",
              isSaved && "fill-background",
            )}
          />
        </span>
        <span className="relative text-sm whitespace-nowrap text-foreground">
          {busy ? "Saving…" : isSaved ? savedLabel : idleLabel}
        </span>
        <span className="relative ml-auto hidden font-mono text-[0.6rem] tracking-[0.2em] text-muted-foreground uppercase sm:inline">
          {isSaved ? detailSaved : detailIdle}
        </span>
      </button>

      {hint ? (
        <p className="max-w-xs text-center text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
