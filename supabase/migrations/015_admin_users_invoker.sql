-- HorecaHub.az 015: admin_users view without a SECURITY DEFINER view; close profile delete+reinsert self-promotion.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.admin_users_rows()
returns table (
  id uuid,
  full_name text,
  company_name text,
  phone text,
  phone2 text,
  city text,
  account_type text,
  supplier_status text,
  supplier_categories text[],
  supplier_requested_at timestamptz,
  supplier_reject_reason text,
  is_blocked boolean,
  is_admin boolean,
  created_at timestamp,
  email text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.company_name, p.phone, p.phone2, p.city,
         p.account_type, p.supplier_status, p.supplier_categories,
         p.supplier_requested_at, p.supplier_reject_reason,
         p.is_blocked, p.is_admin, p.created_at, u.email::text
  from public.profiles p
  left join auth.users u on u.id = p.id
  where exists (
    select 1 from public.profiles a
    where a.id = (select auth.uid()) and a.is_admin = true
  );
$$;

revoke all on function private.admin_users_rows() from public, anon;
grant execute on function private.admin_users_rows() to authenticated;

drop view if exists public.admin_users;
create view public.admin_users
with (security_invoker = true)
as select * from private.admin_users_rows();

revoke all on public.admin_users from public, anon, authenticated;
grant select on public.admin_users to authenticated;

revoke insert, delete, truncate, references, trigger
  on public.profiles from anon, authenticated;
revoke update on public.profiles from anon;
