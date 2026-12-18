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
  applyPattern,
  DEFAULT_PATTERN,
  parsePattern,
  readSavedPattern,
  savePattern,
  type BackgroundPattern,
} from "@/lib/theme/pattern";
import {
  applyGradient,
  readSavedGradient,
  saveGradient,
  type BackgroundGradient,
} from "@/lib/theme/gradient";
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
  pattern: BackgroundPattern;
  gradient: BackgroundGradient;
  setTheme: (id: ThemeId) => void;
  toggleMode: () => void;
  setPattern: (pattern: BackgroundPattern) => void;
  setGradient: (gradient: BackgroundGradient) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME);
  const [pattern, setPatternState] =
    useState<BackgroundPattern>(DEFAULT_PATTERN);
  const [gradient, setGradientState] = useState<BackgroundGradient>({
    id: "none",
  });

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
      const painted = document.documentElement.dataset.pattern;
      const savedPattern =
        parsePattern(painted) ?? readSavedPattern() ?? DEFAULT_PATTERN;
      if (savedPattern !== DEFAULT_PATTERN) setPatternState(savedPattern);
      const savedGradient = readSavedGradient();
      if (savedGradient) {
        applyGradient(savedGradient);
        setGradientState(savedGradient);
      }
    });
  }, []);

  const setPattern = useCallback((next: BackgroundPattern) => {
    applyPattern(next);
    savePattern(next);
    setPatternState(next);
  }, []);

  const setGradient = useCallback((next: BackgroundGradient) => {
    applyGradient(next);
    saveGradient(next);
    setGradientState(next);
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
    () => ({
      theme,
      mode: getPreset(theme).mode,
      pattern,
      gradient,
      setTheme,
      toggleMode,
      setPattern,
      setGradient,
    }),
    [theme, pattern, gradient, setTheme, toggleMode, setPattern, setGradient],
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
