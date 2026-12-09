-- =====================================================================
-- HR System — 006 Phases 2–6
-- Leave, holidays, work schedules & shifts, attendance & exceptions,
-- self-service (letters, expenses, loans, assets, announcements),
-- performance (goals, reviews), payroll (salary, adjustments, runs,
-- lines, WPS data), end of service.
-- =====================================================================

-- ---------- 0) extra company fields for WPS ----------
alter table public.companies
  add column if not exists wps_bank_routing_code text,   -- employer's bank / agent routing code (9 digits)
  add column if not exists wps_employer_ref text;        -- free text reference on the SCR line

create or replace function public.first_of_month(d date) returns date
language sql immutable as $$ select date_trunc('month', d)::date $$;

-- sponsor company of a person (falls back to any active employment)
create or replace function public.sponsor_company(p_person uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select company_id from public.employments
  where person_id = p_person and status <> 'terminated'
  order by is_sponsor desc, created_at limit 1;
$$;

-- ---------- 1) calendars ----------
create table public.public_holidays (
  id       uuid primary key default gen_random_uuid(),
  day      date not null unique,
  name_en  text not null,
  name_ar  text
);

create table public.work_schedules (
  company_id     uuid primary key references public.companies(id) on delete cascade,
  start_time     time not null default '09:00',
  end_time       time not null default '18:00',
  weekend_days   int[] not null default '{0,6}',   -- 0=Sunday … 6=Saturday (UAE: Sat+Sun)
  grace_minutes  int not null default 15,
  daily_hours    numeric(4,2) not null default 8,
  overtime_rate  numeric(4,2) not null default 1.25 -- UAE labour law minimum
);
insert into public.work_schedules (company_id) select id from public.companies on conflict do nothing;

create or replace function public.is_working_day(p_company uuid, p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select not (extract(dow from p_day)::int = any(coalesce((select weekend_days from public.work_schedules where company_id = p_company), '{0,6}')))
     and not exists (select 1 from public.public_holidays h where h.day = p_day);
$$;

create or replace function public.working_days(p_company uuid, p_from date, p_to date) returns numeric
language sql stable security definer set search_path = public as $$
  select count(*)::numeric from generate_series(p_from, p_to, interval '1 day') g(d)
  where public.is_working_day(p_company, g.d::date);
$$;

-- ---------- 2) leave ----------
create table public.leave_types (
  code               text primary key,
  name_en            text not null,
  name_ar            text not null,
  paid               boolean not null default true,
  annual_days        numeric(5,1) not null default 0,
  accrual            text not null default 'yearly' check (accrual in ('monthly','yearly','none')),
  requires_attachment boolean not null default false,
  is_active          boolean not null default true,
  sort_order         int not null default 100
);
insert into public.leave_types (code,name_en,name_ar,paid,annual_days,accrual,requires_attachment,sort_order) values
 ('annual','Annual leave','إجازة سنوية',true,30,'monthly',false,10),
 ('sick','Sick leave','إجازة مرضية',true,15,'yearly',true,20),
 ('sick_half','Sick leave (half pay)','إجازة مرضية بنصف أجر',true,30,'yearly',true,25),
 ('maternity','Maternity leave','إجازة أمومة',true,60,'yearly',true,30),
 ('parental','Parental leave','إجازة والدية',true,5,'yearly',false,40),
 ('bereavement','Bereavement leave','إجازة حداد',true,5,'yearly',false,50),
 ('hajj','Hajj leave','إجازة الحج',false,30,'none',true,60),
 ('study','Study leave','إجازة دراسية',true,10,'yearly',true,70),
 ('unpaid','Unpaid leave','إجازة بدون راتب',false,0,'none',false,80)
on conflict do nothing;

create table public.leave_requests (
  id               uuid primary key default gen_random_uuid(),
  person_id        uuid not null references public.people(id) on delete cascade,
  company_id       uuid not null references public.companies(id) on delete cascade,
  leave_type       text not null references public.leave_types(code),
  start_date       date not null,
  end_date         date not null,
  days             numeric(5,1) not null default 0,
  reason           text,
  attachment_path  text,
  status           text not null default 'pending' check (status in ('pending','manager_approved','approved','rejected','cancelled')),
  manager_person_id uuid references public.people(id),
  manager_note     text,
  manager_at       timestamptz,
  hr_by            uuid,
  hr_note          text,
  hr_at            timestamptz,
  created_by       uuid default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (end_date >= start_date)
);
create index leave_requests_person_idx on public.leave_requests (person_id, start_date);
create index leave_requests_company_idx on public.leave_requests (company_id, status);

create table public.leave_adjustments (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  leave_type  text not null references public.leave_types(code),
  year        int not null default extract(year from current_date),
  days        numeric(5,1) not null,           -- + adds balance, − removes (e.g. carry-over, encashment)
  note        text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);

-- fill company, manager and day count automatically
create or replace function public.leave_requests_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
    select manager_person_id into new.manager_person_id from public.employments
      where person_id = new.person_id and company_id = new.company_id;
    if exists (select 1 from public.leave_requests r
               where r.person_id = new.person_id and r.status in ('pending','manager_approved','approved')
                 and daterange(r.start_date, r.end_date, '[]') && daterange(new.start_date, new.end_date, '[]')) then
      raise exception 'LEAVE_OVERLAP: another request covers these dates';
    end if;
  end if;
  new.days := public.working_days(new.company_id, new.start_date, new.end_date);
  return new;
end $$;
create trigger leave_requests_before_trg before insert or update of start_date, end_date on public.leave_requests
  for each row execute function public.leave_requests_before();
create trigger leave_requests_updated_at before update on public.leave_requests for each row execute function public.set_updated_at();
create trigger leave_requests_audit after insert or update or delete on public.leave_requests for each row execute function public.audit_trigger();

-- balance per type for a year
create or replace function public.leave_balances(p_person uuid, p_year int default extract(year from current_date)::int)
returns table (leave_type text, name_en text, name_ar text, entitled numeric, accrued numeric, taken numeric, pending numeric, adjusted numeric, balance numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_hire date; v_from date; v_months numeric;
begin
  if not public.can_view_person(p_person) then raise exception 'NOT_ALLOWED'; end if;
  select min(hire_date) into v_hire from public.employments where person_id = p_person and status <> 'terminated';
  v_from := greatest(make_date(p_year,1,1), coalesce(v_hire, make_date(p_year,1,1)));
  v_months := greatest(0, least(12, (extract(year from age(least(current_date, make_date(p_year,12,31)) + 1, v_from))*12
                                    + extract(month from age(least(current_date, make_date(p_year,12,31)) + 1, v_from)))));
  return query
  select t.code, t.name_en, t.name_ar, t.annual_days,
    case t.accrual when 'monthly' then round(t.annual_days * v_months / 12, 1)
                   when 'yearly'  then t.annual_days else 0 end,
    coalesce(sum(r.days) filter (where r.status = 'approved'), 0),
    coalesce(sum(r.days) filter (where r.status in ('pending','manager_approved')), 0),
    coalesce((select sum(a.days) from public.leave_adjustments a where a.person_id = p_person and a.leave_type = t.code and a.year = p_year), 0),
    0::numeric
  from public.leave_types t
  left join public.leave_requests r on r.person_id = p_person and r.leave_type = t.code
        and extract(year from r.start_date) = p_year
  where t.is_active
  group by t.code, t.name_en, t.name_ar, t.annual_days, t.accrual, t.sort_order
  order by t.sort_order;
end $$;

-- balance column = accrued + adjusted − taken (wrapper so the UI gets it computed)
create or replace function public.my_leave_balances(p_person uuid, p_year int default extract(year from current_date)::int)
returns table (leave_type text, name_en text, name_ar text, entitled numeric, accrued numeric, taken numeric, pending numeric, adjusted numeric, balance numeric)
language sql stable security definer set search_path = public as $$
  select b.leave_type, b.name_en, b.name_ar, b.entitled, b.accrued, b.taken, b.pending, b.adjusted,
         b.accrued + b.adjusted - b.taken
  from public.leave_balances(p_person, p_year) b;
$$;

-- decide: manager first, then HR (HR can decide directly)
create or replace function public.decide_leave(p_id uuid, p_approve boolean, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare r public.leave_requests;
begin
  select * into r from public.leave_requests where id = p_id for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if r.status not in ('pending','manager_approved') then raise exception 'ALREADY_DECIDED'; end if;
  perform set_config('hr.bypass', 'on', true);
  if public.is_hr_of_company(r.company_id) then
    update public.leave_requests set status = case when p_approve then 'approved' else 'rejected' end,
      hr_by = auth.uid(), hr_note = p_note, hr_at = now() where id = p_id;
  elsif r.status = 'pending' and r.manager_person_id = public.my_person_id() then
    update public.leave_requests set status = case when p_approve then 'manager_approved' else 'rejected' end,
      manager_note = p_note, manager_at = now() where id = p_id;
  else
    raise exception 'NOT_ALLOWED';
  end if;
  return (select status from public.leave_requests where id = p_id);
end $$;

-- ---------- 3) shifts & attendance ----------
create table public.shifts (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id) on delete cascade,
  name        text not null,
  start_time  time not null,
  end_time    time not null,
  color       text not null default '#cfe3ff',
  unique (company_id, name)
);

create table public.shift_assignments (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  shift_id    uuid references public.shifts(id) on delete cascade,  -- null = day off
  office_id   uuid references public.offices(id) on delete set null,
  published   boolean not null default false,
  unique (person_id, day)
);

create table public.attendance (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null default current_date,
  check_in    timestamptz,
  check_out   timestamptz,
  in_lat numeric(9,6), in_lng numeric(9,6), out_lat numeric(9,6), out_lng numeric(9,6),
  office_id   uuid references public.offices(id) on delete set null,
  in_distance_m int,
  source      text not null default 'mobile' check (source in ('mobile','manual','biometric','import')),
  note        text,
  edited_by   uuid,
  created_at  timestamptz not null default now(),
  unique (person_id, day)
);
create index attendance_company_day_idx on public.attendance (company_id, day);
create trigger attendance_audit after insert or update or delete on public.attendance for each row execute function public.audit_trigger();

create or replace function public.distance_m(lat1 numeric, lng1 numeric, lat2 numeric, lng2 numeric) returns int
language sql immutable as $$
  select round(6371000 * 2 * asin(sqrt(power(sin(radians(lat2-lat1)/2),2)
         + cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lng2-lng1)/2),2))))::int
$$;

-- employee clocks in / out from the phone (Dubai time)
create or replace function public.clock(p_action text, p_lat numeric default null, p_lng numeric default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.my_person_id(); v_co uuid; v_day date := (now() at time zone 'Asia/Dubai')::date;
        v_office uuid; v_dist int; v_row public.attendance;
begin
  if v_me is null then raise exception 'NO_PROFILE'; end if;
  v_co := public.sponsor_company(v_me);
  if p_lat is not null then
    select o.id, public.distance_m(p_lat, p_lng, o.latitude, o.longitude) into v_office, v_dist
    from public.offices o where o.company_id = v_co and o.latitude is not null and o.is_active
    order by public.distance_m(p_lat, p_lng, o.latitude, o.longitude) limit 1;
  end if;
  if p_action = 'in' then
    insert into public.attendance (person_id, company_id, day, check_in, in_lat, in_lng, office_id, in_distance_m)
    values (v_me, v_co, v_day, now(), p_lat, p_lng, v_office, v_dist)
    on conflict (person_id, day) do update set check_in = coalesce(public.attendance.check_in, excluded.check_in)
    returning * into v_row;
  elsif p_action = 'out' then
    update public.attendance set check_out = now(), out_lat = p_lat, out_lng = p_lng
    where person_id = v_me and day = v_day returning * into v_row;
    if v_row.id is null then raise exception 'NOT_CHECKED_IN'; end if;
  else raise exception 'BAD_ACTION'; end if;
  return to_jsonb(v_row) || jsonb_build_object('outside_geofence',
     coalesce(v_dist > (select geofence_radius_m from public.offices where id = v_office), false));
end $$;

-- exceptions waiting for HR decision (late / early / absent / overtime)
create table public.attendance_exceptions (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  kind        text not null check (kind in ('late','early','absent','overtime')),
  minutes     int not null default 0,
  amount      numeric(12,2) not null default 0,           -- AED impact computed from salary
  status      text not null default 'pending' check (status in ('pending','to_payroll','to_timeoff','rejected','processed')),
  payroll_run_id uuid,
  decided_by  uuid,
  created_at  timestamptz not null default now(),
  unique (person_id, day, kind)
);

-- ---------- 4) self-service ----------
create table public.letter_requests (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  letter_type text not null check (letter_type in ('salary_certificate','employment','noc','bank','other')),
  addressee   text,
  purpose     text,
  status      text not null default 'pending' check (status in ('pending','issued','rejected','cancelled')),
  hr_note     text,
  issued_at   timestamptz,
  created_at  timestamptz not null default now()
);

create table public.expense_claims (
  id           uuid primary key default gen_random_uuid(),
  person_id    uuid not null references public.people(id) on delete cascade,
  company_id   uuid not null references public.companies(id) on delete cascade,
  category     text not null check (category in ('fuel','mileage','travel','meals','visa','phone','supplies','other')),
  spend_date   date not null,
  amount       numeric(12,2) not null check (amount > 0),
  description  text,
  receipt_path text,
  status       text not null default 'pending' check (status in ('pending','approved','rejected','in_payroll','paid','cancelled')),
  payroll_run_id uuid,
  decided_by   uuid,
  decided_at   timestamptz,
  created_at   timestamptz not null default now()
);

create table public.loans (
  id            uuid primary key default gen_random_uuid(),
  person_id     uuid not null references public.people(id) on delete cascade,
  company_id    uuid not null references public.companies(id) on delete cascade,
  kind          text not null default 'advance' check (kind in ('advance','loan')),
  total         numeric(12,2) not null check (total > 0),
  installments  int not null default 1 check (installments between 1 and 60),
  start_month   date not null default public.first_of_month(current_date),
  reason        text,
  status        text not null default 'requested' check (status in ('requested','active','closed','rejected','cancelled')),
  decided_by    uuid,
  created_at    timestamptz not null default now()
);

create table public.assets (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  person_id    uuid references public.people(id) on delete set null,
  name         text not null,
  category     text,
  serial_no    text,
  assigned_at  date,
  returned_at  date,
  note         text,
  created_at   timestamptz not null default now()
);

create table public.announcements (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid references public.companies(id) on delete cascade,   -- null = all companies
  title       text not null,
  body        text,
  pinned      boolean not null default false,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);

-- ---------- 5) performance ----------
create table public.kpi_goals (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  period      text not null,               -- e.g. 2026-Q4
  title       text not null,
  unit        text,
  target      numeric(14,2),
  actual      numeric(14,2),
  weight      numeric(5,2) not null default 1,
  created_at  timestamptz not null default now()
);

create table public.reviews (
  id                 uuid primary key default gen_random_uuid(),
  person_id          uuid not null references public.people(id) on delete cascade,
  company_id         uuid not null references public.companies(id) on delete cascade,
  period             text not null,
  reviewer_person_id uuid references public.people(id),
  rating             int check (rating between 1 and 5),
  strengths          text,
  improvements       text,
  status             text not null default 'draft' check (status in ('draft','submitted','acknowledged')),
  created_at         timestamptz not null default now(),
  unique (person_id, company_id, period)
);

-- ---------- 6) payroll ----------
create table public.salary_structures (
  id              uuid primary key default gen_random_uuid(),
  person_id       uuid not null references public.people(id) on delete cascade,
  company_id      uuid not null references public.companies(id) on delete cascade,
  effective_from  date not null,
  basic           numeric(12,2) not null check (basic >= 0),
  housing         numeric(12,2) not null default 0,
  transport       numeric(12,2) not null default 0,
  other           numeric(12,2) not null default 0,
  payment_method  text not null default 'wps' check (payment_method in ('wps','cash','cheque','exchange')),
  bank_name       text,
  iban            text,
  routing_code    text,           -- employee bank / exchange agent routing code (WPS)
  created_at      timestamptz not null default now(),
  unique (person_id, company_id, effective_from)
);
create trigger salary_structures_audit after insert or update or delete on public.salary_structures for each row execute function public.audit_trigger();

create or replace function public.salary_at(p_person uuid, p_company uuid, p_day date)
returns public.salary_structures language sql stable security definer set search_path = public as $$
  select * from public.salary_structures
  where person_id = p_person and company_id = p_company and effective_from <= p_day
  order by effective_from desc limit 1;
$$;

create table public.payroll_adjustments (
  id           uuid primary key default gen_random_uuid(),
  person_id    uuid not null references public.people(id) on delete cascade,
  company_id   uuid not null references public.companies(id) on delete cascade,
  month        date not null,          -- first day of the payroll month
  kind         text not null check (kind in ('addition','deduction')),
  category     text not null default 'other' check (category in ('commission','bonus','overtime','allowance','expense','absence','late','loan','penalty','other')),
  amount       numeric(12,2) not null check (amount > 0),
  note         text,
  payroll_run_id uuid,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now()
);
create index payroll_adjustments_month_idx on public.payroll_adjustments (company_id, month);
create trigger payroll_adjustments_audit after insert or update or delete on public.payroll_adjustments for each row execute function public.audit_trigger();

create table public.payroll_runs (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies(id) on delete cascade,
  month         date not null,
  status        text not null default 'draft' check (status in ('draft','approved','paid')),
  employees     int not null default 0,
  total_gross   numeric(14,2) not null default 0,
  total_additions numeric(14,2) not null default 0,
  total_deductions numeric(14,2) not null default 0,
  total_net     numeric(14,2) not null default 0,
  created_by    uuid default auth.uid(),
  approved_by   uuid,
  approved_at   timestamptz,
  paid_at       timestamptz,
  created_at    timestamptz not null default now(),
  unique (company_id, month)
);

create table public.payroll_lines (
  id              uuid primary key default gen_random_uuid(),
  run_id          uuid not null references public.payroll_runs(id) on delete cascade,
  person_id       uuid not null references public.people(id) on delete cascade,
  company_id      uuid not null references public.companies(id) on delete cascade,
  basic           numeric(12,2) not null default 0,
  housing         numeric(12,2) not null default 0,
  transport       numeric(12,2) not null default 0,
  other           numeric(12,2) not null default 0,
  days_in_month   int not null default 30,
  days_payable    numeric(5,1) not null default 30,
  unpaid_days     numeric(5,1) not null default 0,
  fixed_pay       numeric(12,2) not null default 0,     -- prorated basic + allowances
  additions       numeric(12,2) not null default 0,
  deductions      numeric(12,2) not null default 0,
  net             numeric(12,2) not null default 0,
  payment_method  text,
  iban            text,
  routing_code    text,
  mohre_person_no text,
  items           jsonb not null default '[]',
  unique (run_id, person_id)
);

-- build / rebuild the draft payroll of one company for one month
create or replace function public.generate_payroll(p_company uuid, p_month date)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_month date := public.first_of_month(p_month);
  v_end   date := (public.first_of_month(p_month) + interval '1 month - 1 day')::date;
  v_run   public.payroll_runs; e record; s public.salary_structures;
  v_fixed numeric; v_days numeric; v_unpaid numeric; v_add numeric; v_ded numeric; v_items jsonb; v_daily numeric;
begin
  if not public.is_hr_of_company(p_company) then raise exception 'NOT_ALLOWED'; end if;
  select * into v_run from public.payroll_runs where company_id = p_company and month = v_month;
  if v_run.id is not null and v_run.status <> 'draft' then raise exception 'RUN_LOCKED: payroll already approved'; end if;
  if v_run.id is null then
    insert into public.payroll_runs (company_id, month) values (p_company, v_month) returning * into v_run;
  end if;
  -- release items linked to the previous draft
  delete from public.payroll_lines where run_id = v_run.id;
  update public.payroll_adjustments set payroll_run_id = null where payroll_run_id = v_run.id;
  update public.expense_claims set payroll_run_id = null, status = 'approved' where payroll_run_id = v_run.id;
  update public.attendance_exceptions set payroll_run_id = null, status = 'to_payroll' where payroll_run_id = v_run.id;
  delete from public.payroll_adjustments where payroll_run_id is null and month = v_month and company_id = p_company
    and category in ('loan','expense','absence','late','overtime') and note like 'auto:%';

  for e in select em.* from public.employments em
           where em.company_id = p_company and em.is_sponsor
             and em.hire_date <= v_end and (em.end_date is null or em.end_date >= v_month)
             and (em.status <> 'terminated' or em.end_date between v_month and v_end)
  loop
    s := public.salary_at(e.person_id, p_company, v_end);
    if s.id is null then continue; end if;
    v_items := '[]'::jsonb;
    -- days payable (30-day month convention, prorated for joiners / leavers)
    v_days := 30 - greatest(0, (greatest(e.hire_date, v_month) - v_month))
                 - greatest(0, (v_end - least(coalesce(e.end_date, v_end), v_end)));
    v_days := greatest(0, least(30, v_days));
    select coalesce(sum(public.working_days(p_company, greatest(r.start_date, v_month), least(r.end_date, v_end))), 0)
      into v_unpaid from public.leave_requests r join public.leave_types t on t.code = r.leave_type
      where r.person_id = e.person_id and r.status = 'approved' and not t.paid
        and r.start_date <= v_end and r.end_date >= v_month;
    v_daily := (s.basic + s.housing + s.transport + s.other) / 30;
    v_fixed := round(v_daily * greatest(0, v_days - v_unpaid), 2);

    -- loans: one installment per active loan
    insert into public.payroll_adjustments (person_id, company_id, month, kind, category, amount, note)
      select l.person_id, p_company, v_month, 'deduction', 'loan', round(l.total / l.installments, 2), 'auto:loan ' || l.id
      from public.loans l where l.person_id = e.person_id and l.company_id = p_company and l.status = 'active'
        and l.start_month <= v_month and v_month < (l.start_month + make_interval(months => l.installments));
    -- approved expense claims
    insert into public.payroll_adjustments (person_id, company_id, month, kind, category, amount, note)
      select c.person_id, p_company, v_month, 'addition', 'expense', c.amount, 'auto:expense ' || c.id
      from public.expense_claims c where c.person_id = e.person_id and c.company_id = p_company and c.status = 'approved' and c.payroll_run_id is null;
    update public.expense_claims set status = 'in_payroll', payroll_run_id = v_run.id
      where person_id = e.person_id and company_id = p_company and status = 'approved' and payroll_run_id is null;
    -- attendance exceptions sent to payroll
    insert into public.payroll_adjustments (person_id, company_id, month, kind, category, amount, note)
      select x.person_id, p_company, v_month, case when x.kind = 'overtime' then 'addition' else 'deduction' end,
             case when x.kind = 'overtime' then 'overtime' when x.kind = 'absent' then 'absence' else 'late' end,
             x.amount, 'auto:attendance ' || x.id
      from public.attendance_exceptions x where x.person_id = e.person_id and x.company_id = p_company
        and x.status = 'to_payroll' and x.payroll_run_id is null and x.amount > 0 and x.day <= v_end;
    update public.attendance_exceptions set payroll_run_id = v_run.id
      where person_id = e.person_id and company_id = p_company and status = 'to_payroll' and payroll_run_id is null and day <= v_end;

    update public.payroll_adjustments set payroll_run_id = v_run.id
      where person_id = e.person_id and company_id = p_company and month = v_month and payroll_run_id is null;
    select coalesce(sum(amount) filter (where kind = 'addition'), 0), coalesce(sum(amount) filter (where kind = 'deduction'), 0),
           coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'category', category, 'amount', amount, 'note', note)), '[]')
      into v_add, v_ded, v_items
      from public.payroll_adjustments where payroll_run_id = v_run.id and person_id = e.person_id;

    insert into public.payroll_lines (run_id, person_id, company_id, basic, housing, transport, other, days_payable, unpaid_days,
      fixed_pay, additions, deductions, net, payment_method, iban, routing_code, mohre_person_no, items)
    values (v_run.id, e.person_id, p_company, s.basic, s.housing, s.transport, s.other, v_days, v_unpaid,
      v_fixed, v_add, v_ded, round(v_fixed + v_add - v_ded, 2), s.payment_method, s.iban, s.routing_code, e.mohre_person_no, v_items);
  end loop;

  update public.payroll_runs r set
    employees = (select count(*) from public.payroll_lines where run_id = r.id),
    total_gross = (select coalesce(sum(fixed_pay),0) from public.payroll_lines where run_id = r.id),
    total_additions = (select coalesce(sum(additions),0) from public.payroll_lines where run_id = r.id),
    total_deductions = (select coalesce(sum(deductions),0) from public.payroll_lines where run_id = r.id),
    total_net = (select coalesce(sum(net),0) from public.payroll_lines where run_id = r.id)
  where r.id = v_run.id;
  return v_run.id;
end $$;

create or replace function public.set_payroll_status(p_run uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.payroll_runs;
begin
  select * into r from public.payroll_runs where id = p_run;
  if not public.is_hr_of_company(r.company_id) then raise exception 'NOT_ALLOWED'; end if;
  if p_status = 'approved' and r.status = 'draft' then
    update public.payroll_runs set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_run;
  elsif p_status = 'draft' and r.status = 'approved' then
    update public.payroll_runs set status = 'draft', approved_by = null, approved_at = null where id = p_run;
  elsif p_status = 'paid' and r.status = 'approved' then
    update public.payroll_runs set status = 'paid', paid_at = now() where id = p_run;
    update public.expense_claims set status = 'paid' where payroll_run_id = p_run;
    update public.attendance_exceptions set status = 'processed' where payroll_run_id = p_run;
    update public.loans l set status = 'closed'
      where l.company_id = r.company_id and l.status = 'active'
        and (l.start_month + make_interval(months => l.installments - 1)) <= r.month;
  else
    raise exception 'BAD_STATUS_CHANGE';
  end if;
end $$;

-- attendance exceptions for a day range (runs per company)
create or replace function public.generate_attendance_exceptions(p_company uuid, p_from date, p_to date)
returns int language plpgsql security definer set search_path = public as $$
declare ws public.work_schedules; e record; d date; a public.attendance; sa record; v_start time; v_end time;
        v_daily numeric; s public.salary_structures; n int := 0; v_min int;
begin
  if not public.is_hr_of_company(p_company) then raise exception 'NOT_ALLOWED'; end if;
  select * into ws from public.work_schedules where company_id = p_company;
  for e in select * from public.employments where company_id = p_company and status <> 'terminated' and is_sponsor loop
    s := public.salary_at(e.person_id, p_company, p_to);
    v_daily := coalesce((s.basic + s.housing + s.transport + s.other) / 30, 0);
    for d in select g::date from generate_series(greatest(p_from, e.hire_date), least(p_to, current_date - 1), interval '1 day') g loop
      select sa2.*, sh.start_time st, sh.end_time et into sa from public.shift_assignments sa2 left join public.shifts sh on sh.id = sa2.shift_id
        where sa2.person_id = e.person_id and sa2.day = d;
      if sa.id is not null and sa.shift_id is null then continue; end if;                 -- scheduled day off
      if sa.id is null and not public.is_working_day(p_company, d) then continue; end if;
      if exists (select 1 from public.leave_requests r where r.person_id = e.person_id and r.status = 'approved' and d between r.start_date and r.end_date) then continue; end if;
      v_start := coalesce(sa.st, ws.start_time); v_end := coalesce(sa.et, ws.end_time);
      select * into a from public.attendance where person_id = e.person_id and day = d;
      if a.id is null or a.check_in is null then
        insert into public.attendance_exceptions (person_id, company_id, day, kind, minutes, amount)
        values (e.person_id, p_company, d, 'absent', 0, round(v_daily, 2)) on conflict do nothing; n := n + 1;
        continue;
      end if;
      v_min := extract(epoch from ((a.check_in at time zone 'Asia/Dubai')::time - v_start)) / 60;
      if v_min > ws.grace_minutes then
        insert into public.attendance_exceptions (person_id, company_id, day, kind, minutes, amount)
        values (e.person_id, p_company, d, 'late', v_min, round(v_daily / ws.daily_hours / 60 * v_min, 2)) on conflict do nothing; n := n + 1;
      end if;
      if a.check_out is not null then
        v_min := extract(epoch from (v_end - (a.check_out at time zone 'Asia/Dubai')::time)) / 60;
        if v_min > ws.grace_minutes then
          insert into public.attendance_exceptions (person_id, company_id, day, kind, minutes, amount)
          values (e.person_id, p_company, d, 'early', v_min, round(v_daily / ws.daily_hours / 60 * v_min, 2)) on conflict do nothing; n := n + 1;
        elsif -v_min >= 30 then
          insert into public.attendance_exceptions (person_id, company_id, day, kind, minutes, amount)
          values (e.person_id, p_company, d, 'overtime', -v_min, round(s.basic / 30 / ws.daily_hours / 60 * (-v_min) * ws.overtime_rate, 2)) on conflict do nothing; n := n + 1;
        end if;
      end if;
    end loop;
  end loop;
  return n;
end $$;

-- end of service gratuity (UAE Labour Law, Federal Decree-Law 33/2021):
-- 21 days' basic per year for the first 5 years, 30 days per year after; < 1 year = nothing;
-- total capped at 2 years' wage. Unused annual leave paid on basic.
create or replace function public.calc_end_of_service(p_employment uuid, p_end date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare e public.employments; s public.salary_structures; v_days int; v_years numeric; v_daily numeric;
        v_grat numeric; v_leave numeric; v_month_pay numeric; v_cap numeric;
begin
  select * into e from public.employments where id = p_employment;
  if not public.is_hr_of_company(e.company_id) then raise exception 'NOT_ALLOWED'; end if;
  s := public.salary_at(e.person_id, e.company_id, p_end);
  if s.id is null then raise exception 'NO_SALARY: add a salary structure first'; end if;
  v_days := (p_end - e.hire_date) + 1;
  v_years := round(v_days / 365.0, 4);
  v_daily := s.basic / 30;
  if v_years < 1 then v_grat := 0;
  elsif v_years <= 5 then v_grat := v_daily * 21 * v_years;
  else v_grat := v_daily * 21 * 5 + v_daily * 30 * (v_years - 5); end if;
  v_cap := (s.basic + s.housing + s.transport + s.other) * 24;
  v_grat := round(least(v_grat, v_cap), 2);
  select coalesce(balance, 0) into v_leave from public.my_leave_balances(e.person_id, extract(year from p_end)::int) where leave_type = 'annual';
  v_month_pay := round((s.basic + s.housing + s.transport + s.other) / 30 * least(extract(day from p_end), 30), 2);
  return jsonb_build_object('hire_date', e.hire_date, 'end_date', p_end, 'service_days', v_days, 'service_years', round(v_years, 2),
    'basic', s.basic, 'gross', s.basic + s.housing + s.transport + s.other,
    'gratuity', v_grat, 'leave_days', greatest(v_leave, 0), 'leave_pay', round(greatest(v_leave, 0) * v_daily, 2),
    'final_month_pay', v_month_pay,
    'loans_outstanding', coalesce((select sum(l.total) from public.loans l where l.person_id = e.person_id and l.company_id = e.company_id and l.status = 'active'), 0),
    'total', round(v_grat + greatest(v_leave, 0) * v_daily + v_month_pay, 2));
end $$;

create or replace function public.finalize_exit(p_employment uuid, p_end date, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare e public.employments;
begin
  select * into e from public.employments where id = p_employment;
  if not public.is_hr_of_company(e.company_id) then raise exception 'NOT_ALLOWED'; end if;
  update public.employments set status = 'terminated', end_date = p_end, end_reason = p_reason where id = p_employment;
end $$;

-- ---------- 7) guards: only HR (or the deciding manager via RPC) changes statuses ----------
create or replace function public.guard_request_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_hr_of_company(new.company_id) then return new; end if;
  if coalesce(current_setting('hr.bypass', true), '') = 'on' then return new; end if;   -- set by decide_leave()
  if tg_op = 'INSERT' then
    new.status := case tg_table_name when 'loans' then 'requested' else 'pending' end;
    if tg_table_name = 'expense_claims' then new.payroll_run_id := null; end if;
    return new;
  end if;
  if new.status is distinct from old.status and new.status <> 'cancelled' then
    raise exception 'NOT_ALLOWED: only HR can change the status';
  end if;
  if old.status not in ('pending','requested') then raise exception 'NOT_ALLOWED: request already decided'; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['leave_requests','letter_requests','expense_claims','loans'] loop
    execute format('create trigger %I_guard before insert or update on public.%I for each row execute function public.guard_request_status()', t, t);
  end loop; end $$;

-- ---------- 8) RLS ----------
do $$ declare t text; begin
  foreach t in array array['public_holidays','work_schedules','leave_types','leave_requests','leave_adjustments','shifts','shift_assignments',
     'attendance','attendance_exceptions','letter_requests','expense_claims','loans','assets','announcements','kpi_goals','reviews',
     'salary_structures','payroll_adjustments','payroll_runs','payroll_lines'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop; end $$;

-- reference data: everyone signed-in reads, super admin writes
create policy ph_select on public.public_holidays for select to authenticated using (true);
create policy ph_write  on public.public_holidays for all to authenticated using (public.is_super_admin() or exists (select public.hr_company_ids())) with check (public.is_super_admin() or exists (select public.hr_company_ids()));
create policy lt_select on public.leave_types for select to authenticated using (true);
create policy lt_write  on public.leave_types for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy ws_select on public.work_schedules for select to authenticated using (public.is_hr_of_company(company_id) or company_id in (select public.my_company_ids()));
create policy ws_write  on public.work_schedules for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy sh_select on public.shifts for select to authenticated using (public.is_hr_of_company(company_id) or company_id in (select public.my_company_ids()));
create policy sh_write  on public.shifts for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));

-- person-owned requests: self + HR of company + direct manager read; self creates; HR manages
do $$ declare t text; begin
  foreach t in array array['leave_requests','letter_requests','expense_claims','loans'] loop
    execute format('create policy %I_select on public.%I for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id))', t, t);
    execute format('create policy %I_insert on public.%I for insert to authenticated with check (person_id = public.my_person_id() or public.is_hr_of_company(company_id))', t, t);
    execute format('create policy %I_update on public.%I for update to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id)) with check (person_id = public.my_person_id() or public.is_hr_of_company(company_id))', t, t);
    execute format('create policy %I_delete on public.%I for delete to authenticated using (public.is_hr_of_company(company_id))', t, t);
  end loop; end $$;

-- HR-managed, visible to self (+ manager where useful)
create policy la_select on public.leave_adjustments for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy la_write  on public.leave_adjustments for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy sa_select on public.shift_assignments for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy sa_write  on public.shift_assignments for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy at_select on public.attendance for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy at_write  on public.attendance for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy ax_select on public.attendance_exceptions for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy ax_write  on public.attendance_exceptions for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy as_select on public.assets for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy as_write  on public.assets for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy an_select on public.announcements for select to authenticated using (company_id is null or company_id in (select public.my_company_ids()) or public.is_hr_of_company(company_id));
create policy an_write  on public.announcements for all to authenticated using (public.is_super_admin() or (company_id is not null and public.is_hr_of_company(company_id))) with check (public.is_super_admin() or (company_id is not null and public.is_hr_of_company(company_id)));
create policy kg_select on public.kpi_goals for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy kg_write  on public.kpi_goals for all to authenticated using (public.is_hr_of_company(company_id) or public.is_manager_of(person_id)) with check (public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy rv_select on public.reviews for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy rv_write  on public.reviews for all to authenticated using (public.is_hr_of_company(company_id) or public.is_manager_of(person_id)) with check (public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy rv_ack    on public.reviews for update to authenticated using (person_id = public.my_person_id() and status = 'submitted') with check (person_id = public.my_person_id() and status = 'acknowledged');

-- salary data: HR of the paying company + the employee (managers never)
create policy ss_select on public.salary_structures for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy ss_write  on public.salary_structures for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy pa_select on public.payroll_adjustments for select to authenticated using (public.is_hr_of_company(company_id));
create policy pa_write  on public.payroll_adjustments for all to authenticated using (public.is_hr_of_company(company_id) and payroll_run_id is null) with check (public.is_hr_of_company(company_id));
create policy pr_select on public.payroll_runs for select to authenticated using (public.is_hr_of_company(company_id));
create policy pr_write  on public.payroll_runs for delete to authenticated using (public.is_hr_of_company(company_id) and status = 'draft');
create or replace function public.run_released(p_run uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.payroll_runs where id = p_run and status in ('approved','paid'));
$$;
create policy pl_select on public.payroll_lines for select to authenticated using (public.is_hr_of_company(company_id)
  or (person_id = public.my_person_id() and public.run_released(run_id)));
-- employees may read the month/status of runs that contain their released payslip
create policy pr_select_own on public.payroll_runs for select to authenticated using (status in ('approved','paid')
  and exists (select 1 from public.payroll_lines l where l.run_id = id and l.person_id = public.my_person_id()));

-- ---------- 9) RPC grants ----------
do $$ declare f text; begin
  foreach f in array array['leave_balances(uuid,int)','my_leave_balances(uuid,int)','decide_leave(uuid,boolean,text)','clock(text,numeric,numeric)',
     'generate_payroll(uuid,date)','set_payroll_status(uuid,text)','generate_attendance_exceptions(uuid,date,date)',
     'calc_end_of_service(uuid,date)','finalize_exit(uuid,date,text)','working_days(uuid,date,date)','sponsor_company(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop; end $$;

-- UAE public holidays 2027 (approximate Islamic dates; adjust when officially announced)
insert into public.public_holidays (day, name_en, name_ar) values
 ('2027-01-01','New Year''s Day','رأس السنة الميلادية'),
 ('2027-03-09','Eid Al Fitr','عيد الفطر'),('2027-03-10','Eid Al Fitr','عيد الفطر'),('2027-03-11','Eid Al Fitr','عيد الفطر'),
 ('2027-05-15','Arafat Day','يوم عرفة'),('2027-05-16','Eid Al Adha','عيد الأضحى'),('2027-05-17','Eid Al Adha','عيد الأضحى'),('2027-05-18','Eid Al Adha','عيد الأضحى'),
 ('2027-06-06','Islamic New Year','رأس السنة الهجرية'),
 ('2027-08-15','Prophet''s Birthday','المولد النبوي'),
 ('2027-12-01','Commemoration Day','يوم الشهيد'),('2027-12-02','National Day','اليوم الوطني'),('2027-12-03','National Day','اليوم الوطني'),
 ('2026-12-02','National Day','اليوم الوطني'),('2026-12-03','National Day','اليوم الوطني')
on conflict (day) do nothing;
