import Link from "next/link";
import { ArrowUpRight, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { entities, siteConfig } from "@/config/site";

const stats = [
  { label: "Core entities", value: "04" },
  { label: "Modes", value: "Account + guest" },
  { label: "Milestone", value: "M10" },
];

export default function HomePage() {
  return (
    <div className="flex flex-col gap-16 sm:gap-20">
      {/* Hero */}
      <section className="relative flex flex-col items-center gap-6 pt-4 text-center sm:pt-10">
        <span className="glass animate-rise inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[0.62rem] tracking-[0.26em] text-muted-foreground uppercase">
          <span className="relative flex size-1.5">
            <span className="animate-soft-pulse absolute inset-0 rounded-full bg-foreground" />
            <span className="relative size-1.5 rounded-full bg-foreground" />
          </span>
          M00–M10 · All workspaces built
        </span>

        <h1 className="animate-rise max-w-3xl text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance delay-1 sm:text-6xl">
          Learning across{" "}
          <span className="bg-gradient-to-b from-foreground via-foreground/80 to-foreground/25 bg-clip-text text-transparent">
            dimensions
          </span>
        </h1>

        <p className="animate-rise max-w-xl text-sm leading-relaxed text-muted-foreground delay-2 sm:text-base">
          {siteConfig.description}
        </p>

        <div className="animate-rise flex flex-wrap items-center justify-center gap-3 delay-3">
          <Link
            href="/workspace"
            className="glass-raised sheen group inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-foreground transition-all duration-400 hover:-translate-y-0.5 hover:border-border-strong/25"
          >
            <Sparkles className="size-4" />
            Open the workspace
            <ArrowUpRight className="size-4 transition-transform duration-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
          <Link
            href="/playground"
            className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-muted-foreground transition-all duration-400 hover:-translate-y-0.5 hover:text-foreground"
          >
            Continue as guest
          </Link>
          <Link
            href="/setup"
            className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-muted-foreground transition-all duration-400 hover:-translate-y-0.5 hover:text-foreground"
          >
            Connect Supabase
          </Link>
        </div>

        <dl className="animate-rise mt-4 grid w-full max-w-lg grid-cols-3 gap-2 delay-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="glass-quiet rounded-2xl px-3 py-3 transition-colors duration-400 hover:border-border-strong/14"
            >
              <dt className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                {stat.label}
              </dt>
              <dd className="mt-1 font-mono text-lg text-foreground tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Entities */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
              01 — Entities
            </span>
            <h2 className="text-xl font-medium tracking-tight sm:text-2xl">
              Four kinds of knowledge
            </h2>
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            Each entity keeps its own workspace, identity and reveal state.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2">
          {entities.map((entity, index) => (
            <li key={entity.key}>
              <article
                className={`glass glass-spec glass-edge-line lift group animate-rise relative flex h-full flex-col gap-4 rounded-3xl p-6 hover:border-border-strong/16 delay-${index + 1}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground">
                    {entity.index}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${entity.dotClassName} shadow-[0_0_12px_1px_var(--glass-highlight)]`}
                  />
                </div>
                <h3 className="text-base font-medium tracking-tight">
                  {entity.name}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {entity.summary}
                </p>
                <span
                  aria-hidden="true"
                  className="mt-auto inline-flex items-center gap-1 text-[0.6rem] tracking-[0.22em] text-muted-foreground/70 uppercase transition-colors duration-400 group-hover:text-foreground"
                >
                  Open in workspace
                  <ArrowUpRight className="size-3 transition-transform duration-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </article>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
            02 — How it works
          </span>
          <h2 className="text-xl font-medium tracking-tight sm:text-2xl">
            Type a topic. AI does the heavy lifting.
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            Give an Observation a title and AI fills Stage 1 and Stage 2 in one
            step, adds tags and a summary, links entries it finds related, and
            suggests a Self-String. Everything stays editable — change it, hide
            it, or delete it. Stage 2 stays hidden until you reveal it.
          </p>
        </div>
      </section>

      {/* Status */}
      <section className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-16 size-64 rounded-full bg-[radial-gradient(circle,var(--glass-highlight),transparent_65%)]"
        />
        <div className="relative flex flex-col gap-5">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-medium tracking-tight">
              Project status
            </h2>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            All milestones are in place: database and accounts, personal
            thinking, Observation and Connection workspaces, protected Stage 2,
            AI drafts, graph, notebook, profile, import and export. Guest mode
            runs the same system in this browser only — open the workspace or
            the playground to try it with no account.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.7rem] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" />
              Stage 2 stays on the server
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="size-3.5" />
              Personal thinking works without AI
            </span>
            <span className="font-mono tracking-[0.18em] uppercase">
              No mock data
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
