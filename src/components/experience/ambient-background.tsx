"use client";

import { useEffect, useRef } from "react";
import {
  defaultBackgroundMix,
  entryWeights,
  readSavedBackgroundMix,
  type BackgroundMix,
} from "@/lib/theme/background-mix";
import { type ThemeId } from "@/lib/theme/presets";
import { useDevice } from "@/hooks/use-device";

const MAX_DPR = 2;
const DOT_SPACING_DESKTOP = 24;
const DOT_SPACING_PHONE = 20;
const GRID_SPACING_DESKTOP = 88;
const GRID_SPACING_PHONE = 64;
const DOT_RADIUS_BASE = 1.25;
const DOT_INFLUENCE_RADIUS = 165;
const DOT_DISPLACEMENT = 18;
const DOT_RADIUS_GROWTH = 3.4;
const GRID_INFLUENCE_RADIUS = 190;
const GRID_DISPLACEMENT = 34;

function clampTheme(value: string | undefined): ThemeId {
  return (value as ThemeId) || "graphite-dark";
}

function pseudoRandom(index: number): number {
  const value = Math.sin(index * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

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

function influence(distance: number, radius: number): number {
  if (distance >= radius) return 0;
  const normalised = distance / radius;
  return Math.exp(-normalised * normalised * 2.8);
}

/** Gravitational lensing: pull grows toward the pointer but never crosses it. */
function lensStrength(distance: number): number {
  if (distance >= GRID_INFLUENCE_RADIUS) return 0;
  if (distance < 0.001) return 0;
  const far = (1 - distance / GRID_INFLUENCE_RADIUS) ** 2;
  // Never pull a point more than 45% of its distance to the pointer, so
  // adjacent grid lines cannot cross or pile into a knot.
  const cap = (distance * 0.45) / GRID_DISPLACEMENT;
  return Math.min(far, cap);
}

type PointerState = { x: number; y: number; active: boolean };

type DotData = { x: number; y: number; color: string };

type GridMeta = {
  width: number;
  height: number;
  mix: BackgroundMix;
  spacing: number;
  verticalColors: string[];
  horizontalColors: string[];
};

export function AmbientBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRef = useRef<PointerState>({
    x: -10000,
    y: -10000,
    active: false,
  });
  const pointerRef = useRef<PointerState>({
    x: -10000,
    y: -10000,
    active: false,
  });
  const hasPointerRef = useRef(false);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const mixRef = useRef<BackgroundMix | null>(null);
  const rafRef = useRef<number | null>(null);
  const runningRef = useRef(true);
  const reducedMotionRef = useRef(false);
  const dotsRef = useRef<DotData[]>([]);
  const dotsGridRef = useRef({ cols: 0, rows: 0, spacing: 24 });
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const device = useDevice();
  const phone = device !== "desktop";

  useEffect(() => {
    const canvas = canvasRef.current;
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
    let gridMeta: GridMeta | null = null;

    const refreshMix = () => {
      gridMeta = null;
      const saved = readSavedBackgroundMix();
      if (saved) {
        mixRef.current = saved;
        return;
      }
      const theme = clampTheme(document.documentElement.dataset.theme);
      mixRef.current = defaultBackgroundMix(theme);
    };

    refreshMix();

    const buildBase = () => {
      const { width, height, dpr } = sizeRef.current;
      if (width === 0 || height === 0) return;
      const mix =
        mixRef.current ??
        defaultBackgroundMix(
          clampTheme(document.documentElement.dataset.theme),
        );
      const phoneNow = width < 640;
      const spacing = phoneNow ? DOT_SPACING_PHONE : DOT_SPACING_DESKTOP;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const dotWeights = entryWeights(mix.dots);

      const dots: DotData[] = [];
      let index = 0;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const baseX = col * spacing;
          const baseY = row * spacing;
          dots.push({
            x: baseX,
            y: baseY,
            color: pickColorFromWeights(mix.dots, dotWeights, index),
          });
          index += 1;
        }
      }
      dotsRef.current = dots;
      dotsGridRef.current = { cols, rows, spacing };

      const offscreen = document.createElement("canvas");
      offscreen.width = Math.round(width * dpr);
      offscreen.height = Math.round(height * dpr);
      const octx = offscreen.getContext("2d");
      if (octx) {
        octx.setTransform(dpr, 0, 0, dpr, 0, 0);
        octx.clearRect(0, 0, width, height);
        for (const dot of dots) {
          octx.fillStyle = dot.color;
          octx.beginPath();
          octx.arc(dot.x, dot.y, DOT_RADIUS_BASE, 0, Math.PI * 2);
          octx.fill();
        }
      }
      baseCanvasRef.current = offscreen;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { width, height, dpr };
      buildBase();
    };

    resize();

    const coordinatesFromEvent = (event: Event): [number, number] | null => {
      if (
        "touches" in event &&
        (event as TouchEvent).touches &&
        (event as TouchEvent).touches.length > 0
      ) {
        const touch = (event as TouchEvent).touches[0];
        return [touch.clientX, touch.clientY];
      }
      if (
        "changedTouches" in event &&
        (event as TouchEvent).changedTouches &&
        (event as TouchEvent).changedTouches.length > 0
      ) {
        const touch = (event as TouchEvent).changedTouches[0];
        return [touch.clientX, touch.clientY];
      }
      const mouseEvent = event as MouseEvent;
      if (
        Number.isFinite(mouseEvent.clientX) &&
        Number.isFinite(mouseEvent.clientY)
      ) {
        return [mouseEvent.clientX, mouseEvent.clientY];
      }
      return null;
    };

    const updatePointer = (x: number, y: number) => {
      targetRef.current = { x, y, active: true };
      if (!hasPointerRef.current) {
        pointerRef.current = { x, y, active: true };
        hasPointerRef.current = true;
      }
    };

    const onPointerMove = (event: Event) => {
      const coordinates = coordinatesFromEvent(event);
      if (!coordinates) return;
      updatePointer(coordinates[0], coordinates[1]);
      if (!reducedMotionRef.current) scheduleFrame();
    };

    const onVisibilityChange = () => {
      runningRef.current = !document.hidden;
      if (runningRef.current && !reducedMotionRef.current) scheduleFrame();
    };
    const onMixChange = () => {
      refreshMix();
      buildBase();
      scheduleFrame();
    };
    const onResize = () => {
      resize();
      gridMeta = null;
      scheduleFrame();
    };
    const themeObserver = new MutationObserver(() => {
      if (!readSavedBackgroundMix()) {
        refreshMix();
        buildBase();
      }
      scheduleFrame();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-pattern"],
    });

    const moveEvents = [
      "pointermove",
      "pointerenter",
      "pointerdown",
      "mousemove",
    ];
    for (const eventName of moveEvents) {
      window.addEventListener(eventName, onPointerMove, { passive: true });
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("storage", onMixChange);
    window.addEventListener("symposium:background-mix", onMixChange);
    window.addEventListener("resize", onResize);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = motionQuery.matches;
    const reducedMotion = motionQuery.matches;

    function scheduleFrame() {
      if (rafRef.current !== null || !runningRef.current) return;
      rafRef.current = window.requestAnimationFrame(frame);
    }

    function drawGrid(
      width: number,
      height: number,
      mix: BackgroundMix,
      pointer: PointerState,
    ) {
      if (
        !gridMeta ||
        gridMeta.width !== width ||
        gridMeta.height !== height ||
        gridMeta.mix !== mix
      ) {
        const spacing =
          width >= 640 ? GRID_SPACING_DESKTOP : GRID_SPACING_PHONE;
        const gridWeights = entryWeights(mix.grid);
        const verticalColors: string[] = [];
        const horizontalColors: string[] = [];
        const verticalCount = Math.ceil(width / spacing) + 1;
        const horizontalCount = Math.ceil(height / spacing) + 1;
        for (let i = 0; i < verticalCount; i += 1) {
          verticalColors.push(
            pickColorFromWeights(mix.grid, gridWeights, i * 37),
          );
        }
        for (let i = 0; i < horizontalCount; i += 1) {
          horizontalColors.push(
            pickColorFromWeights(mix.grid, gridWeights, i * 97 + 500),
          );
        }
        gridMeta = {
          width,
          height,
          mix,
          spacing,
          verticalColors,
          horizontalColors,
        };
      }
      const { spacing, verticalColors, horizontalColors } = gridMeta;
      const verticalCount = verticalColors.length;
      const horizontalCount = horizontalColors.length;
      const ySteps = Math.max(24, Math.ceil(height / 6));
      const xSteps = Math.max(24, Math.ceil(width / 6));
      const canLens = pointer.active && !reducedMotionRef.current;
      const px = pointer.x;
      const py = pointer.y;
      ctx.lineWidth = 1;

      for (let i = 0; i < verticalCount; i += 1) {
        const baseX = i * spacing;
        ctx.strokeStyle = verticalColors[i];
        ctx.beginPath();
        for (let step = 0; step <= ySteps; step += 1) {
          const y = (step / ySteps) * height;
          let x = baseX;
          let yy = y;
          if (canLens) {
            const dx = baseX - px;
            const dy = y - py;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const strength = lensStrength(distance);
            if (distance > 0.001 && strength > 0) {
              const pull = strength * GRID_DISPLACEMENT;
              x = baseX - (dx / distance) * pull;
              yy = y - (dy / distance) * pull;
            }
          }
          if (step === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }

      for (let i = 0; i < horizontalCount; i += 1) {
        const baseY = i * spacing;
        ctx.strokeStyle = horizontalColors[i];
        ctx.beginPath();
        for (let step = 0; step <= xSteps; step += 1) {
          const x = (step / xSteps) * width;
          let xx = x;
          let y = baseY;
          if (canLens) {
            const dx = x - px;
            const dy = baseY - py;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const strength = lensStrength(distance);
            if (distance > 0.001 && strength > 0) {
              const pull = strength * GRID_DISPLACEMENT;
              xx = x - (dx / distance) * pull;
              y = baseY - (dy / distance) * pull;
            }
          }
          if (step === 0) ctx.moveTo(xx, y);
          else ctx.lineTo(xx, y);
        }
        ctx.stroke();
      }
    }

    function frame() {
      rafRef.current = null;
      if (!runningRef.current) return;
      const { width, height } = sizeRef.current;
      if (width === 0 || height === 0) return;

      const target = targetRef.current;
      const smoothed = pointerRef.current;
      const reducedMotionNow = reducedMotionRef.current;
      let keepGoing = false;
      if (target.active && !reducedMotionNow) {
        smoothed.active = true;
        const dx = target.x - smoothed.x;
        const dy = target.y - smoothed.y;
        if (Math.abs(dx) + Math.abs(dy) < 0.4) {
          smoothed.x = target.x;
          smoothed.y = target.y;
        } else {
          smoothed.x += dx * 0.24;
          smoothed.y += dy * 0.24;
          keepGoing = true;
        }
      } else {
        smoothed.active = false;
      }

      const pattern =
        document.documentElement.dataset.pattern === "dots" ? "dots" : "grid";
      const mix =
        mixRef.current ??
        defaultBackgroundMix(
          clampTheme(document.documentElement.dataset.theme),
        );

      ctx.clearRect(0, 0, width, height);

      if (pattern === "dots") {
        const base = baseCanvasRef.current;
        if (base) ctx.drawImage(base, 0, 0);
        if (smoothed.active && !reducedMotionNow) {
          const { cols, rows, spacing } = dotsGridRef.current;
          const radius = DOT_INFLUENCE_RADIUS;
          const minCol = Math.max(
            0,
            Math.floor((smoothed.x - radius) / spacing),
          );
          const maxCol = Math.min(
            cols - 1,
            Math.ceil((smoothed.x + radius) / spacing),
          );
          const minRow = Math.max(
            0,
            Math.floor((smoothed.y - radius) / spacing),
          );
          const maxRow = Math.min(
            rows - 1,
            Math.ceil((smoothed.y + radius) / spacing),
          );
          const influenced: {
            dot: DotData;
            x: number;
            y: number;
            amount: number;
          }[] = [];
          for (let row = minRow; row <= maxRow; row += 1) {
            for (let col = minCol; col <= maxCol; col += 1) {
              const dot = dotsRef.current[row * cols + col];
              if (!dot) continue;
              const dx = dot.x - smoothed.x;
              const dy = dot.y - smoothed.y;
              const distance = Math.hypot(dx, dy);
              const amount = influence(distance, DOT_INFLUENCE_RADIUS);
              if (distance < 0.001 || amount <= 0) continue;
              const x = dot.x + (dx / distance) * amount * DOT_DISPLACEMENT;
              const y = dot.y + (dy / distance) * amount * DOT_DISPLACEMENT;
              influenced.push({ dot, x, y, amount });
            }
          }
          ctx.globalCompositeOperation = "destination-out";
          for (const item of influenced) {
            ctx.beginPath();
            ctx.arc(
              item.dot.x,
              item.dot.y,
              DOT_RADIUS_BASE + 2,
              0,
              Math.PI * 2,
            );
            ctx.fill();
            ctx.beginPath();
            ctx.arc(item.x, item.y, DOT_RADIUS_BASE + 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalCompositeOperation = "source-over";
          for (const item of influenced) {
            const radius = DOT_RADIUS_BASE + item.amount * DOT_RADIUS_GROWTH;
            ctx.fillStyle = item.dot.color;
            ctx.beginPath();
            ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        drawGrid(width, height, mix, smoothed);
      }

      if (keepGoing) scheduleFrame();
    }

    if (reducedMotion) {
      const { width, height } = sizeRef.current;
      const pattern =
        document.documentElement.dataset.pattern === "dots" ? "dots" : "grid";
      const mix =
        mixRef.current ??
        defaultBackgroundMix(
          clampTheme(document.documentElement.dataset.theme),
        );
      ctx.clearRect(0, 0, width, height);
      if (pattern === "dots") {
        const base = baseCanvasRef.current;
        if (base) ctx.drawImage(base, 0, 0);
      } else {
        drawGrid(width, height, mix, { x: -10000, y: -10000, active: false });
      }
    } else {
      scheduleFrame();
    }

    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      for (const eventName of moveEvents) {
        window.removeEventListener(eventName, onPointerMove);
      }
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("storage", onMixChange);
      window.removeEventListener("symposium:background-mix", onMixChange);
      window.removeEventListener("resize", onResize);
      themeObserver.disconnect();
    };
  }, [phone]);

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
