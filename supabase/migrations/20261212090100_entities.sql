-- 0002 — knowledge entities: one shared table with a type column.
--
-- Decision (ADR 0003): the four entities share one table and differ by
-- `entity_type`. They share persistence today; they differ in workspace,
-- authorization and content rules, which arrive with M02 and M03.
--
-- Type-specific payloads are not invented here. `content` starts empty and each
-- milestone adds a validated shape for the types it implements. Stage 2
-- protection (M03) will add its own column or table; it must never be reachable
-- by an unauthorized select.

create type public.entity_type as enum (
  'observation',
  'self_observation',
  'connection',
  'self_string'
);

create table public.entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  entity_type public.entity_type not null,
  title text not null check (char_length(title) between 1 and 160),
  summary text check (summary is null or char_length(summary) <= 2000),
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index entities_user_type_created_idx
  on public.entities (user_id, entity_type, created_at desc);

create index entities_workspace_id_idx on public.entities (workspace_id);

alter table public.entities enable row level security;

-- Reads and writes are limited to the owner. The workspace clause makes sure a
-- row cannot point at somebody else's workspace, even if the user id matches.
create policy "entities_select_own"
  on public.entities for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "entities_insert_own"
  on public.entities for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_id
        and w.user_id = (select auth.uid())
    )
  );

create policy "entities_update_own"
  on public.entities for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_id
        and w.user_id = (select auth.uid())
    )
  );

create policy "entities_delete_own"
  on public.entities for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger entities_set_updated_at
  before update on public.entities
  for each row execute function public.set_updated_at();
