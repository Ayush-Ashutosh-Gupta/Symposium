# ADR 0002 — Monochrome liquid-glass design system

- **Status:** Accepted
- **Date:** 2026-12-12
- **Milestone:** M00

## Context

The product needs a premium interface: glass surfaces, many micro
interactions, hover physics and a first-load sequence. The original M00 tokens
gave each entity its own hue (blue, amber, cyan, red). The requested direction is
**monochrome everywhere**: one neutral palette, white light as the only accent.

Two constraints matter:

1. The interface must stay readable and quiet. Knowledge content is the subject,
   not the chrome.
2. Animation must not break accessibility. Reduced-motion users get the same
   layout without movement.

## Decision

1. **Monochrome only.** Every token is neutral (chroma 0). The four entities keep
   an identity through tone — `oklch(0.97)`, `0.84`, `0.68`, `0.54` — plus a
   fixed order, never through hue. No component may introduce a new color.
2. **Dark by default.** The root `<html>` carries the `dark` class. There is one
   theme, so there is no theme switcher and no flash of the wrong theme.
3. **Glass is a system, not a decoration.** Three surfaces:
   - `.glass` — default panel, 26px blur, lit top edge.
   - `.glass-raised` — primary controls, brighter rim, deeper shadow.
   - `.glass-quiet` — secondary chips and meta rows.
     A pointer-following specular highlight (`.glass-spec`) reads `--mx` / `--my`
     from a small hook, so the light follows the cursor.
4. **Motion comes from physics or from the content.**
   - Layout values use a spring (`useSpringValue`), not a keyframe.
   - Timers and transfers drive the shape (sand height, progress arc).
   - Loops are slow and ambient, never distracting.
5. **First-load sequence plays once per session**, is skipped when
   `prefers-reduced-motion` is set, and is hidden before paint on repeat loads by
   an inline script that reads `sessionStorage`.
6. **Components live in `src/components/liquid-glass`** and stay presentational.
   They take props, hold no domain data and are showcased at `/ui`.
7. **No new dependency.** Spring maths, pointer tracking and SVG shapes are
   local code (about 150 lines). Framer Motion, GSAP and similar libraries are
   not added without a new ADR.

## Consequences

- Entity colors are gone from `globals.css`; anything that assumed hue must use
  tone or a glyph instead.
- The dark palette is the only palette. Light mode needs a new ADR and a
  contrast review.
- Blur is expensive on low-end devices. Glass surfaces stay small and are not
  stacked deeply; large areas use gradients instead of `backdrop-filter`.
- The spring hook runs on the main thread. It is limited to one or two values per
  view and stops when settled.

## Alternatives considered

- **Per-entity hue accents.** Rejected: the request is monochrome, and hue would
  compete with content.
- **Framer Motion.** Rejected for M00: the interactions are small, the bundle
  cost is not justified, and the effect depends on pointer physics we control.
- **Light theme with glass.** Rejected: glass reads best over dark light pools;
  a light variant needs its own contrast pass.
