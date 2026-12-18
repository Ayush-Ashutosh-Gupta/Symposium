"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import {
  updateContentAction,
  updateEntityAction,
  saveStage1Action,
  studyAction,
} from "@/app/(app)/workspace/actions";
import { MagneticSave } from "@/components/liquid-glass/magnetic-save";
import { NotebookPanel } from "@/components/workspace/notebook-panel";
import { AutoTextarea } from "@/components/workspace/auto-textarea";
import type { GuestApi } from "@/lib/guest/api";
import type { EntityRecord } from "@/lib/entities/queries";
import type { Stage1 } from "@/lib/entities/content";
import type { GuideWork } from "@/lib/guide/guide";
import { entityTypeMeta } from "@/lib/entities/format";
import {
  draftStage1,
  draftExpansion,
  draftObservation,
} from "@/lib/ai/service";
import { resolveModelId } from "@/lib/ai/model-store";
import { connectionKinds } from "@/lib/entities/content";
import { cn } from "@/lib/utils";

const inputClass =
  "h-11 w-full rounded-xl border border-border/10 bg-foreground/4 px-3.5 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";
const labelClass =
  "font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase";
const chipBase =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.68rem] transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0";

type Props = {
  entity: EntityRecord;
  all: EntityRecord[];
  onError: (message: string) => void;
  onDone: (message: string) => void;
  /** Called after every successful save, with the latest saved fields. */
  onSaved?: (work: Partial<GuideWork>) => void;
  guest?: GuestApi;
};

export function EntityEditor({
  entity,
  all,
  onError,
  onDone,
  onSaved,
  guest,
}: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(entity.title);
  const [summary, setSummary] = useState(entity.note ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const content = entity.content as Record<string, unknown>;
  const [body, setBody] = useState<string>(
    typeof content.body === "string" ? content.body : "",
  );
  const [interpretation, setInterpretation] = useState<string>(
    typeof content.interpretation === "string" ? content.interpretation : "",
  );
  const [explanation, setExplanation] = useState<string>(
    typeof content.explanation === "string" ? content.explanation : "",
  );
  const [analysis, setAnalysis] = useState<string>(
    typeof content.analysis === "string" ? content.analysis : "",
  );
  const [kind, setKind] = useState<string>(
    typeof content.kind === "string" ? content.kind : "shared-principle",
  );
  const [tagsText, setTagsText] = useState<string>(
    Array.isArray(content.tags) ? (content.tags as string[]).join(", ") : "",
  );
  const [sourcesText, setSourcesText] = useState<string>(
    Array.isArray(content.sources)
      ? (content.sources as { label: string; url: string }[])
          .map((s) => `${s.label} | ${s.url}`)
          .join("\n")
      : "",
  );
  const links: { targetId: string; targetType: string; note: string }[] =
    Array.isArray(content.links) ? (content.links as never) : [];
  const memberIds: string[] = Array.isArray(content.memberIds)
    ? (content.memberIds as string[])
    : [];

  const stage1 = (content.stage1 as Stage1 | undefined) ?? {
    hook: "",
    centralQuestion: "",
    questions: [],
    initialUnderstanding: "",
    reasonsToInvestigate: [],
  };
  const [hook, setHook] = useState(stage1.hook);
  const [centralQuestion, setCentralQuestion] = useState(
    stage1.centralQuestion,
  );
  const [initialUnderstanding, setInitialUnderstanding] = useState(
    stage1.initialUnderstanding,
  );
  const [questionsText, setQuestionsText] = useState(
    stage1.questions.join("\n"),
  );
  const [reasonsText, setReasonsText] = useState(
    stage1.reasonsToInvestigate.join("\n"),
  );

  const [draftBusy, setDraftBusy] = useState<string | null>(null);
  const [draftProgress, setDraftProgress] = useState(0);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftPreview, setDraftPreview] = useState<string | null>(null);
  const [focusDone, setFocusDone] = useState(false);

  const isObservation = entity.entityType === "observation";
  const isConnection = entity.entityType === "connection";
  const isSelf =
    entity.entityType === "self_observation" ||
    entity.entityType === "self_string";

  const linkCandidates = all.filter((e) => e.id !== entity.id);
  const memberCandidates = all.filter(
    (e) => e.id !== entity.id && e.entityType === "observation",
  );

  function parseSources(text: string) {
    return text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split("|").map((p) => p.trim());
        return parts.length >= 2
          ? { label: parts[0], url: parts[1] }
          : { label: line, url: "" };
      })
      .filter((s) => s.label && /^https?:\/\/\S+$/.test(s.url));
  }

  async function toggleLink(targetId: string, targetType: string) {
    const exists = links.some((l) => l.targetId === targetId);
    let note = "";
    if (!exists) {
      const target = all.find((e) => e.id === targetId);
      const answer = window.prompt(
        `What do “${entity.title}” and “${target?.title ?? "that entry"}” share? Write one short reason.`,
        "",
      );
      if (answer === null) return;
      note = answer.trim();
      if (!note) {
        onError(
          "A link needs a short reason. Nothing was linked. Write what the two entries share, then link again.",
        );
        return;
      }
    }
    const nextLinks = exists
      ? links.filter((l) => l.targetId !== targetId)
      : [...links, { targetId, targetType, note }];
    const result = guest
      ? await guest.updateContent({
          id: entity.id,
          content: { ...content, links: nextLinks },
        })
      : await updateContentAction({
          id: entity.id,
          content: { ...content, links: nextLinks },
        });
    if (result.ok) {
      onDone(exists ? "Link removed." : "Link added.");
      onSaved?.({});
      router.refresh();
    } else onError(result.message ?? "The link was not saved.");
  }

  async function toggleMember(memberId: string) {
    const next = memberIds.includes(memberId)
      ? memberIds.filter((m) => m !== memberId)
      : [...memberIds, memberId];
    const result = guest
      ? await guest.updateContent({
          id: entity.id,
          content: { ...content, memberIds: next },
        })
      : await updateContentAction({
          id: entity.id,
          content: { ...content, memberIds: next },
        });
    if (result.ok) {
      onDone("Members updated.");
      onSaved?.({});
      router.refresh();
    } else onError(result.message ?? "The member was not saved.");
  }

  async function saveAll() {
    setSaving(true);
    try {
      const meta = guest
        ? await guest.updateMeta({ id: entity.id, title, summary })
        : await updateEntityAction({ id: entity.id, title, summary });
      if (!meta.ok) {
        onError(meta.message ?? "The entry was not saved.");
        return;
      }

      const next: Record<string, unknown> = {
        ...content,
        tags: tagsText
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      };
      if (entity.entityType === "self_observation") next.body = body;
      if (entity.entityType === "self_string")
        next.interpretation = interpretation;
      if (isObservation) {
        next.sources = parseSources(sourcesText);
        next.stage1 = {
          hook,
          centralQuestion,
          questions: questionsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          initialUnderstanding,
          reasonsToInvestigate: reasonsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        };
      }
      if (isConnection) {
        next.kind = kind;
        next.explanation = explanation;
        next.analysis = analysis;
        next.sources = parseSources(sourcesText);
      }
      const savedContent = guest
        ? await guest.updateContent({ id: entity.id, content: next })
        : await updateContentAction({ id: entity.id, content: next });
      if (!savedContent.ok) {
        onError(savedContent.message ?? "The entry was not saved.");
        return;
      }
      setSaved(true);
      onDone(`Saved “${title.trim()}”.`);
      onSaved?.({
        title: title.trim(),
        note: summary,
        ...(isObservation
          ? {
              stage1: {
                hook,
                centralQuestion,
                questions: questionsText
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean),
                initialUnderstanding,
                reasonsToInvestigate: reasonsText
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean),
              },
            }
          : {}),
      });
      router.refresh();
      window.setTimeout(() => setSaved(false), 2400);
    } catch {
      onError("The entry was not saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function saveStage1Only() {
    const stage1 = {
      hook,
      centralQuestion,
      questions: questionsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      initialUnderstanding,
      reasonsToInvestigate: reasonsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const result = guest
      ? await guest.saveStage1({ id: entity.id, stage1 })
      : await saveStage1Action({ id: entity.id, stage1 });
    if (result.ok) {
      onDone("Stage 1 saved.");
      onSaved?.({ stage1 });
      router.refresh();
    } else onError(result.message ?? "Stage 1 was not saved.");
  }

  async function requestDraft(target: "stage1" | "expand" | "observation") {
    setDraftBusy(target);
    setDraftPreview(null);
    setDraftError(null);
    try {
      const text = body || interpretation || "";
      let result: { ok: boolean; message?: string; draft?: unknown };
      try {
        if (target === "observation") {
          setDraftProgress(10);
          const related = guest
            ? guest.stats.entities.map((e) => e.title)
            : all.map((e) => e.title);
          const r = await draftObservation({
            title: entity.title,
            note: text,
            relatedTitles: related,
            context: "",
            model: resolveModelId(),
          });
          setDraftProgress(60);
          result = r.ok
            ? { ok: true, draft: r.data }
            : { ok: false, message: r.message };
        } else if (target === "stage1") {
          const r = await draftStage1(entity.title, "", resolveModelId());
          result = r.ok
            ? { ok: true, draft: r.data }
            : { ok: false, message: r.message };
        } else {
          const r = await draftExpansion(text, resolveModelId());
          result = r.ok
            ? { ok: true, draft: r.data }
            : { ok: false, message: r.message };
        }
      } catch {
        result = {
          ok: false,
          message: "The AI draft failed. Nothing was saved.",
          draft: undefined,
        };
      }
      if (!result.ok || result.draft == null) {
        const msg = result.message ?? "No draft was returned.";
        setDraftError(msg);
        onError(msg);
        return;
      }
      if (target === "observation") {
        const whole = result.draft as {
          stage1: Stage1;
          stage2: import("@/lib/entities/content").Stage2;
          tags?: string[];
          summary?: string;
          selfString?: { title: string; interpretation: string };
          relatedTitles?: { title: string; shared?: string }[];
        };
        const d = whole.stage1;
        setHook(d.hook ?? "");
        setCentralQuestion(d.centralQuestion ?? "");
        setInitialUnderstanding(d.initialUnderstanding ?? "");
        setQuestionsText((d.questions ?? []).join("\n"));
        setReasonsText((d.reasonsToInvestigate ?? []).join("\n"));
        if (whole.tags?.length) setTagsText(whole.tags.join(", "));
        const saved = guest
          ? await guest.saveWholeObservation({
              id: entity.id,
              stage1: d,
              stage2: whole.stage2,
              tags: whole.tags,
              summary: whole.summary,
              selfString: whole.selfString,
              relatedTitles: whole.relatedTitles,
            })
          : await (async () => {
              const a = await saveStage1Action({ id: entity.id, stage1: d });
              if (!a.ok) return a;
              const { saveStage2Action, saveObservationExtrasAction } =
                await import("@/app/(app)/workspace/actions");
              const b = await saveStage2Action({
                id: entity.id,
                stage2: whole.stage2,
              });
              if (!b.ok) return b;
              return saveObservationExtrasAction({
                id: entity.id,
                tags: whole.tags,
                summary: whole.summary,
                selfString: whole.selfString,
                relatedTitles: whole.relatedTitles,
              });
            })();
        setDraftProgress(90);
        if (!saved.ok) {
          const msg = saved.message ?? "Could not save the generated text.";
          setDraftError(msg);
          onError(msg);
          return;
        }
        setDraftPreview(
          result.message ??
            "Whole Observation made. Stage 1 is here. Stage 2 is saved and stays hidden. Tags, summary, links and a suggested Self-String were added — you can change or delete them.",
        );
        setDraftProgress(100);
        onDone("Whole Observation made. Stage 2 stays hidden.");
        onSaved?.({ stage1: d, tags: whole.tags });
        router.refresh();
        return;
      }
      if (target === "stage1") {
        const d = result.draft as Stage1;
        setHook(d.hook ?? "");
        setCentralQuestion(d.centralQuestion ?? "");
        setInitialUnderstanding(d.initialUnderstanding ?? "");
        setQuestionsText((d.questions ?? []).join("\n"));
        setReasonsText((d.reasonsToInvestigate ?? []).join("\n"));
        setDraftPreview(
          "Stage 1 draft is in the fields below. Check it, then save. Nothing was overwritten yet.",
        );
      } else {
        const d = result.draft as { expansion: string };
        setDraftPreview(d.expansion);
      }
      onDone("AI draft ready. Review it before you save.");
    } catch {
      onError("The AI draft failed. Nothing was saved.");
    } finally {
      setDraftBusy(null);
      window.setTimeout(() => setDraftProgress(0), 800);
    }
  }

  async function logFocus() {
    const result = guest
      ? await guest.study({ entityId: entity.id, seconds: 1500 })
      : await studyAction({ entityId: entity.id, seconds: 1500 });
    if (result.ok) {
      setFocusDone(true);
      onDone("25 minutes of study logged.");
      window.setTimeout(() => setFocusDone(false), 2400);
    } else onError(result.message ?? "The session was not logged.");
  }

  return (
    <div className="flex flex-col gap-5">
      <section
        className="glass glass-edge-line flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
        aria-label="Entry"
      >
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "size-2 rounded-full",
              entityTypeMeta[entity.entityType].dotClassName,
            )}
          />
          <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
            {entityTypeMeta[entity.entityType].label} · Private by default
          </span>
          <span className="ml-auto font-mono text-[0.55rem] text-muted-foreground">
            {entity.id.slice(0, 8)}
          </span>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Title</span>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setSaved(false);
            }}
            maxLength={160}
            className={inputClass}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Summary</span>
          <AutoTextarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={2}
            maxLength={2000}
            className={cn(inputClass, "h-auto py-3")}
            placeholder="A short note about this entry."
          />
        </label>

        {entity.entityType === "self_observation" ? (
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Your thinking</span>
            <AutoTextarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              maxLength={20000}
              className={cn(inputClass, "h-auto py-3 leading-relaxed")}
              placeholder="Write the idea, question, theory or experience in your own words. No AI is needed."
            />
            <span className="text-[0.6rem] text-muted-foreground">
              {body.length}/20000
            </span>
          </label>
        ) : null}

        {entity.entityType === "self_string" ? (
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Your interpretation</span>
            <AutoTextarea
              value={interpretation}
              onChange={(e) => setInterpretation(e.target.value)}
              rows={8}
              maxLength={20000}
              className={cn(inputClass, "h-auto py-3 leading-relaxed")}
              placeholder="How do these ideas belong together, in your words?"
            />
            <span className="text-[0.6rem] text-muted-foreground">
              {interpretation.length}/20000
            </span>
          </label>
        ) : null}

        {isConnection ? (
          <>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Kind of relationship</span>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                className={cn(
                  inputClass,
                  "appearance-none [&>option]:bg-foreground",
                )}
              >
                {connectionKinds.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Explanation</span>
              <AutoTextarea
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                rows={5}
                maxLength={20000}
                className={cn(inputClass, "h-auto py-3")}
                placeholder="What relationship are you investigating?"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Analysis</span>
              <AutoTextarea
                value={analysis}
                onChange={(e) => setAnalysis(e.target.value)}
                rows={5}
                maxLength={20000}
                className={cn(inputClass, "h-auto py-3")}
                placeholder="Your analysis: principles, similarities, differences, implications."
              />
            </label>
          </>
        ) : null}

        {isObservation ? (
          <fieldset className="glass-quiet flex flex-col gap-4 rounded-2xl p-4">
            <legend className="px-1 font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Stage 1 — Heuristic understanding
            </legend>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Conceptual hook</span>
              <AutoTextarea
                value={hook}
                onChange={(e) => setHook(e.target.value)}
                rows={2}
                className={cn(inputClass, "h-auto py-3")}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Central question</span>
              <input
                value={centralQuestion}
                onChange={(e) => setCentralQuestion(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>
                Investigative questions (one per line)
              </span>
              <AutoTextarea
                value={questionsText}
                onChange={(e) => setQuestionsText(e.target.value)}
                rows={3}
                className={cn(inputClass, "h-auto py-3")}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Initial understanding</span>
              <AutoTextarea
                value={initialUnderstanding}
                onChange={(e) => setInitialUnderstanding(e.target.value)}
                rows={4}
                className={cn(inputClass, "h-auto py-3")}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>
                Reasons to investigate (one per line)
              </span>
              <AutoTextarea
                value={reasonsText}
                onChange={(e) => setReasonsText(e.target.value)}
                rows={3}
                className={cn(inputClass, "h-auto py-3")}
              />
            </label>
            {draftBusy === "observation" ? (
              <div className="flex flex-col gap-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                  <div
                    className="h-full rounded-full bg-[var(--accent-signal)] transition-all duration-300"
                    style={{ width: `${draftProgress}%` }}
                  />
                </div>
                <span className="font-mono text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                  Generating whole Observation… {draftProgress}%
                </span>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void saveStage1Only()}
                className="glass-quiet min-h-11 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0"
              >
                Save Stage 1
              </button>
              <button
                type="button"
                disabled={draftBusy !== null}
                onClick={() => void requestDraft("observation")}
                className="glass-raised sheen inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none disabled:opacity-60 sm:min-h-0"
              >
                {draftBusy === "observation" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Sparkles className="size-3.5" />
                )}{" "}
                Generate whole Observation
              </button>
            </div>
            <p className="text-[0.65rem] leading-relaxed text-muted-foreground">
              One step fills Stage 1 here and saves Stage 2 hidden. Check Stage
              1, then save hidden Stage 2 to keep it. It never reveals Stage 2.
            </p>
          </fieldset>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Tags (comma separated)</span>
          <input
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            className={inputClass}
            placeholder="time, memory, proof"
          />
        </label>

        {isObservation || isConnection ? (
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>
              Sources (one per line: label | https://link)
            </span>
            <AutoTextarea
              value={sourcesText}
              onChange={(e) => setSourcesText(e.target.value)}
              rows={3}
              className={cn(inputClass, "h-auto py-3 font-mono text-xs")}
              placeholder="Textbook chapter | https://example.org/chapter"
            />
          </label>
        ) : null}

        {isConnection ? (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>
              Members — Observations in this Connection
            </span>
            {memberCandidates.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No Observations yet. Create one first, then add it here.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {memberCandidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={memberIds.includes(c.id)}
                    onClick={() => void toggleMember(c.id)}
                    className={cn(
                      chipBase,
                      memberIds.includes(c.id)
                        ? "border-border/30 bg-foreground/14 text-foreground"
                        : "border-border/10 bg-foreground/4 text-muted-foreground hover:border-border-strong/20 hover:text-foreground",
                    )}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Linked entries</span>
            {linkCandidates.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No other entries to link yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {linkCandidates.map((c) => {
                  const active = links.some((l) => l.targetId === c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => void toggleLink(c.id, c.entityType)}
                      className={cn(
                        chipBase,
                        active
                          ? "border-border/30 bg-foreground/14 text-foreground"
                          : "border-border/10 bg-foreground/4 text-muted-foreground hover:border-border-strong/20 hover:text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          entityTypeMeta[c.entityType].dotClassName,
                        )}
                      />
                      {c.title}
                    </button>
                  );
                })}
              </div>
            )}
            {links.length ? (
              <ul className="flex flex-col gap-1.5">
                {links.map((link) => {
                  const target = all.find((e) => e.id === link.targetId);
                  return (
                    <li
                      key={link.targetId}
                      className="glass-quiet rounded-xl px-3 py-2 text-xs leading-relaxed"
                    >
                      <span className="text-foreground/85">
                        {target?.title ?? "Linked entry"}
                      </span>
                      <span className="block text-muted-foreground">
                        {link.note.trim()
                          ? link.note
                          : "No reason saved. Remove this link and add it again with a reason."}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <p className="text-[0.65rem] text-muted-foreground">
              Every link needs a short reason that says what the two entries
              share. The server checks that every linked entry is yours.
            </p>
          </div>
        )}

        {isSelf || isConnection ? (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={draftBusy !== null}
              onClick={() => void requestDraft("expand")}
              className="glass-quiet inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none disabled:opacity-60 sm:min-h-0"
            >
              {draftBusy === "expand" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5" />
              )}
              Ask AI to expand this text (consent required)
            </button>
            {draftError ? (
              <div role="alert" className="flex flex-col gap-2">
                <p className="text-xs leading-relaxed text-foreground/85">
                  {draftError}
                </p>
                <button
                  type="button"
                  disabled={draftBusy !== null}
                  onClick={() => void requestDraft("observation")}
                  className="glass-raised sheen inline-flex min-h-11 items-center rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none disabled:opacity-60 sm:min-h-0"
                >
                  Try again
                </button>
              </div>
            ) : null}
            {draftPreview ? (
              <p className="glass-quiet rounded-xl px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap">
                {draftPreview}
              </p>
            ) : null}
          </div>
        ) : null}

        <MagneticSave
          saved={saved}
          busy={saving}
          idleLabel="Save entry"
          savedLabel="Saved"
          detailIdle="Store it"
          detailSaved="In workspace"
          onToggle={() => void saveAll()}
          className="items-stretch"
        />

        <button
          type="button"
          onClick={() => void logFocus()}
          disabled={focusDone}
          className="glass-quiet inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none disabled:opacity-70 sm:min-h-0"
        >
          {focusDone ? "25 min logged" : "Log a 25-minute focus session"}
        </button>
      </section>

      <NotebookPanel
        guest={guest}
        entityId={entity.id}
        notebook={{
          researchNotes:
            typeof content.researchNotes === "string"
              ? content.researchNotes
              : "",
          notes: (content.notes as never) ?? [],
          equations: (content.equations as never) ?? [],
          checklist: (content.checklist as never) ?? [],
        }}
        onError={onError}
        onDone={onDone}
      />
    </div>
  );
}
