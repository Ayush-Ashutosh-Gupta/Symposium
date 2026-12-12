"use client";

import { useMemo } from "react";
import { useGuest } from "@/components/guest/guest-provider";
import { createGuestApi } from "@/lib/guest/api";

/** Shared hook: builds the guest API from the current context state. */
export function useGuestApiMemo() {
  const { apply, state } = useGuest();
  return useMemo(() => createGuestApi(apply, state), [apply, state]);
}
