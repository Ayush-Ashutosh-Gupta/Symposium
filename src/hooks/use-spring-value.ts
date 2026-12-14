"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";

type SpringConfig = {
  stiffness?: number;
  damping?: number;
  mass?: number;
};

/**
 * Drives one numeric spring (tab position, indicator width) by calling
 * `apply` with the current value and velocity. The caller writes to the
 * node's style, so React never re-renders per frame. The old version held
 * the value in state, which re-rendered the whole subtree on every frame;
 * that is what made tab and button motion stutter on weak phones.
 *
 * The loop stops itself when the value settles. Reduced-motion users jump
 * straight to the target.
 *
 * `ref` is accepted for API compatibility and is simply returned; the
 * caller owns the node and reads it inside `apply`.
 */
export function useSpringValue<T extends HTMLElement = HTMLElement>(
  target: number,
  _apply: (value: number, velocity: number) => void,
  { stiffness = 210, damping = 26, mass = 1 }: SpringConfig = {},
  ref?: RefObject<T | null>,
) {
  const valueRef = useRef<number | null>(null);
  const velocityRef = useRef(0);
  const frameRef = useRef(0);
  const applyRef = useRef(_apply);

  // Keep the latest callback reachable from the loop without re-arming it.
  useEffect(() => {
    applyRef.current = _apply;
  });

  if (valueRef.current === null) valueRef.current = target;

  useEffect(() => {
    const applyNow = () =>
      applyRef.current(valueRef.current ?? target, velocityRef.current);

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      valueRef.current = target;
      velocityRef.current = 0;
      applyNow();
      return;
    }

    let last = performance.now();

    const step = (now: number) => {
      const delta = Math.min((now - last) / 1000, 0.064);
      last = now;

      const subSteps = 4;
      const stepSeconds = delta / subSteps;
      for (let index = 0; index < subSteps; index += 1) {
        const displacement = (valueRef.current ?? target) - target;
        const force = -stiffness * displacement - damping * velocityRef.current;
        velocityRef.current += (force / mass) * stepSeconds;
        valueRef.current =
          (valueRef.current ?? target) + velocityRef.current * stepSeconds;
      }

      const displacement = (valueRef.current ?? target) - target;
      const settled =
        Math.abs(displacement) < 0.02 && Math.abs(velocityRef.current) < 0.02;

      if (settled) {
        valueRef.current = target;
        velocityRef.current = 0;
        applyNow();
        frameRef.current = 0;
        return;
      }

      applyNow();
      frameRef.current = requestAnimationFrame(step);
    };

    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, [target, stiffness, damping, mass]);

  return ref;
}
