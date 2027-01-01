-- Adds view and contact-click history to the daily snapshot: deleting a listing
-- cascades to both, so a restored supplier would otherwise come back with zero views.
--
-- RESTORING ONE DELETED SUPPLIER (rehearsed on copies on 2027-01-01: 152 listings
-- and 124 messages came back identical). Run in one transaction, in this order:
--   alter table public.listings disable trigger trg_instagram_auto_post;
--   1. auth.users     the login must exist first with the SAME id. Its password is
--                     not in the snapshot, so the supplier resets it. Not rehearsed.
--   2. profiles       a new login creates an empty profile; update it from the snapshot.
--   3. listings       insert ... on conflict (id) do nothing
--   4. messages       only where both sender and receiver still exist
--   5. listing_views, phone_clicks, favorites
--   alter table public.listings enable trigger trg_instagram_auto_post;
-- Each step reads jsonb_populate_recordset(null::public.<table>, s.rows) from
-- backups.snapshots s, filtered by table_name and taken_on.

create or replace function backups.take_snapshot()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
begin
  foreach t in array array['public.profiles', 'public.listings', 'public.categories',
                           'public.subcategories', 'public.messages', 'public.favorites',
                           'public.site_settings', 'public.feedback',
                           'public.listing_views', 'public.phone_clicks']
  loop
    execute format(
      'insert into backups.snapshots (table_name, row_count, rows)
       select %L, count(*), coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from %s x
       on conflict (taken_on, table_name) do update
         set rows = excluded.rows, row_count = excluded.row_count, created_at = now()',
      t, t);
  end loop;

  -- Login identities, without password hashes or tokens.
  insert into backups.snapshots (table_name, row_count, rows)
  select 'auth.users', count(*), coalesce(jsonb_agg(jsonb_build_object(
           'id', u.id, 'email', u.email, 'created_at', u.created_at,
           'email_confirmed_at', u.email_confirmed_at, 'raw_user_meta_data', u.raw_user_meta_data)), '[]'::jsonb)
  from auth.users u
  on conflict (taken_on, table_name) do update
    set rows = excluded.rows, row_count = excluded.row_count, created_at = now();

  delete from backups.snapshots where taken_on < current_date - 14;
end;
$$;

select backups.take_snapshot();
