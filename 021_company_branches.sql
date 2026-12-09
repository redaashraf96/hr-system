-- =====================================================================
-- HR System — 021: one branch per company, named after the company
-- Safe to run more than once.
-- =====================================================================

-- real companies: a branch with the company's name (location is set from the map later)
insert into public.offices (company_id, name, emirate, geofence_radius_m)
select c.id, c.name_en, 'Dubai', 150 from public.companies c
where c.code in ('DOP', 'GET', 'BRV') and not exists (select 1 from public.offices o where o.company_id = c.id);

update public.employments e set office_id = (select o.id from public.offices o where o.company_id = e.company_id order by o.created_at limit 1)
where e.office_id is null and e.company_id in (select id from public.companies where code in ('DOP', 'GET', 'BRV'));

-- demo company: a single branch called after the company
do $$
declare v_co uuid := (select id from public.companies where code = 'DEMO'); v_main uuid; d text;
begin
  if v_co is not null then
    select id into v_main from public.offices where company_id = v_co order by created_at limit 1;
    update public.offices set name = 'Demo Company' where id = v_main;
    -- a manager must work for the same company: demo staff report to the demo general manager
    update public.employments e set manager_person_id = (select person_id from public.employments where company_id = v_co and employee_code = 'DEMO-001')
    where e.company_id = v_co and e.manager_person_id is not null
      and not exists (select 1 from public.employments m where m.person_id = e.manager_person_id and m.company_id = v_co and m.status <> 'terminated');
    update public.employments set office_id = v_main where company_id = v_co;
    update public.attendance set office_id = v_main where company_id = v_co and office_id is not null;
    update public.attendance set expected_office_id = v_main where company_id = v_co and expected_office_id is not null;
    update public.office_assignments set office_id = v_main where company_id = v_co;
    update public.company_expenses set office_id = v_main where company_id = v_co and office_id is not null;
    delete from public.offices where company_id = v_co and id <> v_main;
  end if;

  -- the demo generator creates the same single branch from now on
  d := pg_get_functiondef('public.seed_demo_data()'::regprocedure);
  if position('Demo — Deira' in d) > 0 then
    d := replace(d, '''Demo — Al Barsha''', '''Demo Company''');
    d := replace(d, 'then coalesce(v_owner, ids[1]) when', 'then ids[1] when');
    d := replace(d, '  insert into public.offices (company_id, name, emirate, latitude, longitude, geofence_radius_m) values (v_co, ''Demo — Deira'', ''Dubai'', 25.269700, 55.309500, 150) returning id into v_d;',
                    '  v_d := v_b;');
    if position('Demo — Deira' in d) > 0 then raise exception 'PATCH_FAILED: seed_demo_data'; end if;
    execute d;
  end if;
end $$;

select c.code, o.name, o.latitude is not null as has_location
from public.offices o join public.companies c on c.id = o.company_id order by c.code;
