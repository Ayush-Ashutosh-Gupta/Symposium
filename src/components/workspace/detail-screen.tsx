"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";
import { deleteEntityAction } from "@/app/(app)/workspace/actions";
import { EntityEditor } from "@/components/workspace/entity-editor";
import { AttachmentsPanel } from "@/components/workspace/attachments-panel";
import { ComparisonPanel } from "@/components/workspace/comparison-panel";
import { ResearchNotesPanel } from "@/components/workspace/research-notes-panel";
import { Stage2Panel } from "@/components/workspace/stage2-panel";
import { FocusHourglass } from "@/components/liquid-glass/focus-hourglass";
import {
  NotificationStack,
  type NotificationItem,
} from "@/components/liquid-glass/notification-stack";
import { SplitConfirm } from "@/components/liquid-glass/split-confirm";
import type { GuestApi } from "@/lib/guest/api";
import type { Stage2 } from "@/lib/entities/content";
import type { EntityRecord } from "@/lib/entities/queries";
import { draftObservation } from "@/lib/ai/service";
import { resolveModelId } from "@/lib/ai/model-store";
import { runObservationFlow } from "@/lib/ai/observation-flow";

type WholeDraft = {
  stage1?: never;
  stage2?: never;
  tags?: string[];
  summary?: string;
  selfString?: { title: string; interpretation: string };
  relatedTitles?: { title: string; shared?: string }[];
  partial?: string;
};

type Props = {
  entity: EntityRecord;
  all: EntityRecord[];
  guest?: GuestApi;
  guestStage2?: Stage2 | null;
  attachmentContextText?: string;
};

export function DetailScreen({
  entity,
  all,
  guest,
  guestStage2,
  attachmentContextText: attachmentContextProp,
}: Props) {
  const router = useRouter();
  const [notices, setNotices] = useState<NotificationItem[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [wholeBusy, setWholeBusy] = useState(false);
  const [wholeError, setWholeError] = useState<string | null>(null);
  const [wholeProgress, setWholeProgress] = useState(0);
  const [wholeLabel, setWholeLabel] = useState("");
  const autoStartedRef = useRef(false);

  function notify(label: string) {
    setNotices((current) =>
      [
        {
          id: `notice-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          label,
          meta: "now",
        },
        ...current,
      ].slice(0, 4),
    );
  }

  const showStage2 =
    entity.entityType === "observation" || entity.entityType === "connection";

  const rawContent = entity.content as Record<string, unknown>;
  const attachmentContextText =
    attachmentContextProp ??
    (() => {
      const raw = rawContent.attachments;
      if (!Array.isArray(raw)) return "";
      return raw
        .map((item) => {
          const row = item as {
            name?: string;
            extractedText?: string;
            summary?: string;
          };
          const text = (row.extractedText ?? "").trim();
          return text
            ? `[${row.name ?? "file"}]\n${text}`
            : row.summary
              ? `[${row.name ?? "file"}] ${row.summary}`
              : "";
        })
        .filter(Boolean)
        .join("\n\n")
        .slice(0, 24000);
    })();
  const stage1Raw = rawContent.stage1 as
    { hook?: string; initialUnderstanding?: string } | undefined;
  const hasTags = Array.isArray(rawContent.tags) && rawContent.tags.length > 0;
  const looksEmpty =
    entity.entityType === "observation" &&
    !entity.hasStage2 &&
    !hasTags &&
    !stage1Raw?.hook &&
    !stage1Raw?.initialUnderstanding;

  async function generateWhole() {
    if (wholeBusy) return;
    setWholeBusy(true);
    setWholeError(null);
    setWholeProgress(0);
    setWholeLabel("Starting the Observation");
    try {
      const relatedTitles = guest
        ? guest.stats.entities.map((e) => e.title)
        : all.map((e) => e.title);
      const researchNotes =
        typeof rawContent.researchNotes === "string"
          ? rawContent.researchNotes
          : "";
      const aiContext = [
        attachmentContextText,
        researchNotes ? `[Research notes]\n${researchNotes}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      const result = await runObservationFlow({
        draft: (report) =>
          draftObservation({
            title: entity.title,
            note: entity.note ?? "",
            relatedTitles,
            context: aiContext,
            model: resolveModelId(),
            onProgress: report,
          }),
        save: async (generated, step) => {
          const draft = generated as unknown as WholeDraft;
          if (guest) {
            step(74, "Saving the Observation");
            const saved = await guest.saveWholeObservation({
              id: entity.id,
              stage1: draft.stage1,
              stage2: draft.stage2 as never,
              tags: draft.tags,
              summary: draft.summary,
              selfString: draft.selfString,
              relatedTitles: draft.relatedTitles,
            });
            return saved.ok
              ? { ok: true }
              : {
                  ok: false,
                  message: saved.message ?? "The Observation was not saved.",
                };
          }
          const {
            saveStage1Action,
            saveStage2Action,
            saveObservationExtrasAction,
          } = await import("@/app/(app)/workspace/actions");
          step(74, "Saving Stage 1");
          const a = await saveStage1Action({
            id: entity.id,
            stage1: draft.stage1,
          });
          if (!a.ok) {
            return {
              ok: false,
              message: a.message ?? "Stage 1 was not saved.",
            };
          }
          step(84, "Saving hidden Stage 2");
          const b = await saveStage2Action({
            id: entity.id,
            stage2: draft.stage2,
          });
          if (!b.ok) {
            return {
              ok: false,
              message: b.message ?? "Stage 2 was not saved.",
            };
          }
          step(93, "Saving tags, links and summary");
          const extrasResult = await saveObservationExtrasAction({
            id: entity.id,
            tags: draft.tags,
            summary: draft.summary,
            selfString: draft.selfString,
            relatedTitles: draft.relatedTitles,
          });
          return extrasResult.ok
            ? { ok: true }
            : {
                ok: false,
                message: extrasResult.message ?? "The details were not saved.",
              };
        },
        onProgress: (update) => {
          setWholeProgress(update.percent);
          setWholeLabel(update.label);
        },
      });
      if (!result.ok) {
        setWholeProgress(0);
        const msg = result.message || "No draft was returned.";
        setWholeError(msg);
        notify(msg);
        return;
      }
      setWholeProgress(100);
      notify(
        result.data.partial ??
          "Whole Observation made. Stage 1 is ready and Stage 2 stays hidden.",
      );
      router.refresh();
    } catch {
      setWholeProgress(0);
      const msg =
        "Symposium-AI could not be reached. Nothing was saved. Check your connection and try again.";
      setWholeError(msg);
      notify(msg);
    } finally {
      setWholeBusy(false);
      window.setTimeout(() => {
        setWholeProgress(0);
        setWholeLabel("");
      }, 1200);
    }
  }

  // An empty Observation makes itself on open: no second Generate click.
  useEffect(() => {
    if (!looksEmpty || autoStartedRef.current) return;
    autoStartedRef.current = true;
    void generateWhole();
    // Only when the entry first looks empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looksEmpty]);

  return (
    <div className="flex flex-col gap-6">
      {looksEmpty ? (
        <section className="glass glass-edge-line flex flex-col items-start gap-3 rounded-3xl p-5 sm:p-6">
          <h2 className="text-sm font-medium tracking-tight">
            Make the whole Observation in one step
          </h2>
          <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
            One AI generation fills Stage 1 and saves Stage 2 hidden. It starts
            by itself and runs to the end, so there is no second Generate step.
          </p>
          {wholeError ? (
            <div role="alert" className="flex flex-col gap-2">
              <p className="text-xs leading-relaxed text-foreground/85">
                {wholeError}
              </p>
              <button
                type="button"
                disabled={wholeBusy}
                onClick={() => void generateWhole()}
                className="glass-raised sheen inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0"
              >
                {wholeBusy ? "Making…" : "Try again"}
              </button>
            </div>
          ) : null}
          {wholeBusy || wholeProgress > 0 ? (
            <div className="flex w-full max-w-md flex-col gap-1.5">
              <div
                role="progressbar"
                aria-label="Generating whole Observation"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={wholeProgress}
                className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10"
              >
                <div
                  className="h-full rounded-full bg-[var(--accent-signal)] transition-all duration-300"
                  style={{ width: `${wholeProgress}%` }}
                />
              </div>
              <span className="font-mono text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                {wholeLabel || "Generating whole Observation"}… {wholeProgress}%
              </span>
            </div>
          ) : null}
        </section>
      ) : null}
      <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <EntityEditor
            guest={guest}
            entity={entity}
            all={all}
            onError={notify}
            onDone={notify}
          />
          <AttachmentsPanel
            entityId={entity.id}
            initialAttachments={(rawContent.attachments as never) ?? []}
            guest={guest}
            onError={notify}
            onDone={notify}
          />
          <ResearchNotesPanel
            entityId={entity.id}
            initialText={
              typeof rawContent.researchNotes === "string"
                ? rawContent.researchNotes
                : ""
            }
            guest={guest}
            onError={notify}
            onDone={notify}
            onSaveAccount={async (text) => {
              const { saveResearchNotesAction } =
                await import("@/app/(app)/workspace/actions");
              return saveResearchNotesAction({ id: entity.id, text });
            }}
          />
          {showStage2 ? (
            <Stage2Panel
              guest={guest}
              guestStage2={guestStage2}
              guestResearchNotes={
                typeof rawContent.researchNotes === "string"
                  ? rawContent.researchNotes
                  : ""
              }
              entityId={entity.id}
              title={entity.title}
              revealedAt={entity.revealedAt}
              hasStage2={entity.hasStage2}
              onError={notify}
              onDone={notify}
            />
          ) : null}
          {showStage2 ? (
            <ComparisonPanel
              entityId={entity.id}
              title={entity.title}
              stage2={guestStage2 ?? null}
              revealed={Boolean(entity.revealedAt)}
              initialComparison={guestStage2?.comparison ?? null}
              guest={guest}
              onError={notify}
              onDone={notify}
            />
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          <section className="glass glass-edge-line flex flex-col items-center gap-4 rounded-3xl p-5 sm:p-6">
            <header className="flex w-full items-baseline justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 text-sm font-medium tracking-tight">
                <Clock className="size-3.5 text-muted-foreground" /> Focus timer
              </h2>
              <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                25 min
              </span>
            </header>
            <FocusHourglass />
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
            {confirmingDelete ? (
              <SplitConfirm
                startAt="split"
                prompt={`Delete “${entity.title}”?`}
                cancelLabel="Keep"
                confirmLabel="Delete"
                resultLabel="Entry deleted"
                onCancel={() => setConfirmingDelete(false)}
                onConfirm={async () => {
                  const result = guest
                    ? await guest.deleteEntity(entity.id)
                    : await deleteEntityAction({ id: entity.id });
                  if (result.ok) {
                    notify(`Deleted “${entity.title}”.`);
                    window.setTimeout(() => router.push("/workspace"), 900);
                  } else {
                    notify(result.message ?? "The entry was not deleted.");
                    setConfirmingDelete(false);
                  }
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="glass-quiet min-h-11 w-full rounded-full px-4 py-2.5 text-sm text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0"
              >
                Delete this entry
              </button>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
