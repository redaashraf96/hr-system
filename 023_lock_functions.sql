-- =====================================================================
-- HR System — 023: close functions that were callable from outside
-- Supabase gives anon + authenticated EXECUTE on every new function in
-- "public" by default, so a SECURITY DEFINER function with no check
-- inside it is open to the API unless it is revoked explicitly.
-- Internal callers (payroll, triggers, demo seeding) still work: they run
-- as the function owner, not as the signed-in user.
-- Safe to run more than once.
-- =====================================================================

-- 1) salary_at: returned ANY employee's salary to ANY caller (even signed out).
--    Only used inside generate_payroll / attendance exceptions / end-of-service.
revoke execute on function public.salary_at(uuid, uuid, date) from public, anon, authenticated;

-- 2) recount_leave_days: rewrites leave day counts for any person. Trigger-only.
revoke execute on function public.recount_leave_days(uuid, date, date) from public, anon, authenticated;

-- 3) demo_tracking: changes app settings. Only called by seed_demo_data().
revoke execute on function public.demo_tracking() from public, anon, authenticated;

-- 4) run_released: used by the payslip RLS policy, so signed-in users keep it;
--    signed-out visitors have no reason to call it.
revoke execute on function public.run_released(uuid) from public, anon;
grant  execute on function public.run_released(uuid) to authenticated;

-- 5) internal helpers that 009/010/011/012/020 revoked only from public/anon
--    stay closed to authenticated as well (idempotent re-check).
do $$ declare f text; begin
  foreach f in array array[
    'notify(uuid,text,text,text,text,text,text,text,boolean)','run_alerts()','pname_ar(uuid)','pname_en(uuid)',
    'hr_users_of(uuid)','user_of(uuid)','evaluate_all_violations()','attendance_days(date,date,uuid)',
    'wa_claim(int)','wa_result(uuid,boolean,text,text,boolean)','wa_kick()',
    'invite_targets(uuid,uuid[])','mark_invited(uuid[])','link_staff_test_account()'] loop
    if to_regprocedure('public.' || f) is not null then
      execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    end if;
  end loop;
end $$;

-- check: every row should say false
select f as function,
       has_function_privilege('anon', f, 'execute')          as anon_can_call,
       has_function_privilege('authenticated', f, 'execute') as signed_in_can_call
from unnest(array['public.salary_at(uuid,uuid,date)','public.recount_leave_days(uuid,date,date)',
                  'public.demo_tracking()','public.notify(uuid,text,text,text,text,text,text,text,boolean)',
                  'public.run_alerts()']) f;
