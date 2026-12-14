"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  emptyGuestState,
  parseGuestState,
  type GuestResult,
  type GuestState,
} from "@/lib/guest/store";
import { buildDemoGuestState } from "@/lib/guest/demo";

/** Browser-saved guest data (ADR 0007). Key is versioned with the schema. */
export const GUEST_STORAGE_KEY = "symposium:guest:v1";

type GuestContextValue = {
  ready: boolean;
  state: GuestState;
  saveError: boolean;
  apply: <T>(fn: (state: GuestState) => GuestResult<T>) => GuestResult<T>;
  reset: () => void;
  storageEstimate: () => Promise<{ usage: number; quota: number } | null>;
};

const GuestContext = createContext<GuestContextValue | null>(null);

function readStored(): GuestState {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    // Nothing stored yet: first open gets the demo workspace. Anything the
    // user has saved (even an empty state they started fresh with) parses
    // as-is and is never merged with or overwritten by the seed.
    if (!raw) return buildDemoGuestState();
    return parseGuestState(JSON.parse(raw) as unknown);
  } catch {
    return emptyGuestState();
  }
}

export function GuestProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GuestState>(emptyGuestState);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Hydration from localStorage runs after mount, in a microtask so the
  // first client render matches the server (empty guest state).
  useEffect(() => {
    queueMicrotask(() => {
      const stored = readStored();
      stateRef.current = stored;
      setState(stored);
      setReady(true);
    });
  }, []);

  const persist = useCallback((next: GuestState) => {
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, []);

  const apply = useCallback(
    <T,>(fn: (state: GuestState) => GuestResult<T>): GuestResult<T> => {
      const result = fn(stateRef.current);
      if (result.ok) {
        stateRef.current = result.state;
        setState(result.state);
        persist(result.state);
      }
      return result;
    },
    [persist],
  );

  const reset = useCallback(() => {
    const empty = emptyGuestState();
    stateRef.current = empty;
    setState(empty);
    try {
      // Persist the empty state (do not just remove the key): removing it
      // would re-seed the demo on the next open.
      persist(empty);
    } catch {
      setSaveError(true);
    }
  }, [persist]);

  const storageEstimate = useCallback(async () => {
    try {
      if (!navigator.storage?.estimate) return null;
      const estimate = await navigator.storage.estimate();
      return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<GuestContextValue>(
    () => ({ ready, state, saveError, apply, reset, storageEstimate }),
    [ready, state, saveError, apply, reset, storageEstimate],
  );

  return (
    <GuestContext.Provider value={value}>{children}</GuestContext.Provider>
  );
}

export function useGuest(): GuestContextValue {
  const ctx = useContext(GuestContext);
  if (!ctx) throw new Error("useGuest must be used inside GuestProvider.");
  return ctx;
}

export function useGuestOptional(): GuestContextValue | null {
  return useContext(GuestContext);
}
