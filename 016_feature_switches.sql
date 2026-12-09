-- =====================================================================
-- HR System — 016: feature switches (turn modules on/off from Settings)
-- Safe to run more than once.
-- =====================================================================
insert into public.app_settings (key, value) values ('features', '{}'::jsonb) on conflict do nothing;

-- everyone signed in can read which modules are on (needed to draw the menu)
create or replace function public.app_features()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.app_settings where key = 'features'), '{}'::jsonb);
$$;

-- only the super admin changes them
create or replace function public.set_feature(p_key text, p_on boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_super_admin() then raise exception 'NOT_ALLOWED'; end if;
  if p_key !~ '^[a-zA-Z]{2,40}$' then raise exception 'BAD_KEY'; end if;
  insert into public.app_settings (key, value, updated_at, updated_by) values ('features', jsonb_build_object(p_key, p_on), now(), auth.uid())
  on conflict (key) do update set value = public.app_settings.value || jsonb_build_object(p_key, p_on), updated_at = now(), updated_by = auth.uid()
  returning value into v;
  return v;
end $$;

revoke execute on function public.app_features(), public.set_feature(text, boolean) from anon, public;
grant execute on function public.app_features(), public.set_feature(text, boolean) to authenticated;

select 'ok' as result, public.app_features() as features;
