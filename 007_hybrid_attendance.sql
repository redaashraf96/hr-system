-- =====================================================================
-- HR System — 007 Hybrid attendance
-- Work modes (office / home), WFH requests + weekly policy, home location,
-- branch validation across all of a person's companies, device binding,
-- per-check flags, optional selfie, automatic check-out, live board.
-- =====================================================================

-- ---------- 1) settings ----------
alter table public.work_schedules
  add column if not exists wfh_days_per_week  int  not null default 2,
  add column if not exists home_radius_m      int  not null default 300,
  add column if not exists require_selfie     text not null default 'never' check (require_selfie in ('never','office','home','always')),
  add column if not exists auto_checkout_hours int not null default 2,
  add column if not exists late_alert_minutes int  not null default 30;

alter table public.people
  add column if not exists home_lat numeric(9,6),
  add column if not exists home_lng numeric(9,6),
  add column if not exists home_set_at timestamptz;

alter table public.shift_assignments
  add column if not exists mode text not null default 'office' check (mode in ('office','home'));

alter table public.attendance
  add column if not exists mode            text not null default 'office' check (mode in ('office','home')),
  add column if not exists expected_office_id uuid references public.offices(id) on delete set null,
  add column if not exists in_accuracy_m   int,
  add column if not exists out_distance_m  int,
  add column if not exists out_office_id   uuid references public.offices(id) on delete set null,
  add column if not exists flags           text[] not null default '{}',
  add column if not exists device_id       text,
  add column if not exists selfie_in_path  text,
  add column if not exists selfie_out_path text,
  add column if not exists auto_checkout   boolean not null default false;

-- ---------- 2) devices (one phone per employee; new devices need HR approval) ----------
create table if not exists public.devices (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  device_id   text not null,
  label       text,
  status      text not null default 'pending' check (status in ('approved','pending','blocked')),
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  unique (person_id, device_id)
);

-- ---------- 3) work-from-home requests ----------
create table if not exists public.wfh_requests (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  day         date not null,
  reason      text,
  status      text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  over_limit  boolean not null default false,
  decided_by  uuid,
  decided_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (person_id, day)
);

-- home days already planned/approved in the ISO week of p_day
create or replace function public.home_days_in_week(p_person uuid, p_day date) returns int
language sql stable security definer set search_path = public as $$
  select count(distinct d)::int from (
    select day d from public.wfh_requests where person_id = p_person and status = 'approved'
      and day between date_trunc('week', p_day)::date and (date_trunc('week', p_day) + interval '6 day')::date
    union
    select day from public.shift_assignments where person_id = p_person and mode = 'home'
      and day between date_trunc('week', p_day)::date and (date_trunc('week', p_day) + interval '6 day')::date
  ) x;
$$;

create or replace function public.wfh_requests_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_limit int; v_other int;
begin
  if tg_op = 'INSERT' then
    new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
    if not public.is_hr_of_company(new.company_id) then new.status := 'pending'; end if;
  end if;
  select wfh_days_per_week into v_limit from public.work_schedules where company_id = new.company_id;
  select count(distinct d) into v_other from (
    select day d from public.wfh_requests where person_id = new.person_id and status = 'approved' and id <> new.id
      and date_trunc('week', day) = date_trunc('week', new.day::timestamp)
    union
    select day from public.shift_assignments where person_id = new.person_id and mode = 'home'
      and date_trunc('week', day) = date_trunc('week', new.day::timestamp)) x
  where d <> new.day;
  new.over_limit := v_other + 1 > coalesce(v_limit, 2);
  return new;
end $$;
drop trigger if exists wfh_requests_before_trg on public.wfh_requests;
create trigger wfh_requests_before_trg before insert or update on public.wfh_requests
  for each row execute function public.wfh_requests_before();

create or replace function public.decide_wfh(p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare r public.wfh_requests;
begin
  select * into r from public.wfh_requests where id = p_id for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  if not (public.is_hr_of_company(r.company_id) or public.is_manager_of(r.person_id)) then raise exception 'NOT_ALLOWED'; end if;
  update public.wfh_requests set status = case when p_approve then 'approved' else 'rejected' end,
    decided_by = auth.uid(), decided_at = now() where id = p_id;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

-- employee saves their home location once; changing it later is done by HR (reset then employee saves again)
create or replace function public.set_my_home(p_lat numeric, p_lng numeric)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.my_person_id();
begin
  if v_me is null then raise exception 'NO_PROFILE'; end if;
  if exists (select 1 from public.people where id = v_me and home_lat is not null) then
    raise exception 'HOME_LOCKED: ask HR to reset your home location';
  end if;
  update public.people set home_lat = p_lat, home_lng = p_lng, home_set_at = now() where id = v_me;
end $$;

-- ---------- 4) the check-in / check-out RPC ----------
create or replace function public.clock2(
  p_action text, p_mode text default 'office', p_lat numeric default null, p_lng numeric default null,
  p_accuracy int default null, p_device text default null, p_selfie text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := public.my_person_id(); v_co uuid; v_day date := (now() at time zone 'Asia/Dubai')::date;
  ws public.work_schedules; p public.people; sa public.shift_assignments; dv public.devices;
  v_flags text[] := '{}'; v_off uuid; v_dist int; v_exp uuid; v_radius int; v_row public.attendance;
  v_home_ok boolean; v_req text;
begin
  if v_me is null then raise exception 'NO_PROFILE'; end if;
  if p_action not in ('in','out') then raise exception 'BAD_ACTION'; end if;
  if p_mode not in ('office','home') then raise exception 'BAD_MODE'; end if;
  v_co := public.sponsor_company(v_me);
  select * into ws from public.work_schedules where company_id = v_co;
  select * into p from public.people where id = v_me;
  select * into sa from public.shift_assignments where person_id = v_me and day = v_day;

  -- device binding
  if p_device is null or length(p_device) < 8 then
    v_flags := array_append(v_flags, 'no_device');
  else
    select * into dv from public.devices where person_id = v_me and device_id = p_device;
    if dv.id is null then
      insert into public.devices (person_id, device_id, status)
      values (v_me, p_device, case when exists (select 1 from public.devices where person_id = v_me and status = 'approved') then 'pending' else 'approved' end)
      returning * into dv;
    else
      update public.devices set last_seen = now() where id = dv.id;
    end if;
    if dv.status = 'blocked' then raise exception 'DEVICE_BLOCKED: this phone is blocked, contact HR'; end if;
    if dv.status = 'pending' then v_flags := array_append(v_flags, 'new_device'); end if;
    -- the same phone used by another employee today = buddy punching signal
    if exists (select 1 from public.attendance a where a.device_id = p_device and a.day = v_day and a.person_id <> v_me) then
      v_flags := array_append(v_flags, 'shared_device');
    end if;
  end if;

  -- selfie policy
  v_req := coalesce(ws.require_selfie, 'never');
  if p_selfie is null and (v_req = 'always' or v_req = p_mode) then raise exception 'SELFIE_REQUIRED'; end if;

  -- location checks
  if p_lat is null then
    v_flags := array_append(v_flags, 'no_location');
  else
    if p_accuracy is not null and p_accuracy > 150 then v_flags := array_append(v_flags, 'low_accuracy'); end if;
    if p_mode = 'home' then
      v_home_ok := (sa.id is not null and sa.mode = 'home')
                   or exists (select 1 from public.wfh_requests w where w.person_id = v_me and w.day = v_day and w.status = 'approved');
      if not v_home_ok and p_action = 'in' then v_flags := array_append(v_flags, 'home_unapproved'); end if;
      if p.home_lat is null then v_flags := array_append(v_flags, 'home_not_set');
      else
        v_dist := public.distance_m(p_lat, p_lng, p.home_lat, p.home_lng);
        if v_dist > coalesce(ws.home_radius_m, 300) then v_flags := array_append(v_flags, 'away_from_home'); end if;
      end if;
    else
      -- nearest branch among ALL companies the person works for
      select o.id, public.distance_m(p_lat, p_lng, o.latitude, o.longitude), o.geofence_radius_m into v_off, v_dist, v_radius
      from public.offices o
      where o.is_active and o.latitude is not null
        and o.company_id in (select company_id from public.employments where person_id = v_me and status <> 'terminated')
      order by public.distance_m(p_lat, p_lng, o.latitude, o.longitude) limit 1;
      if v_off is null then v_flags := array_append(v_flags, 'no_offices');
      elsif v_dist > v_radius then v_flags := array_append(v_flags, 'outside_office'); end if;
      v_exp := coalesce(sa.office_id, (select office_id from public.employments where person_id = v_me and company_id = v_co));
      if v_exp is not null and v_off is not null and v_off <> v_exp and v_dist <= v_radius then v_flags := array_append(v_flags, 'wrong_branch'); end if;
    end if;
  end if;

  if p_action = 'in' then
    if exists (select 1 from public.attendance where person_id = v_me and day = v_day and check_in is not null) then
      raise exception 'ALREADY_CHECKED_IN';
    end if;
    insert into public.attendance (person_id, company_id, day, check_in, in_lat, in_lng, in_accuracy_m, office_id, expected_office_id,
                                   in_distance_m, mode, flags, device_id, selfie_in_path, source)
    values (v_me, v_co, v_day, now(), p_lat, p_lng, p_accuracy, v_off, v_exp, v_dist, p_mode, v_flags, p_device, p_selfie, 'mobile')
    on conflict (person_id, day) do update set check_in = excluded.check_in, in_lat = excluded.in_lat, in_lng = excluded.in_lng,
      in_accuracy_m = excluded.in_accuracy_m, office_id = excluded.office_id, expected_office_id = excluded.expected_office_id,
      in_distance_m = excluded.in_distance_m, mode = excluded.mode, flags = excluded.flags, device_id = excluded.device_id,
      selfie_in_path = excluded.selfie_in_path
    returning * into v_row;
  else
    select * into v_row from public.attendance where person_id = v_me and day = v_day;
    if v_row.id is null or v_row.check_in is null then raise exception 'NOT_CHECKED_IN'; end if;
    if v_row.check_out is not null then raise exception 'ALREADY_CHECKED_OUT'; end if;
    if p_device is not null and v_row.device_id is not null and p_device <> v_row.device_id then v_flags := array_append(v_flags, 'device_changed'); end if;
    update public.attendance set check_out = now(), out_lat = p_lat, out_lng = p_lng, out_office_id = v_off, out_distance_m = v_dist,
      selfie_out_path = p_selfie,
      flags = (select array_agg(distinct f) from unnest(flags || array(select 'out_' || x from unnest(v_flags) x)) f)
    where id = v_row.id returning * into v_row;
  end if;
  return to_jsonb(v_row);
end $$;

-- ---------- 5) automatic check-out for people who forgot ----------
create or replace function public.close_open_attendance()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with x as (
    select a.id,
      ((a.day + coalesce(sh.end_time, ws.end_time, time '18:00'))::timestamp at time zone 'Asia/Dubai') as sched_end,
      coalesce(ws.auto_checkout_hours, 2) as hrs
    from public.attendance a
    left join public.work_schedules ws on ws.company_id = a.company_id
    left join public.shift_assignments s2 on s2.person_id = a.person_id and s2.day = a.day
    left join public.shifts sh on sh.id = s2.shift_id
    where a.check_in is not null and a.check_out is null)
  update public.attendance a set check_out = greatest(x.sched_end, a.check_in), auto_checkout = true,
         flags = (select array_agg(distinct f) from unnest(a.flags || '{auto_checkout}'::text[]) f)
  from x where x.id = a.id and now() > x.sched_end + make_interval(hours => x.hrs);
  get diagnostics n = row_count;
  return n;
end $$;

-- try to schedule it every 30 minutes (pg_cron); if unavailable the app calls it when the live board opens
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('hr-auto-checkout', '*/30 * * * *', 'select public.close_open_attendance()');
exception when others then raise notice 'pg_cron not available: %', sqlerrm;
end $$;

-- ---------- 6) live board: where is everyone today ----------
create or replace function public.live_board(p_day date default null)
returns table (person_id uuid, company_id uuid, expected_mode text, expected_office_id uuid, shift_start time, shift_end time,
               state text, minutes_late int, check_in timestamptz, check_out timestamptz, mode text, office_id uuid,
               flags text[], selfie_in_path text, leave_type text)
language plpgsql stable security definer set search_path = public as $$
declare v_day date := coalesce(p_day, (now() at time zone 'Asia/Dubai')::date);
        v_now timestamptz := now();
begin
  return query
  with ppl as (
    select e.person_id, e.company_id, e.office_id as default_office
    from public.employments e
    where e.status <> 'terminated' and (e.is_sponsor or not exists (select 1 from public.employments e2 where e2.person_id = e.person_id and e2.is_sponsor and e2.status <> 'terminated'))
      and (public.is_hr_of_person(e.person_id) or public.is_manager_of(e.person_id))
  ), plan as (
    select pp.*, s.mode as s_mode, s.office_id as s_office, s.shift_id, sh.start_time st, sh.end_time et, s.id as sid,
           ws.start_time wst, ws.end_time wet, ws.weekend_days, ws.grace_minutes,
           exists (select 1 from public.wfh_requests w where w.person_id = pp.person_id and w.day = v_day and w.status = 'approved') as wfh,
           (select r.leave_type from public.leave_requests r where r.person_id = pp.person_id and r.status = 'approved' and v_day between r.start_date and r.end_date limit 1) as lv,
           exists (select 1 from public.public_holidays h where h.day = v_day) as hol
    from ppl pp
    left join public.shift_assignments s on s.person_id = pp.person_id and s.day = v_day
    left join public.shifts sh on sh.id = s.shift_id
    left join public.work_schedules ws on ws.company_id = pp.company_id
  )
  select pl.person_id, pl.company_id,
    case when pl.wfh or pl.s_mode = 'home' then 'home' else 'office' end,
    coalesce(pl.s_office, pl.default_office),
    coalesce(pl.st, pl.wst), coalesce(pl.et, pl.wet),
    case
      when pl.lv is not null then 'on_leave'
      when a.check_out is not null then 'checked_out'
      when a.check_in is not null then case when a.mode = 'home' then 'at_home' else 'at_office' end
      when (pl.sid is not null and pl.shift_id is null) or (pl.sid is null and (pl.hol or extract(dow from v_day)::int = any(pl.weekend_days))) then 'day_off'
      when v_day = (v_now at time zone 'Asia/Dubai')::date and (v_now at time zone 'Asia/Dubai')::time < coalesce(pl.st, pl.wst) + make_interval(mins => coalesce(pl.grace_minutes, 15)) then 'not_started'
      else 'missing' end,
    case when a.check_in is not null then greatest(0, (extract(epoch from ((a.check_in at time zone 'Asia/Dubai')::time - coalesce(pl.st, pl.wst))) / 60)::int - coalesce(pl.grace_minutes, 15))
         when pl.lv is null and v_day = (v_now at time zone 'Asia/Dubai')::date then greatest(0, (extract(epoch from ((v_now at time zone 'Asia/Dubai')::time - coalesce(pl.st, pl.wst))) / 60)::int)
         else 0 end,
    a.check_in, a.check_out, a.mode, a.office_id, coalesce(a.flags, '{}'), a.selfie_in_path, pl.lv
  from plan pl
  left join public.attendance a on a.person_id = pl.person_id and a.day = v_day;
end $$;

-- ---------- 7) RLS ----------
alter table public.devices enable row level security;
alter table public.wfh_requests enable row level security;
revoke all on public.devices, public.wfh_requests from anon;
grant select, insert, update, delete on public.devices, public.wfh_requests to authenticated;

drop policy if exists dv_select on public.devices;
drop policy if exists dv_write on public.devices;
create policy dv_select on public.devices for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_person(person_id));
create policy dv_write  on public.devices for all to authenticated using (public.is_hr_of_person(person_id)) with check (public.is_hr_of_person(person_id));

drop policy if exists wf_select on public.wfh_requests;
drop policy if exists wf_insert on public.wfh_requests;
drop policy if exists wf_update on public.wfh_requests;
drop policy if exists wf_delete on public.wfh_requests;
create policy wf_select on public.wfh_requests for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id) or public.is_manager_of(person_id));
create policy wf_insert on public.wfh_requests for insert to authenticated with check (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy wf_update on public.wfh_requests for update to authenticated using (public.is_hr_of_company(company_id) or (person_id = public.my_person_id() and status = 'pending')) with check (public.is_hr_of_company(company_id) or (person_id = public.my_person_id() and status in ('pending','cancelled')));
create policy wf_delete on public.wfh_requests for delete to authenticated using (public.is_hr_of_company(company_id));

-- employees must not edit their own home coordinates directly (only via set_my_home); HR can reset
-- (people_update policy already limits direct updates to HR)

do $$ declare f text; begin
  foreach f in array array['home_days_in_week(uuid,date)','decide_wfh(uuid,boolean)','set_my_home(numeric,numeric)',
     'clock2(text,text,numeric,numeric,int,text,text)','close_open_attendance()','live_board(date)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop; end $$;

-- employees may upload their own receipts, leave attachments and selfies into their own folder
drop policy if exists hr_docs_insert_self on storage.objects;
create policy hr_docs_insert_self on storage.objects for insert to authenticated
with check (
  bucket_id = 'hr-documents'
  and (storage.foldername(name))[1] = 'people'
  and public.try_uuid((storage.foldername(name))[2]) = public.my_person_id()
  and (storage.filename(name) like 'receipt-%' or storage.filename(name) like 'leave-%' or storage.filename(name) like 'selfie-%')
);

-- the old clock() stays for compatibility but is no longer used by the app
revoke execute on function public.clock(text,numeric,numeric) from authenticated;
