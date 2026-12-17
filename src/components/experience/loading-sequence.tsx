"use client";

import { useEffect, useRef, useState } from "react";
import {
  BOOT_STAGE,
  BOOT_TIMELINE,
  buildBootScene,
  type WebNode,
} from "@/lib/boot/scene";

const BOOT_KEY = "symposium:booted";

/*
 * Built once per module load. The scene is pure data, so sharing it is
 * safe and keeps render free of refs.
 */
const SCENE = buildBootScene();

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function hasSeenBoot(): boolean {
  try {
    return sessionStorage.getItem(BOOT_KEY) === "1";
  } catch {
    return false;
  }
}

function markBooted(): void {
  try {
    sessionStorage.setItem(BOOT_KEY, "1");
  } catch {
    // Storage blocked: the intro simply plays again next load.
  }
  document.documentElement.dataset.booted = "true";
}

type Phase = "waiting" | "loading" | "leaving" | "done";

/**
 * First-load sequence. One orb drifts to the centre, strings grow a
 * web of orbs in three waves, a few orbs fall away, and the rest slide
 * into the word Symposium made of orbs and thin strings. It plays
 * once per browser session; the pre-paint script in the root layout
 * hides the overlay at once when the session already saw it.
 *
 * Reliability: every path ends. Timers target absolute deadlines, so
 * a late script only shortens the show. A tap or key press skips, a
 * hard timer caps the whole thing, and the CSS fallback in
 * globals.css fades the overlay away even if this script never runs.
 */
export function LoadingSequence() {
  const scene = SCENE;

  const [phase, setPhase] = useState<Phase>(() => {
    if (
      typeof document !== "undefined" &&
      document.documentElement.dataset.booted === "true"
    ) {
      return "done";
    }
    return "waiting";
  });
  const [reducedMotion] = useState<boolean>(prefersReducedMotion);
  const doneRef = useRef(false);

  useEffect(() => {
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      markBooted();
      setPhase("done");
    };

    const reduced = prefersReducedMotion();
    // The story clock starts when the page can react (interactive),
    // not at script run. Until then the overlay holds a quiet screen,
    // so the last load work does not fight the first frames of the
    // story. The hard cap still anchors to the first clock reading,
    // so a hung page can never hold the overlay past the cap.
    const t0 = performance.now();

    if (hasSeenBoot()) {
      markBooted();
      const frame = window.requestAnimationFrame(() => setPhase("done"));
      return () => window.cancelAnimationFrame(frame);
    }

    const timers: number[] = [];
    // Fire at an absolute point on the timeline. A script that starts
    // late fires sooner, never later than the hard cap.
    const at = (targetMs: number, fn: () => void) => {
      const delay = Math.max(0, targetMs - (performance.now() - t0));
      timers.push(window.setTimeout(fn, delay));
    };

    // The clock keeps its first reading: late gate opening plays the
    // parts of the story that still fit, shorter, never longer.
    const startShow = () => {
      setPhase("loading");
      if (reduced) {
        at(BOOT_TIMELINE.reducedLeaveMs, () => setPhase("leaving"));
        at(BOOT_TIMELINE.reducedDoneMs, finish);
        at(BOOT_TIMELINE.hardCapMs, finish);
        return;
      }
      at(BOOT_TIMELINE.leaveAtMs, () => setPhase("leaving"));
      at(BOOT_TIMELINE.doneAtMs, finish);
      at(BOOT_TIMELINE.hardCapMs, finish);
    };

    let cancelled = false;
    if (
      document.readyState === "interactive" ||
      document.readyState === "complete"
    ) {
      startShow();
    } else {
      let started = false;
      const onReady = () => {
        if (cancelled || started) return;
        started = true;
        document.removeEventListener("readystatechange", onReady);
        startShow();
      };
      document.addEventListener("readystatechange", onReady);
      timers.push(
        window.setTimeout(() => {
          document.removeEventListener("readystatechange", onReady);
          if (!cancelled && !started) {
            started = true;
            startShow();
          }
        }, BOOT_TIMELINE.interactiveWaitMs),
      );
    }

    // Absolute backstop from first run, whatever the gate does.
    const bootStart = performance.now();
    timers.push(
      window.setTimeout(
        finish,
        Math.max(
          0,
          BOOT_TIMELINE.interactiveWaitMs +
            BOOT_TIMELINE.hardCapMs -
            (performance.now() - bootStart),
        ),
      ),
    );

    const skip = () => {
      setPhase("leaving");
      window.setTimeout(finish, BOOT_TIMELINE.leaveFadeMs);
    };
    const onPointer = () => skip();
    const onKey = () => skip();
    window.addEventListener("pointerdown", onPointer, { once: true });
    window.addEventListener("keydown", onKey, { once: true });

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (phase === "done") return null;

  const t = BOOT_TIMELINE;
  const nodeById = new Map(scene.nodes.map((node) => [node.id, node]));
  const pointByIndex = new Map(
    scene.points.map((point) => [point.index, point]),
  );

  const growDelay = (node: WebNode): number => {
    if (node.wave === 1) {
      return t.wave1StartMs + node.waveIndex * t.wave1StaggerMs;
    }
    if (node.wave === 2) {
      return t.wave2StartMs + node.waveIndex * t.wave2StaggerMs;
    }
    if (node.wave === 3) {
      return t.wave3StartMs + node.waveIndex * t.wave3StaggerMs;
    }
    return 0;
  };

  const orbStyle = (node: WebNode): React.CSSProperties => {
    const point =
      node.wordIndex >= 0 ? pointByIndex.get(node.wordIndex) : undefined;
    const style: React.CSSProperties & Record<string, string> = {
      "--boot-form-x": point ? `${point.x - node.x}px` : "0px",
      "--boot-form-y": point ? `${point.y - node.y}px` : "0px",
      // The seed stays the one lit bead, a touch smaller so the letter
      // it lands on still reads.
      "--boot-form-scale": node.wave === 0 ? "0.62" : "0.88",
      "--boot-form-delay": `${BOOT_TIMELINE.formStartMs + node.id * 6}ms`,
      "--boot-fall-x": `${node.fallDx}px`,
      "--boot-fall-delay": `${BOOT_TIMELINE.fallStartMs + node.id * 10}ms`,
      "--boot-breathe-delay": `${BOOT_TIMELINE.breatheStartMs + node.id * 12}ms`,
      "--boot-grow-delay": `${growDelay(node)}ms`,
    };
    return style;
  };

  const stringStyle = (
    wave: WebNode["wave"],
    waveIndex: number,
    fadeBase: number,
    withFaller: boolean,
  ): React.CSSProperties => {
    const delay =
      wave === 1
        ? t.wave1StartMs + waveIndex * t.wave1StaggerMs
        : wave === 2
          ? t.wave2StartMs + waveIndex * t.wave2StaggerMs
          : t.wave3StartMs + waveIndex * t.wave3StaggerMs;
    const growMs =
      wave === 1 ? t.wave1GrowMs : wave === 2 ? t.wave2GrowMs : t.wave3GrowMs;
    const style: React.CSSProperties & Record<string, string> = {
      "--boot-grow-delay": `${delay}ms`,
      "--boot-grow-ms": `${growMs}ms`,
      // Strings to falling orbs snap at the fall. The other web
      // strings fade as their orbs leave to form the word.
      "--boot-fade-delay": withFaller
        ? `${BOOT_TIMELINE.fallStartMs + fadeBase * 10}ms`
        : `${BOOT_TIMELINE.formStartMs + fadeBase * 6}ms`,
    };
    return style;
  };

  const radiusFor = (node: WebNode) =>
    node.wave === 0
      ? BOOT_STAGE.seedRadius
      : node.wave === 1
        ? BOOT_STAGE.wave1Radius
        : node.wave === 2
          ? BOOT_STAGE.wave2Radius
          : BOOT_STAGE.wave3Radius;

  return (
    <div
      className="boot-overlay"
      data-phase={phase}
      data-reduced={reducedMotion ? "true" : undefined}
      role="status"
      aria-live="polite"
      aria-label="Loading Symposium"
    >
      <span className="sr-only">Loading Symposium</span>
      <div className="boot-veil" aria-hidden="true" />
      <div className="boot-stage" aria-hidden="true">
        <svg
          className="boot-svg"
          viewBox={`0 0 ${BOOT_STAGE.width} ${BOOT_STAGE.height}`}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <radialGradient id="boot-halo-fill">
              <stop
                offset="0%"
                stopColor="var(--graph-node-dot)"
                stopOpacity="0.42"
              />
              <stop
                offset="38%"
                stopColor="var(--graph-node-dot)"
                stopOpacity="0.1"
              />
              <stop
                offset="100%"
                stopColor="var(--graph-node-dot)"
                stopOpacity="0"
              />
            </radialGradient>
            {/* Lit bead: bright core, soft rim, so no orb reads as a hole. */}
            <radialGradient id="boot-orb-core">
              <stop
                offset="0%"
                stopColor="var(--graph-node-dot)"
                stopOpacity="0.5"
              />
              <stop
                offset="52%"
                stopColor="var(--graph-node-dot)"
                stopOpacity="0.16"
              />
              <stop
                offset="100%"
                stopColor="var(--graph-node-dot)"
                stopOpacity="0.05"
              />
            </radialGradient>
            {/* Royal blue bead for the I, bright core to a smooth rim. */}
            <radialGradient id="boot-orb-core-i">
              <stop
                offset="0%"
                stopColor="oklch(0.84 0.12 250)"
                stopOpacity="1"
              />
              <stop
                offset="46%"
                stopColor="oklch(0.62 0.23 264)"
                stopOpacity="1"
              />
              <stop
                offset="100%"
                stopColor="oklch(0.5 0.22 266)"
                stopOpacity="1"
              />
            </radialGradient>
          </defs>
          {/* Two calm rings leave the seed like a quiet sonar ping. */}
          <g className="boot-rings">
            <circle
              className="boot-ring"
              cx={BOOT_STAGE.cx}
              cy={BOOT_STAGE.cy}
              r={BOOT_STAGE.seedRadius}
            />
            <circle
              className="boot-ring boot-ring-late"
              cx={BOOT_STAGE.cx}
              cy={BOOT_STAGE.cy}
              r={BOOT_STAGE.seedRadius}
            />
          </g>
          <circle
            className="boot-halo"
            cx={BOOT_STAGE.cx}
            cy={BOOT_STAGE.cy}
            r={98}
            fill="url(#boot-halo-fill)"
          />
          <g className="boot-strings">
            {scene.strings.map((string) => {
              const a = nodeById.get(string.a);
              const b = nodeById.get(string.b);
              if (!a || !b) return null;
              return (
                <line
                  key={`s-${string.a}-${string.b}`}
                  className={`boot-string boot-string-fades wave-${string.wave}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  style={stringStyle(
                    string.wave,
                    string.waveIndex,
                    string.a,
                    string.withFaller,
                  )}
                />
              );
            })}
          </g>
          <g className="boot-word-links">
            {scene.wordLinks.map((link, i) => {
              const a = scene.points[link.a];
              const b = scene.points[link.b];
              if (!a || !b) return null;
              const isI = a.letter === 6;
              const style: React.CSSProperties & Record<string, string> = {
                "--boot-link-delay": `${t.wordLinksStartMs + i * 5}ms`,
              };
              return (
                <line
                  key={`w-${link.a}-${link.b}`}
                  className={
                    isI
                      ? "boot-wordmark-link boot-link-i"
                      : "boot-wordmark-link"
                  }
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  style={style}
                />
              );
            })}
          </g>
          <g className="boot-orbs">
            {scene.nodes.map((node) => {
              const point =
                node.wordIndex >= 0 ? scene.points[node.wordIndex] : null;
              const isI = point?.letter === 6;
              return (
                <circle
                  key={node.id}
                  className={[
                    "boot-orb",
                    node.falls ? "boot-orb-falls" : "boot-orb-holds",
                    `wave-${node.wave}`,
                    isI ? "boot-orb-i" : null,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  cx={node.x}
                  cy={node.y}
                  r={radiusFor(node)}
                  style={orbStyle(node)}
                />
              );
            })}
          </g>
          {/* Hairline rule under the word, the last calm detail. */}
          <line
            className="boot-rule"
            x1={BOOT_STAGE.cx - 186}
            y1={BOOT_STAGE.cy + 84}
            x2={BOOT_STAGE.cx + 186}
            y2={BOOT_STAGE.cy + 84}
            style={
              {
                "--boot-rule-delay": `${t.wordLinksStartMs + 120}ms`,
              } as React.CSSProperties
            }
          />
        </svg>
      </div>
    </div>
  );
}
