import { cn } from "@/lib/utils";

const RADIUS = 74;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type Props = {
  /** 0 to 1. */
  progress: number;
  label: string;
  detail: string;
  className?: string;
};

/**
 * The dial behind Live Download: condensation ring, progress arc, travelling
 * droplet and a live percentage. Pure presentation, so any real transfer can
 * drive it with its own progress.
 */
export function DownloadDial({ progress, label, detail, className }: Props) {
  const clamped = Math.max(0, Math.min(1, progress));
  const angle = clamped * 360 - 90;

  return (
    <div className={cn("flex flex-col items-center gap-5", className)}>
      <p
        className="text-[0.65rem] tracking-[0.34em] text-muted-foreground uppercase"
        aria-live="polite"
      >
        {label}
      </p>

      <div className="relative grid size-56 place-items-center">
        <div
          aria-hidden="true"
          className="absolute inset-4 rounded-full bg-[radial-gradient(circle,oklch(1_0_0_/_7%),transparent_68%)] blur-xl"
        />
        <svg
          viewBox="0 0 200 200"
          className="absolute inset-0 size-full -rotate-90"
          role="img"
          aria-label={`${label}, ${Math.round(clamped * 100)} percent`}
        >
          <defs>
            <linearGradient id="download-arc" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="oklch(1 0 0 / 35%)" />
              <stop offset="55%" stopColor="oklch(1 0 0 / 90%)" />
              <stop offset="100%" stopColor="oklch(1 0 0)" />
            </linearGradient>
          </defs>
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke="oklch(1 0 0 / 8%)"
            strokeWidth="10"
          />
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke="oklch(1 0 0 / 5%)"
            strokeWidth="18"
            strokeDasharray="1 7"
            strokeLinecap="round"
          />
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke="url(#download-arc)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - clamped)}
            className="drop-shadow-[0_0_10px_oklch(1_0_0_/_55%)]"
          />
        </svg>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-transform duration-150 ease-linear"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <span
            className={cn(
              "absolute top-1/2 left-1/2 size-3 rounded-full bg-white",
              "shadow-[0_0_14px_4px_oklch(1_0_0_/_55%)]",
            )}
            style={{
              transform: `translate(-50%, -50%) translateY(-${RADIUS}px)`,
            }}
          />
        </div>

        <div className="glass relative grid size-36 place-items-center rounded-full">
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(120%_90%_at_50%_0%,oklch(1_0_0_/_10%),transparent_60%)]" />
          <div className="relative text-center">
            <p className="font-mono text-3xl tracking-tight text-foreground tabular-nums">
              {Math.round(clamped * 100)}
              <span className="text-base text-muted-foreground">%</span>
            </p>
            <p className="mt-1 font-mono text-[0.6rem] tracking-[0.22em] text-muted-foreground uppercase">
              {detail}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
