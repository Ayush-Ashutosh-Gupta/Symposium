"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, List, Maximize, Network, X } from "lucide-react";
import type { EntityRecord } from "@/lib/entities/queries";
import { buildGraph } from "@/lib/entities/domain";
import { entityTypeMeta } from "@/lib/entities/format";
import {
  CARD_H,
  CARD_W,
  canvasBounds,
  clampPos,
  fitTransform,
  layoutCards,
  linkAnchors,
  linkPath,
  type CardPos,
  type SavedLayout,
} from "@/lib/canvas/layout";
import { buildCanvasModel, type CanvasCard } from "@/lib/canvas/model";
import { cn } from "@/lib/utils";

type Props = {
  entities: EntityRecord[];
  guestMode?: boolean;
  /** Stored guest origins by entry id. Account mode has none. */
  origins?: Map<string, string>;
  /** Saved card positions, guest state (account mode: localStorage). */
  savedPositions?: SavedLayout;
  /** Called when a card is dropped. Positions are rounded inside. */
  onPositionsChange?: (positions: SavedLayout) => void;
  /** The practice board (guest only), rendered below the canvas. */
  children?: React.ReactNode;
};

const VIEW_KEY = "symposium:canvas-view:v1";

/** Small, stable hash so the wiring stays cheap for dozens of cards. */
function linkKey(sourceId: string, targetId: string): string {
  return sourceId < targetId
    ? `${sourceId}|${targetId}`
    : `${targetId}|${sourceId}`;
}

type Point = { x: number; y: number };

type WebStrands = {
  main: string;
  left: string;
  right: string;
  rungs: { x1: number; y1: number; x2: number; y2: number }[];
};

function quadPoint(p0: Point, c: Point, p1: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
  };
}

/**
 * Silk for one thread: a bowed main cord, two flanking filaments that pinch
 * at the anchors, and short cross threads stitched along the curve. All of
 * it is plain geometry, so the web stays crisp at any zoom.
 */
function buildWebStrands(from: Point, to: Point, sag: number): WebStrands {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const cx = (from.x + to.x) / 2;
  const cy = (from.y + to.y) / 2 + sag;
  const control = { x: cx, y: cy };
  const off = Math.min(10, 3.5 + len * 0.04);
  const main = `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
  const left = `M ${from.x} ${from.y} Q ${cx + nx * off * 2} ${cy + ny * off * 2} ${to.x} ${to.y}`;
  const right = `M ${from.x} ${from.y} Q ${cx - nx * off * 2} ${cy - ny * off * 2} ${to.x} ${to.y}`;
  const count = Math.max(3, Math.min(7, Math.round(len / 68)));
  const rungs: WebStrands["rungs"] = [];
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const p = quadPoint(from, control, to, t);
    const tx = 2 * (1 - t) * (cx - from.x) + 2 * t * (to.x - cx);
    const ty = 2 * (1 - t) * (cy - from.y) + 2 * t * (to.y - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const rnx = -ty / tl;
    const rny = tx / tl;
    const half = off * 0.9;
    rungs.push({
      x1: p.x - rnx * half,
      y1: p.y - rny * half,
      x2: p.x + rnx * half,
      y2: p.y + rny * half,
    });
  }
  return { main, left, right, rungs };
}

/**
 * One card on the board. Memoised: while a card is dragged or the camera
 * moves, the other cards keep the same element and are never re-rendered.
 */
const CanvasCardView = memo(function CanvasCardView({
  card,
  x,
  y,
  active,
  register,
}: {
  card: CanvasCard;
  x: number;
  y: number;
  active: boolean;
  register: (id: string, el: HTMLElement | null) => void;
}) {
  return (
    <article
      ref={(el) => register(card.id, el)}
      data-card-id={card.id}
      className={cn(
        "glass-quiet absolute flex flex-col gap-2 rounded-2xl p-4 [contain:layout_style_paint]",
        active &&
          "border-[var(--accent-signal)] shadow-[0_0_0_1px_var(--accent-signal)]",
      )}
      style={{
        left: x,
        top: y,
        width: CARD_W,
        minHeight: CARD_H,
        touchAction: "none",
      }}
      aria-label={`${card.title}. ${card.typeLabel}. ${card.linkCount} links.`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground">
          {card.typeLabel}
        </span>
        <span
          className={cn(
            "font-mono text-[0.65rem] tracking-[0.18em]",
            active ? "text-[var(--accent-signal)]" : "text-muted-foreground",
          )}
        >
          {card.origin}
        </span>
      </div>
      <h3 className="line-clamp-2 text-base leading-snug font-medium text-foreground">
        {card.title}
      </h3>
      <div className="mt-auto flex items-baseline justify-between gap-3">
        <span className="rounded-full border border-[var(--glass-edge)] px-2 py-0.5 font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground">
          {card.subject}
        </span>
        <span className="text-[0.75rem] text-muted-foreground">
          {card.linkCount} {card.linkCount === 1 ? "link" : "links"}
        </span>
      </div>
    </article>
  );
});

export function CanvasScreen({
  entities,
  guestMode,
  origins,
  savedPositions,
  onPositionsChange,
  children,
}: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const webCanvasRef = useRef<HTMLCanvasElement>(null);
  const cardElsRef = useRef(new Map<string, HTMLElement>());
  const linkElsRef = useRef(new Map<string, SVGGElement>());
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const dragRef = useRef<{
    cardId: string | null;
    startX: number;
    startY: number;
    origin: CardPos;
    moved: boolean;
    /** True once the dragged card's strings have been dimmed. */
    dimmed: boolean;
    lastTapAt: number;
    lastTapId: string | null;
  }>({
    cardId: null,
    startX: 0,
    startY: 0,
    origin: { x: 0, y: 0 },
    moved: false,
    dimmed: false,
    lastTapAt: 0,
    lastTapId: null,
  });
  const pinchRef = useRef<{ dist: number; scale: number } | null>(null);

  const [view, setView] = useState<"canvas" | "list">(() => {
    if (typeof window === "undefined") return "canvas";
    try {
      return window.localStorage.getItem("symposium:canvas-mode:v1") === "list"
        ? "list"
        : "canvas";
    } catch {
      return "canvas";
    }
  });
  const [webMode, setWebMode] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showObservations, setShowObservations] = useState(false);
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [transform, setTransform] = useState({ scale: 1, tx: 0, ty: 0 });
  const [localPositions, setLocalPositions] = useState<SavedLayout>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(VIEW_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as { positions?: SavedLayout };
      return parsed.positions ?? {};
    } catch {
      return {};
    }
  });

  // Positions: guest state (savedPositions) wins its own save path; the
  // account path keeps one localStorage record per browser (read into the
  // lazy initialisers above, written in persistPositions).
  const persistPositions = useCallback(
    (positions: SavedLayout) => {
      if (guestMode) {
        onPositionsChange?.(positions);
        return;
      }
      try {
        window.localStorage.setItem(VIEW_KEY, JSON.stringify({ positions }));
      } catch {
        // storage blocked: positions live for this session only
      }
    },
    [guestMode, onPositionsChange],
  );

  const saved = useMemo(
    () => (guestMode ? (savedPositions ?? {}) : localPositions),
    [guestMode, savedPositions, localPositions],
  );

  const model = useMemo(
    () => buildCanvasModel(entities, origins),
    [entities, origins],
  );
  const graph = useMemo(
    () =>
      buildGraph(
        entities.map((e) => ({
          id: e.id,
          entityType: e.entityType,
          title: e.title,
          content: e.content,
        })),
      ),
    [entities],
  );

  const ids = useMemo(() => model.cards.map((c) => c.id), [model.cards]);
  const placed = useMemo(() => layoutCards(ids, saved), [ids, saved]);
  const bounds = useMemo(() => canvasBounds(placed), [placed]);

  // Keep one live position per card. A drag updates only its own card.
  // The placed map only replaces `live` when the inputs actually change
  // (React's adjust-state-during-render pattern), never mid-drag.
  const [live, setLive] = useState<Map<string, CardPos>>(placed);
  const [liveSource, setLiveSource] = useState(placed);
  if (liveSource !== placed) {
    setLiveSource(placed);
    setLive(placed);
  }

  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);
  const transformRef = useRef(transform);
  useEffect(() => {
    transformRef.current = transform;
  }, [transform]);

  /*
   * Camera and card moves are written straight to the DOM during a gesture.
   * A pan or pinch then costs one style write per frame instead of a React
   * render of every card, link and chip, and the drag stays smooth on a
   * phone. State catches up once, when the finger lifts.
   */
  const paintTransform = useCallback(
    (t: { scale: number; tx: number; ty: number }) => {
      transformRef.current = t;
      const el = worldRef.current;
      if (el) {
        el.style.transform = `translate3d(${t.tx}px, ${t.ty}px, 0) scale(${t.scale})`;
      }
      if (badgeRef.current) {
        badgeRef.current.textContent = `${Math.round(t.scale * 100)}%`;
      }
    },
    [],
  );

  /** Dim only the strings that belong to the dragged card. */
  const dimLinksOf = useCallback((cardId: string | null) => {
    linkElsRef.current.forEach((el, key) => {
      if (!cardId) {
        el.style.opacity = "";
        return;
      }
      const split = key.indexOf("|");
      const a = key.slice(0, split);
      const b = key.slice(split + 1);
      el.style.opacity = a === cardId || b === cardId ? "0.28" : "";
    });
  }, []);

  const registerCard = useCallback((id: string, el: HTMLElement | null) => {
    if (el) cardElsRef.current.set(id, el);
    else cardElsRef.current.delete(id);
  }, []);

  /*
   * Web view silk lives on one canvas behind the chips. It paints when the
   * transform changes (pointer moves) and on theme/selection change.
   * Uses one requestAnimationFrame loop for pointer-driven updates so the
   * strands ride the GPU pan without per-frame repaints. Never uses shadows
   * or blur. Cursor attraction is applied as a lightweight transform.
   */
  useEffect(() => {
    if (!webMode) return;
    const canvas = webCanvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(bounds.w * dpr));
    const ch = Math.max(1, Math.round(bounds.h * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Cursor position for strand attraction (canvas-relative)
    const cursorRef = useRef({ x: bounds.w / 2, y: bounds.h / 2 });
    useEffect(() => {
      const onMove = (e: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        cursorRef.current = {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        };
      };
      window.addEventListener("mousemove", onMove);
      return () => window.removeEventListener("mousemove", onMove);
    }, []);

    const cursor = cursorRef.current;
    const attract = (px: number, py: number, cx: number, cy: number) => {
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const force = Math.min(1, dist / 200);
      const offset = force * 30; // pixels to shift node toward cursor
      const nx = cx + (dx / dist) * offset;
      const ny = cy + (dy / dist) * offset;
      return { x: nx, y: ny };
    };

    const rafRef = useRef<number>(0);
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, bounds.w, bounds.h);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const styles = getComputedStyle(document.documentElement);
      const accent =
        styles.getPropertyValue("--accent-signal").trim() || "currentColor";
      const foreground =
        styles.getPropertyValue("--foreground").trim() || "currentColor";
      const edge =
        styles.getPropertyValue("--graph-edge").trim() || "currentColor";
      const mix = (p: number) => {
        ctx.strokeStyle = `color-mix(in oklab, ${accent} ${p}%, ${foreground})`;
        return ctx.strokeStyle;
      };
      const underColor = mix(50);
      const glowColor = mix(62);
      const cordColor = `color-mix(in oklab, ${edge} 55%, ${foreground} 45%)`;

      model.links.forEach((link, index) => {
        const a = live.get(link.sourceId);
        const b = live.get(link.targetId);
        if (!a || !b) return;
        // Attract anchors toward cursor for subtle cursor interaction
        const a2 = attract(a.x, a.y, cursor.x, cursor.y);
        const b2 = attract(b.x, b.y, cursor.x, cursor.y);
        const anchors = linkAnchors(
          { ...a2, w: CARD_W, h: CARD_H },
          { ...b2, w: CARD_W, h: CARD_H },
        );
        const sag = Math.min(
          80,
          Math.hypot(
            anchors.to.x - anchors.from.x,
            anchors.to.y - anchors.from.y,
          ) * 0.16,
        );
        const strands = buildWebStrands(anchors.from, anchors.to, sag);
        const key = linkKey(link.sourceId, link.targetId);
        const active =
          selectedLink === key ||
          selectedId === link.sourceId ||
          selectedId === link.targetId;
        const main = new Path2D(strands.main);

        // Wide low-alpha glows replace SVG blur filters and drop shadows.
        ctx.strokeStyle = underColor;
        ctx.globalAlpha = active ? 0.26 : 0.2;
        ctx.lineWidth = 13;
        ctx.stroke(main);

        ctx.strokeStyle = glowColor;
        ctx.globalAlpha = active ? 0.4 : 0.32;
        ctx.lineWidth = 5.5;
        ctx.stroke(main);

        ctx.strokeStyle = cordColor;
        ctx.globalAlpha = active ? 1 : 0.6;
        ctx.lineWidth = 1.15;
        ctx.stroke(new Path2D(strands.left));
        ctx.stroke(new Path2D(strands.right));

        ctx.globalAlpha = active ? 0.9 : 0.48;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const rung of strands.rungs) {
          ctx.moveTo(rung.x1, rung.y1);
          ctx.lineTo(rung.x2, rung.y2);
        }
        ctx.stroke();

        ctx.strokeStyle = active ? accent : cordColor;
        ctx.globalAlpha = active ? 1 : 0.66;
        ctx.lineWidth = active ? 3.5 : 2.4;
        ctx.stroke(main);

        ctx.strokeStyle = accent;
        ctx.globalAlpha = active ? 0.55 : 0.3;
        ctx.lineWidth = 1.7;
        ctx.setLineDash([14, 58]);
        ctx.lineDashOffset = index * 13;
        ctx.stroke(main);
        ctx.setLineDash([]);
      });
      ctx.globalAlpha = 1;
      rafRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      window.removeEventListener("mousemove", () => {});
      cancelAnimationFrame(rafRef.current);
    };
  }, [
    webMode,
    live,
    bounds.w,
    bounds.h,
    model.links,
    selectedId,
    selectedLink,
  ]);

  // Escape clears the open card detail (and link detail), like the
  // close button does. Only while something is selected.
  useEffect(() => {
    if (!selectedId && !selectedLink) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedId(null);
        setSelectedLink(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, selectedLink]);

  // Fit once the viewport has a size; then re-fit when the viewport size
  // changes (rotation, keyboard, browser bar) or when cards are added.
  const fittedRef = useRef(false);
  const lastSizeRef = useRef({ w: 0, h: 0 });
  const lastIdsRef = useRef(0);
  useEffect(() => {
    if (ids.length !== lastIdsRef.current) {
      fittedRef.current = false;
      lastIdsRef.current = ids.length;
    }
  }, [ids.length]);
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0 || ids.length === 0) return;
      const sizeChanged =
        Math.abs(rect.width - lastSizeRef.current.w) > 8 ||
        Math.abs(rect.height - lastSizeRef.current.h) > 8;
      if (!fittedRef.current || sizeChanged) {
        fittedRef.current = true;
        lastSizeRef.current = { w: rect.width, h: rect.height };
        setTransform(fitTransform(bounds, { w: rect.width, h: rect.height }));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [bounds, ids.length]);

  const fitAll = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setTransform(fitTransform(bounds, { w: rect.width, h: rect.height }));
  }, [bounds]);

  const focusCard = useCallback((card: CanvasCard) => {
    const pos = liveRef.current.get(card.id);
    const el = viewportRef.current;
    if (!pos || !el) return;
    const rect = el.getBoundingClientRect();
    const scale = Math.min(
      1.15,
      Math.max(
        0.8,
        (rect.width - 48) / Math.max(CARD_W + 120, 1),
        transformRef.current.scale * 1.6,
      ),
    );
    setTransform({
      scale,
      tx: rect.width / 2 - (pos.x + CARD_W / 2) * scale,
      ty: rect.height / 2 - (pos.y + CARD_H / 2) * scale,
    });
  }, []);

  const selectCard = useCallback((id: string) => {
    setSelectedId(id);
    setSelectedLink(null);
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const cardEl = target.closest<HTMLElement>("[data-card-id]");
    const cardId = cardEl?.dataset.cardId ?? null;
    // A pointer can be already inactive here (a stale synthetic or a
    // second touch after the first lifted). Capture is an optimisation
    // for keeping moves flowing to this element; a failure must never
    // break the drag that follows.
    try {
      viewportRef.current?.setPointerCapture(event.pointerId);
    } catch {
      // No active pointer for this id: keep handling moves normally.
    }
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (pointersRef.current.size === 1) {
      const origin = cardId
        ? (liveRef.current.get(cardId) ?? { x: 0, y: 0 })
        : { x: 0, y: 0 };
      dragRef.current = {
        cardId,
        startX: event.clientX,
        startY: event.clientY,
        origin,
        moved: false,
        dimmed: false,
        lastTapAt: dragRef.current.lastTapAt,
        lastTapId: dragRef.current.lastTapId,
      };
    } else if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        scale: transformRef.current.scale,
      };
      dragRef.current.cardId = null;
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pinchRef.current && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist > 0 && pinchRef.current.dist > 0) {
        const rect = viewportRef.current!.getBoundingClientRect();
        const mid = {
          x: (a.x + b.x) / 2 - rect.left,
          y: (a.y + b.y) / 2 - rect.top,
        };
        const t = transformRef.current;
        const nextScale = Math.min(
          2.5,
          Math.max(
            0.12,
            pinchRef.current.scale * (dist / pinchRef.current.dist),
          ),
        );
        const worldX = (mid.x - t.tx) / t.scale;
        const worldY = (mid.y - t.ty) / t.scale;
        paintTransform({
          scale: nextScale,
          tx: mid.x - worldX * nextScale,
          ty: mid.y - worldY * nextScale,
        });
        dragRef.current.moved = true;
      }
      return;
    }

    const drag = dragRef.current;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (!drag.moved) return;

    const t = transformRef.current;
    if (drag.cardId) {
      if (!drag.dimmed) {
        drag.dimmed = true;
        dimLinksOf(drag.cardId);
      }
      const next = clampPos(
        {
          x: drag.origin.x + dx / t.scale,
          y: drag.origin.y + dy / t.scale,
        },
        bounds,
      );
      liveRef.current.set(drag.cardId, next);
      const el = cardElsRef.current.get(drag.cardId);
      if (el) {
        el.style.left = `${next.x}px`;
        el.style.top = `${next.y}px`;
      }
    } else {
      paintTransform({
        scale: t.scale,
        tx: t.tx + dx,
        ty: t.ty + dy,
      });
      // Re-anchor so repeated moves stay relative to the last point.
      drag.startX = event.clientX;
      drag.startY = event.clientY;
    }
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    const drag = dragRef.current;
    if (pointersRef.current.size > 0) return;

    if (drag.cardId && drag.moved) {
      const pos = liveRef.current.get(drag.cardId);
      if (pos) {
        const nextSaved: SavedLayout = { ...saved };
        nextSaved[drag.cardId] = {
          x: Math.round(pos.x),
          y: Math.round(pos.y),
        };
        persistPositions(nextSaved);
        if (!guestMode) setLocalPositions(nextSaved);
      }
      // One render, after the gesture: strings snap back to the new place.
      setLive(new Map(liveRef.current));
      dimLinksOf(null);
    }
    // The camera moved without React; hand the last value back to state.
    if (drag.moved && !drag.cardId) {
      setTransform({ ...transformRef.current });
    }
    if (!drag.moved) {
      const now = Date.now();
      if (drag.cardId) {
        if (drag.lastTapId === drag.cardId && now - drag.lastTapAt < 350) {
          const card = model.cards.find((c) => c.id === drag.cardId);
          if (card) {
            selectCard(card.id);
            focusCard(card);
          }
          drag.lastTapAt = 0;
          drag.lastTapId = null;
        } else {
          selectCard(drag.cardId);
          drag.lastTapAt = now;
          drag.lastTapId = drag.cardId;
        }
      } else {
        setSelectedId(null);
        setSelectedLink(null);
      }
    }
    dragRef.current = {
      cardId: null,
      startX: 0,
      startY: 0,
      origin: { x: 0, y: 0 },
      moved: false,
      dimmed: false,
      lastTapAt: drag.lastTapAt,
      lastTapId: drag.lastTapId,
    };
  };

  const flushTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, []);
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const handleWheel = (event: WheelEvent) => {
      // Zoom only while the cursor is over the observations web; elsewhere
      // the page keeps its normal scroll.
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = event.clientX - rect.left;
      const my = event.clientY - rect.top;
      const t = transformRef.current;
      const factor = Math.exp(
        -Math.max(-400, Math.min(400, event.deltaY)) * 0.0012,
      );
      const nextScale = Math.min(2.5, Math.max(0.12, t.scale * factor));
      const worldX = (mx - t.tx) / t.scale;
      const worldY = (my - t.ty) / t.scale;
      paintTransform({
        scale: nextScale,
        tx: mx - worldX * nextScale,
        ty: my - worldY * nextScale,
      });
      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(() => {
          flushTimerRef.current = null;
          setTransform({ ...transformRef.current });
        }, 120);
      }
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [paintTransform]);

  const selectedCard = selectedId
    ? (model.cards.find((c) => c.id === selectedId) ?? null)
    : null;
  const selectedEdges = useMemo(() => {
    if (!selectedCard) return [];
    return graph.edges.filter(
      (e) => e.sourceId === selectedCard.id || e.targetId === selectedCard.id,
    );
  }, [graph, selectedCard]);

  const titleById = useMemo(
    () => new Map(model.cards.map((c) => [c.id, c.title])),
    [model.cards],
  );

  const switchView = (next: "canvas" | "list") => {
    setView(next);
    try {
      window.localStorage.setItem("symposium:canvas-mode:v1", next);
    } catch {
      // storage blocked: the choice lives for this session only
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="glass glass-edge-line flex flex-col gap-2 rounded-3xl p-5 sm:p-6">
        <span className="inline-flex items-center gap-2 font-mono text-[0.55rem] tracking-[0.28em] text-muted-foreground uppercase">
          <Network className="size-3.5" /> Playground · Graph and Playground
        </span>
        <h1 className="text-2xl font-medium tracking-tight">
          Your observations, on one canvas
        </h1>
        <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
          Every entry is a card. Drag a card to move it — the new place is kept
          after a reload. Drag the empty canvas to pan, pinch or scroll to zoom,
          tap a card to open it, double-tap to focus it.
        </p>
        <div
          className="mt-2 flex w-fit flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Playground or list"
        >
          {(["canvas", "list"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={view === mode}
              onClick={() => switchView(mode)}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0",
                view === mode
                  ? "glass-raised text-foreground"
                  : "glass-quiet text-muted-foreground hover:text-foreground",
              )}
            >
              {mode === "canvas" ? (
                <Network className="size-3.5" />
              ) : (
                <List className="size-3.5" />
              )}
              {mode === "canvas" ? "Playground" : "List"}
            </button>
          ))}
          {view === "canvas" ? (
            <>
              <button
                type="button"
                onClick={() => setWebMode((v) => !v)}
                aria-pressed={webMode}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0",
                  webMode
                    ? "glass-raised text-foreground"
                    : "glass-quiet text-muted-foreground hover:text-foreground",
                )}
              >
                <Network className="size-3.5" />{" "}
                {webMode ? "Web view" : "Normal view"}
              </button>
              <button
                type="button"
                onClick={fitAll}
                className="glass-quiet inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
              >
                <Maximize className="size-3.5" /> Fit
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => setShowObservations(true)}
            className="glass-raised inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs text-foreground transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
            aria-label="Open observations panel"
          >
            Observations
          </button>
        </div>
      </section>

      {entities.length === 0 ? (
        <section className="glass flex flex-col items-center gap-3 rounded-3xl px-5 py-12 text-center">
          <p className="text-sm text-foreground/85">
            Your playground is empty.
          </p>
          <p className="max-w-xs text-xs text-muted-foreground">
            {guestMode
              ? "Still in guest mode. Capture and link two entries and you will see cards here."
              : "Create entries in the workspace, then link them. They will appear here."}
          </p>
          <Link
            href="/workspace"
            className="glass-raised inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
          >
            {guestMode ? "Go to guest workspace" : "Open workspace"}{" "}
            <ArrowUpRight className="size-3.5" />
          </Link>
        </section>
      ) : view === "list" ? (
        <section
          className="glass glass-edge-line flex flex-col gap-1.5 rounded-3xl p-4 sm:p-5"
          aria-label="Text list of all entries"
        >
          <h2 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
            All entries
          </h2>
          {model.cards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => selectCard(card.id)}
              aria-pressed={card.id === selectedId}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0",
                card.id === selectedId
                  ? "bg-foreground/10 text-foreground"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  entityTypeMeta[card.entityType].dotClassName,
                )}
              />
              <span className="min-w-0 flex-1 truncate">{card.title}</span>
              <span className="shrink-0 font-mono text-[0.6rem]">
                {card.typeLabel === "SELF-OBSERVATION"
                  ? "Self-observation"
                  : entityTypeMeta[card.entityType].label}
              </span>
              <span className="shrink-0 font-mono text-[0.6rem] text-muted-foreground">
                {card.linkCount} {card.linkCount === 1 ? "link" : "links"}
              </span>
            </button>
          ))}
          {selectedCard ? (
            <div className="glass-quiet mt-3 flex flex-col gap-2 rounded-2xl p-4">
              <h3 className="text-sm font-medium">{selectedCard.title}</h3>
              <p className="text-xs text-muted-foreground">
                {selectedCard.typeLabel} · {selectedCard.origin} ·{" "}
                {selectedCard.subject} · {selectedCard.linkCount}{" "}
                {selectedCard.linkCount === 1 ? "link" : "links"}
              </p>
              <Link
                href={`/workspace/${selectedCard.id}`}
                className="glass-raised inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
              >
                Open entry <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          ) : null}
        </section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[1.7fr_1fr]">
          <section
            className="glass glass-edge-line min-w-0 overflow-hidden rounded-3xl"
            aria-label="Observation canvas"
          >
            <div
              ref={viewportRef}
              data-canvas-viewport="true"
              className={cn(
                "relative h-[75dvh] min-h-[460px] w-full cursor-grab touch-none overflow-hidden overscroll-contain select-none active:cursor-grabbing",
                webMode && "web-stage",
              )}
              role="application"
              aria-label={`Playground with ${model.cards.length} cards and ${model.links.length} links. Drag a card to move it, drag the background to pan, pinch or scroll to zoom.`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onDoubleClick={(event) => {
                const cardEl = (
                  event.target as HTMLElement
                ).closest<HTMLElement>("[data-card-id]");
                const id = cardEl?.dataset.cardId;
                if (id) {
                  const card = model.cards.find((c) => c.id === id);
                  if (card) {
                    selectCard(id);
                    focusCard(card);
                  }
                }
              }}
            >
              <div
                ref={worldRef}
                data-canvas-world="true"
                className="absolute top-0 left-0 will-change-transform"
                style={{
                  width: bounds.w,
                  height: bounds.h,
                  transform: `translate3d(${transform.tx}px, ${transform.ty}px, 0) scale(${transform.scale})`,
                  transformOrigin: "0 0",
                }}
              >
                {webMode ? (
                  <canvas
                    ref={webCanvasRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0"
                    style={{ width: bounds.w, height: bounds.h }}
                  />
                ) : null}
                <svg
                  className="pointer-events-none absolute inset-0 overflow-visible"
                  width={bounds.w}
                  height={bounds.h}
                  aria-hidden="true"
                >
                  {model.links.map((link) => {
                    const a = live.get(link.sourceId);
                    const b = live.get(link.targetId);
                    if (!a || !b) return null;
                    const { d: normalD, chip } = linkPath(
                      { ...a, w: CARD_W, h: CARD_H },
                      { ...b, w: CARD_W, h: CARD_H },
                    );
                    const key = linkKey(link.sourceId, link.targetId);
                    const active =
                      selectedLink === key ||
                      selectedId === link.sourceId ||
                      selectedId === link.targetId;
                    return (
                      <g
                        key={key}
                        ref={(el) => {
                          if (el) linkElsRef.current.set(key, el);
                          else linkElsRef.current.delete(key);
                        }}
                      >
                        {!webMode ? (
                          <path
                            d={normalD}
                            fill="none"
                            stroke={
                              active
                                ? "var(--accent-signal)"
                                : "var(--graph-edge)"
                            }
                            strokeOpacity={active ? 1 : 0.65}
                            strokeWidth={active ? 1.6 : 1.1}
                            strokeDasharray={
                              link.kind === "ss" ? "5 4" : "1.5 4"
                            }
                            strokeLinecap="round"
                          />
                        ) : null}
                        <g
                          transform={`translate(${chip.x},${chip.y})`}
                          className="pointer-events-auto cursor-pointer"
                          role="button"
                          tabIndex={0}
                          aria-label={`${link.label}: ${titleById.get(link.sourceId) ?? "entry"} linked to ${titleById.get(link.targetId) ?? "entry"}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedLink(key);
                            setSelectedId(null);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedLink(key);
                            }
                          }}
                        >
                          <rect
                            x={-26}
                            y={-11}
                            width={52}
                            height={22}
                            rx={11}
                            fill="var(--card)"
                            stroke={
                              active
                                ? "var(--accent-signal)"
                                : "var(--border-strong)"
                            }
                            strokeWidth={1}
                          />
                          <text
                            textAnchor="middle"
                            dy={4}
                            fontSize="11"
                            fill={
                              active
                                ? "var(--accent-signal)"
                                : "var(--muted-foreground)"
                            }
                            className="font-mono"
                          >
                            {link.label}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </svg>

                {!webMode
                  ? model.cards.map((card) => {
                      const pos = live.get(card.id) ?? { x: 24, y: 24 };
                      return (
                        <CanvasCardView
                          key={card.id}
                          card={card}
                          x={pos.x}
                          y={pos.y}
                          active={card.id === selectedId}
                          register={registerCard}
                        />
                      );
                    })
                  : null}
                {webMode
                  ? model.cards.map((card) => {
                      const pos = live.get(card.id) ?? { x: 24, y: 24 };
                      const cx = pos.x + CARD_W / 2;
                      const cy = pos.y + CARD_H / 2;
                      const active = card.id === selectedId;
                      // Heavier nodes for the hubs: each link adds weight.
                      const size = 32 + Math.min(card.linkCount, 7) * 4.5;
                      return (
                        <article
                          key={card.id}
                          data-card-id={card.id}
                          data-active={active ? "true" : undefined}
                          className={cn("web-node", active && "z-10")}
                          style={
                            {
                              left: cx - size / 2,
                              top: cy - size / 2,
                              width: size,
                              height: size,
                              touchAction: "none",
                            } as React.CSSProperties
                          }
                          aria-label={`${card.title}. ${card.typeLabel}. ${card.linkCount} links.`}
                        >
                          <span className="web-node-halo" aria-hidden="true" />
                          <span className="web-node-core" aria-hidden="true" />
                          <span className="web-node-label font-mono">
                            {card.title.length > 20
                              ? card.title.slice(0, 20) + "…"
                              : card.title}
                          </span>
                        </article>
                      );
                    })
                  : null}
              </div>

              <p className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-background/60 px-2.5 py-1 font-mono text-[0.55rem] tracking-[0.16em] text-muted-foreground uppercase tabular-nums">
                <span ref={badgeRef}>{Math.round(transform.scale * 100)}%</span>
              </p>
            </div>
            <p className="px-4 pt-3 pb-4 text-[0.65rem] text-muted-foreground">
              Dashed thin lines are Self-Observation links (SS). Dotted thin
              lines are concept links (CN). Tap a card to open it, double-tap to
              focus it.
            </p>
          </section>

          <aside className="flex min-w-0 flex-col gap-5">
            {selectedCard ? (
              <section className="glass glass-edge-line flex flex-col gap-3 rounded-3xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-medium tracking-tight">
                    {selectedCard.title}
                  </h2>
                  <button
                    type="button"
                    aria-label="Close card detail"
                    onClick={() => setSelectedId(null)}
                    className="glass-quiet grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border/10 bg-foreground/4 px-2.5 py-1 text-[0.65rem] text-muted-foreground">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      entityTypeMeta[selectedCard.entityType].dotClassName,
                    )}
                  />
                  {entityTypeMeta[selectedCard.entityType].label}
                </span>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {selectedCard.origin} · {selectedCard.subject} ·{" "}
                  {selectedCard.linkCount}{" "}
                  {selectedCard.linkCount === 1 ? "link" : "links"}
                </p>
                {selectedEdges.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {selectedEdges.map((edge, i) => {
                      const otherId =
                        edge.sourceId === selectedCard.id
                          ? edge.targetId
                          : edge.sourceId;
                      const link = model.links.find(
                        (l) =>
                          linkKey(l.sourceId, l.targetId) ===
                          linkKey(edge.sourceId, edge.targetId),
                      );
                      return (
                        <li
                          key={i}
                          className="glass-quiet rounded-xl px-3 py-2 text-xs leading-relaxed"
                        >
                          <span className="text-foreground/85">
                            {titleById.get(otherId) ?? "Entry"}
                          </span>
                          {link ? (
                            <span className="ml-2 font-mono text-[0.6rem] text-[var(--accent-signal)]">
                              {link.label}
                            </span>
                          ) : null}
                          <span className="block text-muted-foreground">
                            {edge.shared.trim()
                              ? edge.shared
                              : "No reason saved yet. Open the entry and link it again by hand."}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Not linked to anything yet.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/workspace/${selectedCard.id}`}
                    className="glass-raised inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
                  >
                    Open entry <ArrowUpRight className="size-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => focusCard(selectedCard)}
                    className="glass-quiet inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
                  >
                    Focus
                  </button>
                </div>
              </section>
            ) : selectedLink ? (
              <section className="glass glass-edge-line flex flex-col gap-2 rounded-3xl p-5">
                <h2 className="text-sm font-medium tracking-tight">
                  {model.links.find(
                    (l) => linkKey(l.sourceId, l.targetId) === selectedLink,
                  )?.label ?? "Link"}
                </h2>
                {(() => {
                  const link = model.links.find(
                    (l) => linkKey(l.sourceId, l.targetId) === selectedLink,
                  );
                  if (!link) return null;
                  return (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {titleById.get(link.sourceId) ?? "Entry"} —{" "}
                      {titleById.get(link.targetId) ?? "entry"}
                      {link.shared.trim() ? `. ${link.shared}` : ""}
                    </p>
                  );
                })()}
              </section>
            ) : (
              <section className="glass glass-edge-line flex flex-col gap-2 rounded-3xl p-5">
                <h2 className="text-sm font-medium tracking-tight">
                  Tap a card
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Its links and reasons appear here. Double-tap a card to centre
                  and zoom it.
                </p>
              </section>
            )}

            <section className="glass-quiet flex flex-col gap-2 rounded-2xl p-4">
              <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                Orphans — not linked
              </h3>
              {graph.orphans.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Every entry is linked.
                </p>
              ) : (
                graph.orphans.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => selectCard(n.id)}
                    className="flex items-center gap-2 rounded-full px-2 py-1 text-left text-xs text-muted-foreground transition-all duration-300 hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        entityTypeMeta[n.type].dotClassName,
                      )}
                    />{" "}
                    {n.title}
                  </button>
                ))
              )}
              <h3 className="mt-2 font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                Most connected
              </h3>
              {graph.hubs.every((h) => h.degree === 0) ? (
                <p className="text-xs text-muted-foreground">No hubs yet.</p>
              ) : (
                graph.hubs
                  .filter((h) => h.degree > 0)
                  .map((h) => (
                    <p key={h.id} className="text-xs text-muted-foreground">
                      {h.title} — {h.degree} {h.degree === 1 ? "link" : "links"}
                    </p>
                  ))
              )}
            </section>
          </aside>
        </div>
      )}

      {children}

      {showObservations ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Observations"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowObservations(false);
          }}
        >
          <div className="glass-raised glass-edge-line flex max-h-[80dvh] w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-3xl p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium tracking-tight">
                Observations
              </h2>
              <button
                type="button"
                aria-label="Close observations"
                onClick={() => setShowObservations(false)}
                className="glass-quiet grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
              >
                <X className="size-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tap an observation to open it. Its text appears below.
            </p>
            {entities.filter((e) => e.entityType === "observation").length ===
            0 ? (
              <p className="text-sm text-muted-foreground">
                No observations yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {entities
                  .filter((e) => e.entityType === "observation")
                  .map((e) => (
                    <li
                      key={e.id}
                      className="glass-quiet flex flex-col gap-2 rounded-2xl p-4"
                    >
                      <h3 className="text-sm font-medium text-foreground">
                        {e.title}
                      </h3>
                      {e.note ? (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                          {e.note}
                        </p>
                      ) : null}
                      <Link
                        href={`/workspace/${e.id}`}
                        className="glass-raised inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
                      >
                        Open observation <ArrowUpRight className="size-3.5" />
                      </Link>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
