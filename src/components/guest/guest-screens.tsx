"use client";

import { Suspense } from "react";
import { useGuest } from "@/components/guest/guest-provider";
import { useGuestApiMemo } from "@/components/guest/guest-screens-hooks";
import { guestStudyStats, toEntityRecords } from "@/lib/guest/store";
import { WorkspaceScreen } from "@/components/workspace/workspace-screen";
import { DetailScreen } from "@/components/workspace/detail-screen";
import { GraphScreen } from "@/components/graph/graph-screen";
import { ProfileScreen } from "@/components/profile/profile-screen";

function GuestSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="glass h-28 w-full animate-pulse rounded-3xl" />
      <div className="glass h-64 w-full animate-pulse rounded-3xl" />
    </div>
  );
}

export function GuestWorkspace() {
  const { ready, state } = useGuest();
  const guest = useGuestApiMemo();
  if (!ready) return <GuestSkeleton label="Loading your guest workspace" />;
  return (
    <WorkspaceScreen
      guest={guest}
      guestMode
      email="Guest · this browser only"
      workspaceName={state.profile.workspaceName || null}
      entities={toEntityRecords(state)}
      loadError={null}
    />
  );
}

export function GuestDetail({ id }: { id: string }) {
  const { ready, state } = useGuest();
  const guest = useGuestApiMemo();
  if (!ready) return <GuestSkeleton label="Loading entry" />;
  const entity = state.entities.find((e) => e.id === id);
  if (!entity) {
    return (
      <div className="glass glass-edge-line flex flex-col gap-3 rounded-3xl p-6">
        <h1 className="text-xl font-medium tracking-tight">
          That guest entry is not in this browser.
        </h1>
        <p className="text-sm text-muted-foreground">
          Guest data lives in this browser only. Open the guest workspace to see
          what is saved here.
        </p>
      </div>
    );
  }
  const all = toEntityRecords(state);
  const record = all.find((e) => e.id === id);
  if (!record) return <GuestSkeleton label="Loading entry" />;
  const attachmentContextText = (() => {
    const raw = (record.content as Record<string, unknown>)?.attachments;
    if (!Array.isArray(raw)) return "";
    return raw
      .map((item) => {
        const row = item as {
          name?: string;
          extractedText?: string;
          summary?: string;
        };
        const t = (row.extractedText ?? "").trim();
        return t
          ? `[${row.name ?? "file"}]\n${t}`
          : row.summary
            ? `[${row.name ?? "file"}] ${row.summary}`
            : "";
      })
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 24000);
  })();
  return (
    <DetailScreen
      guest={guest}
      guestStage2={entity.stage2}
      entity={record}
      all={all}
      attachmentContextText={attachmentContextText}
    />
  );
}

export function GuestGraph() {
  const { ready, state } = useGuest();
  if (!ready) return <GuestSkeleton label="Loading graph" />;
  return <GraphScreen entities={toEntityRecords(state)} guestMode />;
}

export function GuestProfile() {
  const { ready, state } = useGuest();
  const guest = useGuestApiMemo();
  if (!ready) return <GuestSkeleton label="Loading profile" />;
  return (
    <ProfileScreen
      guest={guest}
      guestMode
      email="Guest · this browser only"
      displayName={state.profile.displayName || null}
      workspaceName={state.profile.workspaceName || null}
      aiConsent={state.profile.aiConsentForPersonal}
      stats={guestStudyStats(state)}
    />
  );
}

export function GuestBoundary({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<GuestSkeleton label="Loading" />}>{children}</Suspense>
  );
}
