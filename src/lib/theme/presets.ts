/**
 * Theme presets. Pure data, no DOM code, so tests can import it.
 *
 * Each preset is a complete palette: background, surface, glass tint,
 * border, text, muted text, the teal accent, graph colours and a shadow
 * strength. Light presets keep body and muted text at 4.5:1 or better
 * against their own background and surface (verified in tests/theme.test.ts).
 * The muted teal accent is the only hue in every preset.
 */

export type ThemeId =
  | "porcelain-light"
  | "frost-glass"
  | "sand-stone"
  | "sepia-warm"
  | "rose-quartz"
  | "platinum-mono"
  | "graphite-dark"
  | "midnight-ink"
  | "slate-teal"
  | "deep-forest"
  | "cobalt-dusk"
  | "plum-velvet";

export type ThemeTokens = {
  background: string;
  surface: string;
  surfaceRaised: string;
  glassTint: string;
  glassHighlight: string;
  border: string;
  borderStrong: string;
  text: string;
  mutedText: string;
  accent: string;
  accentSoft: string;
  accentTrack: string;
  shadow: string;
  entityObservation: string;
  entitySelfObservation: string;
  entityConnection: string;
  entitySelfString: string;
  graphEdge: string;
  graphEdgeFaint: string;
  graphNodeFill: string;
  graphNodeStroke: string;
  graphNodeDot: string;
  graphLabel: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
};

export type ThemePreset = {
  id: ThemeId;
  name: string;
  description: string;
  /** Light or dark base, used by the quick switch in the top bar. */
  mode: "light" | "dark";
  tokens: ThemeTokens;
};

export const DEFAULT_THEME: ThemeId = "graphite-dark";

/** Map one preset onto the CSS variables the app reads. */
export function themeCssVariables(preset: ThemePreset): Record<string, string> {
  const t = preset.tokens;
  const light = preset.mode === "light";
  return {
    "--background": t.background,
    "--foreground": t.text,
    "--card": t.surface,
    "--card-foreground": t.text,
    "--popover": t.surfaceRaised,
    "--popover-foreground": t.text,
    "--primary": t.text,
    "--primary-foreground": t.background,
    "--secondary": t.surfaceRaised,
    "--secondary-foreground": t.text,
    "--muted": t.surfaceRaised,
    "--muted-foreground": t.mutedText,
    "--accent": t.surfaceRaised,
    "--accent-foreground": t.text,
    "--destructive": light ? "oklch(0.5 0.19 27)" : "oklch(0.8 0.1 27)",
    "--border": t.border,
    "--input": t.borderStrong,
    "--ring": t.accent,
    "--chart-1": t.chart1,
    "--chart-2": t.chart2,
    "--chart-3": t.chart3,
    "--chart-4": t.chart4,
    "--chart-5": t.chart5,
    "--sidebar": t.surface,
    "--sidebar-foreground": t.text,
    "--sidebar-primary": t.text,
    "--sidebar-primary-foreground": t.background,
    "--sidebar-accent": t.surfaceRaised,
    "--sidebar-accent-foreground": t.text,
    "--sidebar-border": t.border,
    "--sidebar-ring": t.accent,
    "--border-strong": t.borderStrong,
    "--glass-tint": t.glassTint,
    "--glass-highlight": t.glassHighlight,
    "--glass-edge": t.border,
    "--glass-shadow": t.shadow,
    "--accent-signal": t.accent,
    "--accent-signal-soft": t.accentSoft,
    "--accent-signal-track": t.accentTrack,
    "--entity-observation": t.entityObservation,
    "--entity-self-observation": t.entitySelfObservation,
    "--entity-connection": t.entityConnection,
    "--entity-self-string": t.entitySelfString,
    "--graph-edge": t.graphEdge,
    "--graph-edge-faint": t.graphEdgeFaint,
    "--graph-node-fill": t.graphNodeFill,
    "--graph-node-stroke": t.graphNodeStroke,
    "--graph-node-dot": t.graphNodeDot,
    "--graph-label": t.graphLabel,
    "--theme-shadow": t.shadow,
    "--color-scheme": light ? "light" : "dark",
  };
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "porcelain-light",
    name: "Porcelain Light",
    description: "True white light, soft grey borders, calm shadows.",
    mode: "light",
    tokens: {
      background: "oklch(0.965 0.012 210)",
      surface: "oklch(0.99 0.008 210)",
      surfaceRaised: "oklch(0.985 0.01 210)",
      glassTint: "oklch(1 0 0 / 72%)",
      glassHighlight: "oklch(1 0 0 / 65%)",
      border: "oklch(0.21 0 0 / 13%)",
      borderStrong: "oklch(0.21 0 0 / 22%)",
      text: "oklch(0.21 0 0)",
      mutedText: "oklch(0.42 0 0)",
      accent: "oklch(0.45 0.055 190)",
      accentSoft: "oklch(0.45 0.055 190 / 12%)",
      accentTrack: "oklch(0.21 0 0 / 12%)",
      shadow: "oklch(0.21 0 0 / 14%)",
      entityObservation: "oklch(0.21 0 0)",
      entitySelfObservation: "oklch(0.37 0 0)",
      entityConnection: "oklch(0.52 0 0)",
      entitySelfString: "oklch(0.65 0 0)",
      graphEdge: "oklch(0.21 0 0 / 38%)",
      graphEdgeFaint: "oklch(0.21 0 0 / 16%)",
      graphNodeFill: "oklch(0.21 0 0 / 7%)",
      graphNodeStroke: "oklch(0.21 0 0 / 42%)",
      graphNodeDot: "oklch(0.21 0 0)",
      graphLabel: "oklch(0.21 0 0 / 88%)",
      chart1: "oklch(0.21 0 0)",
      chart2: "oklch(0.37 0 0)",
      chart3: "oklch(0.52 0 0)",
      chart4: "oklch(0.65 0 0)",
      chart5: "oklch(0.78 0 0)",
    },
  },
  {
    id: "frost-glass",
    name: "Frost Glass",
    description: "Cool pale blue-grey light with clear glass panels.",
    mode: "light",
    tokens: {
      background: "oklch(0.955 0.012 220)",
      surface: "oklch(0.99 0.008 220)",
      surfaceRaised: "oklch(0.975 0.01 220)",
      glassTint: "oklch(0.99 0.008 220 / 74%)",
      glassHighlight: "oklch(1 0 0 / 70%)",
      border: "oklch(0.22 0.02 230 / 14%)",
      borderStrong: "oklch(0.22 0.02 230 / 24%)",
      text: "oklch(0.22 0.02 230)",
      mutedText: "oklch(0.42 0.03 230)",
      accent: "oklch(0.44 0.05 200)",
      accentSoft: "oklch(0.44 0.05 200 / 13%)",
      accentTrack: "oklch(0.22 0.02 230 / 12%)",
      shadow: "oklch(0.22 0.03 230 / 16%)",
      entityObservation: "oklch(0.22 0.02 230)",
      entitySelfObservation: "oklch(0.38 0.02 230)",
      entityConnection: "oklch(0.53 0.02 230)",
      entitySelfString: "oklch(0.66 0.015 230)",
      graphEdge: "oklch(0.22 0.02 230 / 38%)",
      graphEdgeFaint: "oklch(0.22 0.02 230 / 16%)",
      graphNodeFill: "oklch(0.22 0.02 230 / 7%)",
      graphNodeStroke: "oklch(0.22 0.02 230 / 42%)",
      graphNodeDot: "oklch(0.22 0.02 230)",
      graphLabel: "oklch(0.22 0.02 230 / 88%)",
      chart1: "oklch(0.22 0.02 230)",
      chart2: "oklch(0.38 0.02 230)",
      chart3: "oklch(0.53 0.02 230)",
      chart4: "oklch(0.66 0.015 230)",
      chart5: "oklch(0.79 0.01 230)",
    },
  },
  {
    id: "sand-stone",
    name: "Sand Stone",
    description: "Warm stone light, gentle and grounded.",
    mode: "light",
    tokens: {
      background: "oklch(0.95 0.02 80)",
      surface: "oklch(0.985 0.012 85)",
      surfaceRaised: "oklch(0.97 0.018 82)",
      glassTint: "oklch(0.985 0.012 85 / 74%)",
      glassHighlight: "oklch(1 0 0 / 62%)",
      border: "oklch(0.23 0.015 70 / 15%)",
      borderStrong: "oklch(0.23 0.015 70 / 25%)",
      text: "oklch(0.23 0.015 70)",
      mutedText: "oklch(0.43 0.025 70)",
      accent: "oklch(0.45 0.05 185)",
      accentSoft: "oklch(0.45 0.05 185 / 13%)",
      accentTrack: "oklch(0.23 0.015 70 / 13%)",
      shadow: "oklch(0.23 0.02 70 / 17%)",
      entityObservation: "oklch(0.23 0.015 70)",
      entitySelfObservation: "oklch(0.39 0.015 70)",
      entityConnection: "oklch(0.54 0.02 70)",
      entitySelfString: "oklch(0.67 0.015 70)",
      graphEdge: "oklch(0.23 0.015 70 / 38%)",
      graphEdgeFaint: "oklch(0.23 0.015 70 / 16%)",
      graphNodeFill: "oklch(0.23 0.015 70 / 7%)",
      graphNodeStroke: "oklch(0.23 0.015 70 / 44%)",
      graphNodeDot: "oklch(0.23 0.015 70)",
      graphLabel: "oklch(0.23 0.015 70 / 88%)",
      chart1: "oklch(0.23 0.015 70)",
      chart2: "oklch(0.39 0.015 70)",
      chart3: "oklch(0.54 0.02 70)",
      chart4: "oklch(0.67 0.015 70)",
      chart5: "oklch(0.8 0.01 70)",
    },
  },

  {
    id: "sepia-warm",
    name: "Sepia Warm",
    description: "Warm sepia light, gentle and grounded.",
    mode: "light",
    tokens: {
      background: "oklch(0.935 0.035 60)",
      surface: "oklch(0.98 0.02 75)",
      surfaceRaised: "oklch(0.965 0.025 72)",
      glassTint: "oklch(0.98 0.02 75 / 74%)",
      glassHighlight: "oklch(1 0 0 / 60%)",
      border: "oklch(0.24 0.03 60 / 15%)",
      borderStrong: "oklch(0.24 0.03 60 / 25%)",
      text: "oklch(0.24 0.03 60)",
      mutedText: "oklch(0.44 0.03 60)",
      accent: "oklch(0.45 0.055 190)",
      accentSoft: "oklch(0.45 0.055 190 / 13%)",
      accentTrack: "oklch(0.24 0.03 60 / 13%)",
      shadow: "oklch(0.24 0.02 60 / 17%)",
      entityObservation: "oklch(0.24 0.03 60)",
      entitySelfObservation: "oklch(0.4 0.03 60)",
      entityConnection: "oklch(0.55 0.02 60)",
      entitySelfString: "oklch(0.68 0.02 60)",
      graphEdge: "oklch(0.24 0.03 60 / 38%)",
      graphEdgeFaint: "oklch(0.24 0.03 60 / 16%)",
      graphNodeFill: "oklch(0.24 0.03 60 / 7%)",
      graphNodeStroke: "oklch(0.24 0.03 60 / 44%)",
      graphNodeDot: "oklch(0.24 0.03 60)",
      graphLabel: "oklch(0.24 0.03 60 / 88%)",
      chart1: "oklch(0.24 0.03 60)",
      chart2: "oklch(0.4 0.03 60)",
      chart3: "oklch(0.55 0.02 60)",
      chart4: "oklch(0.68 0.02 60)",
      chart5: "oklch(0.8 0.01 60)",
    },
  },
  {
    id: "rose-quartz",
    name: "Rose Quartz",
    description: "Soft rose light with clear glass.",
    mode: "light",
    tokens: {
      background: "oklch(0.955 0.03 350)",
      surface: "oklch(0.99 0.01 10)",
      surfaceRaised: "oklch(0.975 0.015 10)",
      glassTint: "oklch(0.99 0.01 10 / 74%)",
      glassHighlight: "oklch(1 0 0 / 68%)",
      border: "oklch(0.24 0.02 10 / 14%)",
      borderStrong: "oklch(0.24 0.02 10 / 24%)",
      text: "oklch(0.24 0.02 10)",
      mutedText: "oklch(0.44 0.02 10)",
      accent: "oklch(0.45 0.055 190)",
      accentSoft: "oklch(0.45 0.055 190 / 13%)",
      accentTrack: "oklch(0.24 0.02 10 / 12%)",
      shadow: "oklch(0.24 0.02 10 / 16%)",
      entityObservation: "oklch(0.24 0.02 10)",
      entitySelfObservation: "oklch(0.4 0.02 10)",
      entityConnection: "oklch(0.55 0.02 10)",
      entitySelfString: "oklch(0.68 0.015 10)",
      graphEdge: "oklch(0.24 0.02 10 / 38%)",
      graphEdgeFaint: "oklch(0.24 0.02 10 / 16%)",
      graphNodeFill: "oklch(0.24 0.02 10 / 7%)",
      graphNodeStroke: "oklch(0.24 0.02 10 / 42%)",
      graphNodeDot: "oklch(0.24 0.02 10)",
      graphLabel: "oklch(0.24 0.02 10 / 88%)",
      chart1: "oklch(0.24 0.02 10)",
      chart2: "oklch(0.4 0.02 10)",
      chart3: "oklch(0.55 0.02 10)",
      chart4: "oklch(0.68 0.015 10)",
      chart5: "oklch(0.8 0.01 10)",
    },
  },
  {
    id: "platinum-mono",
    name: "Platinum Mono",
    description: "Monochrome platinum light, quiet and precise.",
    mode: "light",
    tokens: {
      background: "oklch(0.94 0.01 0)",
      surface: "oklch(0.985 0 0)",
      surfaceRaised: "oklch(0.98 0 0)",
      glassTint: "oklch(1 0 0 / 74%)",
      glassHighlight: "oklch(1 0 0 / 68%)",
      border: "oklch(0.22 0 0 / 14%)",
      borderStrong: "oklch(0.22 0 0 / 24%)",
      text: "oklch(0.22 0 0)",
      mutedText: "oklch(0.42 0 0)",
      accent: "oklch(0.45 0.055 190)",
      accentSoft: "oklch(0.45 0.055 190 / 13%)",
      accentTrack: "oklch(0.22 0 0 / 12%)",
      shadow: "oklch(0.22 0 0 / 16%)",
      entityObservation: "oklch(0.22 0 0)",
      entitySelfObservation: "oklch(0.38 0 0)",
      entityConnection: "oklch(0.53 0 0)",
      entitySelfString: "oklch(0.66 0 0)",
      graphEdge: "oklch(0.22 0 0 / 38%)",
      graphEdgeFaint: "oklch(0.22 0 0 / 16%)",
      graphNodeFill: "oklch(0.22 0 0 / 7%)",
      graphNodeStroke: "oklch(0.22 0 0 / 42%)",
      graphNodeDot: "oklch(0.22 0 0)",
      graphLabel: "oklch(0.22 0 0 / 88%)",
      chart1: "oklch(0.22 0 0)",
      chart2: "oklch(0.38 0 0)",
      chart3: "oklch(0.53 0 0)",
      chart4: "oklch(0.66 0 0)",
      chart5: "oklch(0.79 0 0)",
    },
  },
  {
    id: "graphite-dark",
    name: "Graphite Dark",
    description: "The current near-black look, kept as the default.",
    mode: "dark",
    tokens: {
      background: "oklch(0.115 0 0)",
      surface: "oklch(0.16 0 0)",
      surfaceRaised: "oklch(0.19 0 0)",
      glassTint: "oklch(0.14 0 0 / 86%)",
      glassHighlight: "oklch(1 0 0 / 13%)",
      border: "oklch(1 0 0 / 9%)",
      borderStrong: "oklch(1 0 0 / 16%)",
      text: "oklch(0.97 0 0)",
      mutedText: "oklch(0.7 0 0)",
      accent: "oklch(0.74 0.08 190)",
      accentSoft: "oklch(0.74 0.08 190 / 16%)",
      accentTrack: "oklch(1 0 0 / 12%)",
      shadow: "oklch(0 0 0 / 55%)",
      entityObservation: "oklch(0.97 0 0)",
      entitySelfObservation: "oklch(0.84 0 0)",
      entityConnection: "oklch(0.68 0 0)",
      entitySelfString: "oklch(0.54 0 0)",
      graphEdge: "oklch(1 0 0 / 38%)",
      graphEdgeFaint: "oklch(1 0 0 / 22%)",
      graphNodeFill: "oklch(1 0 0 / 10%)",
      graphNodeStroke: "oklch(1 0 0 / 35%)",
      graphNodeDot: "oklch(1 0 0 / 90%)",
      graphLabel: "oklch(1 0 0 / 82%)",
      chart1: "oklch(0.95 0 0)",
      chart2: "oklch(0.8 0 0)",
      chart3: "oklch(0.64 0 0)",
      chart4: "oklch(0.48 0 0)",
      chart5: "oklch(0.32 0 0)",
    },
  },
  {
    id: "midnight-ink",
    name: "Midnight Ink",
    description: "Deep blue-black ink, quieter and cooler than graphite.",
    mode: "dark",
    tokens: {
      background: "oklch(0.09 0.015 260)",
      surface: "oklch(0.135 0.015 260)",
      surfaceRaised: "oklch(0.165 0.015 260)",
      glassTint: "oklch(0.12 0.015 260 / 86%)",
      glassHighlight: "oklch(1 0 0 / 12%)",
      border: "oklch(1 0 0 / 9%)",
      borderStrong: "oklch(1 0 0 / 16%)",
      text: "oklch(0.96 0.005 260)",
      mutedText: "oklch(0.74 0.012 260)",
      accent: "oklch(0.74 0.07 205)",
      accentSoft: "oklch(0.74 0.07 205 / 16%)",
      accentTrack: "oklch(1 0 0 / 12%)",
      shadow: "oklch(0 0 0 / 60%)",
      entityObservation: "oklch(0.96 0.005 260)",
      entitySelfObservation: "oklch(0.84 0.008 260)",
      entityConnection: "oklch(0.68 0.01 260)",
      entitySelfString: "oklch(0.55 0.01 260)",
      graphEdge: "oklch(1 0 0 / 38%)",
      graphEdgeFaint: "oklch(1 0 0 / 22%)",
      graphNodeFill: "oklch(1 0 0 / 10%)",
      graphNodeStroke: "oklch(1 0 0 / 35%)",
      graphNodeDot: "oklch(1 0 0 / 90%)",
      graphLabel: "oklch(1 0 0 / 82%)",
      chart1: "oklch(0.95 0.005 260)",
      chart2: "oklch(0.8 0.008 260)",
      chart3: "oklch(0.64 0.01 260)",
      chart4: "oklch(0.48 0.01 260)",
      chart5: "oklch(0.33 0.01 260)",
    },
  },
  {
    id: "slate-teal",
    name: "Slate Teal",
    description: "Dark slate with the strongest teal accent of the set.",
    mode: "dark",
    tokens: {
      background: "oklch(0.11 0.02 190)",
      surface: "oklch(0.16 0.022 190)",
      surfaceRaised: "oklch(0.195 0.02 190)",
      glassTint: "oklch(0.14 0.02 190 / 86%)",
      glassHighlight: "oklch(1 0 0 / 13%)",
      border: "oklch(1 0 0 / 10%)",
      borderStrong: "oklch(1 0 0 / 18%)",
      text: "oklch(0.95 0.01 190)",
      mutedText: "oklch(0.72 0.02 190)",
      accent: "oklch(0.75 0.075 185)",
      accentSoft: "oklch(0.75 0.075 185 / 17%)",
      accentTrack: "oklch(1 0 0 / 12%)",
      shadow: "oklch(0 0 0 / 58%)",
      entityObservation: "oklch(0.95 0.01 190)",
      entitySelfObservation: "oklch(0.83 0.012 190)",
      entityConnection: "oklch(0.67 0.015 190)",
      entitySelfString: "oklch(0.54 0.015 190)",
      graphEdge: "oklch(1 0 0 / 38%)",
      graphEdgeFaint: "oklch(1 0 0 / 22%)",
      graphNodeFill: "oklch(1 0 0 / 10%)",
      graphNodeStroke: "oklch(1 0 0 / 35%)",
      graphNodeDot: "oklch(1 0 0 / 90%)",
      graphLabel: "oklch(1 0 0 / 82%)",
      chart1: "oklch(0.94 0.01 190)",
      chart2: "oklch(0.79 0.015 190)",
      chart3: "oklch(0.63 0.018 190)",
      chart4: "oklch(0.47 0.02 190)",
      chart5: "oklch(0.32 0.018 190)",
    },
  },

  {
    id: "deep-forest",
    name: "Deep Forest",
    description: "Deep forest dark, calm and grounded.",
    mode: "dark",
    tokens: {
      background: "oklch(0.095 0.03 140)",
      surface: "oklch(0.14 0.02 150)",
      surfaceRaised: "oklch(0.17 0.02 150)",
      glassTint: "oklch(0.12 0.02 150 / 86%)",
      glassHighlight: "oklch(1 0 0 / 12%)",
      border: "oklch(1 0 0 / 9%)",
      borderStrong: "oklch(1 0 0 / 16%)",
      text: "oklch(0.96 0.01 150)",
      mutedText: "oklch(0.74 0.015 150)",
      accent: "oklch(0.74 0.08 190)",
      accentSoft: "oklch(0.74 0.08 190 / 16%)",
      accentTrack: "oklch(1 0 0 / 12%)",
      shadow: "oklch(0 0 0 / 58%)",
      entityObservation: "oklch(0.96 0.01 150)",
      entitySelfObservation: "oklch(0.84 0.012 150)",
      entityConnection: "oklch(0.68 0.015 150)",
      entitySelfString: "oklch(0.55 0.015 150)",
      graphEdge: "oklch(1 0 0 / 38%)",
      graphEdgeFaint: "oklch(1 0 0 / 22%)",
      graphNodeFill: "oklch(1 0 0 / 10%)",
      graphNodeStroke: "oklch(1 0 0 / 35%)",
      graphNodeDot: "oklch(1 0 0 / 90%)",
      graphLabel: "oklch(1 0 0 / 82%)",
      chart1: "oklch(0.95 0.01 150)",
      chart2: "oklch(0.8 0.012 150)",
      chart3: "oklch(0.64 0.015 150)",
      chart4: "oklch(0.48 0.018 150)",
      chart5: "oklch(0.33 0.015 150)",
    },
  },
  {
    id: "cobalt-dusk",
    name: "Cobalt Dusk",
    description: "Deep cobalt dark, cool and quiet.",
    mode: "dark",
    tokens: {
      background: "oklch(0.095 0.03 260)",
      surface: "oklch(0.14 0.02 250)",
      surfaceRaised: "oklch(0.17 0.02 250)",
      glassTint: "oklch(0.12 0.02 250 / 86%)",
      glassHighlight: "oklch(1 0 0 / 12%)",
      border: "oklch(1 0 0 / 9%)",
      borderStrong: "oklch(1 0 0 / 16%)",
      text: "oklch(0.96 0.01 250)",
      mutedText: "oklch(0.74 0.015 250)",
      accent: "oklch(0.74 0.08 190)",
      accentSoft: "oklch(0.74 0.08 190 / 16%)",
      accentTrack: "oklch(1 0 0 / 12%)",
      shadow: "oklch(0 0 0 / 58%)",
      entityObservation: "oklch(0.96 0.01 250)",
      entitySelfObservation: "oklch(0.84 0.012 250)",
      entityConnection: "oklch(0.68 0.015 250)",
      entitySelfString: "oklch(0.55 0.015 250)",
      graphEdge: "oklch(1 0 0 / 38%)",
      graphEdgeFaint: "oklch(1 0 0 / 22%)",
      graphNodeFill: "oklch(1 0 0 / 10%)",
      graphNodeStroke: "oklch(1 0 0 / 35%)",
      graphNodeDot: "oklch(1 0 0 / 90%)",
      graphLabel: "oklch(1 0 0 / 82%)",
      chart1: "oklch(0.95 0.01 250)",
      chart2: "oklch(0.8 0.012 250)",
      chart3: "oklch(0.64 0.015 250)",
      chart4: "oklch(0.48 0.018 250)",
      chart5: "oklch(0.33 0.015 250)",
    },
  },
  {
    id: "plum-velvet",
    name: "Plum Velvet",
    description: "Deep plum dark, soft and rich.",
    mode: "dark",
    tokens: {
      background: "oklch(0.095 0.03 310)",
      surface: "oklch(0.14 0.02 320)",
      surfaceRaised: "oklch(0.17 0.02 320)",
      glassTint: "oklch(0.12 0.02 320 / 86%)",
      glassHighlight: "oklch(1 0 0 / 12%)",
      border: "oklch(1 0 0 / 9%)",
      borderStrong: "oklch(1 0 0 / 16%)",
      text: "oklch(0.96 0.01 320)",
      mutedText: "oklch(0.74 0.015 320)",
      accent: "oklch(0.74 0.08 190)",
      accentSoft: "oklch(0.74 0.08 190 / 16%)",
      accentTrack: "oklch(1 0 0 / 12%)",
      shadow: "oklch(0 0 0 / 58%)",
      entityObservation: "oklch(0.96 0.01 320)",
      entitySelfObservation: "oklch(0.84 0.012 320)",
      entityConnection: "oklch(0.68 0.015 320)",
      entitySelfString: "oklch(0.55 0.015 320)",
      graphEdge: "oklch(1 0 0 / 38%)",
      graphEdgeFaint: "oklch(1 0 0 / 22%)",
      graphNodeFill: "oklch(1 0 0 / 10%)",
      graphNodeStroke: "oklch(1 0 0 / 35%)",
      graphNodeDot: "oklch(1 0 0 / 90%)",
      graphLabel: "oklch(1 0 0 / 82%)",
      chart1: "oklch(0.95 0.01 320)",
      chart2: "oklch(0.8 0.012 320)",
      chart3: "oklch(0.64 0.015 320)",
      chart4: "oklch(0.48 0.018 320)",
      chart5: "oklch(0.33 0.015 320)",
    },
  },
];

export function isThemeId(value: unknown): value is ThemeId {
  return THEME_PRESETS.some((p) => p.id === value);
}

export function parseThemeId(value: unknown): ThemeId | null {
  return isThemeId(value) ? value : null;
}

export function getPreset(id: ThemeId): ThemePreset {
  return THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[3];
}

export function presetForMode(
  mode: "light" | "dark",
  current: ThemeId,
): ThemeId {
  const cur = getPreset(current);
  if (cur.mode === mode) return current;
  return mode === "light" ? "porcelain-light" : "graphite-dark";
}

/** The same key the guest store uses, so the presets live with guest data. */
export const THEME_STORAGE_KEY = "symposium:theme:v1";

export function readSavedTheme(): ThemeId | null {
  try {
    return parseThemeId(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveTheme(id: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // Storage can be full or blocked. The theme still applies for the visit.
  }
}

/**
 * Apply a preset to the page root. Client only.
 *
 * The token values live in globals.css, one block per preset, keyed by
 * the data-theme attribute. Switching is then one attribute write and a
 * style recalculation the browser already optimises, instead of setting
 * 51 custom properties from JavaScript on every change.
 */
export function applyTheme(id: ThemeId): void {
  const preset = getPreset(id);
  const root = document.documentElement;
  root.dataset.theme = id;
  root.classList.toggle("dark", preset.mode === "dark");
  root.classList.toggle("light", preset.mode === "light");
}
