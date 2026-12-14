"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Network } from "lucide-react";
import type { EntityRecord } from "@/lib/entities/queries";
import { buildGraph } from "@/lib/entities/domain";
import { entityTypeMeta } from "@/lib/entities/format";
import { cn } from "@/lib/utils";

type Props = { entities: EntityRecord[]; guestMode?: boolean };

export function GraphScreen({ entities, guestMode }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(
    entities[0]?.id ?? null,
  );
  const [selectedEdge, setSelectedEdge] = useState<number | null>(null);
  const graph = useMemo(
    () =>
      buildGraph(
        entities.map((e) => ({
          id: e.id,
          entityType: e.entityType,
          title: e.title,
          content: e.content,
        })),
      ),
    [entities],
  );

  // Selection derived state, computed once per selection (not per render).
  const selectedEdges = useMemo(() => {
    const sel = graph.nodes.find((n) => n.id === selectedId) ?? null;
    if (!sel) return [];
    return graph.edges.filter(
      (e) => e.sourceId === sel.id || e.targetId === sel.id,
    );
  }, [graph, selectedId]);

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const count = graph.nodes.length;
    const center = { x: 400, y: 260 };
    graph.nodes.forEach((node, i) => {
      if (count <= 1) {
        map.set(node.id, center);
        return;
      }
      const angle = (i / count) * Math.PI * 2;
      const radius = count <= 2 ? 150 : 190;
      map.set(node.id, {
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius * 0.72,
      });
    });
    return map;
  }, [graph.nodes]);

  const selected = graph.nodes.find((n) => n.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <section className="glass glass-edge-line flex flex-col gap-2 rounded-3xl p-5 sm:p-6">
        <span className="inline-flex items-center gap-2 font-mono text-[0.55rem] tracking-[0.28em] text-muted-foreground uppercase">
          <Network className="size-3.5" /> Knowledge graph · M06
        </span>
        <h1 className="text-2xl font-medium tracking-tight">
          How your ideas connect
        </h1>
        {guestMode ? (
          <p className="w-fit rounded-full border border-white/10 bg-white/4 px-2.5 py-1 font-mono text-[0.55rem] tracking-[0.16em] text-muted-foreground uppercase">
            Guest graph · this browser only
          </p>
        ) : null}
        <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
          Built only from links and Connection members you saved. Nothing is
          guessed.
          {graph.edges.length === 0 && entities.length > 0
            ? " No links yet — open an entry and link it."
            : null}
        </p>
      </section>

      {entities.length === 0 ? (
        <section className="glass flex flex-col items-center gap-3 rounded-3xl px-5 py-12 text-center">
          <p className="text-sm text-foreground/85">Your graph is empty.</p>
          <p className="max-w-xs text-xs text-muted-foreground">
            {guestMode
              ? "Still in guest mode. Capture and link two entries and you will see lines here."
              : "Create entries in the workspace, then link them. They will appear here."}
          </p>
          <Link
            href="/workspace"
            className="glass-raised inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none sm:min-h-0"
          >
            {guestMode ? "Go to guest workspace" : "Open workspace"}{" "}
            <ArrowUpRight className="size-3.5" />
          </Link>
          {guestMode ? (
            <Link
              href="/playground"
              className="glass-quiet inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:outline-none sm:min-h-0"
            >
              Try the playground first
            </Link>
          ) : null}
        </section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
          <section
            className="glass glass-edge-line min-w-0 rounded-3xl p-4 sm:p-5"
            aria-label="Graph canvas"
          >
            <svg
              viewBox="0 0 800 520"
              className="w-full"
              role="img"
              aria-label={`Graph with ${graph.nodes.length} entries and ${graph.edges.length} links`}
            >
              {graph.edges.map((edge, i) => {
                const a = positions.get(edge.sourceId);
                const b = positions.get(edge.targetId);
                if (!a || !b) return null;
                const active =
                  selectedId === edge.sourceId || selectedId === edge.targetId;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const label = edge.shared.trim();
                const lineAccent =
                  selectedEdge === i || (active && selectedEdge === null);
                return (
                  <g key={i}>
                    {/* Soft accent wash under the active edge */}
                    {lineAccent ? (
                      <line
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke="var(--accent-signal)"
                        strokeOpacity={0.14}
                        strokeWidth={10}
                        strokeLinecap="round"
                        className="pointer-events-none"
                      />
                    ) : null}
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={
                        lineAccent
                          ? "var(--accent-signal)"
                          : "oklch(1 0 0 / 22%)"
                      }
                      strokeWidth={lineAccent ? 2.2 : 1.2}
                      strokeDasharray={
                        edge.kind === "member" ? "5 5" : undefined
                      }
                      className="transition-all duration-500"
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="transparent"
                      strokeWidth={16}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={
                        label
                          ? `Link: ${label}`
                          : "Link with no saved reason. Open an entry to fix it."
                      }
                      onClick={() => setSelectedEdge(i)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedEdge(i);
                        }
                      }}
                    />
                    {label && (active || selectedEdge === i) ? (
                      <text
                        x={mx}
                        y={my - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fill="oklch(1 0 0 / 90%)"
                        className="pointer-events-none"
                      >
                        {label.length > 44 ? `${label.slice(0, 44)}…` : label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              {graph.nodes.map((node) => {
                const p = positions.get(node.id) ?? { x: 400, y: 260 };
                const active = node.id === selectedId;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${p.x},${p.y})`}
                    className="cursor-pointer outline-none"
                    role="button"
                    tabIndex={0}
                    aria-label={`${node.title} (${entityTypeMeta[node.type].label})`}
                    aria-pressed={active}
                    onClick={() => setSelectedId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(node.id);
                      }
                    }}
                  >
                    <circle
                      r={active ? 20 : 15}
                      fill={
                        active
                          ? "var(--accent-signal-soft)"
                          : "oklch(1 0 0 / 10%)"
                      }
                      stroke={
                        active ? "var(--accent-signal)" : "oklch(1 0 0 / 35%)"
                      }
                      strokeWidth={active ? 1.8 : 1.2}
                      onClick={() => setSelectedId(node.id)}
                      className="transition-all duration-300"
                    />
                    <circle
                      r={4.5}
                      fill={
                        active ? "var(--accent-signal)" : "oklch(1 0 0 / 90%)"
                      }
                    />
                    <text
                      y={32}
                      textAnchor="middle"
                      fill={
                        active ? "oklch(1 0 0 / 95%)" : "oklch(1 0 0 / 60%)"
                      }
                      fontSize="11"
                      className="pointer-events-none"
                    >
                      {node.title.length > 22
                        ? `${node.title.slice(0, 22)}…`
                        : node.title}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="mt-2 text-[0.65rem] text-muted-foreground">
              Solid line = link. Dashed line = Connection member. Select a node
              to inspect it.
              {graph.edges.length === 0
                ? " No lines yet. Open an entry, link it, and a line appears here."
                : null}
            </p>
          </section>

          <aside className="flex min-w-0 flex-col gap-5">
            <section className="glass glass-edge-line flex flex-col gap-3 rounded-3xl p-5">
              <h2 className="text-sm font-medium tracking-tight">
                {selected ? selected.title : "Select a node"}
              </h2>
              {selected ? (
                <>
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/4 px-2.5 py-1 text-[0.65rem] text-muted-foreground">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        entityTypeMeta[selected.type].dotClassName,
                      )}
                    />
                    {entityTypeMeta[selected.type].label}
                  </span>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {selectedEdges.length}{" "}
                    {selectedEdges.length === 1 ? "connection" : "connections"}
                  </p>
                  {selectedEdges.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {selectedEdges.map((edge, i) => {
                        const otherId =
                          edge.sourceId === selected.id
                            ? edge.targetId
                            : edge.sourceId;
                        const other = graph.nodes.find((n) => n.id === otherId);
                        return (
                          <li
                            key={i}
                            className="glass-quiet rounded-xl px-3 py-2 text-xs leading-relaxed"
                          >
                            <span className="text-foreground/85">
                              {other ? other.title : "Entry"}
                            </span>
                            <span className="block text-muted-foreground">
                              {edge.shared.trim()
                                ? edge.shared
                                : "No reason saved yet. Open the entry and link it again by hand."}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  {selectedEdge !== null &&
                  graph.edges[selectedEdge]?.shared ? (
                    <p className="glass-quiet rounded-xl px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      {graph.edges[selectedEdge].shared}
                    </p>
                  ) : null}
                  <Link
                    href={`/workspace/${selected.id}`}
                    className="glass-raised inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none sm:min-h-0"
                  >
                    Open entry <ArrowUpRight className="size-3.5" />
                  </Link>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Select a node in the graph or the list below.
                </p>
              )}
            </section>

            <section className="glass-quiet flex flex-col gap-2 rounded-2xl p-4">
              <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                Orphans — not linked
              </h3>
              {graph.orphans.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Every entry is linked.
                </p>
              ) : (
                graph.orphans.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedId(n.id)}
                    className="flex items-center gap-2 rounded-full px-2 py-1 text-left text-xs text-muted-foreground transition-all duration-300 hover:bg-white/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:outline-none"
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        entityTypeMeta[n.type].dotClassName,
                      )}
                    />{" "}
                    {n.title}
                  </button>
                ))
              )}
              <h3 className="mt-2 font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                Most connected
              </h3>
              {graph.hubs.every((h) => h.degree === 0) ? (
                <p className="text-xs text-muted-foreground">No hubs yet.</p>
              ) : (
                graph.hubs
                  .filter((h) => h.degree > 0)
                  .map((h) => (
                    <p key={h.id} className="text-xs text-muted-foreground">
                      {h.title} — {h.degree} {h.degree === 1 ? "link" : "links"}
                    </p>
                  ))
              )}
            </section>

            <section
              className="glass-quiet flex flex-col gap-1.5 rounded-2xl p-4"
              aria-label="Text list of all entries"
            >
              <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                All entries
              </h3>
              {graph.nodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  aria-pressed={n.id === selectedId}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-all duration-300 focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:outline-none sm:min-h-0",
                    n.id === selectedId
                      ? "bg-white/10 text-foreground"
                      : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      entityTypeMeta[n.type].dotClassName,
                    )}
                  />
                  <span className="flex-1 truncate">{n.title}</span>
                  <span className="font-mono text-[0.6rem]">
                    {entityTypeMeta[n.type].label}
                  </span>
                </button>
              ))}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
