-- RESTORING LISTINGS: first run
--   alter table public.listings disable trigger trg_instagram_auto_post;
-- or every restored active listing is posted to Instagram. Enable it again after.
-- Example, one supplier's listings from a given day:
--   insert into public.listings
--   select r.* from backups.snapshots s,
--        jsonb_populate_recordset(null::public.listings, s.rows) r
--   where s.table_name = 'public.listings' and s.taken_on = '2027-01-01' and r.user_id = '<uuid>'
--   on conflict (id) do nothing;

-- Daily snapshot of the tables that cannot be recreated, kept for 14 days.
-- The Free plan has no restorable backups, and deleting one supplier once
-- cascaded to 56 listings that could not be recovered. This protects against
-- that kind of accident; it does not survive the loss of the whole project.
create extension if not exists pg_cron;

create schema if not exists backups;
revoke all on schema backups from public, anon, authenticated;

create table if not exists backups.snapshots (
  taken_on   date        not null default current_date,
  table_name text        not null,
  row_count  integer     not null,
  rows       jsonb       not null,
  created_at timestamptz not null default now(),
  primary key (taken_on, table_name)
);
alter table backups.snapshots enable row level security;
revoke all on backups.snapshots from public, anon, authenticated;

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
                           'public.site_settings', 'public.feedback']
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
revoke all on function backups.take_snapshot() from public, anon, authenticated;

-- 23:30 UTC = 03:30 in Baku.
select cron.schedule('daily-snapshot', '30 23 * * *', 'select backups.take_snapshot()');

select backups.take_snapshot();
