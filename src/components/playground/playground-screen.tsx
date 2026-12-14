"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Loader2,
  NotebookPen,
  Plus,
  Sigma,
  Sparkles,
  Square,
  Trash2,
  Wand2,
} from "lucide-react";
import { useGuest } from "@/components/guest/guest-provider";
import { createGuestApi } from "@/lib/guest/api";
import {
  applyPlaygroundNotebookOp,
  logPlaygroundFocus,
  updatePlayground,
} from "@/lib/guest/store";
import { FocusHourglass } from "@/components/liquid-glass/focus-hourglass";
import { AutoTextarea } from "@/components/workspace/auto-textarea";
import { LiquidTabs } from "@/components/liquid-glass/liquid-tabs";
import {
  NotificationStack,
  type NotificationItem,
} from "@/components/liquid-glass/notification-stack";
import { SplitConfirm } from "@/components/liquid-glass/split-confirm";
import { ChecklistRing } from "@/components/workspace/checklist-ring";
import { cn } from "@/lib/utils";

const inputClass =
  "h-11 w-full rounded-xl border border-border/10 bg-foreground/4 px-3.5 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";
const labelClass =
  "font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase";
const iconBtn =
  "grid size-8 shrink-0 place-items-center rounded-full border border-border/10 bg-foreground/4 text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none active:translate-y-0 disabled:opacity-50";

const promptIdeas = [
  "Why does the sky look blue?",
  "What makes a habit stick?",
  "How do lenses bend light?",
  "What is entropy, in plain words?",
];

function formatDuration(totalSeconds: number) {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function PlaygroundScreen() {
  const { state } = useGuest();
  const pg = state.playground;
  const stats = useMemo(
    () => ({
      notes: pg.notes.length,
      equations: pg.equations.length,
      open: pg.checklist.filter((c) => !c.done).length,
      done: pg.checklist.filter((c) => c.done).length,
    }),
    [pg],
  );

  return (
    <>
      <PlaygroundHero stats={stats} pg={pg} demo={state.demo === true} />
      <PlaygroundPanels />
    </>
  );
}

function PlaygroundHero({
  stats,
  pg,
  demo,
}: {
  stats: { notes: number; equations: number; open: number; done: number };
  pg: { focusSessions: number; focusSeconds: number };
  demo: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* ---------- hero ---------- */}
      <section className="glass glass-edge-line glass-spec relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-0 size-72 rounded-full bg-[radial-gradient(circle,var(--glass-highlight),transparent_65%)]"
        />
        <div className="relative flex flex-col gap-4">
          <span className="inline-flex w-fit items-center gap-2 font-mono text-[0.55rem] tracking-[0.28em] text-muted-foreground uppercase">
            <Sparkles className="size-3.5" /> Playground · Guest lab
          </span>
          <h1 className="max-w-2xl text-3xl leading-tight font-medium tracking-tight text-balance sm:text-4xl">
            Try everything. Nothing leaves this browser.
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            A full practice room for Symposium. Write notes, keep equations,
            work a checklist, run a focus hourglass and draft with AI. Every
            save lands in this browser cache only, so you can break things
            freely and start again.
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="glass-quiet rounded-full px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.16em] uppercase">
              {stats.notes} notes
            </span>
            <span className="glass-quiet rounded-full px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.16em] uppercase">
              {stats.equations} equations
            </span>
            <span className="glass-quiet rounded-full px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.16em] uppercase">
              {stats.open} open · {stats.done} done
            </span>
            <span className="glass-quiet rounded-full px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.16em] uppercase">
              {pg.focusSessions} focus · {formatDuration(pg.focusSeconds)}
            </span>
            {demo ? (
              <span className="rounded-full border border-[var(--accent-signal)]/40 bg-[var(--accent-signal-soft)] px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.16em] text-[var(--accent-signal)] uppercase">
                Demo data
              </span>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

export function PlaygroundPanels() {
  const { apply, state } = useGuest();
  const guestApi = useMemo(() => createGuestApi(apply, state), [apply, state]);
  const [tab, setTab] = useState(0);
  const [obsBusy, setObsBusy] = useState(false);
  const [obsDraft, setObsDraft] = useState<{
    stage1?: { hook?: string; initialUnderstanding?: string };
    stage2?: { explanation?: string };
    tags?: string[];
    summary?: string;
    selfString?: { title: string; interpretation: string };
    relatedTitles?: { title: string; shared?: string }[];
  } | null>(null);
  const [obsTitle, setObsTitle] = useState("");
  const [pendingLink, setPendingLink] = useState<string | null>(null);
  const [notices, setNotices] = useState<NotificationItem[]>([]);
  const [draftBusy, setDraftBusy] = useState(false);
  const [focusDone, setFocusDone] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [eqLabel, setEqLabel] = useState("");
  const [eqBody, setEqBody] = useState("");
  const [taskText, setTaskText] = useState("");
  const [aiText, setAiText] = useState("");
  const pg = state.playground;
  const stats = useMemo(
    () => ({
      notes: pg.notes.length,
      equations: pg.equations.length,
      open: pg.checklist.filter((c) => !c.done).length,
      done: pg.checklist.filter((c) => c.done).length,
    }),
    [pg],
  );
  function notify(label: string) {
    setNotices((c) =>
      [{ id: `pg-${Date.now()}`, label, meta: "now" }, ...c].slice(0, 4),
    );
  }
  function runOp(
    op: Parameters<typeof applyPlaygroundNotebookOp>[1],
    message: string,
  ) {
    const result = apply((s) => applyPlaygroundNotebookOp(s, op));
    if (result.ok) notify(message);
    else notify("That change was not saved.");
  }
  async function logFocus() {
    const result = apply((s) => logPlaygroundFocus(s, 1500));
    if (result.ok) {
      setFocusDone(true);
      notify("25 minutes logged in the playground.");
      window.setTimeout(() => setFocusDone(false), 2400);
    } else notify("The session was not logged.");
  }
  async function saveDraftToWorkspace() {
    if (!obsDraft) {
      notify("Make a whole Observation first, then save it here.");
      return;
    }
    const title = obsTitle.trim() || pg.title.trim();
    if (!title) {
      notify("Give it a title first.");
      return;
    }
    setObsBusy(true);
    try {
      const result = await guestApi.createEntity({
        entityType: "observation",
        title,
        note: "",
        stage1: obsDraft.stage1 as never,
        stage2: obsDraft.stage2 as never,
        tags: obsDraft.tags,
        summary: obsDraft.summary,
        selfString: obsDraft.selfString,
        relatedTitles: obsDraft.relatedTitles,
      });
      if (result.status === "saved") {
        notify("Whole Observation saved to your guest workspace.");
        setPendingLink(result.entityId ?? null);
      } else {
        notify(result.message ?? "Could not save it.");
      }
    } catch {
      notify("Could not save it. Nothing was kept.");
    } finally {
      setObsBusy(false);
    }
  }
  async function makeWholeObservation() {
    const title = obsTitle.trim() || pg.title.trim();
    if (!title) {
      notify("Give it a title first.");
      return;
    }
    setObsBusy(true);
    setObsDraft(null);
    setPendingLink(null);
    try {
      const response = await fetch("/api/guest-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: "00000000-0000-4000-8000-000000000000",
          target: "observation",
          consent: true,
          title,
          text: "",
          entityType: "observation",
          aiConsentForPersonal: state.profile.aiConsentForPersonal,
          relatedTitles: state.entities.map((e) => e.title),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok: boolean;
        message?: string;
        draft?: { stage1?: never; stage2?: never };
      };
      if (!data.ok || !data.draft) {
        notify(data.message ?? "No draft was returned.");
        return;
      }
      setObsDraft(data.draft as never);
      notify("Whole Observation made here. Tap Save to workspace to keep it.");
    } catch {
      notify("The AI draft failed. Nothing was saved.");
    } finally {
      setObsBusy(false);
    }
  }
  async function requestAiExpand() {
    const text = aiText.trim() || pg.notes.map((n) => n.text).join("\n\n");
    if (!text.trim()) {
      notify("Write or add a note first, then ask AI to expand it.");
      return;
    }
    setDraftBusy(true);
    try {
      const response = await fetch("/api/guest-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: "00000000-0000-4000-8000-000000000000",
          target: "expand",
          consent: true,
          title: pg.title || "Playground",
          text,
          entityType: "self_observation",
          aiConsentForPersonal: state.profile.aiConsentForPersonal,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok: boolean;
        message?: string;
        draft?: { expansion?: string };
      };
      if (data.ok && data.draft?.expansion) {
        const result = apply((s) =>
          applyPlaygroundNotebookOp(s, {
            kind: "note",
            op: "add",
            text: `AI expansion: ${data.draft!.expansion}`,
          }),
        );
        if (result.ok) {
          notify(
            "AI expansion added as a new note. Review it before you keep it.",
          );
          setAiText("");
        } else notify("The expansion could not be saved here.");
      } else {
        notify(data.message ?? "No AI draft was returned. Nothing was saved.");
      }
    } catch {
      notify("The AI draft failed. Nothing was saved.");
    } finally {
      setDraftBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        {/* ---------- main lab ---------- */}
        <div className="flex min-w-0 flex-col gap-5">
          <section
            className="glass glass-edge-line flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
            aria-label="Playground board"
          >
            <LiquidTabs
              items={["Notes", "Equations", "Checklist"]}
              activeIndex={tab}
              onIndexChange={setTab}
              caption={
                [
                  "Notebook · notes",
                  "Notebook · equations",
                  "Notebook · checklist",
                ][tab]
              }
              hint=""
            />

            {tab === 0 ? (
              <div className="flex flex-col gap-3">
                {pg.notes.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border/12 px-4 py-10 text-center">
                    <NotebookPen className="size-5 text-muted-foreground" />
                    <p className="text-sm text-foreground/85">
                      No playground notes yet.
                    </p>
                    <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                      Try one of these, or write your own below.
                    </p>
                    <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                      {promptIdeas.map((idea) => (
                        <button
                          key={idea}
                          type="button"
                          onClick={() => setNoteText(idea)}
                          className="glass-quiet rounded-full px-3 py-1.5 text-[0.68rem] text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
                        >
                          {idea}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  pg.notes.map((note) => (
                    <div
                      key={note.id}
                      className="glass-quiet group flex items-start gap-2 rounded-2xl px-4 py-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/16"
                    >
                      <p className="flex-1 text-sm whitespace-pre-wrap">
                        {note.text}
                      </p>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={() =>
                          runOp(
                            { kind: "note", op: "delete", itemId: note.id },
                            "Note deleted.",
                          )
                        }
                        className={cn(
                          iconBtn,
                          "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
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
                    placeholder="Add a note to the playground…"
                    maxLength={4000}
                    aria-label="New playground note"
                    className={inputClass}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && noteText.trim()) {
                        runOp(
                          { kind: "note", op: "add", text: noteText },
                          "Note added.",
                        );
                        setNoteText("");
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={!noteText.trim()}
                    aria-label="Add note"
                    onClick={() => {
                      runOp(
                        { kind: "note", op: "add", text: noteText },
                        "Note added.",
                      );
                      setNoteText("");
                    }}
                    className={iconBtn}
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
            ) : null}

            {tab === 1 ? (
              <div className="flex flex-col gap-3">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Equations are stored as plain text, exactly as you type them.
                </p>
                {pg.equations.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border/12 px-4 py-10 text-center">
                    <Sigma className="size-5 text-muted-foreground" />
                    <p className="text-sm text-foreground/85">
                      No equations yet.
                    </p>
                    <p className="max-w-xs text-xs text-muted-foreground">
                      Add one below, for example E = mc².
                    </p>
                  </div>
                ) : (
                  pg.equations.map((eq) => (
                    <div
                      key={eq.id}
                      className="glass-quiet group flex items-start gap-2 rounded-2xl px-4 py-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/16"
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
                        onClick={() =>
                          runOp(
                            { kind: "equation", op: "delete", itemId: eq.id },
                            "Equation deleted.",
                          )
                        }
                        className={cn(
                          iconBtn,
                          "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
                        )}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={eqLabel}
                    onChange={(e) => setEqLabel(e.target.value)}
                    placeholder="Label"
                    maxLength={120}
                    aria-label="Equation label"
                    className={cn(inputClass, "sm:w-36")}
                  />
                  <input
                    value={eqBody}
                    onChange={(e) => setEqBody(e.target.value)}
                    placeholder="Equation in plain text"
                    maxLength={2000}
                    aria-label="New equation"
                    className={inputClass}
                  />
                  <button
                    type="button"
                    disabled={!eqBody.trim()}
                    aria-label="Add equation"
                    onClick={() => {
                      runOp(
                        {
                          kind: "equation",
                          op: "add",
                          text: eqBody,
                          label: eqLabel,
                        },
                        "Equation added.",
                      );
                      setEqBody("");
                      setEqLabel("");
                    }}
                    className={iconBtn}
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
            ) : null}

            {tab === 2 ? (
              <div className="flex flex-col gap-3">
                {pg.checklist.length > 0 ? (
                  <div className="flex items-center gap-3">
                    <ChecklistRing
                      done={stats.done}
                      total={pg.checklist.length}
                      size={44}
                    />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {stats.done} of {pg.checklist.length} done. Completed
                      ticks and the ring use the accent colour.
                    </p>
                  </div>
                ) : null}
                {pg.checklist.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border/12 px-4 py-10 text-center">
                    <Check className="size-5 text-muted-foreground" />
                    <p className="text-sm text-foreground/85">
                      Nothing to check yet.
                    </p>
                    <p className="max-w-xs text-xs text-muted-foreground">
                      Add a first step below and tick it when it is done.
                    </p>
                  </div>
                ) : (
                  pg.checklist.map((item) => (
                    <div
                      key={item.id}
                      className="glass-quiet group flex items-center gap-2 rounded-2xl px-3 py-2.5 transition-all duration-300 hover:border-border-strong/16"
                    >
                      <button
                        type="button"
                        aria-pressed={item.done}
                        aria-label={item.done ? "Mark not done" : "Mark done"}
                        onClick={() =>
                          runOp(
                            {
                              kind: "checklist",
                              op: "toggle",
                              itemId: item.id,
                            },
                            item.done ? "Item reopened." : "Item done.",
                          )
                        }
                        className={cn(
                          iconBtn,
                          item.done &&
                            "border-[var(--accent-signal)]/50 text-[var(--accent-signal)]",
                        )}
                      >
                        {item.done ? (
                          <Check className="size-4 text-[var(--accent-signal)]" />
                        ) : (
                          <Square className="size-4" />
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
                        onClick={() =>
                          runOp(
                            {
                              kind: "checklist",
                              op: "delete",
                              itemId: item.id,
                            },
                            "Item deleted.",
                          )
                        }
                        className={cn(
                          iconBtn,
                          "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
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
                    aria-label="New checklist item"
                    className={inputClass}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && taskText.trim()) {
                        runOp(
                          { kind: "checklist", op: "add", text: taskText },
                          "Item added.",
                        );
                        setTaskText("");
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={!taskText.trim()}
                    aria-label="Add checklist item"
                    onClick={() => {
                      runOp(
                        { kind: "checklist", op: "add", text: taskText },
                        "Item added.",
                      );
                      setTaskText("");
                    }}
                    className={iconBtn}
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          {/* ---------- AI lab ---------- */}
          <section
            className="glass glass-edge-line flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
            aria-label="AI playground"
          >
            <header className="flex items-center gap-2">
              <Wand2 className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-medium tracking-tight">
                AI lab — draft only
              </h2>
              <span className="ml-auto font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                The app AI
              </span>
            </header>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ask AI to expand text you wrote here. The reply becomes a new note
              you can review or delete. Nothing is overwritten and nothing is
              sent to your account. Personal playground text still needs AI
              consent in Profile.
            </p>
            <AutoTextarea
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              rows={4}
              maxLength={8000}
              placeholder="Write a short paragraph here, or leave empty to expand your playground notes…"
              aria-label="Text to expand with AI"
              className={cn(inputClass, "h-auto py-3 leading-relaxed")}
            />
            <button
              type="button"
              disabled={draftBusy}
              onClick={() => void requestAiExpand()}
              className="glass-raised sheen inline-flex w-fit items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {draftBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {draftBusy ? "Drafting…" : "Expand with AI"}
            </button>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>
                Playground title (this browser)
              </span>
              <input
                value={pg.title}
                onChange={(e) => {
                  const title = e.target.value;
                  apply((s) => updatePlayground(s, { title }));
                }}
                maxLength={160}
                placeholder="My practice board"
                className={inputClass}
              />
            </label>

            <div className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
              <span className="text-sm">Make a whole Observation here</span>
              <p className="text-xs leading-relaxed text-muted-foreground">
                One generation makes Stage 1 and Stage 2, plus tags, a summary,
                links to entries it finds related, and a suggested Self-String.
                Stage 2 stays hidden. You can change everything after saving.
              </p>
              <input
                value={obsTitle}
                onChange={(e) => setObsTitle(e.target.value)}
                maxLength={160}
                placeholder="Observation title…"
                aria-label="Observation title"
                className={inputClass}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={obsBusy}
                  onClick={() => void makeWholeObservation()}
                  className="glass-raised sheen inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-60"
                >
                  {obsBusy ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                  Make whole Observation
                </button>
                <button
                  type="button"
                  disabled={obsBusy || !obsDraft}
                  onClick={() => void saveDraftToWorkspace()}
                  className="glass-quiet rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none disabled:opacity-60"
                >
                  Save to workspace
                </button>
              </div>
              {obsDraft ? (
                <div className="flex flex-col gap-2 text-xs leading-relaxed">
                  {obsDraft.stage1?.hook ? (
                    <p>
                      <span className="text-muted-foreground">Hook: </span>
                      {obsDraft.stage1.hook}
                    </p>
                  ) : null}
                  {obsDraft.stage1?.initialUnderstanding ? (
                    <p className="whitespace-pre-wrap">
                      {obsDraft.stage1.initialUnderstanding}
                    </p>
                  ) : null}
                  {obsDraft.tags?.length ? (
                    <p>
                      <span className="text-muted-foreground">Tags: </span>
                      {obsDraft.tags.join(", ")}
                    </p>
                  ) : null}
                  {obsDraft.summary ? (
                    <p className="whitespace-pre-wrap">
                      <span className="text-muted-foreground">Summary: </span>
                      {obsDraft.summary}
                    </p>
                  ) : null}
                  {obsDraft.selfString?.title ? (
                    <p className="whitespace-pre-wrap">
                      <span className="text-muted-foreground">
                        Suggested Self-String:
                      </span>
                      {obsDraft.selfString.title}
                      {obsDraft.selfString.interpretation
                        ? ` — ${obsDraft.selfString.interpretation.slice(0, 160)}`
                        : ""}
                    </p>
                  ) : null}
                  {obsDraft.relatedTitles?.length ? (
                    <p>
                      <span className="text-muted-foreground">Links to: </span>
                      {obsDraft.relatedTitles
                        .map(
                          (r) => r.title + (r.shared ? ` (${r.shared})` : ""),
                        )
                        .join(", ")}
                    </p>
                  ) : null}
                  {obsDraft.stage2?.explanation ? (
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      Stage 2 (hidden):{" "}
                      {obsDraft.stage2.explanation.slice(0, 240)}…
                    </p>
                  ) : null}
                  {pendingLink ? (
                    <Link
                      href={`/workspace/${pendingLink}`}
                      className="link-underline w-fit text-foreground"
                    >
                      Open the saved Observation
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
        </div>

        {/* ---------- side rail ---------- */}
        <aside className="flex min-w-0 flex-col gap-5">
          <section
            className="glass glass-edge-line flex flex-col items-center gap-4 rounded-3xl p-5"
            aria-label="Focus hourglass"
          >
            <header className="flex w-full items-baseline justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 text-sm font-medium tracking-tight">
                <Clock className="size-3.5 text-muted-foreground" /> Focus timer
              </h2>
              <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                25 min
              </span>
            </header>
            <FocusHourglass />
            <button
              type="button"
              disabled={focusDone}
              onClick={() => void logFocus()}
              className="glass-quiet inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none disabled:opacity-70"
            >
              {focusDone ? "25 min logged" : "Log a 25-minute session"}
            </button>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-mono text-[0.55rem] tracking-[0.26em] text-muted-foreground uppercase">
              Activity
            </h2>
            <NotificationStack
              items={notices}
              onDismiss={(id) =>
                setNotices((c) => c.filter((n) => n.id !== id))
              }
              pushIt={false}
              emptyLabel="Nothing yet. Saves appear here."
            />
          </section>

          <section className="glass rounded-3xl p-5">
            {clearing ? (
              <SplitConfirm
                startAt="split"
                prompt="Clear the whole playground board?"
                cancelLabel="Keep"
                confirmLabel="Clear all"
                resultLabel="Board cleared"
                onCancel={() => setClearing(false)}
                onConfirm={async () => {
                  const result = apply((s) =>
                    updatePlayground(s, {
                      notes: [],
                      equations: [],
                      checklist: [],
                      title: "",
                    }),
                  );
                  if (result.ok)
                    notify("Playground cleared. Guest entries were kept.");
                  else notify("The board was not cleared.");
                  window.setTimeout(() => setClearing(false), 900);
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => setClearing(true)}
                className="glass-quiet w-full rounded-full px-4 py-2.5 text-sm text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
              >
                Clear playground board
              </button>
            )}
            <p className="mt-3 text-center text-[0.65rem] leading-relaxed text-muted-foreground">
              This clears only the playground board saved in this browser. Your
              guest entries, profile and focus log stay.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
