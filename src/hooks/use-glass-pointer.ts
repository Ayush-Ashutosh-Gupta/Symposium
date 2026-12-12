"use client";

import { useCallback, useRef } from "react";
import type { PointerEvent } from "react";

/**
 * Tracks the pointer inside a glass surface. Components read the values as CSS
 * variables in `::before` (specular highlight) or in a magnetic transform.
 */
export function useGlassPointer<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  const onPointerMove = useCallback((event: PointerEvent<T>) => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    node.style.setProperty("--mx", `${x}px`);
    node.style.setProperty("--my", `${y}px`);
  }, []);

  const onPointerLeave = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    node.style.removeProperty("--mx");
    node.style.removeProperty("--my");
  }, []);

  return { ref, handlers: { onPointerMove, onPointerLeave } };
}
