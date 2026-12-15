"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useGuest } from "@/components/guest/guest-provider";
import { useGuestApiMemo } from "@/components/guest/guest-screens-hooks";
import {
  guestStudyStats,
  saveCanvasPositions,
  toEntityRecords,
  type GuestState,
} from "@/lib/guest/store";
import { WorkspaceScreen } from "@/components/workspace/workspace-screen";
import { DetailScreen } from "@/components/workspace/detail-screen";
import { CanvasScreen } from "@/components/canvas/canvas-screen";
import { ProfileScreen } from "@/components/profile/profile-screen";

/*
 * The practice board (about 900 lines) only belongs to the canvas
 * screen. Loading it apart keeps its code out of the first paint of
 * every other page, which all share this module; the canvas shows
 * the same quiet skeleton while the board chunk arrives.
 */
const PlaygroundPanels = dynamic(
  () =>
    import("@/components/playground/playground-screen").then((m) => ({
      default: m.PlaygroundPanels,
    })),
  {
    loading: () => <GuestSkeleton label="Loading practice board" />,
  },
);

function GuestSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="glass h-28 w-full animate-pulse rounded-3xl" />
      <div className="glass h-64 w-full animate-pulse rounded-3xl" />
    </div>
  );
}

function guestProfileExtras(state: GuestState) {
  const day = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
  const activity = [...state.entities]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4)
    .map((e) => ({
      label: e.title,
      when: day.format(new Date(e.createdAt)),
    }));
  // Level and streak are computed from real sessions, never invented:
  // 1 level per 5 sessions, streak = consecutive recent study days.
  const days = new Set(state.sessions.map((s) => s.createdAt.slice(0, 10)));
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  // Allow "today not yet studied" — start counting from yesterday then.
  if (!days.has(cursor.toISOString().slice(0, 10)))
    cursor.setDate(cursor.getDate() - 1);
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    level: Math.floor(state.sessions.length / 5) + 1,
    streakDays: streak,
    activity,
  };
}

export function GuestWorkspace() {
  const { ready, state } = useGuest();
  const guest = useGuestApiMemo();
  if (!ready) return <GuestSkeleton label="Loading your guest workspace" />;
  return (
    <WorkspaceScreen
      guest={guest}
      guestMode
      demo={state.demo === true}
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

export function GuestCanvas() {
  const { apply, ready, state } = useGuest();
  if (!ready) return <GuestSkeleton label="Loading playground" />;
  const origins = new Map(
    state.entities.map((e) => [e.id, e.origin ?? ("manual" as string)]),
  );
  return (
    <CanvasScreen
      entities={toEntityRecords(state)}
      guestMode
      origins={origins}
      savedPositions={state.canvasPositions ?? {}}
      onPositionsChange={(positions) =>
        apply((s) => saveCanvasPositions(s, positions))
      }
    >
      <PlaygroundPanels />
    </CanvasScreen>
  );
}

export function GuestProfile({
  modelOptions = [],
}: {
  modelOptions?: { key: string; label: string }[];
} = {}) {
  const { ready, state } = useGuest();
  const guest = useGuestApiMemo();
  if (!ready) return <GuestSkeleton label="Loading profile" />;
  const extras = guestProfileExtras(state);
  return (
    <ProfileScreen
      guest={guest}
      guestMode
      demo={state.demo === true}
      subtitle={state.profile.subtitle || null}
      level={state.sessions.length > 0 ? extras.level : null}
      streakDays={extras.streakDays}
      activity={extras.activity}
      email="Guest · this browser only"
      displayName={state.profile.displayName || null}
      workspaceName={state.profile.workspaceName || null}
      aiConsent={state.profile.aiConsentForPersonal}
      stats={guestStudyStats(state)}
      modelOptions={modelOptions}
    />
  );
}

export function GuestBoundary({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<GuestSkeleton label="Loading" />}>{children}</Suspense>
  );
}
