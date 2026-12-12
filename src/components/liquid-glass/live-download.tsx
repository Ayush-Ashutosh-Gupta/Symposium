"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { DownloadDial } from "@/components/liquid-glass/download-dial";

/**
 * Live download demo: a glass dial with a condensation ring and a droplet that
 * travels with the progress arc. Progress is time based, not a CSS keyframe.
 * Real transfers use `DownloadDial` with their own progress.
 */
export function LiveDownload() {
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const progressRef = useRef(0);
  const complete = progress >= 1;

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();

    const step = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;
      progressRef.current = Math.min(1, progressRef.current + delta * 0.22);
      setProgress(progressRef.current);

      if (progressRef.current >= 1) {
        setRunning(false);
        return;
      }

      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  return (
    <div className="flex flex-col items-center gap-6">
      <DownloadDial
        progress={progress}
        label={
          complete
            ? "Complete"
            : running
              ? "Downloading"
              : progress > 0
                ? "Paused"
                : "Ready"
        }
        detail={`${(18.4 * progress).toFixed(1)} MB`}
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (complete) {
              progressRef.current = 0;
              setProgress(0);
              setRunning(true);
              return;
            }
            setRunning((value) => !value);
          }}
          className="glass-raised inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5"
        >
          {complete ? (
            <RotateCcw className="size-3.5" />
          ) : running ? (
            <Pause className="size-3.5" />
          ) : (
            <Play className="size-3.5" />
          )}
          {complete ? "Again" : running ? "Pause" : "Start"}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            progressRef.current = 0;
            setProgress(0);
          }}
          aria-label="Reset download"
          className="glass-quiet grid size-10 place-items-center rounded-full transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground"
        >
          <RotateCcw className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
