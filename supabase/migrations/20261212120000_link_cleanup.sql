-- Link cleanup (ADR 0008): remove guessed links, keep real ones.
--
-- Old AI links were stored with an empty note (no explanation of what the
-- two entries share). This migration:
--   1. drops every link that has no note (the guessed ones), and
--   2. drops every link whose target is not a real row in this table.
-- Links the user made or kept by hand carry a note and survive untouched.
-- Member lists of Connections are kept only when every member still exists.
--
-- Run this once in the SQL editor of the user's own Supabase project (or
-- with `npx supabase db push`). It is safe to run more than once.

-- 1. Remove links with no note, or pointing at a missing entry.
update public.entities as e
set content = e.content || jsonb_build_object(
  'links',
  coalesce(
    (
      select jsonb_agg(link)
      from jsonb_array_elements(coalesce(e.content -> 'links', '[]'::jsonb)) as link
      where coalesce(link ->> 'note', '') <> ''
        and exists (
          select 1
          from public.entities as t
          where t.id = (link ->> 'targetId')::uuid
            and t.user_id = e.user_id
        )
    ),
    '[]'::jsonb
  )
)
where e.content ? 'links'
  and jsonb_typeof(e.content -> 'links') = 'array'
  and exists (
    select 1
    from jsonb_array_elements(e.content -> 'links') as link
    where coalesce(link ->> 'note', '') = ''
       or not exists (
         select 1
         from public.entities as t
         where t.id = (link ->> 'targetId')::uuid
           and t.user_id = e.user_id
       )
  );

-- 2. Keep only real members in Connections.
update public.entities as e
set content = e.content || jsonb_build_object(
  'memberIds',
  coalesce(
    (
      select jsonb_agg(member_id)
      from jsonb_array_elements_text(coalesce(e.content -> 'memberIds', '[]'::jsonb)) as member_id
      where exists (
        select 1
        from public.entities as t
        where t.id = member_id::uuid
          and t.user_id = e.user_id
          and t.entity_type = 'observation'
      )
    ),
    '[]'::jsonb
  )
)
where e.entity_type = 'connection'
  and e.content ? 'memberIds'
  and jsonb_typeof(e.content -> 'memberIds') = 'array'
  and exists (
    select 1
    from jsonb_array_elements_text(e.content -> 'memberIds') as member_id
    where not exists (
      select 1
      from public.entities as t
      where t.id = member_id::uuid
        and t.user_id = e.user_id
        and t.entity_type = 'observation'
    )
  );

-- 3. Remove stored empty Stage 2 bodies (defence in depth beside the app
--    guard: an empty explanation is not a deep stage). Rows that lose their
--    Stage 2 also lose the reveal stamp, so nothing shows an empty body.
update public.entities
set stage2_content = null, revealed_at = null
where stage2_content is not null
  and coalesce(stage2_content ->> 'explanation', '') = '';
