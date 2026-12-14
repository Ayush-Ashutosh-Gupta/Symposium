"use client";

import { useState } from "react";
import { GitCompareArrows, RefreshCw } from "lucide-react";
import { AutoTextarea } from "@/components/workspace/auto-textarea";
import { compareAction } from "@/app/(app)/workspace/actions";
import type { Comparison } from "@/lib/entities/comparison";
import type { Stage2 } from "@/lib/entities/content";
import type { GuestApi } from "@/lib/guest/api";
import { cn } from "@/lib/utils";

type Props = {
  entityId: string;
  title: string;
  /** Current Stage 2 body, for the record and for the Stage 2 choice. */
  stage2: Stage2 | null;
  /** Whether Stage 2 has been revealed. Hidden until then. */
  revealed: boolean;
  initialComparison?: Comparison | null;
  guest?: GuestApi;
  onError?: (message: string) => void;
  onDone?: (message: string) => void;
};

function recordText(stage2: Stage2): string {
  return [
    stage2.explanation,
    stage2.mechanisms,
    stage2.history,
    stage2.mathematics,
    ...stage2.principles,
    ...stage2.applications,
    ...stage2.examples,
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n\n");
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(100, Math.max(0, value)));
}

/** Overlap diagram: your answer against the record, as two rings. */
function OverlapDiagram({ closeness }: { closeness: number }) {
  const score = clampScore(closeness);
  const cx = 70;
  const cy = 62;
  const r = 48;
  const x2 = cx + Math.max(6, 62 - score * 0.42);
  return (
    <figure className="flex flex-col items-center gap-2">
      <svg
        viewBox="0 0 200 124"
        className="w-full max-w-[260px]"
        role="img"
        aria-label={`Closeness ${score} out of 100. The overlap between your answer and the record grows as the score rises.`}
      >
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          opacity="0.85"
        />
        <circle
          cx={x2}
          cy={cy}
          r={r}
          fill="currentColor"
          opacity="0.14"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <text
          x={cx - 18}
          y={cy + 4}
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
        >
          You
        </text>
        <text
          x={x2 + 18}
          y={cy + 4}
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
        >
          Record
        </text>
      </svg>
      <figcaption className="text-center text-xs leading-relaxed text-muted-foreground">
        Closeness <strong className="text-foreground">{score}/100</strong> —
        solid ring is your answer, dashed ring is the record. More overlap,
        closer match.
      </figcaption>
    </figure>
  );
}

/** Efficiency or gap diagram: two labelled bars, pattern not colour alone. */
function EfficiencyDiagram({
  efficiency,
  closeness,
}: {
  efficiency: number;
  closeness: number;
}) {
  const eff = clampScore(efficiency);
  const gap = 100 - clampScore(closeness);
  const bar = (label: string, value: number, showGap: boolean) => (
    <div key={label} className="flex w-full items-center gap-3">
      <span className="w-24 shrink-0 text-right text-xs text-muted-foreground">
        {label}
      </span>
      <div className="relative h-5 flex-1 overflow-hidden rounded-md border border-border/20 bg-foreground/4">
        <div
          className="absolute inset-y-0 left-0 bg-foreground/55"
          style={{ width: `${value}%` }}
        />
        {showGap ? (
          <div
            className="absolute inset-y-0 bg-transparent"
            style={{
              left: `${value}%`,
              width: `${100 - value}%`,
              backgroundImage:
                "repeating-linear-gradient(45deg, rgba(255,255,255,0.35) 0 5px, transparent 5px 10px)",
            }}
          />
        ) : null}
        <span className="absolute inset-0 flex items-center justify-center font-mono text-[0.65rem] text-foreground">
          {value}
        </span>
      </div>
    </div>
  );
  return (
    <figure className="flex w-full flex-col items-center gap-2.5">
      <div
        className="flex w-full max-w-md flex-col gap-2"
        role="img"
        aria-label={`Efficiency ${eff} out of 100. Gap to close ${gap} out of 100.`}
      >
        {bar("Efficiency", eff, false)}
        {bar("Gap left", gap, true)}
      </div>
      <figcaption className="max-w-md text-center text-xs leading-relaxed text-muted-foreground">
        Efficiency <strong className="text-foreground">{eff}/100</strong>{" "}
        (filled bar). The hatched gap is what the record has that your answer
        does not yet: <strong className="text-foreground">{gap}/100</strong>.
      </figcaption>
    </figure>
  );
}

function PointList({
  title,
  points,
}: {
  title: string;
  points: Comparison["right"];
}) {
  if (points.length === 0) {
    return (
      <div className="flex flex-col gap-1.5">
        <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          {title}
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">None.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
        {title}
      </h3>
      <ul className="flex flex-col gap-2">
        {points.map((item, index) => (
          <li
            key={`${title}-${index}`}
            className="glass-quiet rounded-2xl px-3.5 py-2.5"
          >
            <p className="text-sm leading-relaxed">{item.point}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              You wrote:{" "}
              <span className="text-foreground/85">“{item.quote}”</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Your answer against the record (ADR 0010), directly beneath Stage 2.
 * Hidden until Stage 2 is revealed. Every point quotes your own words.
 * A partial comparison is never shown: it is validated whole, regenerated
 * once by the AI step, and fails loud with a retry.
 */
export function ComparisonPanel({
  entityId,
  title,
  stage2,
  revealed,
  initialComparison,
  guest,
  onError,
  onDone,
}: Props) {
  const [comparison, setComparison] = useState<Comparison | null>(
    initialComparison ?? null,
  );
  const [mode, setMode] = useState<"typed" | "stage2">("typed");
  const [answerText, setAnswerText] = useState(
    () => initialComparison?.answerText ?? "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!revealed || !stage2) return null;

  async function runComparison() {
    if (busy) return;
    const source = mode;
    const typed = answerText.trim();
    const stage2Text = recordText(stage2!);
    const effective = source === "stage2" ? typed || stage2Text : typed;
    if (!effective.trim()) {
      const message =
        source === "stage2"
          ? "There is no Stage 2 answer to use yet."
          : "Write your answer first, or use your Stage 2 answer.";
      setError(message);
      onError?.(message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (guest) {
        const response = await fetch("/api/guest-ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entityId,
            target: "comparison",
            consent: true,
            title,
            text: effective,
            recordText: stage2Text,
            source,
            entityType: "observation",
            aiConsentForPersonal: guest.stats.profile.aiConsentForPersonal,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          ok: boolean;
          message?: string;
          comparison?: Comparison;
        };
        if (!data.ok || !data.comparison) {
          const message =
            data.message ?? "The comparison did not complete. Try again.";
          setError(message);
          onError?.(message);
          return;
        }
        const saved = await guest.saveComparison({
          id: entityId,
          comparison: data.comparison,
          answerText: effective,
        });
        if (!saved.ok) {
          setError(saved.message ?? "The comparison was not saved.");
          return;
        }
        setComparison(data.comparison);
        onDone?.("Comparison saved.");
        return;
      }
      const result = await compareAction({
        id: entityId,
        source,
        answerText: source === "typed" ? typed : undefined,
      });
      if (!result.ok) {
        setError(result.message);
        onError?.(result.message);
        return;
      }
      setComparison(result.comparison);
      setAnswerText(result.comparison.answerText || effective);
      onDone?.("Comparison saved.");
    } catch {
      const message = "The comparison did not complete. Try again.";
      setError(message);
      onError?.(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Your answer against the record"
      className="glass glass-edge-line flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-medium tracking-tight">
            Your answer against the record
          </h2>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            Write your own answer, or use your Stage 2 answer. Each point quotes
            your own words. No vague praise.
          </p>
        </div>
        <GitCompareArrows
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </header>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Compare with
        </legend>
        <div
          className="flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Answer choice"
        >
          {[
            { value: "typed" as const, label: "My written answer" },
            { value: "stage2" as const, label: "My Stage 2 answer" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={mode === option.value}
              onClick={() => setMode(option.value)}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-3.5 py-2 text-xs transition-all duration-300 sm:min-h-0",
                "hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none",
                mode === option.value
                  ? "border-border/35 bg-foreground/16 text-foreground"
                  : "border-border/12 bg-foreground/4 text-muted-foreground hover:border-border-strong/22 hover:text-foreground/85",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      {mode === "typed" ? (
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
            Your answer
          </span>
          <AutoTextarea
            value={answerText}
            onChange={(event) => setAnswerText(event.target.value)}
            rows={4}
            maxLength={20000}
            placeholder="Write what you think happened, in your own words…"
            className="rounded-xl border border-border/10 bg-foreground/4 px-3.5 py-3 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          />
          <span className="text-[0.6rem] text-muted-foreground">
            {answerText.length}/20000 · quotes come from these words
          </span>
        </label>
      ) : (
        <p className="glass-quiet rounded-2xl px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
          This compares your Stage 2 answer with the record. If you also wrote
          an answer above, switch to “My written answer” to compare that text
          instead.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void runComparison()}
          className="glass-raised sheen inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={cn("size-3.5", busy && "animate-spin")}
            aria-hidden
          />
          {busy
            ? "Comparing…"
            : comparison
              ? "Compare again"
              : "Compare my answer"}
        </button>
        {error ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runComparison()}
            className="glass-quiet inline-flex min-h-11 items-center rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-60 sm:min-h-0"
          >
            Try again
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-xs leading-relaxed text-foreground/85">
          {error} Nothing partial was saved.
        </p>
      ) : null}

      {comparison ? (
        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <OverlapDiagram closeness={comparison.closeness} />
            <EfficiencyDiagram
              efficiency={comparison.efficiency}
              closeness={comparison.closeness}
            />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Compared with{" "}
            {comparison.source === "stage2"
              ? "your Stage 2 answer"
              : "your written answer"}
            {comparison.createdAt
              ? ` · ${new Date(comparison.createdAt).toLocaleDateString()}`
              : ""}
          </p>
          <PointList title="What you got right" points={comparison.right} />
          <PointList title="What you missed" points={comparison.missed} />
          <PointList
            title="What the record does not support"
            points={comparison.unsupported}
          />
        </div>
      ) : null}
    </section>
  );
}
