"use client";

import { useEffect, useRef } from "react";
import {
  defaultBackgroundMix,
  entryWeights,
  readSavedBackgroundMix,
  type BackgroundMix,
} from "@/lib/theme/background-mix";
import { type ThemeId } from "@/lib/theme/presets";

const MAX_DPR = 2;
const DOT_SPACING_DESKTOP = 24;
const DOT_SPACING_PHONE = 20;
const GRID_SPACING_DESKTOP = 88;
const GRID_SPACING_PHONE = 64;
const DOT_RADIUS_BASE = 1.25;
const DOT_INFLUENCE_RADIUS = 165;
const DOT_DISPLACEMENT = 18;
const DOT_RADIUS_GROWTH = 3.4;
const DOT_HALO_GROWTH = 12;
const GRID_INFLUENCE_RADIUS = 205;
const GRID_DISPLACEMENT = 30;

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

type PointerState = { x: number; y: number; active: boolean };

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;

    const refreshMix = () => {
      const saved = readSavedBackgroundMix();
      if (saved) {
        mixRef.current = saved;
        return;
      }
      const theme = clampTheme(document.documentElement.dataset.theme);
      mixRef.current = defaultBackgroundMix(theme);
    };

    refreshMix();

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
    };

    resize();

    const coordinatesFromEvent = (event: Event): [number, number] | null => {
      if (
        "touches" in event &&
        Array.isArray((event as TouchEvent).touches) &&
        (event as TouchEvent).touches.length > 0
      ) {
        const touch = (event as TouchEvent).touches[0];
        return [touch.clientX, touch.clientY];
      }
      if (
        "changedTouches" in event &&
        Array.isArray((event as TouchEvent).changedTouches) &&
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
    };

    const onScroll = () => {
      if (!hasPointerRef.current) return;
      const current = targetRef.current;
      updatePointer(current.x, current.y);
    };

    const onVisibilityChange = () => {
      runningRef.current = !document.hidden;
      if (runningRef.current && rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(frame);
      }
    };
    const onMixChange = () => refreshMix();
    const themeObserver = new MutationObserver(() => {
      if (!readSavedBackgroundMix()) refreshMix();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const moveEvents = [
      "pointermove",
      "pointerenter",
      "pointerdown",
      "mousemove",
      "touchstart",
      "touchmove",
      "drag",
    ];
    for (const eventName of moveEvents) {
      window.addEventListener(eventName, onPointerMove, { passive: true });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("storage", onMixChange);
    window.addEventListener("symposium:background-mix", onMixChange);
    window.addEventListener("resize", resize);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reducedMotion = motionQuery.matches;

    function drawDots(width: number, height: number, mix: BackgroundMix) {
      const phone = width < 640;
      const spacing = phone ? DOT_SPACING_PHONE : DOT_SPACING_DESKTOP;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const pointer = pointerRef.current;
      const dotWeights = entryWeights(mix.dots);
      let index = 0;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const baseX = col * spacing;
          const baseY = row * spacing;
          let x = baseX;
          let y = baseY;
          let radius = DOT_RADIUS_BASE;
          const color = pickColorFromWeights(mix.dots, dotWeights, index);
          if (pointer.active && !reducedMotion) {
            const dx = pointer.x - baseX;
            const dy = pointer.y - baseY;
            const distance = Math.hypot(dx, dy);
            const amount = influence(distance, DOT_INFLUENCE_RADIUS);
            if (distance > 0.001 && amount > 0) {
              x += (dx / distance) * amount * DOT_DISPLACEMENT;
              y += (dy / distance) * amount * DOT_DISPLACEMENT;
              radius += amount * DOT_RADIUS_GROWTH;
              ctx.save();
              ctx.globalAlpha = amount * 0.34;
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(x, y, radius + amount * DOT_HALO_GROWTH, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
          index += 1;
        }
      }
    }

    function displacePoint(x: number, y: number): { x: number; y: number } {
      const pointer = pointerRef.current;
      if (!pointer.active || reducedMotion) return { x, y };
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const distance = Math.hypot(dx, dy);
      const amount = influence(distance, GRID_INFLUENCE_RADIUS);
      if (distance < 0.001 || amount <= 0) return { x, y };
      return {
        x: x - (dx / distance) * amount * GRID_DISPLACEMENT,
        y: y - (dy / distance) * amount * GRID_DISPLACEMENT,
      };
    }

    function drawGrid(width: number, height: number, mix: BackgroundMix) {
      const phone = width < 640;
      const spacing = phone ? GRID_SPACING_PHONE : GRID_SPACING_DESKTOP;
      const verticalCount = Math.ceil(width / spacing) + 1;
      const horizontalCount = Math.ceil(height / spacing) + 1;
      const ySteps = Math.max(8, Math.ceil(height / 12));
      const xSteps = Math.max(8, Math.ceil(width / 12));
      const gridWeights = entryWeights(mix.grid);

      for (let i = 0; i < verticalCount; i += 1) {
        const baseX = i * spacing;
        ctx.strokeStyle = pickColorFromWeights(mix.grid, gridWeights, i * 37);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let step = 0; step <= ySteps; step += 1) {
          const y = (step / ySteps) * height;
          const point = displacePoint(baseX, y);
          if (step === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        }
        ctx.stroke();
      }

      for (let i = 0; i < horizontalCount; i += 1) {
        const baseY = i * spacing;
        ctx.strokeStyle = pickColorFromWeights(
          mix.grid,
          gridWeights,
          i * 97 + 500,
        );
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let step = 0; step <= xSteps; step += 1) {
          const x = (step / xSteps) * width;
          const point = displacePoint(x, baseY);
          if (step === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        }
        ctx.stroke();
      }
    }

    function frame() {
      rafRef.current = window.requestAnimationFrame(frame);
      if (!runningRef.current) return;
      const { width, height } = sizeRef.current;
      if (width === 0 || height === 0) return;

      const target = targetRef.current;
      const smoothed = pointerRef.current;
      if (target.active) {
        smoothed.active = true;
        smoothed.x += (target.x - smoothed.x) * 0.24;
        smoothed.y += (target.y - smoothed.y) * 0.24;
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
      if (pattern === "dots") drawDots(width, height, mix);
      else drawGrid(width, height, mix);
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
      if (pattern === "dots") drawDots(width, height, mix);
      else drawGrid(width, height, mix);
    } else {
      rafRef.current = window.requestAnimationFrame(frame);
    }

    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      for (const eventName of moveEvents) {
        window.removeEventListener(eventName, onPointerMove);
      }
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("storage", onMixChange);
      window.removeEventListener("symposium:background-mix", onMixChange);
      window.removeEventListener("resize", resize);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-background"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
      />
    </>
  );
}
