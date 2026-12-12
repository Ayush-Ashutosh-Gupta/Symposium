# ADR 0007 — Guest mode in this browser

Status: Accepted
Date: 2026-12-12

## Context

Symposium needs a full system a visitor can use with no account and no
Supabase project: every screen and feature (capture, notebook, checklists,
Stage 1/2, graph, profile/settings, import/export and the playground),
with all data saved in the browser only. The same premium quality as the
account path, and no dead ends when Supabase is not configured.

## Decision

Guest mode is a second store, not a fork of the UI.

- Pure state transitions live in `src/lib/guest/store.ts` and reuse the
  validated content schemas and domain rules (`parseContent`,
  `validateLinks`, graph links) from the account path. Bounds, link and
  member rules are enforced identically.
- `GuestProvider` (mounted in the root layout) hydrates state from
  `localStorage` key `symposium:guest:v1`, parses it with Zod, and falls
  back to an empty state on any corruption. Saves are queued and written
  on focus/visibility change; a failed save is surfaced, never silent.
- Existing panels/screens take an optional `guest` adapter
  (`src/lib/guest/api.ts`) that mirrors the server-action shapes. When
  `guest` is passed, the same components use the browser store; when it
  is absent, they use the account actions. No UI is duplicated.
- Routing: when Supabase is unconfigured or the visitor is signed out,
  `/workspace`, `/workspace/[id]`, `/graph` and `/profile` render the
  guest screens from the store. Signed-in account behaviour is unchanged.
- Guest AI goes through `POST /api/guest-ai`, which applies the same
  personal-content consent rule server-side (request consent + profile
  flag) and returns validated drafts only. Guest data is the only text
  sent, and only for the draft the user asked for.
- Stage 2 reveal mirrors ADR 0004: saving never reveals; only the
  explicit reveal action sets `revealedAt`, and hide clears it.
- A dedicated `/playground` page holds the practice board (title, notes,
  equations, checklist, Focus Hourglass, AI expansion), all stored in the
  same guest state.

## Consequences

- Guest data is per-browser and per-device. Clearing site data erases it.
  The UI says so wherever saves are described, and export downloads a
  JSON copy from the browser.
- `localStorage` is synchronous and quota-limited; the guest surface
  must stay within browser quotas and export must remain available.
- Guest and account data never mix. Signing in does not import guest
  data automatically; the user exports/imports explicitly if wanted.
