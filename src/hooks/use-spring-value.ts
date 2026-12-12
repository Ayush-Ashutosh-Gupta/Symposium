"use client";

import { useEffect, useRef, useState } from "react";

type SpringConfig = {
  stiffness?: number;
  damping?: number;
  mass?: number;
};

/**
 * A small critically-damped spring for layout values (tab position, magnetic
 * offsets). It keeps its own rAF loop and stops when the value settles.
 */
export function useSpringValue(
  target: number,
  { stiffness = 210, damping = 26, mass = 1 }: SpringConfig = {},
) {
  const [state, setState] = useState({ value: target, velocity: 0 });
  const valueRef = useRef(target);
  const velocityRef = useRef(0);
  const frameRef = useRef(0);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      valueRef.current = target;
      velocityRef.current = 0;
      const frame = requestAnimationFrame(() =>
        setState({ value: target, velocity: 0 }),
      );
      return () => cancelAnimationFrame(frame);
    }

    let last = performance.now();

    const step = (now: number) => {
      const delta = Math.min((now - last) / 1000, 0.064);
      last = now;

      // Fixed sub-steps keep the integrator stable when frames are long.
      const subSteps = 4;
      const stepSeconds = delta / subSteps;
      for (let index = 0; index < subSteps; index += 1) {
        const displacement = valueRef.current - target;
        const force = -stiffness * displacement - damping * velocityRef.current;
        velocityRef.current += (force / mass) * stepSeconds;
        valueRef.current += velocityRef.current * stepSeconds;
      }

      const displacement = valueRef.current - target;
      const settled =
        Math.abs(displacement) < 0.02 && Math.abs(velocityRef.current) < 0.02;

      if (settled) {
        valueRef.current = target;
        velocityRef.current = 0;
        setState({ value: target, velocity: 0 });
        frameRef.current = 0;
        return;
      }

      setState({
        value: valueRef.current,
        velocity: velocityRef.current,
      });
      frameRef.current = requestAnimationFrame(step);
    };

    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, [target, stiffness, damping, mass]);

  return state;
}
