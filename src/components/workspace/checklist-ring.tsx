type Props = {
  done: number;
  total: number;
  size?: number;
};

/**
 * Checklist completion ring. Static SVG: the accent arc is drawn at its
 * final size (stroke-dashoffset), so there is no per-frame animation to
 * cost frames on a weak phone. The global reduced-motion rule also
 * flattens the CSS transition.
 */
export function ChecklistRing({ done, total, size = 44 }: Props) {
  const pct = total > 0 ? done / total : 0;
  const r = 15.5;
  const c = 2 * Math.PI * r;
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        total > 0
          ? `Checklist ${Math.round(pct * 100)} percent done, ${done} of ${total}`
          : "Checklist empty"
      }
    >
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="var(--accent-signal-track)"
          strokeWidth="3"
        />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="var(--accent-signal)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform="rotate(-90 18 18)"
          style={{ transition: "stroke-dashoffset 600ms ease-out" }}
        />
      </svg>
      <span className="absolute font-mono text-[0.55rem] tracking-wide text-[var(--accent-signal)]">
        {total > 0 ? `${Math.round(pct * 100)}%` : "—"}
      </span>
    </span>
  );
}
