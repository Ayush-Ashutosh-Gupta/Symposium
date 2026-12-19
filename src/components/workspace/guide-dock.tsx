"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Feather,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import type { GuideReview } from "@/lib/entities/guide-review";
import {
  mergeGuideWork,
  workFromEntity,
  type GuideIconState,
  type GuideWork,
} from "@/lib/guide/guide";
import type { GuidePersona } from "@/lib/guide/personas";
import { draftGuideMessage, draftGuideReview } from "@/lib/ai/service";
import { resolveModelId } from "@/lib/ai/model-store";
import { cn } from "@/lib/utils";

export type GuideTrigger = {
  nonce: number;
  kind: "save" | "reveal";
  work?: Partial<GuideWork>;
  stage2Text?: string | null;
};

type Props = {
  observation: {
    id: string;
    title: string;
    note?: string | null;
    content?: Record<string, unknown>;
    revealedAt: string | null;
  };
  persona: GuidePersona;
  iconState: GuideIconState;
  savedReview: GuideReview | null;
  /** Full Stage 2 text, only after the reveal. */
  revealedStage2Text: string | null;
  /** Hidden Stage 2 text used only to reject a leaky pre-reveal reply. */
  hiddenStage2Text: string | null;
  trigger: GuideTrigger | null;
  onSaveReview: (
    review: GuideReview,
  ) => Promise<{ ok: boolean; message?: string }>;
};

/**
 * Left-side historical guide. It speaks as the real person behind the
 * Observation. Before the Stage 2 reveal it gives short in-character
 * mid-research feedback after every save. After the reveal it gives a full
 * review and saves it on the Observation.
 */
export function GuideDock({
  observation,
  persona,
  iconState,
  savedReview,
  revealedStage2Text,
  hiddenStage2Text,
  trigger,
  onSaveReview,
}: Props) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<GuideReview | null>(savedReview);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const requestRef = useRef(0);
  const lastNonceRef = useRef(0);
  const finalStartedRef = useRef(false);
  const lastStage2Ref = useRef<string | null>(revealedStage2Text);
  const latestRef = useRef({
    observation,
    persona,
    revealedStage2Text,
    hiddenStage2Text,
  });
  useEffect(() => {
    latestRef.current = {
      observation,
      persona,
      revealedStage2Text,
      hiddenStage2Text,
    };
    if (revealedStage2Text) lastStage2Ref.current = revealedStage2Text;
  }, [observation, persona, revealedStage2Text, hiddenStage2Text]);

  async function runMessage(work: GuideWork): Promise<void> {
    const id = ++requestRef.current;
    const { persona: voice, hiddenStage2Text: hidden } = latestRef.current;
    setLoading(true);
    setError(null);
    const result = await draftGuideMessage({
      persona: voice,
      work,
      hiddenStage2: hidden,
      model: resolveModelId(),
    });
    if (requestRef.current !== id) return;
    if (result.ok) setMessage(result.data.message);
    else setError(result.message);
    setLoading(false);
  }

  async function runReview(work: GuideWork, stage2Text: string): Promise<void> {
    const id = ++requestRef.current;
    const { persona: voice } = latestRef.current;
    if (stage2Text.trim()) lastStage2Ref.current = stage2Text;
    if (!stage2Text.trim()) {
      setReviewError("The review opens after Stage 2 is revealed.");
      return;
    }
    setReviewLoading(true);
    setReviewError(null);
    const result = await draftGuideReview({
      persona: voice,
      work,
      stage2Text,
      model: resolveModelId(),
    });
    if (requestRef.current !== id) return;
    if (!result.ok) {
      setReviewError(result.message);
      setReviewLoading(false);
      return;
    }
    const saved = await onSaveReview(result.data);
    if (requestRef.current !== id) return;
    setReview(result.data);
    if (!saved.ok) {
      setReviewError(saved.message ?? "The review was not saved. Try again.");
    }
    setReviewLoading(false);
  }

  function currentWork(override?: Partial<GuideWork>): GuideWork {
    const latest = latestRef.current;
    return mergeGuideWork(workFromEntity(latest.observation), override);
  }

  useEffect(() => {
    const next = trigger;
    if (!next || next.nonce === lastNonceRef.current) return;
    lastNonceRef.current = next.nonce;
    const work = currentWork(next.work);
    const revealed =
      next.kind === "reveal" ||
      Boolean(latestRef.current.observation.revealedAt);
    void (async () => {
      setOpen(true);
      if (revealed) {
        finalStartedRef.current = true;
        await runReview(
          work,
          next.stage2Text ?? latestRef.current.revealedStage2Text ?? "",
        );
      } else {
        await runMessage(work);
      }
    })();
    // Runs only when a new save or reveal trigger arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger?.nonce]);

  // Existing revealed Observations without a saved review get one on open.
  useEffect(() => {
    if (iconState !== "final-review" || review || finalStartedRef.current)
      return;
    if (!revealedStage2Text?.trim()) return;
    finalStartedRef.current = true;
    void (async () => {
      await runReview(currentWork(), revealedStage2Text);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iconState, review, revealedStage2Text]);

  if (iconState === "hidden") return null;

  const finalMode = iconState === "final-review";
  const busy = finalMode ? reviewLoading : loading;
  const shownReview = review ?? savedReview;

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (
      next &&
      finalMode &&
      !shownReview &&
      !reviewLoading &&
      revealedStage2Text
    ) {
      finalStartedRef.current = true;
      void runReview(currentWork(), revealedStage2Text);
    }
  }

  function retry() {
    if (finalMode) {
      finalStartedRef.current = true;
      void runReview(
        currentWork(),
        revealedStage2Text ?? lastStage2Ref.current ?? "",
      );
    } else {
      void runMessage(currentWork());
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={
          open
            ? `Close guide from ${persona.name}`
            : `Open guide from ${persona.name}`
        }
        aria-expanded={open}
        className="glass-raised glass-spec fixed bottom-4 left-4 z-50 grid size-14 place-items-center rounded-full text-[var(--accent-signal)] shadow-[0_0_0_1px_color-mix(in_oklab,var(--accent-signal)_30%,transparent),inset_0_0_0_3px_color-mix(in_oklab,var(--glass-highlight)_40%,transparent)] transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none active:translate-y-0 motion-reduce:transition-none"
      >
        <span
          aria-hidden="true"
          className="absolute inset-1.5 rounded-full border border-[var(--accent-signal)]/25"
        />
        {open ? (
          <X className="size-5 transition-transform duration-300" />
        ) : (
          <Feather className="size-5 transition-transform duration-300 hover:-rotate-12" />
        )}
        {busy && !open ? (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 size-2.5 animate-pulse rounded-full bg-[var(--accent-signal)]"
          />
        ) : null}
      </button>

      <aside
        role="dialog"
        aria-modal="false"
        aria-label={`Guide from ${persona.name}`}
        aria-hidden={!open}
        inert={!open}
        className={cn(
          "glass-raised glass-edge-line fixed bottom-24 left-3 z-50 flex max-h-[min(82vh,680px)] w-[min(420px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl transition-all duration-300 ease-out motion-reduce:transition-none sm:left-4",
          open
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none translate-y-4 opacity-0",
        )}
      >
        <header className="flex items-center gap-3 border-b border-border/10 px-4 py-3">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--accent-signal)]/35 bg-[var(--accent-signal-soft)] font-heading text-sm text-[var(--accent-signal)] shadow-[inset_0_1px_0_var(--glass-highlight)]"
          >
            {review?.personaInitial ?? persona.initial}
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 className="truncate text-sm font-medium tracking-tight">
              {review?.personaName ?? persona.name}
            </h2>
            <span className="truncate font-mono text-[0.5rem] tracking-[0.16em] text-muted-foreground uppercase">
              {persona.era} · Symposium-AI
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close guide panel"
            className="glass-quiet ml-auto grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
          >
            <X className="size-3.5" />
          </button>
        </header>

        <div
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4"
          aria-live="polite"
        >
          {finalMode ? (
            <ReviewBody
              personaName={shownReview?.personaName ?? persona.name}
              loading={reviewLoading}
              error={reviewError}
              review={shownReview}
              onRetry={retry}
            />
          ) : (
            <MidResearchBody
              personaName={persona.name}
              loading={loading}
              error={error}
              message={message}
              onRetry={retry}
            />
          )}
        </div>
      </aside>
    </>
  );
}

function MidResearchBody({
  personaName,
  loading,
  error,
  message,
  onRetry,
}: {
  personaName: string;
  loading: boolean;
  error: string | null;
  message: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        {personaName} is reading your work…
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className="text-xs leading-relaxed text-foreground/80">
          {error}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="glass-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.68rem] text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
        >
          <RotateCcw className="size-3" />
          Try again
        </button>
      </div>
    );
  }
  if (!message) {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        Save your work to get a short note from {personaName}. The note gives a
        hint in their own voice without giving the answer away.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="font-mono text-[0.5rem] tracking-[0.2em] text-muted-foreground uppercase">
        Mid-research note · before the reveal
      </span>
      <blockquote className="glass-quiet rounded-2xl rounded-bl-md border-l-2 border-l-[var(--accent-signal)]/50 px-3.5 py-3 text-sm leading-relaxed text-foreground/90">
        {message}
      </blockquote>
    </div>
  );
}

function ReviewBody({
  personaName,
  loading,
  error,
  review,
  onRetry,
}: {
  personaName: string;
  loading: boolean;
  error: string | null;
  review: GuideReview | null;
  onRetry: () => void;
}) {
  if (loading && !review) {
    return (
      <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        {personaName} is writing a full expert review…
      </div>
    );
  }
  if (!review) {
    return (
      <div className="flex flex-col items-start gap-2">
        {error ? (
          <>
            <p
              role="alert"
              className="text-xs leading-relaxed text-foreground/80"
            >
              {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="glass-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.68rem] text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
            >
              <RotateCcw className="size-3" />
              Try again
            </button>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Reveal Stage 2 to receive the full review from {personaName}.
          </p>
        )}
      </div>
    );
  }
  const strengths =
    review.strengths.length > 0 ? review.strengths : review.right;
  const weaknesses =
    review.weaknesses.length > 0
      ? review.weaknesses
      : [...review.different, ...review.close];
  const accuracyNotes = review.factualAccuracy?.notes ?? [];
  const accuracyScore = review.factualAccuracy?.score ?? 0;
  const showAccuracy = accuracyNotes.length > 0 || accuracyScore > 0;
  const hasRichSections =
    strengths.length > 0 ||
    weaknesses.length > 0 ||
    showAccuracy ||
    review.historicalContext.trim().length > 0 ||
    review.fixes.length > 0 ||
    review.nextSteps.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <span className="font-mono text-[0.5rem] tracking-[0.2em] text-muted-foreground uppercase">
        Full review · after the reveal
      </span>

      <section className="glass-raised flex flex-col gap-2 rounded-2xl border-l-2 border-l-[var(--accent-signal)]/60 px-4 py-3.5">
        <span className="inline-flex items-center gap-1.5 font-mono text-[0.5rem] tracking-[0.18em] text-[var(--accent-signal)] uppercase">
          <Feather className="size-3" aria-hidden="true" />
          Final verdict
        </span>
        {review.verdictTitle ? (
          <h3 className="font-heading text-base leading-snug tracking-tight text-foreground">
            {review.verdictTitle}
          </h3>
        ) : null}
        <p className="text-sm leading-relaxed text-foreground/90">
          {review.verdict}
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Meter label="How close" value={review.closeness} />
        <Meter label="Efficient path" value={review.efficiency} />
        {showAccuracy ? (
          <div className="sm:col-span-2">
            <Meter label="Factual accuracy" value={accuracyScore} />
          </div>
        ) : null}
      </section>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Updating the review…
        </div>
      ) : null}

      {error ? (
        <div className="flex flex-col items-start gap-2">
          <p
            role="alert"
            className="text-xs leading-relaxed text-foreground/80"
          >
            {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="glass-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.68rem] text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
          >
            <RotateCcw className="size-3" />
            Try again
          </button>
        </div>
      ) : null}

      {strengths.length > 0 ? (
        <ReviewList
          title="Strengths"
          icon={<Check className="size-3" aria-hidden="true" />}
          items={strengths}
          tone="positive"
        />
      ) : null}

      {weaknesses.length > 0 ? (
        <ReviewList
          title="Weaknesses"
          icon={<AlertTriangle className="size-3" aria-hidden="true" />}
          items={weaknesses}
          tone="attention"
        />
      ) : null}

      {showAccuracy ? (
        <section className="flex flex-col gap-2">
          <SectionHeading
            icon={<ShieldCheck className="size-3" aria-hidden="true" />}
          >
            Factual accuracy
          </SectionHeading>
          {accuracyNotes.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {accuracyNotes.map((note, index) => (
                <li
                  key={`accuracy-${index}`}
                  className="glass-quiet rounded-xl px-3 py-2 text-xs leading-relaxed text-foreground/85"
                >
                  {note}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {review.historicalContext.trim() ? (
        <section className="flex flex-col gap-2">
          <SectionHeading
            icon={<BookOpen className="size-3" aria-hidden="true" />}
          >
            Historical context
          </SectionHeading>
          <p className="glass-quiet rounded-xl px-3.5 py-3 text-xs leading-relaxed text-foreground/85">
            {review.historicalContext}
          </p>
        </section>
      ) : null}

      {review.fixes.length > 0 ? (
        <section className="flex flex-col gap-2">
          <SectionHeading
            icon={<Wrench className="size-3" aria-hidden="true" />}
          >
            Specific fixes
          </SectionHeading>
          <ol className="flex flex-col gap-2">
            {review.fixes.map((item, index) => (
              <li
                key={`fix-${index}`}
                className="glass-quiet flex flex-col gap-1.5 rounded-xl px-3.5 py-2.5"
              >
                <p className="text-xs leading-relaxed text-foreground/90">
                  <span className="mr-1.5 font-mono text-[0.6rem] text-muted-foreground">
                    {index + 1}.
                  </span>
                  {item.issue}
                </p>
                <p className="border-l-2 border-l-[var(--accent-signal)]/45 pl-2.5 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-mono text-[0.55rem] tracking-[0.14em] text-[var(--accent-signal)] uppercase">
                    Fix{" "}
                  </span>
                  {item.fix}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {review.nextSteps.length > 0 ? (
        <section className="flex flex-col gap-2">
          <SectionHeading
            icon={<ArrowRight className="size-3" aria-hidden="true" />}
          >
            Next steps
          </SectionHeading>
          <ol className="flex flex-col gap-1.5">
            {review.nextSteps.map((step, index) => (
              <li
                key={`next-${index}`}
                className="flex items-start gap-2.5 text-xs leading-relaxed text-foreground/85"
              >
                <span className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border border-border/15 bg-foreground/5 font-mono text-[0.55rem] text-muted-foreground">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {!hasRichSections ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          This is an earlier saved review. Open the guide again after a new
          reveal to get the full structured review.
        </p>
      ) : null}
    </div>
  );
}

function SectionHeading({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <h3 className="inline-flex items-center gap-1.5 font-mono text-[0.55rem] tracking-[0.18em] text-muted-foreground uppercase">
      {icon}
      {children}
    </h3>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-[0.55rem] tracking-[0.18em] text-muted-foreground uppercase">
          {label}
        </span>
        <span className="font-mono text-[0.65rem] text-foreground/85">
          {clamped}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10"
      >
        <div
          className="h-full rounded-full bg-[var(--accent-signal)] transition-all duration-500"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

function ReviewList({
  title,
  icon,
  items,
  tone,
}: {
  title: string;
  icon?: React.ReactNode;
  items: string[];
  tone?: "positive" | "attention";
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <SectionHeading icon={icon}>{title}</SectionHeading>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, index) => (
          <li
            key={`${title}-${index}`}
            className={cn(
              "glass-quiet flex items-start gap-2 rounded-xl border-l-2 px-3 py-2 text-xs leading-relaxed text-foreground/85",
              tone === "positive"
                ? "border-l-[var(--accent-signal)]/55"
                : "border-l-border-strong/40",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "mt-1.5 size-1.5 shrink-0 rounded-full",
                tone === "positive"
                  ? "bg-[var(--accent-signal)]"
                  : "bg-muted-foreground/70",
              )}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
