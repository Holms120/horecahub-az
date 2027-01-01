-- ============================================================
-- HorecaHub.az — 021: stop public reading of users' phone numbers
--
-- Problem (checked live 2026-12-20): anon and authenticated can SELECT
-- profiles.phone and profiles.phone2 for EVERY profile through the
-- public API key. That includes 25 individual buyers who never listed
-- anything.
--
-- Fix:
--   1. Remove phone / phone2 from the column grants of anon and
--      authenticated (all other columns keep exactly today's grants).
--   2. New RPC public.get_contact_phones(p_user_id) (SECURITY DEFINER)
--      returns the numbers only where the product needs them:
--        - the user themselves,
--        - an admin,
--        - a seller: an approved supplier, or anyone with an active
--          listing, and not blocked.
--      phone2 is returned only for suppliers (same rule as Profile.jsx).
--
-- ⚠️  ORDER MATTERS (same as 003):
--   1. deploy the front-end from branch fix/hide-phone-numbers
--      (it no longer selects phone/phone2 from profiles, and uses the
--      RPC instead);
--   2. THEN apply this file.
--   Applying it first makes listing pages fail with
--   "permission denied for column phone".
--
-- Own profile keeps working: EditProfile/AuthContext read it through
-- get_my_profile() (definer). Admins keep phones via admin_users.
-- ============================================================

begin;

revoke select on public.profiles from anon, authenticated;
revoke select (phone, phone2) on public.profiles from anon, authenticated;

grant select (account_type, city, company_name, created_at, description,
              full_name, id, is_admin, is_blocked, logo_url,
              supplier_categories)
  on public.profiles to anon;

grant select (account_type, city, company_name, created_at, description,
              full_name, id, is_admin, is_blocked, logo_url,
              supplier_categories, supplier_reject_reason,
              supplier_requested_at, supplier_reviewed_at, supplier_status)
  on public.profiles to authenticated;

create or replace function public.get_contact_phones(p_user_id uuid)
returns table (phone text, phone2 text)
language sql
stable
security definer
set search_path = public
as $$
  select p.phone,
         case when p.account_type = 'supplier' then p.phone2 end
  from public.profiles p
  where p.id = p_user_id
    and (
      p.id = auth.uid()
      or exists (select 1 from public.profiles a
                 where a.id = auth.uid() and a.is_admin = true)
      or (
        coalesce(p.is_blocked, false) = false
        and (
          (p.account_type = 'supplier' and p.supplier_status = 'approved')
          or exists (select 1 from public.listings l
                     where l.user_id = p.id and l.status = 'active')
        )
      )
    );
$$;

revoke all on function public.get_contact_phones(uuid) from public;
grant execute on function public.get_contact_phones(uuid) to anon, authenticated;

commit;

-- Rollback (if needed):
--   grant select (phone, phone2) on public.profiles to anon, authenticated;
--   drop function if exists public.get_contact_phones(uuid);
