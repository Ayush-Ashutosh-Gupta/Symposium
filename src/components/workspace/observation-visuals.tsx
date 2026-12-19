import type { ObservationVisual } from "@/lib/entities/visuals";

/**
 * Monochrome renderer for the tables, graphs and diagrams that come with a
 * generated Observation. Every piece works on a narrow phone and on a wide
 * desktop: tables scroll sideways, bar charts stack, and SVG charts scale.
 */

const SERIES_COLOURS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
];

const KIND_LABEL: Record<
  "table" | "graph" | "diagram",
  { tag: string; label: string }
> = {
  table: { tag: "Table", label: "Table" },
  graph: { tag: "Graph", label: "Graph" },
  diagram: { tag: "Diagram", label: "Diagram" },
};

function formatValue(value: number, unit?: string): string {
  if (!Number.isFinite(value)) return "0";
  const rounded =
    Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 100) / 100;
  return `${rounded}${unit ?? ""}`;
}

export function ObservationVisuals({
  visuals,
}: {
  visuals: ObservationVisual[];
}) {
  if (!visuals || visuals.length === 0) return null;
  return (
    <section
      aria-label="Tables, graphs and diagrams"
      className="flex flex-col gap-4"
    >
      <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
        Tables, graphs and diagrams
      </span>
      {visuals.map((visual, index) => (
        <figure
          key={`${visual.kind}-${index}-${visual.title}`}
          className="glass-quiet flex min-w-0 flex-col gap-3 rounded-2xl p-4"
        >
          <figcaption className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-2">
              <span className="rounded-full border border-border/15 bg-foreground/5 px-2 py-0.5 font-mono text-[0.5rem] tracking-[0.16em] text-muted-foreground uppercase">
                {KIND_LABEL[visual.kind].tag}
              </span>
              <span className="text-sm leading-snug font-medium break-words">
                {visual.title}
              </span>
            </span>
            {visual.caption ? (
              <span className="text-xs leading-relaxed text-muted-foreground">
                {visual.caption}
              </span>
            ) : null}
          </figcaption>
          {visual.kind === "table" ? <TableView visual={visual} /> : null}
          {visual.kind === "graph" ? <GraphView visual={visual} /> : null}
          {visual.kind === "diagram" ? <DiagramView visual={visual} /> : null}
        </figure>
      ))}
    </section>
  );
}

function TableView({
  visual,
}: {
  visual: Extract<ObservationVisual, { kind: "table" }>;
}) {
  return (
    <div className="min-w-0 overflow-x-auto rounded-xl border border-border/10">
      <table className="w-full min-w-[22rem] border-collapse text-left text-xs">
        <thead>
          <tr className="bg-foreground/6">
            {visual.columns.map((column, index) => (
              <th
                key={`${column}-${index}`}
                scope="col"
                className="border-b border-border/12 px-3 py-2 align-top font-mono text-[0.6rem] tracking-[0.1em] text-muted-foreground uppercase"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visual.rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="border-b border-border/8 last:border-b-0"
            >
              {visual.columns.map((column, cellIndex) => (
                <td
                  key={`${column}-${cellIndex}`}
                  className="max-w-[16rem] px-3 py-2 align-top leading-relaxed break-words text-foreground/85"
                >
                  {row[cellIndex] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SeriesLegend({
  series,
}: {
  series: { name: string; values: number[] }[];
}) {
  if (series.length <= 1) return null;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.68rem] text-muted-foreground">
      {series.map((row, index) => (
        <span
          key={`${row.name}-${index}`}
          className="inline-flex items-center gap-1.5"
        >
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{
              background: SERIES_COLOURS[index % SERIES_COLOURS.length],
            }}
          />
          {row.name || `Series ${index + 1}`}
        </span>
      ))}
    </div>
  );
}

function GraphView({
  visual,
}: {
  visual: Extract<ObservationVisual, { kind: "graph" }>;
}) {
  if (visual.series.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">No graph values to show.</p>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SeriesLegend series={visual.series} />
      {visual.chart === "bar" ? <BarGraph visual={visual} /> : null}
      {visual.chart === "line" ? <LineGraph visual={visual} /> : null}
      {visual.chart === "pie" ? <PieGraph visual={visual} /> : null}
    </div>
  );
}

function BarGraph({
  visual,
}: {
  visual: Extract<ObservationVisual, { kind: "graph" }>;
}) {
  const all = visual.series.flatMap((row) =>
    row.values.map((v) => Math.abs(v)),
  );
  const max = Math.max(...all, 0) || 1;
  const series = visual.series.slice(0, 3);
  return (
    <div
      className="flex min-w-0 flex-col gap-3"
      role="img"
      aria-label={`Bar graph: ${visual.title}. ${visual.labels
        .map((label, index) => {
          const values = visual.series
            .map(
              (row) =>
                `${row.name || "value"} ${formatValue(row.values[index], visual.unit)}`,
            )
            .join(", ");
          return `${label}: ${values}`;
        })
        .join("; ")}`}
    >
      {visual.xLabel || visual.yLabel ? (
        <p className="text-[0.65rem] text-muted-foreground">
          {[visual.xLabel, visual.yLabel].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      {visual.labels.map((label, index) => (
        <div
          key={`${label}-${index}`}
          className="grid grid-cols-[minmax(4.5rem,9rem)_minmax(0,1fr)] items-start gap-2"
        >
          <span className="text-right text-[0.7rem] leading-snug break-words text-muted-foreground">
            {label}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            {series.map((row, seriesIndex) => {
              const value = row.values[index] ?? 0;
              const width = Math.max(1.5, (Math.abs(value) / max) * 100);
              return (
                <div
                  key={`${row.name}-${seriesIndex}`}
                  className="flex min-w-0 items-center gap-2"
                >
                  <div className="h-3.5 min-w-0 flex-1 overflow-hidden rounded-md bg-foreground/6">
                    <div
                      className="h-full rounded-md"
                      style={{
                        width: `${width}%`,
                        background:
                          SERIES_COLOURS[seriesIndex % SERIES_COLOURS.length],
                      }}
                    />
                  </div>
                  <span className="w-16 shrink-0 font-mono text-[0.65rem] text-foreground/85 tabular-nums">
                    {formatValue(value, visual.unit)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function LineGraph({
  visual,
}: {
  visual: Extract<ObservationVisual, { kind: "graph" }>;
}) {
  const width = 360;
  const height = 220;
  const padL = 42;
  const padR = 14;
  const padT = 14;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const values = visual.series.flatMap((row) => row.values);
  const rawMin = Math.min(...values, 0);
  const rawMax = Math.max(...values, 0);
  const min = rawMin === rawMax ? rawMin - 1 : rawMin;
  const max = rawMin === rawMax ? rawMax + 1 : rawMax;
  const yOf = (value: number) =>
    padT + ((max - value) / (max - min || 1)) * plotH;
  const xOf = (index: number) =>
    visual.labels.length <= 1
      ? padL + plotW / 2
      : padL + (index / (visual.labels.length - 1)) * plotW;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => min + (max - min) * t);
  const labelStep = Math.max(1, Math.ceil(visual.labels.length / 6));
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full max-w-xl text-muted-foreground"
      role="img"
      aria-label={`Line graph: ${visual.title}. ${visual.series
        .map(
          (row) =>
            `${row.name || "value"}: ${visual.labels
              .map(
                (label, index) =>
                  `${label} ${formatValue(row.values[index], visual.unit)}`,
              )
              .join(", ")}`,
        )
        .join("; ")}`}
    >
      {ticks.map((tick, index) => (
        <g key={index}>
          <line
            x1={padL}
            x2={width - padR}
            y1={yOf(tick)}
            y2={yOf(tick)}
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <text
            x={padL - 6}
            y={yOf(tick) + 3}
            textAnchor="end"
            fontSize="9"
            fill="currentColor"
            opacity="0.8"
          >
            {formatValue(tick, visual.unit)}
          </text>
        </g>
      ))}
      <line
        x1={padL}
        y1={padT}
        x2={padL}
        y2={height - padB}
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1"
      />
      <line
        x1={padL}
        y1={height - padB}
        x2={width - padR}
        y2={height - padB}
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1"
      />
      {visual.labels.map((label, index) =>
        index % labelStep === 0 ? (
          <text
            key={`${label}-${index}`}
            x={xOf(index)}
            y={height - padB + 14}
            textAnchor="middle"
            fontSize="9"
            fill="currentColor"
            opacity="0.85"
          >
            {label.length > 9 ? `${label.slice(0, 8)}…` : label}
          </text>
        ) : null,
      )}
      {visual.series.slice(0, 3).map((row, seriesIndex) => {
        const colour = SERIES_COLOURS[seriesIndex % SERIES_COLOURS.length];
        const points = row.values
          .map((value, index) => `${xOf(index)},${yOf(value)}`)
          .join(" ");
        return (
          <g key={`${row.name}-${seriesIndex}`}>
            <polyline
              points={points}
              fill="none"
              stroke={colour}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {row.values.map((value, index) => (
              <circle
                key={index}
                cx={xOf(index)}
                cy={yOf(value)}
                r="2.8"
                fill={colour}
                stroke="var(--card)"
                strokeWidth="1"
              >
                <title>{`${visual.labels[index]}: ${formatValue(value, visual.unit)}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
      {visual.xLabel ? (
        <text
          x={padL + plotW / 2}
          y={height - 6}
          textAnchor="middle"
          fontSize="9"
          fill="currentColor"
          opacity="0.8"
        >
          {visual.xLabel}
        </text>
      ) : null}
      {visual.yLabel ? (
        <text
          x={10}
          y={padT + plotH / 2}
          textAnchor="middle"
          fontSize="9"
          fill="currentColor"
          opacity="0.8"
          transform={`rotate(-90 10 ${padT + plotH / 2})`}
        >
          {visual.yLabel}
        </text>
      ) : null}
    </svg>
  );
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function PieGraph({
  visual,
}: {
  visual: Extract<ObservationVisual, { kind: "graph" }>;
}) {
  const row = visual.series[0];
  const values = row.values.map((v) => Math.max(0, v));
  const total = values.reduce((sum, v) => sum + v, 0);
  if (total <= 0) {
    return (
      <p className="text-xs text-muted-foreground">No pie values to show.</p>
    );
  }
  const cx = 110;
  const cy = 110;
  const r = 86;
  const sweeps = values.map((value) => (value / total) * 360);
  const starts = sweeps.map((_, index) =>
    sweeps.slice(0, index).reduce((sum, sweep) => sum + sweep, 0),
  );
  const slices = values.map((value, index) => {
    const start = starts[index];
    const sweep = sweeps[index];
    const startPoint = polar(cx, cy, r, start);
    const endPoint = polar(cx, cy, r, start + sweep);
    const large = sweep > 180 ? 1 : 0;
    const path =
      values.length === 1 || sweep >= 359.999
        ? `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} Z`
        : `M ${cx} ${cy} L ${startPoint.x} ${startPoint.y} A ${r} ${r} 0 ${large} 1 ${endPoint.x} ${endPoint.y} Z`;
    return { path, value, index };
  });
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
      <svg
        viewBox="0 0 220 220"
        className="h-auto w-full max-w-[13rem] shrink-0 text-muted-foreground"
        role="img"
        aria-label={`Pie graph: ${visual.title}. ${visual.labels
          .map(
            (label, index) =>
              `${label} ${formatValue(values[index], visual.unit)}`,
          )
          .join(", ")}`}
      >
        {slices.map((slice) => (
          <path
            key={slice.index}
            d={slice.path}
            fill={SERIES_COLOURS[slice.index % SERIES_COLOURS.length]}
            stroke="var(--card)"
            strokeWidth="1.5"
            opacity="0.88"
          >
            <title>{`${visual.labels[slice.index]}: ${formatValue(slice.value, visual.unit)}`}</title>
          </path>
        ))}
      </svg>
      <ul className="flex w-full min-w-0 flex-col gap-1.5 text-xs">
        {visual.labels.map((label, index) => {
          const value = values[index] ?? 0;
          const share = total > 0 ? Math.round((value / total) * 100) : 0;
          return (
            <li
              key={`${label}-${index}`}
              className="flex items-start justify-between gap-3"
            >
              <span className="inline-flex min-w-0 items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1 size-2 shrink-0 rounded-full"
                  style={{
                    background: SERIES_COLOURS[index % SERIES_COLOURS.length],
                  }}
                />
                <span className="min-w-0 break-words text-muted-foreground">
                  {label}
                </span>
              </span>
              <span className="shrink-0 font-mono text-[0.68rem] text-foreground/85 tabular-nums">
                {formatValue(value, visual.unit)} · {share}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DiagramView({
  visual,
}: {
  visual: Extract<ObservationVisual, { kind: "diagram" }>;
}) {
  const nodes = visual.nodes;
  const edgeLabel = (from: string, to: string) =>
    visual.edges.find((edge) => edge.from === from && edge.to === to)?.label ??
    "";
  const connectedFrom = (id: string) =>
    visual.edges
      .filter((edge) => edge.from === id)
      .map((edge) => {
        const target = nodes.find((node) => node.id === edge.to);
        return target
          ? `${target.label}${edge.label ? ` (${edge.label})` : ""}`
          : "";
      })
      .filter(Boolean);

  if (visual.diagram === "flow") {
    return (
      <ol className="flex flex-col gap-2">
        {nodes.map((node, index) => {
          const previous = nodes[index - 1];
          const arrowLabel = previous ? edgeLabel(previous.id, node.id) : "";
          return (
            <li key={node.id} className="flex flex-col gap-2">
              {index > 0 ? (
                <span className="inline-flex items-center gap-2 pl-4 text-[0.65rem] text-muted-foreground">
                  <span aria-hidden="true">↓</span>
                  {arrowLabel || null}
                </span>
              ) : null}
              <div className="rounded-xl border border-border/10 bg-foreground/4 px-3.5 py-2.5">
                <p className="text-xs leading-snug font-medium">
                  <span className="mr-2 font-mono text-[0.6rem] text-muted-foreground">
                    {index + 1}.
                  </span>
                  {node.label}
                </p>
                {node.detail ? (
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {node.detail}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  if (visual.diagram === "layers") {
    return (
      <div className="flex flex-col gap-1.5">
        {nodes.map((node, index) => (
          <div
            key={node.id}
            className="rounded-xl border border-border/12 bg-foreground/4 px-3.5 py-2.5"
            style={{ marginLeft: `${Math.min(index, 4) * 6}px` }}
          >
            <p className="font-mono text-[0.5rem] tracking-[0.16em] text-muted-foreground uppercase">
              Layer {index + 1}
            </p>
            <p className="text-xs leading-snug font-medium">{node.label}</p>
            {node.detail ? (
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {node.detail}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    );
  }

  if (visual.diagram === "cycle") {
    const total = Math.max(1, nodes.length);
    const cx = 140;
    const cy = 140;
    const radius = 92;
    const positions = nodes.map((node, index) =>
      polar(cx, cy, radius, (360 / total) * index),
    );
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <svg
          viewBox="0 0 280 280"
          className="h-auto w-full max-w-[16rem] shrink-0 text-muted-foreground"
          role="img"
          aria-label={`Cycle diagram: ${visual.title}. ${nodes
            .map((node, index) => `${index + 1}. ${node.label}`)
            .join(", ")}`}
        >
          {positions.map((from, index) => {
            const to = positions[(index + 1) % positions.length];
            return (
              <line
                key={`edge-${index}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="currentColor"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
            );
          })}
          {nodes.map((node, index) => (
            <g key={node.id}>
              <circle
                cx={positions[index].x}
                cy={positions[index].y}
                r="18"
                fill="var(--card)"
                stroke="var(--accent-signal)"
                strokeWidth="1.5"
              >
                <title>{`${node.label}${node.detail ? `: ${node.detail}` : ""}`}</title>
              </circle>
              <text
                x={positions[index].x}
                y={positions[index].y + 4}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
              >
                {index + 1}
              </text>
            </g>
          ))}
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fontSize="10"
            fill="currentColor"
            opacity="0.75"
          >
            Cycle
          </text>
        </svg>
        <ol className="flex min-w-0 flex-col gap-2 text-xs">
          {nodes.map((node, index) => (
            <li key={node.id} className="flex gap-2">
              <span className="font-mono text-[0.65rem] text-muted-foreground">
                {index + 1}.
              </span>
              <span className="min-w-0">
                <span className="font-medium break-words">{node.label}</span>
                {node.detail ? (
                  <span className="block leading-relaxed break-words text-muted-foreground">
                    {node.detail}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  // Concept map: a central idea with labelled parts.
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-[var(--accent-signal)]/35 bg-[var(--accent-signal-soft)] px-3.5 py-2.5">
        <p className="font-mono text-[0.5rem] tracking-[0.16em] text-muted-foreground uppercase">
          Central idea
        </p>
        <p className="text-xs leading-snug font-medium">{nodes[0].label}</p>
        {nodes[0].detail ? (
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {nodes[0].detail}
          </p>
        ) : null}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {nodes.slice(1).map((node) => (
          <div
            key={node.id}
            className="rounded-xl border border-border/10 bg-foreground/4 px-3.5 py-2.5"
          >
            <p className="text-xs leading-snug font-medium break-words">
              {node.label}
            </p>
            {node.detail ? (
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {node.detail}
              </p>
            ) : null}
            {connectedFrom(node.id).length ? (
              <p className="mt-1 text-[0.65rem] leading-relaxed text-muted-foreground">
                Leads to: {connectedFrom(node.id).join(", ")}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
