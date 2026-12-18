"use client";

import { useEffect, useState, useRef } from "react";
import {
  defaultBackgroundMix,
  entryWeights,
  readSavedBackgroundMix,
} from "@/lib/theme/background-mix";
import { type ThemeId } from "@/lib/theme/presets";
import { GRID_LENS_RADIUS, gridBendInto } from "@/lib/theme/grid-lens";
import {
  MAX_STRING_THREADS,
  STRING_RADIUS,
  buildFloatDots,
  floatDotPosition,
  selectStringThreads,
  type FloatDot,
  type FloatDotPoint,
} from "@/lib/theme/float-strings";
import { useDevice } from "@/hooks/use-device";

const MAX_DPR = 2;
const DOT_SPACING_DESKTOP = 24;
const DOT_SPACING_PHONE = 20;
const GRID_SPACING_DESKTOP = 88;
const GRID_SPACING_PHONE = 64;
const DOT_RADIUS_BASE = 1.25;

const cursorInfluence = 150;
const GRID_SAMPLE_STEP = 4;

function clampTheme(value: string | undefined): ThemeId {
  return (value as ThemeId) || "graphite-dark";
}

function pseudoRandom(index: number): number {
  const value = Math.sin(index * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

const runningRef = { current: false } as React.MutableRefObject<boolean>;
let rafRef = 0;

function pickColorFromWeights(
  entries: { color: string; percent: number }[],
  weights: number[],
  index: number,
): string {
  const r = pseudoRandom(index + 1);
  let acc = 0;
  for (let i = 0; i < entries.length; i += 1) {
    acc += weights[i] ?? 0;
    if (r < acc) return entries[i].color;
  }
  return entries[entries.length - 1]?.color ?? "#ffffff";
}

export function AmbientBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const device = useDevice();
  const phone = device !== "desktop";
  const cursor = useRef({ x: 0, y: 0, seen: false });
  const [isHydrated, setIsHydrated] = useState(false);
  const didUpdateRef = useRef(false);

  useEffect(() => {
    if (!didUpdateRef.current) {
      didUpdateRef.current = true;
      setIsHydrated(true);
    }
    const canvas = canvasRef.current;
    if (!isHydrated) {
      // During hydration, render canvas branch to match server HTML
      return;
    }
    if (phone) {
      // Touch-friendly: no canvas animation, no lag. Glow follows touch via CSS vars.
      const onTouch = (event: Event) => {
        const touch =
          "touches" in event &&
          (event as TouchEvent).touches &&
          (event as TouchEvent).touches.length > 0
            ? (event as TouchEvent).touches[0]
            : "changedTouches" in event &&
                (event as TouchEvent).changedTouches &&
                (event as TouchEvent).changedTouches.length > 0
              ? (event as TouchEvent).changedTouches[0]
              : null;
        if (!touch || !glowRef.current) return;
        glowRef.current.style.setProperty("--touch-x", `${touch.clientX}px`);
        glowRef.current.style.setProperty("--touch-y", `${touch.clientY}px`);
      };
      for (const name of ["touchstart", "touchmove"]) {
        window.addEventListener(name, onTouch, { passive: true });
      }
      return () => {
        for (const name of ["touchstart", "touchmove"]) {
          window.removeEventListener(name, onTouch);
        }
      };
    }

    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;

    const currentMix = () => {
      const saved = readSavedBackgroundMix();
      if (saved) return saved;
      return defaultBackgroundMix(
        clampTheme(document.documentElement.dataset.theme),
      );
    };

    let floatDots: FloatDot[] = [];
    let floatDotKey = "";
    let dotPoints: FloatDotPoint[] = [];
    let paletteKey = "";
    const palette = { dot: "", glow: "", thread: "" };

    const paint = () => {
      const { width, height, dpr } = size;
      if (width === 0 || height === 0) return;
      const rawPattern = document.documentElement.dataset.pattern;
      const pattern =
        rawPattern === "dots" || rawPattern === "strings" ? rawPattern : "grid";
      const compact = width < 640;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;

      // Cursor distance squared from cursor to point (x, y)
      const cursorDistSq = (px: number, py: number) => {
        const dx = px - cursor.current.x;
        const dy = py - cursor.current.y;
        return dx * dx + dy * dy;
      };

      if (pattern === "dots") {
        const mix = currentMix();
        const spacing = compact ? DOT_SPACING_PHONE : DOT_SPACING_DESKTOP;
        const cols = Math.ceil(width / spacing) + 1;
        const rows = Math.ceil(height / spacing) + 1;
        const weights = entryWeights(mix.dots);
        let index = 0;
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            const baseX = col * spacing;
            const baseY = row * spacing;
            const d = cursorDistSq(baseX, baseY);
            let radius = DOT_RADIUS_BASE;
            let posX = baseX;
            let posY = baseY;
            if (d < cursorInfluence * cursorInfluence && d > 0.001) {
              // Expand dots near cursor, push away like ferrofluid
              const progress = 1 - Math.sqrt(d) / cursorInfluence;
              radius = DOT_RADIUS_BASE * (1 + progress * 2.5);
              // Push dot away from cursor
              const dx = baseX - cursor.current.x;
              const dy = baseY - cursor.current.y;
              const push = progress * 14;
              posX = baseX + (dx / Math.max(Math.sqrt(d), 0.001)) * push;
              posY = baseY + (dy / Math.max(Math.sqrt(d), 0.001)) * push;
            }
            ctx.fillStyle = pickColorFromWeights(mix.dots, weights, index);
            ctx.beginPath();
            ctx.arc(posX, posY, radius, 0, Math.PI * 2);
            ctx.fill();
            index += 1;
          }
        }
      } else if (pattern === "strings") {
        const key = `${width}x${height}`;
        if (floatDotKey !== key) {
          floatDotKey = key;
          floatDots = buildFloatDots(width, height);
          dotPoints = floatDots.map(() => ({ x: 0, y: 0 }));
        }
        const themeKey = document.documentElement.dataset.theme ?? "";
        if (paletteKey !== themeKey) {
          paletteKey = themeKey;
          const styles = getComputedStyle(document.documentElement);
          const accent =
            styles.getPropertyValue("--accent-signal").trim() || "currentColor";
          const node =
            styles.getPropertyValue("--graph-node-stroke").trim() ||
            "currentColor";
          const fg =
            styles.getPropertyValue("--foreground").trim() || "currentColor";
          palette.dot = `color-mix(in oklab, ${accent} 28%, ${node})`;
          palette.glow = accent;
          palette.thread = `color-mix(in oklab, ${accent} 55%, ${fg})`;
        }
        const t = performance.now() / 1000;
        for (let i = 0; i < floatDots.length; i += 1) {
          floatDotPosition(floatDots[i], t, dotPoints[i]);
        }
        // All floating dots in one path: cheap even on a large screen.
        ctx.fillStyle = palette.dot;
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        for (let i = 0; i < floatDots.length; i += 1) {
          const p = dotPoints[i];
          ctx.moveTo(p.x + floatDots[i].size, p.y);
          ctx.arc(p.x, p.y, floatDots[i].size, 0, Math.PI * 2);
        }
        ctx.fill();

        if (cursor.current.seen) {
          const cx = cursor.current.x;
          const cy = cursor.current.y;
          const threads = selectStringThreads(
            dotPoints,
            cx,
            cy,
            STRING_RADIUS,
            MAX_STRING_THREADS,
          );
          ctx.lineCap = "round";
          for (const thread of threads) {
            const dx = cx - thread.x;
            const dy = cy - thread.y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            const bow =
              Math.min(10, len * 0.06) * (thread.index % 2 === 0 ? 1 : -1);
            const mx = (thread.x + cx) / 2 + nx * bow;
            const my = (thread.y + cy) / 2 + ny * bow;
            ctx.beginPath();
            ctx.moveTo(thread.x, thread.y);
            ctx.quadraticCurveTo(mx, my, cx, cy);
            // Soft glass glow, then a fine bright thread.
            ctx.strokeStyle = palette.glow;
            ctx.globalAlpha = 0.05 + 0.13 * thread.falloff;
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.strokeStyle = palette.thread;
            ctx.globalAlpha = 0.2 + 0.6 * thread.falloff;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
          // Attached dots pick up a small accent halo.
          ctx.fillStyle = palette.glow;
          for (const thread of threads) {
            ctx.globalAlpha = 0.18 + 0.42 * thread.falloff;
            ctx.beginPath();
            ctx.arc(
              thread.x,
              thread.y,
              floatDots[thread.index].size + 1.3,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      } else {
        const mix = currentMix();
        const spacing = compact ? GRID_SPACING_PHONE : GRID_SPACING_DESKTOP;
        const weights = entryWeights(mix.grid);
        const verticalCount = Math.ceil(width / spacing) + 1;
        const horizontalCount = Math.ceil(height / spacing) + 1;
        const cx = cursor.current.x;
        const cy = cursor.current.y;
        const radius = GRID_LENS_RADIUS;
        const radiusSq = radius * radius;
        const bend = { dx: 0, dy: 0 };
        for (let i = 0; i < verticalCount; i += 1) {
          const baseX = i * spacing;
          ctx.strokeStyle = pickColorFromWeights(mix.grid, weights, i * 37);
          ctx.beginPath();
          const dxCursor = cx - baseX;
          if (dxCursor * dxCursor < radiusSq) {
            // Lens only the part of the line inside the circular field.
            const half = Math.sqrt(radiusSq - dxCursor * dxCursor);
            const yStart = Math.min(
              height,
              Math.max(
                0,
                Math.floor((cy - half) / GRID_SAMPLE_STEP) * GRID_SAMPLE_STEP,
              ),
            );
            const yEnd = Math.max(
              0,
              Math.min(
                height,
                Math.ceil((cy + half) / GRID_SAMPLE_STEP) * GRID_SAMPLE_STEP,
              ),
            );
            ctx.moveTo(baseX, 0);
            ctx.lineTo(baseX, yStart);
            for (let y = yStart; y <= yEnd; y += GRID_SAMPLE_STEP) {
              gridBendInto(baseX, y, cx, cy, bend, radius);
              ctx.lineTo(baseX + bend.dx, y + bend.dy);
            }
            gridBendInto(baseX, yEnd, cx, cy, bend, radius);
            ctx.lineTo(baseX + bend.dx, yEnd + bend.dy);
            ctx.lineTo(baseX, height);
          } else {
            ctx.moveTo(baseX, 0);
            ctx.lineTo(baseX, height);
          }
          ctx.stroke();
        }
        for (let i = 0; i < horizontalCount; i += 1) {
          const baseY = i * spacing;
          ctx.strokeStyle = pickColorFromWeights(
            mix.grid,
            weights,
            i * 97 + 500,
          );
          ctx.beginPath();
          const dyCursor = cy - baseY;
          if (dyCursor * dyCursor < radiusSq) {
            // Lens only the part of the line inside the circular field.
            const half = Math.sqrt(radiusSq - dyCursor * dyCursor);
            const xStart = Math.min(
              width,
              Math.max(
                0,
                Math.floor((cx - half) / GRID_SAMPLE_STEP) * GRID_SAMPLE_STEP,
              ),
            );
            const xEnd = Math.max(
              0,
              Math.min(
                width,
                Math.ceil((cx + half) / GRID_SAMPLE_STEP) * GRID_SAMPLE_STEP,
              ),
            );
            ctx.moveTo(0, baseY);
            ctx.lineTo(xStart, baseY);
            for (let x = xStart; x <= xEnd; x += GRID_SAMPLE_STEP) {
              gridBendInto(x, baseY, cx, cy, bend, radius);
              ctx.lineTo(x + bend.dx, baseY + bend.dy);
            }
            gridBendInto(xEnd, baseY, cx, cy, bend, radius);
            ctx.lineTo(xEnd + bend.dx, baseY + bend.dy);
            ctx.lineTo(width, baseY);
          } else {
            ctx.moveTo(0, baseY);
            ctx.lineTo(width, baseY);
          }
          ctx.stroke();
        }
      }
    };

    const size = { width: 0, height: 0, dpr: 1 };

    let needsPaint = true;
    const markDirty = () => {
      needsPaint = true;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      size.width = width;
      size.height = height;
      size.dpr = dpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      needsPaint = true;
    };

    const mouseMove = (event: MouseEvent) => {
      if (
        event.clientX === cursor.current.x &&
        event.clientY === cursor.current.y
      ) {
        return;
      }
      cursor.current = {
        x: event.clientX,
        y: event.clientY,
        seen: true,
      };
      needsPaint = true;
    };
    window.addEventListener("mousemove", mouseMove);
    const mouseLeave = () => {
      if (!cursor.current.seen) return;
      cursor.current = { ...cursor.current, seen: false };
      needsPaint = true;
    };
    document.addEventListener("mouseleave", mouseLeave);

    resize();

    // Grid and dots repaint only when the cursor or the look changed. The
    // floating strings pattern drifts all the time, so it paints each frame.
    let lastX = Number.NaN;
    let lastY = Number.NaN;
    let lastPattern: string | undefined;
    let lastTheme: string | undefined;
    const animationLoop = () => {
      const root = document.documentElement;
      const pattern = root.dataset.pattern;
      const theme = root.dataset.theme;
      if (
        needsPaint ||
        pattern === "strings" ||
        cursor.current.x !== lastX ||
        cursor.current.y !== lastY ||
        pattern !== lastPattern ||
        theme !== lastTheme
      ) {
        needsPaint = false;
        lastX = cursor.current.x;
        lastY = cursor.current.y;
        lastPattern = pattern;
        lastTheme = theme;
        paint();
      }
      rafRef = requestAnimationFrame(animationLoop);
    };

    requestAnimationFrame(animationLoop);

    window.addEventListener("resize", resize);
    window.addEventListener("storage", markDirty);
    window.addEventListener("symposium:background-mix", markDirty);

    return () => {
      runningRef.current = false;
      cancelAnimationFrame(rafRef);
      window.removeEventListener("mousemove", mouseMove);
      document.removeEventListener("mouseleave", mouseLeave);
      window.removeEventListener("resize", resize);
      window.removeEventListener("storage", markDirty);
      window.removeEventListener("symposium:background-mix", markDirty);
    };
  }, [phone, isHydrated]);

  if (!isHydrated) {
    // During hydration, render canvas branch to match server HTML exactly
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background: "var(--background-gradient, var(--background))",
          }}
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
        />
      </>
    );
  }

  if (phone) {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 20% 20%, var(--accent-signal-soft), transparent 60%), radial-gradient(ellipse 70% 50% at 80% 80%, var(--glass-highlight), transparent 60%), var(--background)",
          }}
        />
        <div
          ref={glowRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              "radial-gradient(circle 220px at var(--touch-x, 50%) var(--touch-y, 50%), var(--accent-signal-soft), transparent 70%)",
            opacity: 0.6,
          }}
        />
      </>
    );
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ background: "var(--background-gradient, var(--background))" }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
      />
    </>
  );
}
