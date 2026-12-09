-- =====================================================================
-- HR System — 017: field visits (check-ins), custom notifications, report RPCs,
-- performance appraisal cycles, recognition wall (kudos + celebrations)
-- Safe to run more than once.
-- =====================================================================

-- =====================================================================
-- 1) FIELD VISITS ("check-ins" at a client, embassy, hotel, airport...)
-- =====================================================================
create table if not exists public.field_visits (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  visited_at  timestamptz not null default now(),
  place_name  text not null check (length(place_name) between 2 and 160),
  purpose     text not null default 'client' check (purpose in ('client','embassy','hotel','airport','supplier','government','office','other')),
  note        text,
  lat numeric(9,6), lng numeric(9,6), accuracy_m int,
  photo_path  text,
  created_at  timestamptz not null default now()
);
create index if not exists field_visits_person_idx on public.field_visits (person_id, visited_at desc);
create index if not exists field_visits_company_idx on public.field_visits (company_id, visited_at desc);

create or replace function public.field_visits_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- an employee can only log a visit for himself, at the current time
  if not public.is_hr_of_person(new.person_id) then
    if new.person_id is distinct from public.my_person_id() then raise exception 'NOT_ALLOWED'; end if;
    new.visited_at := now();
  end if;
  new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
  return new;
end $$;
drop trigger if exists field_visits_before_trg on public.field_visits;
create trigger field_visits_before_trg before insert on public.field_visits for each row execute function public.field_visits_before();

-- =====================================================================
-- 2) CUSTOM NOTIFICATIONS (HR → everyone / company / branch / department / one person)
-- =====================================================================
create table if not exists public.notices (
  id          uuid primary key default gen_random_uuid(),
  scope       text not null check (scope in ('all','company','office','department','person')),
  target_id   uuid,
  title       text not null,
  body        text,
  link        text,
  recipients  int not null default 0,
  sent_by     uuid default auth.uid(),
  created_at  timestamptz not null default now()
);

create or replace function public.send_notice(p_scope text, p_target uuid, p_title text, p_body text default null, p_link text default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid(); v_n int := 0; u uuid; v_co uuid;
begin
  if p_title is null or length(trim(p_title)) < 2 then raise exception 'BAD_TITLE'; end if;
  if p_link is not null and p_link !~ '^#[a-zA-Z0-9-]*$' then p_link := null; end if;
  if p_scope = 'all' then
    if not exists (select 1 from public.hr_company_ids()) and not public.is_super_admin() then raise exception 'NOT_ALLOWED'; end if;
  elsif p_scope = 'company' then v_co := p_target;
  elsif p_scope = 'office' then select company_id into v_co from public.offices where id = p_target;
  elsif p_scope = 'department' then select company_id into v_co from public.departments where id = p_target;
  elsif p_scope = 'person' then
    if not public.is_hr_of_person(p_target) then raise exception 'NOT_ALLOWED'; end if;
  else raise exception 'BAD_SCOPE';
  end if;
  if p_scope in ('company','office','department') and (v_co is null or not public.is_hr_of_company(v_co)) then raise exception 'NOT_ALLOWED'; end if;

  for u in
    select distinct p.user_id from public.people p join public.employments e on e.person_id = p.id
    where p.user_id is not null and p.is_active and e.status <> 'terminated'
      and case p_scope
            when 'all' then public.is_super_admin() or public.is_hr_of_company(e.company_id)
            when 'company' then e.company_id = p_target
            when 'office' then e.office_id = p_target
            when 'department' then e.department_id = p_target
            when 'person' then p.id = p_target end
  loop
    perform public.notify(u, 'notice', 'notice:' || v_id, p_title, p_title, p_body, p_body, coalesce(p_link, '#myHome'));
    v_n := v_n + 1;
  end loop;
  insert into public.notices (id, scope, target_id, title, body, link, recipients) values (v_id, p_scope, p_target, p_title, p_body, p_link, v_n);
  return v_n;
end $$;

-- =====================================================================
-- 3) REPORTS (HR sees their companies, managers see their team)
-- =====================================================================
create or replace function public.report_attendance(p_from date, p_to date, p_company uuid default null)
returns table (person_id uuid, company_id uuid, planned int, present int, absent int, late_days int, late_min int, early_days int,
               flagged_days int, wfh_days int, worked_min int, ot_min int, perm_min int)
language sql stable security definer set search_path = public as $$
  with d as (select * from public.attendance_days(p_from, least(p_to, (now() at time zone 'Asia/Dubai')::date), p_company)),
       ppl as (select distinct d.person_id, d.company_id from d where public.is_hr_of_person(d.person_id) or public.is_manager_of(d.person_id))
  select x.person_id, x.company_id,
    (select count(*) from d where d.person_id = x.person_id and (d.present or d.absent))::int,
    (select count(*) from d where d.person_id = x.person_id and d.present)::int,
    (select count(*) from d where d.person_id = x.person_id and d.absent)::int,
    (select count(*) from d where d.person_id = x.person_id and d.late_min > 0)::int,
    coalesce((select sum(d.late_min) from d where d.person_id = x.person_id), 0)::int,
    (select count(*) from d where d.person_id = x.person_id and d.early_min > 0)::int,
    (select count(*) from d where d.person_id = x.person_id and d.flagged)::int,
    (select count(*) from public.attendance a where a.person_id = x.person_id and a.mode = 'home' and a.day between p_from and p_to)::int,
    coalesce((select sum(extract(epoch from (a.check_out - a.check_in)) / 60) from public.attendance a where a.person_id = x.person_id and a.day between p_from and p_to and a.check_out is not null), 0)::int,
    coalesce((select sum(o.minutes) from public.overtime_requests o where o.person_id = x.person_id and o.status = 'approved' and o.day between p_from and p_to), 0)::int,
    coalesce((select sum(r.minutes) from public.permission_requests r where r.person_id = x.person_id and r.status = 'approved' and r.day between p_from and p_to), 0)::int
  from ppl x;
$$;

create or replace function public.report_leave_balances(p_company uuid default null)
returns table (person_id uuid, company_id uuid, leave_type text, entitled numeric, accrued numeric, taken numeric, pending numeric, adjusted numeric, balance numeric)
language sql stable security definer set search_path = public as $$
  select e.person_id, e.company_id, b.leave_type, b.entitled, b.accrued, b.taken, b.pending, b.adjusted, b.balance
  from public.employments e
  cross join lateral public.leave_balances(e.person_id) b
  where e.status <> 'terminated' and (p_company is null or e.company_id = p_company)
    and (e.is_sponsor or not exists (select 1 from public.employments e2 where e2.person_id = e.person_id and e2.is_sponsor and e2.status <> 'terminated'))
    and (public.is_hr_of_person(e.person_id) or public.is_manager_of(e.person_id));
$$;

-- =====================================================================
-- 4) PERFORMANCE APPRAISALS (cycles with weighted criteria, self + manager)
-- =====================================================================
create table if not exists public.review_cycles (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  name         text not null,
  period_start date not null,
  period_end   date not null,
  criteria     jsonb not null default '[]',   -- [{name, weight}]
  self_review  boolean not null default true,
  status       text not null default 'draft' check (status in ('draft','open','closed')),
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  check (period_end >= period_start)
);
create table if not exists public.appraisals (
  id                 uuid primary key default gen_random_uuid(),
  cycle_id           uuid not null references public.review_cycles(id) on delete cascade,
  person_id          uuid not null references public.people(id) on delete cascade,
  reviewer_person_id uuid references public.people(id) on delete set null,
  self_scores        jsonb, self_comment text, self_at timestamptz,
  mgr_scores         jsonb, mgr_comment text, mgr_at timestamptz,
  final_score        numeric(4,2),
  status             text not null default 'pending' check (status in ('pending','completed','acknowledged')),
  ack_at             timestamptz,
  created_at         timestamptz not null default now(),
  unique (cycle_id, person_id)
);

create or replace function public.open_review_cycle(p_cycle uuid)
returns int language plpgsql security definer set search_path = public as $$
declare c public.review_cycles; n int;
begin
  select * into c from public.review_cycles where id = p_cycle for update;
  if c.id is null then raise exception 'NOT_FOUND'; end if;
  if not public.is_hr_of_company(c.company_id) then raise exception 'NOT_ALLOWED'; end if;
  if jsonb_array_length(c.criteria) = 0 then raise exception 'NO_CRITERIA'; end if;
  insert into public.appraisals (cycle_id, person_id, reviewer_person_id)
  select c.id, e.person_id, e.manager_person_id from public.employments e
  where e.company_id = c.company_id and e.status <> 'terminated'
  on conflict (cycle_id, person_id) do nothing;
  get diagnostics n = row_count;
  update public.review_cycles set status = 'open' where id = c.id;
  -- let people know
  perform public.notify(public.user_of(a.person_id), 'appraisal', 'appr:' || a.id, 'بدأ تقييم الأداء: ' || c.name, 'Performance review started: ' || c.name, null, null, '#myAppraisals')
  from public.appraisals a where a.cycle_id = c.id and c.self_review;
  return n;
end $$;

create or replace function public.appraisal_score(p_criteria jsonb, p_scores jsonb)
returns numeric language sql immutable as $$
  select round(sum((p_scores ->> (i - 1)::text)::numeric * coalesce((c ->> 'weight')::numeric, 1)) / nullif(sum(coalesce((c ->> 'weight')::numeric, 1)), 0), 2)
  from jsonb_array_elements(p_criteria) with ordinality as t(c, i)
  where (p_scores ->> (i - 1)::text) is not null;
$$;

create or replace function public.submit_appraisal(p_id uuid, p_as text, p_scores jsonb, p_comment text default null)
returns text language plpgsql security definer set search_path = public as $$
declare a public.appraisals; c public.review_cycles; k text; v numeric;
begin
  select * into a from public.appraisals where id = p_id for update;
  if a.id is null then raise exception 'NOT_FOUND'; end if;
  select * into c from public.review_cycles where id = a.cycle_id;
  if c.status <> 'open' then raise exception 'CYCLE_NOT_OPEN'; end if;
  if jsonb_typeof(p_scores) <> 'object' then raise exception 'BAD_SCORES'; end if;
  for k, v in select key, value::numeric from jsonb_each_text(p_scores) loop
    if v < 1 or v > 5 then raise exception 'BAD_SCORES'; end if;
  end loop;
  if p_as = 'self' then
    if a.person_id is distinct from public.my_person_id() then raise exception 'NOT_ALLOWED'; end if;
    if a.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
    update public.appraisals set self_scores = p_scores, self_comment = p_comment, self_at = now() where id = p_id;
    if a.reviewer_person_id is not null then
      perform public.notify(public.user_of(a.reviewer_person_id), 'appraisal', 'appr-self:' || a.id, 'تقييم ذاتي جاهز لمراجعتك', 'Self-review ready for you',
        public.pname_ar(a.person_id), public.pname_en(a.person_id), '#appraisals');
    end if;
    return 'self_saved';
  elsif p_as = 'manager' then
    if not (a.reviewer_person_id = public.my_person_id() or public.is_hr_of_company(c.company_id)) or a.person_id = public.my_person_id() then raise exception 'NOT_ALLOWED'; end if;
    if a.status = 'acknowledged' then raise exception 'ALREADY_DECIDED'; end if;
    update public.appraisals set mgr_scores = p_scores, mgr_comment = p_comment, mgr_at = now(),
           final_score = public.appraisal_score(c.criteria, p_scores), status = 'completed' where id = p_id;
    perform public.notify(public.user_of(a.person_id), 'appraisal', 'appr-done:' || a.id, 'نتيجة تقييم الأداء جاهزة', 'Your performance review is ready', c.name, c.name, '#myAppraisals');
    return 'completed';
  end if;
  raise exception 'BAD_ACTION';
end $$;

create or replace function public.acknowledge_appraisal(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.appraisals set status = 'acknowledged', ack_at = now()
  where id = p_id and person_id = public.my_person_id() and status = 'completed';
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- =====================================================================
-- 5) RECOGNITION WALL (thank-you cards, birthdays, work anniversaries)
-- =====================================================================
create table if not exists public.kudos (
  id          uuid primary key default gen_random_uuid(),
  from_person uuid not null references public.people(id) on delete cascade,
  to_person   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  badge       text not null default 'thanks' check (badge in ('thanks','teamwork','customer_hero','above_beyond','innovator','helper','leader','star')),
  message     text not null check (length(message) between 2 and 500),
  created_at  timestamptz not null default now(),
  check (from_person <> to_person)
);
create index if not exists kudos_company_idx on public.kudos (company_id, created_at desc);

create or replace function public.kudos_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.from_person := public.my_person_id();
  if new.from_person is null then raise exception 'NO_PROFILE'; end if;
  if new.from_person = new.to_person then raise exception 'NOT_ALLOWED'; end if;
  -- both must work for the same company
  select e.company_id into new.company_id from public.employments e
  where e.person_id = new.to_person and e.status <> 'terminated'
    and e.company_id in (select company_id from public.employments where person_id = new.from_person and status <> 'terminated')
  order by e.is_sponsor desc limit 1;
  if new.company_id is null then raise exception 'NOT_ALLOWED'; end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists kudos_before_trg on public.kudos;
create trigger kudos_before_trg before insert on public.kudos for each row execute function public.kudos_before();

create or replace function public.kudos_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(public.user_of(new.to_person), 'kudos', 'kudos:' || new.id, 'شكر وتقدير من ' || public.pname_ar(new.from_person),
    'A thank-you from ' || public.pname_en(new.from_person), left(new.message, 140), left(new.message, 140), '#recognition');
  return null;
end $$;
drop trigger if exists kudos_after_trg on public.kudos;
create trigger kudos_after_trg after insert on public.kudos for each row execute function public.kudos_after();

-- colleagues an employee may thank (names only; no private fields)
create or replace function public.colleagues()
returns table (person_id uuid, name_en text, name_ar text, company_id uuid)
language sql stable security definer set search_path = public as $$
  select distinct on (p.id) p.id, public.pname_en(p.id), public.pname_ar(p.id), e.company_id
  from public.people p join public.employments e on e.person_id = p.id
  where p.is_active and e.status <> 'terminated' and p.id is distinct from public.my_person_id()
    and (e.company_id in (select company_id from public.employments where person_id = public.my_person_id() and status <> 'terminated')
         or public.is_hr_of_company(e.company_id))
  order by p.id, e.is_sponsor desc;
$$;

-- the wall: thank-you cards visible to people of the same company
create or replace function public.kudos_feed(p_limit int default 60)
returns table (id uuid, from_person uuid, to_person uuid, from_en text, from_ar text, to_en text, to_ar text, company_id uuid, badge text, message text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select k.id, k.from_person, k.to_person, public.pname_en(k.from_person), public.pname_ar(k.from_person), public.pname_en(k.to_person), public.pname_ar(k.to_person),
         k.company_id, k.badge, k.message, k.created_at
  from public.kudos k
  where k.company_id in (select company_id from public.employments where person_id = public.my_person_id() and status <> 'terminated')
     or public.is_hr_of_company(k.company_id)
  order by k.created_at desc limit least(coalesce(p_limit, 60), 200);
$$;

-- birthdays (day and month only — never the year) and work anniversaries in the next N days
create or replace function public.celebrations(p_days int default 30)
returns table (person_id uuid, name_en text, name_ar text, kind text, day date, years int)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Asia/Dubai')::date d),
  mine as (select company_id from public.employments where person_id = public.my_person_id() and status <> 'terminated'
           union select public.hr_company_ids()),
  ppl as (select distinct on (p.id) p.id, p.date_of_birth, e.hire_date from public.people p join public.employments e on e.person_id = p.id
          where p.is_active and e.status <> 'terminated' and e.company_id in (select company_id from mine) order by p.id, e.is_sponsor desc),
  ev as (
    select id, 'birthday'::text kind, date_of_birth src from ppl where date_of_birth is not null
    union all select id, 'anniversary', hire_date from ppl where hire_date is not null),
  nx as (
    select ev.id, ev.kind, ev.src, case when n0 >= t.d then n0 else (n0 + interval '1 year')::date end as nd
    from ev, today t,
    lateral (select make_date(extract(year from t.d)::int, extract(month from ev.src)::int,
                              case when extract(month from ev.src) = 2 and extract(day from ev.src) = 29 then 28 else extract(day from ev.src)::int end) as n0) z)
  select nx.id, public.pname_en(nx.id), public.pname_ar(nx.id), nx.kind, nx.nd,
         case when nx.kind = 'anniversary' then (extract(year from nx.nd) - extract(year from nx.src))::int end
  from nx, today t
  where nx.nd between t.d and t.d + least(coalesce(p_days, 30), 90)
    and (nx.kind = 'birthday' or nx.nd > nx.src)
  order by nx.nd, 2;
$$;

-- =====================================================================
-- 6) ROW LEVEL SECURITY
-- =====================================================================
-- helpers that read without RLS, so the two policies below do not call each other
create or replace function public.in_cycle(p_cycle uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.appraisals a where a.cycle_id = p_cycle and (a.person_id = public.my_person_id() or a.reviewer_person_id = public.my_person_id()));
$$;
create or replace function public.hr_of_cycle(p_cycle uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.review_cycles c where c.id = p_cycle and public.is_hr_of_company(c.company_id));
$$;
alter table public.field_visits enable row level security;
alter table public.notices enable row level security;
alter table public.review_cycles enable row level security;
alter table public.appraisals enable row level security;
alter table public.kudos enable row level security;
revoke all on public.field_visits, public.notices, public.review_cycles, public.appraisals, public.kudos from anon;
grant select, insert, delete on public.field_visits to authenticated;
grant select on public.notices to authenticated;
grant select, insert, update, delete on public.review_cycles to authenticated;
grant select on public.appraisals to authenticated;
grant select, insert, delete on public.kudos to authenticated;

drop policy if exists fv_select on public.field_visits; drop policy if exists fv_insert on public.field_visits; drop policy if exists fv_delete on public.field_visits;
create policy fv_select on public.field_visits for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy fv_insert on public.field_visits for insert to authenticated with check (person_id = public.my_person_id() or public.is_hr_of_person(person_id));
create policy fv_delete on public.field_visits for delete to authenticated using (public.is_hr_of_company(company_id));

drop policy if exists nt_select on public.notices;
create policy nt_select on public.notices for select to authenticated using (sent_by = auth.uid() or public.is_super_admin());

drop policy if exists rc_select on public.review_cycles; drop policy if exists rc_write on public.review_cycles;
create policy rc_select on public.review_cycles for select to authenticated using (public.is_hr_of_company(company_id) or public.in_cycle(id));
create policy rc_write on public.review_cycles for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));

drop policy if exists ap_select on public.appraisals;
create policy ap_select on public.appraisals for select to authenticated using (person_id = public.my_person_id() or reviewer_person_id = public.my_person_id() or public.hr_of_cycle(cycle_id));

drop policy if exists kd_select on public.kudos; drop policy if exists kd_insert on public.kudos; drop policy if exists kd_delete on public.kudos;
create policy kd_select on public.kudos for select to authenticated using (from_person = public.my_person_id() or to_person = public.my_person_id() or public.is_hr_of_company(company_id));
create policy kd_insert on public.kudos for insert to authenticated with check (true);   -- checked in kudos_before()
create policy kd_delete on public.kudos for delete to authenticated using (from_person = public.my_person_id() or public.is_hr_of_company(company_id));

revoke execute on function public.send_notice(text, uuid, text, text, text), public.report_attendance(date, date, uuid), public.report_leave_balances(uuid),
  public.open_review_cycle(uuid), public.submit_appraisal(uuid, text, jsonb, text), public.acknowledge_appraisal(uuid),
  public.colleagues(), public.kudos_feed(int), public.celebrations(int) from anon, public;
grant execute on function public.send_notice(text, uuid, text, text, text), public.report_attendance(date, date, uuid), public.report_leave_balances(uuid),
  public.open_review_cycle(uuid), public.submit_appraisal(uuid, text, jsonb, text), public.acknowledge_appraisal(uuid),
  public.colleagues(), public.kudos_feed(int), public.celebrations(int) to authenticated;

select 'ok' as result, (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity) as tables_without_rls;
