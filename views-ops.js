/* HR System — operations: alerts, permission requests, breaks, daily reports, weekly score,
   bulk import, invitations, map picker for branches */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, parseD, fmtT, pill, pn, pname, personById, coById, cname,
  isHR, anyHR, hrCos, inFilter, fields, readForm, modal, confirmBox, views, route, seg, table } = A;

Object.assign(A.D, {
  confirmPassword: ['تأكيد كلمة المرور', 'Confirm password'], welcomeSetPw: ['مرحبًا بك! اختر كلمة مرور لحسابك', 'Welcome! Choose a password'],
  welcomeSetPwHint: ['ستستخدم بريد العمل وكلمة المرور هذه لتسجيل الدخول في كل مرة.', 'You will sign in with your work email and this password.'],
  notifications: ['التنبيهات', 'Notifications'], markAllRead: ['تعليم الكل كمقروء', 'Mark all as read'], noNotifs: ['لا توجد تنبيهات.', 'No notifications.'],
  permissions: ['طلبات الاستئذان', 'Permission requests'], newPermission: ['طلب استئذان', 'Request permission'], from_time: ['من الساعة', 'From'], to_time: ['إلى الساعة', 'To'],
  minutes: ['الدقائق', 'Minutes'], permUsed: ['المستخدم هذا الشهر', 'Used this month'], permLimit: ['الحد الشهري', 'Monthly limit'], overPermLimit: ['يتجاوز الحد الشهري', 'Over monthly limit'],
  hoursU: ['ساعة', 'h'],
  dailyReports: ['التقارير اليومية', 'Daily reports'], myReport: ['تقرير اليوم', "Today's report"], summary: ['ما الذي أنجزته اليوم؟', 'What did you get done today?'],
  blockers: ['عوائق أو مشكلات', 'Blockers'], tomorrow: ['خطة الغد', 'Plan for tomorrow'], managerNote: ['ملاحظة المدير', "Manager's note"],
  reportNeeded: ['اكتب تقرير اليوم قبل تسجيل الانصراف.', 'Write today\'s report before checking out.'], reportSaved: ['تم حفظ التقرير', 'Report saved'],
  noReport: ['لم يُرسل تقرير', 'No report'], reportsFor: ['تقارير يوم', 'Reports for'], addNote: ['إضافة ملاحظة', 'Add note'],
  breakStart: ['بدء استراحة', 'Start break'], breakEnd: ['إنهاء الاستراحة', 'End break'], onBreak: ['في استراحة', 'On break'], breakToday: ['الاستراحة اليوم', 'Break today'],
  on_break: ['في استراحة', 'On break'], on_permission: ['في استئذان', 'On permission'], f_long_break: ['استراحة أطول من المسموح', 'Break over limit'],
  weeklyScore: ['الالتزام الأسبوعي', 'Weekly compliance'], score: ['الدرجة', 'Score'], planned: ['أيام العمل', 'Work days'], presentD: ['حضور', 'Present'],
  absentD: ['غياب', 'Absent'], lateD: ['أيام تأخير', 'Late days'], lateM: ['دقائق التأخير', 'Late minutes'], flagD: ['أيام بملاحظات', 'Flagged days'],
  repMissing: ['تقارير ناقصة', 'Missing reports'], longBreaks: ['استراحات طويلة', 'Long breaks'], permMin: ['دقائق الاستئذان', 'Permission minutes'],
  weekOf: ['أسبوع', 'Week of'], scoreHow: ['تبدأ الدرجة من 100: يُخصم 15 لكل غياب، و3 لكل يوم تأخير، ونقطة لكل 30 دقيقة تأخير، و4 لكل يوم بملاحظات (خارج الفرع، جهاز مختلف…)، و3 لكل تقرير ناقص، و2 لكل استراحة طويلة. التأخير المغطى باستئذان معتمد لا يُحتسب.', 'Starts at 100: −15 per absence, −3 per late day, −1 per 30 late minutes, −4 per flagged day, −3 per missing report, −2 per long break. Lateness covered by an approved permission is not counted.'],
  myScore: ['التزامي هذا الأسبوع', 'My compliance this week'],
  importEmp: ['استيراد من Excel', 'Import from Excel'], importHint: ['نزّل النموذج، واملأ صفًا لكل موظف، ثم ارفع الملف. سيتحقق النظام من كل صف قبل الحفظ، ولن يُحفظ شيء ما دامت هناك أخطاء.', 'Download the template, fill one row per employee, then upload. Every row is checked first; nothing is saved while there are errors.'],
  template: ['تنزيل النموذج', 'Download template'], check: ['تحقق من الملف', 'Check file'], doImport: ['استيراد', 'Import'], rowsOk: ['صفوف سليمة', 'Rows OK'],
  newPeople: ['موظفون جدد', 'New employees'], linkedPeople: ['موظفون مشتركون', 'Shared (linked)'], errorsN: ['أخطاء', 'Errors'], rowN: ['الصف', 'Row'],
  imported: ['تم الاستيراد', 'Imported'], fixErrors: ['صحّح الأخطاء في الملف ثم ارفعه مرة أخرى.', 'Fix the errors in the file and upload it again.'], st_new: ['جديد', 'New'], st_linked: ['مشترك', 'Shared'], st_error: ['خطأ', 'Error'],
  inviteEmp: ['دعوة الموظفين', 'Invite employees'], inviteHint: ['يحصل كل موظف على رابط يختار منه كلمة المرور. أرسل الروابط عبر واتساب، أو بالبريد لعدد قليل من الموظفين.', 'Each employee gets a link to choose a password. Send links by WhatsApp, or by email for a few people.'],
  viaLink: ['روابط (واتساب)', 'Links (WhatsApp)'], viaEmail: ['بريد إلكتروني', 'Email'], send: ['إنشاء الدعوات', 'Create invitations'], notInvited: ['لم يُدعَ', 'Not invited'],
  invitedOn: ['دُعي', 'Invited'], hasAccount: ['لديه حساب', 'Has account'], noEmail: ['بدون بريد عمل', 'No work email'], copy: ['نسخ', 'Copy'], copied: ['تم النسخ', 'Copied'],
  whatsapp: ['واتساب', 'WhatsApp'], emailSent: ['أُرسل البريد', 'Email sent'], inviteMsg: ['مرحبًا {n}، هذا رابط تفعيل حسابك في نظام الموارد البشرية. افتحه واختر كلمة المرور: {l}', 'Hi {n}, here is your link to activate your HR account and choose a password: {l}'],
  emailLimit: ['ملاحظة: البريد الافتراضي محدود بعدد قليل من الرسائل في الساعة، لذلك الروابط أنسب للأعداد الكبيرة.', 'Note: default email is limited to a few messages per hour — use links for large groups.'],
  pickOnMap: ['حدّد الموقع على الخريطة', 'Pick the location on the map'], mapHint: ['اضغط على الخريطة أو اسحب العلامة إلى مكان الفرع. الدائرة هي نطاق الحضور.', 'Tap the map or drag the pin to the branch. The circle is the check-in radius.'],
  searchPlace: ['ابحث عن مكان أو منطقة', 'Search a place'], myLocation: ['موقعي الحالي', 'My location'],
});
Object.assign(A.ERR, {
  PASSWORD_MISMATCH: ['كلمتا المرور غير متطابقتين.', 'Passwords do not match.'], PERMISSION_OVERLAP: ['يوجد طلب استئذان آخر في نفس الوقت.', 'Another permission overlaps this time.'],
  NOT_CHECKED_IN: ['سجّل حضورك أولًا.', 'Check in first.'], ALREADY_CHECKED_OUT: ['سجّلتَ انصرافك بالفعل.', 'You already checked out.'],
  daily_reports_summary_check: ['اكتب وصفًا أوضح لما أنجزته (10 أحرف على الأقل).', 'Write a bit more about your work (10+ characters).'], REPORT_LOCKED: ['لا يمكن تعديل تقرير قديم.', 'Old reports cannot be edited.'],
  IMPORT_NAME_REQUIRED: ['الاسم الأول واسم العائلة بالإنجليزية مطلوبان', 'First and last name are required'], IMPORT_HIRE_DATE_REQUIRED: ['تاريخ التعيين مطلوب', 'Hire date is required'],
  IMPORT_BAD_EID: ['رقم الهوية غير صحيح (15 رقمًا يبدأ بـ 784)', 'Emirates ID must be 15 digits starting with 784'], IMPORT_BAD_EMAIL: ['بريد العمل غير صحيح', 'Invalid work email'],
  IMPORT_DUP_CODE_IN_FILE: ['رمز الموظف مكرر داخل الملف', 'Employee code repeated in the file'], ALREADY_IN_COMPANY: ['الموظف موجود بالفعل في هذه الشركة.', 'Already in this company.'],
  IMPORT_MANAGER_NOT_FOUND: ['المدير غير موجود (اكتب رمزه أو بريده)', 'Manager not found (use code or email)'], IMPORT_EID_NEEDED_FOR_SHARED: ['البريد مسجل لموظف آخر؛ أضف رقم الهوية لربطه', 'Email belongs to another person; add the Emirates ID to link'],
  'invalid input syntax for type date': ['صيغة التاريخ غير صحيحة (YYYY-MM-DD)', 'Bad date (use YYYY-MM-DD)'], 'date/time field value out of range': ['تاريخ غير صحيح', 'Invalid date'],
  'invalid input value for enum': ['قيمة غير مقبولة في أحد الحقول (النوع أو العقد أو الجنس)', 'Invalid value (kind, contract or gender)'],
  IMPORT_TOO_MANY: ['الحد الأقصى 1000 صف في الملف', 'Max 1000 rows per file'], IMPORT_EMPTY: ['الملف فارغ', 'The file is empty'],
});
['on_break', 'on_permission'].forEach(k => A.D['st_' + k] = A.D[k]);

const ico = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.I[k] || ''}</svg>`;
const dubai = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const mondayOf = d => addDays(d, -((parseD(d).getDay() + 6) % 7));
const loadScript = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
const loadCss = href => { if (!document.querySelector(`link[href="${href}"]`)) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${href}">`); };
const sponsorCo = pid => { const p = personById(pid); return p && ((p.employments || []).find(e => e.is_sponsor && e.status !== 'terminated') || (p.employments || [])[0])?.company_id; };
const isMyReport = pid => personById(pid)?.employments?.some(e => e.manager_person_id === S.me?.person_id);

/* =================== alerts (bell) =================== */
let notifs = [];
A.loadNotifs = async () => { if (!S.me) return; try { notifs = await q(sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(40)); } catch (e) { notifs = []; } drawBells(); };
const unread = () => notifs.filter(n => !n.read_at).length;
function drawBells() {
  const bar = document.querySelector('.bar');
  if (bar && !bar.querySelector('[data-bell]')) bar.querySelector('#coFilter')?.insertAdjacentHTML('beforebegin', `<button type="button" class="bellBtn" data-bell aria-label="${esc(t('notifications'))}">${ico('bell')}<i></i></button>`);
  $$('[data-bell] i').forEach(i => { const n = unread(); i.textContent = n > 9 ? '9+' : n; i.hidden = !n; });
}
A.drawBells = drawBells;
document.addEventListener('click', e => {
  if (!e.target.closest('[data-bell]')) return;
  const f = modal(t('notifications'), `<div class="ntList">${notifs.map(n => `<a href="${esc(n.link || '#')}" class="nt${n.read_at ? '' : ' un'}" data-nt="${n.id}"><b>${esc(L(n.title_ar, n.title_en))}</b>${(n.body_ar || n.body_en) ? `<span>${esc(L(n.body_ar, n.body_en))}</span>` : ''}<small class="n">${esc(new Date(n.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</small></a>`).join('') || `<p class="mut">${t('noNotifs')}</p>`}</div>`,
    null, { extra: unread() ? `<button type="button" class="btn" id="ntAll">${t('markAllRead')}</button>` : '' });
  $$('[data-nt]', f).forEach(a => a.addEventListener('click', async () => { f.close(); try { await sb.rpc('mark_notifications_read', { p_ids: [a.dataset.nt] }); } catch (x) {} A.loadNotifs(); }));
  $('#ntAll', f)?.addEventListener('click', async () => { try { await q(sb.rpc('mark_notifications_read', {})); f.close(); A.loadNotifs(); } catch (x) { fail(x); } });
});
let lastNt = 0;
document.addEventListener('hr:route', () => { drawBells(); if (Date.now() - lastNt > 30000) { lastNt = Date.now(); A.loadNotifs(); } });
setInterval(() => { if (S.me && document.visibilityState === 'visible') A.loadNotifs(); }, 60000);

/* =================== permission requests =================== */
const permForm = (pid, co, after) => { const PS = [...(pid ? [] : [['person_id', 'select', { req: 1, label: t('employee'), opts: A.personOpts(S.filter) }]]), ['day', 'date', { req: 1, def: dubai() }], ['from_time', 'time', { req: 1 }], ['to_time', 'time', { req: 1 }], ['reason', 'text', { full: 1 }]];
  modal(t('newPermission'), `<div class="grid">${fields(PS)}</div>`, async f => { const o = readForm(f, PS); const person = pid || o.person_id; if (o.to_time <= o.from_time) throw new Error(A.lang === 'ar' ? 'وقت النهاية يجب أن يكون بعد البداية' : 'End must be after start');
    const r = await q(sb.from('permission_requests').insert({ person_id: person, company_id: co || sponsorCo(person), day: o.day, from_time: o.from_time, to_time: o.to_time, reason: o.reason, ...(pid ? {} : { status: 'approved', decided_by: S.user.id, decided_at: new Date().toISOString() }) }).select().single());
    toast(r.over_limit ? t('overPermLimit') : t('saved'), r.over_limit); after ? after() : route(); }); };
let pmSt = 'pending';
views.permissions = async m => {
  const rows = (await q(sb.from('permission_requests').select('*').order('day', { ascending: false }).limit(500))).filter(r => inFilter(r.company_id));
  const canDec = r => r.status === 'pending' && (isHR(r.company_id) || isMyReport(r.person_id));
  m.innerHTML = `<div class="top"><h1>${t('permissions')}</h1><div class="tools"><div class="seg" id="pmSeg"></div>${anyHR() ? `<button class="btn pri" id="addPm" type="button">+ ${t('newPermission')}</button>` : ''}</div></div><div id="pmList"></div>`;
  const draw = () => { $('#pmList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('date'), f: r => `<span class="n">${esc(r.day)}</span>` },
    { h: t('from_time'), f: r => `<span class="n" dir="ltr">${esc(r.from_time.slice(0, 5))} – ${esc(r.to_time.slice(0, 5))}</span>` }, { h: t('minutes'), r: 1, f: r => r.minutes }, { h: t('reason'), f: r => esc(r.reason || '') },
    { h: t('status'), f: r => `${pill(r.status)}${r.over_limit ? ` <span class="pill warn">${t('overPermLimit')}</span>` : ''}` },
    { h: '', f: r => canDec(r) ? `<div class="list"><button class="btn small ok" type="button" data-pd="${r.id}|1">${t('approve')}</button><button class="btn small danger" type="button" data-pd="${r.id}|0">${t('reject')}</button></div>` : '' }], rows.filter(r => pmSt === 'all' || r.status === pmSt));
    $$('[data-pd]', m).forEach(b => b.onclick = async () => { const [id, ok] = b.dataset.pd.split('|'); try { await q(sb.rpc('decide_permission', { p_id: id, p_approve: ok === '1' })); A.refreshCounts(); route(); } catch (e) { fail(e); } }); };
  seg($('#pmSeg'), [['pending', t('pending')], ['approved', t('approved')], ['rejected', t('rejected')], ['all', t('all')]], pmSt, v => { pmSt = v; draw(); }); draw();
  $('#addPm')?.addEventListener('click', () => permForm(null, null));
};

/* =================== daily reports (managers / HR) =================== */
let drDay = null;
views.dailyReports = async m => {
  drDay = drDay || dubai();
  const [reps, att] = await Promise.all([q(sb.from('daily_reports').select('*').eq('day', drDay)), q(sb.from('attendance').select('person_id,company_id,mode,check_in').eq('day', drDay).not('check_in', 'is', null))]);
  const seen = new Set(reps.map(r => r.person_id));
  const missing = att.filter(a => !seen.has(a.person_id) && inFilter(a.company_id) && (isHR(a.company_id) || isMyReport(a.person_id)));
  const list = reps.filter(r => inFilter(r.company_id));
  m.innerHTML = `<div class="top"><div><h1>${t('dailyReports')}</h1></div><div class="tools"><label class="fld"><input type="date" id="drD" value="${drDay}"></label></div></div>
    <div class="reps">${list.map(r => `<article class="card rep"><h2><a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a><button class="btn small" type="button" data-rn="${r.id}">${t('addNote')}</button></h2>
      <p class="rTxt">${esc(r.summary)}</p>${r.blockers ? `<p class="small"><b>${t('blockers')}:</b> ${esc(r.blockers)}</p>` : ''}${r.tomorrow ? `<p class="small"><b>${t('tomorrow')}:</b> ${esc(r.tomorrow)}</p>` : ''}
      ${r.manager_note ? `<p class="small mNote"><b>${t('managerNote')}:</b> ${esc(r.manager_note)}</p>` : ''}</article>`).join('') || `<div class="empty">${t('none')}</div>`}</div>
    ${missing.length ? `<h2 style="font-size:16px;margin:18px 0 8px">${t('noReport')} · <span class="n">${missing.length}</span></h2><div class="list">${missing.map(a => `<a class="pill warn" href="#person-${a.person_id}">${esc(pn(a.person_id))}${a.mode === 'home' ? ' 🏠' : ''}</a>`).join('')}</div>` : ''}`;
  $('#drD').onchange = e => { drDay = e.target.value; route(); };
  $$('[data-rn]', m).forEach(b => b.onclick = () => { const r = list.find(x => x.id === b.dataset.rn); const NS = [['manager_note', 'textarea', { label: t('managerNote') }]]; modal(t('managerNote'), `<div class="grid">${fields(NS, r)}</div>`, async f => { await q(sb.from('daily_reports').update(readForm(f, NS)).eq('id', r.id)); toast(t('saved')); route(); }); });
};

/* =================== weekly compliance =================== */
let wsWeek = null;
views.weeklyScore = async m => {
  wsWeek = wsWeek || mondayOf(dubai());
  const rows = (await q(sb.rpc('weekly_scores', { p_week: wsWeek }))).filter(r => inFilter(r.company_id)).sort((a, b) => a.score - b.score);
  const cls = s => s >= 90 ? 'ok' : s >= 70 ? 'warn' : 'bad';
  m.innerHTML = `<div class="top"><div><h1>${t('weeklyScore')}</h1><p>${t('weekOf')} <span class="n">${esc(wsWeek)}</span></p></div><div class="tools"><button class="btn" id="wsP" type="button">‹</button><button class="btn" id="wsN" type="button">›</button><button class="btn" id="wsDl" type="button">${t('download')}</button></div></div>
  <div class="kpis"><div class="kpi"><span>${t('score')} ≥ 90</span><b style="color:var(--ok)">${rows.filter(r => r.score >= 90).length}</b></div><div class="kpi"><span>70 – 89</span><b class="lv-warning">${rows.filter(r => r.score >= 70 && r.score < 90).length}</b></div><div class="kpi key"><span>&lt; 70</span><b>${rows.filter(r => r.score < 70).length}</b></div></div>` +
  table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a><div class="mut small">${esc(coById(r.company_id)?.code || '')}</div>` }, { h: t('score'), f: r => `<span class="pill ${cls(r.score)} n" style="font-size:14px">${r.score}</span>` },
    { h: t('planned'), r: 1, f: r => r.planned }, { h: t('presentD'), r: 1, f: r => r.present }, { h: t('absentD'), r: 1, f: r => r.absent || '' }, { h: t('lateD'), r: 1, f: r => r.late_days || '' }, { h: t('lateM'), r: 1, f: r => r.late_minutes || '' },
    { h: t('flagD'), r: 1, f: r => r.flag_days || '' }, { h: t('repMissing'), r: 1, f: r => r.reports_missing || '' }, { h: t('longBreaks'), r: 1, f: r => r.long_breaks || '' }, { h: t('permMin'), r: 1, f: r => r.permission_minutes || '' }], rows) +
  `<p class="mut small" style="margin-top:12px">${t('scoreHow')}</p>`;
  const mv = n => { wsWeek = addDays(wsWeek, 7 * n); route(); };
  $('#wsP').onclick = () => mv(A.lang === 'ar' ? 1 : -1); $('#wsN').onclick = () => mv(A.lang === 'ar' ? -1 : 1);
  $('#wsDl').onclick = () => A.downloadText(`weekly-score-${wsWeek}.csv`, '﻿' + [A.csvRow(['employee', 'company', 'score', 'planned', 'present', 'absent', 'late_days', 'late_minutes', 'flag_days', 'reports_missing', 'long_breaks', 'permission_minutes'])].concat(rows.map(r => A.csvRow([pn(r.person_id), coById(r.company_id)?.code, r.score, r.planned, r.present, r.absent, r.late_days, r.late_minutes, r.flag_days, r.reports_missing, r.long_breaks, r.permission_minutes]))).join('\n'), 'text/csv');
};

/* =================== employee check-in screen: breaks, permissions, daily report =================== */
const prevMyAtt = views.myAttendance;
views.myAttendance = async m => {
  await prevMyAtt(m);
  const me = S.me.person_id; if (!me) return;
  const day = dubai(), co = sponsorCo(me), mStart = day.slice(0, 8) + '01';
  const [att, brk, perms, rep, ws] = await Promise.all([q(sb.from('attendance').select('*').eq('person_id', me).eq('day', day)), q(sb.from('attendance_breaks').select('*').eq('person_id', me).eq('day', day)),
    q(sb.from('permission_requests').select('*').eq('person_id', me).gte('day', mStart).order('day', { ascending: false })), q(sb.from('daily_reports').select('*').eq('person_id', me).eq('day', day)), q(sb.from('work_schedules').select('*').eq('company_id', co))]);
  const a = att[0], w = ws[0] || {}, open = brk.find(b => !b.end_at), r = rep[0];
  const brMin = brk.reduce((s, b) => s + ((b.end_at ? new Date(b.end_at) : new Date()) - new Date(b.start_at)) / 60000, 0);
  const used = perms.filter(p => p.status === 'approved').reduce((s, p) => s + p.minutes, 0), limit = (w.permission_hours_month ?? 4) * 60;
  const needRep = a?.check_in && ((w.require_daily_report || 'home') === 'always' || ((w.require_daily_report || 'home') === 'home' && a.mode === 'home'));
  // break button inside the clock card
  const tools = $('.clockCard .tools', m);
  if (tools && a?.check_in && !a.check_out) tools.insertAdjacentHTML('beforeend', `<button class="btn big brk${open ? ' on' : ''}" type="button" id="brkBtn">${ico('coffee')} ${open ? t('breakEnd') : t('breakStart')}</button><span class="mut small brkInfo">${t('breakToday')}: <b class="n">${Math.round(brMin)}</b> / <span class="n">${w.break_minutes ?? 60}</span> ${A.lang === 'ar' ? 'دقيقة' : 'min'}</span>`);
  $('#brkBtn', m)?.addEventListener('click', async e => { e.currentTarget.disabled = true; try { const x = await q(sb.rpc('toggle_break')); if (x.total_minutes > x.limit) toast(t('f_long_break'), true); route(); } catch (x) { fail(x); e.currentTarget.disabled = false; } });
  // report + permissions cards
  const html = `<div class="cols" style="margin-top:16px"><section class="card"><h2>${t('myReport')}</h2>
      ${r ? `<p class="rTxt">${esc(r.summary)}</p>${r.manager_note ? `<p class="small mNote"><b>${t('managerNote')}:</b> ${esc(r.manager_note)}</p>` : ''}<button class="btn small" type="button" id="repBtn">${t('edit')}</button>`
          : `<p class="mut small">${needRep ? t('reportNeeded') : ''}</p><button class="btn${needRep ? ' pri' : ''}" type="button" id="repBtn">${t('myReport')}</button>`}</section>
    <section class="card"><h2>${t('permissions')} <button class="btn small" type="button" id="pmBtn">+ ${t('newPermission')}</button></h2>
      <p class="mut small" style="margin-top:0">${t('permUsed')}: <b class="n">${(used / 60).toFixed(1)}</b> / <span class="n">${(limit / 60).toFixed(1)}</span> ${t('hoursU')}</p>
      ${perms.slice(0, 6).map(p => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span class="n">${esc(p.day)} · <span dir="ltr">${esc(p.from_time.slice(0, 5))}–${esc(p.to_time.slice(0, 5))}</span></span><span>${pill(p.status)}${p.status === 'pending' ? ` <button class="btn link small" type="button" data-cp="${p.id}">${t('cancel')}</button>` : ''}</span></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section></div>`;
  const anchor = $('.cols', m); anchor ? anchor.insertAdjacentHTML('beforebegin', html) : m.insertAdjacentHTML('beforeend', html);
  const RS = [['summary', 'textarea', { req: 1, label: t('summary'), full: 1 }], ['blockers', 'textarea', { label: t('blockers'), full: 1 }], ['tomorrow', 'textarea', { label: t('tomorrow'), full: 1 }]];
  const openReport = then => modal(t('myReport'), `<div class="grid">${fields(RS, r || {})}</div>`, async f => { const o = readForm(f, RS); if (r) await q(sb.from('daily_reports').update(o).eq('id', r.id)); else await q(sb.from('daily_reports').insert({ ...o, person_id: me, company_id: co, day })); toast(t('reportSaved')); if (then) then(); else route(); });
  $('#repBtn', m).onclick = () => openReport();
  $('#pmBtn', m).onclick = () => permForm(me, co);
  $$('[data-cp]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('permission_requests').update({ status: 'cancelled' }).eq('id', b.dataset.cp)); route(); } catch (e) { fail(e); } });
  // a report is needed before checking out
  const out = $('#doOut', m);
  if (out && needRep && !r) out.addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); toast(t('reportNeeded')); openReport(() => route()); }, true);
};

/* =================== person file: daily reports + breaks under the attendance tab =================== */
const prevPAtt = A.personTabs.attendance;
A.personTabs.attendance = async (b, ctx) => {
  await prevPAtt(b, ctx);
  const reps = await q(sb.from('daily_reports').select('*').eq('person_id', ctx.id).order('day', { ascending: false }).limit(14));
  if (reps.length) b.insertAdjacentHTML('beforeend', `<h2 style="font-size:17px;margin:18px 0 10px">${t('dailyReports')}</h2>${reps.map(r => `<article class="card rep" style="margin-bottom:10px"><h2><span class="n">${esc(r.day)}</span></h2><p class="rTxt">${esc(r.summary)}</p>${r.manager_note ? `<p class="small mNote"><b>${t('managerNote')}:</b> ${esc(r.manager_note)}</p>` : ''}</article>`).join('')}`);
};

/* =================== employees page: import + invite =================== */
const prevEmployees = views.employees;
views.employees = async m => {
  await prevEmployees(m);
  if (!hrCos().length) return;
  $('.top .tools', m)?.insertAdjacentHTML('afterbegin', `<button class="btn" id="impBtn" type="button">${ico('upload')} ${t('importEmp')}</button><button class="btn" id="invBtn" type="button">${ico('send')} ${t('inviteEmp')}</button>`);
  $('#impBtn', m).onclick = importDialog; $('#invBtn', m).onclick = inviteDialog;
};

const XLSX_SRC = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
const COLS = ['employee_code', 'first_name_en', 'last_name_en', 'full_name_ar', 'work_email', 'mobile', 'emirates_id_no', 'nationality', 'gender', 'date_of_birth', 'passport_no', 'hire_date', 'job_title_en', 'job_title_ar', 'department', 'office', 'manager', 'is_sponsor', 'kind', 'contract_type', 'mohre_person_no', 'weekend'];
const COL_HELP = { employee_code: 'رمز الموظف (اختياري، فريد داخل الشركة)', first_name_en: 'الاسم الأول بالإنجليزية (مطلوب)', last_name_en: 'اسم العائلة بالإنجليزية (مطلوب)', full_name_ar: 'الاسم الكامل بالعربية', work_email: 'بريد العمل — يُستخدم لتسجيل الدخول', mobile: 'رقم الهاتف مثل 0501234567', emirates_id_no: 'رقم الهوية 784-XXXX-XXXXXXX-X — يربط الموظف المشترك بين الشركات', nationality: 'رمز الدولة من حرفين مثل EG أو IN', gender: 'male أو female', date_of_birth: 'تاريخ الميلاد YYYY-MM-DD', passport_no: 'رقم الجواز', hire_date: 'تاريخ التعيين YYYY-MM-DD (مطلوب)', job_title_en: 'المسمى الوظيفي بالإنجليزية', job_title_ar: 'المسمى الوظيفي بالعربية', department: 'اسم القسم (يُنشأ تلقائيًا إن لم يوجد)', office: 'اسم الفرع (يُنشأ تلقائيًا إن لم يوجد)', manager: 'رمز المدير المباشر أو بريده', is_sponsor: 'yes إذا كانت هذه الشركة الكفيلة (فارغ = تلقائي)', kind: 'full_time أو part_time أو temporary أو freelance', contract_type: 'limited أو unlimited', mohre_person_no: 'الرقم الشخصي في الوزارة (14 رقمًا)', weekend: 'أيام الراحة مثل Fri أو Sat,Sun (فارغ = افتراضي الشركة)' };
const HEAD_AR = { 'رمز الموظف': 'employee_code', 'الاسم الأول': 'first_name_en', 'اسم العائلة': 'last_name_en', 'الاسم بالعربي': 'full_name_ar', 'البريد': 'work_email', 'الهاتف': 'mobile', 'رقم الهوية': 'emirates_id_no', 'الجنسية': 'nationality', 'الجنس': 'gender', 'تاريخ الميلاد': 'date_of_birth', 'رقم الجواز': 'passport_no', 'تاريخ التعيين': 'hire_date', 'المسمى': 'job_title_en', 'القسم': 'department', 'الفرع': 'office', 'المدير': 'manager', 'أيام الراحة': 'weekend' };
const DAY = { sun: 0, sunday: 0, 'الأحد': 0, 'الاحد': 0, mon: 1, monday: 1, 'الاثنين': 1, 'الإثنين': 1, tue: 2, tuesday: 2, 'الثلاثاء': 2, wed: 3, wednesday: 3, 'الأربعاء': 3, 'الاربعاء': 3, thu: 4, thursday: 4, 'الخميس': 4, fri: 5, friday: 5, 'الجمعة': 5, sat: 6, saturday: 6, 'السبت': 6 };
const pad2 = n => String(n).padStart(2, '0');
const normDate = v => { if (v == null || v === '') return ''; if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${pad2(v.getMonth() + 1)}-${pad2(v.getDate())}`;
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; }
  const s = String(v).trim(); let x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/); if (x) return `${x[1]}-${pad2(x[2])}-${pad2(x[3])}`;
  x = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); if (x) return `${x[3]}-${pad2(x[2])}-${pad2(x[1])}`; return s; };
const normRow = raw => { const r = {}; Object.entries(raw).forEach(([k, v]) => { const key = HEAD_AR[String(k).trim()] || String(k).trim().toLowerCase().replace(/\s+/g, '_'); r[key] = v instanceof Date ? v : (v == null ? '' : String(v).trim()); });
  ['hire_date', 'date_of_birth'].forEach(k => { if (k in r) r[k] = normDate(r[k]); });
  if (r.gender) r.gender = /^(m|male|ذكر)$/i.test(r.gender) ? 'male' : /^(f|female|أنثى|انثى)$/i.test(r.gender) ? 'female' : r.gender;
  if (r.kind) r.kind = r.kind.toLowerCase().replace(/[\s-]+/g, '_'); if (r.contract_type) r.contract_type = r.contract_type.toLowerCase();
  if (r.weekend) { const ds = r.weekend.toLowerCase().split(/[,،/+و\s]+/).map(x => DAY[x.trim()]).filter(x => x !== undefined); r.weekend_days = [...new Set(ds)]; }
  delete r.weekend; Object.keys(r).forEach(k => { if (r[k] === '') delete r[k]; }); return r; };
async function readSheet(file) {
  if (/\.csv$/i.test(file.name)) { const rows = A.parseCSV(await file.text()); const h = rows.shift() || []; return rows.filter(x => x.some(c => String(c).trim())).map(x => Object.fromEntries(h.map((k, i) => [k, x[i] ?? '']))); }
  await loadScript(XLSX_SRC); const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true }); const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { defval: '', raw: true }).filter(x => Object.values(x).some(v => String(v).trim()));
}
async function downloadTemplate() {
  try { await loadScript(XLSX_SRC); } catch (e) { return fail(e); }
  const wb = XLSX.utils.book_new();
  const ex = [{ employee_code: 'D001', first_name_en: 'Ahmed', last_name_en: 'Hassan', full_name_ar: 'أحمد حسن', work_email: 'ahmed@company.ae', mobile: '0501234567', emirates_id_no: '784-1990-1234567-1', nationality: 'EG', gender: 'male', date_of_birth: '1990-05-14', passport_no: 'A1234567', hire_date: '2024-03-01', job_title_en: 'Travel Consultant', job_title_ar: 'مستشار سفر', department: 'Sales', office: 'Al Barsha', manager: '', is_sponsor: 'yes', kind: 'full_time', contract_type: 'unlimited', mohre_person_no: '', weekend: 'Sat,Sun' },
    { employee_code: 'D002', first_name_en: 'Sara', last_name_en: 'Ali', full_name_ar: 'سارة علي', work_email: 'sara@company.ae', mobile: '0559876543', emirates_id_no: '', nationality: 'IN', gender: 'female', date_of_birth: '', passport_no: '', hire_date: '2025-01-15', job_title_en: 'Visa Officer', job_title_ar: 'موظفة تأشيرات', department: 'Operations', office: 'Al Barsha', manager: 'D001', is_sponsor: '', kind: 'full_time', contract_type: 'limited', mohre_person_no: '', weekend: 'Fri' }];
  const sh = XLSX.utils.json_to_sheet(ex, { header: COLS }); sh['!cols'] = COLS.map(() => ({ wch: 18 })); XLSX.utils.book_append_sheet(wb, sh, 'Employees');
  const help = XLSX.utils.aoa_to_sheet([['العمود', 'الشرح'], ...COLS.map(c => [c, COL_HELP[c]])]); help['!cols'] = [{ wch: 20 }, { wch: 70 }]; XLSX.utils.book_append_sheet(wb, help, 'تعليمات');
  XLSX.writeFile(wb, 'employees-template.xlsx');
}
function importDialog() {
  const cos = hrCos();
  const f = modal(t('importEmp'), `<p class="mut">${t('importHint')}</p><div class="grid">${fields([['company_id', 'select', { req: 1, blank: false, label: t('company'), opts: cos.map(c => [c.id, cname(c)]) }], ['file', 'file', { req: 1, accept: '.xlsx,.xls,.csv' }]], { company_id: S.filter || cos[0]?.id })}</div>
    <button class="btn small" type="button" id="tplBtn">${t('template')}</button><div id="impRes" style="margin-top:14px"></div>`, async f => {
    const file = f.elements.file.files[0]; if (!file) throw new Error(t('importHint'));
    const rows = (await readSheet(file)).map(normRow);
    const commit = f.dataset.ok === '1' && f.dataset.sig === file.name + file.size + f.elements.company_id.value;
    const r = await q(sb.rpc('import_employees', { p_company: f.elements.company_id.value, p_rows: rows, p_commit: commit }));
    if (r.committed) { toast(`${t('imported')}: ${r.new + r.linked}`); await A.reload(true); return; }
    const errs = r.rows.filter(x => x.status === 'error');
    $('#impRes', f).innerHTML = `<div class="kpis"><div class="kpi"><span>${t('newPeople')}</span><b style="color:var(--ok)">${r.new}</b></div><div class="kpi"><span>${t('linkedPeople')}</span><b>${r.linked}</b></div><div class="kpi${errs.length ? ' key' : ''}"><span>${t('errorsN')}</span><b>${errs.length}</b></div></div>` +
      (errs.length ? `<p class="mut small">${t('fixErrors')}</p>` + table([{ h: t('rowN'), f: x => `<span class="n">${x.row}</span>` }, { h: t('name'), f: x => esc(x.name) }, { h: t('errorsN'), f: x => `<span class="lv-critical">${esc(A.errMsg({ message: x.error }))}</span>` }], errs)
        : table([{ h: t('rowN'), f: x => `<span class="n">${x.row}</span>` }, { h: t('name'), f: x => esc(x.name) }, { h: t('status'), f: x => `<span class="pill ${x.status === 'new' ? 'ok' : 'info'}">${t('st_' + x.status)}</span>` }], r.rows));
    f.dataset.ok = errs.length ? '0' : '1'; f.dataset.sig = file.name + file.size + f.elements.company_id.value;
    f.querySelector('.btn.pri').textContent = errs.length ? t('check') : `${t('doImport')} (${r.new + r.linked})`;
    return 'keep';
  }, { saveLabel: t('check'), wide: 1 });
  $('#tplBtn', f).onclick = downloadTemplate;
  const reset = () => { f.dataset.ok = '0'; f.querySelector('.btn.pri').textContent = t('check'); $('#impRes', f).innerHTML = ''; };
  f.elements.file.addEventListener('change', reset); f.elements.company_id.addEventListener('change', reset);
}

async function inviteDialog() {
  const cos = hrCos().map(c => c.id);
  const extra = await q(sb.from('people').select('id,invited_at,user_id,work_email,mobile'));
  const ex = Object.fromEntries(extra.map(x => [x.id, x]));
  const ppl = S.people.filter(p => (p.employments || []).some(e => e.status !== 'terminated' && cos.includes(e.company_id) && inFilter(e.company_id)));
  const state = p => { const x = ex[p.id] || {}; return !p.work_email ? 'noEmail' : x.user_id && !x.invited_at ? 'hasAccount' : x.invited_at ? 'invitedOn' : 'notInvited'; };
  const sel = new Set(ppl.filter(p => state(p) === 'notInvited').map(p => p.id));
  let mode = 'link';
  const f = modal(t('inviteEmp'), `<p class="mut">${t('inviteHint')}</p><div class="seg" id="invSeg" style="margin-bottom:10px"></div><p class="mut small" id="invLim" hidden>${t('emailLimit')}</p>
    <div class="tbl scroll" style="max-height:46vh"><table><tbody>${ppl.map(p => { const s = state(p), x = ex[p.id] || {}; return `<tr><td style="width:36px"><input type="checkbox" data-iv="${p.id}"${sel.has(p.id) ? ' checked' : ''}${s === 'noEmail' ? ' disabled' : ''} aria-label="${esc(pname(p))}"></td><td><b>${esc(pname(p))}</b><div class="mut small n" dir="ltr">${esc(p.work_email || '')}</div></td><td><span class="pill ${s === 'notInvited' ? 'warn' : s === 'noEmail' ? 'bad' : 'ok'}">${t(s)}${s === 'invitedOn' ? ' ' + esc((x.invited_at || '').slice(0, 10)) : ''}</span></td></tr>`; }).join('')}</tbody></table></div>
    <div id="invRes" style="margin-top:12px"></div>`, async f => {
    if (!sel.size) throw new Error(t('none_selected') || 'Select employees');
    const r = await sb.functions.invoke('invite-users', { body: { people: [...sel], mode, redirect: location.origin + location.pathname } });
    if (r.error) { let msg = r.error.message; try { msg = (await r.error.context.json()).error || msg; } catch (e) {} throw new Error(msg); }
    const res = r.data.results || [];
    const wa = (x) => { const d = String(x.mobile || ex[x.person_id]?.mobile || '').replace(/\D/g, '').replace(/^00/, '').replace(/^0(5\d{8})$/, '971$1'); const txt = t('inviteMsg').replace('{n}', x.name || '').replace('{l}', x.link); return `https://wa.me/${d}?text=${encodeURIComponent(txt)}`; };
    $('#invRes', f).innerHTML = table([{ h: t('employee'), f: x => `${esc(x.name || x.email)}<div class="mut small n" dir="ltr">${esc(x.email)}</div>` },
      { h: '', f: x => !x.ok ? `<span class="pill bad">${esc(x.error)}</span>` : x.link ? `<div class="list"><button class="btn small" type="button" data-cl="${esc(x.link)}">${t('copy')}</button><a class="btn small ok" target="_blank" rel="noopener" href="${esc(wa(x))}">${t('whatsapp')}</a></div>` : `<span class="pill ok">${t('emailSent')}</span>` }], res);
    $$('[data-cl]', f).forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.cl); toast(t('copied')); } catch (e) { prompt('', b.dataset.cl); } });
    return 'keep';
  }, { saveLabel: t('send'), wide: 1 });
  seg($('#invSeg', f), [['link', t('viaLink')], ['email', t('viaEmail')]], mode, v => { mode = v; $('#invLim', f).hidden = v !== 'email'; });
  $$('[data-iv]', f).forEach(c => c.onchange = () => c.checked ? sel.add(c.dataset.iv) : sel.delete(c.dataset.iv));
}

/* =================== map picker inside the branch form =================== */
const LEAF = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet';
new MutationObserver(ms => ms.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList?.contains('modal')) { const f = n.querySelector('form'); if (f?.elements.latitude && f.elements.longitude) mapPicker(f); } }))).observe(document.body, { childList: true });
async function mapPicker(f) {
  const lat = f.elements.latitude, lng = f.elements.longitude, rad = f.elements.geofence_radius_m;
  f.querySelector('.mut.small')?.remove();
  const box = document.createElement('div'); box.className = 'mapBox';
  box.innerHTML = `<div class="sec">${t('pickOnMap')}</div><div class="mapTools"><input type="search" class="mapQ" placeholder="${esc(t('searchPlace'))}"><button type="button" class="btn small" data-me>${t('myLocation')}</button></div><div class="mapC"></div><p class="mut small">${t('mapHint')}</p><div class="mapHits"></div>`;
  f.querySelector('.grid').after(box);
  try { loadCss(LEAF + '.css'); await loadScript(LEAF + '.js'); } catch (e) { box.querySelector('.mapC').textContent = e.message; return; }
  const start = lat.value && lng.value ? [Number(lat.value), Number(lng.value)] : [25.1124, 55.1980];
  const map = window.L.map(box.querySelector('.mapC'), { zoomControl: true }).setView(start, lat.value ? 17 : 11);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  const mk = window.L.marker(start, { draggable: true }); const circ = window.L.circle(start, { radius: Number(rad?.value || 150), color: '#5b6cff', weight: 1.5, fillOpacity: .12 });
  if (lat.value) { mk.addTo(map); circ.addTo(map); }
  const set = (ll, pan) => { lat.value = ll.lat.toFixed(6); lng.value = ll.lng.toFixed(6); mk.setLatLng(ll).addTo(map); circ.setLatLng(ll).addTo(map); if (pan) map.setView(ll, 17); };
  map.on('click', e => set(e.latlng)); mk.on('dragend', () => set(mk.getLatLng()));
  rad?.addEventListener('input', () => circ.setRadius(Number(rad.value || 150)));
  [lat, lng].forEach(i => i.addEventListener('change', () => { if (lat.value && lng.value) set({ lat: Number(lat.value), lng: Number(lng.value) }, true); }));
  box.querySelector('[data-me]').onclick = () => navigator.geolocation?.getCurrentPosition(p => set({ lat: p.coords.latitude, lng: p.coords.longitude }, true), () => toast(t('geoFail'), true), { enableHighAccuracy: true, timeout: 15000 });
  let tm; box.querySelector('.mapQ').addEventListener('input', e => { clearTimeout(tm); const s = e.target.value.trim(); if (s.length < 3) { box.querySelector('.mapHits').innerHTML = ''; return; }
    tm = setTimeout(async () => { try { const r = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=ae&accept-language=${A.lang}&q=${encodeURIComponent(s)}`)).json();
      box.querySelector('.mapHits').innerHTML = r.map((h, i) => `<button type="button" class="btn link small" data-h="${i}">${esc(h.display_name)}</button>`).join('');
      $$('[data-h]', box).forEach(b => b.onclick = () => { const h = r[b.dataset.h]; set({ lat: Number(h.lat), lng: Number(h.lon) }, true); box.querySelector('.mapHits').innerHTML = ''; }); } catch (x) {} }, 450); });
  setTimeout(() => map.invalidateSize(), 250);
}

/* =================== WhatsApp alerts settings =================== */
Object.assign(A.D, {
  whatsapp: ['واتساب', 'WhatsApp'], waEnabled: ['إرسال التنبيهات على واتساب', 'Send alerts on WhatsApp'], phone_number_id: ['معرّف رقم الهاتف (Phone number ID)', 'Phone number ID'],
  template_name: ['اسم القالب المعتمد', 'Approved template name'], template_lang: ['لغة القالب', 'Template language'], api_version: ['إصدار الواجهة', 'API version'], daily_cap: ['الحد الأقصى للرسائل يوميًا', 'Daily message cap'],
  waKinds: ['التنبيهات التي تُرسل على واتساب', 'Alerts sent on WhatsApp'], k_missing: ['للمدير: موظف لم يسجّل حضوره', 'Manager: employee not checked in'], k_reminder: ['للموظف: تذكير بتسجيل الحضور', 'Employee: check-in reminder'],
  k_request: ['للمدير أو الموارد البشرية: طلب جديد', 'Approver: new request'], k_decision: ['للموظف: الموافقة على طلبه أو رفضه', 'Employee: request decision'], k_summary: ['للموارد البشرية: ملخص من لم يسجّلوا', 'HR: not-checked-in summary'], k_device: ['للموارد البشرية: جهاز جديد', 'HR: new device'],
  waTest: ['رسالة تجريبية', 'Test message'], waTestTo: ['رقم الهاتف للتجربة', 'Phone for the test'], waSendTest: ['إرسال', 'Send'], waLog: ['آخر الرسائل', 'Recent messages'],
  queued: ['في الانتظار', 'Queued'], sending: ['جارٍ الإرسال', 'Sending'], sent: ['أُرسلت', 'Sent'], failed: ['فشلت', 'Failed'], expired: ['انتهت', 'Expired'],
  waHint: ['تصل التنبيهات إلى رقم الهاتف المسجّل في ملف كل موظف أو مدير. رمز الدخول إلى واتساب (Access token) يُحفظ في إعدادات Supabase فقط، ولا يُكتب هنا.', 'Alerts go to the mobile number in each person\'s file. The WhatsApp access token is stored only in Supabase secrets, never here.'],
  waNotReady: ['لم يكتمل الربط بعد', 'Not connected yet'],
});
Object.assign(A.ERR, { BAD_PHONE: ['رقم الهاتف غير صحيح', 'Invalid phone number'] });
A.cfgWhatsApp = async body => {
  const [st, log] = await Promise.all([q(sb.from('wa_settings').select('*').eq('id', 1).single()), q(sb.from('wa_outbox').select('*').order('created_at', { ascending: false }).limit(30))]);
  const canEdit = A.isSuper(), KINDS = ['missing', 'reminder', 'request', 'decision', 'summary', 'device'];
  const WS = [['phone_number_id', 'text', { ltr: 1 }], ['template_name', 'text', { ltr: 1 }], ['template_lang', 'text', { ltr: 1 }], ['api_version', 'text', { ltr: 1 }], ['daily_cap', 'number', { attrs: ' min="0" max="10000"' }]];
  const cls = { sent: 'ok', failed: 'bad', expired: 'bad', queued: 'warn', sending: 'info' };
  body.innerHTML = `<div class="cols"><section class="card"><h2>${t('whatsapp')} ${st.enabled && st.phone_number_id ? `<span class="pill ok">✓</span>` : `<span class="pill warn">${t('waNotReady')}</span>`}</h2>
      <p class="mut small" style="margin-top:0">${t('waHint')}</p>
      <form id="waF"><label class="fld chk"><input type="checkbox" name="enabled"${st.enabled ? ' checked' : ''}${canEdit ? '' : ' disabled'}><span><b>${t('waEnabled')}</b></span></label>
      <div class="grid" style="margin-top:10px">${fields(WS, st)}</div>
      <div class="sec">${t('waKinds')}</div><div class="list" style="flex-direction:column;align-items:flex-start">${KINDS.map(k => `<label class="fld chk"><input type="checkbox" name="wk" value="${k}"${(st.kinds || []).includes(k) ? ' checked' : ''}${canEdit ? '' : ' disabled'}><span>${t('k_' + k)}</span></label>`).join('')}</div>
      ${canEdit ? `<div class="tools" style="margin-top:12px"><button class="btn pri" type="submit">${t('save')}</button></div>` : ''}</form></section>
    <section class="card"><h2>${t('waTest')}</h2><div class="tools"><label class="fld" style="flex:1"><span>${t('waTestTo')}</span><input id="waTo" type="tel" dir="ltr" placeholder="05XXXXXXXX"></label><button class="btn" type="button" id="waT">${t('waSendTest')}</button></div><p class="mut small" id="waTr" role="status"></p>
      <h2 style="margin-top:16px">${t('waLog')}</h2>${log.map(x => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span><b>${esc((x.params || [])[0] || '')}</b><div class="mut small n" dir="ltr">+${esc(x.to_phone)} · ${esc(new Date(x.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</div>${x.error ? `<div class="small lv-critical">${esc(x.error)}</div>` : ''}</span><span class="pill ${cls[x.status] || ''}">${t(x.status)}</span></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section></div>`;
  if (!canEdit) $$('#waF input', body).forEach(i => i.disabled = true);
  $('#waF', body).addEventListener('submit', async e => { e.preventDefault(); const f = e.target; try { const o = readForm(f, WS); o.enabled = f.elements.enabled.checked; o.kinds = $$('[name=wk]:checked', f).map(i => i.value); o.updated_at = new Date().toISOString(); o.updated_by = S.user.id; o.daily_cap = Number(o.daily_cap || 500); await q(sb.from('wa_settings').update(o).eq('id', 1)); toast(t('saved')); A.cfgWhatsApp(body); } catch (x) { fail(x); } });
  $('#waT', body).onclick = async () => { const b = $('#waT', body); b.disabled = true; try { const id = await q(sb.rpc('wa_test', { p_phone: $('#waTo', body).value })); $('#waTr', body).textContent = t('queued') + '…';
    for (let i = 0; i < 8; i++) { await new Promise(r => setTimeout(r, 2000)); const x = await q(sb.from('wa_outbox').select('status,error').eq('id', id).single()); $('#waTr', body).textContent = t(x.status) + (x.error ? ' — ' + x.error : ''); if (!['queued', 'sending'].includes(x.status)) break; } } catch (x) { fail(x); } b.disabled = false; };
};
})();
