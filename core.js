/* HR System — core: client, i18n, helpers, shell, router */
window.App = (() => {
const SB_URL = 'https://ozzztcfgrmcgnogudocc.supabase.co';
const SB_KEY = 'sb_publishable_cbUJSlEEqbRGIIWtYGkBXA_jlsN1VEu';
const BUCKET = 'hr-documents';
const AUTH_TYPE = (location.hash.match(/[#&]type=(invite|recovery|signup|magiclink)/) || [])[1] || '';
/* feature switches: stored in app_settings('features'); anything not listed is on, payroll starts off */
const FDEF = { payroll: false };
let FEAT = {};
const FEAT_OF = { calendar: 'leave', leaveRequests: 'leave', myLeave: 'leave', wfhRequests: 'wfh', exceptions: 'attendance', attendance: 'attendance', adjustments: 'payroll', transactions: 'payroll', myPay: 'payroll',
  myPetty: 'pettyCash', myAppraisals: 'appraisals', myTickets: 'helpdesk', myTraining: 'training', mySurveys: 'surveys', myRequests: 'myRequests' };
const feat = k => !k || (FEAT[k] ?? FDEF[k] ?? true);
const featOfView = v => FEAT_OF[v] || v;
const sb = supabase.createClient(SB_URL, SB_KEY);

/* ---------- i18n: key -> [ar, en] ---------- */
const D = {
appName:['نظام الموارد البشرية','HR System'],loginTitle:['كل موظفيك في الشركات الثلاث، في ملف واحد.','All your people across three companies, in one place.'],loginLead:['ملفات الموظفين، الإجازات، الحضور، الرواتب وملف WPS، وتنبيهات انتهاء المستندات.','Employee files, leave, attendance, payroll with WPS files, and document expiry alerts.'],
signIn:['تسجيل الدخول','Sign in'],email:['البريد الإلكتروني','Email'],password:['كلمة المرور','Password'],forgot:['نسيت كلمة المرور؟','Forgot password?'],resetSent:['أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك.','We sent a reset link to your email.'],enterEmail:['أدخل بريدك الإلكتروني أولًا.','Type your email first.'],logout:['تسجيل الخروج','Sign out'],newPassword:['كلمة مرور جديدة','New password'],
searchEmp:['ابحث عن موظف بالاسم أو الرمز أو رقم الهوية','Search employees by name, code or ID'],allCompanies:['كل الشركات','All companies'],
g_home:['',''],g_company:['الشركة','Company'],g_leave:['الإجازات','Time off'],g_att:['الحضور','Attendance'],g_pay:['الرواتب','Payroll'],g_perf:['الأداء','Performance'],g_people:['سجلات الموظفين','Employee records'],g_settings:['الإعدادات','Settings'],g_me:['شخصي','Personal'],
dashboard:['الرئيسية','Dashboard'],companies:['الشركات ومستنداتها','Companies & documents'],announcements:['الإعلانات','Announcements'],assets:['العُهد','Company assets'],
leaveRequests:['طلبات الإجازة','Time off requests'],calendar:['التقويم','Calendar'],shifts:['جدولة الورديات','Shift scheduler'],attendance:['الحضور','Attendance'],exceptions:['تعديلات الوقت والأجر','Time & pay adjustments'],
payroll:['جدول الرواتب','Payroll table'],adjustments:['الإضافات والخصومات','Adjustments'],loans:['السلف والقروض','Loans & advances'],expenses:['مصاريف العمل','Work expenses'],transactions:['المعاملات وملفات WPS','Transactions & WPS'],
goals:['الأهداف والتقييمات','Goals & reviews'],employees:['الموظفون','Employees'],letters:['طلبات الخطابات','Letter requests'],
config:['الإعدادات العامة','Configuration'],roles:['الصلاحيات','Roles'],
myProfile:['ملفي','My profile'],myLeave:['إجازاتي','My time off'],myAttendance:['حضوري','My attendance'],myPay:['راتبي','My pay'],myRequests:['طلباتي','My requests'],
welcome:['أهلًا','Welcome'],save:['حفظ','Save'],cancel:['إلغاء','Cancel'],delete:['حذف','Delete'],edit:['تعديل','Edit'],add:['إضافة','Add'],view:['عرض','View'],close:['إغلاق','Close'],approve:['موافقة','Approve'],reject:['رفض','Reject'],download:['تنزيل','Download'],print:['طباعة','Print'],upload:['رفع ملف','Upload'],
confirmDelete:['هل أنت متأكد؟ لا يمكن التراجع.','Are you sure? This cannot be undone.'],saved:['تم الحفظ','Saved'],deleted:['تم الحذف','Deleted'],done:['تم','Done'],none:['لا يوجد','None'],all:['الكل','All'],
status:['الحالة','Status'],company:['الشركة','Company'],name:['الاسم','Name'],employee:['الموظف','Employee'],date:['التاريخ','Date'],from:['من','From'],to:['إلى','To'],days:['يوم','days'],amount:['المبلغ','Amount'],note:['ملاحظة','Note'],type:['النوع','Type'],month:['الشهر','Month'],total:['الإجمالي','Total'],actions:['',''],
pending:['قيد الانتظار','Pending'],manager_approved:['وافق المدير','Manager approved'],approved:['مقبول','Approved'],rejected:['مرفوض','Rejected'],cancelled:['ملغي','Cancelled'],requested:['مطلوب','Requested'],active:['نشط','Active'],closed:['مغلق','Closed'],issued:['صدر','Issued'],in_payroll:['في الرواتب','In payroll'],paid:['مدفوع','Paid'],draft:['مسودة','Draft'],to_payroll:['محوَّل إلى الرواتب','To payroll'],to_timeoff:['محوَّل إلى الإجازات','To time off'],processed:['تمت المعالجة','Processed'],
on_notice:['فترة إنذار','On notice'],terminated:['منتهي الخدمة','Terminated'],
/* people */
first_name_en:['الاسم الأول (إنجليزي)','First name'],last_name_en:['اسم العائلة (إنجليزي)','Last name'],full_name_ar:['الاسم الكامل (عربي)','Full name (Arabic)'],preferred_name:['الاسم المفضل','Preferred name'],date_of_birth:['تاريخ الميلاد','Date of birth'],gender:['الجنس','Gender'],male:['ذكر','Male'],female:['أنثى','Female'],nationality:['الجنسية (رمز من حرفين مثل EG)','Nationality (2 letters, e.g. EG)'],marital_status:['الحالة الاجتماعية','Marital status'],single:['أعزب','Single'],married:['متزوج','Married'],divorced:['مطلق','Divorced'],widowed:['أرمل','Widowed'],mobile:['الهاتف المحمول','Mobile'],personal_email:['البريد الشخصي','Personal email'],work_email:['بريد العمل (يربط حساب الدخول)','Work email (links the login)'],emirates_id_no:['رقم الهوية الإماراتية','Emirates ID'],passport_no:['رقم الجواز','Passport number'],home_address:['العنوان','Address'],emergency_name:['جهة اتصال الطوارئ','Emergency contact'],emergency_relation:['صلة القرابة','Relation'],emergency_phone:['هاتف الطوارئ','Emergency phone'],
company_id:['الشركة','Company'],employee_code:['رمز الموظف','Employee code'],department_id:['القسم','Department'],office_id:['المكتب / الفرع','Office'],job_title_en:['المسمى (إنجليزي)','Job title (English)'],job_title_ar:['المسمى (عربي)','Job title (Arabic)'],manager_person_id:['المدير المباشر','Direct manager'],kind:['نوع التوظيف','Employment type'],full_time:['دوام كامل','Full time'],part_time:['دوام جزئي','Part time'],temporary:['مؤقت','Temporary'],freelance:['عمل حر','Freelance'],contract_type:['نوع العقد','Contract'],limited:['محدد المدة','Limited'],unlimited:['غير محدد المدة','Unlimited'],hire_date:['تاريخ التعيين','Hire date'],probation_end_date:['نهاية التجربة','Probation ends'],contract_end_date:['نهاية العقد','Contract ends'],is_sponsor:['الشركة الكفيلة (الإقامة + WPS)','Sponsoring company (visa + WPS)'],cost_allocation_pct:['نسبة تحمل التكلفة %','Cost allocation %'],mohre_person_no:['الرقم الشخصي في الوزارة (14 رقمًا)','MOHRE person no. (14 digits)'],labour_card_no:['رقم بطاقة العمل','Labour card no.'],end_date:['تاريخ انتهاء الخدمة','End date'],end_reason:['سبب انتهاء الخدمة','End reason'],sponsor:['كفيل','Sponsor'],
personal:['البيانات الشخصية','Personal'],employment:['التوظيف','Employment'],documents:['المستندات','Documents'],dependents:['التابعون','Dependents'],salary:['الراتب','Salary'],eos:['نهاية الخدمة','End of service'],performance:['الأداء','Performance'],
addEmployee:['موظف جديد','New employee'],addShared:['إضافة موظف حالي إلى شركة','Add existing person'],sharedHint:['للموظف الذي لديه ملف في شركة أخرى: أدخل رقم هويته وسنضيفه إلى شركتك دون تكرار الملف.','For a person who already has a file: type the Emirates ID to add them to your company.'],addEmployment:['إضافة توظيف في شركة أخرى','Add employment in another company'],
completion:['الاكتمال','Complete'],jobTitle:['المسمى','Job title'],noEmployees:['لا يوجد موظفون بعد. ابدأ بإضافة أول موظف.','No employees yet. Add the first one.'],missingDocs:['مستندات ناقصة','Missing documents'],missingFields:['بيانات ناقصة','Missing details'],
type_code:['نوع المستند','Document type'],doc_number:['رقم المستند','Document number'],issue_date:['تاريخ الإصدار','Issue date'],expiry_date:['تاريخ الانتهاء','Expiry date'],issuing_country:['بلد الإصدار','Issuing country'],notes:['ملاحظات','Notes'],file:['الملف (PDF أو صورة، حتى 10MB)','File (PDF or image, max 10MB)'],noDocs:['لا توجد مستندات.','No documents.'],
full_name:['الاسم','Name'],relation:['الصلة','Relation'],spouse:['زوج/زوجة','Spouse'],child:['ابن/ابنة','Child'],parent:['والد/والدة','Parent'],other:['أخرى','Other'],
/* dashboard */
members:['الموظفون','Members'],pendingRequests:['طلبات تنتظر قرارك','Requests awaiting you'],incomplete:['ملفات غير مكتملة','Incomplete profiles'],critical:['مستندات تنتهي خلال 30 يومًا','Documents expiring in 30 days'],expired:['منتهية','Expired'],expiringBoard:['مستندات تنتهي خلال 90 يومًا','Documents expiring in 90 days'],noExp:['لا توجد مستندات تنتهي قريبًا.','Nothing expires soon.'],residencyStrip:['انتهاء الإقامات خلال 12 شهرًا','Residency visas expiring in the next 12 months'],passportStrip:['انتهاء الجوازات خلال 12 شهرًا','Passports expiring in the next 12 months'],onLeaveToday:['في إجازة اليوم','On leave today'],celebrations:['مناسبات قادمة (30 يومًا)','Upcoming celebrations (30 days)'],birthday:['عيد ميلاد','Birthday'],anniversary:['ذكرى التعيين','Work anniversary'],byCompany:['الموظفون حسب الشركة','Headcount by company'],allocIssues:['توزيع تكلفة غير مكتمل','Incomplete cost allocation'],
/* leave */
leave_type:['نوع الإجازة','Leave type'],start_date:['من تاريخ','Start date'],reason:['السبب','Reason'],attachment:['مرفق','Attachment'],newLeave:['طلب إجازة','Request time off'],balance:['الرصيد','Balance'],accrued:['المستحق','Accrued'],taken:['المأخوذ','Taken'],balances:['أرصدة الإجازات','Leave balances'],noRequests:['لا توجد طلبات.','No requests.'],
/* attendance */
checkIn:['تسجيل حضور','Check in'],checkOut:['تسجيل انصراف','Check out'],hours:['الساعات','Hours'],late:['تأخير','Late'],early:['خروج مبكر','Early leave'],absent:['غياب','Absent'],overtime:['ساعات إضافية','Overtime'],present:['حاضر','Present'],onLeave:['في إجازة','On leave'],dayOff:['راحة','Day off'],daily:['تقرير يومي','Daily report'],range:['تقرير فترة','Custom report'],generate:['احسب الاستثناءات','Calculate exceptions'],toPayroll:['للرواتب','To payroll'],toTimeoff:['للإجازات','To time off'],minutes:['دقيقة','min'],edit_att:['تعديل الحضور','Edit attendance'],
shift:['الوردية','Shift'],newShift:['وردية جديدة','New shift'],start_time:['البداية','Start'],end_time:['النهاية','End'],color:['اللون','Colour'],copyWeek:['نسخ الأسبوع السابق','Copy last week'],publish:['نشر الجدول','Publish'],week:['الأسبوع','Week'],
schedule:['مواعيد العمل','Work schedule'],weekend_days:['أيام الراحة','Weekend'],grace_minutes:['سماحية التأخير (دقيقة)','Grace (minutes)'],daily_hours:['ساعات اليوم','Daily hours'],overtime_rate:['معامل الإضافي','Overtime rate'],holidays:['العطلات الرسمية','Public holidays'],leaveTypes:['أنواع الإجازات','Leave types'],
/* payroll */
basic:['الأساسي','Basic'],housing:['السكن','Housing'],transport:['المواصلات','Transport'],other_allow:['بدلات أخرى','Other allowances'],gross:['الإجمالي الثابت','Fixed pay'],additions:['إضافات','Additions'],deductions:['خصومات','Deductions'],net:['الصافي','Net pay'],effective_from:['ساري من','Effective from'],payment_method:['طريقة الدفع','Payment method'],wps:['WPS (بنك)','WPS (bank)'],cash:['نقدًا','Cash'],cheque:['شيك','Cheque'],exchange:['صرافة','Exchange house'],bank_name:['البنك','Bank'],iban:['IBAN','IBAN'],routing_code:['رمز البنك/الصرافة (Routing)','Bank / agent routing code'],
generatePayroll:['احسب الرواتب','Run payroll'],approvePayroll:['اعتماد','Approve'],reopen:['إعادة فتح','Reopen'],markPaid:['تأكيد الدفع','Mark as paid'],wpsFile:['ملف WPS (SIF)','WPS file (SIF)'],excel:['Excel (CSV)','Excel (CSV)'],payslip:['قسيمة الراتب','Payslip'],noPayroll:['لم تُحسب رواتب هذا الشهر بعد.','No payroll for this month yet.'],noSalary:['لا يوجد هيكل راتب. أضفه من ملف الموظف ← الراتب.','No salary structure. Add it from the employee file.'],unpaid_days:['أيام دون راتب','Unpaid days'],days_payable:['أيام مستحقة','Payable days'],
kind_adj:['النوع','Kind'],addition:['إضافة','Addition'],deduction:['خصم','Deduction'],category:['البند','Category'],commission:['عمولة','Commission'],bonus:['مكافأة','Bonus'],allowance:['بدل','Allowance'],expense:['مصروف','Expense'],absence:['غياب','Absence'],loan:['قسط سلفة','Loan'],penalty:['جزاء','Penalty'],bulk:['رفع جماعي (CSV)','Bulk upload (CSV)'],bulkHint:['أعمدة الملف: employee_code,kind,category,amount,note — kind = addition أو deduction','Columns: employee_code,kind,category,amount,note — kind = addition or deduction'],
advance:['سلفة','Advance'],installments:['عدد الأقساط','Installments'],start_month:['بداية الخصم','First month'],installment:['القسط','Installment'],newLoan:['طلب سلفة','Request advance'],
fuel:['وقود','Fuel'],mileage:['كيلومترات','Mileage'],travel:['سفر','Travel'],meals:['وجبات','Meals'],visa:['تأشيرات','Visa'],phone:['هاتف','Phone'],supplies:['مستلزمات','Supplies'],spend_date:['تاريخ الصرف','Spend date'],description:['الوصف','Description'],receipt:['الإيصال','Receipt'],newExpense:['طلب استرداد مصروف','New expense claim'],
calcEos:['احسب مستحقات نهاية الخدمة','Calculate end of service'],gratuity:['مكافأة نهاية الخدمة','Gratuity'],leave_pay:['بدل رصيد الإجازة','Leave encashment'],final_month_pay:['راتب الشهر الأخير','Final month pay'],loans_outstanding:['سلف مستحقة عليه','Outstanding loans'],service_years:['سنوات الخدمة','Years of service'],finalizeExit:['اعتماد انتهاء الخدمة','Finalise exit'],eosNote:['وفق قانون العمل الإماراتي: أجر 21 يومًا من الراتب الأساسي عن كل سنة من السنوات الخمس الأولى، و30 يومًا عن كل سنة بعدها، بحد أقصى أجر سنتين، ولا تستحق المكافأة قبل إتمام سنة. يُرجى مراجعة الأرقام مع المحاسب قبل الصرف.','UAE Labour Law: 21 days of basic per year for the first 5 years, 30 days after, capped at two years of pay, nothing under one year. Check with your accountant before paying.'],
/* self service */
letter_type:['نوع الخطاب','Letter type'],salary_certificate:['شهادة راتب','Salary certificate'],noc:['عدم ممانعة (NOC)','No objection (NOC)'],bank:['خطاب للبنك','Bank letter'],addressee:['موجه إلى','Addressed to'],purpose:['الغرض','Purpose'],newLetter:['طلب خطاب','Request a letter'],printLetter:['إصدار وطباعة','Issue & print'],
title:['العنوان','Title'],body:['النص','Text'],pinned:['مثبت','Pinned'],newAnnouncement:['إعلان جديد','New announcement'],forAll:['كل الشركات','All companies'],
asset:['العهدة','Asset'],serial_no:['الرقم التسلسلي','Serial no.'],assigned_at:['تاريخ التسليم','Assigned on'],returned_at:['تاريخ الإرجاع','Returned on'],newAsset:['عهدة جديدة','New asset'],holder:['المستلم','Holder'],
period:['الفترة','Period'],target:['المستهدف','Target'],actual:['المحقق','Actual'],weight:['الوزن','Weight'],unit:['الوحدة','Unit'],newGoal:['هدف جديد','New goal'],rating:['التقييم (1-5)','Rating (1-5)'],strengths:['نقاط القوة','Strengths'],improvements:['فرص التحسين','To improve'],newReview:['تقييم جديد','New review'],submitted:['مُرسل','Submitted'],acknowledged:['اطلع عليه الموظف','Acknowledged'],acknowledge:['اطلعت عليه','Acknowledge'],score:['نسبة الإنجاز','Score'],
companyInfo:['بيانات الشركة','Company details'],name_en:['الاسم (إنجليزي)','Name (English)'],name_ar:['الاسم (عربي)','Name (Arabic)'],emirate:['الإمارة','Emirate'],trade_license_no:['رقم الرخصة التجارية','Trade licence no.'],trade_license_expiry:['انتهاء الرخصة','Licence expiry'],mohre_establishment_no:['رقم المنشأة في الوزارة (13 رقمًا)','MOHRE establishment no. (13 digits)'],establishment_card_no:['رقم بطاقة المنشأة','Establishment card no.'],establishment_card_expiry:['انتهاء بطاقة المنشأة','Establishment card expiry'],wps_bank_routing_code:['رمز بنك الشركة لنظام WPS','Employer bank routing code (WPS)'],wps_employer_ref:['مرجع WPS','WPS reference'],departments:['الأقسام','Departments'],offices:['المكاتب والفروع','Offices'],companyDocs:['مستندات الشركة','Company documents'],latitude:['خط العرض','Latitude'],longitude:['خط الطول','Longitude'],geofence_radius_m:['نطاق الحضور (متر)','Check-in radius (m)'],address:['العنوان','Address'],
role:['الصلاحية','Role'],super_admin:['مدير النظام','Super admin'],hr:['موارد بشرية','HR'],grant:['منح صلاحية','Grant role'],roleHint:['أنشئ حساب الدخول أولًا من Supabase ← Authentication ← Users، ثم امنحه الصلاحية هنا.','Create the login in Supabase → Authentication → Users first, then grant the role here.'],
myContact:['بيانات التواصل','My contact details'],noProfile:['حسابك غير مربوط بملف موظف بعد. اطلب من الموارد البشرية إضافة بريد عملك في ملفك.','Your login is not linked to an employee file yet. Ask HR to add your work email.'],noAccess:['ليس لديك صلاحية لهذه الصفحة.','You do not have access to this page.'],
geoFail:['تعذّر تحديد موقعك، وسيتم التسجيل دون موقع.','Could not get your location; recording without it.'],outside:['أنت خارج نطاق المكتب. تم التسجيل وسيظهر للموارد البشرية.','You are outside the office radius. Recorded and flagged to HR.'],
};
const ERR = {
NOT_ALLOWED:['ليست لديك صلاحية لهذا الإجراء.','You are not allowed to do this.'],ALLOCATION_OVER_100:['مجموع نسب التكلفة سيتجاوز 100%.','Cost allocation would exceed 100%.'],employments_one_sponsor:['لهذا الموظف شركة كفيلة بالفعل.','This person already has a sponsoring company.'],PERSON_NOT_FOUND:['لا يوجد موظف بهذا الرقم.','No person with this Emirates ID.'],USER_NOT_FOUND:['لا يوجد حساب دخول بهذا البريد.','No login with this email.'],people_emirates_id_no_key:['رقم الهوية مسجل لموظف آخر.','Emirates ID belongs to another person.'],people_work_email_key:['بريد العمل مسجل لموظف آخر.','Work email belongs to another person.'],employments_person_id_company_id_key:['الموظف موجود بالفعل في هذه الشركة.','Already in this company.'],employments_company_id_employee_code_key:['رمز الموظف مستخدم مسبقًا.','Employee code already used.'],MANAGER_NOT_IN_COMPANY:['المدير لا يعمل في هذه الشركة.','Manager is not in this company.'],user_roles_unique:['الصلاحية ممنوحة بالفعل.','Role already granted.'],LEAVE_OVERLAP:['يوجد طلب إجازة آخر في نفس الأيام.','Another request covers these dates.'],ALREADY_DECIDED:['تم البت في الطلب بالفعل.','Already decided.'],RUN_LOCKED:['الرواتب معتمدة. أعد فتحها أولًا.','Payroll is approved. Reopen it first.'],NO_SALARY:['أضف هيكل الراتب أولًا.','Add a salary structure first.'],NOT_CHECKED_IN:['سجّل حضورك أولًا.','Check in first.'],NO_PROFILE:['حسابك غير مربوط بملف موظف.','Your login is not linked to an employee.'],ALREADY_CHECKED_IN:['سجّلتَ حضورك اليوم بالفعل.','You already checked in today.'],ALREADY_CHECKED_OUT:['سجّلتَ انصرافك اليوم بالفعل.','You already checked out today.'],DEVICE_BLOCKED:['هذا الجهاز محظور. تواصل مع الموارد البشرية.','This phone is blocked. Contact HR.'],SELFIE_REQUIRED:['الصورة مطلوبة لتسجيل الحضور.','A selfie is required to check in.'],HOME_LOCKED:['موقع المنزل محفوظ بالفعل. لتغييره اطلب من الموارد البشرية.','Home location is already saved. Ask HR to change it.'],wfh_requests_person_id_day_key:['يوجد طلب عمل من المنزل لنفس اليوم.','There is already a request for that day.'],salary_structures_person_id_company_id_effective_from_key:['يوجد هيكل راتب بنفس التاريخ.','A salary already starts on that date.'],'Invalid login credentials':['البريد أو كلمة المرور غير صحيحة.','Wrong email or password.'],
};
let lang = 'ar'; try { lang = localStorage.getItem('hr_lang') || 'ar'; } catch (e) {}
const t = k => (D[k] ? D[k][lang === 'ar' ? 0 : 1] : k);
const L = (ar, en) => (lang === 'ar' ? (ar || en) : (en || ar));

/* ---------- helpers ---------- */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
async function q(p) { const r = await p; if (r.error) throw r.error; return r.data; }
function toast(m, bad) { const d = document.createElement('div'); d.className = 'toast' + (bad ? ' err' : ''); d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), bad ? 6500 : 2500); }
function errMsg(e) { const m = (e && (e.message || e.error_description || e.details)) || String(e); for (const k in ERR) if (m.includes(k)) return ERR[k][lang === 'ar' ? 0 : 1]; return m; }
function fail(e) { console.error(e); toast(errMsg(e), true); }
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysLeft = s => s ? Math.round((parseD(s) - parseD(today())) / 864e5) : null;
const monthStart = s => s.slice(0, 7) + '-01';
const money = v => Number(v || 0).toLocaleString(lang === 'ar' ? 'en-US' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtD = s => s ? s.slice(0, 10) : '—';
const fmtT = s => s ? new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }) : '—';
const monthName = s => new Date(s.slice(0, 7) + '-15').toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' });
const lvl = d => d == null ? '' : d < 0 ? 'expired' : d <= 30 ? 'critical' : d <= 60 ? 'warning' : 'notice';
const daysTxt = d => d < 0 ? `${t('expired')} · ${-d} ${t('days')}` : `${d} ${t('days')}`;
const pill = s => { const c = { approved: 'ok', paid: 'ok', issued: 'ok', active: 'ok', acknowledged: 'ok', processed: 'ok', pending: 'warn', requested: 'warn', manager_approved: 'info', in_payroll: 'info', to_payroll: 'info', to_timeoff: 'info', submitted: 'info', draft: 'warn', rejected: 'bad', cancelled: '', closed: '', terminated: 'bad', on_notice: 'warn' }[s] ?? ''; return `<span class="pill ${c}">${esc(t(s))}</span>`; };
const opt = keys => keys.map(k => [k, t(k)]);
function downloadText(name, text, type = 'text/plain') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function csvRow(a) { return a.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(','); }
function parseCSV(text) { const rows = []; let row = [], f = '', qd = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (qd) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else qd = false; } else f += c; } else if (c === '"') qd = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; } if (f || row.length) { row.push(f); rows.push(row); } return rows.filter(r => r.some(x => x.trim())); }

/* ---------- state ---------- */
const S = { me: null, user: null, companies: [], docTypes: [], leaveTypes: [], people: [], filter: '' };
const pname = p => p ? (lang === 'ar' && p.full_name_ar ? p.full_name_ar : `${p.first_name_en || ''} ${p.last_name_en || ''}`.trim()) : '';
const personById = id => S.people.find(p => p.id === id);
const pn = id => pname(personById(id)) || '—';
const cname = c => c ? L(c.name_ar, c.name_en) : '';
const coById = id => S.companies.find(c => c.id === id);
const cn = id => cname(coById(id));
const isSuper = () => !!S.me?.is_super_admin;
const isHR = cid => isSuper() || (S.me?.hr_companies || []).includes(cid);
const anyHR = () => isSuper() || (S.me?.hr_companies || []).length > 0;
const hrCos = () => S.companies.filter(c => isHR(c.id));
const isMgr = () => !!S.me?.is_manager;
const isStaff = () => anyHR() || isMgr();
const initials = p => p ? (((p.first_name_en || '?')[0] || '') + ((p.last_name_en || '')[0] || '')).toUpperCase() : '?';
const dtName = c => { const d = S.docTypes.find(x => x.code === c); return d ? L(d.name_ar, d.name_en) : c; };
const ltName = c => { const d = S.leaveTypes.find(x => x.code === c); return d ? L(d.name_ar, d.name_en) : c; };
const inFilter = cid => !S.filter || cid === S.filter;
const filterCos = () => S.filter ? [coById(S.filter)].filter(Boolean) : hrCos();

/* ---------- forms & modals ---------- */
function fields(spec, v = {}) {
  return spec.map(([k, type, o = {}]) => {
    const id = 'f_' + k, val = v[k] ?? o.def ?? '', req = o.req ? ' required' : '', cls = o.full ? ' full' : '';
    const lab = `<span class="${o.req ? 'req' : ''}">${esc(o.label || t(k))}</span>`;
    if (type === 'sec') return `<div class="sec">${esc(o.label || t(k))}</div>`;
    if (type === 'hidden') return `<input type="hidden" name="${k}" value="${esc(val)}">`;
    if (type === 'check') return `<label class="fld chk${cls}"><input type="checkbox" id="${id}" name="${k}"${val ? ' checked' : ''}><span>${esc(o.label || t(k))}</span></label>`;
    if (type === 'select') return `<label class="fld${cls}">${lab}<select id="${id}" name="${k}"${req}>${o.blank === false ? '' : '<option value="">—</option>'}${(o.opts || []).map(([ov, ol]) => `<option value="${esc(ov)}"${String(ov) === String(val) ? ' selected' : ''}>${esc(ol)}</option>`).join('')}</select></label>`;
    if (type === 'textarea') return `<label class="fld full">${lab}<textarea id="${id}" name="${k}"${req}>${esc(val)}</textarea></label>`;
    if (type === 'file') return `<label class="fld full">${lab}<input type="file" id="${id}" name="${k}" accept="${o.accept || 'application/pdf,image/jpeg,image/png,image/webp'}"${req}></label>`;
    return `<label class="fld${cls}">${lab}<input type="${type}" id="${id}" name="${k}" value="${esc(val)}"${req}${o.ltr ? ' dir="ltr"' : ''}${o.attrs || ''}></label>`;
  }).join('');
}
function readForm(f, spec) { const o = {}; for (const [k, type] of spec) { if (['sec', 'file'].includes(type)) continue; const el = f.elements[k]; if (!el) continue; if (type === 'check') o[k] = el.checked; else { const v = el.value.trim(); o[k] = v === '' ? null : (type === 'number' ? Number(v) : v); } } return o; }
function modal(title, inner, onSave, o = {}) {
  const w = document.createElement('div'); w.className = 'modal' + (o.wide ? ' wide' : '');
  w.innerHTML = `<form class="box" novalidate><h2>${esc(title)}</h2>${inner}<div class="acts">${o.extra || ''}<button type="button" class="btn ghost" data-x>${onSave ? t('cancel') : t('close')}</button>${onSave ? `<button class="btn pri" type="submit">${esc(o.saveLabel || t('save'))}</button>` : ''}</div></form>`;
  document.body.appendChild(w);
  const f = w.querySelector('form'), close = () => { w.remove(); o.onClose && o.onClose(); };
  f.querySelector('[data-x]').onclick = close; w.addEventListener('mousedown', e => { if (e.target === w) close(); });
  f.addEventListener('submit', async e => { e.preventDefault(); if (!onSave) return; if (!f.reportValidity()) return; const b = f.querySelector('.btn.pri'); b.disabled = true; try { const keep = await onSave(f); if (keep !== 'keep') { w.remove(); } } catch (x) { fail(x); } finally { b.disabled = false; } });
  setTimeout(() => f.querySelector('input:not([type=hidden]),select,textarea')?.focus(), 30);
  f.close = close; return f;
}
function confirmBox(msg, label) { return new Promise(res => { let ok = false; const f = modal(label || t('delete'), `<p>${esc(msg)}</p>`, async () => { ok = true; res(true); }, { saveLabel: label || t('delete'), onClose: () => { if (!ok) res(false); } }); f.querySelector('.btn.pri').classList.add('danger'); }); }
async function uploadFile(folder, file, prefix) { if (file.size > 10485760) throw new Error('> 10MB'); const ext = (file.name.split('.').pop() || 'pdf').toLowerCase(); const path = `${folder}/${prefix}-${Date.now()}.${ext}`; const r = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false }); if (r.error) throw r.error; return path; }
async function openFile(path) { const r = await sb.storage.from(BUCKET).createSignedUrl(path, 120); if (r.error) return fail(r.error); window.open(r.data.signedUrl, '_blank', 'noopener'); }
const personOpts = (cid) => S.people.filter(p => !cid || (p.employments || []).some(e => e.company_id === cid && e.status !== 'terminated')).map(p => [p.id, pname(p)]).sort((a, b) => a[1].localeCompare(b[1]));
const coOpts = (list = hrCos()) => list.map(c => [c.id, cname(c)]);

/* ---------- nav ---------- */
const I = {
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  cap: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>', tree: '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-3h14v3"/>',
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  clockPlus: '<circle cx="11" cy="13" r="8"/><path d="M11 9v4l2 2M19 2v4M17 4h4"/>', gavel: '<path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="m16 16 6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/>', qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  door: '<path d="M4 21h16"/><path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><circle cx="14.5" cy="12" r="1"/>', note: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>', coffee: '<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3"/>', upload: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>', send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>', mega: '<path d="M3 11v2l13 5V6z"/><path d="M16 9a3 3 0 0 1 0 6"/>', box: '<path d="M3 7 12 3l9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/>',
plane: '<path d="M2 16 22 4l-6 16-4-6z"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', grid: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16M15 4v16"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11"/>', pm: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>', coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9M12 6v2M12 16v2"/>', rec: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>', bank: '<path d="M3 10 12 4l9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>',
target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-5-5"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', house: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>', wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M16 13h2M3 10h18"/>', inbox: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
};
const NAV = [
  ['', [['dashboard', 'home', isStaff], ['requests', 'inbox', isStaff, 'req'], ['tasks', 'kanban', () => isStaff() || !!S.me?.person_id], ['analytics', 'chart', anyHR], ['reports', 'report', isStaff]]],
  ['g_company', [['companies', 'doc', anyHR], ['announcements', 'mega', () => true], ['recognition', 'heart', () => true], ['notices', 'bellPlus', anyHR], ['assets', 'box', anyHR]]],
  ['g_leave', [['leaveRequests', 'plane', isStaff, 'leave'], ['calendar', 'cal', isStaff]]],
  ['g_att', [['liveBoard', 'pin', isStaff], ['fieldVisits', 'compass', isStaff], ['attendancePhotos', 'camera', anyHR], ['wfhRequests', 'house', isStaff, 'wfh'], ['shifts', 'grid', anyHR], ['assignments', 'route', isStaff], ['permissions', 'door', isStaff, 'perm'], ['overtime', 'clockPlus', isStaff, 'ot'], ['dailyReports', 'note', isStaff], ['weeklyScore', 'chart', isStaff], ['attendance', 'clock', isStaff], ['exceptions', 'swap', anyHR, 'exc']]],
  ['g_pay', [['payroll', 'table', () => feat('payroll') && anyHR()], ['adjustments', 'pm', () => feat('payroll') && anyHR()], ['loans', 'coin', anyHR, 'loan'], ['expenses', 'rec', anyHR, 'exp'], ['pettyCash', 'wallet', anyHR, 'pet'], ['companyExpenses', 'building', anyHR], ['transactions', 'bank', () => feat('payroll') && anyHR()]]],
  ['g_perf', [['appraisals', 'award', isStaff], ['goals', 'target', isStaff]]],
  ['g_people', [['employees', 'users', isStaff], ['discipline', 'gavel', anyHR, 'disc'], ['onboarding', 'check', isStaff], ['helpdesk', 'inbox', anyHR, 'tick'], ['recruitment', 'target', anyHR], ['training', 'cap', anyHR], ['surveys', 'spark', anyHR], ['orgChart', 'tree', isStaff], ['letters', 'mail', anyHR, 'letter']]],
  ['g_settings', [['config', 'gear', anyHR], ['roles', 'shield', isSuper]]],
  ['g_me', [['myHome', 'spark', () => !!S.me?.person_id], ['myProfile', 'user', () => !!S.me?.person_id], ['myLeave', 'plane', () => !!S.me?.person_id], ['myAttendance', 'clock', () => !!S.me?.person_id], ['myAppraisals', 'award', () => !!S.me?.person_id], ['myPay', 'wallet', () => feat('payroll') && !!S.me?.person_id], ['myRequests', 'inbox', () => !!S.me?.person_id], ['myPetty', 'wallet', () => !!S.me?.person_id && !!S.hasPetty], ['myTickets', 'mail', () => !!S.me?.person_id], ['myTraining', 'cap', () => !!S.me?.person_id], ['mySurveys', 'spark', () => !!S.me?.person_id], ['security', 'lock', () => true], ['appearance', 'sun', () => true]]],
];
const counts = {};
function drawNav() {
  const ico = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;
  $('#nav').innerHTML = NAV.map(([g, items]) => { const vis = items.filter(i => i[2]() && feat(featOfView(i[0]))); if (!vis.length) return ''; return `${g ? `<div class="grp">${esc(t(g))}</div>` : ''}${vis.map(([k, ic, , c]) => `<a href="#${k}" data-nav="${k}" title="${esc(t(k))}">${ico(ic)}<span>${esc(t(k))}</span>${c && counts[c] ? `<span class="cnt">${counts[c]}</span>` : ''}</a>`).join('')}`; }).join('');
  markNav();
}
function markNav() { const v = (location.hash.slice(1) || '').split(/[-/]/)[0] || 'dashboard'; $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === v || (v === 'person' && a.dataset.nav === 'employees'))); }
async function refreshCounts() {
  if (!isStaff()) return;
  try {
    const [lv, ex, ln, lt, ax, wf, pm, ot, dc, tk] = await Promise.all([
      sb.from('leave_requests').select('id', { count: 'exact', head: true }).in('status', anyHR() ? ['pending', 'manager_approved'] : ['pending']),
      sb.from('expense_claims').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('loans').select('id', { count: 'exact', head: true }).eq('status', 'requested'),
      sb.from('letter_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('attendance_exceptions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('wfh_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('permission_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('overtime_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('disciplinary_actions').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
      sb.from('tickets').select('id', { count: 'exact', head: true }).in('status', ['open', 'in_progress'])]);
    const [cr, sc, pe] = await Promise.all([
      sb.from('attendance_corrections').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('shift_change_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('petty_entries').select('id', { count: 'exact', head: true }).eq('status', 'pending')]);
    counts.corr = cr.count || 0; counts.shc = sc.count || 0; counts.pet = pe.count || 0;
    counts.leave = lv.count || 0; counts.exp = ex.count || 0; counts.loan = ln.count || 0; counts.letter = lt.count || 0; counts.exc = ax.count || 0; counts.wfh = wf.count || 0; counts.perm = pm.count || 0; counts.ot = ot.count || 0; counts.disc = dc.count || 0; counts.tick = tk.count || 0;
    counts.req = counts.leave + counts.exp + counts.loan + counts.wfh + counts.perm + counts.ot + counts.corr + counts.shc + counts.pet;
    drawNav();
  } catch (e) { console.warn(e); }
}

/* ---------- first sign-in from an invitation / password reset ---------- */
function setPassword(welcome) {
  const PS = [['password', 'password', { req: 1, ltr: 1, label: t('newPassword'), attrs: ' minlength="8" autocomplete="new-password"' }], ['password2', 'password', { req: 1, ltr: 1, label: t('confirmPassword'), attrs: ' minlength="8" autocomplete="new-password"' }]];
  modal(welcome ? t('welcomeSetPw') : t('newPassword'), `${welcome ? `<p class="mut">${t('welcomeSetPwHint')}</p>` : ''}<div class="grid">${fields(PS)}</div>`, async f => {
    if (f.elements.password.value !== f.elements.password2.value) throw new Error('PASSWORD_MISMATCH');
    const r = await sb.auth.updateUser({ password: f.elements.password.value }); if (r.error) throw r.error; toast(t('saved'));
  });
}

/* ---------- boot & router ---------- */
const views = {};
function applyLang() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t)); $$('[data-ph]').forEach(e => e.placeholder = t(e.dataset.ph));
  $$('[data-lang]').forEach(b => b.textContent = lang === 'ar' ? 'English' : 'العربية');
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-lang]')) { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('hr_lang', lang); } catch (x) {} applyLang(); if (S.me) { drawCo(); drawNav(); route(); } }
  if (e.target.closest('#menuBtn') || e.target.closest('.burger')) $('#rail').classList.toggle('open');
  if (e.target.closest('#nav a')) $('#rail').classList.remove('open');
  if (!e.target.closest('.search') && !e.target.closest('#searchRes')) $('#searchRes').hidden = true;
});
async function loadBase() {
  S.me = await q(sb.rpc('whoami'));
  try { const r = await sb.rpc('app_features'); if (!r.error) FEAT = r.data || {}; } catch (e) {}
  const [cos, dts, lts, ppl] = await Promise.all([
    q(sb.from('companies').select('*').order('code')), q(sb.from('document_types').select('*').order('sort_order')),
    q(sb.from('leave_types').select('*').order('sort_order')),
    q(sb.from('people').select('id,first_name_en,last_name_en,full_name_ar,emirates_id_no,work_email,date_of_birth,is_active,user_id,employments!employments_person_id_fkey(id,company_id,employee_code,job_title_en,job_title_ar,status,is_sponsor,hire_date,manager_person_id,department_id,mohre_person_no)').order('first_name_en'))]);
  S.companies = cos; S.docTypes = dts; S.leaveTypes = lts; S.people = ppl;
}
function drawCo() {
  const s = $('#coFilter'); const cos = anyHR() ? hrCos() : S.companies;
  s.hidden = cos.length < 2; s.innerHTML = `<option value="">${t('allCompanies')}</option>` + cos.map(c => `<option value="${c.id}"${S.filter === c.id ? ' selected' : ''}>${esc(cname(c))}</option>`).join('');
}
function show(v) { $('#boot').hidden = true; $('#loginView').hidden = v !== 'login'; $('#appView').hidden = v !== 'app'; }
async function start() {
  if (/^#kiosk-/.test(location.hash) && window.App.kiosk) { $('#boot').hidden = true; return window.App.kiosk(); }
  applyLang();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { show('login'); return; }
  if (window.App.mfaGate && await window.App.mfaGate()) { show('login'); return; }
  S.user = session.user;
  try { await loadBase(); } catch (e) { fail(e); show('login'); return; }
  try { S.filter = localStorage.getItem('hr_co') || ''; } catch (x) {}
  if (S.filter && !coById(S.filter)) S.filter = '';
  const mine = personById(S.me.person_id);
  $('#meName').textContent = mine ? pname(mine) : S.user.email.split('@')[0]; $('#meEmail').textContent = S.user.email; $('#meAv').textContent = mine ? initials(mine) : S.user.email[0].toUpperCase();
  if (AUTH_TYPE || /access_token=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  drawCo(); drawNav(); show('app'); route(); refreshCounts();
  if (AUTH_TYPE === 'invite' || AUTH_TYPE === 'recovery') setPassword(AUTH_TYPE === 'invite');
}
$('#coFilter').onchange = e => { S.filter = e.target.value; try { localStorage.setItem('hr_co', S.filter); } catch (x) {} route(); };
$('#loginForm').addEventListener('submit', async e => { e.preventDefault(); $('#loginMsg').textContent = ''; const { error } = await sb.auth.signInWithPassword({ email: $('#loginEmail').value.trim(), password: $('#loginPass').value }); if (error) { $('#loginMsg').textContent = errMsg(error); return; } start(); });
$('#forgotBtn').onclick = async () => { const em = $('#loginEmail').value.trim(); if (!em) { $('#loginMsg').textContent = t('enterEmail'); return; } const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname }); $('#loginMsg').textContent = error ? errMsg(error) : t('resetSent'); };
$('#logoutBtn').onclick = async () => { await sb.auth.signOut(); S.me = null; location.hash = ''; show('login'); };
sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY' && !AUTH_TYPE) setTimeout(() => modal(t('newPassword'), `<div class="grid">${fields([['password', 'password', { req: 1, ltr: 1, label: t('newPassword'), attrs: ' minlength="8" autocomplete="new-password"' }]])}</div>`, async f => { const r = await sb.auth.updateUser({ password: f.elements.password.value }); if (r.error) throw r.error; toast(t('saved')); }), 300); });
$('#globalSearch').addEventListener('input', e => {
  const s = e.target.value.trim().toLowerCase(), box = $('#searchRes');
  if (s.length < 2) { box.hidden = true; return; }
  const hits = S.people.filter(p => [p.first_name_en, p.last_name_en, p.full_name_ar, p.emirates_id_no, p.work_email, ...(p.employments || []).map(x => x.employee_code)].some(x => (x || '').toLowerCase().includes(s))).slice(0, 8);
  box.innerHTML = hits.length ? hits.map(p => `<a href="#person-${p.id}"><b>${esc(pname(p))}</b><span class="mut small">${esc((p.employments || []).map(x => coById(x.company_id)?.code).join(' · '))}</span></a>`).join('') : `<div class="empty" style="border:0">${t('none')}</div>`;
  box.hidden = false;
});
$('#searchRes').addEventListener('click', () => { $('#searchRes').hidden = true; $('#globalSearch').value = ''; });
window.addEventListener('hashchange', () => { if (S.me) route(); });
async function route() {
  markNav(); document.dispatchEvent(new Event('hr:route'));
  const h = location.hash.slice(1); let [v, ...rest] = h.split('-'); const arg = rest.join('-');
  if (!v) v = S.me.person_id && (!isStaff() || matchMedia('(max-width:760px)').matches) ? 'myHome' : isStaff() ? 'dashboard' : 'announcements';
  const m = $('#main'); m.innerHTML = '<div class="loading"><div class="spin"></div></div>'; window.scrollTo(0, 0);
  const fn = views[v];
  if (fn && !feat(featOfView(v))) { m.innerHTML = `<div class="empty">${esc(t('featureOff'))}${isSuper() ? ` <a href="#config">${esc(t('config'))}</a>` : ''}</div>`; return; }
  if (!fn) { m.innerHTML = `<div class="empty">${t('noAccess')}</div>`; return; }
  try { await fn(m, arg); } catch (e) { fail(e); m.innerHTML = `<div class="empty">${esc(errMsg(e))}</div>`; }
}
const reload = async (base) => { if (base) await loadBase(); refreshCounts(); route(); };

/* ---------- shared: documents block ---------- */
function drawDocs(body, docs, canEdit, owner) {
  const scope = owner.person_id ? 'person' : 'company', table = scope === 'person' ? 'person_documents' : 'company_documents', folder = scope === 'person' ? `people/${owner.person_id}` : `companies/${owner.company_id}`;
  const types = S.docTypes.filter(d => d.scope === scope);
  const DS = [['type_code', 'select', { req: 1, opts: types.map(d => [d.code, L(d.name_ar, d.name_en)]) }], ['doc_number', 'text', { ltr: 1 }], ['issue_date', 'date'], ['expiry_date', 'date'], ...(scope === 'person' ? [['issuing_country', 'text', { ltr: 1 }]] : []), ['notes', 'textarea'], ['file', 'file']];
  body.innerHTML = `${canEdit ? `<div class="tools" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" type="button" data-adddoc>+ ${t('add')}</button></div>` : ''}${docs.length ? `<div class="tbl scroll"><table class="st"><thead><tr><th>${t('type_code')}</th><th>${t('doc_number')}</th><th>${t('expiry_date')}</th><th></th></tr></thead><tbody>${docs.map(d => { const dl = daysLeft(d.expiry_date), l = lvl(dl); return `<tr><td data-l="${t('type_code')}"><b>${esc(dtName(d.type_code))}</b>${d.notes ? `<div class="mut small">${esc(d.notes)}</div>` : ''}</td><td data-l="${t('doc_number')}" class="n" dir="ltr">${esc(d.doc_number || '—')}</td><td data-l="${t('expiry_date')}"><span class="n">${esc(d.expiry_date || '—')}</span>${dl != null && dl <= 90 ? ` <span class="small lv-${l}">(${esc(daysTxt(dl))})</span>` : ''}</td><td><div class="list" style="justify-content:flex-end">${d.file_path ? `<button class="btn small" type="button" data-open="${esc(d.file_path)}">${t('view')}</button>` : ''}${canEdit ? `<button class="btn small" type="button" data-ed="${d.id}">${t('edit')}</button><button class="btn small danger" type="button" data-del="${d.id}">${t('delete')}</button>` : ''}</div></td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">${t('noDocs')}</div>`}`;
  const save = async (f, doc) => { const o = readForm(f, DS); const file = f.elements.file.files[0]; if (file) o.file_path = await uploadFile(folder, file, o.type_code); if (doc) { await q(sb.from(table).update(o).eq('id', doc.id)); if (file && doc.file_path) await sb.storage.from(BUCKET).remove([doc.file_path]); } else { Object.assign(o, owner); await q(sb.from(table).insert(o)); } toast(t('saved')); route(); };
  body.querySelector('[data-adddoc]')?.addEventListener('click', () => modal(t('documents'), `<div class="grid">${fields(DS)}</div>`, f => save(f)));
  $$('[data-ed]', body).forEach(b => b.onclick = () => { const d = docs.find(x => x.id === b.dataset.ed); modal(t('documents'), `<div class="grid">${fields(DS, d)}</div>`, f => save(f, d)); });
  $$('[data-del]', body).forEach(b => b.onclick = async () => { if (!await confirmBox(t('confirmDelete'))) return; try { const d = docs.find(x => x.id === b.dataset.del); await q(sb.from(table).delete().eq('id', d.id)); if (d.file_path) await sb.storage.from(BUCKET).remove([d.file_path]); toast(t('deleted')); route(); } catch (e) { fail(e); } });
  $$('[data-open]', body).forEach(b => b.onclick = () => openFile(b.dataset.open));
}
function tabs(el, keys, cur, on) { el.innerHTML = keys.map(k => `<button type="button" data-tab="${k}" class="${cur === k ? 'on' : ''}">${esc(t(k))}</button>`).join(''); $$('[data-tab]', el).forEach(b => b.onclick = () => { $$('[data-tab]', el).forEach(x => x.classList.toggle('on', x === b)); on(b.dataset.tab); }); }
function seg(el, keys, cur, on) { el.innerHTML = keys.map(([k, l]) => `<button type="button" data-seg="${esc(k)}" class="${cur === k ? 'on' : ''}">${esc(l)}</button>`).join(''); $$('[data-seg]', el).forEach(b => b.onclick = () => { $$('[data-seg]', el).forEach(x => x.classList.toggle('on', x === b)); on(b.dataset.seg); }); }
function table(cols, rows, o = {}) {
  if (!rows.length) return `<div class="empty">${esc(o.empty || t('none'))}</div>`;
  return `<div class="tbl scroll"><table class="${o.stack === false ? '' : 'st'}"><thead><tr>${cols.map(c => `<th class="${c.r ? 'r' : ''}">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr${o.click ? ` class="click" data-row="${esc(o.click(r))}"` : ''}>${cols.map(c => `<td data-l="${esc(c.h)}" class="${c.r ? 'r n' : ''}">${c.f(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

const deviceId = () => { try { let d = localStorage.getItem('hr_device'); if (!d) { d = 'dv-' + crypto.randomUUID(); localStorage.setItem('hr_device', d); } return d; } catch (e) { return null; } };
return { sb, BUCKET, S, D, ERR, deviceId, t, L, esc, $, $$, q, toast, fail, errMsg, pad, ymd, today, parseD, addDays, daysLeft, monthStart, money, fmtD, fmtT, monthName, lvl, daysTxt, pill, opt, downloadText, csvRow, parseCSV,
  pname, pn, personById, cname, cn, coById, isSuper, isHR, anyHR, hrCos, isMgr, isStaff, initials, dtName, ltName, inFilter, filterCos, fields, readForm, modal, confirmBox, uploadFile, openFile, personOpts, coOpts,
  views, route, reload, start, show, drawDocs, I, drawNav, setPassword, counts, get payrollOn() { return feat('payroll'); }, sbUrl: SB_URL, sbKey: SB_KEY, feat, featOfView, setFeatures: f => { FEAT = f || {}; }, tabs, seg, table, refreshCounts, get lang() { return lang; } };
})();
