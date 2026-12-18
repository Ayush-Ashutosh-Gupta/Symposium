"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import type { GuestApi } from "@/lib/guest/api";
import { cn } from "@/lib/utils";

export const RESEARCH_NOTES_MAX = 20000;

type Props = {
  entityId: string;
  initialText: string;
  onError: (message: string) => void;
  onDone: (message: string) => void;
  /** Called after a successful save with the latest saved text. */
  onSaved?: (text: string) => void;
  guest?: GuestApi;
  /** Account path save. Guest path saves through guest.saveResearchNotes. */
  onSaveAccount?: (text: string) => Promise<{ ok: boolean; message?: string }>;
};

// Same glass field look as the entry editor.
const fieldClass =
  "w-full min-w-0 resize-none rounded-xl border border-border/10 bg-foreground/4 px-3.5 py-3 text-sm leading-relaxed text-foreground wrap-break-word transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";

/**
 * The user's own research or notes, sitting between Stage 1 and Stage 2.
 * Comfortable minimum height, grows as the user types, readable line
 * length, scrolls only after a stated maximum. Saves when the user leaves
 * the box, and says so.
 */
export function ResearchNotesPanel({
  entityId,
  initialText,
  onError,
  onDone,
  onSaved,
  guest,
  onSaveAccount,
}: Props) {
  const [text, setText] = useState(initialText);
  const [savedText, setSavedText] = useState(initialText);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | null>(null);

  // Grow with the text. Minimum 6 lines. Scroll only past the cap.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 24;
    const minH = lineHeight * 6 + 24;
    const next = Math.max(minH, el.scrollHeight);
    el.style.height = `${next}px`;
    el.style.overflowY = next >= 320 ? "auto" : "hidden";
  }, [text]);

  async function save() {
    if (saving || text === savedText) return;
    setSaving(true);
    setJustSaved(false);
    try {
      const result = guest
        ? await guest.saveResearchNotes({ id: entityId, text })
        : onSaveAccount
          ? await onSaveAccount(text)
          : { ok: false, message: "Saving is not available here." };
      if (result.ok) {
        setSavedText(text);
        setJustSaved(true);
        onDone("Research notes saved.");
        onSaved?.(text);
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setJustSaved(false), 2400);
      } else {
        onError(result.message ?? "Research notes were not saved.");
      }
    } catch {
      onError("Research notes were not saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="glass glass-edge-line flex flex-col gap-3 rounded-3xl p-5 sm:p-6"
      aria-label="Your research and notes"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium tracking-tight">
          Your research and notes
        </h3>
        <span className="font-mono text-[0.55rem] tracking-[0.2em] whitespace-nowrap text-muted-foreground uppercase">
          Between Stage 1 and 2
        </span>
      </div>
      <p className="max-w-prose text-xs leading-relaxed text-muted-foreground">
        Write what you found, in your own words. This stays private to you.
        Stage 2 is hidden until you reveal it.
      </p>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="research-notes"
          className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase"
        >
          Research notes
        </label>
        <textarea
          id="research-notes"
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => void save()}
          maxLength={RESEARCH_NOTES_MAX}
          rows={6}
          placeholder="Paste links, quotes and findings here. One idea per line reads best."
          className={cn(fieldClass, "max-h-80")}
          aria-describedby="research-notes-meta"
        />
      </div>
      <div
        id="research-notes-meta"
        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
      >
        <span className="text-[0.65rem] text-muted-foreground">
          Grows as you type. Scrolls after the box is full. Saves when you leave
          the box.
        </span>
        <span className="inline-flex items-center gap-2">
          {saving ? (
            <span className="inline-flex items-center gap-1 text-[0.65rem] text-muted-foreground">
              <Loader2 className="size-3 animate-spin" /> Saving…
            </span>
          ) : justSaved ? (
            <span className="inline-flex items-center gap-1 text-[0.65rem] text-muted-foreground">
              <Check className="size-3" /> Saved
            </span>
          ) : text !== savedText ? (
            <span className="text-[0.65rem] text-muted-foreground">
              Not saved yet
            </span>
          ) : null}
          <span
            className={cn(
              "font-mono text-[0.65rem]",
              text.length >= RESEARCH_NOTES_MAX
                ? "text-foreground"
                : "text-muted-foreground",
            )}
          >
            {text.length}/{RESEARCH_NOTES_MAX}
          </span>
        </span>
      </div>
    </section>
  );
}
