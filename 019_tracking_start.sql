-- =====================================================================
-- HR System — 019: "count attendance from" date
-- Days before this date never count as absence, lateness or violations,
-- so employees added after go-live are not marked absent for the past.
-- Safe to run more than once.
-- =====================================================================
insert into public.app_settings (key, value)
values ('tracking_from', jsonb_build_object('default', to_char((now() at time zone 'Asia/Dubai')::date, 'YYYY-MM-DD')))
on conflict (key) do nothing;

create or replace function public.tracking_start(p_company uuid)
returns date language sql stable security definer set search_path = public as $$
  select coalesce((s.value ->> p_company::text)::date, (s.value ->> 'default')::date, date '2000-01-01')
  from (select coalesce((select value from public.app_settings where key = 'tracking_from'), '{}'::jsonb) value) s;
$$;

create or replace function public.set_tracking_start(p_day date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'NOT_ALLOWED'; end if;
  update public.app_settings set value = value || jsonb_build_object('default', to_char(p_day, 'YYYY-MM-DD')), updated_at = now(), updated_by = auth.uid()
  where key = 'tracking_from';
end $$;
create or replace function public.get_tracking_start()
returns date language sql stable security definer set search_path = public as $$
  select (value ->> 'default')::date from public.app_settings where key = 'tracking_from';
$$;
revoke execute on function public.set_tracking_start(date), public.get_tracking_start(), public.tracking_start(uuid) from anon, public;
grant execute on function public.set_tracking_start(date), public.get_tracking_start() to authenticated;

-- patch the three places that decide which days count
do $$
declare d text;
begin
  d := pg_get_functiondef('public.attendance_days(date,date,uuid)'::regprocedure);
  if position('tracking_start' in d) = 0 then
    d := replace(d, 'on g::date >= pp.hire_date and', 'on g::date >= pp.hire_date and g::date >= public.tracking_start(pp.company_id) and');
    if position('tracking_start' in d) = 0 then raise exception 'PATCH_FAILED: attendance_days'; end if;
    execute d;
  end if;

  d := pg_get_functiondef('public.weekly_scores(date)'::regprocedure);
  if position('tracking_start' in d) = 0 then
    d := replace(d, 'greatest(v_from, pp.hire_date)', 'greatest(v_from, pp.hire_date, public.tracking_start(pp.company_id))');
    if position('tracking_start' in d) = 0 then raise exception 'PATCH_FAILED: weekly_scores'; end if;
    execute d;
  end if;

  select pg_get_functiondef(p.oid) into d from pg_proc p where p.proname = 'generate_attendance_exceptions' and p.pronamespace = 'public'::regnamespace limit 1;
  if d is not null and position('tracking_start' in d) = 0 then
    d := replace(d, 'greatest(p_from, e.hire_date)', 'greatest(p_from, e.hire_date, public.tracking_start(e.company_id))');
    if position('tracking_start' in d) > 0 then execute d; end if;
  end if;
end $$;

-- the demo company keeps its history
create or replace function public.demo_tracking()
returns void language sql security definer set search_path = public as $$
  update public.app_settings set value = value || jsonb_build_object((select id from public.companies where code = 'DEMO')::text, '2000-01-01')
  where key = 'tracking_from' and exists (select 1 from public.companies where code = 'DEMO');
$$;
select public.demo_tracking();
do $$
declare d text := pg_get_functiondef('public.seed_demo_data()'::regprocedure);
begin
  if position('demo_tracking' in d) = 0 then
    d := replace(d, '  return jsonb_build_object(''company'', ''DEMO''', '  perform public.demo_tracking();' || chr(10) || '  return jsonb_build_object(''company'', ''DEMO''');
    if position('demo_tracking' in d) = 0 then raise exception 'PATCH_FAILED: seed_demo_data'; end if;
    execute d;
  end if;
end $$;

select 'ok' as result, public.get_tracking_start() as counting_from;

-- the system administrator sees celebrations in every company
do $$
declare d text := pg_get_functiondef('public.celebrations(integer)'::regprocedure);
begin
  if position('is_super_admin' in d) = 0 then
    d := replace(d, 'and e.company_id in (select company_id from mine) order by', 'and (e.company_id in (select company_id from mine) or public.is_super_admin()) order by');
    if position('is_super_admin' in d) = 0 then raise exception 'PATCH_FAILED: celebrations'; end if;
    execute d;
  end if;
end $$;
