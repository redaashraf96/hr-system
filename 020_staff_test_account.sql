-- =====================================================================
-- HR System — 020: an employee-only test login on a demo employee
-- redaashraf55+staff@gmail.com → Layla Mostafa (Demo Company, Content Creator)
-- The "+staff" address arrives in the owner's normal Gmail inbox.
-- Safe to run more than once.
-- =====================================================================
create or replace function public.link_staff_test_account()
returns void language sql security definer set search_path = public, auth as $$
  update public.people p
     set work_email = 'redaashraf55+staff@gmail.com',
         user_id = coalesce(p.user_id, (select u.id from auth.users u where lower(u.email) = 'redaashraf55+staff@gmail.com'
                                        and not exists (select 1 from public.people x where x.user_id = u.id)))
   where p.id = (select e.person_id from public.employments e join public.companies c on c.id = e.company_id
                 where c.code = 'DEMO' and e.employee_code = 'DEMO-015');
$$;
revoke execute on function public.link_staff_test_account() from anon, public, authenticated;

-- keep the link when the demo data is recreated
do $$
declare d text := pg_get_functiondef('public.seed_demo_data()'::regprocedure);
begin
  if position('link_staff_test_account' in d) = 0 then
    d := replace(d, '  perform public.demo_tracking();', '  perform public.demo_tracking();' || chr(10) || '  perform public.link_staff_test_account();');
    if position('link_staff_test_account' in d) = 0 then raise exception 'PATCH_FAILED: seed_demo_data'; end if;
    execute d;
  end if;
end $$;

select public.link_staff_test_account();
select p.id as person_id, p.first_name_en || ' ' || p.last_name_en as employee, p.work_email, e.job_title_ar
from public.people p join public.employments e on e.person_id = p.id
where p.work_email = 'redaashraf55+staff@gmail.com';
