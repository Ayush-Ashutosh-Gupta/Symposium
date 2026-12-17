"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_DURATION_SECONDS = 25 * 60;
const MIN_DURATION_SECONDS = 60;
const MAX_DURATION_SECONDS = 24 * 60 * 60;
const STORAGE_KEY = "symposium:focus-duration:v1";
const CANVAS_WIDTH = 160;
const CANVAS_HEIGHT = 222;

function clampDuration(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_DURATION_SECONDS;
  return Math.min(
    MAX_DURATION_SECONDS,
    Math.max(MIN_DURATION_SECONDS, Math.round(value)),
  );
}

function formatTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function FocusHourglass({
  totalSeconds: totalSecondsProp,
  onComplete,
}: {
  totalSeconds?: number;
  onComplete?: (seconds: number) => void;
}) {
  const initialDuration = clampDuration(
    totalSecondsProp ?? DEFAULT_DURATION_SECONDS,
  );
  const savedInitialDuration =
    typeof window === "undefined"
      ? initialDuration
      : (() => {
          try {
            const saved = window.localStorage.getItem(STORAGE_KEY);
            return saved !== null
              ? clampDuration(Number(saved))
              : initialDuration;
          } catch {
            return initialDuration;
          }
        })();
  const [durationSeconds, setDurationSeconds] = useState(savedInitialDuration);
  const [remainingSeconds, setRemainingSeconds] =
    useState(savedInitialDuration);
  const [running, setRunning] = useState(false);
  const remainingRef = useRef(savedInitialDuration);
  const durationRef = useRef(savedInitialDuration);
  const [reducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      remainingRef.current = Math.max(0, remainingRef.current - 1);
      setRemainingSeconds(remainingRef.current);
      if (remainingRef.current === 0) {
        setRunning(false);
        onComplete?.(durationRef.current);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, onComplete]);

  const applyDuration = (nextSeconds: number) => {
    const next = clampDuration(nextSeconds);
    setDurationSeconds(next);
    durationRef.current = next;
    remainingRef.current = next;
    setRemainingSeconds(next);
    setRunning(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Storage blocked: the duration lasts for this visit only.
    }
  };

  const hours = Math.floor(durationSeconds / 3600);
  const minutes = Math.floor((durationSeconds % 3600) / 60);

  const progress =
    durationSeconds > 0 ? 1 - remainingSeconds / durationSeconds : 0;
  const topSandHeight = 86 * (1 - progress);
  const topSandY = 10 + 86 * progress;
  const bottomSandHeight = 86 * progress;
  const bottomSandY = 126 + 86 * (1 - progress);
  const streaming =
    running && progress > 0.001 && progress < 0.999 && !reducedMotion;

  return (
    <div className="focus-hourglass flex flex-col items-center gap-6">
      <style>{`
        @keyframes symposium-grain-fall {
          0% { transform: translateY(0); opacity: 0; }
          12% { opacity: 1; }
          88% { opacity: 1; }
          100% { transform: translateY(86px); opacity: 0; }
        }
        .focus-grain { animation: symposium-grain-fall 0.85s linear infinite; transform-box: view-box; transform-origin: center; }
        .focus-hourglass {
          --hourglass-rim-hi: color-mix(in oklab, var(--accent-signal) 58%, var(--foreground));
          --hourglass-rim-lo: color-mix(in oklab, var(--accent-signal) 82%, transparent);
          --hourglass-spec: color-mix(in oklab, var(--foreground) 38%, transparent);
          --hourglass-spec-strong: color-mix(in oklab, var(--foreground) 58%, transparent);
          --hourglass-well: color-mix(in oklab, var(--foreground) 5%, transparent);
          --hourglass-sand-mid: color-mix(in oklab, var(--entity-self-observation) 78%, var(--accent-signal));
          --hourglass-glow: color-mix(in oklab, var(--accent-signal) 60%, transparent);
          --hourglass-neck: color-mix(in oklab, var(--accent-signal) 16%, transparent);
        }
        @media (prefers-reduced-motion: reduce) {
          .focus-grain { animation: none; }
        }
      `}</style>
      <div className="text-center">
        <p className="text-[0.65rem] tracking-[0.34em] text-muted-foreground uppercase">
          {running
            ? "Focus"
            : remainingSeconds === 0
              ? "Session complete"
              : "Ready"}
        </p>
        <p className="text-glow mt-2 font-mono text-2xl tracking-[0.12em] text-foreground tabular-nums">
          {formatTime(remainingSeconds)}
        </p>
      </div>

      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute inset-x-2 top-1/3 bottom-1/4 rounded-[50%] bg-[radial-gradient(ellipse,var(--accent-signal-soft),transparent_70%)]"
        />
        <svg
          viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
          className="relative h-56 w-40"
          role="img"
          aria-label={`Focus timer, ${formatTime(remainingSeconds)} remaining`}
        >
          <defs>
            <linearGradient id="hourglass-sand" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="var(--foreground)" />
              <stop offset="45%" stopColor="var(--hourglass-sand-mid)" />
              <stop offset="100%" stopColor="var(--accent-signal)" />
            </linearGradient>
            <linearGradient id="hourglass-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--hourglass-rim-hi)" />
              <stop offset="55%" stopColor="var(--accent-signal)" />
              <stop offset="100%" stopColor="var(--hourglass-rim-lo)" />
            </linearGradient>
            <linearGradient id="hourglass-stream" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent-signal)" />
              <stop offset="100%" stopColor="var(--hourglass-rim-hi)" />
            </linearGradient>
            <radialGradient id="hourglass-glow">
              <stop
                offset="0%"
                stopColor="var(--hourglass-glow)"
                stopOpacity="0.85"
              />
              <stop
                offset="55%"
                stopColor="var(--hourglass-glow)"
                stopOpacity="0.35"
              />
              <stop
                offset="100%"
                stopColor="var(--hourglass-glow)"
                stopOpacity="0"
              />
            </radialGradient>
            <clipPath id="hourglass-top">
              <rect x="22" y="10" width="116" height="86" rx="24" />
            </clipPath>
            <clipPath id="hourglass-bottom">
              <rect x="22" y="126" width="116" height="86" rx="24" />
            </clipPath>
          </defs>

          <g clipPath="url(#hourglass-top)">
            <rect
              x="22"
              y={topSandY}
              width="116"
              height={topSandHeight + 1}
              fill="url(#hourglass-sand)"
              className="transition-[y,height] duration-700 ease-linear"
            />
            <rect
              x="22"
              y={topSandY}
              width="116"
              height="1.8"
              fill="var(--hourglass-spec-strong)"
              className="transition-[y] duration-700 ease-linear"
            />
            <rect
              x="22"
              y="10"
              width="116"
              height="86"
              fill="var(--hourglass-well)"
            />
          </g>
          <g clipPath="url(#hourglass-bottom)">
            <rect
              x="22"
              y={bottomSandY}
              width="116"
              height={bottomSandHeight + 1}
              fill="url(#hourglass-sand)"
              opacity="0.9"
              className="transition-[y,height] duration-700 ease-linear"
            />
            <rect
              x="22"
              y={bottomSandY}
              width="116"
              height="1.8"
              fill="var(--hourglass-spec-strong)"
              className="transition-[y] duration-700 ease-linear"
            />
          </g>

          {streaming && (
            <g>
              {[74, 78, 82, 86].map((cx, i) => (
                <circle
                  key={cx}
                  cx={cx}
                  cy="98"
                  r="1.6"
                  fill="var(--foreground)"
                  className="focus-grain"
                  style={{ animationDelay: `${i * 0.22}s` }}
                />
              ))}
              {[70, 76, 82, 88].map((cx, i) => (
                <circle
                  key={`l-${cx}`}
                  cx={cx}
                  cy="126"
                  r="1.4"
                  fill="var(--foreground)"
                  className="focus-grain"
                  style={{
                    animationDelay: `${i * 0.3}s`,
                    animationDuration: "1.1s",
                  }}
                />
              ))}
            </g>
          )}

          <rect
            x="78"
            y="98"
            width="4"
            height="30"
            rx="2"
            fill="url(#hourglass-stream)"
            className={cn(
              "transition-opacity duration-500",
              streaming ? "opacity-80" : "opacity-0",
            )}
          />

          <rect
            x="22"
            y="10"
            width="116"
            height="86"
            rx="24"
            fill="var(--hourglass-well)"
            stroke="url(#hourglass-rim)"
            strokeWidth="1.8"
          />
          <rect
            x="22"
            y="126"
            width="116"
            height="86"
            rx="24"
            fill="var(--hourglass-well)"
            stroke="url(#hourglass-rim)"
            strokeWidth="1.8"
          />
          <rect
            x="74"
            y="96"
            width="12"
            height="30"
            rx="6"
            fill="var(--hourglass-neck)"
            stroke="var(--accent-signal)"
            strokeWidth="1.5"
          />

          <path
            d="M34 26c0-6 5-11 11-11h20"
            stroke="var(--hourglass-spec-strong)"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M34 142c0-6 5-11 11-11h20"
            stroke="var(--hourglass-spec-strong)"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M40 30c0-4 3-7 7-7h14"
            stroke="var(--hourglass-spec)"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />
          <path
            d="M40 146c0-4 3-7 7-7h14"
            stroke="var(--hourglass-spec)"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />

          <circle
            cx="80"
            cy="111"
            r="16"
            fill="url(#hourglass-glow)"
            className={cn(
              "transition-opacity duration-500",
              streaming ? "opacity-100" : "opacity-35",
            )}
          />
          <circle cx="80" cy="111" r="2.4" fill="var(--foreground)" />
        </svg>
      </div>

      <div className="flex flex-col items-center gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((value) => !value)}
            disabled={remainingSeconds === 0}
            className="glass-raised group inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {running ? (
              <Pause className="size-3.5 transition-transform duration-300 group-hover:scale-110" />
            ) : (
              <Play className="size-3.5 transition-transform duration-300 group-hover:scale-110" />
            )}
            {running ? "Pause" : "Start focus"}
          </button>
          <button
            type="button"
            onClick={() => applyDuration(DEFAULT_DURATION_SECONDS)}
            aria-label="Reset timer to 25 minutes"
            className="glass-quiet grid size-10 place-items-center rounded-full transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground"
          >
            <RotateCcw className="size-3.5 transition-transform duration-500 hover:rotate-180" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            Hours
            <input
              type="number"
              min={0}
              max={24}
              value={hours}
              onChange={(event) => {
                const nextHours = Number(event.target.value);
                applyDuration(nextHours * 3600 + minutes * 60);
              }}
              className="h-9 w-14 rounded-lg border border-[var(--border-strong)] bg-foreground/6 px-2 text-xs text-foreground transition-colors duration-200 focus:border-[var(--accent-signal)] focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            Minutes
            <input
              type="number"
              min={0}
              max={59}
              value={minutes}
              onChange={(event) => {
                const nextMinutes = Number(event.target.value);
                applyDuration(hours * 3600 + nextMinutes * 60);
              }}
              className="h-9 w-14 rounded-lg border border-[var(--border-strong)] bg-foreground/6 px-2 text-xs text-foreground transition-colors duration-200 focus:border-[var(--accent-signal)] focus:outline-none"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
