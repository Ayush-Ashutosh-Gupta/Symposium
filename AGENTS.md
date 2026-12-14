# Agent and contributor rules

These rules apply to every change in this repository, whoever or whatever makes it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Product principles

1. Four entities, each with a persistent ID and its own workspace: Observation,
   Self-Observation, Connection, Self-String.
2. A Connection is a first-class entity, not a graph edge.
3. Personal thinking works without AI and is private by default.
4. AI is optional and never receives personal content without explicit consent.
5. Stage 2 content is authorized on the backend, per entity.
6. Generated content never silently overwrites user content.
7. The database is the source of truth.

## Development rules

- Read the existing code before you change it. Understand the current
  architecture before you add architecture.
- One milestone at a time. Do not start the next milestone before the current one
  passes its acceptance criteria and `DEVELOPMENT_LOG.md` is updated.
- Do not skip requirements, and do not use placeholder code for a feature that is
  meant to be complete. Mock data is allowed only in tests and explicit
  prototypes.
- Implement loading, empty, success and error states.
- Validate input on the server. Enforce authorization on the server.
- Write tests for important behavior, and security tests for security behavior.
- Do not put secrets in client code or logs.
- Explain a technology change and get approval before you make it.
- State only what you verified. "It builds" is not "it works".

## Code conventions

- TypeScript strict mode. No `any` without a comment that gives the reason.
- Server Components by default. Add `"use client"` only where interaction needs it.
- Use the `@/*` alias for imports inside `src`.
- Use shadcn/ui components in `src/components/ui` before writing new primitives.
- Use design tokens (`bg-entity-observation`, `text-muted-foreground`, …) instead
  of hard-coded colors. The palette is monochrome: no new hue, no new accent
  color, no gradients outside the neutral family. See ADR 0002.
- Build surfaces from the glass system (`.glass`, `.glass-raised`,
  `.glass-quiet`, `.glass-spec`), not from ad-hoc `bg-*` panels.
- Motion comes from `useSpringValue`, pointer physics or the content itself.
  Every animation must respect `prefers-reduced-motion`.
- Product copy may never claim a feature is live before it is built.
- Keep business logic out of components. Put domain rules in a `domain`-style
  module, validation in a schema (Zod) and data access in a separate module.

## Security requirements

- Row Level Security on every user-owned table.
- Stage 2 content never appears in an API response, serialized prop or page
  payload before the reveal is authorized.
- Cross-user access must be tested against the database, not only the UI.
- Admin actions are authorized on the backend and audited.

## AI requirements

- The AI is Symposium-AI only, called from the server (ADR 0011). Keys come from `AI_KEYS`; the endpoint is `AI_URL`; the model is `AI_MODEL`. Do not add another provider.
- Do not invent endpoints, models or key requirements. Read the provider
  documentation, verify with a small request, then document it.
- Validate AI output before saving it. Never fabricate sources or citations.

## Checks

Every change must pass:

```bash
npm run lint
npm run typecheck
npm run format:check
npm run build
```
