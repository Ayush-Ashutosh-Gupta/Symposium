"use client";

import { useEffect } from "react";
import { useGuestOptional } from "@/components/guest/guest-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { parseThemeId } from "@/lib/theme/presets";

/**
 * Keeps the theme and the guest profile in step: a theme saved inside the
 * guest data applies when that data loads, and later theme picks are
 * written back into the guest profile (so they ride along in exports).
 * Renders nothing.
 */
export function ThemeGuestBridge() {
  const guest = useGuestOptional();
  const { theme, setTheme } = useTheme();
  const profileTheme = guest?.ready
    ? parseThemeId(guest.state.profile.themeId)
    : null;

  // Guest data arrived with a saved theme: apply it once.
  useEffect(() => {
    if (profileTheme && profileTheme !== theme) {
      setTheme(profileTheme);
    }
    // Only when the guest profile theme itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileTheme]);

  return null;
}
