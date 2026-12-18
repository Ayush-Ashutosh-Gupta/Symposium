# Symposium

**Learning across dimensions**

Symposium is a study space for students in grades 6-12 and university programs.
Each person sets their institute, class and syllabus at sign-up, and the app
adapts subjects and levels to match. It is a personal knowledge ecosystem: it
helps a person capture, understand, investigate and connect knowledge across
different dimensions. It is not only a note-taking app, a research app or a mind
map. It combines these into one connected knowledge environment built on four
entities: Observation, Self-Observation, Connection and Self-String.

## Features

- **AI study companion.** Symposium-AI drafts Stage 1 and Stage 2 content,
  tags, summaries and links from a title. Drafts land in the editor only and
  never overwrite saved content. Personal entries need AI consent in Profile
  plus confirmation in the editor.
- **Syllabus and subject setup.** Each account sets its institute, class and
  syllabus at sign-up. Subjects and levels adapt to that choice.
- **Observations web and Playground.** `/graph` shows your observations as a
  draggable canvas with links, orphans and hubs. `/playground` is a guest lab
  for notes, equations, checklists, AI drafts and focus sessions, all kept in
  this browser.
- **Focus timer with a settable duration.** Default 25 minutes. Set any custom
  duration in hours and minutes; the value is remembered like other settings.
  Reset returns it to 25 minutes. Real small dots fall through the hourglass
  neck and pile up as time passes.
- **Twelve theme presets.** Porcelain Light, Frost Glass, Sand Stone, Sepia
  Warm, Rose Quartz and Platinum Mono (light); Graphite Dark, Midnight Ink,
  Slate Teal, Deep Forest, Cobalt Dusk and Plum Velvet (dark). Each is a
  complete palette. Graphite Dark remains the default.
- **Background gradients.** Pick a flat background or one of three built-in
  gradients (Soft mesh, Diagonal, Radial glow). Mix your own from the colours
  already available, including custom hex, with a chosen angle. Gradients stay
  behind the glass and do not change text colour.
- **Liquid-glass interface.** Six interactive primitives: Notification Stack,
  Focus Hourglass, Liquid Tabs, Split Confirm, Live Download and Magnetic Save.
- **Dotted and grid backgrounds.** Choose between fine grid lines or even dots,
  both painted in theme colours. The colour mixer in Profile sets the colours
  and weights for each pattern, live.
- **Theme and gradient choices are saved per browser.** They apply before first
  paint and survive a reload.
- **Settings page.** Themes, backgrounds, gradients and the AI model live in
  Settings, placed just before Setup. Profile keeps profile data only.
- **Light and dark themes.** A quick switch in the top bar toggles between light
  and dark. Presets carry their own mode.
- **Per-user data isolation.** Every table uses Row Level Security keyed on the
  signed-in user. Cross-user reads, writes and deletes are refused and tested.

## Tech stack

| Layer         | Technology                                |
| ------------- | ----------------------------------------- |
| Framework     | Next.js 16 (App Router)                   |
| UI            | React 19, TypeScript (strict)             |
| Styling       | Tailwind CSS v4, shadcn/ui (Base UI)      |
| Data and auth | Supabase (PostgreSQL, Row Level Security) |
| Hosting       | Netlify (Next.js); OpenNext tooling kept  |
| Testing       | Vitest                                    |
| Validation    | Zod                                       |
| Quality       | ESLint, Prettier                          |

## Project structure

```
src/
├── app/                # App Router pages and route handlers
│   ├── (app)/          # Application shell pages
│   ├── (auth)/         # Sign in and sign up
│   └── api/            # Route handlers (ai/chat, ai/models, export)
├── components/         # Shared UI and feature screens
│   ├── canvas/         # Observations web
│   ├── guest/          # Guest mode provider and screens
│   ├── layout/         # App shell, header, footer, nav
│   ├── liquid-glass/   # Six glass primitives
│   ├── playground/     # Playground screen
│   ├── profile/        # Profile, theme and model pickers
│   ├── theme/          # Theme, pattern and colour mix pickers
│   └── ui/             # shadcn/ui components
├── config/             # Site identity and entity descriptors
├── hooks/              # Pointer tracking, spring values
├── lib/                # Domain, data access, auth, Supabase, AI, guest
└── proxy.ts            # Session refresh
supabase/
└── migrations/         # Identity, entities, Stage 2 and sessions
scripts/
├── patch-opennext.mjs  # OpenNext manifest patch
└── check-rls.mjs       # Cross-user isolation test
docs/                   # Architecture, decisions, setup
tests/                  # Vitest suites
```

## Environment variables

Set these by name only. Never commit real values.

| Variable                        | Scope       | Purpose                         |
| ------------------------------- | ----------- | ------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Public      | Supabase project URL            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public      | Supabase publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server only | Used by `npm run test:rls`      |
| `AI_KEYS`                       | Server only | Optional gateway keys (rotated) |
| `AI_URL`                        | Server only | Optional gateway base URL       |
| `AI_MODEL`                      | Server only | Optional primary model preset   |
| `AI_FALLBACK_MODELS`            | Server only | Optional fallback presets       |
| `AI_MAX_ATTEMPTS`               | Server only | Attempts per request (1-8)      |
| `AI_TIMEOUT_MS`                 | Server only | Per-attempt timeout (ms)        |
| `AI_TOTAL_BUDGET_MS`            | Server only | Whole-request deadline (ms)     |
| `AI_MAX_TOKENS`                 | Server only | Max tokens per reply (512-6000) |
| `AI_RATE_LIMIT_MAX`             | Server only | Requests per IP per window      |
| `AI_RATE_WINDOW_MS`             | Server only | Rate-limit window in ms         |
| `AI_DEBUG`                      | Server only | `1` for detailed gateway logs   |

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000. To use database features, connect your own Supabase
project: copy `.env.example` to `.env.local`, fill in the two public values,
apply the migrations in `supabase/migrations`, then open `/setup`.

## Usage

1. Sign up and complete setup: institute, class and syllabus.
2. Add an Observation from the dashboard. Symposium-AI can draft Stage 1 and
   Stage 2 content, tags, summaries and links from a title. Drafts appear in
   the editor only; review and save them yourself.
3. Use `/graph` to see the observations web with links, orphans and hubs.
4. Try `/playground` for guest notes, equations, checklists, AI drafts and
   focus sessions without an account.
5. Open Settings to choose a theme, background gradient, pattern and AI model
   preset. Profile stores your personal data and AI consent.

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

## Deployment

The app builds with Next.js 16.5.3 and deploys on Netlify using `netlify.toml`
(Node 22). Netlify requires Next.js 16.5.2 or later for its December 2026
security fixes, and `SECRETS_SCAN_OMIT_PATHS` skips only the server-side
`.env.local` file that can be included in an upload archive. OpenNext tooling
for Cloudflare Workers is also kept in the project.
`npm install` runs `scripts/patch-opennext.mjs` as a postinstall step; it disables
manifest value factoring in `@opennextjs/cloudflare`, which caused a runtime
`ReferenceError`. CI runs lint, typecheck, tests, format check and build on every
push.

## Performance

- One canvas and one animation frame loop render the focus dots. Drawing runs
  only while a session is running and pauses when the tab is hidden.
- The observations web writes pan, zoom and drag moves straight to the DOM
  during a gesture, then syncs state once on release.
- Animations respect `prefers-reduced-motion`.
- Glass surfaces avoid heavy live blur on weak devices.

## Mobile use

The layout is responsive with touch-sized targets. The observations web supports
drag, pan, pinch and wheel zoom. The focus timer and playground work on phone
sizes, and drawing pauses when the tab is hidden to save battery.

## Credits

AAG Studios - AAG AI Maniac Builder

See [LICENSE](LICENSE) for the full license text.
