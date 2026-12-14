"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applyTheme,
  DEFAULT_THEME,
  getPreset,
  presetForMode,
  readSavedTheme,
  saveTheme,
  type ThemeId,
} from "@/lib/theme/presets";

type ThemeContextValue = {
  theme: ThemeId;
  mode: "light" | "dark";
  setTheme: (id: ThemeId) => void;
  toggleMode: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME);

  // The inline script in the root layout has already applied the saved
  // theme before first paint. Read it in a microtask so controls show the
  // right state (same pattern the guest provider uses for hydration).
  useEffect(() => {
    queueMicrotask(() => {
      const saved = readSavedTheme();
      const active =
        (document.documentElement.dataset.theme as ThemeId | undefined) ??
        saved;
      if (active && active !== DEFAULT_THEME) {
        setThemeState(active);
      } else if (saved && saved !== DEFAULT_THEME) {
        applyTheme(saved);
        setThemeState(saved);
      }
    });
  }, []);

  const setTheme = useCallback((id: ThemeId) => {
    applyTheme(id);
    saveTheme(id);
    setThemeState(id);
  }, []);

  const toggleMode = useCallback(() => {
    setThemeState((current) => {
      const next = presetForMode(
        getPreset(current).mode === "light" ? "dark" : "light",
        current,
      );
      applyTheme(next);
      saveTheme(next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, mode: getPreset(theme).mode, setTheme, toggleMode }),
    [theme, setTheme, toggleMode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider.");
  return ctx;
}

export function useThemeOptional(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
