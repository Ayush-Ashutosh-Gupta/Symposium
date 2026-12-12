# Development log

## 2026-12-12 — Attachments on entries; your answer compared with the record

- **Attachments.** Each entry accepts documents (PDF, text, Markdown,
  spreadsheets), images and audio, including voice notes recorded in the
  browser or picked as files, on the entry page and while creating one.
  Account mode stores bytes in a private Supabase Storage bucket with
  row-level policies per user; guest mode stores them in the browser
  (IndexedDB) so they survive a reload. Limits are 25 MB per file and
  20 per entry, with plain error messages. The list shows image
  thumbnails that open full size, an audio player with duration, and
  document name, type, size and download, with upload progress and delete.
  Text read from a file can support a link through the shared-ground check
  and is sent to the AI step as the user's own material.
- **Comparison beneath Stage 2.** Hidden until Stage 2 is revealed. The
  user writes their own answer or chooses their Stage 2 answer, and the
  app scores closeness and efficiency (0–100), what was right, what was
  missed, and what the record does not support. Every point quotes the
  user's own words; points without a matching quote are dropped. Two
  monochrome SVG diagrams (overlap and efficiency gap) need no colour to
  read and work at 390 px. Same reliability rule as Stage 2: validate the
  whole shape, regenerate once when empty, never save or show a partial
  comparison, clear retry on failure. See ADR 0009 / 0010.

**Checked:** lint, typecheck, format check, 65 tests (including the new
attachment and comparison tests) and production build pass.

## 2026-12-12 — Real shared ground for links, complete Stage 2, growing text boxes

- **Links need real shared ground.** A link now exists only when two
  entries share a tag, a term from their own text, a source or member they
  both reference, or a reason the user writes by hand. Every link carries
  a short explanation computed from the entries themselves, shown on the
  graph string, on the entry page and in the node inspector. AI title
  suggestions now carry the claimed shared item and are dropped when that
  claim is not backed by the real ground. Only entries the user owns can
  be linked. A cleanup migration and a guest-load cleanup remove old
  guessed links, links to missing entries and empty Stage 2.
- **Stage 2 must be complete.** The whole shape is validated, an empty
  Stage 2 is regenerated once, and a true failure shows a clear message
  with a Try again control. Incomplete Stage 2 is never saved or shown,
  in account or guest mode. Stage 2 still stays hidden until reveal.
- **Text boxes grow.** Every editor text box uses `AutoTextarea`: auto
  height, a comfortable minimum, a readable line length, and scrolling
  only after a sensible maximum. Nothing is clipped at desktop or 390 px.

**Checked:** lint, typecheck, format check, 45 tests and production build
pass. Screenshots in guest mode at desktop and 390 px show the explained
graph string, the entry page, the Stage 2 editor and the retry state.

## 2026-12-12 — AI-made strings, tags and links; calmer interface promotion; fuller Setup

- **AI makes the extras too.** One whole-Observation generation now also
  returns tags, a one-sentence summary, a suggested Self-String and the titles
  of related entries. Tags are cleaned to short lowercase words. Related
  titles match only entries the user already owns (exact title, allowed link
  kind); invented titles are dropped. The Self-String is created only when it
  has a title, linked back to the Observation, and everything stays editable
  or deletable. The same flow runs in account mode, guest mode, the editor
  button and the playground, so no second click or manual tagging is needed.
  If the combined reply misses the shape, the app falls back to separate calls
  joined together, plus a small extras call, and notes any missing part.
  Saving never reveals Stage 2.
- **Less advertising of the glass primitives.** The interface lab link was
  removed from the main navigation and footer. The home page no longer shows
  the primitive showcase; it keeps one short "how it works" section. The
  primitives still work inside real screens (save, tabs, timer, confirm,
  download, notices) but are no longer a headline. The `/ui` page stays for
  anyone who looks for it.
- **Setup is a full guide now.** `/setup` explains why your data lives in your
  own Supabase project, what you need, each of the six steps in detail with
  time estimates, what goes in `.env.local`, five key safety rules, the guest
  mode fallback, and quick fixes for common problems.

**Checked:** lint, typecheck, format check, 45 tests and production build pass.
In a real browser (guest mode): created an Observation from a title only; the
live AI returned Stage 1 with tags, a summary and a suggested Self-String, and
a second click on "Generate whole Observation" saved those, created the
Self-String linked to the Observation, and left Stage 2 hidden. The live free
model sometimes returns an empty deep explanation; the app then shows a clear
warning and keeps the rest. Setup and workspace pages were viewed in the
browser.

## Guest mode (browser-only, complete)

- The whole system now works with no account and no Supabase project:
  capture, notebook notes/equations/checklist, Stage 1/2, graph, profile
  settings, import/export, and a new premium `/playground` lab. All guest
  data saves in this browser (`localStorage`, key `symposium:guest:v1`) and
  never mixes with account data. See ADR 0007.
- Pure guest store (`src/lib/guest/store.ts`) reuses the same validated
  content and link rules; the same panels render both modes through one
  optional `guest` adapter. Saving Stage 2 still never reveals it.
- Guest AI runs through `POST /api/guest-ai` with the same consent rule.
  When Supabase is unconfigured or you are signed out, `/workspace`,
  `/graph` and `/profile` show the guest screens instead of a dead end.

**Checked:** lint, typecheck, format check, 37 tests and build pass. In a
real browser: playground note + checklist saved, survived a reload; a guest
entry was created, opened, graphed and shown in the guest profile.
Mobile (390px) screenshots confirm the glass layout holds.

## 2026-12-12 — M02 to M10 complete (one run, as requested)

- **M02 Personal thinking:** Self-Observation body and Self-String
  interpretation in validated JSONB content, tags and links. Links enforce
  ADR 0005 on the server. Works with no AI.
- **M03 Observation and Connection workspaces:** Stage 1 fields, Sources,
  and Stage 2 in its own column. Reveal is one server action, per entity,
  persistent and hideable (ADR 0004); list pages never carry a Stage 2 body.
- **M04 Vireonix AI:** verified keyless OpenAI-compatible endpoint
  (ADR 0006). Stage 1, Stage 2 and expansion drafts are Zod-validated,
  land in the editor only, and personal content needs profile consent plus
  editor confirmation. A live one-word request returned OK.
- **M05 Connection engine:** kind taxonomy, member Observations, explanation
  and analysis, tested domain rules.
- **M06 Graph:** `/graph` from real links and members only; orphans, hubs,
  node inspector and a text list for access.
- **M07 Notebook:** notes, equations and a checklist on every entry.
- **M08 Profile:** display name, workspace name, AI consent switch, study
  totals. Scaffold only for admin; no admin roles exist in the first version.
- **M09 Security and testing:** session checks in every action, RLS on the
  new table, structural migration tests, domain/AI/validation tests.
- **M10 Advanced:** JSON import with the Live Download dial beside export,
  study sessions logged from the detail screen.
- One new migration: `stage2_content`, `revealed_at`, profile settings and
  `study_sessions` with RLS. Apply all three migrations in order.

**Checked:** lint, typecheck, format check, 29 tests and build pass.
**Not checked:** a live Supabase project (none here), so no sign-in, reveal,
AI draft through the UI, or `npm run test:rls` ran against a real database.

Newest entries first. Each milestone entry records what was built, what was
checked, and what is still open.

## 2026-12-12 — M01 Database and authentication (complete)

**Built**

- **Schema** (`supabase/migrations`): `profiles`, `workspaces` and one shared
  `entities` table with an `entity_type` enum. A trigger on `auth.users` creates
  a profile and the single default workspace at signup. Partial unique index
  keeps one default workspace per user.
- **Row Level Security** on all three tables, in the same migration that creates
  them. Policies key on `(select auth.uid())`; entity writes also require a
  workspace owned by the same user.
- **Data layer:** `src/lib/supabase` (browser and server clients that return
  null when the deployment has no project), `src/lib/auth/session.ts`
  (`auth.getUser()`, the only "who is signed in"), `src/lib/entities`
  (Zod input schemas, presentation metadata, queries).
- **Authentication:** email and password sign-in and sign-up, server actions with
  server-side validation, sign-out, and a `src/proxy.ts` that refreshes the
  session cookie and makes an early redirect. Auth screens render without a
  project and explain what is missing.
- **Protected workspace** at `/workspace`: real entries only, Liquid Tabs to
  switch entity type, capture form whose save control is Magnetic Save,
  destructive deletes behind Split Confirm, Focus Hourglass as the study timer,
  Live Download's dial driving a real JSON export, and Notification Stack for
  activity feedback. Empty, loading and error states are implemented; no
  placeholder records.
- **Export:** `GET /api/export` returns the signed-in user's entries, 401
  otherwise. The dial follows the bytes actually received.
- **Tests:** Vitest suites for entity validation and for migration structure
  (RLS and a policy on every table, no anon grants). `scripts/check-rls.mjs`
  creates two live accounts and proves cross-user reads, deletes and writes are
  refused.
- **Docs:** ADR 0003 (shared entity table, one workspace), setup walkthrough
  extended with migrations and the isolation test, architecture and README
  updated, ambiguities 1 and 5 in `PRODUCT_REQUIREMENTS.md` resolved.

**Decisions**

- One shared entity table instead of about twenty tables (ADR 0003).
- Exactly one personal workspace in the first version, enforced by the database.
- `content` starts as empty JSON. Type-specific shapes arrive with M02, M03,
  M05 and M06 so no field is invented before its rules exist.
- The proxy is a convenience, not the authorization boundary. Pages, actions
  and the export route each verify the user again.

**Checked**

- `npm run lint`, `npm run typecheck`, `npm run test` (15 tests),
  `npm run format:check` and `npm run build` pass.
- Sign-in and the workspace were opened in a browser at 1280 px and 390 px with
  no project values: the auth form renders with its setup notice, and the
  workspace shows its setup state. No horizontal overflow at 390 px.
- The populated workspace layout, the capture form, the tab rail, the delete
  dialog (Split Confirm) and the export dial were checked in a temporary local
  route with sample records, then that route was deleted. No sample data ships.
- Not checked here: a live Supabase project. No credentials exist in this
  environment, so the migrations were not applied, sign-in was not completed
  and `npm run test:rls` was not executed. The SQL, the structural guards and the
  script are ready for a project; the user must run them against their own
  database.

**Open**

- Apply both migrations to a project and run `npm run test:rls` before relying on
  the isolation guarantee.
- `database.types.ts` is hand-written to match the migrations. Regenerate it
  with the Supabase CLI after the first live schema change.
- Email templates, password reset and rate limits are Supabase defaults; they
  were not reviewed (M09).

## 2026-12-12 — M00.1 Design system, glass primitives, Supabase setup

**Built**

- Monochrome dark palette. Entity hue tokens replaced with tones (0.97, 0.84,
  0.68, 0.54) and a fixed order. See ADR 0002.
- Glass system in `src/app/globals.css`: `.glass`, `.glass-raised`,
  `.glass-quiet`, pointer-tracked `.glass-spec`, glass rim, grain, sheen, lift,
  link underline and shared motion tokens. Springs respect `prefers-reduced-motion`.
- Ambient background (light pools, grid, grain, vignette) and a first-load
  sequence once per session, hidden before paint on repeat loads by an inline
  script.
- Six liquid-glass primitives in `src/components/liquid-glass`: Notification
  Stack, Focus Hourglass (sand bound to the timer), Liquid Tabs (velocity
  stretch), Split Confirm, Live Download (arc droplet), Magnetic Save (pointer
  lean). All are presentational and hold no product data.
- Interface lab at `/ui` with every primitive and an intro replay.
- Home page rebuilt: hero, entity cards, primitive index, honest status.
  Header and footer rebuilt as glass surfaces. Route-level loading skeleton.
- Hooks: `useGlassPointer`, `useSpringValue` (about 150 lines, no new dependency).
- Supabase self-setup: `.env.example`, `src/lib/supabase/env.ts`, `/setup` page
  with live status and a walkthrough, and `docs/setup/supabase.md`. Each user
  brings their own project URL and publishable key.

**Decisions**

- Dark theme only; one palette, no switcher.
- No animation library. Pointer physics and spring maths stay local.
- The app runs without Supabase values. M00 reports configuration; M01 adds the
  client, schema and Row Level Security.

**Checked**

- `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`
  pass.
- Pages `/`, `/ui` and `/setup` were opened in a browser at desktop and mobile
  widths; the boot sequence, glass surfaces and each primitive were exercised.

**Open**

- Glass cost on low-end devices is not measured yet (M09).
- `/setup` checks that values exist and the URL parses. A live database check
  arrives with the M01 client.

## 2026-12-12 — M00 Project foundation (complete)

**Built**

- Next.js 16 application (App Router, React 19, TypeScript strict, Tailwind v4)
  with `src/` layout and the `@/*` import alias.
- shadcn/ui initialised with Base UI primitives and neutral base color. Added
  `button`, `card`, `badge` and `separator`.
- Design tokens: shadcn color and radius tokens in `src/app/globals.css`, plus four
  entity color tokens (`--color-entity-observation`,
  `--color-entity-self-observation`, `--color-entity-connection`,
  `--color-entity-self-string`) with dark-mode values.
- Application shell: root layout with metadata from `src/config/site.ts`,
  `(app)` route group, `AppShell` with header and footer.
- Home page showing the four entities. No feature pages or fake data.
- Error handling conventions: route-group `error.tsx` with reset, and a root
  `not-found.tsx` wrapped in `AppShell`.
- Tooling: ESLint (next core-web-vitals + TypeScript), Prettier with the Tailwind
  class plugin, scripts `lint`, `typecheck`, `format`, `format:check`.
- CI: `.github/workflows/ci.yml` runs install, lint, typecheck, format check and
  build on every push and pull request.
- Documentation: `README.md`, `AGENTS.md`, `PRODUCT_REQUIREMENTS.md`, this log,
  `docs/architecture/overview.md`, `docs/decisions/0001-single-app-layout.md`.

**Decisions**

- One Next.js application at the repository root instead of an `apps/` +
  `packages/` monorepo at M00. See ADR 0001.
- System font stacks instead of `next/font/google`, so the build needs no network
  access to Google Fonts.
- shadcn/ui uses the current default Base UI style (`base-nova`) with CSS variables.

**Checked**

- `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`
  all pass locally.
- The development server serves `/` (200) and an unknown path returns 404 with
  the custom not-found page inside the shell. The home page was viewed in a
  browser; the shell, entity colors and footer render as expected.

**Open**

- M01 has not started. Database domain questions in `PRODUCT_REQUIREMENTS.md`
  ("Known ambiguities") need answers first.
- Structured logging, monitoring and error reporting are not implemented; the
  error boundary currently writes to the browser console only.
- No automated test runner yet. Vitest and Playwright arrive with the milestones
  that need them (M01 onwards).

## 2026-12-12 — Repository start

- The repository held only a placeholder `README.md`. Nothing was configured, so
  no existing decision conflicted with the master plan.
