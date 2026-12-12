-- 0009 — attachments (ADR 0009).
--
-- One private Storage bucket, `attachments`. Every object lives under
-- `<user_id>/<entity_id>/<file_id>-<name>`. Policies on storage.objects
-- check the first path part against auth.uid(), so a user can only ever
-- read, write or delete their own files. Attachment metadata (name, type,
-- size, extracted text) sits in entities.content, which already has RLS.
--
-- The comparison (ADR 0010) needs no new column: it lives inside
-- entities.stage2_content next to Stage 2, hidden with it.

insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', false)
on conflict (id) do nothing;

-- Read your own files only.
create policy "attachments_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Upload into your own folder only.
create policy "attachments_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Replace your own files only.
create policy "attachments_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Delete your own files only.
create policy "attachments_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
