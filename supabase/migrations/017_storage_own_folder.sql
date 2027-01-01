-- ============================================================
-- HorecaHub.az — Storage: write only inside your own folder
--
-- The live `listings` bucket allowed any signed-in user to overwrite any
-- listing photo, and anonymous visitors to upload under instagram/.
-- 004_storage_policies.sql describes the intended rules but was never
-- applied. Every client upload already uses a `{auth.uid()}/…` path, so
-- the site keeps working. Public reads are unchanged.
-- ============================================================
begin;

drop policy if exists "Anon upload instagram generated assets" on storage.objects;
drop policy if exists "Authenticated upload listings images"   on storage.objects;
drop policy if exists "Users can update own files"             on storage.objects;
drop policy if exists "Users can upload own avatar"            on storage.objects;

drop policy if exists "listings_own_folder_insert" on storage.objects;
create policy "listings_own_folder_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "listings_own_folder_update" on storage.objects;
create policy "listings_own_folder_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'listings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'listings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Same limits the site already enforces in the browser (5 MB, three formats).
update storage.buckets
set file_size_limit    = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'listings';

commit;
