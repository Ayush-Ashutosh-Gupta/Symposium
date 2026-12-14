"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, Square, Trash2 } from "lucide-react";
import { notebookAction } from "@/app/(app)/workspace/actions";
import type { GuestApi } from "@/lib/guest/api";
import type { Notebook } from "@/lib/entities/content";
import { ChecklistRing } from "@/components/workspace/checklist-ring";
import { cn } from "@/lib/utils";

const inputClass =
  "h-10 w-full rounded-xl border border-border/10 bg-foreground/4 px-3 text-sm transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";

const iconBtn =
  "grid size-11 sm:size-7 shrink-0 place-items-center rounded-full border border-border/10 bg-foreground/4 text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none disabled:opacity-50";

type Props = {
  entityId: string;
  notebook: Notebook;
  onError: (message: string) => void;
  onDone: (message: string) => void;
  guest?: GuestApi;
};

export function NotebookPanel({
  entityId,
  notebook,
  onError,
  onDone,
  guest,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [eqLabel, setEqLabel] = useState("");
  const [eqBody, setEqBody] = useState("");
  const [taskText, setTaskText] = useState("");

  async function run(
    key: string,
    message: string,
    input: {
      kind: "note" | "equation" | "checklist";
      op: string;
      itemId?: string;
      text?: string;
      label?: string;
    },
  ) {
    setBusy(key);
    try {
      const result = guest
        ? await guest.notebook({
            id: entityId,
            kind: input.kind,
            op: input.op as "add" | "update" | "delete" | "toggle",
            itemId: input.itemId,
            text: input.text,
            label: input.label,
          })
        : await notebookAction({ id: entityId, ...(input as object) });
      if (result.ok) {
        onDone(message);
        router.refresh();
      } else {
        onError(result.message ?? "The notebook was not updated.");
      }
    } catch {
      onError("The notebook was not updated. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className="glass glass-edge-line flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
      aria-label="Notebook"
    >
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium tracking-tight">Notebook</h3>
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          M07
        </span>
      </header>

      <div className="flex flex-col gap-2">
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Notes
        </span>
        {notebook.notes.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No notes yet. Write the first one below.
          </p>
        ) : (
          notebook.notes.map((note) => (
            <div
              key={note.id}
              className="glass-quiet group flex items-start gap-2 rounded-xl px-3 py-2.5 transition-all duration-300 hover:border-border-strong/16"
            >
              <p className="flex-1 text-sm whitespace-pre-wrap">{note.text}</p>
              <button
                type="button"
                aria-label="Delete note"
                disabled={busy !== null}
                onClick={() =>
                  void run(`note-${note.id}`, "Note deleted.", {
                    kind: "note",
                    op: "delete",
                    itemId: note.id,
                  })
                }
                className={cn(
                  iconBtn,
                  "focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
                )}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
        <div className="flex gap-2">
          <input
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add a note…"
            maxLength={4000}
            className={inputClass}
            aria-label="New note"
            onKeyDown={(e) => {
              if (e.key === "Enter" && noteText.trim()) {
                void run("note-new", "Note added.", {
                  kind: "note",
                  op: "add",
                  text: noteText,
                });
                setNoteText("");
              }
            }}
          />
          <button
            type="button"
            disabled={!noteText.trim() || busy !== null}
            onClick={() => {
              void run("note-new", "Note added.", {
                kind: "note",
                op: "add",
                text: noteText,
              });
              setNoteText("");
            }}
            className={iconBtn}
            aria-label="Add note"
          >
            {busy === "note-new" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Equations
        </span>
        {notebook.equations.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No equations yet. Plain text is stored as written.
          </p>
        ) : (
          notebook.equations.map((eq) => (
            <div
              key={eq.id}
              className="glass-quiet group flex items-start gap-2 rounded-xl px-3 py-2.5 transition-all duration-300 hover:border-border-strong/16"
            >
              <div className="flex-1">
                {eq.label ? (
                  <p className="font-mono text-[0.6rem] tracking-[0.16em] text-muted-foreground uppercase">
                    {eq.label}
                  </p>
                ) : null}
                <p className="font-mono text-sm whitespace-pre-wrap">
                  {eq.body}
                </p>
              </div>
              <button
                type="button"
                aria-label="Delete equation"
                disabled={busy !== null}
                onClick={() =>
                  void run(`eq-${eq.id}`, "Equation deleted.", {
                    kind: "equation",
                    op: "delete",
                    itemId: eq.id,
                  })
                }
                className={cn(
                  iconBtn,
                  "focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
                )}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
        <div className="flex gap-2">
          <input
            value={eqLabel}
            onChange={(e) => setEqLabel(e.target.value)}
            placeholder="Label"
            maxLength={120}
            className={cn(inputClass, "w-28 shrink-0")}
            aria-label="Equation label"
          />
          <input
            value={eqBody}
            onChange={(e) => setEqBody(e.target.value)}
            placeholder="Equation in plain text"
            maxLength={2000}
            className={inputClass}
            aria-label="New equation"
          />
          <button
            type="button"
            disabled={!eqBody.trim() || busy !== null}
            onClick={() => {
              void run("eq-new", "Equation added.", {
                kind: "equation",
                op: "add",
                text: eqBody,
                label: eqLabel,
              });
              setEqBody("");
              setEqLabel("");
            }}
            className={iconBtn}
            aria-label="Add equation"
          >
            {busy === "eq-new" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
            Checklist
          </span>
          {notebook.checklist.length > 0 ? (
            <ChecklistRing
              done={notebook.checklist.filter((i) => i.done).length}
              total={notebook.checklist.length}
              size={40}
            />
          ) : null}
        </div>
        {notebook.checklist.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nothing to check yet.</p>
        ) : (
          notebook.checklist.map((item) => (
            <div
              key={item.id}
              className="glass-quiet group flex items-center gap-2 rounded-xl px-3 py-2 transition-all duration-300 hover:border-border-strong/16"
            >
              <button
                type="button"
                aria-pressed={item.done}
                aria-label={item.done ? "Mark not done" : "Mark done"}
                disabled={busy !== null}
                onClick={() =>
                  void run(
                    `chk-${item.id}`,
                    item.done ? "Item reopened." : "Item done.",
                    { kind: "checklist", op: "toggle", itemId: item.id },
                  )
                }
                className={cn(
                  iconBtn,
                  item.done &&
                    "border-[var(--accent-signal)]/50 text-[var(--accent-signal)]",
                )}
              >
                {item.done ? (
                  <Check className="size-3.5 text-[var(--accent-signal)]" />
                ) : (
                  <Square className="size-3.5" />
                )}
              </button>
              <span
                className={cn(
                  "flex-1 text-sm",
                  item.done && "text-muted-foreground line-through",
                )}
              >
                {item.text}
              </span>
              <button
                type="button"
                aria-label="Delete item"
                disabled={busy !== null}
                onClick={() =>
                  void run(`chk-${item.id}`, "Item deleted.", {
                    kind: "checklist",
                    op: "delete",
                    itemId: item.id,
                  })
                }
                className={cn(
                  iconBtn,
                  "focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
                )}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
        <div className="flex gap-2">
          <input
            value={taskText}
            onChange={(e) => setTaskText(e.target.value)}
            placeholder="Add a checklist item…"
            maxLength={500}
            className={inputClass}
            aria-label="New checklist item"
            onKeyDown={(e) => {
              if (e.key === "Enter" && taskText.trim()) {
                void run("chk-new", "Item added.", {
                  kind: "checklist",
                  op: "add",
                  text: taskText,
                });
                setTaskText("");
              }
            }}
          />
          <button
            type="button"
            disabled={!taskText.trim() || busy !== null}
            onClick={() => {
              void run("chk-new", "Item added.", {
                kind: "checklist",
                op: "add",
                text: taskText,
              });
              setTaskText("");
            }}
            className={iconBtn}
            aria-label="Add checklist item"
          >
            {busy === "chk-new" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
