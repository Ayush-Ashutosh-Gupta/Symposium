"use client";

import { useEffect, useState, useRef } from "react";
import {
  defaultBackgroundMix,
  entryWeights,
  readSavedBackgroundMix,
} from "@/lib/theme/background-mix";
import { type ThemeId } from "@/lib/theme/presets";
import { useDevice } from "@/hooks/use-device";

const MAX_DPR = 2;
const DOT_SPACING_DESKTOP = 24;
const DOT_SPACING_PHONE = 20;
const GRID_SPACING_DESKTOP = 88;
const GRID_SPACING_PHONE = 64;
const DOT_RADIUS_BASE = 1.25;

const cursorX = 0;
const cursorY = 0;
const cursorInfluence = 150;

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
  const cursor = useRef({ x: 0, y: 0 });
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
    const size = { width: 0, height: 0, dpr: 1 };
    runningRef.current = false;

    const currentMix = () => {
      const saved = readSavedBackgroundMix();
      if (saved) return saved;
      return defaultBackgroundMix(
        clampTheme(document.documentElement.dataset.theme),
      );
    };

    const paint = () => {
      const { width, height, dpr } = size;
      if (width === 0 || height === 0) return;
      const mix = currentMix();
      const pattern =
        document.documentElement.dataset.pattern === "dots" ? "dots" : "grid";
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

      // Perpendicular distance from cursor to vertical line at x=baseX
      // For a vertical line, closest point is (baseX, cursor.current.y)
      const verticalLineDistSq = (baseX: number) => {
        const dx = cursor.current.x - baseX;
        const dy = cursor.current.y - cursor.current.y; // = 0
        return dx * dx;
      };

      // Perpendicular distance from cursor to horizontal line at y=baseY
      // For a horizontal line, closest point is (cursor.current.x, baseY)
      const horizontalLineDistSq = (baseY: number) => {
        const dx = cursor.current.x - cursor.current.x; // = 0
        const dy = cursor.current.y - baseY;
        return dy * dy;
      };

      if (pattern === "dots") {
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
            if (d < cursorInfluence * cursorInfluence) {
              // Expand dots near cursor, push away like ferrofluid
              const progress = 1 - Math.sqrt(d) / cursorInfluence;
              radius = DOT_RADIUS_BASE * (1 + progress * 3);
            }
            ctx.fillStyle = pickColorFromWeights(mix.dots, weights, index);
            ctx.beginPath();
            ctx.arc(baseX, baseY, radius, 0, Math.PI * 2);
            ctx.fill();
            index += 1;
          }
        }
      } else {
        const spacing = compact ? GRID_SPACING_PHONE : GRID_SPACING_DESKTOP;
        const weights = entryWeights(mix.grid);
        const verticalCount = Math.ceil(width / spacing) + 1;
        const horizontalCount = Math.ceil(height / spacing) + 1;
        for (let i = 0; i < verticalCount; i += 1) {
          const baseX = i * spacing;
          // Push grid lines toward cursor using true perpendicular distance
          const d = verticalLineDistSq(baseX);
          let offset = 0;
          if (d < cursorInfluence * cursorInfluence) {
            const progress = 1 - Math.sqrt(d) / cursorInfluence;
            offset = progress * 30;
          }
          const yStart = -offset;
          const yEnd = height + offset;
          ctx.strokeStyle = pickColorFromWeights(mix.grid, weights, i * 37);
          ctx.beginPath();
          ctx.moveTo(baseX, yStart);
          ctx.lineTo(baseX, yEnd);
          ctx.stroke();
        }
        for (let i = 0; i < horizontalCount; i += 1) {
          const baseY = i * spacing;
          // Push grid lines toward cursor using true perpendicular distance
          const d = horizontalLineDistSq(baseY);
          let offset = 0;
          if (d < cursorInfluence * cursorInfluence) {
            const progress = 1 - Math.sqrt(d) / cursorInfluence;
            offset = progress * 30;
          }
          const xStart = -offset;
          const xEnd = width + offset;
          ctx.strokeStyle = pickColorFromWeights(
            mix.grid,
            weights,
            i * 97 + 500,
          );
          ctx.beginPath();
          ctx.moveTo(xStart, baseY);
          ctx.lineTo(xEnd, baseY);
          ctx.stroke();
        }
      }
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
      paint();
    };

    const mouseMove = (event: MouseEvent) => {
      cursor.current = {
        x: event.clientX,
        y: event.clientY,
      };
    };
    window.addEventListener("mousemove", mouseMove);

    resize();

    const animationLoop = () => {
      paint();
      rafRef = requestAnimationFrame(animationLoop);
    };

    requestAnimationFrame(animationLoop);

    window.addEventListener("resize", resize);
    window.addEventListener("storage", paint);
    window.addEventListener("symposium:background-mix", paint);

    return () => {
      runningRef.current = false;
      cancelAnimationFrame(rafRef);
      window.removeEventListener("mousemove", mouseMove);
      window.removeEventListener("resize", resize);
      window.removeEventListener("storage", paint);
      window.removeEventListener("symposium:background-mix", paint);
    };
  }, [phone]);

  if (!isHydrated) {
    // During hydration, render canvas branch to match server HTML exactly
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