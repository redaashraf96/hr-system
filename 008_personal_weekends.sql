-- =====================================================================
-- 008 — Personal weekends (أيام راحة لكل موظف)
-- * Each employee can have his own weekly rest days, effective from a date
--   (history kept, so past months are calculated with the old weekend).
-- * No personal weekend  → the default of his sponsor company (work_schedules).
-- * A rostered shift / day-off on a specific date always wins (rotating weekends).
-- * Used by: leave-day counting, unpaid-leave payroll, absence exceptions, live board.
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.person_weekends (
  id             uuid primary key default gen_random_uuid(),
  person_id      uuid not null references public.people(id) on delete cascade,
  effective_from date not null,
  weekend_days   int[] check (weekend_days is null or (
                   weekend_days <@ '{0,1,2,3,4,5,6}'::int[]
                   and cardinality(weekend_days) between 1 and 6)),   -- null = back to company default; law: ≥1 rest day/week
  note           text,
  created_by     uuid default auth.uid(),
  created_at     timestamptz not null default now(),
  unique (person_id, effective_from)
);
create index if not exists person_weekends_person_idx on public.person_weekends (person_id, effective_from desc);

-- ---------- helpers ----------
create or replace function public.weekend_of(p_person uuid, p_day date default current_date)
returns int[] language sql stable security definer set search_path = public as $$
  select coalesce(
    (select pw.weekend_days from public.person_weekends pw
      where pw.person_id = p_person and pw.effective_from <= p_day
      order by pw.effective_from desc limit 1),
    (select ws.weekend_days from public.work_schedules ws where ws.company_id = public.sponsor_company(p_person)),
    (select ws.weekend_days from public.work_schedules ws
       join public.employments e on e.company_id = ws.company_id
      where e.person_id = p_person and e.status <> 'terminated' order by e.hire_date limit 1),
    '{0,6}'::int[]);
$$;

create or replace function public.is_person_working_day(p_person uuid, p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.shift_assignments s where s.person_id = p_person and s.day = p_day)
      then exists (select 1 from public.shift_assignments s where s.person_id = p_person and s.day = p_day and s.shift_id is not null)
    else not (extract(dow from p_day)::int = any(public.weekend_of(p_person, p_day)))
         and not exists (select 1 from public.public_holidays h where h.day = p_day)
  end;
$$;

create or replace function public.person_working_days(p_person uuid, p_from date, p_to date)
returns numeric language sql stable security definer set search_path = public as $$
  select count(*)::numeric from generate_series(p_from, p_to, interval '1 day') g(d)
  where public.is_person_working_day(p_person, g.d::date);
$$;

-- current weekend of every person the caller can see (for the UI)
create or replace function public.current_weekends(p_day date default current_date)
returns table (person_id uuid, weekend_days int[], personal boolean, effective_from date)
language sql stable security definer set search_path = public as $$
  select p.id, public.weekend_of(p.id, p_day),
         coalesce(pw.weekend_days is not null, false), pw.effective_from
  from public.people p
  left join lateral (select x.weekend_days, x.effective_from from public.person_weekends x
                      where x.person_id = p.id and x.effective_from <= p_day
                      order by x.effective_from desc limit 1) pw on true
  where public.can_view_person(p.id);
$$;

-- bulk assign (HR): same weekend for many employees from a date
create or replace function public.set_weekends(p_people uuid[], p_days int[], p_from date default current_date, p_note text default null)
returns int language plpgsql security definer set search_path = public as $$
declare v uuid; n int := 0;
begin
  if p_days is not null and (cardinality(p_days) < 1 or cardinality(p_days) > 6) then
    raise exception 'WEEKEND_INVALID: choose 1 to 6 rest days';
  end if;
  foreach v in array coalesce(p_people, '{}') loop
    if not public.is_hr_of_person(v) then raise exception 'NOT_ALLOWED'; end if;
    insert into public.person_weekends (person_id, effective_from, weekend_days, note)
      values (v, coalesce(p_from, current_date), (select array_agg(distinct d order by d) from unnest(p_days) d), p_note)
      on conflict (person_id, effective_from) do update set weekend_days = excluded.weekend_days, note = excluded.note,
        created_by = auth.uid(), created_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- keep leave-day counts right when the weekend or roster changes ----------
create or replace function public.recount_leave_days(p_person uuid, p_from date, p_to date default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('hr.bypass', 'on', true);
  update public.leave_requests r
     set days = public.person_working_days(r.person_id, r.start_date, r.end_date)
   where r.person_id = p_person and r.status in ('pending','manager_approved','approved')
     and r.end_date >= p_from and (p_to is null or r.start_date <= p_to);
  perform set_config('hr.bypass', 'off', true);
end $$;

create or replace function public.person_weekends_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') then perform public.recount_leave_days(old.person_id, old.effective_from); end if;
  if tg_op in ('INSERT','UPDATE') then perform public.recount_leave_days(new.person_id, new.effective_from); end if;
  return null;
end $$;
drop trigger if exists person_weekends_after_trg on public.person_weekends;
create trigger person_weekends_after_trg after insert or update or delete on public.person_weekends
  for each row execute function public.person_weekends_after();

create or replace function public.shift_assignments_leave_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') then perform public.recount_leave_days(old.person_id, old.day, old.day); end if;
  if tg_op in ('INSERT','UPDATE') then perform public.recount_leave_days(new.person_id, new.day, new.day); end if;
  return null;
end $$;
drop trigger if exists shift_assignments_leave_trg on public.shift_assignments;
create trigger shift_assignments_leave_trg after insert or update of shift_id, day or delete on public.shift_assignments
  for each row execute function public.shift_assignments_leave_after();

-- audit trail
do $$ begin
  if exists (select 1 from pg_proc where proname = 'audit_trigger' and pronamespace = 'public'::regnamespace)
     and not exists (select 1 from pg_trigger where tgname = 'person_weekends_audit') then
    execute 'create trigger person_weekends_audit after insert or update or delete on public.person_weekends for each row execute function public.audit_trigger()';
  end if;
end $$;

-- ---------- switch existing functions from company weekend to personal weekend ----------
do $$
declare
  fixes text[][] := array[
    array['public.leave_requests_before()',
          'public.working_days(new.company_id, new.start_date, new.end_date)',
          'public.person_working_days(new.person_id, new.start_date, new.end_date)'],
    array['public.generate_payroll(uuid,date)',
          'public.working_days(p_company, greatest(r.start_date, v_month), least(r.end_date, v_end))',
          'public.person_working_days(e.person_id, greatest(r.start_date, v_month), least(r.end_date, v_end))'],
    array['public.generate_attendance_exceptions(uuid,date,date)',
          'not public.is_working_day(p_company, d)',
          'not public.is_person_working_day(e.person_id, d)'],
    array['public.live_board(date)',
          'extract(dow from v_day)::int = any(pl.weekend_days)',
          'extract(dow from v_day)::int = any(public.weekend_of(pl.person_id, v_day))']];
  i int; def text;
begin
  for i in 1 .. array_length(fixes, 1) loop
    def := pg_get_functiondef(fixes[i][1]::regprocedure);
    if position(fixes[i][3] in def) > 0 then continue; end if;          -- already switched
    if position(fixes[i][2] in def) = 0 then
      raise exception 'PATCH_FAILED: % does not contain the expected text', fixes[i][1];
    end if;
    execute replace(def, fixes[i][2], fixes[i][3]);
  end loop;
end $$;

-- recount every open/approved leave with the new rules
do $$ declare p uuid; begin
  for p in select distinct person_id from public.leave_requests where status in ('pending','manager_approved','approved') loop
    perform public.recount_leave_days(p, '1900-01-01');
  end loop;
end $$;

-- ---------- RLS ----------
alter table public.person_weekends enable row level security;
revoke all on public.person_weekends from anon;
grant select, insert, update, delete on public.person_weekends to authenticated;
drop policy if exists pw_select on public.person_weekends;
drop policy if exists pw_write on public.person_weekends;
create policy pw_select on public.person_weekends for select to authenticated using (public.can_view_person(person_id));
create policy pw_write on public.person_weekends for all to authenticated
  using (public.is_hr_of_person(person_id)) with check (public.is_hr_of_person(person_id));

revoke execute on function public.weekend_of(uuid,date), public.is_person_working_day(uuid,date),
  public.person_working_days(uuid,date,date), public.current_weekends(date), public.set_weekends(uuid[],int[],date,text),
  public.recount_leave_days(uuid,date,date) from public, anon;
grant execute on function public.weekend_of(uuid,date), public.is_person_working_day(uuid,date),
  public.person_working_days(uuid,date,date), public.current_weekends(date), public.set_weekends(uuid[],int[],date,text)
  to authenticated;
-- recount_leave_days is internal only (called by triggers)
