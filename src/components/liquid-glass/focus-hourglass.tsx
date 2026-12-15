"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_DURATION_SECONDS = 25 * 60;
const MIN_DURATION_SECONDS = 60;
const MAX_DURATION_SECONDS = 24 * 60 * 60;
const STORAGE_KEY = "symposium:focus-duration:v1";
const PARTICLE_COUNT = 210;
const CANVAS_WIDTH = 160;
const CANVAS_HEIGHT = 222;
const MAX_DPR = 2;
const TRANSIT_WINDOW = 0.035;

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

type Particle = {
  topX: number;
  topY: number;
  bottomX: number;
  bottomY: number;
  threshold: number;
};

function makeParticles(): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, (_, index) => ({
    topX: 34 + Math.random() * 92,
    topY: 18 + Math.random() * 78,
    bottomX: 34 + Math.random() * 92,
    bottomY: 136 + Math.random() * 72,
    threshold: (index + Math.random()) / PARTICLE_COUNT,
  }));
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<(() => void) | null>(null);
  const particlesRef = useRef<Particle[]>(makeParticles());
  const sandColorRef = useRef("#ffffff");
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;

    const refreshColor = () => {
      sandColorRef.current =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--foreground")
          .trim() || "#ffffff";
    };
    refreshColor();
    const themeObserver = new MutationObserver(refreshColor);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(CANVAS_WIDTH * dpr);
      canvas.height = Math.round(CANVAS_HEIGHT * dpr);
      canvas.style.width = `${CANVAS_WIDTH}px`;
      canvas.style.height = `${CANVAS_HEIGHT}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const drawFrame = () => {
      const currentProgress = Math.min(
        1,
        Math.max(
          0,
          1 - remainingRef.current / Math.max(1, durationRef.current),
        ),
      );
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = sandColorRef.current;
      ctx.globalAlpha = 0.78;
      for (const particle of particlesRef.current) {
        let x = particle.topX;
        let y = particle.topY;
        if (currentProgress >= particle.threshold + TRANSIT_WINDOW) {
          x = particle.bottomX;
          y = particle.bottomY;
        } else if (currentProgress > particle.threshold) {
          const local = (currentProgress - particle.threshold) / TRANSIT_WINDOW;
          const eased = local * local * (3 - 2 * local);
          x =
            local < 0.5
              ? particle.topX + (80 - particle.topX) * (local * 2)
              : 80 + (particle.bottomX - 80) * ((local - 0.5) * 2);
          y = particle.topY + (particle.bottomY - particle.topY) * eased;
        }
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    drawRef.current = drawFrame;

    if (reducedMotion || !running) {
      drawFrame();
      themeObserver.disconnect();
      return () => {
        themeObserver.disconnect();
      };
    }

    let rafId = 0;
    const frame = () => {
      drawFrame();
      rafId = window.requestAnimationFrame(frame);
    };
    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    const start = () => {
      if (!rafId && !document.hidden)
        rafId = window.requestAnimationFrame(frame);
    };
    const onVisibilityChange = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    start();

    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      themeObserver.disconnect();
      drawRef.current = null;
    };
  }, [running, reducedMotion]);

  useEffect(() => {
    if (running) return;
    drawRef.current?.();
  }, [running, remainingSeconds, durationSeconds, reducedMotion]);

  return (
    <div className="flex flex-col items-center gap-6">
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
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-2 top-1/3 bottom-1/4 rounded-[50%] bg-[radial-gradient(ellipse,var(--glass-highlight),transparent_70%)]"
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
              height="1.6"
              fill="var(--glass-highlight)"
              className="transition-[y] duration-700 ease-linear"
            />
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
              className="h-9 w-14 rounded-lg border border-[var(--border)] bg-foreground/4 px-2 text-xs text-foreground focus:outline-none"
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
              className="h-9 w-14 rounded-lg border border-[var(--border)] bg-foreground/4 px-2 text-xs text-foreground focus:outline-none"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
