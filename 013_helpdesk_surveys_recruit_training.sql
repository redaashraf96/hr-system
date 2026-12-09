-- =====================================================================
-- 013 — HR helpdesk, employee surveys (eNPS), dependants' insurance,
--       recruitment (jobs + candidates), training courses.
-- Safe to run more than once.
-- =====================================================================

-- ---------- dependants' health insurance ----------
alter table public.dependents add column if not exists insurance_card_no text, add column if not exists insurance_expiry date;

-- employees may also upload training certificates and ticket attachments to their own folder
drop policy if exists hr_docs_insert_self on storage.objects;
create policy hr_docs_insert_self on storage.objects for insert to authenticated
with check (
  bucket_id = 'hr-documents'
  and (storage.foldername(name))[1] = 'people'
  and public.try_uuid((storage.foldername(name))[2]) = public.my_person_id()
  and (storage.filename(name) like 'receipt-%' or storage.filename(name) like 'leave-%' or storage.filename(name) like 'selfie-%'
       or storage.filename(name) like 'cert-%' or storage.filename(name) like 'ticket-%')
);

-- =====================================================================
-- 1) HELPDESK
-- =====================================================================
create table if not exists public.tickets (
  id           uuid primary key default gen_random_uuid(),
  person_id    uuid not null references public.people(id) on delete cascade,
  company_id   uuid not null references public.companies(id) on delete cascade,
  category     text not null default 'hr' check (category in ('hr','payroll','documents','it','facilities','complaint','other')),
  subject      text not null check (length(trim(subject)) >= 3),
  priority     text not null default 'normal' check (priority in ('normal','high')),
  status       text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  assigned_to  uuid,
  due_at       timestamptz,
  attachment_path text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  resolved_at  timestamptz
);
create table if not exists public.ticket_messages (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references public.tickets(id) on delete cascade,
  author     uuid default auth.uid(),
  body       text not null check (length(trim(body)) >= 1),
  internal   boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ticket_messages_ticket_idx on public.ticket_messages (ticket_id, created_at);

create or replace function public.tickets_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.company_id := coalesce(new.company_id, public.sponsor_company(new.person_id));
    if not public.is_hr_of_company(new.company_id) then new.status := 'open'; new.assigned_to := null; end if;
    new.due_at := now() + case when new.priority = 'high' then interval '24 hours' else interval '72 hours' end;
  else
    if not public.is_hr_of_company(old.company_id) then        -- the employee may only close his own ticket
      if new.status not in ('closed', old.status) or new.subject <> old.subject or new.assigned_to is distinct from old.assigned_to then raise exception 'NOT_ALLOWED'; end if;
    end if;
    if new.status = 'resolved' and old.status <> 'resolved' then new.resolved_at := now(); end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists tickets_before_trg on public.tickets;
create trigger tickets_before_trg before insert or update on public.tickets for each row execute function public.tickets_before();
drop trigger if exists tickets_notify on public.tickets;
create trigger tickets_notify after insert or update of status on public.tickets for each row execute function public.request_notify();

create or replace function public.ticket_messages_after()
returns trigger language plpgsql security definer set search_path = public as $$
declare tk public.tickets; u uuid;
begin
  select * into tk from public.tickets where id = new.ticket_id;
  update public.tickets set updated_at = now(), status = case when status = 'open' and public.is_hr_of_company(tk.company_id) and not new.internal then 'in_progress' else status end where id = tk.id;
  if new.internal then return null; end if;
  if public.user_of(tk.person_id) = new.author then
    if tk.assigned_to is not null then
      perform public.notify(tk.assigned_to, 'ticket', 'tkm:' || new.id, 'رد جديد من الموظف', 'New reply from employee', tk.subject, tk.subject, '#helpdesk');
    else
      for u in select public.hr_users_of(tk.company_id) loop
        perform public.notify(u, 'ticket', 'tkm:' || new.id, 'رد جديد من الموظف', 'New reply from employee', tk.subject, tk.subject, '#helpdesk');
      end loop;
    end if;
  else
    perform public.notify(public.user_of(tk.person_id), 'ticket', 'tkm:' || new.id, 'رد جديد على طلبك', 'New reply to your request', tk.subject, tk.subject, '#myTickets');
  end if;
  return null;
end $$;
drop trigger if exists ticket_messages_after_trg on public.ticket_messages;
create trigger ticket_messages_after_trg after insert on public.ticket_messages for each row execute function public.ticket_messages_after();

-- =====================================================================
-- 2) SURVEYS (anonymous by default)
-- =====================================================================
create table if not exists public.surveys (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid references public.companies(id) on delete cascade,     -- null = every company (super admin)
  title       text not null,
  description text,
  questions   jsonb not null default '[]',    -- [{type: enps|rating|choice|text, text, options[]}]
  anonymous   boolean not null default true,
  status      text not null default 'draft' check (status in ('draft','open','closed')),
  closes_at   date,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create table if not exists public.survey_respondents (
  survey_id    uuid not null references public.surveys(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  responded_at timestamptz not null default now(),
  primary key (survey_id, person_id)
);
create table if not exists public.survey_responses (
  id         uuid primary key default gen_random_uuid(),
  survey_id  uuid not null references public.surveys(id) on delete cascade,
  person_id  uuid references public.people(id) on delete set null,       -- null when anonymous
  answers    jsonb not null,
  created_at date not null default current_date                         -- day only, so time cannot identify anyone
);

create or replace function public.submit_survey(p_survey uuid, p_answers jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare sv public.surveys; v_me uuid := public.my_person_id();
begin
  if v_me is null then raise exception 'NO_PROFILE'; end if;
  select * into sv from public.surveys where id = p_survey;
  if sv.id is null or sv.status <> 'open' or (sv.closes_at is not null and sv.closes_at < current_date) then raise exception 'SURVEY_CLOSED'; end if;
  if sv.company_id is not null and not exists (select 1 from public.employments where person_id = v_me and company_id = sv.company_id and status <> 'terminated') then
    raise exception 'NOT_ALLOWED';
  end if;
  insert into public.survey_respondents (survey_id, person_id) values (p_survey, v_me);   -- unique → one answer per person
  insert into public.survey_responses (survey_id, person_id, answers) values (p_survey, case when sv.anonymous then null else v_me end, p_answers);
exception when unique_violation then raise exception 'SURVEY_DONE';
end $$;

create or replace function public.survey_results(p_survey uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare sv public.surveys; n int; res jsonb := '[]'; q jsonb; i int := 0; invited int;
begin
  select * into sv from public.surveys where id = p_survey;
  if sv.id is null then raise exception 'NOT_FOUND'; end if;
  if not (case when sv.company_id is null then public.is_super_admin() or exists (select public.hr_company_ids()) else public.is_hr_of_company(sv.company_id) end) then
    raise exception 'NOT_ALLOWED';
  end if;
  select count(*) into n from public.survey_responses where survey_id = p_survey;
  select count(distinct e.person_id) into invited from public.employments e where e.status <> 'terminated' and (sv.company_id is null or e.company_id = sv.company_id);
  if sv.anonymous and n < 3 then
    return jsonb_build_object('responses', n, 'invited', invited, 'hidden', true);
  end if;
  for q in select * from jsonb_array_elements(sv.questions) loop
    res := res || jsonb_build_array(case q->>'type'
      when 'enps' then (select jsonb_build_object('type', 'enps', 'text', q->>'text', 'n', count(*),
          'promoters', count(*) filter (where v >= 9), 'passives', count(*) filter (where v between 7 and 8), 'detractors', count(*) filter (where v <= 6),
          'score', round(100.0 * (count(*) filter (where v >= 9) - count(*) filter (where v <= 6)) / nullif(count(*), 0)))
        from (select (r.answers->>i)::int v from public.survey_responses r where r.survey_id = p_survey and r.answers->>i ~ '^[0-9]+$') x)
      when 'rating' then (select jsonb_build_object('type', 'rating', 'text', q->>'text', 'n', count(*), 'avg', round(avg(v), 2),
          'dist', jsonb_build_array(count(*) filter (where v = 1), count(*) filter (where v = 2), count(*) filter (where v = 3), count(*) filter (where v = 4), count(*) filter (where v = 5)))
        from (select (r.answers->>i)::int v from public.survey_responses r where r.survey_id = p_survey and r.answers->>i ~ '^[0-9]+$') x)
      when 'choice' then (select jsonb_build_object('type', 'choice', 'text', q->>'text', 'counts', coalesce(jsonb_object_agg(v, c), '{}'))
        from (select r.answers->>i v, count(*) c from public.survey_responses r where r.survey_id = p_survey and coalesce(r.answers->>i, '') <> '' group by 1) x)
      else (select jsonb_build_object('type', 'text', 'text', q->>'text', 'answers', coalesce(jsonb_agg(v order by md5(v || p_survey::text)), '[]'))
        from (select r.answers->>i v from public.survey_responses r where r.survey_id = p_survey and coalesce(trim(r.answers->>i), '') <> '') x)
      end);
    i := i + 1;
  end loop;
  return jsonb_build_object('responses', n, 'invited', invited, 'questions', res);
end $$;

-- =====================================================================
-- 3) RECRUITMENT
-- =====================================================================
create table if not exists public.job_openings (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies(id) on delete cascade,
  title         text not null,
  department_id uuid references public.departments(id) on delete set null,
  office_id     uuid references public.offices(id) on delete set null,
  description   text,
  openings      int not null default 1 check (openings between 1 and 100),
  status        text not null default 'open' check (status in ('open','on_hold','closed')),
  created_by    uuid default auth.uid(),
  created_at    timestamptz not null default now()
);
create table if not exists public.candidates (
  id              uuid primary key default gen_random_uuid(),
  job_id          uuid not null references public.job_openings(id) on delete cascade,
  company_id      uuid not null references public.companies(id) on delete cascade,
  full_name       text not null,
  email           text, phone text, nationality text, current_location text, notice_period text,
  expected_salary numeric(12,2),
  source          text,
  cv_path         text,
  stage           text not null default 'applied' check (stage in ('applied','screening','interview','offer','hired','rejected')),
  rating          int check (rating between 1 and 5),
  hired_person_id uuid references public.people(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create table if not exists public.candidate_notes (
  id           uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  author       uuid default auth.uid(),
  body         text not null,
  created_at   timestamptz not null default now()
);
create or replace function public.candidates_before() returns trigger language plpgsql security definer set search_path = public as $$
begin new.company_id := (select company_id from public.job_openings where id = new.job_id); new.updated_at := now(); return new; end $$;
drop trigger if exists candidates_before_trg on public.candidates;
create trigger candidates_before_trg before insert or update on public.candidates for each row execute function public.candidates_before();

-- =====================================================================
-- 4) TRAINING
-- =====================================================================
create table if not exists public.courses (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid references public.companies(id) on delete cascade,      -- null = all companies (super admin)
  title          text not null,
  description    text,
  link           text,
  duration_hours numeric(5,1),
  mandatory      boolean not null default false,
  created_at     timestamptz not null default now()
);
create table if not exists public.course_assignments (
  id               uuid primary key default gen_random_uuid(),
  course_id        uuid not null references public.courses(id) on delete cascade,
  person_id        uuid not null references public.people(id) on delete cascade,
  due_date         date,
  status           text not null default 'assigned' check (status in ('assigned','completed')),
  completed_at     timestamptz,
  certificate_path text,
  assigned_by      uuid default auth.uid(),
  created_at       timestamptz not null default now(),
  unique (course_id, person_id)
);
create or replace function public.assign_course(p_course uuid, p_people uuid[], p_due date default null)
returns int language plpgsql security definer set search_path = public as $$
declare c public.courses; v uuid; n int := 0;
begin
  select * into c from public.courses where id = p_course;
  if c.id is null then raise exception 'NOT_FOUND'; end if;
  foreach v in array coalesce(p_people, '{}') loop
    if not public.is_hr_of_person(v) or (c.company_id is not null and not exists (select 1 from public.employments e where e.person_id = v and e.company_id = c.company_id)) then
      raise exception 'NOT_ALLOWED';
    end if;
    insert into public.course_assignments (course_id, person_id, due_date) values (p_course, v, p_due)
      on conflict (course_id, person_id) do update set due_date = excluded.due_date;
    perform public.notify(public.user_of(v), 'training', 'course:' || p_course || ':' || v, 'تدريب جديد: ' || c.title, 'New training: ' || c.title,
      case when p_due is not null then 'آخر موعد ' || p_due end, case when p_due is not null then 'Due ' || p_due end, '#myTraining');
    n := n + 1;
  end loop;
  return n;
end $$;
create or replace function public.complete_course(p_assignment uuid, p_certificate text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.course_assignments set status = 'completed', completed_at = now(), certificate_path = coalesce(p_certificate, certificate_path)
   where id = p_assignment and (person_id = public.my_person_id() or public.is_hr_of_person(person_id));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- =====================================================================
-- 5) RLS + grants
-- =====================================================================
do $$ declare t text; begin
  foreach t in array array['tickets','ticket_messages','surveys','survey_respondents','survey_responses','job_openings','candidates','candidate_notes','courses','course_assignments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop; end $$;
grant select, insert, update on public.tickets, public.ticket_messages to authenticated;
grant select, insert, update, delete on public.surveys, public.job_openings, public.candidates, public.candidate_notes, public.courses, public.course_assignments to authenticated;
grant select on public.survey_respondents to authenticated;
revoke all on public.survey_responses from authenticated;

drop policy if exists tk_sel on public.tickets; drop policy if exists tk_ins on public.tickets; drop policy if exists tk_upd on public.tickets;
create policy tk_sel on public.tickets for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy tk_ins on public.tickets for insert to authenticated with check (person_id = public.my_person_id() or public.is_hr_of_company(company_id));
create policy tk_upd on public.tickets for update to authenticated using (person_id = public.my_person_id() or public.is_hr_of_company(company_id));

drop policy if exists tm_sel on public.ticket_messages; drop policy if exists tm_ins on public.ticket_messages;
create policy tm_sel on public.ticket_messages for select to authenticated using (exists (select 1 from public.tickets t where t.id = ticket_id
  and (public.is_hr_of_company(t.company_id) or (t.person_id = public.my_person_id() and not internal))));
create policy tm_ins on public.ticket_messages for insert to authenticated with check (author = auth.uid() and exists (select 1 from public.tickets t where t.id = ticket_id
  and (public.is_hr_of_company(t.company_id) or (t.person_id = public.my_person_id() and not internal and t.status <> 'closed'))));

drop policy if exists sv_sel on public.surveys; drop policy if exists sv_write on public.surveys;
create policy sv_sel on public.surveys for select to authenticated using (
  (company_id is null and (public.is_super_admin() or exists (select public.hr_company_ids()) or status = 'open'))
  or (company_id is not null and (public.is_hr_of_company(company_id) or (status = 'open' and company_id in (select public.my_company_ids())))));
create policy sv_write on public.surveys for all to authenticated using (case when company_id is null then public.is_super_admin() else public.is_hr_of_company(company_id) end)
  with check (case when company_id is null then public.is_super_admin() else public.is_hr_of_company(company_id) end);
drop policy if exists sr_sel on public.survey_respondents;
create policy sr_sel on public.survey_respondents for select to authenticated using (person_id = public.my_person_id());

drop policy if exists jo_all on public.job_openings; drop policy if exists ca_all on public.candidates; drop policy if exists cn_all on public.candidate_notes;
create policy jo_all on public.job_openings for all to authenticated using (public.is_hr_of_company(company_id)) with check (public.is_hr_of_company(company_id));
create policy ca_all on public.candidates for all to authenticated using (public.is_hr_of_company(company_id))
  with check (exists (select 1 from public.job_openings j where j.id = job_id and public.is_hr_of_company(j.company_id)));
create policy cn_all on public.candidate_notes for all to authenticated using (exists (select 1 from public.candidates c where c.id = candidate_id and public.is_hr_of_company(c.company_id)))
  with check (exists (select 1 from public.candidates c where c.id = candidate_id and public.is_hr_of_company(c.company_id)));

drop policy if exists co_sel on public.courses; drop policy if exists co_write on public.courses;
create policy co_sel on public.courses for select to authenticated using (company_id is null or public.is_hr_of_company(company_id) or company_id in (select public.my_company_ids()));
create policy co_write on public.courses for all to authenticated using (case when company_id is null then public.is_super_admin() else public.is_hr_of_company(company_id) end)
  with check (case when company_id is null then public.is_super_admin() else public.is_hr_of_company(company_id) end);
drop policy if exists cas_sel on public.course_assignments; drop policy if exists cas_write on public.course_assignments;
create policy cas_sel on public.course_assignments for select to authenticated using (person_id = public.my_person_id() or public.is_hr_of_person(person_id) or public.is_manager_of(person_id));
create policy cas_write on public.course_assignments for all to authenticated using (public.is_hr_of_person(person_id)) with check (public.is_hr_of_person(person_id));

do $$ declare f text; begin
  foreach f in array array['submit_survey(uuid,jsonb)','survey_results(uuid)','assign_course(uuid,uuid[],date)','complete_course(uuid,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop; end $$;
