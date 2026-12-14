"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogOut, Trash2, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { signOutAction } from "@/app/(auth)/actions";
import { deleteEntityAction } from "@/app/(app)/workspace/actions";
import { FocusHourglass } from "@/components/liquid-glass/focus-hourglass";
import { LiquidTabs } from "@/components/liquid-glass/liquid-tabs";
import { NotificationStack } from "@/components/liquid-glass/notification-stack";
import { SplitConfirm } from "@/components/liquid-glass/split-confirm";
import type { NotificationItem } from "@/components/liquid-glass/notification-stack";
import { CapturePanel } from "@/components/workspace/capture-panel";
import { ExportPanel } from "@/components/workspace/export-panel";
import { ImportPanel } from "@/components/workspace/import-panel";
import { entityTypeMeta, entityTypes } from "@/lib/entities/format";
import type { EntityRecord } from "@/lib/entities/queries";
import type { GuestApi } from "@/lib/guest/api";
import type { EntityType } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

// Short visible labels keep all four tabs in the rail at 390 px. The caption
// above the rail and the aria labels always show the full name.
const tabLabels = ["Observations", "Self", "Connections", "Strings"];
const tabAriaLabels = entityTypes.map((type) => entityTypeMeta[type].plural);

type Props = {
  email: string;
  workspaceName: string | null;
  entities: EntityRecord[];
  loadError: string | null;
  guest?: GuestApi;
  guestMode?: boolean;
  demo?: boolean;
};

export function WorkspaceScreen({
  email,
  workspaceName,
  entities,
  loadError,
  guest,
  guestMode,
  demo,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState("");
  const [notices, setNotices] = useState<NotificationItem[]>([]);
  const [pendingDelete, setPendingDelete] = useState<EntityRecord | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const deleteCloseRef = useRef<() => void>(() => setPendingDelete(null));
  const deletePushedRef = useRef(false);
  useEffect(() => {
    deleteCloseRef.current = () => setPendingDelete(null);
  });

  // Lock page scroll behind the delete dialog (wheel/touch scroll) and push a
  // history entry so Back closes the dialog instead of leaving the app,
  // which is what the modal behavior spec requires. Escape handled by
  // SplitConfirm (onCancel wires here), which also pops the entry.
  useEffect(() => {
    if (!pendingDelete) return;
    if (!deletePushedRef.current) {
      deletePushedRef.current = true;
      window.history.pushState({ deleteDialog: true }, "");
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onPop() {
      deleteCloseRef.current();
    }
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      document.body.style.overflow = prev;
      deletePushedRef.current = false;
    };
  }, [pendingDelete]);

  const activeType: EntityType = entityTypes[tab];
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entities.filter((entity) => {
      if (entity.entityType !== activeType) return false;
      if (!q) return true;
      const title = entity.title.toLowerCase();
      const note = (entity.note ?? "").toLowerCase();
      const tags = Array.isArray((entity.content as { tags?: string[] }).tags)
        ? ((entity.content as { tags?: string[] }).tags ?? [])
            .join(" ")
            .toLowerCase()
        : "";
      return title.includes(q) || note.includes(q) || tags.includes(q);
    });
  }, [entities, activeType, query]);

  const counts = useMemo(() => {
    const c = {
      observation: 0,
      self_observation: 0,
      connection: 0,
      self_string: 0,
    } as Record<string, number>;
    for (const e of entities) c[e.entityType] = (c[e.entityType] ?? 0) + 1;
    return c;
  }, [entities]);
  void counts;

  function notify(label: string) {
    setNotices((current) =>
      [
        {
          id: `notice-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          label,
          meta: "now",
        },
        ...current,
      ].slice(0, 4),
    );
  }

  async function logStudy(seconds: number) {
    if (guest) {
      await guest.study({ seconds });
    } else {
      const { studyAction } = await import("@/app/(app)/workspace/actions");
      await studyAction({ seconds });
    }
    notify("Focus session saved.");
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="glass glass-edge-line flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[0.55rem] tracking-[0.28em] text-muted-foreground uppercase">
            Workspace · Personal thinking and knowledge
          </span>
          <h1 className="text-2xl font-medium tracking-tight">
            {workspaceName ?? "Your workspace"}
          </h1>
          <p className="text-xs text-muted-foreground">{email}</p>
          {demo ? (
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--accent-signal)]/40 bg-[var(--accent-signal-soft)] px-3 py-1 font-mono text-[0.55rem] tracking-[0.16em] text-[var(--accent-signal)] uppercase">
              Demo data · a sample project to explore
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <span className="glass-quiet rounded-full px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.18em] text-muted-foreground uppercase">
            {entities.length} {entities.length === 1 ? "entry" : "entries"}
          </span>
          {guestMode ? (
            <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-foreground">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-foreground shadow-[0_0_8px_1px_var(--glass-highlight)]"
              />
              Guest · this browser
            </span>
          ) : (
            <form action={signOutAction}>
              <button
                type="submit"
                className="glass group inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/20 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none active:translate-y-0 sm:min-h-0"
              >
                <LogOut className="size-3.5 transition-transform duration-300 group-hover:-translate-x-0.5" />
                Sign out
              </button>
            </form>
          )}
        </div>
      </header>

      {loadError ? (
        <p className="glass rounded-2xl px-4 py-3 text-xs leading-relaxed text-foreground/85">
          {loadError}
        </p>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        <section className="glass glass-edge-line flex min-w-0 flex-col gap-6 rounded-3xl p-5 sm:p-6">
          <LiquidTabs
            items={tabLabels}
            ariaLabels={tabAriaLabels}
            activeIndex={tab}
            onIndexChange={setTab}
            caption={entityTypeMeta[activeType].plural}
            hint=""
          />

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Search this list
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Title, note or tag…"
              aria-label="Search entries"
              className="h-10 w-full rounded-xl border border-border/10 bg-foreground/4 px-3.5 text-sm transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            />
          </label>

          {visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border/12 px-4 py-10 text-center">
              <p className="text-sm text-foreground/85">
                {query.trim()
                  ? "Nothing matches that search."
                  : `No ${entityTypeMeta[activeType].plural.toLowerCase()} yet.`}
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                {query.trim()
                  ? "Try a shorter word, or press Capture to add a new one."
                  : `${entityTypeMeta[activeType].summary} Use Capture to add the first one.`}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {visible.map((entity) => (
                <li
                  key={entity.id}
                  className="glass-quiet group relative flex flex-col gap-2 rounded-2xl p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/16"
                >
                  {/* Generated content carries a thin accent bar. */}
                  {(entity.entityType === "observation" ||
                    entity.entityType === "connection") &&
                  entity.hasStage2 ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-3 bottom-3 left-0 w-[3px] rounded-full bg-[var(--accent-signal)]"
                    />
                  ) : null}
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 rounded-full",
                        entityTypeMeta[entity.entityType].dotClassName,
                      )}
                    />
                    <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                      {entityTypeMeta[entity.entityType].label}
                    </span>
                    <span className="ml-auto font-mono text-[0.55rem] text-muted-foreground">
                      {dateFormatter.format(new Date(entity.createdAt))}
                    </span>
                  </div>

                  <h3 className="text-sm text-foreground">{entity.title}</h3>
                  {entity.note ? (
                    <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                      {entity.note}
                    </p>
                  ) : null}

                  <div className="mt-1 flex items-center gap-2">
                    <Link
                      href={`/workspace/${entity.id}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border/10 bg-foreground/4 px-3 py-1 text-[0.65rem] text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0"
                    >
                      Open
                      <ArrowUpRight className="size-3" />
                    </Link>
                    {(entity.entityType === "observation" ||
                      entity.entityType === "connection") &&
                    entity.hasStage2 ? (
                      <span className="rounded-full border border-border/10 bg-foreground/4 px-2 py-1 font-mono text-[0.55rem] tracking-[0.12em] text-muted-foreground uppercase">
                        {entity.revealedAt ? "Stage 2 open" : "Stage 2 hidden"}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setPendingDelete(entity)}
                      className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border/8 px-3 py-1 text-[0.65rem] text-muted-foreground transition-all duration-300 hover:border-border-strong/20 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    >
                      <Trash2 className="size-3" />
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-5">
          <CapturePanel
            guest={guest}
            onSaved={(title) => notify(`Saved “${title}”.`)}
            onError={(message) => notify(message)}
            onCreated={() => router.refresh()}
          />

          <section className="glass glass-edge-line flex flex-col items-center gap-4 rounded-3xl p-5 sm:p-6">
            <header className="flex w-full items-baseline justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 text-sm font-medium tracking-tight">
                <Clock className="size-3.5 text-muted-foreground" />
                Timed study
              </h2>
              <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                25 min
              </span>
            </header>
            <FocusHourglass onComplete={(_s) => void logStudy(_s)} />
          </section>

          <ExportPanel
            count={entities.length}
            guest={guest}
            onDone={notify}
            onError={notify}
          />

          <ImportPanel guest={guest} onDone={notify} onError={notify} />

          <section className="flex flex-col gap-3">
            <h2 className="font-mono text-[0.55rem] tracking-[0.26em] text-muted-foreground uppercase">
              Activity
            </h2>
            <NotificationStack
              items={notices}
              onDismiss={(id) =>
                setNotices((current) => current.filter((n) => n.id !== id))
              }
              pushIt={false}
              emptyLabel="Nothing yet. Saved and deleted entries appear here."
            />
          </section>
        </aside>
      </div>

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-background/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPendingDelete(null);
          }}
          onWheel={(event) => {
            // Keep the page behind the modal still while the dialog is open.
            // Wheel events do not bubble from the page here, so stop them at
            // the dialog and prevent scroll chaining to the document.
            event.preventDefault();
            event.stopPropagation();
          }}
          onTouchMove={(event) => {
            if (event.target === event.currentTarget) event.preventDefault();
          }}
          ref={dialogRef}
        >
          <div className="glass-raised glass-edge-line w-full max-w-md rounded-3xl p-6">
            <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
              This removes the entry from your workspace. It cannot be undone.
            </p>
            <SplitConfirm
              startAt="split"
              prompt={`Delete “${pendingDelete.title}”?`}
              cancelLabel="Keep"
              confirmLabel="Delete"
              resultLabel="Entry deleted"
              onCancel={() => {
                setPendingDelete(null);
                if (
                  history.state &&
                  typeof history.state === "object" &&
                  (history.state as { deleteDialog?: boolean }).deleteDialog
                ) {
                  window.history.back();
                }
              }}
              onConfirm={async () => {
                const result = guest
                  ? await guest.deleteEntity(pendingDelete.id)
                  : await deleteEntityAction({ id: pendingDelete.id });
                if (result.ok) {
                  notify(`Deleted “${pendingDelete.title}”.`);
                  router.refresh();
                } else {
                  notify(result.message ?? "The entry was not deleted.");
                }
                window.setTimeout(() => setPendingDelete(null), 900);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
