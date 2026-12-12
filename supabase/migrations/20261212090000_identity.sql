-- 0001 — identity: profiles and workspaces.
--
-- One row per auth user in public.profiles, and one default personal workspace.
-- Both are created by a trigger on auth.users, so a signed-up user always has a
-- workspace before the first page renders.
--
-- Row Level Security is enabled in the same file that creates each table. A
-- table without RLS is a security defect, not a follow-up task.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Updated-at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- workspaces
--
-- The first version gives every user exactly one personal workspace. The
-- partial unique index makes that rule a database constraint, so a second
-- default workspace cannot be inserted by any client.
-- ---------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Personal workspace' check (char_length(name) between 1 and 80),
  is_default boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index workspaces_one_default_per_user
  on public.workspaces (user_id)
  where is_default;

create index workspaces_user_id_idx on public.workspaces (user_id);

alter table public.workspaces enable row level security;

create policy "workspaces_select_own"
  on public.workspaces for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "workspaces_insert_own"
  on public.workspaces for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "workspaces_update_own"
  on public.workspaces for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "workspaces_delete_own"
  on public.workspaces for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- New user bootstrap
--
-- Security definer: the trigger runs for auth.users inserts, which the client
-- cannot do directly. The search path is empty so every name is schema-qualified.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, 'member'), '@', 1)
    )
  );

  insert into public.workspaces (user_id, name, is_default)
  values (new.id, 'Personal workspace', true);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
