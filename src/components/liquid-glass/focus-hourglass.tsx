"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_TOTAL_SECONDS = 25 * 60;
const BULB_HEIGHT = 86;
const BULB_TOP = 10;
const BULB_BOTTOM_Y = 126;

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Focus hourglass: two glass chambers, one draining stream and a glowing neck.
 * The sand height is bound to the timer, so the shape is the progress bar.
 */
export function FocusHourglass({
  totalSeconds = DEFAULT_TOTAL_SECONDS,
  onComplete,
}: {
  totalSeconds?: number;
  onComplete?: (seconds: number) => void;
}) {
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);
  const remainingRef = useRef(totalSeconds);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      remainingRef.current = Math.max(0, remainingRef.current - 1);
      setRemaining(remainingRef.current);
      if (remainingRef.current === 0) {
        setRunning(false);
        onComplete?.(totalSeconds);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, onComplete, totalSeconds]);

  const progress = 1 - remaining / totalSeconds;
  // The top chamber drains from the top edge down; the lower one fills up.
  const topSandHeight = BULB_HEIGHT * (1 - progress);
  const topSandY = BULB_TOP + BULB_HEIGHT * progress;
  const bottomSandHeight = BULB_HEIGHT * progress;
  const bottomSandY = BULB_BOTTOM_Y + BULB_HEIGHT * (1 - progress);
  const streaming = running && progress > 0.001 && progress < 0.999;

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="text-center">
        <p className="text-[0.65rem] tracking-[0.34em] text-muted-foreground uppercase">
          {running ? "Focus" : remaining === 0 ? "Session complete" : "Ready"}
        </p>
        <p className="text-glow mt-2 font-mono text-2xl tracking-[0.12em] text-foreground tabular-nums">
          {formatTime(remaining)}
        </p>
      </div>

      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute inset-x-2 top-1/3 bottom-1/4 rounded-[50%] bg-[radial-gradient(ellipse,var(--glass-highlight),transparent_70%)]"
        />
        <svg
          viewBox="0 0 160 222"
          className="relative h-56 w-40"
          role="img"
          aria-label={`Focus timer, ${formatTime(remaining)} remaining`}
        >
          <defs>
            <linearGradient id="hourglass-sand" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="var(--foreground)" />
              <stop offset="45%" stopColor="var(--entity-self-observation)" />
              <stop offset="100%" stopColor="var(--entity-self-string)" />
            </linearGradient>
            <linearGradient id="hourglass-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--glass-highlight)" />
              <stop offset="45%" stopColor="var(--glass-highlight)" />
              <stop offset="100%" stopColor="var(--glass-highlight)" />
            </linearGradient>
            <linearGradient id="hourglass-stream" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--glass-highlight)" />
              <stop offset="30%" stopColor="var(--glass-highlight)" />
              <stop offset="100%" stopColor="var(--glass-highlight)" />
            </linearGradient>
            <radialGradient id="hourglass-glow">
              <stop offset="0%" stopColor="var(--glass-highlight)" />
              <stop offset="100%" stopColor="var(--glass-highlight)" />
            </radialGradient>
            <clipPath id="hourglass-top">
              <rect x="22" y="10" width="116" height="86" rx="24" />
            </clipPath>
            <clipPath id="hourglass-bottom">
              <rect x="22" y="126" width="116" height="86" rx="24" />
            </clipPath>
          </defs>

          {/* sand */}
          <g clipPath="url(#hourglass-top)">
            <rect
              x="22"
              y={topSandY}
              width="116"
              height={topSandHeight + 1}
              fill="url(#hourglass-sand)"
              className="transition-[y,height] duration-700 ease-linear"
            />
            {/* meniscus: the lit top surface of the sand */}
            <rect
              x="22"
              y={topSandY}
              width="116"
              height="1.6"
              fill="var(--glass-highlight)"
              className="transition-[y] duration-700 ease-linear"
            />
            {/* glass sheen over the sand, so it reads as sand behind glass */}
            <rect
              x="22"
              y="10"
              width="116"
              height="86"
              fill="var(--glass-highlight)"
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
              height="1.6"
              fill="var(--glass-highlight)"
              className="transition-[y] duration-700 ease-linear"
            />
          </g>

          {/* falling stream */}
          <rect
            x="78"
            y="98"
            width="4"
            height="30"
            rx="2"
            fill="url(#hourglass-stream)"
            className={cn(
              "transition-opacity duration-500",
              streaming ? "opacity-100" : "opacity-0",
            )}
          />

          {/* glass bodies */}
          <rect
            x="22"
            y="10"
            width="116"
            height="86"
            rx="24"
            fill="var(--glass-highlight)"
            stroke="url(#hourglass-rim)"
            strokeWidth="1.4"
          />
          <rect
            x="22"
            y="126"
            width="116"
            height="86"
            rx="24"
            fill="var(--glass-highlight)"
            stroke="url(#hourglass-rim)"
            strokeWidth="1.4"
          />
          <rect
            x="74"
            y="96"
            width="12"
            height="30"
            rx="6"
            fill="var(--glass-highlight)"
            stroke="var(--glass-highlight)"
            strokeWidth="1.2"
          />

          {/* highlights */}
          <path
            d="M34 26c0-6 5-11 11-11h20"
            stroke="var(--glass-highlight)"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M34 142c0-6 5-11 11-11h20"
            stroke="var(--glass-highlight)"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />

          {/* neck glow */}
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

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((value) => !value)}
          disabled={remaining === 0}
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
          onClick={() => {
            setRunning(false);
            remainingRef.current = totalSeconds;
            setRemaining(totalSeconds);
          }}
          aria-label="Reset timer"
          className="glass-quiet grid size-10 place-items-center rounded-full transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground"
        >
          <RotateCcw className="size-3.5 transition-transform duration-500 hover:rotate-180" />
        </button>
      </div>
    </div>
  );
}
