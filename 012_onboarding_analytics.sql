-- =====================================================================
-- 012 — Onboarding / offboarding checklists, HR analytics
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.checklist_templates (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete cascade,     -- null = all companies
  kind       text not null check (kind in ('onboarding','offboarding')),
  name       text not null,
  items      jsonb not null default '[]',     -- [{title, owner: hr|manager|employee, days}]
  created_at timestamptz not null default now()
);
insert into public.checklist_templates (company_id, kind, name, items)
select null, 'onboarding', 'استلام موظف جديد', '[
 {"title":"استلام صور جواز السفر والهوية الإماراتية والصورة الشخصية","owner":"employee","days":0},
 {"title":"إنشاء بريد العمل وإرسال دعوة النظام","owner":"hr","days":0},
 {"title":"توقيع عقد العمل وتسجيله لدى وزارة الموارد البشرية والتوطين","owner":"hr","days":3},
 {"title":"تسليم الجهاز والعُهد وتسجيلها في النظام","owner":"manager","days":1},
 {"title":"تثبيت التطبيق وحفظ موقع المنزل","owner":"employee","days":1},
 {"title":"تسجيل التأمين الصحي","owner":"hr","days":7},
 {"title":"جلسة تعريفية مع المدير المباشر وتحديد أهداف الأشهر الأولى","owner":"manager","days":7},
 {"title":"إدخال بيانات الحساب البنكي لنظام حماية الأجور","owner":"hr","days":14},
 {"title":"الاشتراك في تأمين التعطل عن العمل","owner":"employee","days":30},
 {"title":"إصدار أو تحديث تصريح العمل والإقامة","owner":"hr","days":30},
 {"title":"تقييم نهاية فترة التجربة","owner":"manager","days":170}]'::jsonb
where not exists (select 1 from public.checklist_templates where kind = 'onboarding' and company_id is null);
insert into public.checklist_templates (company_id, kind, name, items)
select null, 'offboarding', 'تسليم موظف منتهية خدمته', '[
 {"title":"استلام خطاب الاستقالة أو إشعار إنهاء الخدمة","owner":"hr","days":0},
 {"title":"تحديد آخر يوم عمل وفترة الإنذار","owner":"hr","days":0},
 {"title":"تسليم المهام والملفات للزميل البديل","owner":"manager","days":7},
 {"title":"مقابلة نهاية الخدمة","owner":"hr","days":14},
 {"title":"إلغاء الصلاحيات والبريد الإلكتروني في آخر يوم","owner":"hr","days":30},
 {"title":"حساب مستحقات نهاية الخدمة والمخالصة النهائية","owner":"hr","days":30},
 {"title":"إصدار شهادة الخبرة","owner":"hr","days":30},
 {"title":"إلغاء تصريح العمل والإقامة","owner":"hr","days":45}]'::jsonb
where not exists (select 1 from public.checklist_templates where kind = 'offboarding' and company_id is null);

create table if not exists public.employee_checklists (
  id         uuid primary key default gen_random_uuid(),
  person_id  uuid not null references public.people(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  kind       text not null check (kind in ('onboarding','offboarding')),
  title      text not null,
  start_date date not null default current_date,
  status     text not null default 'open' check (status in ('open','completed','cancelled')),
  created_at timestamptz not null default now()
);
create table if not exists public.checklist_tasks (
  id           uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.employee_checklists(id) on delete cascade,
  title        text not null,
  owner        text not null default 'hr' check (owner in ('hr','manager','employee')),
  due_date     date,
  asset_id     uuid references public.assets(id) on delete set null,
  sort         int not null default 0,
  done_at      timestamptz, done_by uuid, note text
);
create index if not exists checklist_tasks_list_idx on public.checklist_tasks (checklist_id, sort);

create or replace function public._start_checklist(p_person uuid, p_company uuid, p_kind text, p_start date default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare tpl public.checklist_templates; v_id uuid; it jsonb; i int := 0; a record; v_start date := coalesce(p_start, current_date);
begin
  if exists (select 1 from public.employee_checklists where person_id = p_person and company_id = p_company and kind = p_kind and status = 'open') then
    return null;
  end if;
  select * into tpl from public.checklist_templates where kind = p_kind and (company_id = p_company or company_id is null)
    order by company_id nulls last, created_at limit 1;
  insert into public.employee_checklists (person_id, company_id, kind, title, start_date)
  values (p_person, p_company, p_kind, coalesce(tpl.name, p_kind), v_start) returning id into v_id;
  for it in select * from jsonb_array_elements(coalesce(tpl.items, '[]')) loop
    i := i + 1;
    insert into public.checklist_tasks (checklist_id, title, owner, due_date, sort)
    values (v_id, it->>'title', coalesce(it->>'owner', 'hr'), v_start + coalesce((it->>'days')::int, 0), i * 10);
  end loop;
  if p_kind = 'offboarding' then
    for a in select * from public.assets where person_id = p_person and returned_at is null and company_id = p_company loop
      i := i + 1;
      insert into public.checklist_tasks (checklist_id, title, owner, due_date, asset_id, sort)
      values (v_id, 'إرجاع العهدة: ' || a.name || coalesce(' (' || a.serial_no || ')', ''), 'employee', v_start + 7, a.id, 5 + i);
    end loop;
  end if;
  return v_id;
end $$;

create or replace function public.start_checklist(p_person uuid, p_company uuid, p_kind text, p_start date default null)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not public.is_hr_of_company(p_company) then raise exception 'NOT_ALLOWED'; end if;
  return public._start_checklist(p_person, p_company, p_kind, p_start);
end $$;

-- automatic: first employment → onboarding ; notice / end date → offboarding
create or replace function public.employments_checklists()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and not exists (select 1 from public.employments e where e.person_id = new.person_id and e.id <> new.id) then
    perform public._start_checklist(new.person_id, new.company_id, 'onboarding', new.hire_date);
  end if;
  if tg_op = 'UPDATE' and ((new.status = 'on_notice' and old.status is distinct from 'on_notice') or (new.end_date is not null and old.end_date is null)) then
    perform public._start_checklist(new.person_id, new.company_id, 'offboarding', current_date);
  end if;
  return null;
end $$;
drop trigger if exists employments_checklists_trg on public.employments;
create trigger employments_checklists_trg after insert or update of status, end_date on public.employments
  for each row execute function public.employments_checklists();

-- tick a task: HR any task; manager his tasks; employee his own tasks
create or replace function public.set_task(p_task uuid, p_done boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare tk public.checklist_tasks; cl public.employee_checklists;
begin
  select * into tk from public.checklist_tasks where id = p_task for update;
  select * into cl from public.employee_checklists where id = tk.checklist_id;
  if cl.id is null then raise exception 'NOT_FOUND'; end if;
  if not (public.is_hr_of_company(cl.company_id)
       or (tk.owner = 'manager' and public.is_manager_of(cl.person_id))
       or (tk.owner = 'employee' and cl.person_id = public.my_person_id() and tk.asset_id is null)) then
    raise exception 'NOT_ALLOWED';
  end if;
  update public.checklist_tasks set done_at = case when p_done then now() end, done_by = case when p_done then auth.uid() end,
    note = coalesce(nullif(trim(p_note), ''), note) where id = p_task;
  if tk.asset_id is not null then
    update public.assets set returned_at = case when p_done then current_date end where id = tk.asset_id;
  end if;
  update public.employee_checklists set status = case
      when not exists (select 1 from public.checklist_tasks where checklist_id = cl.id and done_at is null) then 'completed' else 'open' end
   where id = cl.id and status <> 'cancelled';
end $$;

-- =====================================================================
-- HR ANALYTICS
-- =====================================================================
create or replace function public.hr_analytics(p_company uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cos uuid[]; v_today date := (now() at time zone 'Asia/Dubai')::date; res jsonb;
begin
  select array_agg(id) into cos from public.companies c
   where (p_company is null or c.id = p_company) and public.is_hr_of_company(c.id);
  if cos is null then raise exception 'NOT_ALLOWED'; end if;
  with emp as (
    select e.* from public.employments e where e.company_id = any(cos)
  ), months as (
    select date_trunc('month', v_today - make_interval(months => g))::date m from generate_series(0, 11) g
  ), series as (
    select m,
      (select count(*) from emp where hire_date between m and (m + interval '1 month - 1 day')::date) joiners,
      (select count(*) from emp where end_date between m and (m + interval '1 month - 1 day')::date) leavers,
      (select count(*) from emp where hire_date <= (m + interval '1 month - 1 day')::date and (end_date is null or end_date > (m + interval '1 month - 1 day')::date)) headcount
    from months
  ), att as (
    select * from public.attendance_days(v_today - 30, v_today - 1, null) d where d.company_id = any(cos)
  )
  select jsonb_build_object(
    'headcount', (select count(*) from emp where status <> 'terminated'),
    'by_company', (select coalesce(jsonb_agg(jsonb_build_object('company_id', company_id, 'n', n)), '[]') from (select company_id, count(*) n from emp where status <> 'terminated' group by 1) x),
    'series', (select jsonb_agg(jsonb_build_object('month', m, 'joiners', joiners, 'leavers', leavers, 'headcount', headcount) order by m) from series),
    'turnover_pct', (select round(100.0 * sum(leavers) / nullif(avg(headcount), 0), 1) from series),
    'nationality', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(p.nationality, '—') k, count(*) n from emp e join public.people p on p.id = e.person_id where e.status <> 'terminated' group by 1 order by 2 desc limit 8) x),
    'gender', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n)), '[]') from (select coalesce(p.gender::text, '—') k, count(*) n from emp e join public.people p on p.id = e.person_id where e.status <> 'terminated' group by 1) x),
    'departments', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(d.name_en, '—') k, count(*) n from emp e left join public.departments d on d.id = e.department_id where e.status <> 'terminated' group by 1 order by 2 desc limit 10) x),
    'tenure', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by k), '[]') from (select case when age(v_today, hire_date) < interval '1 year' then '0-1' when age(v_today, hire_date) < interval '3 years' then '1-3' when age(v_today, hire_date) < interval '5 years' then '3-5' else '5+' end k, count(*) n from emp where status <> 'terminated' group by 1) x),
    'att_planned', (select count(*) from att), 'att_present', (select count(*) from att where present),
    'att_late', (select count(*) from att where late_min > 0), 'att_absent', (select count(*) from att where absent),
    'att_early', (select count(*) from att where early_min > 0), 'att_flagged', (select count(*) from att where flagged),
    'home_share', (select round(100.0 * count(*) filter (where a.mode = 'home') / nullif(count(*), 0), 1) from public.attendance a where a.company_id = any(cos) and a.day >= v_today - 30 and a.check_in is not null),
    'most_late', (select coalesce(jsonb_agg(jsonb_build_object('person_id', person_id, 'days', d, 'minutes', mins) order by d desc, mins desc), '[]') from (select person_id, count(*) d, sum(late_min) mins from att where late_min > 0 group by 1 order by 2 desc, 3 desc limit 10) x),
    'most_absent', (select coalesce(jsonb_agg(jsonb_build_object('person_id', person_id, 'days', d) order by d desc), '[]') from (select person_id, count(*) d from att where absent group by 1 order by 2 desc limit 10) x),
    'leave_by_type', (select coalesce(jsonb_agg(jsonb_build_object('k', leave_type, 'days', days) order by days desc), '[]') from (select r.leave_type, sum(r.days) days from public.leave_requests r where r.company_id = any(cos) and r.status = 'approved' and r.start_date >= v_today - 365 group by 1) x),
    'expiring_90', (select count(*) from public.person_documents d join emp e on e.person_id = d.person_id and e.status <> 'terminated' where d.expiry_date between v_today and v_today + 90)
  ) into res;
  return res;
end $$;

-- ---------- RLS ----------
alter table public.checklist_templates enable row level security;
alter table public.employee_checklists enable row level security;
alter table public.checklist_tasks enable row level security;
revoke all on public.checklist_templates, public.employee_checklists, public.checklist_tasks from anon;
grant select, insert, update, delete on public.checklist_templates, public.employee_checklists, public.checklist_tasks to authenticated;

drop policy if exists ct_select on public.checklist_templates;
drop policy if exists ct_write on public.checklist_templates;
create policy ct_select on public.checklist_templates for select to authenticated using (company_id is null or public.is_hr_of_company(company_id));
create policy ct_write on public.checklist_templates for all to authenticated using (case when company_id is null then public.is_super_admin() else public.is_hr_of_company(company_id) end)
  with check (case when company_id is null then public.is_super_admin() else public.is_hr_of_company(company_id) end);

drop policy if exists ec_select on public.employee_checklists;
drop policy if exists ec_write on public.employee_checklists;
create policy ec_select on public.employee_checklists for select to authenticated using (public.is_hr_of_company(company_id) or person_id = public.my_person_id() or public.is_manager_of(person_id));
create policy ec_write on public.employee_checklists for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));

drop policy if exists tk_select on public.checklist_tasks;
drop policy if exists tk_write on public.checklist_tasks;
create policy tk_select on public.checklist_tasks for select to authenticated using (exists (select 1 from public.employee_checklists c where c.id = checklist_id
  and (public.is_hr_of_company(c.company_id) or c.person_id = public.my_person_id() or public.is_manager_of(c.person_id))));
create policy tk_write on public.checklist_tasks for all to authenticated using (exists (select 1 from public.employee_checklists c where c.id = checklist_id and public.is_hr_of_company(c.company_id)))
  with check (exists (select 1 from public.employee_checklists c where c.id = checklist_id and public.is_hr_of_company(c.company_id)));

do $$ declare f text; begin
  foreach f in array array['start_checklist(uuid,uuid,text,date)','set_task(uuid,boolean,text)','hr_analytics(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'revoke execute on function public._start_checklist(uuid,uuid,text,date) from public, anon, authenticated';
end $$;
