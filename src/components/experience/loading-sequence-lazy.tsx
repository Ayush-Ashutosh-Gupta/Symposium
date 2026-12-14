"use client";

/*
 * The boot overlay, loaded apart from the first paint.
 *
 * The scene is pure data but the timeline, timers and SVG drawing all
 * live in LoadingSequence. The root layout renders this wrapper so the
 * 79 orb and string elements do not weigh on the first paint of every
 * page. The wrapper renders nothing until the session really needs the
 * show, mirrors the pre-paint script in the root layout (a session
 * that already booted never pays for the script at all), and loads the
 * sequence once, on the first animation frame.
 */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const LoadingSequence = dynamic(
  () =>
    import("@/components/experience/loading-sequence").then((m) => ({
      default: m.LoadingSequence,
    })),
  { ssr: false },
);

export function LoadingSequenceLazy() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof document !== "undefined") {
      if (document.documentElement.dataset.booted === "true") return;
      try {
        if (sessionStorage.getItem("symposium:booted") === "1") return;
      } catch {
        // Storage blocked: fall through and show the sequence.
      }
    }
    const frame = window.requestAnimationFrame(() => setShow(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  if (!show) return null;
  return <LoadingSequence />;
}
