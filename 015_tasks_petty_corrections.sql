-- =====================================================================
-- HR System — 015: Tasks, Petty cash, Attendance corrections,
-- Shift change requests, Temporary branch assignments, Company expenses,
-- Half-day leave, personal month statistics
-- Safe to run more than once.
-- =====================================================================

-- =====================================================================
-- 1) TASKS
-- =====================================================================
create table if not exists public.tasks (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references public.companies(id) on delete cascade,
  title              text not null check (length(title) between 2 and 200),
  description        text,
  assignee_person_id uuid references public.people(id) on delete set null,
  creator_person_id  uuid references public.people(id) on delete set null default public.my_person_id(),
  created_by         uuid default auth.uid(),
  priority           text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  status             text not null default 'todo' check (status in ('todo','in_progress','review','done')),
  due_date           date,
  completed_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists tasks_company_idx on public.tasks (company_id, status);
create index if not exists tasks_assignee_idx on public.tasks (assignee_person_id, status);

create table if not exists public.task_comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks(id) on delete cascade,
  author     uuid not null default auth.uid(),
  body       text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create or replace function public.can_see_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tasks t where t.id = p_task and (
      public.is_hr_of_company(t.company_id)
      or t.assignee_person_id = public.my_person_id()
      or t.creator_person_id = public.my_person_id()
      or (t.assignee_person_id is not null and public.is_manager_of(t.assignee_person_id))));
$$;

create or replace function public.tasks_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_hr boolean; v_creator boolean;
begin
  if tg_op = 'INSERT' then
    new.company_id := coalesce(new.company_id, public.sponsor_company(coalesce(new.assignee_person_id, public.my_person_id())));
    v_hr := public.is_hr_of_company(new.company_id);
    if not v_hr and not (new.assignee_person_id = public.my_person_id()
                         or (new.assignee_person_id is not null and public.is_manager_of(new.assignee_person_id))) then
      raise exception 'NOT_ALLOWED';
    end if;
    if new.assignee_person_id is not null and not exists (select 1 from public.employments e where e.person_id = new.assignee_person_id and e.company_id = new.company_id) then
      raise exception 'WRONG_COMPANY';
    end if;
  else
    v_hr := public.is_hr_of_company(old.company_id);
    v_creator := old.creator_person_id = public.my_person_id() or (old.assignee_person_id is not null and public.is_manager_of(old.assignee_person_id));
    -- the assignee may only move the card (status); everything else belongs to the creator, the manager or HR
    if not v_hr and not v_creator then
      if (new.title, coalesce(new.description,''), new.assignee_person_id, new.priority, new.due_date, new.company_id)
         is distinct from (old.title, coalesce(old.description,''), old.assignee_person_id, old.priority, old.due_date, old.company_id) then
        raise exception 'NOT_ALLOWED';
      end if;
    end if;
    new.company_id := old.company_id; new.created_by := old.created_by;
    -- keep the creator, except when the database clears it because that person was deleted
    if new.creator_person_id is not null then new.creator_person_id := old.creator_person_id; end if;
    new.updated_at := now();
    if new.status = 'done' and old.status <> 'done' then new.completed_at := now(); end if;
    if new.status <> 'done' then new.completed_at := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists tasks_before_trg on public.tasks;
create trigger tasks_before_trg before insert or update on public.tasks for each row execute function public.tasks_before();

create or replace function public.tasks_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assignee_person_id is not null and new.assignee_person_id is distinct from public.my_person_id()
     and (tg_op = 'INSERT' or new.assignee_person_id is distinct from old.assignee_person_id) then
    perform public.notify(public.user_of(new.assignee_person_id), 'task', 'task:' || new.id || ':' || new.assignee_person_id,
      'مهمة جديدة مسندة إليك', 'New task assigned to you', new.title, new.title, '#tasks');
  end if;
  if tg_op = 'UPDATE' and new.status = 'done' and old.status <> 'done' and new.creator_person_id is not null
     and new.creator_person_id is distinct from public.my_person_id() then
    perform public.notify(public.user_of(new.creator_person_id), 'task', 'task:' || new.id || ':done',
      'تم إنجاز مهمة', 'Task completed', new.title, new.title, '#tasks');
  end if;
  return null;
end $$;
drop trigger if exists tasks_after_trg on public.tasks;
create trigger tasks_after_trg after insert or update of assignee_person_id, status on public.tasks for each row execute function public.tasks_after();

-- =====================================================================
-- 2) PETTY CASH (custody given to an employee, spent against receipts)
-- =====================================================================
create table if not exists public.petty_funds (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id) on delete cascade,
  person_id   uuid not null references public.people(id) on delete cascade,
  amount      numeric(12,2) not null check (amount > 0),
  issued_on   date not null default current_date,
  purpose     text,
  status      text not null default 'open' check (status in ('open','closed')),
  closed_at   timestamptz,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create table if not exists public.petty_entries (
  id           uuid primary key default gen_random_uuid(),
  fund_id      uuid not null references public.petty_funds(id) on delete cascade,
  spend_date   date not null default current_date,
  amount       numeric(12,2) not null check (amount > 0),
  category     text not null default 'other' check (category in ('transport','fuel','meals','supplies','printing','courier','government','hospitality','maintenance','other')),
  description  text,
  receipt_path text,
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_by   uuid, decided_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists petty_entries_fund_idx on public.petty_entries (fund_id);

create or replace function public.petty_entries_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare f public.petty_funds;
begin
  select * into f from public.petty_funds where id = new.fund_id;
  if f.id is null then raise exception 'NOT_FOUND'; end if;
  if tg_op = 'INSERT' then
    if f.status <> 'open' then raise exception 'FUND_CLOSED'; end if;
    if not public.is_hr_of_company(f.company_id) then new.status := 'pending'; new.decided_by := null; new.decided_at := null; end if;
  else
    if not public.is_hr_of_company(f.company_id) then
      if old.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
      new.status := old.status; new.decided_by := old.decided_by; new.decided_at := old.decided_at;
    end if;
    new.fund_id := old.fund_id;
  end if;
  return new;
end $$;
drop trigger if exists petty_entries_before_trg on public.petty_entries;
create trigger petty_entries_before_trg before insert or update on public.petty_entries for each row execute function public.petty_entries_before();

create or replace function public.decide_petty(p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare e public.petty_entries; f public.petty_funds;
begin
  select * into e from public.petty_entries where id = p_id for update;
  if e.id is null then raise exception 'NOT_FOUND'; end if;
  select * into f from public.petty_funds where id = e.fund_id;
  if not public.is_hr_of_company(f.company_id) then raise exception 'NOT_ALLOWED'; end if;
  if e.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  update public.petty_entries set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now() where id = p_id;
  perform public.notify(public.user_of(f.person_id), 'decision', 'petty:' || p_id,
    case when p_approve then 'مصروف العهدة: تمت الموافقة' else 'مصروف العهدة: مرفوض' end,
    case when p_approve then 'Petty cash expense: approved' else 'Petty cash expense: rejected' end, null, null, '#myPetty');
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

create or replace function public.petty_entries_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare f public.petty_funds; u uuid;
begin
  select * into f from public.petty_funds where id = new.fund_id;
  if new.status = 'pending' then
    for u in select public.hr_users_of(f.company_id) loop
      perform public.notify(u, 'request', 'petty:' || new.id || ':new', 'مصروف عهدة بانتظار قرارك', 'Petty cash expense waiting for you',
        public.pname_ar(f.person_id), public.pname_en(f.person_id), '#pettyCash');
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists petty_entries_notify_trg on public.petty_entries;
create trigger petty_entries_notify_trg after insert on public.petty_entries for each row execute function public.petty_entries_notify();

-- =====================================================================
-- 3) ATTENDANCE CORRECTION REQUESTS ("I forgot to check out")
-- =====================================================================
create table if not exists public.attendance_corrections (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  req_in      time,
  req_out     time,
  reason      text not null,
  status      text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  decided_by  uuid, decided_at timestamptz,
  created_at  timestamptz not null default now(),
  check (req_in is not null or req_out is not null),
  check (req_in is null or req_out is null or req_out > req_in)
);
create index if not exists attendance_corrections_person_idx on public.attendance_corrections (person_id, day);

create or replace function public.simple_request_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
    new.status := 'pending'; new.decided_by := null; new.decided_at := null;
    if new.day > (now() at time zone 'Asia/Dubai')::date + 60 then raise exception 'BAD_DATE'; end if;
  end if;
  return new;
end $$;
drop trigger if exists attendance_corrections_before_trg on public.attendance_corrections;
create trigger attendance_corrections_before_trg before insert on public.attendance_corrections for each row execute function public.simple_request_before();

create or replace function public.decide_correction(p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare r public.attendance_corrections; v_in timestamptz; v_out timestamptz;
begin
  select * into r from public.attendance_corrections where id = p_id for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  if not (public.is_hr_of_company(r.company_id) or public.is_manager_of(r.person_id)) then raise exception 'NOT_ALLOWED'; end if;
  if p_approve then
    v_in  := case when r.req_in  is not null then (r.day + r.req_in)  at time zone 'Asia/Dubai' end;
    v_out := case when r.req_out is not null then (r.day + r.req_out) at time zone 'Asia/Dubai' end;
    insert into public.attendance (person_id, company_id, day, check_in, check_out, source, note, edited_by)
    values (r.person_id, r.company_id, r.day, v_in, v_out, 'manual', 'correction: ' || left(r.reason, 200), auth.uid())
    on conflict (person_id, day) do update
       set check_in  = coalesce(excluded.check_in, public.attendance.check_in),
           check_out = coalesce(excluded.check_out, public.attendance.check_out),
           note = left(coalesce(public.attendance.note || ' · ', '') || excluded.note, 500),
           source = 'manual', edited_by = auth.uid();
  end if;
  update public.attendance_corrections set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now() where id = p_id;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

-- =====================================================================
-- 4) SHIFT CHANGE REQUESTS
-- =====================================================================
create table if not exists public.shift_change_requests (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  shift_id    uuid references public.shifts(id) on delete cascade,
  reason      text,
  status      text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  decided_by  uuid, decided_at timestamptz,
  created_at  timestamptz not null default now()
);
drop trigger if exists shift_change_requests_before_trg on public.shift_change_requests;
create trigger shift_change_requests_before_trg before insert on public.shift_change_requests for each row execute function public.simple_request_before();

create or replace function public.decide_shift_change(p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare r public.shift_change_requests;
begin
  select * into r from public.shift_change_requests where id = p_id for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  if not (public.is_hr_of_company(r.company_id) or public.is_manager_of(r.person_id)) then raise exception 'NOT_ALLOWED'; end if;
  if p_approve then
    insert into public.shift_assignments (person_id, company_id, day, shift_id, published)
    values (r.person_id, r.company_id, r.day, r.shift_id, true)
    on conflict (person_id, day) do update set shift_id = excluded.shift_id, company_id = excluded.company_id, published = true;
  end if;
  update public.shift_change_requests set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now() where id = p_id;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

-- =====================================================================
-- 5) TEMPORARY BRANCH ASSIGNMENTS (multi-branch staff)
-- =====================================================================
create table if not exists public.office_assignments (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  office_id   uuid not null references public.offices(id) on delete cascade,
  date_from   date not null,
  date_to     date not null,
  note        text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  check (date_to >= date_from)
);
create index if not exists office_assignments_person_idx on public.office_assignments (person_id, date_from, date_to);

create or replace function public.office_assignments_after()
returns trigger language plpgsql security definer set search_path = public as $$
declare o text;
begin
  select name into o from public.offices where id = new.office_id;
  perform public.notify(public.user_of(new.person_id), 'assignment', 'oa:' || new.id,
    'تكليف بالعمل في فرع آخر', 'Assigned to another branch',
    o || ' · ' || new.date_from || ' → ' || new.date_to, o || ' · ' || new.date_from || ' → ' || new.date_to, '#myAttendance');
  return null;
end $$;
drop trigger if exists office_assignments_after_trg on public.office_assignments;
create trigger office_assignments_after_trg after insert on public.office_assignments for each row execute function public.office_assignments_after();

-- the expected branch at check-in now honours a temporary assignment
do $$
declare d text;
begin
  select pg_get_functiondef('public.clock2(text,text,numeric,numeric,integer,text,text)'::regprocedure) into d;
  if position('office_assignments' in d) = 0 then
    d := replace(d, 'v_exp := coalesce(sa.office_id, (select office_id',
      'v_exp := coalesce(sa.office_id, (select oa.office_id from public.office_assignments oa where oa.person_id = v_me and v_day between oa.date_from and oa.date_to order by oa.created_at desc limit 1), (select office_id');
    if position('office_assignments' in d) = 0 then raise exception 'clock2 patch point not found'; end if;
    execute d;
  end if;
end $$;

-- =====================================================================
-- 6) COMPANY EXPENSES (not tied to an employee)
-- =====================================================================
create table if not exists public.company_expenses (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  office_id    uuid references public.offices(id) on delete set null,
  category     text not null default 'other' check (category in ('rent','utilities','telecom','office_supplies','marketing','travel','government','maintenance','software','hospitality','other')),
  spend_date   date not null default current_date,
  amount       numeric(12,2) not null check (amount > 0),
  vendor       text,
  description  text,
  receipt_path text,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now()
);

-- =====================================================================
-- 7) HALF-DAY LEAVE
-- =====================================================================
alter table public.leave_requests add column if not exists half_day text check (half_day in ('am','pm'));

create or replace function public.leave_half_day_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.half_day is not null then
    if new.end_date <> new.start_date then raise exception 'HALF_DAY_ONE_DATE'; end if;
    new.days := case when public.person_working_days(new.person_id, new.start_date, new.end_date) > 0 then 0.5 else 0 end;
  end if;
  return new;
end $$;
-- name sorts after the existing BEFORE trigger, so it runs last and keeps the 0.5
drop trigger if exists zz_leave_half_day_trg on public.leave_requests;
create trigger zz_leave_half_day_trg before insert or update on public.leave_requests for each row execute function public.leave_half_day_before();

create or replace function public.recount_leave_days(p_person uuid, p_from date, p_to date default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('hr.bypass', 'on', true);
  update public.leave_requests r
     set days = case when r.half_day is not null then (case when public.person_working_days(r.person_id, r.start_date, r.end_date) > 0 then 0.5 else 0 end)
                     else public.person_working_days(r.person_id, r.start_date, r.end_date) end
   where r.person_id = p_person and r.status in ('pending','manager_approved','approved')
     and r.end_date >= p_from and (p_to is null or r.start_date <= p_to);
  perform set_config('hr.bypass', 'off', true);
end $$;

-- =====================================================================
-- 8) NOTIFICATIONS for the new request types
-- =====================================================================
create or replace function public.request_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
        v_person uuid := (j->>'person_id')::uuid; v_co uuid := (j->>'company_id')::uuid; v_mgr uuid; u uuid;
        v_ar text; v_en text; v_link text; v_key text := tg_table_name || ':' || (j->>'id'); v_my text;
begin
  v_ar := case tg_table_name when 'leave_requests' then 'طلب إجازة' when 'wfh_requests' then 'طلب عمل من المنزل'
           when 'permission_requests' then 'طلب استئذان' when 'overtime_requests' then 'طلب وقت إضافي' when 'letter_requests' then 'طلب خطاب'
           when 'expense_claims' then 'طلب استرداد مصروف' when 'loans' then 'طلب سلفة' when 'tickets' then 'طلب دعم'
           when 'attendance_corrections' then 'طلب تعديل حضور' when 'shift_change_requests' then 'طلب تغيير وردية' else 'طلب' end;
  v_en := case tg_table_name when 'leave_requests' then 'Leave request' when 'wfh_requests' then 'Work-from-home request'
           when 'permission_requests' then 'Permission request' when 'overtime_requests' then 'Overtime request' when 'letter_requests' then 'Letter request'
           when 'expense_claims' then 'Expense claim' when 'loans' then 'Advance request' when 'tickets' then 'Support request'
           when 'attendance_corrections' then 'Attendance correction' when 'shift_change_requests' then 'Shift change request' else 'Request' end;
  v_link := case tg_table_name when 'tickets' then '#helpdesk' else '#requests' end;
  v_my := case tg_table_name when 'leave_requests' then '#myLeave' when 'wfh_requests' then '#myAttendance' when 'permission_requests' then '#myAttendance'
           when 'overtime_requests' then '#myAttendance' when 'attendance_corrections' then '#myAttendance' when 'shift_change_requests' then '#myAttendance'
           when 'tickets' then '#myTickets' else '#myRequests' end;
  if (j->>'status') in ('pending','requested','manager_approved','open') and (o->>'status') is distinct from (j->>'status') and tg_op = 'INSERT' or
     ((j->>'status') = 'manager_approved' and (o->>'status') is distinct from 'manager_approved') then
    select manager_person_id into v_mgr from public.employments where person_id = v_person and company_id = v_co;
    if (j->>'status') <> 'manager_approved'
       and tg_table_name in ('leave_requests','wfh_requests','permission_requests','overtime_requests','attendance_corrections','shift_change_requests')
       and v_mgr is not null then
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
drop trigger if exists attendance_corrections_notify on public.attendance_corrections;
create trigger attendance_corrections_notify after insert or update of status on public.attendance_corrections for each row execute function public.request_notify();
drop trigger if exists shift_change_requests_notify on public.shift_change_requests;
create trigger shift_change_requests_notify after insert or update of status on public.shift_change_requests for each row execute function public.request_notify();

-- =====================================================================
-- 9) PERSONAL MONTH STATISTICS (employee dashboard)
-- =====================================================================
create or replace function public.my_month_stats(p_month date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public.my_person_id();
        v_from date := date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Dubai')::date))::date;
        v_to date := least((date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Dubai')::date)) + interval '1 month - 1 day')::date, (now() at time zone 'Asia/Dubai')::date);
        v_end date := (date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Dubai')::date)) + interval '1 month - 1 day')::date;
        r jsonb;
begin
  if v_me is null then return '{}'::jsonb; end if;
  select jsonb_build_object(
    'month', v_from,
    'worked_min', coalesce((select sum(extract(epoch from (coalesce(a.check_out, case when a.day = (now() at time zone 'Asia/Dubai')::date then now() end) - a.check_in)) / 60)::int
                            from public.attendance a where a.person_id = v_me and a.day between v_from and v_to and a.check_in is not null), 0),
    'target_min', coalesce((select public.person_working_days(v_me, v_from, v_end) *
                            coalesce((select (extract(epoch from (ws.end_time - ws.start_time)) / 60)::int from public.work_schedules ws where ws.company_id = public.sponsor_company(v_me)), 480)), 0),
    'present', (select count(*) from public.attendance_days(v_from, v_to) d where d.person_id = v_me and d.present),
    'absent',  (select count(*) from public.attendance_days(v_from, v_to) d where d.person_id = v_me and d.absent),
    'late_days', (select count(*) from public.attendance_days(v_from, v_to) d where d.person_id = v_me and d.late_min > 0),
    'late_min', coalesce((select sum(d.late_min) from public.attendance_days(v_from, v_to) d where d.person_id = v_me), 0),
    'perm_min', coalesce((select sum(minutes) from public.permission_requests where person_id = v_me and status = 'approved' and day between v_from and v_end), 0),
    'wfh_days', (select count(*) from public.attendance where person_id = v_me and mode = 'home' and day between v_from and v_end),
    'ot_min', coalesce((select sum(minutes) from public.overtime_requests where person_id = v_me and status = 'approved' and day between v_from and v_end), 0),
    'break_min', coalesce((select sum(extract(epoch from (coalesce(end_at, now()) - start_at)) / 60)::int from public.attendance_breaks where person_id = v_me and day between v_from and v_end), 0),
    'open_tasks', (select count(*) from public.tasks where assignee_person_id = v_me and status <> 'done'),
    'petty_balance', coalesce((select sum(f.amount) - coalesce(sum((select sum(e.amount) from public.petty_entries e where e.fund_id = f.id and e.status <> 'rejected')), 0)
                               from public.petty_funds f where f.person_id = v_me and f.status = 'open'), 0)
  ) into r;
  return r;
end $$;

-- =====================================================================
-- 10) ROW LEVEL SECURITY
-- =====================================================================
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.petty_funds enable row level security;
alter table public.petty_entries enable row level security;
alter table public.attendance_corrections enable row level security;
alter table public.shift_change_requests enable row level security;
alter table public.office_assignments enable row level security;
alter table public.company_expenses enable row level security;

revoke all on public.tasks, public.task_comments, public.petty_funds, public.petty_entries, public.attendance_corrections,
              public.shift_change_requests, public.office_assignments, public.company_expenses from anon;
grant select, insert, update, delete on public.tasks, public.task_comments, public.petty_funds, public.petty_entries, public.attendance_corrections,
              public.shift_change_requests, public.office_assignments, public.company_expenses to authenticated;

drop policy if exists tk_select on public.tasks;  drop policy if exists tk_insert on public.tasks;
drop policy if exists tk_update on public.tasks;  drop policy if exists tk_delete on public.tasks;
create policy tk_select on public.tasks for select to authenticated using (
  public.is_hr_of_company(company_id) or assignee_person_id = public.my_person_id() or creator_person_id = public.my_person_id()
  or (assignee_person_id is not null and public.is_manager_of(assignee_person_id)));
create policy tk_insert on public.tasks for insert to authenticated with check (true);  -- checked in tasks_before()
create policy tk_update on public.tasks for update to authenticated using (
  public.is_hr_of_company(company_id) or assignee_person_id = public.my_person_id() or creator_person_id = public.my_person_id()
  or (assignee_person_id is not null and public.is_manager_of(assignee_person_id)));
create policy tk_delete on public.tasks for delete to authenticated using (
  public.is_hr_of_company(company_id) or creator_person_id = public.my_person_id());

drop policy if exists tc_select on public.task_comments; drop policy if exists tc_insert on public.task_comments; drop policy if exists tc_delete on public.task_comments;
create policy tc_select on public.task_comments for select to authenticated using (public.can_see_task(task_id));
create policy tc_insert on public.task_comments for insert to authenticated with check (author = auth.uid() and public.can_see_task(task_id));
create policy tc_delete on public.task_comments for delete to authenticated using (author = auth.uid());

drop policy if exists pf_select on public.petty_funds; drop policy if exists pf_write on public.petty_funds;
create policy pf_select on public.petty_funds for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy pf_write on public.petty_funds for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));

drop policy if exists pe_select on public.petty_entries; drop policy if exists pe_insert on public.petty_entries;
drop policy if exists pe_update on public.petty_entries; drop policy if exists pe_delete on public.petty_entries;
create policy pe_select on public.petty_entries for select to authenticated using (exists (select 1 from public.petty_funds f where f.id = fund_id and (f.person_id = public.my_person_id() or public.is_hr_of_company(f.company_id))));
create policy pe_insert on public.petty_entries for insert to authenticated with check (exists (select 1 from public.petty_funds f where f.id = fund_id and (f.person_id = public.my_person_id() or public.is_hr_of_company(f.company_id))));
create policy pe_update on public.petty_entries for update to authenticated using (exists (select 1 from public.petty_funds f where f.id = fund_id and (public.is_hr_of_company(f.company_id) or (f.person_id = public.my_person_id() and status = 'pending'))));
create policy pe_delete on public.petty_entries for delete to authenticated using (exists (select 1 from public.petty_funds f where f.id = fund_id and (public.is_hr_of_company(f.company_id) or (f.person_id = public.my_person_id() and status = 'pending'))));

-- correction & shift-change requests: own (insert/cancel), manager & HR read; decisions only through the RPCs
do $$
declare t text;
begin
  foreach t in array array['attendance_corrections','shift_change_requests'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format('drop policy if exists %1$s_insert on public.%1$s', t);
    execute format('drop policy if exists %1$s_update on public.%1$s', t);
    execute format('drop policy if exists %1$s_delete on public.%1$s', t);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (person_id = public.my_person_id() or public.is_hr_of_person(person_id))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (person_id = public.my_person_id() and status = ''pending'') with check (status in (''pending'',''cancelled''))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (public.is_hr_of_company(company_id))', t);
  end loop;
end $$;

drop policy if exists oa_select on public.office_assignments; drop policy if exists oa_write on public.office_assignments;
create policy oa_select on public.office_assignments for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy oa_write on public.office_assignments for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));

drop policy if exists ce_all on public.company_expenses;
create policy ce_all on public.company_expenses for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));

revoke execute on function public.decide_petty(uuid, boolean), public.decide_correction(uuid, boolean), public.decide_shift_change(uuid, boolean),
                           public.my_month_stats(date), public.can_see_task(uuid) from anon, public;
grant execute on function public.decide_petty(uuid, boolean), public.decide_correction(uuid, boolean), public.decide_shift_change(uuid, boolean),
                          public.my_month_stats(date), public.can_see_task(uuid) to authenticated;

select 'ok' as result,
       (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity) as tables_without_rls;
