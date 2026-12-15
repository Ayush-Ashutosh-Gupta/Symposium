"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck, User } from "lucide-react";
import { profileAction } from "@/app/(app)/workspace/actions";
import type { GuestApi } from "@/lib/guest/api";
import { guestExport } from "@/lib/guest/store";
import { useGuestOptional } from "@/components/guest/guest-provider";
import { SplitConfirm } from "@/components/liquid-glass/split-confirm";
import { ArrowDownToLine, Trash2 } from "lucide-react";
import { MagneticSave } from "@/components/liquid-glass/magnetic-save";
import {
  NotificationStack,
  type NotificationItem,
} from "@/components/liquid-glass/notification-stack";
import { ModelPicker } from "@/components/profile/model-picker";
import { PatternPicker } from "@/components/theme/pattern-picker";
import { GradientPicker } from "@/components/theme/gradient-picker";
import { BackgroundMixPicker } from "@/components/theme/background-mix-picker";
import { ThemePicker } from "@/components/theme/theme-picker";
import { cn } from "@/lib/utils";

const inputClass =
  "h-11 w-full rounded-xl border border-border/10 bg-foreground/4 px-3.5 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";

export type ProfileActivityRow = { label: string; when: string };

type Props = {
  email: string;
  displayName: string | null;
  workspaceName: string | null;
  subtitle?: string | null;
  demo?: boolean;
  level?: number | null;
  streakDays?: number | null;
  activity?: ProfileActivityRow[];
  aiConsent: boolean;
  stats: { totalSeconds: number; sessions: number; weekSeconds: number } | null;
  guest?: GuestApi;
  guestMode?: boolean;
};

function initialsOf(name: string | null, email: string) {
  const source = (name ?? "").trim() || email.split("@")[0] || "Y";
  const parts = source.split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "Y") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "");
}

function formatDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function ProfileScreen({
  email,
  displayName,
  workspaceName,
  subtitle,
  demo,
  level,
  streakDays,
  activity,
  aiConsent,
  stats,
  guest,
  guestMode,
}: Props) {
  const router = useRouter();
  const [name, setName] = useState(displayName ?? "");
  const [wsName, setWsName] = useState(workspaceName ?? "");
  const [consent, setConsent] = useState(aiConsent);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notices, setNotices] = useState<NotificationItem[]>([]);

  function notify(label: string) {
    setNotices((c) =>
      [{ id: `n-${Date.now()}`, label, meta: "now" }, ...c].slice(0, 4),
    );
  }

  const [cleared, setCleared] = useState(false);
  const [startingFresh, setStartingFresh] = useState(false);
  const [clearingGuest, setClearingGuest] = useState(false);
  const [storageNote, setStorageNote] = useState<string | null>(null);
  const guestCtx = useGuestOptional();

  const guestStats = guest ? guest.stats : null;
  const guestCounts = guestStats
    ? {
        entries: guestStats.entities.length,
        sessions: guestStats.sessions.length,
        playgroundNotes: guestStats.playground.notes.length,
      }
    : null;

  function downloadGuestJson() {
    if (!guest) return;
    const payload = guestExport(guest.stats);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "symposium-guest-export.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify("Guest export downloaded.");
  }

  async function showStorage() {
    if (!guestCtx) return;
    const est = await guestCtx.storageEstimate();
    if (!est) {
      setStorageNote("Storage estimate is not available in this browser.");
      return;
    }
    const kb = est.usage ? Math.max(1, Math.round(est.usage / 1024)) : 0;
    setStorageNote(
      `This browser uses about ${kb} KB for sites. Your guest key is symposium:guest:v1.`,
    );
  }

  async function save() {
    setSaving(true);
    try {
      const result = guest
        ? await guest.profile({
            displayName: name.trim() ? name : undefined,
            workspaceName: wsName.trim() ? wsName : undefined,
            aiConsentForPersonal: consent,
          })
        : await profileAction({
            displayName: name.trim() || undefined,
            workspaceName: wsName.trim() || undefined,
            aiConsentForPersonal: consent,
          });
      if (result.ok) {
        setSaved(true);
        notify("Profile saved.");
        router.refresh();
        window.setTimeout(() => setSaved(false), 2400);
      } else {
        notify(result.message ?? "Profile was not saved.");
      }
    } catch {
      notify("Profile was not saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="glass glass-edge-line flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] font-mono text-sm tracking-widest text-[var(--accent-signal)] uppercase"
          >
            {initialsOf(displayName, email)}
          </span>
          <div className="flex flex-col gap-1.5">
            <span className="inline-flex items-center gap-2 font-mono text-[0.55rem] tracking-[0.28em] text-muted-foreground uppercase">
              <User className="size-3.5" /> Profile · M08
            </span>
            <h1 className="text-2xl font-medium tracking-tight">
              {displayName ?? "Your profile"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {guestMode ? "Guest profile · saved only in this browser" : email}
              {subtitle ? ` · ${subtitle}` : ""}
            </p>
            {demo ? (
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--accent-signal)]/40 bg-[var(--accent-signal-soft)] px-3 py-1 font-mono text-[0.55rem] tracking-[0.16em] text-[var(--accent-signal)] uppercase">
                Demo data · Sample Student
              </span>
            ) : null}
            {level != null ? (
              <p className="text-xs text-muted-foreground">
                <span className="font-mono text-[var(--accent-signal)]">
                  Level {level}
                </span>
                {streakDays != null && streakDays > 0
                  ? ` · ${streakDays} day${streakDays === 1 ? "" : "s"} streak`
                  : ""}
              </p>
            ) : null}
          </div>
        </div>
        {stats ? (
          <div className="flex gap-2">
            <span className="glass-quiet rounded-full px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.14em] text-muted-foreground uppercase">
              {formatDuration(stats.totalSeconds)} studied
            </span>
            <span className="glass-quiet rounded-full px-3 py-1.5 font-mono text-[0.55rem] tracking-[0.14em] text-muted-foreground uppercase">
              {stats.sessions} {stats.sessions === 1 ? "session" : "sessions"} ·{" "}
              {formatDuration(stats.weekSeconds)} this week
            </span>
          </div>
        ) : null}
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        <section className="glass glass-edge-line flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Display name
            </span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
              }}
              maxLength={80}
              className={inputClass}
              placeholder="How should Symposium greet you?"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Workspace name
            </span>
            <input
              value={wsName}
              onChange={(e) => {
                setWsName(e.target.value);
                setSaved(false);
              }}
              maxLength={80}
              className={inputClass}
              placeholder="Personal workspace"
            />
          </label>

          <div className="glass-quiet flex items-start justify-between gap-4 rounded-2xl p-4">
            <div className="flex flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-sm">
                <ShieldCheck className="size-3.5 text-muted-foreground" /> AI
                consent for personal entries
              </span>
              <span className="max-w-md text-xs leading-relaxed text-muted-foreground">
                Off by default. When on, you still confirm each AI request in
                the editor. Your Self-Observations and Self-Strings are never
                sent to AI without this.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={consent}
              aria-label="AI consent for personal entries"
              onClick={() => {
                setConsent(!consent);
                setSaved(false);
              }}
              className={cn(
                "relative h-11 w-12 shrink-0 rounded-full border transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:h-7",
                consent
                  ? "border-border/35 bg-foreground/25"
                  : "border-border/12 bg-foreground/5 hover:border-border-strong/22",
              )}
            >
              <span
                className={cn(
                  "absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-foreground shadow transition-all duration-300",
                  consent ? "left-6" : "left-1",
                )}
              />
            </button>
          </div>

          <MagneticSave
            saved={saved}
            busy={saving}
            idleLabel="Save profile"
            savedLabel="Saved"
            detailIdle="Store it"
            detailSaved="In profile"
            onToggle={() => void save()}
            className="items-stretch"
          />
          {saving ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" /> Saving…
            </span>
          ) : null}
        </section>

        <aside className="flex flex-col gap-3">
          {guestMode && guest && guestCounts ? (
            <section className="glass-quiet flex flex-col gap-2 rounded-2xl p-4">
              <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                Guest data in this browser
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {guestCounts.entries}{" "}
                {guestCounts.entries === 1 ? "entry" : "entries"} ·{" "}
                {guestCounts.sessions} focus{" "}
                {guestCounts.sessions === 1 ? "session" : "sessions"} ·{" "}
                {guestCounts.playgroundNotes} playground notes. All of it stays
                in this browser cache under symposium:guest:v1.
              </p>
              {storageNote ? (
                <p className="text-[0.65rem] text-muted-foreground">
                  {storageNote}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => void showStorage()}
                className="glass-quiet inline-flex min-h-11 w-fit items-center rounded-full px-3 py-1.5 text-[0.68rem] text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0"
              >
                Show storage used
              </button>
              <button
                type="button"
                onClick={() => downloadGuestJson()}
                className="glass-raised sheen inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.68rem] transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
              >
                <ArrowDownToLine className="size-3.5" /> Download guest JSON
              </button>
            </section>
          ) : null}

          {guestMode && guestCtx ? (
            <section className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
              <h3 className="inline-flex items-center gap-1.5 font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                <Trash2 className="size-3" /> Clear guest data
              </h3>
              {clearingGuest ? (
                <SplitConfirm
                  startAt="split"
                  prompt="Delete every guest entry, note and profile in this browser?"
                  cancelLabel="Keep"
                  confirmLabel="Clear all"
                  resultLabel="Guest data cleared"
                  onCancel={() => setClearingGuest(false)}
                  onConfirm={async () => {
                    guestCtx.reset();
                    setCleared(true);
                    notify("Guest data cleared from this browser.");
                    window.setTimeout(() => {
                      setClearingGuest(false);
                      setCleared(false);
                    }, 900);
                    router.refresh();
                  }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setClearingGuest(true)}
                  className="glass-quiet inline-flex min-h-11 w-fit items-center rounded-full px-3 py-1.5 text-[0.68rem] text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none sm:min-h-0"
                >
                  {cleared ? "Cleared" : "Clear all guest data"}
                </button>
              )}
              <p className="text-[0.65rem] leading-relaxed text-muted-foreground">
                This removes symposium:guest:v1 from this browser only. Export
                first if you want a copy.
              </p>
            </section>
          ) : null}

          {guestMode && demo && guestCtx ? (
            <section className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
              <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                Demo workspace
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                This sample project lives only in this browser. Starting fresh
                removes it and leaves a clean, empty workspace — your own
                entries are never touched by the demo.
              </p>
              {startingFresh ? (
                <SplitConfirm
                  startAt="split"
                  prompt="Remove the demo data and start with an empty workspace?"
                  cancelLabel="Keep demo"
                  confirmLabel="Start fresh"
                  resultLabel="Fresh workspace ready"
                  onCancel={() => setStartingFresh(false)}
                  onConfirm={async () => {
                    guestCtx.reset();
                    setCleared(true);
                    notify("Demo removed. Your workspace is empty and ready.");
                    window.setTimeout(() => {
                      setStartingFresh(false);
                      setCleared(false);
                    }, 900);
                    router.refresh();
                  }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setStartingFresh(true)}
                  className="glass-raised inline-flex min-h-11 w-fit items-center rounded-full px-3 py-1.5 text-[0.68rem] transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
                >
                  Start fresh with empty data
                </button>
              )}
            </section>
          ) : null}

          <section className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
            <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Theme
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Pick a look. It applies at once and stays saved in this browser.
              The sun and moon button in the top bar switches between light and
              dark quickly.
            </p>
            <ThemePicker />
            <div className="mt-1 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
              <h4 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                Background
              </h4>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Grid draws fine lines. Dotted draws small even dots. Both use
                the colours of the theme you picked.
              </p>
              <PatternPicker />
              <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
                <h4 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                  Background colours
                </h4>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Choose the colours of the dotted and grid backgrounds, and how
                  much of each. The mix updates live.
                </p>
                <BackgroundMixPicker />
              </div>
              <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
                <h4 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
                  Background gradient
                </h4>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Replace the flat background with a subtle gradient. It stays
                  behind the glass.
                </p>
                <GradientPicker />
              </div>
            </div>
          </section>

          <section className="glass-quiet flex flex-col gap-3 rounded-2xl p-4">
            <h3 className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
              Symposium-AI
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              AI drafts use a free model. Pick which one below. The list comes
              from the server, so the picker adds nothing to a page load.
            </p>
            <ModelPicker />
          </section>

          <h2 className="font-mono text-[0.55rem] tracking-[0.26em] text-muted-foreground uppercase">
            Activity
          </h2>
          {activity && activity.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {activity.map((row, i) => (
                <li
                  key={`${row.label}-${i}`}
                  className="glass-quiet flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs"
                >
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-[var(--accent-signal)]"
                  />
                  <span className="flex-1 text-foreground/85">{row.label}</span>
                  <span className="font-mono text-[0.6rem] text-muted-foreground">
                    {row.when}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <NotificationStack
            items={notices}
            onDismiss={(id) => setNotices((c) => c.filter((n) => n.id !== id))}
            pushIt={false}
            emptyLabel="Nothing yet. Saves appear here."
          />
        </aside>
      </div>
    </div>
  );
}
