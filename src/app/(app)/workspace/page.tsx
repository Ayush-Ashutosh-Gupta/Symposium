import { Suspense } from "react";
import type { Metadata } from "next";
import { GuestWorkspace } from "@/components/guest/guest-screens";
import { WorkspaceScreen } from "@/components/workspace/workspace-screen";
import { getSessionUser } from "@/lib/auth/session";
import { getWorkspace, listEntities } from "@/lib/entities/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Workspace",
  description: "Your personal knowledge workspace.",
};

export default function WorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <WorkspaceData />
    </Suspense>
  );
}

async function WorkspaceData() {
  // No database configured, or signed out: the full guest workspace runs in
  // this browser instead of a dead end (ADR 0007).
  if (!isSupabaseConfigured()) return <GuestWorkspace />;

  const user = await getSessionUser();
  if (!user) return <GuestWorkspace />;

  const [workspace, entities] = await Promise.all([
    getWorkspace(user.id),
    listEntities(user.id),
  ]);

  const loadError = !workspace.ok
    ? workspace.message
    : !entities.ok
      ? entities.message
      : null;

  return (
    <WorkspaceScreen
      email={user.email}
      workspaceName={workspace.ok ? (workspace.data?.name ?? null) : null}
      entities={entities.ok ? entities.data : []}
      loadError={loadError}
    />
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your workspace</span>
      <div className="glass h-28 w-full animate-pulse rounded-3xl" />
      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="glass h-80 animate-pulse rounded-3xl" />
        <div className="flex flex-col gap-5">
          <div className="glass h-64 animate-pulse rounded-3xl" />
          <div className="glass h-40 animate-pulse rounded-3xl" />
        </div>
      </div>
    </div>
  );
}
