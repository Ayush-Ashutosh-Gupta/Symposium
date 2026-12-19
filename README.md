# Symposium

**Learning across dimensions**

Symposium is a personal knowledge ecosystem for deep, connected study. It brings formal knowledge, personal thinking, analytical relationships and personal interpretations into one calm workspace. Instead of trapping notes in separate lists, Symposium helps a learner capture an idea, investigate it, connect it to other ideas and develop a point of view over time.

The product is built around four core entities:

- **Observation**: formal knowledge to understand and develop, such as quantum entanglement, neural networks or thermodynamics.
- **Self-Observation**: the learner's own thinking, including questions, theories, intuitions and unfinished thoughts.
- **Connection**: a first-class analytical relationship between Observations, with its own workspace, sources and reveal state.
- **Self-String**: a personal relationship between ideas, recorded in the learner's own interpretation.

Personal thinking works without AI and is private by default. AI is optional, clearly named **Symposium-AI**, and never silently overwrites saved work.

A native Android app lives in the `app` branch.

## Who it is for

Symposium is designed for students in grades 6 to 12, university students and self-directed learners who want to understand a subject deeply rather than only collect notes. It supports a full study loop: capture what you know, explore the intuitive side of a topic, reveal the deeper record when ready, compare your understanding and connect ideas across subjects.

The workspace adapts to the learner. Each account can set an institute, class and syllabus, and the app uses that context to shape subjects and levels.

## Key features

### Observations with Stage 1 and hidden Stage 2

An Observation is a complete study space with two learning stages.

- **Stage 1: heuristic understanding.** A friendly entry point with an intuitive introduction, a central problem or question, a conceptual hook, investigative questions, initial understanding and reasons to investigate further.
- **Stage 2: deep understanding.** A detailed explanation with principles, mechanisms, history, mathematics, applications, examples, related concepts, further questions and sources.

Stage 2 is protected by the server. It is stored separately, never sent to the browser before the reveal and hidden from list payloads. Revealing Stage 2 is a deliberate action for one Observation and is remembered until the learner hides it again. Saving an Observation never reveals Stage 2.

A whole Observation can be drafted in one step from a title. Symposium-AI can suggest Stage 1 and Stage 2 content, tags, a summary, a related Self-String and related entries the learner already owns. Drafts land in the editor only. The learner reviews and saves them, and generated content never replaces saved work.

After the reveal, a comparison area lets the learner write their own answer or compare their Stage 2 answer with the record. It scores closeness and efficiency, shows what was right, what was close and what was missing, and supports each point with the learner's own words. Monochrome diagrams make the result readable at phone and desktop sizes.

### Historical guide on the left

Inside any Observation that has been saved at least once, a circular quill control opens a guide written in the voice of a real historical figure connected to the topic. The figure is chosen locally from the Observation title and note, with Aristotle as a calm fallback.

Before the reveal, the guide gives short mid-research feedback after saves, edits, notes and attachments. It points out what is on track, what deserves a deeper question and a hint for the next step. It does not reveal hidden Stage 2 content or the final answer. Prompts use only the learner's saved work, and a leak guard rejects replies that copy hidden text.

After the reveal, the guide provides a full review: what the learner got right, where they were close, where they differ, a closeness score, an efficiency score and a verdict in character. The review is saved on the Observation and can be reopened later. Hidden reviews are removed from page payloads while Stage 2 is still hidden.

### Helper chat on the right

A circular glass chat control sits at the bottom right of every page. On wide desktop screens it opens a slim panel in the right margin. On narrower screens it opens as a drawer. The panel supports bubbles, an input box, send button, Enter to send, streaming replies, loading and error states with retry, automatic scroll to the newest message and a close control. The conversation stays in memory while the page stays open.

### Symposium-AI

Symposium-AI is the single AI identity shown throughout the product. It is keyless and anonymous by default, so the app works without AI provider keys or extra AI configuration. Browser requests go to same-origin server routes, and provider, endpoint and model details stay on the server and never appear in replies or logs.

Symposium-AI is used for Observation drafts, Stage 2, comparisons, helper chat and the historical guide. Calls have bounded retries and a whole-request deadline. A streaming request that receives no data for about 20 seconds is treated as stalled and retried, while a reply that keeps streaming gets time to finish. If every attempt fails, the learner gets one plain message and the app keeps working without AI.

### Twelve themes

Every theme is a complete palette covering surfaces, glass, borders, text, graph colours and shadows.

**Light themes**

- Porcelain Light
- Frost Glass
- Sand Stone
- Sepia Warm
- Rose Quartz
- Platinum Mono

**Dark themes**

- Graphite Dark (default)
- Midnight Ink
- Slate Teal
- Deep Forest
- Cobalt Dusk
- Plum Velvet

The quick switch in the top bar toggles between light and dark. Theme choices are saved per browser and applied before first paint to avoid a flash of the wrong palette.

### Grid lens, dots and strings backgrounds

The background can use one of three patterns, painted in theme colours:

- **Grid**: fine lines with a smooth lens field. Grid points near the pointer bend toward it, then ease back to their original place with no hard edge.
- **Dotted**: an even dot field that responds to pointer movement.
- **Strings**: slowly drifting dots. Dots near the pointer draw fine threads to it, and the threads fade smoothly at the edge of the pointer radius.

An optional gradient layer sits behind the glass and the pattern: Flat, Soft mesh, Diagonal, Radial glow or a custom colour mix. Custom gradients support several colours, an angle and hex values. The colour mixer controls pattern colours and weights. All appearance choices are saved in the browser.

### Knowledge web, graphs and Playground

`/graph` and `/playground` show the learner's entries as a draggable, zoomable web. The web is built from real links and Connection membership, with edge explanations, orphan detection and hub detection. A node inspector shows details for the selected entry, and a text list gives an accessible alternative. Links require real shared ground, such as a shared tag, term, source, Connection membership or a reason written by the learner. Every link stores a plain explanation of what the two entries share.

The Playground also works as a guest lab for notes, equations, checklists, AI drafts and focus sessions without an account. Guest data stays in the browser and never mixes with account data.

The web view uses a cached canvas layer and a small animation loop so strands remain smooth during drag, pan, pinch and wheel zoom. Drawing pauses when the tab is hidden and respects reduced-motion settings.

### Notebook, focus timer and attachments

Each entry has a notebook for research notes, notes, equations and a checklist. Text boxes grow as the learner types, scroll only after a sensible maximum and never clip content.

The Focus Hourglass defaults to 25 minutes and accepts any custom duration in hours and minutes. Small dots fall through the hourglass neck and pile up as time passes. The timer and drawing pause when the tab is hidden.

Entries accept documents, images and audio, including voice notes recorded in the browser. Account mode stores files in a private storage bucket with row-level access rules. Guest mode stores them in the browser so they survive a reload. Text read from a document can support links and can be sent to Symposium-AI as the learner's own material.

### Guest mode and account mode

Guest mode provides capture, notebook, Stage 1 and Stage 2, graph, profile settings, import and export with no account and no database configuration. Guest data is stored in this browser.

Account mode adds a database-backed workspace with authentication, private attachments and cross-device access. Every user-owned table uses Row Level Security keyed to the signed-in user. Server actions and route handlers validate input and verify the session again on the server.

### Liquid-glass interface

Surfaces use a consistent glass system with lit edges, soft highlights and readable contrast. Six interactive glass primitives appear inside real screens: Notification Stack, Focus Hourglass, Liquid Tabs, Split Confirm, Live Download and Magnetic Save. Motion comes from pointer physics, spring values and CSS transitions, and every animation respects `prefers-reduced-motion`.

## Tech stack

| Layer         | Technology                                                |
| ------------- | --------------------------------------------------------- |
| Framework     | Next.js 16 (App Router), React 19                         |
| Language      | TypeScript in strict mode                                 |
| Styling       | Tailwind CSS v4, shadcn/ui with Base UI primitives        |
| Data and auth | Supabase (PostgreSQL, Row Level Security, Storage)        |
| Validation    | Zod schemas shared by server and client                   |
| Testing       | Vitest                                                    |
| Quality       | ESLint, Prettier, TypeScript type check, production build |

## Project structure

```text
src/
├── app/                    # App Router pages and route handlers
│   ├── (app)/              # Signed-in and guest application pages
│   ├── (auth)/             # Sign in and sign up
│   └── api/                # AI chat, AI streaming, model list and export
├── components/
│   ├── assistant/          # Right-side helper chat
│   ├── auth/               # Authentication forms
│   ├── brand/              # Brand and studio marks
│   ├── canvas/             # Knowledge web and Playground screen
│   ├── experience/         # Ambient backgrounds, loading sequence, device sync
│   ├── guest/              # Guest provider and guest screens
│   ├── home/               # Home status panels
│   ├── layout/             # App shell, header, footer and navigation
│   ├── liquid-glass/       # Six interactive glass primitives
│   ├── playground/         # Playground-specific screens
│   ├── profile/            # Profile and model pickers
│   ├── settings/           # Theme, background, gradient and AI settings
│   ├── theme/              # Theme, pattern, gradient and colour mix controls
│   ├── ui/                 # Shared UI primitives
│   └── workspace/          # Observation workspace, guide, editor, Stage 2,
│                           # notes, attachments, comparison, import and export
├── config/                 # Site identity and entity descriptors
├── hooks/                  # Pointer tracking and spring values
├── lib/
│   ├── ai/                 # Symposium-AI server gateway, schemas and catalog
│   ├── assistant/          # Chat state and streaming request helper
│   ├── auth/               # Session checks
│   ├── canvas/             # Web layout, model and web view logic
│   ├── entities/           # Content schemas, domain rules, graph and comparison
│   ├── guest/              # Browser store and guest data adapter
│   ├── guide/              # Historical personas, prompts, safety guard and review
│   ├── supabase/           # Browser and server database clients
│   └── theme/              # Presets, patterns, gradients, grid lens and strings
└── proxy.ts                # Session refresh and early redirects
supabase/
└── migrations/             # Identity, entities, Stage 2, links and attachments
scripts/                    # Build patch and cross-user isolation check
docs/                       # Architecture notes, decisions and setup guides
tests/                      # Vitest suites
```

## Getting started

### Requirements

- Node.js 22
- npm
- A Supabase project for account features, or no database setup to use guest mode

### Install and run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Guest mode works without environment values. To use account features, connect your own Supabase project as described below.

### Connect a Supabase project

1. Create a project in the Supabase dashboard.
2. Copy the project URL and the publishable (anon) key from the project API settings.
3. Copy `.env.example` to `.env.local` and fill in the two public values.
4. Apply the migrations in `supabase/migrations` in timestamp order, using the SQL editor or the Supabase CLI.
5. Restart the development server and open `/setup` to confirm the configuration.
6. Create an account at `/sign-up`. A database trigger adds a profile and one personal workspace.

The full walkthrough is in [docs/setup/supabase.md](docs/setup/supabase.md).

The service role key is needed only for `npm run test:rls`. It bypasses Row Level Security and must stay server-side. Never place it in a `NEXT_PUBLIC_` variable, client code, a log or a commit.

## Environment variables

Set values in `.env.local` for local development or in your host's environment settings for deployment. This table lists variable names and purposes only. Never commit real values.

| Variable                        | Scope       | Purpose                                                             |
| ------------------------------- | ----------- | ------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Public      | Supabase project URL                                                |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public      | Supabase publishable (anon) key, protected by Row Level Security    |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server only | Used only by `npm run test:rls` to create and remove test accounts  |
| `AI_KEYS`                       | Server only | Optional comma-separated gateway keys for rotation                  |
| `AI_URL`                        | Server only | Optional gateway base URL                                           |
| `AI_MODEL`                      | Server only | Optional primary Symposium-AI preset                                |
| `AI_FALLBACK_MODELS`            | Server only | Optional comma-separated fallback presets, tried in order           |
| `AI_MAX_ATTEMPTS`               | Server only | Attempts per request, 1 to 8 (default 4)                            |
| `AI_TIMEOUT_MS`                 | Server only | Idle stall timeout per attempt in ms, 3000 to 30000 (default 20000) |
| `AI_TOTAL_BUDGET_MS`            | Server only | Whole-request deadline in ms, 5000 to 55000 (default 50000)         |
| `AI_MAX_TOKENS`                 | Server only | Maximum tokens per reply, 512 to 6000 (default 3000)                |
| `AI_RATE_LIMIT_MAX`             | Server only | Requests per client IP per window (default 40)                      |
| `AI_RATE_WINDOW_MS`             | Server only | Rate-limit window in ms, 10000 to 3600000 (default 60000)           |
| `AI_DEBUG`                      | Server only | Set to `1` for detailed gateway event logs                          |

The two `NEXT_PUBLIC_` values are public by design. The publishable key identifies the project but does not grant access to other users' rows. Symposium-AI works without any `AI_*` values. When `AI_KEYS` is set, keys rotate and a key that fails with a rate limit or server error cools down while another key is tried.

## Running and building

| Command                | What it does                                  |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | Start the development server on port 3000     |
| `npm run build`        | Create the production build                   |
| `npm run start`        | Run the production build                      |
| `npm run lint`         | Run ESLint                                    |
| `npm run typecheck`    | Run the TypeScript check without output files |
| `npm run format`       | Format the repository with Prettier           |
| `npm run format:check` | Check formatting without writing changes      |
| `npm run test`         | Run the Vitest suites                         |
| `npm run test:rls`     | Run the live cross-user isolation check       |

The production build is a standard Next.js application and runs on Node.js 22. The repository includes a deployment configuration with the required Node version and server-side secret-scan exceptions for `.env.local`.

## Testing

The test suite uses Vitest and covers domain rules, content validation, AI gateway parsing and streaming, chat state and request retries, the historical guide, theme contrast, background patterns, grid lens maths, string threads, canvas layout, web view rendering, guest storage, attachments, comparisons and migration structure.

```bash
npm run lint
npm run typecheck
npm run test
npm run format:check
npm run build
```

`npm run test:rls` runs against a live Supabase project. It creates two temporary accounts, writes an entry as one user and proves that the other user cannot read it, delete it, read the first user's profile or write rows for that user. Put `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` only on a trusted machine to run it. The script removes both temporary accounts when it ends.

Continuous integration runs lint, type check, tests, format check and production build for pushes and pull requests.

## Privacy and safety

- Row Level Security is enabled on every user-owned table.
- Stage 2 content is authorized on the server per Observation and removed from payloads before the reveal.
- The historical guide uses only the learner's saved work before the reveal and rejects replies that leak hidden Stage 2 text.
- Personal entries need AI consent in Profile and confirmation in the editor before they are sent to Symposium-AI.
- Generated content is validated before display or save and never overwrites saved content without review.
- Guest data stays in the browser and is separate from account data.
- Provider, endpoint, key and model details stay on the server and are never shown in the interface.

## Credits

AAG Studios - AAG AI Maniac Builder

See [LICENSE](LICENSE) for the full license text.
