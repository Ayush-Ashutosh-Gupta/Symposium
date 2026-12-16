import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HomeStatus } from "@/components/home/home-status";
import { getSessionUser } from "@/lib/auth/session";
import {
  getProfile,
  getWorkspace,
  listEntities,
  studyStats,
} from "@/lib/entities/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata = {
  title: "Home",
};

function formatSeconds(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

const HOW_TO_USE = [
  "Capture a topic as an Observation: title, note, optional attachments.",
  "Generate Stage 1 (hook, questions, first understanding) and Stage 2 (deep text), kept hidden until you reveal it.",
  "Reveal Stage 2 only when you are ready to compare your own answer with the record.",
  "Write your answer, then run the comparison. Every point quotes your own words.",
  "Log focus sessions on the timer; the home page shows your week.",
];

const FEATURES = [
  "Four entities: Observation, Self-Observation, Connection, Self-String.",
  "Private by default. Personal entries need your consent before any AI step.",
  "Attachments feed the AI step; research notes travel with the entry.",
  "Guest mode keeps everything in this browser. Export to JSON any time.",
  "Themes, dotted or grid background, and a focus timer with your duration.",
];

const SHORTCUTS = [
  { keys: "Tab", note: "Move between fields in the editor." },
  { keys: "Enter", note: "Add a note, equation or checklist item." },
  { keys: "Esc", note: "Close a split confirmation." },
];

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    return <SignedOutHome />;
  }
  const user = await getSessionUser();
  if (!user) {
    return <SignedOutHome />;
  }

  const [profile, workspace, stats, entities] = await Promise.all([
    getProfile(user.id, user.email),
    getWorkspace(user.id),
    studyStats(user.id),
    listEntities(user.id),
  ]);

  const name =
    profile.ok && profile.data.displayName
      ? profile.data.displayName
      : user.email.split("@")[0];
  const recent = entities.ok ? entities.data.slice(0, 5) : [];
  const study = stats.ok ? stats.data : null;
  const hasEntries = recent.length > 0;
  const counts = entities.ok
    ? entities.data.reduce(
        (acc, e) => {
          acc[e.entityType] = (acc[e.entityType] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      )
    : {};

  return (
    <div className="flex flex-col gap-6">
      <section className="glass rounded-3xl p-6 sm:p-8">
        <p className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
          Home
        </p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight sm:text-3xl">
          Hello, {name}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {workspace.ok && workspace.data
            ? workspace.data.name
            : "Your workspace"}
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass rounded-3xl p-5">
          <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
            Workspace totals
          </p>
          <div className="mt-3 flex flex-col gap-1 text-sm">
            <p className="text-foreground">
              {entities.ok ? entities.data.length : 0} entries
            </p>
            <p className="text-muted-foreground">
              {counts.observation ?? 0} observations · {counts.connection ?? 0}{" "}
              connections
            </p>
            <p className="text-muted-foreground">
              {counts.self_observation ?? 0} self-observations ·{" "}
              {counts.self_string ?? 0} self-strings
            </p>
          </div>
        </div>

        <div className="glass rounded-3xl p-5">
          <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
            Today&apos;s focus
          </p>
          {study ? (
            <div className="mt-3 flex flex-col gap-1 text-sm">
              <p className="text-foreground">
                This week: {formatSeconds(study.weekSeconds)}
              </p>
              <p className="text-muted-foreground">
                Total: {formatSeconds(study.totalSeconds)} across{" "}
                {study.sessions} {study.sessions === 1 ? "session" : "sessions"}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              No sessions logged yet. Start a 25-minute focus run.
            </p>
          )}
        </div>

        <div className="glass rounded-3xl p-5">
          <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
            Quick start
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 text-sm text-foreground hover:text-muted-foreground"
            >
              {hasEntries ? "Open workspace" : "Create your first Observation"}{" "}
              <ArrowUpRight className="size-3.5" />
            </Link>
            <Link
              href="/playground"
              className="inline-flex items-center gap-2 text-sm text-foreground hover:text-muted-foreground"
            >
              Try the playground <ArrowUpRight className="size-3.5" />
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 text-sm text-foreground hover:text-muted-foreground"
            >
              Profile and settings <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <HomeStatus />
      </section>

      <section className="glass rounded-3xl p-5">
        <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
          How to use Symposium
        </p>
        <ol className="mt-3 flex flex-col gap-2">
          {HOW_TO_USE.map((step, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 font-mono text-[0.65rem] text-muted-foreground">
                {i + 1}.
              </span>
              <span className="text-foreground">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="glass rounded-3xl p-5">
          <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
            What the app does
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {FEATURES.map((f, i) => (
              <li key={i} className="text-sm text-foreground">
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="glass rounded-3xl p-5">
          <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
            Keyboard and tips
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {SHORTCUTS.map((s, i) => (
              <li key={i} className="flex items-center gap-3 text-sm">
                <kbd className="rounded-md border border-border/20 bg-foreground/5 px-2 py-0.5 font-mono text-[0.65rem]">
                  {s.keys}
                </kbd>
                <span className="text-muted-foreground">{s.note}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Symposium-AI uses free models that may log prompts. Do not put
            private personal data in them.
          </p>
        </div>
      </section>

      {hasEntries ? (
        <section className="glass rounded-3xl p-5">
          <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
            Recent
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {recent.map((entity) => (
              <li key={entity.id} className="text-sm text-foreground">
                <Link
                  href={`/workspace/${entity.id}`}
                  className="hover:text-muted-foreground"
                >
                  {entity.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function SignedOutHome() {
  return (
    <div className="flex flex-col gap-6">
      <section className="glass rounded-3xl p-6 sm:p-8">
        <p className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
          Home
        </p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight sm:text-3xl">
          Sign in to open your home
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your workspace, observations and focus sessions live here once you
          sign in.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/sign-in"
            className="glass-raised inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-foreground"
          >
            Sign in <ArrowUpRight className="size-3.5" />
          </Link>
          <Link
            href="/setup"
            className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-muted-foreground"
          >
            Set up Supabase <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
