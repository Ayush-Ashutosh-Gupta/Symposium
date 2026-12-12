-- 0003 — Stage 2 protection (M03), profile settings (M08), study sessions (M10).
--
-- Stage 2 deep understanding lives in its own column, never selected by list
-- queries. The application returns it only from the explicit reveal action,
-- after the session user is verified as the owner (ADR 0004). The column is
-- still the owner's own data, so Row Level Security on the table applies.

alter table public.entities
  add column stage2_content jsonb,
  add column revealed_at timestamptz;

alter table public.profiles
  add column settings jsonb not null default '{}'::jsonb;

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  entity_id uuid references public.entities (id) on delete set null,
  seconds integer not null check (seconds between 1 and 86400),
  created_at timestamptz not null default now()
);

create index study_sessions_user_created_idx
  on public.study_sessions (user_id, created_at desc);

alter table public.study_sessions enable row level security;

create policy "study_sessions_select_own"
  on public.study_sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "study_sessions_insert_own"
  on public.study_sessions for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_id
        and w.user_id = (select auth.uid())
    )
  );

create policy "study_sessions_delete_own"
  on public.study_sessions for delete
  to authenticated
  using ((select auth.uid()) = user_id);
