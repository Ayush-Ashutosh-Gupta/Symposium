"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type SplitConfirmProps = {
  prompt?: string;
  idleLabel?: string;
  cancelLabel?: string;
  confirmLabel?: string;
  resultLabel?: string;
  /** Start with the two halves already apart. */
  startAt?: "idle" | "split";
  hint?: string;
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
};

type Phase = "idle" | "split" | "done";

/**
 * Split confirm: one glass capsule that breaks into two halves. Cancel fuses it
 * back together; Confirm seals the action with a lit result pill.
 *
 * Without a `startAt` of "split" it opens as a single capsule, which is useful
 * as a demo. Real screens open it already split, next to the item at risk.
 * The idle capsule is hidden from assistive tech in the split phase, and its
 * button is disabled, so keyboard and screen-reader users cannot reach it.
 */
export function SplitConfirm({
  prompt = "Confirm?",
  idleLabel = "Review",
  cancelLabel = "Cancel",
  confirmLabel = "Confirm",
  resultLabel = "Done",
  startAt = "idle",
  hint,
  onConfirm,
  onCancel,
}: SplitConfirmProps) {
  const [phase, setPhase] = useState<Phase>(startAt);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<Element | null>(null);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  // Keep focus inside the confirm panel while it is open, and restore focus
  // on close. This matches role="dialog" expectations and keeps Tab from
  // wandering behind the modal.
  useEffect(() => {
    if (startAt !== "split") return;
    lastFocusRef.current = document.activeElement;
    const root = rootRef.current;
    const panel = root?.closest(
      '[role="dialog"], [role="alertdialog"]',
    ) as HTMLElement | null;
    const scope: HTMLElement = panel ?? root ?? document.body;
    const isDialog = panel !== null;
    const focusables = () =>
      Array.from(
        scope.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (el) => el.offsetParent !== null || el.getClientRects().length > 0,
      );
    if (isDialog) {
      const first = focusables()[0];
      first?.focus();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCancelRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      if (!isDialog) return;
      const list = focusables();
      if (!list.length) return;
      const active = document.activeElement as HTMLElement | null;
      const idx = active ? list.indexOf(active) : -1;
      if (event.shiftKey) {
        if (idx <= 0) {
          event.preventDefault();
          list[list.length - 1].focus();
        }
      } else if (idx === list.length - 1 || idx === -1) {
        event.preventDefault();
        list[0].focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      const prev = lastFocusRef.current as HTMLElement | null;
      if (prev && typeof prev.focus === "function") prev.focus();
    };
  }, [startAt]);

  useEffect(() => {
    if (phase !== "done") return;
    const id = window.setTimeout(() => setPhase(startAt), 2400);
    return () => window.clearTimeout(id);
  }, [phase, startAt]);

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm?.();
      setPhase("done");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={rootRef} className="flex flex-col items-center gap-5">
      <p
        className={cn(
          "text-center text-[0.65rem] tracking-[0.3em] uppercase transition-colors duration-500",
          phase === "done" ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {phase === "done" ? resultLabel : prompt}
      </p>

      <div className="relative h-16 w-full max-w-[340px]">
        <button
          type="button"
          aria-hidden={phase !== "idle"}
          tabIndex={phase === "idle" ? 0 : -1}
          onClick={() => setPhase("split")}
          disabled={phase !== "idle"}
          className={cn(
            "glass-raised glass-spec glass-edge-line sheen absolute inset-0 grid place-items-center rounded-full px-4 text-sm text-foreground",
            "transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-border-strong/20",
            phase === "idle"
              ? "opacity-100"
              : "pointer-events-none scale-[0.94] opacity-0",
          )}
        >
          {idleLabel}
        </button>

        <div
          className={cn(
            "absolute inset-0 flex items-stretch justify-center transition-[gap,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            phase === "split" || busy
              ? "gap-3 opacity-100"
              : "pointer-events-none gap-0 opacity-0",
          )}
        >
          <button
            type="button"
            onClick={() => {
              onCancel?.();
              setPhase("idle");
            }}
            disabled={busy}
            className={cn(
              "glass flex-1 rounded-full text-sm text-foreground/85",
              "transition-[transform,background-color,border-color] duration-300 hover:-translate-y-0.5 hover:border-border-strong/16 hover:bg-foreground/8 disabled:opacity-50",
              phase === "split" ? "translate-x-0" : "-translate-x-3",
            )}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className={cn(
              "sheen flex-1 rounded-full border border-border/22 bg-foreground text-sm font-medium text-background",
              "shadow-[inset_0_1px_0_var(--glass-highlight),0_18px_40px_-16px_var(--glass-highlight)]",
              "transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-foreground/90 disabled:opacity-70",
              phase === "split" ? "translate-x-0" : "translate-x-3",
            )}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>

        <div
          className={cn(
            "glass-raised absolute inset-0 flex items-center justify-center gap-2 rounded-full px-4 text-sm text-foreground",
            "transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            phase === "done"
              ? "opacity-100"
              : "pointer-events-none scale-95 opacity-0",
          )}
        >
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-background">
            <Check className="size-3" strokeWidth={3} />
          </span>
          <span className="truncate">{resultLabel}</span>
        </div>
      </div>

      {hint ? (
        <p className="max-w-xs text-center text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
