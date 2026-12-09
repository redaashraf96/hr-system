-- =====================================================================
-- HR System — 004 Seed data: the 3 companies + document types
-- Edit legal names / Arabic names / emirate to match each trade licence.
-- =====================================================================

insert into public.companies (code, name_en, name_ar, emirate) values
  ('DOP', 'Dopamine',    'دوبامين', 'Dubai'),
  ('GET', 'Golden Eagle', 'جولدن إيجل',     'Dubai'),
  ('BRV', 'Bravo',        'برافو',            'Dubai')
on conflict (code) do nothing;

-- Person documents
insert into public.document_types (code, scope, name_en, name_ar, has_expiry, is_required, alert_days, sort_order) values
  ('passport',          'person',  'Passport',                    'جواز السفر',              true,  true,  '{180,90,30}', 10),
  ('residence_visa',    'person',  'Residence Visa',              'الإقامة',                 true,  true,  '{90,60,30}',  20),
  ('emirates_id',       'person',  'Emirates ID',                 'الهوية الإماراتية',        true,  true,  '{90,60,30}',  30),
  ('work_permit',       'person',  'Work Permit / Labour Card',   'تصريح العمل / بطاقة العمل', true,  false, '{90,60,30}',  40),
  ('labour_contract',   'person',  'Labour Contract',             'عقد العمل',               true,  true,  '{90,60,30}',  50),
  ('passport_photo',    'person',  'Passport Photo',              'صورة شخصية',              false, true,  '{}',          60),
  ('health_insurance',  'person',  'Health Insurance Card',       'بطاقة التأمين الصحي',      true,  false, '{60,30}',     70),
  ('ilo_insurance',     'person',  'Unemployment Insurance (ILOE)','تأمين التعطل عن العمل',   true,  false, '{60,30}',     80),
  ('driving_license',   'person',  'Driving License',             'رخصة القيادة',            true,  false, '{60,30}',     90),
  ('degree',            'person',  'Degree Certificate',          'الشهادة الدراسية',         false, false, '{}',          100),
  ('other_person',      'person',  'Other',                       'مستند آخر',               false, false, '{}',          999)
on conflict (code) do nothing;

-- Company documents
insert into public.document_types (code, scope, name_en, name_ar, has_expiry, is_required, alert_days, sort_order) values
  ('trade_license',      'company', 'Trade License',             'الرخصة التجارية',     true,  true,  '{90,60,30}', 10),
  ('establishment_card', 'company', 'Establishment Card',        'بطاقة المنشأة',       true,  true,  '{90,60,30}', 20),
  ('ejari',              'company', 'Ejari / Tenancy Contract',  'إيجاري / عقد الإيجار', true,  true,  '{90,60,30}', 30),
  ('chamber_cert',       'company', 'Chamber of Commerce',       'شهادة الغرفة التجارية', true,  false, '{60,30}',    40),
  ('vat_cert',           'company', 'VAT Registration',          'شهادة ضريبة القيمة المضافة', false, false, '{}',   50),
  ('dtcm_license',       'company', 'DET / Tourism License',     'ترخيص دائرة الاقتصاد والسياحة', true, false, '{90,60,30}', 60),
  ('other_company',      'company', 'Other',                     'مستند آخر',            false, false, '{}',         999)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------
-- After you sign up in the app with YOUR email, run this ONE time
-- (replace the email) to make yourself Super Admin:
--
--   insert into public.user_roles (user_id, role)
--   select id, 'super_admin' from auth.users where email = 'you@example.com';
--
-- To make someone HR of one company:
--
--   insert into public.user_roles (user_id, role, company_id)
--   select u.id, 'hr', c.id
--   from auth.users u, public.companies c
--   where u.email = 'hr@example.com' and c.code = 'DOP';
-- ---------------------------------------------------------------------
