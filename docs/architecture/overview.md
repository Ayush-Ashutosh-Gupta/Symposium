# Architecture overview

Updated: M10 complete. This document describes what exists today.

## Shape

A single Next.js 16 application at the repository root, using the App Router. It
is a modular monolith: product areas stay in separate modules, not separate
services. PostgreSQL becomes the source of truth in M01.

```
Browser → Next.js (Server Components, Route Handlers) → PostgreSQL (Supabase)
                                                     → AI drafts (M04, ADR 0011)
```

## Frontend

- **Rendering:** React Server Components by default. Client components only where
  interaction requires them (graph, editors, forms, error boundary).
- **Styling:** Tailwind CSS v4, imported in `src/app/globals.css`. shadcn/ui
  components in `src/components/ui` supply primitives. Tokens use CSS variables so
  dark mode is a class on `<html>`.
- **Design system:** monochrome and dark by default (ADR 0002). Three glass
  surfaces (`.glass`, `.glass-raised`, `.glass-quiet`) plus a pointer-tracked
  specular highlight (`.glass-spec`). Entity tokens are tones, not hues.
  Motion uses `useSpringValue` and CSS transitions; there is no animation
  library.
- **Experience layer:** `src/components/experience` holds the ambient background
  and the once-per-session first-load sequence. The sequence is skipped for
  `prefers-reduced-motion` and hidden before paint on repeat loads.
- **Design primitives:** `src/components/liquid-glass` holds the six interactive
  primitives. They are presentational: props in, no data access.
- **Layout:** `src/app/(app)/layout.tsx` wraps every application page in
  `AppShell` (header, main, footer). Pages that need a different frame (for example
  a full-bleed graph canvas) can use another route group.
- **Config:** `src/config/site.ts` holds the product name, description and entity
  descriptors used for presentation.

## Routes

| Route                          | State                                                      |
| ------------------------------ | ---------------------------------------------------------- |
| `/`                            | Home: hero, four entities, primitive index, project status |
| `/ui`                          | Interface lab: the six glass primitives, interactive       |
| `/setup`                       | Supabase setup walkthrough and configuration status        |
| `/workspace/[id]`              | Entry detail: editor, Notebook, Stage 2 panel, focus       |
| `/graph`                       | Knowledge graph from real links, orphans and hubs          |
| `/profile`                     | Names, AI consent switch, study totals                     |
| any unknown path               | `src/app/not-found.tsx`, wrapped in `AppShell`             |
| any thrown error under `(app)` | `src/app/(app)/error.tsx`, with a reset action             |

Feature routes arrived with their milestones; see the M02–M10 note below.

## Error handling conventions

- Route-level errors: `error.tsx` (client component) shows a plain message, a
  reference when Next.js provides a digest, and a reset button.
- Missing pages: `src/app/not-found.tsx`. Its message does not reveal whether a
  resource exists but is not authorized. It lives at the root of `app` because
  unmatched URLs never enter a route group; it renders `AppShell` directly.
- Errors: `(app)/error.tsx` covers pages in the group and already renders inside
  the shell.
- Server-side structured logging and error reporting are not implemented yet.
  The error boundary logs to the browser console for now.

## Data layer

```
Browser → proxy.ts (session refresh) → Server Component / Server Action / Route Handler
                                   → Data Access Layer (src/lib/*/queries.ts)
                                   → Supabase (PostgREST + Row Level Security)
```

- **Schema:** `supabase/migrations`, applied in order. Four entity types live in
  one `entities` table with an `entity_type` column (ADR 0003). `profiles` and
  `workspaces` hold identity; a trigger creates both at signup.
- **Authorization:** every table enables Row Level Security with policies keyed
  on `auth.uid()`. The application also filters by the verified user id, so a
  query mistake cannot cross accounts.
- **Session:** `src/lib/auth/session.ts` is the only place that answers "who is
  signed in". It calls `auth.getUser()`, which validates the token with the auth
  server. A cookie alone is never treated as authorization.
- **Proxy:** `src/proxy.ts` refreshes the session cookie and redirects early.
  It is an optimization, not the security boundary.
- **Writes:** server actions in `src/app/(app)/workspace/actions.ts` re-read the
  session, parse input with Zod, then call the data layer.
- **Export:** `GET /api/export` returns the signed-in user's entries as JSON.
- **Types:** `src/lib/supabase/database.types.ts` mirrors the migrations. Regenerate
  it with the Supabase CLI after a schema change.
- **Stage 2:** stored in its own column; lists return only `hasStage2`. The only
  way to see it is the reveal action (ADR 0004).
- **AI:** `src/lib/ai/litrouter.ts` is the only caller, server-side only (ADR 0011). Drafts land in
  the editor, never straight into the database.

## Routes (M01)

| Route         | State                                                        |
| ------------- | ------------------------------------------------------------ |
| `/sign-in`    | Email and password sign-in. Setup notice when unconfigured.  |
| `/sign-up`    | Account creation. Confirmation state when email is required. |
| `/workspace`  | Protected. Entries, capture, focus timer, export, activity.  |
| `/api/export` | JSON export of the signed-in user's entries (401 otherwise). |

## Configuration

`src/lib/supabase/env.ts` reads `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` and reports whether both are present. There is
no default project and no shared key: each deployment brings its own Supabase
project. The database client, migrations and Row Level Security arrive in M01.
Walkthrough: [docs/setup/supabase.md](../setup/supabase.md).

## Checks

| Command                | Purpose                                       |
| ---------------------- | --------------------------------------------- |
| `npm run lint`         | ESLint                                        |
| `npm run typecheck`    | `tsc --noEmit`                                |
| `npm run test`         | Vitest: domain, AI draft and migration guards |
| `npm run format:check` | Prettier check                                |
| `npm run build`        | Production build                              |
| `npm run test:rls`     | Live cross-user isolation (needs a project)   |

CI runs lint, typecheck, format and build (`.github/workflows/ci.yml`). The
isolation test needs a real project, so it runs on demand, not in CI.

## Layering

Business rules, validation and data access are kept apart from presentation:

- `domain` — entity types and rules, no framework imports.

- `contracts` — Zod schemas for input and output, shared by server and client.

- `db` — Supabase client, queries, migrations.

- `ai` — provider adapter and AI services (M04).

These are directories inside `src` for now. See ADR 0001 for when to split them
into packages.
