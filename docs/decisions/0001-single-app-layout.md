# ADR 0001 — One application at the repository root

Date: 2026-12-12
Status: accepted
Milestone: M00

## Context

The master plan proposes a monorepo with `apps/web`, `apps/worker` and packages
for `domain`, `contracts`, `db`, `ai` and `config`. It also says the structure may
be adjusted for a clear technical reason, and that empty folders and abstractions
should be avoided.

At M00 there is one deployable unit: the Next.js application. The worker, the
database package and the AI package do not exist yet.

## Decision

Put the Next.js application at the repository root with a `src/` directory. Keep
the intended module boundaries as directories inside `src` (`config`, `lib`,
later `domain`, `contracts`, `db`, `ai`).

Move to a workspace monorepo only when there is a second deployable (for example
the background worker), or when code must be shared with something outside the
web app.

## Alternatives

- **npm workspaces monorepo now.** Matches the plan literally, but creates empty
  packages, a root toolchain plus an app toolchain, and slower installs for no
  present benefit.
- **Separate backend service.** Rejected: the plan asks for a modular monolith.

## Consequences

- Faster installs and builds, one lint and TypeScript configuration, fewer moving
  parts during early milestones.
- The planned package split is a later refactor. It stays cheap if module imports
  go through `@/` aliases and modules do not import each other's internals.
- Revisit at M02 (graph) if the worker becomes necessary, or earlier if shared
  types must be published outside the app.
