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

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
              No sessions logged yet.
            </p>
          )}
        </div>

        <div className="glass rounded-3xl p-5">
          <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
            Quick actions
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 text-sm text-foreground hover:text-muted-foreground"
            >
              Study companion <ArrowUpRight className="size-3.5" />
            </Link>
            <Link
              href="/graph"
              className="inline-flex items-center gap-2 text-sm text-foreground hover:text-muted-foreground"
            >
              Observations <ArrowUpRight className="size-3.5" />
            </Link>
            <Link
              href="/playground"
              className="inline-flex items-center gap-2 text-sm text-foreground hover:text-muted-foreground"
            >
              Focus timer <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <HomeStatus />
      </section>

      <section className="glass rounded-3xl p-5">
        <p className="font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase">
          Recent
        </p>
        {recent.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No observations yet. Open the workspace to start.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {recent.map((entity) => (
              <li key={entity.id} className="text-sm text-foreground">
                {entity.title}
              </li>
            ))}
          </ul>
        )}
      </section>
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
