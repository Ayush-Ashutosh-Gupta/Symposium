# Symposium — Learning Across Dimensions

Symposium is a personal knowledge ecosystem. It helps a person capture, understand,
investigate and connect knowledge across different dimensions.

It is not only a note-taking app, a research app or a mind map. It combines these
into one connected knowledge environment built on four entities:

| Entity               | Purpose                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Observation**      | Formal knowledge to understand and develop. Stage 1 gives a heuristic introduction. Stage 2 gives the deep investigation. |
| **Self-Observation** | Your own thinking: ideas, questions, theories, intuitions. Works without AI and stays private by default.                 |
| **Connection**       | A first-class analytical relationship between Observations, with its own workspace and reveal state.                      |
| **Self-String**      | A personal relationship between ideas, as you interpret it.                                                               |

## Status

Milestone **M00 — Project foundation** is complete, and **M01 — Database and
authentication** is in place: a shared entity schema, Row Level Security, email
and password accounts, and a personal workspace at `/workspace`.

The repository holds a Next.js application with a monochrome liquid-glass design
system, a first-load sequence and six interactive glass primitives at `/ui`.

All milestones M00-M10 are built. Each one is logged in `DEVELOPMENT_LOG.md`;
the plan lives in `PRODUCT_REQUIREMENTS.md`.

What you can do:

- Capture and edit all four entities in `/workspace`; open any entry for its
  full editor, links, tags, sources and notebook.
- Read Stage 1 in the editor; reveal Stage 2 only through the protected
  reveal action (per entry, recorded, hideable).
- Draft Stage 1, Stage 2 and text expansions with the app's server-side AI.
  Drafts land in the editor only. Personal entries need your AI
  consent in `/profile` plus a confirmation in the editor.
- See your knowledge graph at `/graph`, built only from your own links.
- Keep notes, equations and a checklist on every entry.
- Set your profile and workspace name at `/profile`; study time is logged
  from focus sessions.
- Export everything as JSON, or import your own export back.

The app still runs with no database values: protected screens show the setup
state instead of crashing.

## Requirements

- Node.js 22 or newer
- npm 10 or newer

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000.

### Connect your own Supabase project

There is no shared database. Each deployment uses its own Supabase project:

1. Create a project at <https://supabase.com/dashboard>.
2. Copy **Project URL** and the **publishable (anon) key** from Project Settings →
   API.
3. Run `cp .env.example .env.local` and paste both values.
4. Restart the development server.
5. Apply the three migrations in `supabase/migrations` (dashboard SQL editor, or
   `npx supabase db push`).
6. Open <http://localhost:3000/setup> and check that the status reads
   **Configured**.
7. Create an account at `/sign-up`.

The full walkthrough, including the security rules, is in
[docs/setup/supabase.md](docs/setup/supabase.md). The app runs without Supabase;
only the database features wait for it. M00 checks configuration only, M01 adds
the client, tables and Row Level Security.

## Scripts

| Script                 | What it does                             |
| ---------------------- | ---------------------------------------- |
| `npm run dev`          | Start the development server             |
| `npm run build`        | Production build                         |
| `npm run start`        | Run the production build                 |
| `npm run lint`         | ESLint                                   |
| `npm run typecheck`    | TypeScript check, no output files        |
| `npm run test`         | Unit and migration-structure tests       |
| `npm run test:rls`     | Cross-user isolation test (live project) |
| `npm run format`       | Format with Prettier                     |
| `npm run format:check` | Check formatting without writing         |

## Architecture

- **Next.js 16** App Router, **React 19**, **TypeScript** (strict).
- **Tailwind CSS v4** with shadcn/ui components (Base UI primitives).
- **Design system:** monochrome and dark by default, glass surfaces (`.glass`,
  `.glass-raised`, `.glass-quiet`), pointer-tracked specular light, spring motion.
  See [ADR 0002](docs/decisions/0002-monochrome-liquid-glass.md).
- Presentation and product constants start in `src/config`, shared UI in
  `src/components`.

```
src/
├── app/
│   ├── (app)/           # Pages that use the application shell
│   │   ├── page.tsx     # Home: hero, entities, primitives, status
│   │   ├── ui/          # Interface lab: the six glass primitives
│   │   └── setup/       # Supabase setup walkthrough and status
│   ├── globals.css      # Tailwind, shadcn tokens, glass system, motion
│   └── layout.tsx       # Root layout, metadata, ambient light, boot sequence
├── components/
│   ├── experience/      # First-load sequence, ambient background
│   ├── layout/          # AppShell, glass header, footer, nav
│   ├── liquid-glass/    # Notification Stack, Focus Hourglass, Liquid Tabs,
│   │                    # Split Confirm, Live Download, Magnetic Save
│   ├── setup/           # Setup helpers (copy button)
│   └── ui/              # shadcn/ui components
├── config/              # Site identity, entity tones, nav, primitives
├── hooks/               # Pointer tracking, spring values
└── lib/                 # Utilities (cn), Supabase environment check
docs/
├── architecture/        # How the system is built
├── decisions/           # Architecture decision records
└── setup/               # Supabase walkthrough
docker, CI and other tooling arrive with the milestones that need them
.github/workflows/ci.yml # Lint, typecheck, format and build on every push
```

More detail: [docs/architecture/overview.md](docs/architecture/overview.md).

## Documentation

- [AGENTS.md](AGENTS.md) — rules for anyone (human or AI) changing this code
- [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) — product vision, entities, milestones
- [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) — milestone history and decisions
- [docs/decisions](docs/decisions) — architecture decision records
- [docs/setup/supabase.md](docs/setup/supabase.md) — connect your own Supabase project

## Security and privacy rules

These are product requirements, not preferences:

1. Stage 2 content is protected by the backend. It must never be sent to a
   browser that is not authorized to see it.
2. Personal thinking (Self-Observations, Self-Strings, notes) is never sent to an
   AI service without explicit user consent.
3. The database is the source of truth for authorization. Frontend checks are
   for experience only.

## Hosted setup (Netlify)

On Netlify, set the five server variables `LiteRouter_1`, `LiteRouter_2`,
`LiteRouter_3`, `LiteRouter_4` and `LiteRouter_5` as site environment variables
before you deploy, so the hosted build can make AI drafts.

## Credits

AAG Studios - AAG AI Maniac Builder
