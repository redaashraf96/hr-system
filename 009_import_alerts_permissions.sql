-- =====================================================================
-- 009 — Bulk import, invitations, permission requests (استئذان), breaks,
--       daily work reports, weekly compliance score, in-app alerts.
-- Safe to run more than once.
-- =====================================================================

-- ---------- 0) settings ----------
alter table public.work_schedules
  add column if not exists permission_hours_month numeric(5,2) not null default 4,
  add column if not exists break_minutes int not null default 60,
  add column if not exists require_daily_report text not null default 'home'
      check (require_daily_report in ('never','home','always'));
alter table public.people add column if not exists invited_at timestamptz;

-- =====================================================================
-- 1) BULK IMPORT — validates every row; commits only when there are no errors
-- p_rows: [{employee_code, first_name_en, last_name_en, full_name_ar, work_email, mobile, emirates_id_no,
--           nationality, gender, date_of_birth, passport_no, hire_date, job_title_en, job_title_ar,
--           department, office, manager, is_sponsor, kind, contract_type, mohre_person_no, weekend_days[]}]
-- =====================================================================
create or replace function public.import_employees(p_company uuid, p_rows jsonb, p_commit boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  i int; r jsonb; res jsonb := '[]'::jsonb; nerr int := 0; nnew int := 0; nlink int := 0;
  v_pid uuid; v_dept uuid; v_off uuid; v_mgr uuid; v_emp jsonb; v_per jsonb; v_status text; v_name text;
  v_eid text; v_email text; v_sponsor boolean; v_existing boolean; v_codes jsonb := '{}'::jsonb;
begin
  if not public.is_hr_of_company(p_company) then raise exception 'NOT_ALLOWED'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'IMPORT_EMPTY'; end if;
  if jsonb_array_length(p_rows) > 1000 then raise exception 'IMPORT_TOO_MANY: max 1000 rows per file'; end if;

  begin  -- everything below is rolled back unless committing with zero errors
    -- pass 1: people + employments
    for i in 0 .. jsonb_array_length(p_rows) - 1 loop
      r := p_rows -> i;
      v_name := trim(coalesce(r->>'first_name_en', '') || ' ' || coalesce(r->>'last_name_en', ''));
      begin
        if coalesce(trim(r->>'first_name_en'), '') = '' or coalesce(trim(r->>'last_name_en'), '') = '' then
          raise exception 'IMPORT_NAME_REQUIRED'; end if;
        if coalesce(r->>'hire_date', '') = '' then raise exception 'IMPORT_HIRE_DATE_REQUIRED'; end if;
        perform (r->>'hire_date')::date;
        if coalesce(r->>'date_of_birth', '') <> '' then perform (r->>'date_of_birth')::date; end if;
        v_eid := nullif(trim(r->>'emirates_id_no'), '');
        v_email := nullif(lower(trim(r->>'work_email')), '');
        if v_eid is not null and replace(v_eid, '-', '') !~ '^784[0-9]{12}$' then raise exception 'IMPORT_BAD_EID'; end if;
        if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'IMPORT_BAD_EMAIL'; end if;
        if coalesce(r->>'employee_code', '') <> '' then
          if v_codes ? (r->>'employee_code') then raise exception 'IMPORT_DUP_CODE_IN_FILE'; end if;
          v_codes := v_codes || jsonb_build_object(r->>'employee_code', i);
        end if;

        -- department / branch by name (created when missing)
        v_dept := null; v_off := null;
        if coalesce(trim(r->>'department'), '') <> '' then
          select id into v_dept from public.departments where company_id = p_company
            and (lower(name_en) = lower(trim(r->>'department')) or name_ar = trim(r->>'department'));
          if v_dept is null then
            insert into public.departments (company_id, name_en) values (p_company, trim(r->>'department')) returning id into v_dept;
          end if;
        end if;
        if coalesce(trim(r->>'office'), '') <> '' then
          select id into v_off from public.offices where company_id = p_company and lower(name) = lower(trim(r->>'office'));
          if v_off is null then
            insert into public.offices (company_id, name) values (p_company, trim(r->>'office')) returning id into v_off;
          end if;
        end if;

        -- existing person? (same Emirates ID, or same work email)
        select id into v_pid from public.people
          where (v_eid is not null and replace(emirates_id_no, '-', '') = replace(v_eid, '-', ''))
             or (v_email is not null and lower(work_email) = v_email) limit 1;
        v_existing := v_pid is not null;
        if v_existing and exists (select 1 from public.employments where person_id = v_pid and company_id = p_company) then
          raise exception 'ALREADY_IN_COMPANY';
        end if;
        v_sponsor := case lower(coalesce(r->>'is_sponsor', ''))
                       when '' then not v_existing or not exists (select 1 from public.employments where person_id = v_pid and is_sponsor)
                       when 'yes' then true when 'y' then true when 'true' then true when '1' then true when 'نعم' then true
                       else false end;

        v_emp := jsonb_strip_nulls(jsonb_build_object(
          'company_id', p_company, 'employee_code', nullif(trim(r->>'employee_code'), ''),
          'department_id', v_dept, 'office_id', v_off,
          'job_title_en', nullif(trim(r->>'job_title_en'), ''), 'job_title_ar', nullif(trim(r->>'job_title_ar'), ''),
          'kind', nullif(r->>'kind', ''), 'contract_type', nullif(r->>'contract_type', ''),
          'hire_date', r->>'hire_date', 'is_sponsor', v_sponsor,
          'cost_allocation_pct', case when v_existing then 0 else 100 end,
          'mohre_person_no', nullif(trim(r->>'mohre_person_no'), '')));

        if v_existing then
          if v_eid is null then raise exception 'IMPORT_EID_NEEDED_FOR_SHARED'; end if;
          v_pid := public.add_existing_person_to_company(v_eid, v_emp);
          v_status := 'linked'; nlink := nlink + 1;
        else
          v_per := jsonb_strip_nulls(jsonb_build_object(
            'first_name_en', trim(r->>'first_name_en'), 'last_name_en', trim(r->>'last_name_en'),
            'full_name_ar', nullif(trim(r->>'full_name_ar'), ''), 'work_email', v_email,
            'mobile', nullif(trim(r->>'mobile'), ''), 'emirates_id_no', v_eid,
            'nationality', nullif(upper(trim(r->>'nationality')), ''), 'gender', nullif(r->>'gender', ''),
            'date_of_birth', nullif(r->>'date_of_birth', ''), 'passport_no', nullif(trim(r->>'passport_no'), '')));
          v_pid := public.create_employee(v_per, v_emp);
          v_status := 'new'; nnew := nnew + 1;
        end if;

        if jsonb_typeof(r->'weekend_days') = 'array' and jsonb_array_length(r->'weekend_days') > 0 then
          insert into public.person_weekends (person_id, effective_from, weekend_days, note)
          values (v_pid, (r->>'hire_date')::date, array(select jsonb_array_elements_text(r->'weekend_days')::int order by 1), 'import')
          on conflict (person_id, effective_from) do update set weekend_days = excluded.weekend_days;
        end if;
        res := res || jsonb_build_object('row', i + 2, 'status', v_status, 'name', v_name, 'person_id', v_pid);
      exception when others then
        nerr := nerr + 1;
        res := res || jsonb_build_object('row', i + 2, 'status', 'error', 'name', v_name, 'error', sqlerrm);
      end;
    end loop;

    -- pass 2: managers (by employee code in this company, or by work email)
    for i in 0 .. jsonb_array_length(p_rows) - 1 loop
      r := p_rows -> i;
      continue when coalesce(trim(r->>'manager'), '') = '' or (res -> i ->> 'status') = 'error';
      begin
        select e.person_id into v_mgr from public.employments e where e.company_id = p_company and e.employee_code = trim(r->>'manager');
        if v_mgr is null then select id into v_mgr from public.people where lower(work_email) = lower(trim(r->>'manager')); end if;
        if v_mgr is null or not exists (select 1 from public.employments where person_id = v_mgr and company_id = p_company) then
          raise exception 'IMPORT_MANAGER_NOT_FOUND';
        end if;
        update public.employments set manager_person_id = v_mgr
          where person_id = (res -> i ->> 'person_id')::uuid and company_id = p_company;
      exception when others then
        nerr := nerr + 1;
        res := jsonb_set(res, array[i::text], (res -> i) || jsonb_build_object('status', 'error', 'error', sqlerrm));
      end;
    end loop;

    if nerr > 0 or not p_commit then raise exception 'IMPORT_ROLLBACK'; end if;
  exception when others then
    if sqlerrm <> 'IMPORT_ROLLBACK' then raise; end if;
  end;

  return jsonb_build_object('committed', p_commit and nerr = 0, 'new', nnew, 'linked', nlink, 'errors', nerr,
    'rows', (select coalesce(jsonb_agg(x - 'person_id'), '[]'::jsonb) from jsonb_array_elements(res) x));
end $$;

-- =====================================================================
-- 2) INVITATIONS — the edge function (service role) asks who the caller may invite
-- =====================================================================
create or replace function public.invite_targets(p_caller uuid, p_people uuid[])
returns table (person_id uuid, email text, has_user boolean, name text, mobile text)
language sql stable security definer set search_path = public as $$
  select p.id, lower(p.work_email), p.user_id is not null,
         coalesce(nullif(p.full_name_ar, ''), p.first_name_en || ' ' || p.last_name_en), p.mobile
  from public.people p
  where p.id = any(p_people) and p.work_email is not null
    and (exists (select 1 from public.user_roles ur where ur.user_id = p_caller and ur.role = 'super_admin')
      or exists (select 1 from public.user_roles ur join public.employments e on e.company_id = ur.company_id
                 where ur.user_id = p_caller and ur.role = 'hr' and e.person_id = p.id));
$$;
create or replace function public.mark_invited(p_people uuid[]) returns void
language sql security definer set search_path = public as $$
  update public.people set invited_at = now() where id = any(p_people);
$$;
revoke execute on function public.invite_targets(uuid, uuid[]), public.mark_invited(uuid[]) from public, anon, authenticated;
grant execute on function public.invite_targets(uuid, uuid[]), public.mark_invited(uuid[]) to service_role;

-- =====================================================================
-- 3) PERMISSION REQUESTS (استئذان) — leave the office for a few hours
-- =====================================================================
create table if not exists public.permission_requests (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  from_time   time not null,
  to_time     time not null,
  minutes     int not null default 0,
  reason      text,
  status      text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  over_limit  boolean not null default false,
  decided_by  uuid,
  decided_at  timestamptz,
  created_at  timestamptz not null default now(),
  check (to_time > from_time)
);
create index if not exists permission_requests_person_day on public.permission_requests (person_id, day);

create or replace function public.permission_requests_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_limit numeric; v_used int;
begin
  if tg_op = 'INSERT' then
    new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
    if not public.is_hr_of_company(new.company_id) then new.status := 'pending'; end if;
    if exists (select 1 from public.permission_requests x where x.person_id = new.person_id and x.day = new.day
               and x.status in ('pending','approved') and (x.from_time, x.to_time) overlaps (new.from_time, new.to_time)) then
      raise exception 'PERMISSION_OVERLAP';
    end if;
  end if;
  new.minutes := extract(epoch from (new.to_time - new.from_time))::int / 60;
  select permission_hours_month into v_limit from public.work_schedules where company_id = new.company_id;
  select coalesce(sum(minutes), 0) into v_used from public.permission_requests
   where person_id = new.person_id and status = 'approved' and id <> new.id
     and date_trunc('month', day) = date_trunc('month', new.day::timestamp);
  new.over_limit := v_used + new.minutes > coalesce(v_limit, 4) * 60;
  return new;
end $$;
drop trigger if exists permission_requests_before_trg on public.permission_requests;
create trigger permission_requests_before_trg before insert or update on public.permission_requests
  for each row execute function public.permission_requests_before();

create or replace function public.decide_permission(p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare r public.permission_requests;
begin
  select * into r from public.permission_requests where id = p_id for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  if not (public.is_hr_of_company(r.company_id) or public.is_manager_of(r.person_id)) then raise exception 'NOT_ALLOWED'; end if;
  update public.permission_requests set status = case when p_approve then 'approved' else 'rejected' end,
    decided_by = auth.uid(), decided_at = now() where id = p_id;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

-- an approved permission removes the matching late / early exception
create or replace function public.exceptions_permission_filter()
returns trigger language plpgsql security definer set search_path = public as $$
declare a public.attendance; t_in time; t_out time;
begin
  if new.kind not in ('late','early') then return new; end if;
  select * into a from public.attendance where person_id = new.person_id and day = new.day;
  if a.id is null then return new; end if;
  t_in := (a.check_in at time zone 'Asia/Dubai')::time; t_out := (a.check_out at time zone 'Asia/Dubai')::time;
  if new.kind = 'late' and exists (select 1 from public.permission_requests p where p.person_id = new.person_id and p.day = new.day
       and p.status = 'approved' and p.from_time <= t_in - make_interval(mins => new.minutes) + interval '15 min'
       and p.to_time >= t_in - interval '15 min') then return null; end if;
  if new.kind = 'early' and exists (select 1 from public.permission_requests p where p.person_id = new.person_id and p.day = new.day
       and p.status = 'approved' and p.from_time <= t_out + interval '15 min'
       and p.to_time >= t_out + make_interval(mins => new.minutes) - interval '15 min') then return null; end if;
  return new;
end $$;
drop trigger if exists exceptions_permission_trg on public.attendance_exceptions;
create trigger exceptions_permission_trg before insert on public.attendance_exceptions
  for each row execute function public.exceptions_permission_filter();

-- =====================================================================
-- 4) BREAKS
-- =====================================================================
create table if not exists public.attendance_breaks (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  day         date not null,
  start_at    timestamptz not null default now(),
  end_at      timestamptz,
  check (end_at is null or end_at >= start_at)
);
create index if not exists attendance_breaks_person_day on public.attendance_breaks (person_id, day);
create unique index if not exists attendance_breaks_one_open on public.attendance_breaks (person_id) where end_at is null;

create or replace function public.toggle_break()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.my_person_id(); v_day date := (now() at time zone 'Asia/Dubai')::date;
        a public.attendance; b public.attendance_breaks; v_total int; v_limit int;
begin
  if v_me is null then raise exception 'NO_PROFILE'; end if;
  select * into a from public.attendance where person_id = v_me and day = v_day;
  if a.check_in is null then raise exception 'NOT_CHECKED_IN'; end if;
  if a.check_out is not null then raise exception 'ALREADY_CHECKED_OUT'; end if;
  select * into b from public.attendance_breaks where person_id = v_me and end_at is null;
  if b.id is null then
    insert into public.attendance_breaks (person_id, day) values (v_me, v_day) returning * into b;
    return jsonb_build_object('on_break', true, 'since', b.start_at);
  end if;
  update public.attendance_breaks set end_at = now() where id = b.id;
  select coalesce(sum(extract(epoch from (end_at - start_at)) / 60), 0)::int into v_total
    from public.attendance_breaks where person_id = v_me and day = v_day and end_at is not null;
  select ws.break_minutes into v_limit from public.work_schedules ws where ws.company_id = a.company_id;
  if v_total > coalesce(v_limit, 60) and not ('long_break' = any(coalesce(a.flags, '{}'))) then
    update public.attendance set flags = array_append(coalesce(flags, '{}'), 'long_break') where id = a.id;
  end if;
  return jsonb_build_object('on_break', false, 'total_minutes', v_total, 'limit', coalesce(v_limit, 60));
end $$;

-- checking out closes an open break
create or replace function public.attendance_close_break()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.check_out is not null and old.check_out is null then
    update public.attendance_breaks set end_at = greatest(start_at, new.check_out)
     where person_id = new.person_id and end_at is null;
  end if;
  return new;
end $$;
drop trigger if exists attendance_close_break_trg on public.attendance;
create trigger attendance_close_break_trg after update of check_out on public.attendance
  for each row execute function public.attendance_close_break();

-- =====================================================================
-- 5) DAILY WORK REPORTS
-- =====================================================================
create table if not exists public.daily_reports (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  summary     text not null check (length(trim(summary)) >= 10),
  blockers    text,
  tomorrow    text,
  manager_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (person_id, day)
);
create or replace function public.daily_reports_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
  new.updated_at := now();
  -- the employee writes the report; the manager / HR only adds a note
  if tg_op = 'UPDATE' and new.person_id <> coalesce(public.my_person_id(), '00000000-0000-0000-0000-000000000000'::uuid) then
    new.summary := old.summary; new.blockers := old.blockers; new.tomorrow := old.tomorrow; new.day := old.day;
    if new.manager_note is distinct from old.manager_note then new.reviewed_by := auth.uid(); new.reviewed_at := now(); end if;
  end if;
  if tg_op = 'UPDATE' and new.person_id = public.my_person_id() then
    new.manager_note := old.manager_note; new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
    if old.day < (now() at time zone 'Asia/Dubai')::date - 1 then raise exception 'REPORT_LOCKED'; end if;
  end if;
  return new;
end $$;
drop trigger if exists daily_reports_before_trg on public.daily_reports;
create trigger daily_reports_before_trg before insert or update on public.daily_reports
  for each row execute function public.daily_reports_before();

-- =====================================================================
-- 6) WEEKLY COMPLIANCE SCORE (Mon–Sun)
-- =====================================================================
create or replace function public.weekly_scores(p_week date default null)
returns table (person_id uuid, company_id uuid, planned int, present int, absent int, late_days int, late_minutes int,
               flag_days int, reports_missing int, long_breaks int, permission_minutes int, score int)
language plpgsql stable security definer set search_path = public as $$
declare v_from date := date_trunc('week', coalesce(p_week, (now() at time zone 'Asia/Dubai')::date))::date;
        v_to date := least(v_from + 6, (now() at time zone 'Asia/Dubai')::date);
begin
  return query
  with ppl as (
    select e.person_id, e.company_id, e.hire_date from public.employments e
    where e.status <> 'terminated'
      and (e.is_sponsor or not exists (select 1 from public.employments e2 where e2.person_id = e.person_id and e2.is_sponsor and e2.status <> 'terminated'))
      and (public.is_hr_of_person(e.person_id) or public.is_manager_of(e.person_id) or e.person_id = public.my_person_id())
  ), days as (
    select pp.person_id, pp.company_id, d::date as day,
           coalesce(ws.require_daily_report, 'home') as rr,
           coalesce((select sh.start_time from public.shift_assignments sa join public.shifts sh on sh.id = sa.shift_id
                      where sa.person_id = pp.person_id and sa.day = d::date), ws.start_time, '09:00') as st,
           coalesce(ws.grace_minutes, 15) as grace
    from ppl pp left join public.work_schedules ws on ws.company_id = pp.company_id,
         generate_series(greatest(v_from, pp.hire_date), v_to, interval '1 day') d
    where public.is_person_working_day(pp.person_id, d::date)
      and not exists (select 1 from public.leave_requests l where l.person_id = pp.person_id and l.status = 'approved' and d::date between l.start_date and l.end_date)
  ), agg as (
    select dd.person_id, dd.company_id,
      count(*)::int planned,
      count(a.check_in)::int present,
      count(*) filter (where a.check_in is null and dd.day < (now() at time zone 'Asia/Dubai')::date)::int absent,
      count(*) filter (where lm.m > dd.grace and not lm.excused)::int late_days,
      coalesce(sum(lm.m) filter (where lm.m > dd.grace and not lm.excused), 0)::int late_minutes,
      count(*) filter (where a.flags && array['outside_office','wrong_branch','home_unapproved','away_from_home','shared_device','device_changed','no_location',
                                              'out_outside_office','out_wrong_branch','out_away_from_home','out_device_changed']::text[])::int flag_days,
      count(*) filter (where a.check_in is not null and dd.day < (now() at time zone 'Asia/Dubai')::date
                       and (dd.rr = 'always' or (dd.rr = 'home' and a.mode = 'home'))
                       and not exists (select 1 from public.daily_reports r where r.person_id = dd.person_id and r.day = dd.day))::int reports_missing,
      count(*) filter (where 'long_break' = any(coalesce(a.flags, '{}')))::int long_breaks
    from days dd
    left join public.attendance a on a.person_id = dd.person_id and a.day = dd.day
    left join lateral (select (extract(epoch from ((a.check_in at time zone 'Asia/Dubai')::time - dd.st)) / 60)::int as m,
                              exists (select 1 from public.permission_requests pq where pq.person_id = dd.person_id and pq.day = dd.day
                                      and pq.status = 'approved' and pq.from_time <= dd.st + make_interval(mins => dd.grace)) as excused) lm on true
    group by dd.person_id, dd.company_id
  )
  select g.person_id, g.company_id, g.planned, g.present, g.absent, g.late_days, g.late_minutes, g.flag_days, g.reports_missing, g.long_breaks,
    coalesce((select sum(p.minutes) from public.permission_requests p where p.person_id = g.person_id and p.status = 'approved' and p.day between v_from and v_to), 0)::int,
    greatest(0, 100 - 15 * g.absent - 3 * g.late_days - (g.late_minutes / 30) - 4 * g.flag_days - 3 * g.reports_missing - 2 * g.long_breaks)::int
  from agg g;
end $$;

-- =====================================================================
-- 7) IN-APP ALERTS
-- =====================================================================
create table if not exists public.notifications (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  kind      text not null,
  ref_key   text not null,
  title_ar  text not null, title_en text not null,
  body_ar   text, body_en text,
  link      text,
  created_at timestamptz not null default now(),
  read_at   timestamptz,
  unique (user_id, ref_key)
);
create index if not exists notifications_user_unread on public.notifications (user_id, created_at desc);

create or replace function public.notify(p_user uuid, p_kind text, p_key text, p_title_ar text, p_title_en text,
  p_body_ar text default null, p_body_en text default null, p_link text default null, p_refresh boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, kind, ref_key, title_ar, title_en, body_ar, body_en, link)
  values (p_user, p_kind, p_key, p_title_ar, p_title_en, p_body_ar, p_body_en, p_link)
  on conflict (user_id, ref_key) do update set
    title_ar = excluded.title_ar, title_en = excluded.title_en, body_ar = excluded.body_ar, body_en = excluded.body_en,
    created_at = case when p_refresh and notifications.body_en is distinct from excluded.body_en then now() else notifications.created_at end,
    read_at    = case when p_refresh and notifications.body_en is distinct from excluded.body_en then null else notifications.read_at end;
end $$;

create or replace function public.pname_ar(p uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(full_name_ar, ''), first_name_en || ' ' || last_name_en) from public.people where id = p $$;
create or replace function public.pname_en(p uuid) returns text language sql stable security definer set search_path = public as $$
  select first_name_en || ' ' || last_name_en from public.people where id = p $$;
create or replace function public.hr_users_of(p_company uuid) returns setof uuid language sql stable security definer set search_path = public as $$
  select distinct user_id from public.user_roles where role = 'hr' and company_id = p_company $$;
create or replace function public.user_of(p_person uuid) returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.people where id = p_person $$;

-- requests: tell the approver; decisions: tell the employee
create or replace function public.request_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
        v_person uuid := (j->>'person_id')::uuid; v_co uuid := (j->>'company_id')::uuid; v_mgr uuid; u uuid;
        v_ar text; v_en text; v_link text; v_key text := tg_table_name || ':' || (j->>'id');
begin
  v_ar := case tg_table_name when 'leave_requests' then 'طلب إجازة' when 'wfh_requests' then 'طلب عمل من المنزل'
           when 'permission_requests' then 'طلب استئذان' when 'letter_requests' then 'طلب خطاب'
           when 'expense_claims' then 'طلب استرداد مصروف' when 'loans' then 'طلب سلفة' else 'طلب' end;
  v_en := case tg_table_name when 'leave_requests' then 'Leave request' when 'wfh_requests' then 'Work-from-home request'
           when 'permission_requests' then 'Permission request' when 'letter_requests' then 'Letter request'
           when 'expense_claims' then 'Expense claim' when 'loans' then 'Advance request' else 'Request' end;
  v_link := case tg_table_name when 'leave_requests' then '#leaveRequests' when 'wfh_requests' then '#wfhRequests'
           when 'permission_requests' then '#permissions' when 'letter_requests' then '#letters'
           when 'expense_claims' then '#expenses' when 'loans' then '#loans' else '#dashboard' end;
  -- new request (or a leave approved by the manager) → approver
  if (j->>'status') in ('pending','requested','manager_approved') and (o->>'status') is distinct from (j->>'status') then
    select manager_person_id into v_mgr from public.employments where person_id = v_person and company_id = v_co;
    if (j->>'status') <> 'manager_approved' and tg_table_name in ('leave_requests','wfh_requests','permission_requests') and v_mgr is not null then
      perform public.notify(public.user_of(v_mgr), 'request', v_key || ':mgr', v_ar || ' جديد', 'New ' || lower(v_en),
        public.pname_ar(v_person), public.pname_en(v_person), v_link);
    else
      for u in select public.hr_users_of(v_co) loop
        perform public.notify(u, 'request', v_key || ':' || (j->>'status'), v_ar || ' بانتظار قرارك', v_en || ' waiting for you',
          public.pname_ar(v_person), public.pname_en(v_person), v_link);
      end loop;
    end if;
  end if;
  -- decision → employee
  if tg_op = 'UPDATE' and (j->>'status') in ('approved','rejected','issued','paid','active') and (o->>'status') is distinct from (j->>'status') then
    perform public.notify(public.user_of(v_person), 'decision', v_key || ':' || (j->>'status'),
      v_ar || case when (j->>'status') = 'rejected' then ': مرفوض' else ': تمت الموافقة' end,
      v_en || case when (j->>'status') = 'rejected' then ': rejected' else ': approved' end,
      null, null, case tg_table_name when 'leave_requests' then '#myLeave' when 'wfh_requests' then '#myAttendance'
                                     when 'permission_requests' then '#myAttendance' else '#myRequests' end);
  end if;
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['leave_requests','wfh_requests','permission_requests','letter_requests','expense_claims','loans'] loop
    execute format('drop trigger if exists %I_notify on public.%I', t, t);
    execute format('create trigger %I_notify after insert or update of status on public.%I for each row execute function public.request_notify()', t, t);
  end loop; end $$;

-- new phone waiting for approval → HR
create or replace function public.device_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if new.status = 'pending' then
    for u in select public.hr_users_of(public.sponsor_company(new.person_id)) loop
      perform public.notify(u, 'device', 'device:' || new.id, 'جهاز جديد بانتظار الموافقة', 'New device waiting for approval',
        public.pname_ar(new.person_id), public.pname_en(new.person_id), '#person-' || new.person_id);
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists devices_notify on public.devices;
create trigger devices_notify after insert on public.devices for each row execute function public.device_notify();

-- every 10 minutes: who has not checked in yet
create or replace function public.run_alerts()
returns int language plpgsql security definer set search_path = public as $$
declare v_now timestamp := now() at time zone 'Asia/Dubai'; v_day date := v_now::date; r record; n int := 0; u uuid;
        c record;
begin
  if v_now::time < '06:00' or v_now::time > '22:00' then return 0; end if;
  create temp table if not exists _missing (person_id uuid, company_id uuid) on commit drop;
  truncate _missing;
  for r in
    select e.person_id, e.company_id, e.manager_person_id, p.user_id,
           coalesce(sh.start_time, ws.start_time) st, coalesce(ws.late_alert_minutes, 30) la
    from public.employments e
    join public.people p on p.id = e.person_id and p.is_active
    join public.work_schedules ws on ws.company_id = e.company_id
    left join public.shift_assignments sa on sa.person_id = e.person_id and sa.day = v_day
    left join public.shifts sh on sh.id = sa.shift_id
    where e.status <> 'terminated' and e.hire_date <= v_day
      and (e.is_sponsor or not exists (select 1 from public.employments e2 where e2.person_id = e.person_id and e2.is_sponsor and e2.status <> 'terminated'))
      and public.is_person_working_day(e.person_id, v_day)
      and not exists (select 1 from public.attendance a where a.person_id = e.person_id and a.day = v_day and a.check_in is not null)
      and not exists (select 1 from public.leave_requests l where l.person_id = e.person_id and l.status = 'approved' and v_day between l.start_date and l.end_date)
      and not exists (select 1 from public.permission_requests pr where pr.person_id = e.person_id and pr.day = v_day and pr.status = 'approved'
                        and pr.from_time <= coalesce(sh.start_time, ws.start_time) + interval '15 min' and pr.to_time >= v_now::time)
  loop
    continue when v_now::time < r.st + make_interval(mins => r.la);
    insert into _missing values (r.person_id, r.company_id); n := n + 1;
    perform public.notify(r.user_id, 'reminder', 'miss-self:' || v_day, 'لم تسجّل حضورك اليوم', 'You have not checked in today',
      'سجّل حضورك الآن أو قدّم طلب استئذان.', 'Check in now or request permission.', '#myAttendance');
    if r.manager_person_id is not null then
      perform public.notify(public.user_of(r.manager_person_id), 'missing', 'miss:' || r.person_id || ':' || v_day,
        public.pname_ar(r.person_id) || ' لم يسجّل حضوره', public.pname_en(r.person_id) || ' has not checked in',
        'بداية الدوام ' || to_char(r.st, 'HH24:MI'), 'Shift started at ' || to_char(r.st, 'HH24:MI'), '#liveBoard');
    end if;
  end loop;
  for c in select company_id, count(*) k from _missing group by company_id loop
    for u in select public.hr_users_of(c.company_id) loop
      perform public.notify(u, 'summary', 'miss-sum:' || c.company_id || ':' || v_day,
        'لم يسجّلوا حضورهم حتى الآن: ' || c.k, 'Not checked in yet: ' || c.k,
        (select name_ar from public.companies where id = c.company_id), (select name_en from public.companies where id = c.company_id),
        '#liveBoard', true);
    end loop;
  end loop;
  delete from public.notifications where created_at < now() - interval '60 days';
  return n;
end $$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void language sql security definer set search_path = public as $$
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
$$;

do $$ begin
  create extension if not exists pg_cron;
  if not exists (select 1 from cron.job where jobname = 'hr-alerts') then
    perform cron.schedule('hr-alerts', '*/10 * * * *', 'select public.run_alerts()');
  end if;
exception when others then raise notice 'pg_cron not available: %', sqlerrm;
end $$;

-- =====================================================================
-- 8) live board knows about permissions and breaks
-- =====================================================================
do $$
declare def text := pg_get_functiondef('public.live_board(date)'::regprocedure);
        a1 text := 'when a.check_in is not null then case when a.mode = ''home'' then ''at_home'' else ''at_office'' end';
        b1 text := 'when a.check_in is not null then case when exists (select 1 from public.attendance_breaks bk where bk.person_id = pl.person_id and bk.day = v_day and bk.end_at is null) then ''on_break'' when a.mode = ''home'' then ''at_home'' else ''at_office'' end
      when v_day = (v_now at time zone ''Asia/Dubai'')::date and exists (select 1 from public.permission_requests pr where pr.person_id = pl.person_id and pr.day = v_day and pr.status = ''approved'' and (v_now at time zone ''Asia/Dubai'')::time between pr.from_time and pr.to_time) then ''on_permission''';
begin
  if position('on_permission' in def) > 0 then return; end if;
  if position(a1 in def) = 0 then raise exception 'PATCH_FAILED: live_board'; end if;
  execute replace(def, a1, b1);
end $$;

-- =====================================================================
-- 9) RLS + grants
-- =====================================================================
alter table public.permission_requests enable row level security;
alter table public.attendance_breaks enable row level security;
alter table public.daily_reports enable row level security;
alter table public.notifications enable row level security;
revoke all on public.permission_requests, public.attendance_breaks, public.daily_reports, public.notifications from anon;
grant select, insert, update, delete on public.permission_requests, public.daily_reports to authenticated;
grant select on public.attendance_breaks, public.notifications to authenticated;

drop policy if exists pr_select on public.permission_requests;
drop policy if exists pr_insert on public.permission_requests;
drop policy if exists pr_update on public.permission_requests;
drop policy if exists pr_delete on public.permission_requests;
create policy pr_select on public.permission_requests for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy pr_insert on public.permission_requests for insert to authenticated with check (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy pr_update on public.permission_requests for update to authenticated using (public.is_hr_of_company(company_id) or (person_id = public.my_person_id() and status = 'pending')) with check (public.is_hr_of_company(company_id) or (person_id = public.my_person_id() and status in ('pending','cancelled')));
create policy pr_delete on public.permission_requests for delete to authenticated using (public.is_hr_of_company(company_id));

drop policy if exists ab_select on public.attendance_breaks;
create policy ab_select on public.attendance_breaks for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_person(person_id) or public.is_manager_of(person_id));

drop policy if exists dr_select on public.daily_reports;
drop policy if exists dr_insert on public.daily_reports;
drop policy if exists dr_update on public.daily_reports;
drop policy if exists dr_delete on public.daily_reports;
create policy dr_select on public.daily_reports for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_person(person_id) or public.is_manager_of(person_id));
create policy dr_insert on public.daily_reports for insert to authenticated with check (person_id = public.my_person_id());
create policy dr_update on public.daily_reports for update to authenticated using (person_id = public.my_person_id() or public.is_hr_of_person(person_id) or public.is_manager_of(person_id));
create policy dr_delete on public.daily_reports for delete to authenticated using (public.is_hr_of_person(person_id));

drop policy if exists nt_select on public.notifications;
create policy nt_select on public.notifications for select to authenticated using (user_id = auth.uid());

do $$ declare f text; begin
  foreach f in array array['import_employees(uuid,jsonb,boolean)','decide_permission(uuid,boolean)','toggle_break()',
     'weekly_scores(date)','mark_notifications_read(uuid[])'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['notify(uuid,text,text,text,text,text,text,text,boolean)','run_alerts()','pname_ar(uuid)','pname_en(uuid)',
     'hr_users_of(uuid)','user_of(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'permission_requests_audit') then
    create trigger permission_requests_audit after insert or update or delete on public.permission_requests for each row execute function public.audit_trigger();
  end if;
end $$;
