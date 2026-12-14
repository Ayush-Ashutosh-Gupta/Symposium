"use client";

import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent } from "react";

/**
 * Tracks the pointer inside a glass surface. Components read the values as
 * CSS variables in `::before` (specular highlight) or in a magnetic
 * transform.
 *
 * Writes are batched through requestAnimationFrame and cached by rect, so
 * a fast pointer move costs one style write per frame instead of a layout
 * read on every move event. On touch devices there is no hover, so this
 * stays silent.
 */
export function useGlassPointer<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const frameRef = useRef(0);
  const pendingRef = useRef<{ x: number; y: number } | null>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const flush = useCallback(() => {
    frameRef.current = 0;
    const node = ref.current;
    const pending = pendingRef.current;
    if (!node || !pending) return;
    node.style.setProperty("--mx", `${pending.x}px`);
    node.style.setProperty("--my", `${pending.y}px`);
  }, []);

  const onPointerMove = useCallback(
    (event: PointerEvent<T>) => {
      const node = ref.current;
      if (!node) return;
      if (!rectRef.current) rectRef.current = node.getBoundingClientRect();
      const rect = rectRef.current;
      pendingRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      if (!frameRef.current) {
        frameRef.current = requestAnimationFrame(flush);
      }
    },
    [flush],
  );

  const onPointerLeave = useCallback(() => {
    rectRef.current = null;
    pendingRef.current = null;
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    const node = ref.current;
    if (!node) return;
    node.style.removeProperty("--mx");
    node.style.removeProperty("--my");
  }, []);

  useEffect(
    () => () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  return { ref, handlers: { onPointerMove, onPointerLeave } };
}
