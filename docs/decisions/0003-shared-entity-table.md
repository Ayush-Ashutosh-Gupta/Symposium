# ADR 0003 — One shared entity table, one personal workspace

- **Status:** Accepted
- **Date:** 2026-12-12
- **Milestone:** M01

## Context

The product plan sketched about twenty tables across identity, knowledge,
personal thinking, research, organization, personal workspace, AI and
administration. Four of those are the core entities: Observation,
Self-Observation, Connection and Self-String.

Before writing the schema we had to choose between two shapes:

1. **One table per entity type.** About twenty tables, each with its own
   columns, policies and migrations.
2. **One shared `entities` table with an `entity_type` column.** Four types in
   one table, with a type column and a shared set of columns.

The plan also left the workspace model open: "workspace functionality where
required".

## Decision

1. **One shared `public.entities` table.** Columns: `id`, `user_id`,
   `workspace_id`, `entity_type` (enum), `title`, `summary`, `content` (jsonb,
   empty by default), `created_at`, `updated_at`, `archived_at`.
2. **Type-specific structure arrives with the milestone that needs it.**
   Stage 2 protection (M03) adds its own column or table; graph and analysis
   fields (M05, M06) add theirs. Nothing is invented early.
3. **One personal workspace per user.** A trigger creates it at signup, and a
   partial unique index (`where is_default`) makes a second default workspace
   impossible. Sharing and multiple workspaces stay out until a milestone asks
   for them.
4. **Identity and knowledge are separate tables.** `profiles` and `workspaces`
   stay small and stable, so entity queries never load identity data.
5. **Every table enables Row Level Security in the same migration that creates
   it**, with policies keyed on `(select auth.uid())`. A structural test fails
   the build if a table ships without RLS or without a policy.

## Consequences

- Adding a type-specific field means a nullable column or a companion table,
  not a new entity table. Migrations stay small.
- A single table means every query must filter by `entity_type` for a
  workspace view. The index `(user_id, entity_type, created_at desc)` covers it.
- The `content` column is an extension point, not a dumping ground. Each
  milestone validates what it writes, and Stage 2 content must never share a
  row that an unauthorized select can reach.
- Cascading deletes are simple: deleting a user removes workspaces and
  entities through foreign keys.
- If the four types diverge heavily later, splitting a table is a migration, not
  a redesign. This ADR would then be replaced, not extended.

## Alternatives considered

- **Twenty tables at M01.** Rejected: it encodes guesses about content that M03
  and M05 have not defined, and it multiplies policy maintenance.
- **No workspace table, a single `user_id` on entities.** Rejected: the plan
  names a personal workspace, and M08 may add shared workspaces. A nullable
  workspace id would push a silent migration onto every query later.
- **JSONB-only document store.** Rejected: titles, types and timestamps need
  indexes, constraints and policies.
