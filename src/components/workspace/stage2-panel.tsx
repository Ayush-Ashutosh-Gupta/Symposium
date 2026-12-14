"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import {
  revealStage2Action,
  hideStage2Action,
  saveStage2Action,
} from "@/app/(app)/workspace/actions";
import { MagneticSave } from "@/components/liquid-glass/magnetic-save";
import { AutoTextarea } from "@/components/workspace/auto-textarea";
import { RotateCcw } from "lucide-react";
import { SplitConfirm } from "@/components/liquid-glass/split-confirm";
import type { GuestApi } from "@/lib/guest/api";
import type { Stage2 } from "@/lib/entities/content";
import { cn } from "@/lib/utils";

const inputClass =
  "h-11 w-full rounded-xl border border-border/10 bg-foreground/4 px-3.5 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";
const labelClass =
  "font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase";

type Props = {
  entityId: string;
  title: string;
  revealedAt: string | null;
  hasStage2: boolean;
  onError: (message: string) => void;
  onDone: (message: string) => void;
  guest?: GuestApi;
  guestStage2?: Stage2 | null;
  /** The user's research notes text, sent to the AI step as context. */
  guestResearchNotes?: string;
};

export function Stage2Panel({
  entityId,
  title,
  revealedAt,
  hasStage2,
  onError,
  onDone,
  guest,
  guestStage2,
  guestResearchNotes,
}: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [visible, setVisible] = useState<Stage2 | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  async function generateStage2() {
    setGenBusy(true);
    setGenError(null);
    try {
      const result = guest
        ? await fetch("/api/guest-ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              entityId,
              target: "stage2",
              consent: true,
              title,
              text: "",
              entityType: "observation",
              context: "",
              researchNotes: guestResearchNotes ?? "",
            }),
          }).then(async (r) => {
            const data = (await r.json().catch(() => ({}))) as {
              ok: boolean;
              message?: string;
              draft?: Stage2;
            };
            return { ok: data.ok, message: data.message, draft: data.draft };
          })
        : await (async () => {
            const { aiDraftAction } =
              await import("@/app/(app)/workspace/actions");
            return aiDraftAction({
              entityId,
              target: "stage2",
              consent: true,
            });
          })();
      if (!result.ok || !result.draft) {
        setGenError(
          result.message ??
            "Stage 2 could not be made. Nothing was saved. Try again.",
        );
        return;
      }
      const d = result.draft as Stage2;
      if (!d.explanation || d.explanation.trim().length < 40) {
        setGenError("Stage 2 came back empty. Nothing was saved. Try again.");
        return;
      }
      const savedResult = guest
        ? await guest.saveStage2({ id: entityId, stage2: d })
        : await saveStage2Action({ id: entityId, stage2: d });
      if (!savedResult.ok) {
        setGenError(savedResult.message ?? "Stage 2 was not saved.");
        return;
      }
      onDone("Stage 2 saved. It stays hidden until you reveal it.");
      router.refresh();
    } catch {
      setGenError("Stage 2 could not be made. Nothing was saved. Try again.");
    } finally {
      setGenBusy(false);
    }
  }

  const empty: Stage2 = {
    explanation: "",
    principles: [],
    mechanisms: "",
    history: "",
    mathematics: "",
    applications: [],
    examples: [],
    relatedConcepts: [],
    furtherQuestions: [],
    sources: [],
  };
  const [draft, setDraft] = useState<Stage2>(empty);
  const [principlesText, setPrinciplesText] = useState("");
  const [applicationsText, setApplicationsText] = useState("");
  const [examplesText, setExamplesText] = useState("");
  const [relatedText, setRelatedText] = useState("");
  const [questionsText, setQuestionsText] = useState("");
  const [sourcesText, setSourcesText] = useState("");

  const isRevealed = revealedAt !== null;
  const shownStage2 = guest ? (guestStage2 ?? null) : visible;

  function openEditor(source: Stage2 | null) {
    const base = source ?? empty;
    setDraft(base);
    setPrinciplesText(base.principles.join("\n"));
    setApplicationsText(base.applications.join("\n"));
    setExamplesText(base.examples.join("\n"));
    setRelatedText(base.relatedConcepts.join("\n"));
    setQuestionsText(base.furtherQuestions.join("\n"));
    setSourcesText(base.sources.map((s) => `${s.label} | ${s.url}`).join("\n"));
    setEditing(true);
  }

  function collect(): Stage2 {
    const lines = (t: string) =>
      t
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    return {
      ...draft,
      principles: lines(principlesText),
      applications: lines(applicationsText),
      examples: lines(examplesText),
      relatedConcepts: lines(relatedText),
      furtherQuestions: lines(questionsText),
      sources: sourcesText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const parts = line.split("|").map((p) => p.trim());
          return parts.length >= 2
            ? { label: parts[0], url: parts[1] }
            : { label: line, url: "" };
        })
        .filter((s) => s.label && /^https?:\/\/\S+$/.test(s.url)),
    };
  }

  async function doReveal() {
    setBusy(true);
    try {
      const result = guest
        ? await guest.revealStage2(entityId)
        : await revealStage2Action({ id: entityId });
      if (result.ok) {
        setVisible(result.stage2 ?? null);
        onDone("Stage 2 revealed for this entry.");
        router.refresh();
      } else {
        onError(result.message ?? "Stage 2 could not be revealed.");
      }
    } catch {
      onError("Stage 2 could not be revealed. Try again.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  async function doHide() {
    const result = guest
      ? await guest.hideStage2(entityId)
      : await hideStage2Action({ id: entityId });
    if (result.ok) {
      setVisible(null);
      onDone("Stage 2 hidden again.");
      router.refresh();
    } else {
      onError(result.message ?? "Stage 2 could not be hidden.");
    }
  }

  async function save() {
    const result = guest
      ? await guest.saveStage2({ id: entityId, stage2: collect() })
      : await saveStage2Action({ id: entityId, stage2: collect() });
    if (result.ok) {
      setSaved(true);
      setEditing(false);
      onDone("Stage 2 saved. It stays hidden until you reveal it.");
      router.refresh();
      window.setTimeout(() => setSaved(false), 2400);
    } else {
      onError(result.message ?? "Stage 2 was not saved.");
    }
  }

  if (confirming) {
    return (
      <section
        className="glass glass-edge-line rounded-3xl p-5 sm:p-6"
        aria-label="Confirm reveal"
      >
        <SplitConfirm
          startAt="split"
          prompt={`Reveal Stage 2 of “${title}”?`}
          cancelLabel="Keep hidden"
          confirmLabel="Reveal"
          resultLabel="Stage 2 revealed"
          onCancel={() => setConfirming(false)}
          onConfirm={doReveal}
        />
      </section>
    );
  }

  return (
    <section
      className="glass glass-edge-line flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      aria-label="Stage 2"
    >
      <header className="flex items-center gap-2">
        <Lock className="size-3.5 text-muted-foreground" />
        <h3 className="text-sm font-medium tracking-tight">
          Stage 2 — Deep understanding
        </h3>
        <span
          className={cn(
            "ml-auto rounded-full border px-2.5 py-1 font-mono text-[0.55rem] tracking-[0.16em] uppercase",
            isRevealed
              ? "border-border/25 bg-foreground/12 text-foreground"
              : "border-border/10 bg-foreground/4 text-muted-foreground",
          )}
        >
          {isRevealed ? "Revealed" : hasStage2 ? "Hidden" : "Empty"}
        </span>
      </header>

      {!isRevealed ? (
        <>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {guest
              ? "Stage 2 stays hidden in this browser until you reveal it. Saving never reveals it."
              : "Stage 2 is stored on the server and is not sent to this page until you reveal it. The reveal is recorded for this entry only."}
          </p>
          {genError ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-2xl border border-border/15 bg-foreground/5 px-4 py-3"
            >
              <p className="text-xs leading-relaxed text-foreground/85">
                {genError}
              </p>
              <button
                type="button"
                disabled={genBusy}
                onClick={() => void generateStage2()}
                className="glass-raised sheen inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-60 sm:min-h-0"
              >
                <RotateCcw className="size-3.5" />
                {genBusy ? "Trying again…" : "Try again"}
              </button>
            </div>
          ) : null}
          {!hasStage2 ? (
            <button
              type="button"
              disabled={genBusy}
              onClick={() => void generateStage2()}
              className="glass-raised sheen inline-flex w-fit items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-60"
            >
              {genBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RotateCcw className="size-4" />
              )}
              {genBusy ? "Making Stage 2…" : "Generate Stage 2"}
            </button>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !hasStage2}
              onClick={() => setConfirming(true)}
              className="glass-raised sheen inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Eye className="size-4" />
              )}
              Reveal Stage 2
            </button>
            <button
              type="button"
              onClick={() => openEditor(shownStage2)}
              className="glass-quiet inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
            >
              {hasStage2 ? "Edit Stage 2" : "Write Stage 2"}
            </button>
          </div>
        </>
      ) : (
        <>
          {shownStage2 ? (
            <div className="flex flex-col gap-4 text-sm leading-relaxed">
              {shownStage2.explanation ? (
                <p className="whitespace-pre-wrap">{shownStage2.explanation}</p>
              ) : null}
              {shownStage2.principles.length ? (
                <Field label="Principles" items={shownStage2.principles} />
              ) : null}
              {shownStage2.mechanisms ? (
                <Block label="Mechanisms" text={shownStage2.mechanisms} />
              ) : null}
              {shownStage2.history ? (
                <Block label="History" text={shownStage2.history} />
              ) : null}
              {shownStage2.mathematics ? (
                <Block label="Mathematics" text={shownStage2.mathematics} />
              ) : null}
              {shownStage2.applications.length ? (
                <Field label="Applications" items={shownStage2.applications} />
              ) : null}
              {shownStage2.examples.length ? (
                <Field label="Examples" items={shownStage2.examples} />
              ) : null}
              {shownStage2.relatedConcepts.length ? (
                <Field
                  label="Related concepts"
                  items={shownStage2.relatedConcepts}
                />
              ) : null}
              {shownStage2.furtherQuestions.length ? (
                <Field
                  label="Further questions"
                  items={shownStage2.furtherQuestions}
                />
              ) : null}
              {shownStage2.sources.length ? (
                <div className="flex flex-col gap-1.5">
                  <span className={labelClass}>Sources</span>
                  {shownStage2.sources.map((s, i) => (
                    <a
                      key={i}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="link-underline w-fit text-xs text-foreground/85 transition-colors hover:text-foreground"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              ) : null}
              {!shownStage2.explanation &&
              shownStage2.principles.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Stage 2 exists but is empty. Edit it below.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Stage 2 was revealed, but this page has not loaded its body yet.
              Hide and reveal again, or edit it below.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void doHide()}
              className="glass-quiet inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
            >
              <EyeOff className="size-4" /> Hide Stage 2
            </button>
            <button
              type="button"
              onClick={() => openEditor(shownStage2)}
              className="glass-quiet rounded-full px-4 py-2.5 text-sm text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
            >
              Edit Stage 2
            </button>
          </div>
        </>
      )}

      {editing ? (
        <div className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Explanation</span>
            <AutoTextarea
              value={draft.explanation}
              onChange={(e) =>
                setDraft({ ...draft, explanation: e.target.value })
              }
              rows={5}
              className={cn(inputClass, "h-auto py-3")}
              placeholder="Deep explanation, in your words or checked source material."
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Principles (one per line)</span>
            <AutoTextarea
              value={principlesText}
              onChange={(e) => setPrinciplesText(e.target.value)}
              rows={3}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Mechanisms</span>
            <AutoTextarea
              value={draft.mechanisms}
              onChange={(e) =>
                setDraft({ ...draft, mechanisms: e.target.value })
              }
              rows={3}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>History</span>
            <AutoTextarea
              value={draft.history}
              onChange={(e) => setDraft({ ...draft, history: e.target.value })}
              rows={3}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Mathematics and equations</span>
            <AutoTextarea
              value={draft.mathematics}
              onChange={(e) =>
                setDraft({ ...draft, mathematics: e.target.value })
              }
              rows={3}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Applications (one per line)</span>
            <AutoTextarea
              value={applicationsText}
              onChange={(e) => setApplicationsText(e.target.value)}
              rows={2}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Examples (one per line)</span>
            <AutoTextarea
              value={examplesText}
              onChange={(e) => setExamplesText(e.target.value)}
              rows={2}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Related concepts (one per line)</span>
            <AutoTextarea
              value={relatedText}
              onChange={(e) => setRelatedText(e.target.value)}
              rows={2}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Further questions (one per line)</span>
            <AutoTextarea
              value={questionsText}
              onChange={(e) => setQuestionsText(e.target.value)}
              rows={2}
              className={cn(inputClass, "h-auto py-3")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>
              Sources (label | https://link, one per line)
            </span>
            <AutoTextarea
              value={sourcesText}
              onChange={(e) => setSourcesText(e.target.value)}
              rows={2}
              className={cn(inputClass, "h-auto py-3 font-mono text-xs")}
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs text-muted-foreground transition-colors hover:text-center"
            >
              Cancel edit
            </button>
          </div>
          <MagneticSave
            saved={saved}
            idleLabel="Save Stage 2"
            savedLabel="Saved"
            detailIdle="Stays hidden"
            detailSaved="Still hidden"
            onToggle={() => void save()}
            className="items-stretch"
          />
          <p className="text-[0.65rem] leading-relaxed text-muted-foreground">
            New Observations are made whole from Capture. This editor is for
            your own changes. Saving never reveals Stage 2. Only the Reveal
            button does, and only for you.
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Block({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={labelClass}>{label}</span>
      <p className="whitespace-pre-wrap">{text}</p>
    </div>
  );
}

function Field({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={labelClass}>{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <span
            key={i}
            className="glass-quiet rounded-full px-2.5 py-1 text-xs"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
