-- =====================================================================
-- HR System — 022: a demo admin login, limited to the Demo Company
-- redaashraf55+admin@gmail.com → Khalid Al Mansoori (General Manager, DEMO-001), HR role on DEMO only
-- (the existing employee test login stays: redaashraf55+staff@gmail.com → Layla Mostafa)
-- Safe to run more than once; re-applied automatically when the demo data is recreated.
-- =====================================================================
create or replace function public.link_staff_test_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_co uuid := (select id from public.companies where code = 'DEMO'); r record; v_uid uuid;
begin
  if v_co is null then return; end if;
  for r in select * from (values ('DEMO-015', 'redaashraf55+staff@gmail.com', false), ('DEMO-001', 'redaashraf55+admin@gmail.com', true)) v(code, email, is_admin) loop
    select u.id into v_uid from auth.users u where lower(u.email) = r.email;
    update public.people p
       set work_email = r.email,
           user_id = coalesce(p.user_id, case when v_uid is not null and not exists (select 1 from public.people x where x.user_id = v_uid) then v_uid end)
     where p.id = (select e.person_id from public.employments e where e.company_id = v_co and e.employee_code = r.code);
    if r.is_admin and v_uid is not null then
      insert into public.user_roles (user_id, role, company_id) values (v_uid, 'hr', v_co) on conflict do nothing;
    end if;
  end loop;
end $$;
revoke execute on function public.link_staff_test_account() from anon, public, authenticated;

select public.link_staff_test_account();
select p.id as person_id, p.first_name_en || ' ' || p.last_name_en as employee, p.work_email, p.user_id is not null as has_login,
       exists (select 1 from public.user_roles ur where ur.user_id = p.user_id and ur.role = 'hr') as is_hr
from public.people p where p.work_email like 'redaashraf55+%' order by 2;
