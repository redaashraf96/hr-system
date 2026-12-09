-- =====================================================================
-- 011 — QR check-in at branches, attendance violation rules & disciplinary
--       actions, overtime requests.
-- Safe to run more than once.
-- =====================================================================

-- =====================================================================
-- 1) QR CHECK-IN
-- A tablet in the branch shows a QR that changes every 30 seconds.
-- Employees scan it from the app before checking in / out at that branch.
-- =====================================================================
alter table public.offices add column if not exists qr_mode text not null default 'off' check (qr_mode in ('off','flag'));

create table if not exists public.office_qr_keys (          -- secrets: no policies → nobody reads it directly
  office_id  uuid primary key references public.offices(id) on delete cascade,
  kiosk_key  text not null default replace(gen_random_uuid()::text, '-', ''),
  secret     text not null default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
alter table public.office_qr_keys enable row level security;
revoke all on public.office_qr_keys from anon, authenticated;

create table if not exists public.qr_scans (
  id         uuid primary key default gen_random_uuid(),
  person_id  uuid not null references public.people(id) on delete cascade,
  office_id  uuid not null references public.offices(id) on delete cascade,
  scanned_at timestamptz not null default now()
);
create index if not exists qr_scans_person_idx on public.qr_scans (person_id, scanned_at desc);

-- HR: link for the branch tablet (creates / rotates the key)
create or replace function public.kiosk_link(p_office uuid, p_rotate boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare v_co uuid; k text;
begin
  select company_id into v_co from public.offices where id = p_office;
  if v_co is null then raise exception 'NOT_FOUND'; end if;
  if not public.is_hr_of_company(v_co) then raise exception 'NOT_ALLOWED'; end if;
  if p_rotate then delete from public.office_qr_keys where office_id = p_office; end if;
  insert into public.office_qr_keys (office_id) values (p_office) on conflict do nothing;
  select kiosk_key into k from public.office_qr_keys where office_id = p_office;
  return p_office || '-' || k;
end $$;

-- the tablet (no login) asks for the current code
create or replace function public.kiosk_token(p_office uuid, p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q public.office_qr_keys; w bigint := floor(extract(epoch from now()) / 30); o public.offices;
begin
  select * into q from public.office_qr_keys where office_id = p_office;
  if q.office_id is null or q.kiosk_key <> coalesce(p_key, '') then raise exception 'KIOSK_INVALID'; end if;
  select * into o from public.offices where id = p_office;
  return jsonb_build_object('token', 'HRQR1.' || p_office || '.' || w || '.' || left(md5(q.secret || p_office || w), 16),
    'expires_in', 30 - (extract(epoch from now())::bigint % 30), 'office', o.name,
    'company', (select name_ar from public.companies where id = o.company_id), 'company_en', (select name_en from public.companies where id = o.company_id));
end $$;

-- employee scans the code
create or replace function public.qr_scan(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.my_person_id(); parts text[] := string_to_array(coalesce(p_token, ''), '.');
        v_office uuid; v_w bigint; q public.office_qr_keys; now_w bigint := floor(extract(epoch from now()) / 30);
begin
  if v_me is null then raise exception 'NO_PROFILE'; end if;
  if array_length(parts, 1) <> 4 or parts[1] <> 'HRQR1' then raise exception 'QR_INVALID'; end if;
  begin v_office := parts[2]::uuid; v_w := parts[3]::bigint; exception when others then raise exception 'QR_INVALID'; end;
  select * into q from public.office_qr_keys where office_id = v_office;
  if q.office_id is null or left(md5(q.secret || v_office || v_w), 16) <> parts[4] then raise exception 'QR_INVALID'; end if;
  if v_w not in (now_w, now_w - 1) then raise exception 'QR_EXPIRED'; end if;
  insert into public.qr_scans (person_id, office_id) values (v_me, v_office);
  return jsonb_build_object('office_id', v_office, 'office', (select name from public.offices where id = v_office));
end $$;

-- check-in / check-out at a QR branch without a fresh scan → flagged
create or replace function public.attendance_qr_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.source <> 'mobile' or coalesce(new.mode, 'office') = 'home' then return new; end if;
  if tg_op = 'INSERT' and new.check_in is not null and new.office_id is not null
     and exists (select 1 from public.offices o where o.id = new.office_id and o.qr_mode = 'flag')
     and not exists (select 1 from public.qr_scans s where s.person_id = new.person_id and s.office_id = new.office_id and s.scanned_at > now() - interval '5 minutes') then
    new.flags := array_append(coalesce(new.flags, '{}'), 'no_qr');
  end if;
  if tg_op = 'UPDATE' and new.check_out is not null and old.check_out is null and coalesce(new.out_office_id, new.office_id) is not null
     and exists (select 1 from public.offices o where o.id = coalesce(new.out_office_id, new.office_id) and o.qr_mode = 'flag')
     and not exists (select 1 from public.qr_scans s where s.person_id = new.person_id and s.office_id = coalesce(new.out_office_id, new.office_id) and s.scanned_at > now() - interval '5 minutes') then
    new.flags := array_append(coalesce(new.flags, '{}'), 'out_no_qr');
  end if;
  return new;
end $$;
drop trigger if exists attendance_qr_trg on public.attendance;
create trigger attendance_qr_trg before insert or update of check_out on public.attendance
  for each row execute function public.attendance_qr_check();

-- weekly score counts the new flags
do $$ declare def text := pg_get_functiondef('public.weekly_scores(date)'::regprocedure); begin
  if position('''no_qr''' in def) = 0 then
    if position('''no_location'',' in def) = 0 then raise exception 'PATCH_FAILED: weekly_scores'; end if;
    execute replace(def, '''no_location'',', '''no_location'',''no_qr'',''out_no_qr'',');
  end if;
end $$;

-- =====================================================================
-- 2) ATTENDANCE FACTS PER DAY (shared by violations and analytics)
-- =====================================================================
create or replace function public.attendance_days(p_from date, p_to date, p_company uuid default null)
returns table (person_id uuid, company_id uuid, day date, present boolean, late_min int, early_min int, flagged boolean, absent boolean)
language sql stable security definer set search_path = public as $$
  with ppl as (
    select e.person_id, e.company_id, e.hire_date, e.end_date from public.employments e
    where e.status <> 'terminated' and (p_company is null or e.company_id = p_company)
      and (e.is_sponsor or not exists (select 1 from public.employments e2 where e2.person_id = e.person_id and e2.is_sponsor and e2.status <> 'terminated'))
  ), d as (
    select pp.person_id, pp.company_id, g::date as day,
      coalesce(sh.start_time, ws.start_time, '09:00') st, coalesce(sh.end_time, ws.end_time, '18:00') et, coalesce(ws.grace_minutes, 15) grace
    from ppl pp
    join generate_series(p_from, least(p_to, (now() at time zone 'Asia/Dubai')::date), interval '1 day') g on g::date >= pp.hire_date and (pp.end_date is null or g::date <= pp.end_date)
    left join public.work_schedules ws on ws.company_id = pp.company_id
    left join public.shift_assignments sa on sa.person_id = pp.person_id and sa.day = g::date
    left join public.shifts sh on sh.id = sa.shift_id
    where public.is_person_working_day(pp.person_id, g::date)
      and not exists (select 1 from public.leave_requests l where l.person_id = pp.person_id and l.status = 'approved' and g::date between l.start_date and l.end_date)
  )
  select d.person_id, d.company_id, d.day, a.check_in is not null,
    case when a.check_in is not null
          and (extract(epoch from ((a.check_in at time zone 'Asia/Dubai')::time - d.st)) / 60)::int > d.grace
          and not exists (select 1 from public.permission_requests p where p.person_id = d.person_id and p.day = d.day and p.status = 'approved' and p.from_time <= d.st + make_interval(mins => d.grace))
         then (extract(epoch from ((a.check_in at time zone 'Asia/Dubai')::time - d.st)) / 60)::int else 0 end,
    case when a.check_out is not null and not coalesce(a.auto_checkout, false)
          and (extract(epoch from (d.et - (a.check_out at time zone 'Asia/Dubai')::time)) / 60)::int > d.grace
          and not exists (select 1 from public.permission_requests p where p.person_id = d.person_id and p.day = d.day and p.status = 'approved' and p.to_time >= d.et - make_interval(mins => d.grace))
         then (extract(epoch from (d.et - (a.check_out at time zone 'Asia/Dubai')::time)) / 60)::int else 0 end,
    coalesce(a.flags && array['outside_office','wrong_branch','home_unapproved','away_from_home','shared_device','device_changed','no_location','no_qr',
                              'out_outside_office','out_wrong_branch','out_away_from_home','out_device_changed','out_no_qr']::text[], false),
    a.check_in is null and d.day < (now() at time zone 'Asia/Dubai')::date
  from d left join public.attendance a on a.person_id = d.person_id and a.day = d.day;
$$;
revoke execute on function public.attendance_days(date, date, uuid) from public, anon, authenticated;

-- =====================================================================
-- 3) VIOLATION RULES & DISCIPLINARY ACTIONS
-- =====================================================================
create table if not exists public.violation_rules (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies(id) on delete cascade,
  metric        text not null check (metric in ('late_days','late_minutes','absent_days','early_days','flag_days')),
  threshold     int not null check (threshold > 0),
  action        text not null check (action in ('verbal','warning','final_warning','deduction')),
  deduction_days numeric(4,2) not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);
insert into public.violation_rules (company_id, metric, threshold, action, deduction_days)
select c.id, r.m, r.t, r.a, r.d from public.companies c,
  (values ('late_days',3,'warning',0),('late_days',6,'final_warning',0),('absent_days',1,'warning',0),('absent_days',3,'final_warning',0),('flag_days',3,'warning',0)) r(m,t,a,d)
where not exists (select 1 from public.violation_rules v where v.company_id = c.id);

create table if not exists public.disciplinary_actions (
  id             uuid primary key default gen_random_uuid(),
  person_id      uuid not null references public.people(id) on delete cascade,
  company_id     uuid not null references public.companies(id) on delete cascade,
  rule_id        uuid references public.violation_rules(id) on delete set null,
  period         date not null,                       -- first day of the month
  action         text not null check (action in ('verbal','warning','final_warning','deduction','note')),
  metric         text,
  metric_value   int,
  deduction_days numeric(4,2) not null default 0,
  reason         text,
  status         text not null default 'draft' check (status in ('draft','issued','acknowledged','cancelled')),
  employee_comment text,
  created_at     timestamptz not null default now(),
  issued_by      uuid, issued_at timestamptz, acknowledged_at timestamptz
);
create unique index if not exists disciplinary_rule_once on public.disciplinary_actions (person_id, rule_id, period) where rule_id is not null;

create or replace function public.evaluate_violations(p_company uuid, p_month date default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_from date := date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Dubai')::date))::date;
        v_to date := (v_from + interval '1 month - 1 day')::date; n int := 0; r record; u uuid;
begin
  if auth.uid() is not null and not public.is_hr_of_company(p_company) then raise exception 'NOT_ALLOWED'; end if;
  for r in
    with s as (
      select person_id, company_id,
        count(*) filter (where late_min > 0) late_days, coalesce(sum(late_min), 0) late_minutes,
        count(*) filter (where absent) absent_days, count(*) filter (where early_min > 0) early_days, count(*) filter (where flagged) flag_days
      from public.attendance_days(v_from, v_to, p_company) group by person_id, company_id
    )
    select s.*, v.id rule_id, v.metric, v.action, v.deduction_days,
      case v.metric when 'late_days' then s.late_days when 'late_minutes' then s.late_minutes when 'absent_days' then s.absent_days
                    when 'early_days' then s.early_days else s.flag_days end::int val, v.threshold
    from s join public.violation_rules v on v.company_id = s.company_id and v.is_active
  loop
    continue when r.val < r.threshold;
    insert into public.disciplinary_actions (person_id, company_id, rule_id, period, action, metric, metric_value, deduction_days)
    values (r.person_id, r.company_id, r.rule_id, v_from, r.action, r.metric, r.val, r.deduction_days)
    on conflict (person_id, rule_id, period) where rule_id is not null do nothing;
    if found then
      n := n + 1;
      for u in select public.hr_users_of(r.company_id) loop
        perform public.notify(u, 'violation', 'viol:' || r.person_id || ':' || r.rule_id || ':' || v_from,
          'مخالفة حضور بانتظار المراجعة', 'Attendance violation to review', public.pname_ar(r.person_id), public.pname_en(r.person_id), '#discipline');
      end loop;
    end if;
  end loop;
  return n;
end $$;

create or replace function public.evaluate_all_violations() returns int language plpgsql security definer set search_path = public as $$
declare c uuid; n int := 0; begin
  for c in select id from public.companies loop n := n + public.evaluate_violations(c); end loop; return n; end $$;

create or replace function public.acknowledge_action(p_id uuid, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.disciplinary_actions set status = 'acknowledged', acknowledged_at = now(), employee_comment = nullif(trim(p_comment), '')
   where id = p_id and person_id = public.my_person_id() and status = 'issued';
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

create or replace function public.disciplinary_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status = 'issued' and old.status is distinct from 'issued' then
    new.issued_by := auth.uid(); new.issued_at := now();
    perform public.notify(public.user_of(new.person_id), 'discipline', 'disc:' || new.id, 'إجراء إداري جديد في ملفك', 'New disciplinary notice',
      'يرجى الاطلاع عليه والإقرار بالاستلام.', 'Please read and acknowledge it.', '#myProfile');
  end if;
  return new;
end $$;
drop trigger if exists disciplinary_before_trg on public.disciplinary_actions;
create trigger disciplinary_before_trg before update on public.disciplinary_actions for each row execute function public.disciplinary_before();
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'disciplinary_actions_audit') then
    create trigger disciplinary_actions_audit after insert or update or delete on public.disciplinary_actions for each row execute function public.audit_trigger();
  end if;
end $$;

do $$ begin
  if not exists (select 1 from cron.job where jobname = 'hr-violations') then
    perform cron.schedule('hr-violations', '0 19 * * *', 'select public.evaluate_all_violations()');   -- 23:00 Dubai
  end if;
exception when others then raise notice 'pg_cron not available: %', sqlerrm;
end $$;

-- =====================================================================
-- 4) OVERTIME REQUESTS
-- =====================================================================
create table if not exists public.overtime_requests (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  minutes     int not null check (minutes between 15 and 720),
  reason      text,
  status      text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  decided_by  uuid, decided_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (person_id, day)
);
create or replace function public.overtime_requests_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
    if not public.is_hr_of_company(new.company_id) then new.status := 'pending'; end if;
  end if;
  return new;
end $$;
drop trigger if exists overtime_requests_before_trg on public.overtime_requests;
create trigger overtime_requests_before_trg before insert on public.overtime_requests for each row execute function public.overtime_requests_before();

create or replace function public.decide_overtime(p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare r public.overtime_requests;
begin
  select * into r from public.overtime_requests where id = p_id for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  if not (public.is_hr_of_company(r.company_id) or public.is_manager_of(r.person_id)) then raise exception 'NOT_ALLOWED'; end if;
  update public.overtime_requests set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now() where id = p_id;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

-- request notifications know the new request types
create or replace function public.request_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
        v_person uuid := (j->>'person_id')::uuid; v_co uuid := (j->>'company_id')::uuid; v_mgr uuid; u uuid;
        v_ar text; v_en text; v_link text; v_key text := tg_table_name || ':' || (j->>'id'); v_my text;
begin
  v_ar := case tg_table_name when 'leave_requests' then 'طلب إجازة' when 'wfh_requests' then 'طلب عمل من المنزل'
           when 'permission_requests' then 'طلب استئذان' when 'overtime_requests' then 'طلب وقت إضافي' when 'letter_requests' then 'طلب خطاب'
           when 'expense_claims' then 'طلب استرداد مصروف' when 'loans' then 'طلب سلفة' when 'tickets' then 'طلب دعم' else 'طلب' end;
  v_en := case tg_table_name when 'leave_requests' then 'Leave request' when 'wfh_requests' then 'Work-from-home request'
           when 'permission_requests' then 'Permission request' when 'overtime_requests' then 'Overtime request' when 'letter_requests' then 'Letter request'
           when 'expense_claims' then 'Expense claim' when 'loans' then 'Advance request' when 'tickets' then 'Support request' else 'Request' end;
  v_link := case tg_table_name when 'leave_requests' then '#leaveRequests' when 'wfh_requests' then '#wfhRequests'
           when 'permission_requests' then '#permissions' when 'overtime_requests' then '#overtime' when 'letter_requests' then '#letters'
           when 'expense_claims' then '#expenses' when 'loans' then '#loans' when 'tickets' then '#helpdesk' else '#dashboard' end;
  v_my := case tg_table_name when 'leave_requests' then '#myLeave' when 'wfh_requests' then '#myAttendance' when 'permission_requests' then '#myAttendance'
           when 'overtime_requests' then '#myAttendance' when 'tickets' then '#myTickets' else '#myRequests' end;
  if (j->>'status') in ('pending','requested','manager_approved','open') and (o->>'status') is distinct from (j->>'status') and tg_op = 'INSERT' or
     ((j->>'status') = 'manager_approved' and (o->>'status') is distinct from 'manager_approved') then
    select manager_person_id into v_mgr from public.employments where person_id = v_person and company_id = v_co;
    if (j->>'status') <> 'manager_approved' and tg_table_name in ('leave_requests','wfh_requests','permission_requests','overtime_requests') and v_mgr is not null then
      perform public.notify(public.user_of(v_mgr), 'request', v_key || ':mgr', v_ar || ' جديد', 'New ' || lower(v_en),
        public.pname_ar(v_person), public.pname_en(v_person), v_link);
    else
      for u in select public.hr_users_of(v_co) loop
        perform public.notify(u, 'request', v_key || ':' || (j->>'status'), v_ar || ' بانتظار قرارك', v_en || ' waiting for you',
          public.pname_ar(v_person), public.pname_en(v_person), v_link);
      end loop;
    end if;
  end if;
  if tg_op = 'UPDATE' and (j->>'status') in ('approved','rejected','issued','paid','active','resolved') and (o->>'status') is distinct from (j->>'status') then
    perform public.notify(public.user_of(v_person), 'decision', v_key || ':' || (j->>'status'),
      v_ar || case when (j->>'status') = 'rejected' then ': مرفوض' when (j->>'status') = 'resolved' then ': تم الحل' else ': تمت الموافقة' end,
      v_en || case when (j->>'status') = 'rejected' then ': rejected' when (j->>'status') = 'resolved' then ': resolved' else ': approved' end,
      null, null, v_my);
  end if;
  return null;
end $$;
drop trigger if exists overtime_requests_notify on public.overtime_requests;
create trigger overtime_requests_notify after insert or update of status on public.overtime_requests for each row execute function public.request_notify();

-- =====================================================================
-- 5) RLS + grants
-- =====================================================================
alter table public.qr_scans enable row level security;
alter table public.violation_rules enable row level security;
alter table public.disciplinary_actions enable row level security;
alter table public.overtime_requests enable row level security;
revoke all on public.qr_scans, public.violation_rules, public.disciplinary_actions, public.overtime_requests from anon;
grant select on public.qr_scans to authenticated;
grant select, insert, update, delete on public.violation_rules, public.disciplinary_actions, public.overtime_requests to authenticated;

drop policy if exists qs_select on public.qr_scans;
create policy qs_select on public.qr_scans for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_person(person_id));

drop policy if exists vr_select on public.violation_rules;
drop policy if exists vr_write on public.violation_rules;
create policy vr_select on public.violation_rules for select to authenticated using (public.is_hr_of_company(company_id));
create policy vr_write on public.violation_rules for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));

drop policy if exists da_select on public.disciplinary_actions;
drop policy if exists da_insert on public.disciplinary_actions;
drop policy if exists da_update on public.disciplinary_actions;
drop policy if exists da_delete on public.disciplinary_actions;
create policy da_select on public.disciplinary_actions for select to authenticated using (
  public.is_hr_of_company(company_id)
  or (person_id = public.my_person_id() and status in ('issued','acknowledged'))
  or (public.is_manager_of(person_id) and status in ('issued','acknowledged')));
create policy da_insert on public.disciplinary_actions for insert to authenticated with check (public.is_hr_of_company(company_id));
create policy da_update on public.disciplinary_actions for update to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy da_delete on public.disciplinary_actions for delete to authenticated using (public.is_hr_of_company(company_id) and status = 'draft');

drop policy if exists ot_select on public.overtime_requests;
drop policy if exists ot_insert on public.overtime_requests;
drop policy if exists ot_update on public.overtime_requests;
drop policy if exists ot_delete on public.overtime_requests;
create policy ot_select on public.overtime_requests for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy ot_insert on public.overtime_requests for insert to authenticated with check (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy ot_update on public.overtime_requests for update to authenticated using (public.is_hr_of_company(company_id) or (person_id = public.my_person_id() and status = 'pending')) with check (public.is_hr_of_company(company_id) or (person_id = public.my_person_id() and status in ('pending','cancelled')));
create policy ot_delete on public.overtime_requests for delete to authenticated using (public.is_hr_of_company(company_id));

do $$ declare f text; begin
  foreach f in array array['kiosk_link(uuid,boolean)','qr_scan(text)','evaluate_violations(uuid,date)','acknowledge_action(uuid,text)','decide_overtime(uuid,boolean)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'revoke execute on function public.evaluate_all_violations() from public, anon, authenticated';
  execute 'revoke execute on function public.kiosk_token(uuid,text) from public';
  execute 'grant execute on function public.kiosk_token(uuid,text) to anon, authenticated';
end $$;
