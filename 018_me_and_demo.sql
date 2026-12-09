-- =====================================================================
-- HR System — 018: link the owner's account to an employee record,
-- and a demo company with fake employees (create / delete from Settings)
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Reda as an employee of Dopamine, linked to his login
-- ---------------------------------------------------------------------
do $$
declare v_uid uuid := (select id from auth.users where lower(email) = 'redaashraf55@gmail.com');
        v_dop uuid := (select id from public.companies where code = 'DOP');
        v_pid uuid;
begin
  if v_uid is null or v_dop is null then raise notice 'owner account or DOP not found'; return; end if;
  alter table public.people disable trigger user; alter table public.employments disable trigger user;
  select id into v_pid from public.people where user_id = v_uid or lower(work_email) = 'redaashraf55@gmail.com' limit 1;
  if v_pid is null then
    insert into public.people (user_id, first_name_en, last_name_en, full_name_ar, gender, nationality, work_email, is_active)
    values (v_uid, 'Reda', 'Ashraf', 'رضا أشرف', 'male', 'EG', 'redaashraf55@gmail.com', true) returning id into v_pid;
  else
    update public.people set user_id = v_uid where id = v_pid and user_id is null;
  end if;
  insert into public.employments (person_id, company_id, employee_code, job_title_en, job_title_ar, hire_date, is_sponsor, status)
  values (v_pid, v_dop, 'DOP-0001', 'Media Buyer', 'مسؤول شراء الإعلانات', '2026-06-01', true, 'active')
  on conflict (person_id, company_id) do nothing;
  alter table public.people enable trigger user; alter table public.employments enable trigger user;
end $$;

-- tasks: let the database clear the creator when that person is deleted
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

-- ---------------------------------------------------------------------
-- 2) Demo data: company DEMO with 20 fictional employees and activity
-- ---------------------------------------------------------------------
create or replace function public.delete_demo_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_co uuid := (select id from public.companies where code = 'DEMO'); n int;
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'NOT_ALLOWED'; end if;
  if v_co is null then return jsonb_build_object('deleted', 0); end if;
  delete from public.tasks where company_id = v_co;
  -- people who only work for the demo company
  delete from public.people p where exists (select 1 from public.employments e where e.person_id = p.id and e.company_id = v_co)
    and not exists (select 1 from public.employments e where e.person_id = p.id and e.company_id <> v_co);
  get diagnostics n = row_count;
  delete from public.employments where company_id = v_co;
  delete from public.notifications where ref_key like 'demo:%';
  delete from public.companies where id = v_co;
  return jsonb_build_object('deleted', n);
end $$;

create or replace function public.seed_demo_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_co uuid; v_b uuid; v_d uuid; v_me uuid := (select id from public.people where user_id = auth.uid());
  v_owner uuid := (select id from public.people where lower(work_email) = 'redaashraf55@gmail.com');
  v_today date := (now() at time zone 'Asia/Dubai')::date;
  v_now_min int := extract(hour from now() at time zone 'Asia/Dubai')::int * 60 + extract(minute from now() at time zone 'Asia/Dubai')::int;
  dep jsonb := '{}'; ids uuid[] := '{}'; pid uuid; i int; d date; r double precision; v_in timestamptz; v_out timestamptz; v_mode text; v_off uuid;
  v_cyc uuid; v_fund uuid; v_sh1 uuid; v_sh2 uuid; t text;
  tabs text[] := array['companies','offices','departments','work_schedules','shifts','people','employments','attendance','leave_requests','permission_requests',
    'wfh_requests','overtime_requests','attendance_corrections','shift_change_requests','tasks','task_comments','petty_funds','petty_entries','company_expenses',
    'field_visits','kudos','review_cycles','appraisals','announcements','assets','person_documents','office_assignments','loans','expense_claims'];
  -- first, last, arabic name, gender, nationality, department, job en, job ar, branch (b/d), manager index (0 = none, -1 = owner)
  emp jsonb := '[
   ["Khalid","Al Mansoori","خالد المنصوري","male","AE","ops","General Manager","المدير العام","b",0],
   ["Mariam","Haddad","مريم حداد","female","LB","sales","Sales Manager","مديرة المبيعات","b",1],
   ["Omar","Farouk","عمر فاروق","male","EG","sales","Senior Travel Consultant","مستشار سفر أول","b",2],
   ["Aisha","Rahman","عائشة رحمن","female","IN","sales","Travel Consultant","مستشارة سفر","d",2],
   ["Youssef","Nasser","يوسف ناصر","male","JO","sales","Travel Consultant","مستشار سفر","d",2],
   ["Priya","Menon","بريا مينون","female","IN","visa","Visa Officer","مسؤولة تأشيرات","b",7],
   ["Hassan","Al Amiri","حسن العامري","male","AE","visa","Visa Team Lead","قائد فريق التأشيرات","b",1],
   ["Fatima","Zahra","فاطمة الزهراء","female","MA","visa","Visa Officer","مسؤولة تأشيرات","d",7],
   ["Ahmed","Saleh","أحمد صالح","male","EG","ops","Operations Supervisor","مشرف العمليات","b",1],
   ["Rania","Khoury","رانيا خوري","female","SY","ops","Ticketing Agent","موظفة إصدار تذاكر","b",9],
   ["Bilal","Qureshi","بلال قريشي","male","PK","ops","Ticketing Agent","موظف إصدار تذاكر","d",9],
   ["Noura","Al Shamsi","نورة الشامسي","female","AE","acc","Accountant","محاسبة","b",13],
   ["Samer","Daher","سامر ضاهر","male","LB","acc","Finance Manager","المدير المالي","b",1],
   ["Joseph","Mathew","جوزيف ماثيو","male","IN","acc","Accounts Assistant","مساعد حسابات","d",13],
   ["Layla","Mostafa","ليلى مصطفى","female","EG","mkt","Content Creator","صانعة محتوى","b",-1],
   ["Karim","Benali","كريم بن علي","male","TN","mkt","Graphic Designer","مصمم جرافيك","b",-1],
   ["Sara","Al Hashimi","سارة الهاشمي","female","AE","sales","Corporate Sales Executive","تنفيذية مبيعات الشركات","b",2],
   ["Tariq","Hussain","طارق حسين","male","PK","ops","Driver & Courier","سائق ومندوب","d",9],
   ["Dina","Abdelrahman","دينا عبد الرحمن","female","SD","sales","Group Tours Coordinator","منسقة الرحلات الجماعية","b",2],
   ["Mohammed","Al Zaabi","محمد الزعابي","male","AE","ops","PRO","مندوب علاقات حكومية","d",9]]';
  e jsonb; mgr uuid; home_people int[] := array[3,4,15,16,17];
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'NOT_ALLOWED'; end if;
  perform public.delete_demo_data();
  perform setseed(0.4242);
  foreach t in array tabs loop execute format('alter table public.%I disable trigger user', t); end loop;

  insert into public.companies (code, name_en, name_ar, emirate) values ('DEMO', 'Demo Company', 'شركة تجريبية', 'Dubai') returning id into v_co;
  insert into public.offices (company_id, name, emirate, latitude, longitude, geofence_radius_m) values (v_co, 'Demo — Al Barsha', 'Dubai', 25.112400, 55.198000, 150) returning id into v_b;
  insert into public.offices (company_id, name, emirate, latitude, longitude, geofence_radius_m) values (v_co, 'Demo — Deira', 'Dubai', 25.269700, 55.309500, 150) returning id into v_d;
  insert into public.work_schedules (company_id, start_time, end_time, weekend_days, grace_minutes) values (v_co, '09:00', '18:00', '{0,6}', 10);
  insert into public.shifts (company_id, name, start_time, end_time, color) values (v_co, 'Morning', '08:00', '16:00', '#cfe3ff') returning id into v_sh1;
  insert into public.shifts (company_id, name, start_time, end_time, color) values (v_co, 'Evening', '13:00', '22:00', '#ffe3c2') returning id into v_sh2;
  insert into public.departments (company_id, name_en, name_ar) values (v_co, 'Sales', 'المبيعات'), (v_co, 'Visa', 'التأشيرات'), (v_co, 'Operations', 'العمليات'), (v_co, 'Accounts', 'الحسابات'), (v_co, 'Marketing', 'التسويق');
  select jsonb_object_agg(k, id) into dep from (select case name_en when 'Sales' then 'sales' when 'Visa' then 'visa' when 'Operations' then 'ops' when 'Accounts' then 'acc' else 'mkt' end k, id from public.departments where company_id = v_co) x;

  -- people & employments (birthdays / anniversaries placed so the wall has something today and this week)
  for i in 1..jsonb_array_length(emp) loop
    e := emp -> (i - 1);
    insert into public.people (first_name_en, last_name_en, full_name_ar, gender, nationality, work_email, mobile, date_of_birth, is_active)
    values (e->>0, e->>1, e->>2, (e->>3)::public.gender_type, e->>4,
            lower(replace(e->>0 || '.' || (e->>1), ' ', '')) || '@demo.example', '+9715000' || lpad((1000 + i)::text, 5, '0'),
            case i when 3 then make_date(1992, extract(month from v_today)::int, extract(day from v_today)::int)
                   when 10 then (make_date(1995, 1, 1) + ((v_today + 4) - date_trunc('year', v_today + 4)::date))
                   else make_date(1984 + (i * 7) % 16, 1 + (i * 5) % 12, 1 + (i * 11) % 27) end, true)
    returning id into pid;
    ids := ids || pid;
  end loop;
  for i in 1..jsonb_array_length(emp) loop
    e := emp -> (i - 1);
    mgr := case when (e->>9)::int = -1 then coalesce(v_owner, ids[1]) when (e->>9)::int = 0 then null else ids[(e->>9)::int] end;
    insert into public.employments (person_id, company_id, employee_code, department_id, office_id, job_title_en, job_title_ar, manager_person_id, hire_date, is_sponsor, status)
    values (ids[i], v_co, 'DEMO-' || lpad(i::text, 3, '0'), (dep ->> (e->>5))::uuid, case when e->>8 = 'b' then v_b else v_d end, e->>6, e->>7, mgr,
            (case i when 6 then (v_today + 6) - interval '3 years' when 12 then v_today - interval '1 year' else make_date(2019 + i % 7, 1 + (i * 3) % 12, 1 + (i * 7) % 27) end)::date, true,
            (case when i = 18 then 'on_notice' else 'active' end)::public.employment_status);
  end loop;

  -- attendance: the last 30 days
  for i in 1..array_length(ids, 1) loop
    for d in select g::date from generate_series(v_today - 30, v_today - 1, '1 day') g where extract(dow from g) not in (0, 6) loop
      r := random();
      continue when d < (select hire_date from public.employments where person_id = ids[i] and company_id = v_co);
      if r < 0.05 then continue; end if;                                   -- absent
      v_mode := case when i = any(home_people) and random() < 0.3 then 'home' else 'office' end;
      v_in := (d + time '08:40' + ((case when r < 0.17 then 35 + random() * 50 else random() * 28 end) || ' minutes')::interval) at time zone 'Asia/Dubai';
      v_out := (d + time '17:55' + ((random() * 50) || ' minutes')::interval) at time zone 'Asia/Dubai';
      v_off := case when v_mode = 'home' then null else (select office_id from public.employments where person_id = ids[i] and company_id = v_co) end;
      insert into public.attendance (person_id, company_id, day, check_in, check_out, mode, office_id, expected_office_id, flags, source,
                                     in_lat, in_lng, in_distance_m)
      values (ids[i], v_co, d, v_in, v_out, v_mode, v_off, v_off,
              case when random() < 0.04 then array['outside_office'] when random() < 0.03 then array['new_device'] else '{}' end, 'mobile',
              case when v_off = v_b then 25.112450 when v_off = v_d then 25.269650 end, case when v_off = v_b then 55.198050 when v_off = v_d then 55.309450 end,
              case when v_off is not null then (10 + random() * 60)::int end);
    end loop;
  end loop;

  -- today (only once the working day has started)
  if extract(dow from v_today) not in (0, 6) and v_now_min > 9 * 60 then
    for i in 1..array_length(ids, 1) loop
      continue when i in (5, 12, 18);                                        -- not in yet / on leave
      r := random();
      v_mode := case when i in (4, 15, 16) then 'home' else 'office' end;
      v_in := (v_today + time '08:35' + ((case when i in (2, 9, 11) then 40 + random() * 30 else random() * 25 end) || ' minutes')::interval) at time zone 'Asia/Dubai';
      continue when v_in > now();
      v_off := case when v_mode = 'home' then null else (select office_id from public.employments where person_id = ids[i] and company_id = v_co) end;
      insert into public.attendance (person_id, company_id, day, check_in, mode, office_id, expected_office_id, flags, source)
      values (ids[i], v_co, v_today, v_in, v_mode, v_off, v_off, case when i = 11 then array['outside_office'] when i = 16 then array['home_unapproved'] else '{}' end, 'mobile');
    end loop;
  end if;

  -- leave
  insert into public.leave_requests (person_id, company_id, leave_type, start_date, end_date, days, reason, status, created_at) values
    (ids[12], v_co, 'annual', v_today - 1, v_today + 3, 3, 'Family visit to Al Ain', 'approved', now() - interval '12 days'),
    (ids[18], v_co, 'sick', v_today, v_today, 1, 'Flu', 'approved', now() - interval '6 hours'),
    (ids[3],  v_co, 'annual', v_today + 14, v_today + 21, 6, 'Holiday in Georgia', 'pending', now() - interval '3 hours'),
    (ids[6],  v_co, 'annual', v_today + 7, v_today + 7, 0.5, 'Embassy appointment', 'pending', now() - interval '1 day'),
    (ids[10], v_co, 'annual', v_today + 30, v_today + 41, 10, 'Trip home', 'manager_approved', now() - interval '2 days'),
    (ids[17], v_co, 'annual', v_today - 20, v_today - 16, 5, 'Vacation', 'approved', now() - interval '35 days'),
    (ids[8],  v_co, 'sick', v_today - 9, v_today - 9, 1, 'Medical check', 'approved', now() - interval '9 days');
  update public.leave_requests set half_day = 'am' where person_id = ids[6] and start_date = v_today + 7;

  -- permissions, remote work, overtime, corrections, shift change
  insert into public.permission_requests (person_id, company_id, day, from_time, to_time, minutes, reason, status, created_at) values
    (ids[4], v_co, v_today, '15:00', '16:30', 90, 'Bank appointment', 'pending', now() - interval '2 hours'),
    (ids[9], v_co, v_today + 1, '09:00', '10:00', 60, 'School meeting', 'pending', now() - interval '5 hours'),
    (ids[14], v_co, v_today - 3, '16:00', '18:00', 120, 'RTA appointment', 'approved', now() - interval '4 days');
  insert into public.wfh_requests (person_id, company_id, day, reason, status, created_at) values
    (ids[17], v_co, v_today + 1, 'Waiting for a home delivery', 'pending', now() - interval '1 hour'),
    (ids[15], v_co, v_today, 'Editing videos', 'approved', now() - interval '1 day');
  insert into public.overtime_requests (person_id, company_id, day, minutes, reason, status, created_at) values
    (ids[19], v_co, v_today - 1, 150, 'Late group arrival at DXB Terminal 3', 'pending', now() - interval '10 hours'),
    (ids[11], v_co, v_today - 2, 90, 'Urgent re-issue for 12 tickets', 'pending', now() - interval '1 day'),
    (ids[3],  v_co, v_today - 6, 120, 'Eid package launch', 'approved', now() - interval '6 days');
  insert into public.attendance_corrections (person_id, company_id, day, req_in, req_out, reason, status, created_at) values
    (ids[10], v_co, v_today - 2, null, '18:20', 'Forgot to check out, phone battery died', 'pending', now() - interval '1 day'),
    (ids[20], v_co, v_today - 4, '08:55', null, 'Was at the immigration office first thing', 'pending', now() - interval '3 days');
  insert into public.shift_change_requests (person_id, company_id, day, shift_id, reason, status, created_at) values
    (ids[5], v_co, v_today + 2, v_sh2, 'Morning appointment at the hospital', 'pending', now() - interval '4 hours');
  insert into public.loans (person_id, company_id, kind, total, installments, reason, status, created_at) values
    (ids[11], v_co, 'advance', 2500, 2, 'School fees', 'requested', now() - interval '1 day'),
    (ids[14], v_co, 'loan', 6000, 6, 'Car repair', 'active', now() - interval '40 days');
  insert into public.expense_claims (person_id, company_id, category, spend_date, amount, description, status, created_at) values
    (ids[18], v_co, 'fuel', v_today - 2, 145.50, 'Airport runs for the Baku group', 'pending', now() - interval '1 day'),
    (ids[2], v_co, 'meals', v_today - 5, 320, 'Lunch with a corporate client', 'pending', now() - interval '4 days');
  insert into public.office_assignments (person_id, company_id, office_id, date_from, date_to, note) values
    (ids[5], v_co, v_b, v_today - 1, v_today + 5, 'Covering Al Barsha during the Eid rush');

  -- tasks
  insert into public.tasks (company_id, title, description, assignee_person_id, creator_person_id, priority, status, due_date, created_at) values
    (v_co, 'Prepare Eid group tour brochure', 'Prices from 3 hotels in Tbilisi and Baku, then send the draft to marketing', ids[19], ids[2], 'high', 'todo', v_today + 3, now() - interval '2 days'),
    (v_co, 'Renew the Al Barsha trade license', 'Collect the documents and book the DED appointment', ids[20], ids[1], 'urgent', 'in_progress', v_today + 1, now() - interval '5 days'),
    (v_co, 'Visa files for the London group', '14 applications — check bank statements', ids[7], ids[1], 'high', 'review', v_today + 2, now() - interval '4 days'),
    (v_co, 'Instagram reels for the Maldives offer', '3 reels + 5 stories', ids[15], v_owner, 'medium', 'in_progress', v_today + 4, now() - interval '1 day'),
    (v_co, 'Design the Winter in Korea banners', 'Post 4:5 and story 9:16', ids[16], v_owner, 'medium', 'todo', v_today + 6, now() - interval '6 hours'),
    (v_co, 'Monthly supplier reconciliation', null, ids[12], ids[13], 'medium', 'todo', v_today - 1, now() - interval '8 days'),
    (v_co, 'Update the corporate client price list', null, ids[17], ids[2], 'low', 'todo', null, now() - interval '3 days'),
    (v_co, 'Airport pick-up schedule for next week', null, ids[18], ids[9], 'medium', 'done', v_today - 2, now() - interval '7 days'),
    (v_co, 'Review this month''s ad spend report', 'Compare Meta and ChatGPT ads results', v_owner, ids[1], 'high', 'todo', v_today + 2, now() - interval '3 hours'),
    (v_co, 'Train new staff on the booking system', null, ids[3], ids[2], 'low', 'done', v_today - 6, now() - interval '12 days');
  update public.tasks set completed_at = now() - interval '1 day' where company_id = v_co and status = 'done';

  -- petty cash & company expenses
  insert into public.petty_funds (company_id, person_id, amount, issued_on, purpose, status) values (v_co, ids[20], 3000, v_today - 12, 'Government fees & typing centre', 'open') returning id into v_fund;
  insert into public.petty_entries (fund_id, spend_date, amount, category, description, status, created_at) values
    (v_fund, v_today - 10, 420, 'government', 'Visa medical fees', 'approved', now() - interval '10 days'),
    (v_fund, v_today - 6, 85, 'printing', 'Typing centre', 'approved', now() - interval '6 days'),
    (v_fund, v_today - 1, 610, 'government', 'Labour card renewal', 'pending', now() - interval '20 hours');
  insert into public.petty_funds (company_id, person_id, amount, issued_on, purpose, status) values (v_co, ids[18], 1500, v_today - 20, 'Fuel & parking', 'open') returning id into v_fund;
  insert into public.petty_entries (fund_id, spend_date, amount, category, description, status, created_at) values
    (v_fund, v_today - 15, 200, 'fuel', null, 'approved', now() - interval '15 days'), (v_fund, v_today - 3, 65, 'transport', 'Salik & parking', 'pending', now() - interval '3 days');
  insert into public.company_expenses (company_id, office_id, category, spend_date, amount, vendor, description) values
    (v_co, v_b, 'rent', date_trunc('month', v_today)::date, 18000, 'Barsha Heights LLC', 'Office rent'),
    (v_co, v_d, 'rent', date_trunc('month', v_today)::date, 11000, 'Deira Properties', 'Office rent'),
    (v_co, null, 'marketing', v_today - 3, 6400, 'Meta', 'Instagram ads'),
    (v_co, null, 'software', v_today - 8, 1200, 'GDS subscription', null),
    (v_co, v_b, 'telecom', v_today - 5, 950, 'du', 'Internet & lines'),
    (v_co, v_b, 'utilities', v_today - 7, 1340, 'DEWA', null),
    (v_co, v_d, 'office_supplies', v_today - 2, 380, 'Office supplies store', null),
    (v_co, null, 'hospitality', v_today - 1, 520, 'Café', 'Client meeting');

  -- field visits (past days)
  insert into public.field_visits (person_id, company_id, visited_at, place_name, purpose, note, lat, lng) values
    (ids[7], v_co, ((v_today - 1) + time '10:20') at time zone 'Asia/Dubai', 'UK Visa Centre — Wafi', 'embassy', 'Submitted 6 passports for the London group', 25.229000, 55.318000),
    (ids[20], v_co, ((v_today - 1) + time '11:05') at time zone 'Asia/Dubai', 'Amer Centre — Al Barsha', 'government', 'Two visa renewals', 25.114000, 55.193000),
    (ids[17], v_co, ((v_today - 1) + time '14:30') at time zone 'Asia/Dubai', 'Emaar Business Park', 'client', 'Corporate travel contract presentation', 25.087000, 55.153000),
    (ids[19], v_co, ((v_today - 2) + time '12:00') at time zone 'Asia/Dubai', 'Atlantis The Palm', 'hotel', 'Group rates for Eid', 25.130000, 55.117000),
    (ids[18], v_co, ((v_today - 2) + time '16:10') at time zone 'Asia/Dubai', 'DXB Terminal 3', 'airport', 'Picked up the Baku group (22 pax)', 25.248000, 55.352000);

  -- recognition wall
  insert into public.kudos (from_person, to_person, company_id, badge, message, created_at) values
    (ids[2], ids[3], v_co, 'customer_hero', 'You saved the Al Kaabi family booking at the last minute — the client called to thank you by name!', now() - interval '3 hours'),
    (ids[1], ids[7], v_co, 'above_beyond', 'All 14 London visa files ready two days early. Outstanding work.', now() - interval '1 day'),
    (ids[10], ids[11], v_co, 'teamwork', 'Thanks for covering my ticketing queue while I was at the airport.', now() - interval '2 days'),
    (ids[9], ids[18], v_co, 'helper', 'Picked up the Baku group at 3 AM without a single complaint. Thank you!', now() - interval '2 days'),
    (ids[2], ids[19], v_co, 'innovator', 'The new group tour idea for Eid is brilliant — 40 bookings already.', now() - interval '4 days'),
    (ids[15], ids[16], v_co, 'star', 'The Korea banners look amazing!', now() - interval '5 days');
  if v_owner is not null then
    insert into public.kudos (from_person, to_person, company_id, badge, message, created_at) values
      (ids[15], v_owner, v_co, 'leader', 'Thank you for the clear campaign brief and for trusting us with the content.', now() - interval '6 hours');
  end if;

  -- performance review cycle
  insert into public.review_cycles (company_id, name, period_start, period_end, criteria, self_review, status)
  values (v_co, 'تقييم 2026', make_date(extract(year from v_today)::int, 1, 1), make_date(extract(year from v_today)::int, 12, 31),
          '[{"name":"جودة العمل","weight":2},{"name":"خدمة العملاء","weight":2},{"name":"العمل الجماعي","weight":1},{"name":"الالتزام والانضباط","weight":1},{"name":"المبادرة والتطوير","weight":1},{"name":"تحقيق الأهداف والمبيعات","weight":1}]', true, 'open')
  returning id into v_cyc;
  insert into public.appraisals (cycle_id, person_id, reviewer_person_id)
  select v_cyc, e.person_id, e.manager_person_id from public.employments e where e.company_id = v_co;
  update public.appraisals a set self_scores = s.sc, self_comment = 'I closed more group bookings than last year and helped train two new colleagues.', self_at = now() - interval '3 days'
  from (select person_id, jsonb_build_object('0', 3 + (random() * 2)::int, '1', 3 + (random() * 2)::int, '2', 4, '3', 3 + (random() * 2)::int, '4', 3 + (random() * 2)::int, '5', 3 + (random() * 2)::int) sc
        from public.employments where company_id = v_co) s
  where a.cycle_id = v_cyc and a.person_id = s.person_id and a.person_id = any(ids[2:13]);
  update public.appraisals a set mgr_scores = a.self_scores - '2' || jsonb_build_object('2', 5), mgr_comment = 'Reliable, great with clients. Next step: lead a small team.', mgr_at = now() - interval '1 day', status = 'completed'
  where a.cycle_id = v_cyc and a.person_id = any(ids[2:8]);
  update public.appraisals a set final_score = public.appraisal_score(c.criteria, a.mgr_scores) from public.review_cycles c where c.id = a.cycle_id and a.cycle_id = v_cyc and a.status = 'completed';

  -- announcements, assets, documents that expire soon
  insert into public.announcements (company_id, title, body, pinned, created_at) values
    (v_co, 'Eid working hours', 'During Eid the branches open 10:00–16:00. Please check your shift on the schedule.', true, now() - interval '1 day'),
    (v_co, 'Welcome to our new colleagues', 'A warm welcome to Noura and Mohammed who joined the team this month.', false, now() - interval '4 days');
  insert into public.assets (company_id, person_id, name, category, serial_no, assigned_at) values
    (v_co, ids[3], 'MacBook Air 13"', 'Laptop', 'C02-DEMO-101', v_today - 300), (v_co, ids[4], 'Dell Latitude 5440', 'Laptop', 'DL-DEMO-202', v_today - 200),
    (v_co, ids[16], 'MacBook Pro 14"', 'Laptop', 'C02-DEMO-303', v_today - 150), (v_co, ids[18], 'Toyota Hiace — D 12345', 'Vehicle', 'VIN-DEMO-404', v_today - 400),
    (v_co, ids[20], 'iPhone 15', 'Phone', 'IMEI-DEMO-505', v_today - 90), (v_co, ids[2], 'Company SIM (du)', 'SIM', 'SIM-DEMO-606', v_today - 500);
  insert into public.person_documents (person_id, type_code, doc_number, issue_date, expiry_date, notes) values
    (ids[4], 'passport', 'DEMO-P-001', v_today - 3600, v_today + 12, 'Demo data'),
    (ids[11], 'residence_visa', 'DEMO-V-002', v_today - 700, v_today + 25, 'Demo data'),
    (ids[8], 'emirates_id', 'DEMO-E-003', v_today - 720, v_today - 3, 'Demo data'),
    (ids[14], 'work_permit', 'DEMO-W-004', v_today - 700, v_today + 50, 'Demo data');

  foreach t in array tabs loop execute format('alter table public.%I enable trigger user', t); end loop;
  return jsonb_build_object('company', 'DEMO', 'employees', array_length(ids, 1),
    'attendance', (select count(*) from public.attendance where company_id = v_co), 'requests', 16);
end $$;

revoke execute on function public.seed_demo_data(), public.delete_demo_data() from anon, public;
grant execute on function public.seed_demo_data(), public.delete_demo_data() to authenticated;

select public.seed_demo_data() as demo;
select (select p.first_name_en || ' ' || p.last_name_en || ' → ' || c.code from public.people p join public.employments e on e.person_id = p.id join public.companies c on c.id = e.company_id
        where lower(p.work_email) = 'redaashraf55@gmail.com' limit 1) as owner_linked;
