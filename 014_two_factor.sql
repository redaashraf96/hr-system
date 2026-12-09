-- =====================================================================
-- 014 — Two-step verification (TOTP app codes, Supabase Auth MFA)
-- * Anyone who has turned on 2-step verification gets HR / admin powers
--   ONLY in a session verified with the code (aal2). A stolen password alone
--   opens nothing.
-- * Optional company-wide rule: HR and admins MUST use 2-step verification.
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.app_settings (key, value) values ('require_mfa_staff', 'false') on conflict do nothing;

create or replace function public.has_verified_factor() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;

create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select auth.uid() is null
      or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or (not public.has_verified_factor()
          and not coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'require_mfa_staff'), false));
$$;

-- staff helpers now require a verified session when 2-step verification applies
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'super_admin') and public.mfa_ok();
$$;
create or replace function public.hr_company_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select company_id from public.user_roles where user_id = auth.uid() and role = 'hr' and public.mfa_ok();
$$;
create or replace function public.is_hr_of_company(p_company_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_super_admin()
      or (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'hr' and company_id = p_company_id) and public.mfa_ok());
$$;
create or replace function public.is_hr_of_person(p_person_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_super_admin()
      or (exists (select 1 from public.employments e join public.user_roles r on r.company_id = e.company_id
                  where e.person_id = p_person_id and r.user_id = auth.uid() and r.role = 'hr') and public.mfa_ok());
$$;

-- what the app needs to know at sign-in
create or replace function public.security_status() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object(
    'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'),
    'has_factor', public.has_verified_factor(),
    'staff_role', exists (select 1 from public.user_roles where user_id = auth.uid()),
    'require_mfa_staff', coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'require_mfa_staff'), false));
$$;

create or replace function public.set_require_mfa(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'NOT_ALLOWED'; end if;
  if p_on and not public.has_verified_factor() then raise exception 'MFA_ENABLE_FIRST'; end if;
  update public.app_settings set value = to_jsonb(p_on), updated_at = now(), updated_by = auth.uid() where key = 'require_mfa_staff';
end $$;

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'app_settings_audit') then
    create trigger app_settings_audit after insert or update or delete on public.app_settings for each row execute function public.audit_trigger();
  end if;
end $$;

revoke execute on function public.security_status(), public.set_require_mfa(boolean), public.mfa_ok(), public.has_verified_factor() from public, anon;
grant execute on function public.security_status(), public.set_require_mfa(boolean), public.mfa_ok(), public.has_verified_factor() to authenticated;

-- company names without the word "Travel"
update public.companies set name_en = case code when 'DOP' then 'Dopamine' when 'GET' then 'Golden Eagle' when 'BRV' then 'Bravo' else name_en end,
                            name_ar = case code when 'DOP' then 'دوبامين' when 'GET' then 'جولدن إيجل' when 'BRV' then 'برافو' else name_ar end
 where code in ('DOP','GET','BRV');
