"use client";

import type { ReactNode } from "react";
import { useGuest } from "@/components/guest/guest-provider";
import { createGuestApi } from "@/lib/guest/api";
import { useMemo } from "react";

/**
 * Builds the guest API once per state change. Screens that render guest
 * data wrap themselves in this and pass `guest` down to the shared panels.
 */
export function useGuestApi() {
  const { apply, state } = useGuest();
  return useMemo(() => createGuestApi(apply, state), [apply, state]);
}

export function GuestBadge() {
  const { state, saveError } = useGuest();
  const count = state.entities.length;
  return (
    <span
      className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[0.65rem] text-muted-foreground"
      title={
        saveError
          ? "This browser could not save guest data. Free space or export a copy."
          : "Guest data lives only in this browser."
      }
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full bg-foreground shadow-[0_0_8px_1px_var(--glass-highlight)]"
      />
      Guest
      <span className="font-mono text-[0.55rem] tracking-[0.14em] uppercase">
        {count} {count === 1 ? "entry" : "entries"} · here
      </span>
      {saveError ? (
        <span className="text-foreground/85">save failed</span>
      ) : null}
    </span>
  );
}

export function GuestShell({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
