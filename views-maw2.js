/* HR System — field visits, custom notifications, reports center, attendance photos, performance appraisals, recognition wall */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, addDays, parseD, money, pill, pn, pname, personById, coById, cname,
  isHR, anyHR, hrCos, isStaff, inFilter, fields, readForm, modal, confirmBox, views, route, seg, table, ltName, opt, personOpts } = A;

Object.assign(A.I, {
  compass: '<circle cx="12" cy="10" r="3"/><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/>',
  camera: '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>', heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  bellPlus: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0M19 2v4M17 4h4"/>',
  report: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 17v-3M12 17v-6M15 17v-2"/>',
  cake: '<path d="M4 21h16v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 1 3-1 4 0s3 1 4 0 3-1 4 0 3 1 4 0M12 7v4M12 3c-1 1.2-1 2.4 0 3 1-.6 1-1.8 0-3z"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M8 3h8l-2 6h-4z"/><path d="m12 12 1 2h2l-1.5 1.3.6 2L12 16l-2.1 1.3.6-2L9 14h2z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.9.7 1.5 1.6 1.5 2.6V17h4v-.5c0-1 .6-1.9 1.5-2.6A6 6 0 0 0 12 3z"/>', hands: '<path d="M7 11V6a2 2 0 0 1 4 0v5M11 9V4a2 2 0 0 1 4 0v7M15 9a2 2 0 0 1 4 0v4a8 8 0 0 1-8 8H9a6 6 0 0 1-6-6v-2a2 2 0 0 1 4 0"/>',
  rocket: '<path d="M5 15c-1 1-2 4-2 6 2 0 5-1 6-2M9 15l-3-3c1-5 5-9 12-9 0 7-4 11-9 12z"/><circle cx="14.5" cy="9.5" r="1.5"/>', crown: '<path d="m3 7 4 4 5-7 5 7 4-4-2 12H5z"/>',
});

Object.assign(A.D, {
  fieldVisits: ['الزيارات الميدانية', 'Field visits'], attendancePhotos: ['صور الحضور', 'Attendance photos'], notices: ['إرسال إشعار', 'Send a notification'], reports: ['مركز التقارير', 'Reports'],
  appraisals: ['تقييم الأداء', 'Performance reviews'], myAppraisals: ['تقييمي', 'My review'], recognition: ['حائط التقدير', 'Recognition wall'],
  k_visit: ['زيارة ميدانية', 'Field visit'], k_kudos: ['شكر زميل', 'Thank a colleague'],
  d_fieldVisits: ['تسجيل زيارات الموظفين للعملاء والسفارات والفنادق مع الموقع والصورة.', 'Staff visits to clients, embassies and hotels with location and photo.'],
  d_attendancePhotos: ['صور الحضور في صفحة واحدة للمراجعة.', 'All check-in photos on one page for review.'], d_notices: ['إشعار فوري لكل الموظفين أو لشركة أو فرع أو قسم أو شخص.', 'Instant notification to everyone, a company, branch, department or one person.'],
  d_reports: ['تقارير جاهزة للتنزيل بصيغة Excel.', 'Ready reports to download for Excel.'], d_appraisals: ['دورات تقييم بمعايير وأوزان، تقييم ذاتي وتقييم المدير.', 'Review cycles with weighted criteria, self and manager review.'],
  d_recognition: ['شكر الزملاء، أعياد الميلاد وذكرى التعيين.', 'Thank-you cards, birthdays and work anniversaries.'],
  // visits
  place_name: ['اسم المكان', 'Place'], purpose: ['الغرض', 'Purpose'], visitNow: ['تسجيل زيارة', 'Log a visit'], visitPhoto: ['صورة (اختياري)', 'Photo (optional)'],
  p_client: ['عميل', 'Client'], p_embassy: ['سفارة', 'Embassy'], p_hotel: ['فندق', 'Hotel'], p_airport: ['مطار', 'Airport'], p_supplier: ['مورّد', 'Supplier'], p_government: ['جهة حكومية', 'Government office'], p_office: ['فرع الشركة', 'Company branch'], p_other: ['أخرى', 'Other'],
  locating: ['جارٍ تحديد موقعك…', 'Finding your location…'], noLocation: ['تعذّر تحديد الموقع، سيتم حفظ الزيارة دون موقع.', 'Location unavailable; the visit will be saved without it.'],
  myVisits: ['زياراتي اليوم', 'My visits today'], list: ['قائمة', 'List'], map: ['خريطة', 'Map'], openMap: ['الخريطة', 'Map'], time: ['الوقت', 'Time'], photo: ['الصورة', 'Photo'],
  // notices
  sendTo: ['إرسال إلى', 'Send to'], sc_all: ['كل الموظفين', 'Everyone'], sc_company: ['شركة', 'A company'], sc_office: ['فرع', 'A branch'], sc_department: ['قسم', 'A department'], sc_person: ['موظف', 'One employee'],
  target: ['الجهة', 'Target'], openPage: ['يفتح عند الضغط', 'Opens when tapped'], sendNotice: ['إرسال الإشعار', 'Send notification'], sentTo: ['تم الإرسال إلى {n} مستخدم', 'Sent to {n} users'],
  recipients: ['المستلمون', 'Recipients'], history: ['السجل', 'History'], noticeHint: ['يصل الإشعار فورًا إلى جرس الإشعارات لكل من لديه حساب في النظام.', 'The notification reaches the bell of everyone with an account.'],
  // reports
  from: ['من', 'From'], to: ['إلى', 'To'], run: ['عرض', 'Show'], downloadXl: ['تنزيل Excel', 'Download for Excel'], rows: ['صف', 'rows'], preview: ['معاينة أول 200 صف', 'Preview of the first 200 rows'],
  r_att_summary: ['ملخص الحضور', 'Attendance summary'], rd_att_summary: ['أيام الحضور والغياب والتأخير والساعات لكل موظف.', 'Days present, absent, late and hours per employee.'],
  r_att_log: ['سجل الحضور اليومي', 'Daily attendance log'], rd_att_log: ['كل تسجيل حضور وانصراف مع الفرع والملاحظات.', 'Every check-in and check-out with branch and flags.'],
  r_lateness: ['ترتيب التأخير', 'Lateness ranking'], rd_lateness: ['الأكثر تأخيرًا خلال الفترة.', 'Who was late most in the period.'],
  r_leave_bal: ['أرصدة الإجازات', 'Leave balances'], rd_leave_bal: ['المستحق والمأخوذ والمتبقي لكل نوع.', 'Entitled, taken and remaining per type.'],
  r_leave_log: ['سجل الإجازات', 'Leave log'], rd_leave_log: ['كل طلبات الإجازة وحالتها.', 'All leave requests and their status.'],
  r_overtime: ['الوقت الإضافي', 'Overtime'], rd_overtime: ['الوقت الإضافي المعتمد.', 'Approved overtime.'], r_permissions: ['الاستئذانات', 'Permissions'], rd_permissions: ['ساعات الاستئذان المعتمدة.', 'Approved permission hours.'],
  r_visits: ['الزيارات الميدانية', 'Field visits'], rd_visits: ['كل الزيارات مع الموقع.', 'All visits with location.'], r_petty: ['مصروفات العهد', 'Petty cash spending'], rd_petty: ['مصروفات العهد وحالتها.', 'Petty cash entries and status.'],
  r_co_exp: ['مصروفات الشركة', 'Company expenses'], rd_co_exp: ['مصروفات الشركة حسب الفئة والمورّد.', 'Company expenses by category and vendor.'], r_docs: ['المستندات المنتهية قريبًا', 'Expiring documents'], rd_docs: ['المستندات التي تنتهي أو انتهت.', 'Documents that are expiring or expired.'],
  r_headcount: ['قائمة الموظفين', 'Employee list'], rd_headcount: ['بيانات الموظفين الأساسية.', 'Basic employee data.'], r_assets: ['العُهد والأجهزة', 'Assets'], rd_assets: ['الأجهزة والعُهد ومن يستلمها.', 'Assets and who holds them.'],
  planned: ['أيام مخططة', 'Planned'], present: ['حضور', 'Present'], absent: ['غياب', 'Absent'], lateDays: ['أيام تأخير', 'Late days'], lateMins: ['دقائق تأخير', 'Late minutes'], earlyDays: ['خروج مبكر', 'Early leave'],
  flagged: ['بملاحظات', 'Flagged'], remoteDays: ['عن بُعد', 'Remote'], workedH: ['ساعات العمل', 'Hours worked'], otH: ['وقت إضافي (س)', 'Overtime (h)'], permH: ['استئذان (س)', 'Permission (h)'],
  // photos
  photosHint: ['صور السيلفي المأخوذة عند تسجيل الحضور والانصراف.', 'Selfies taken at check-in and check-out.'], noPhotos: ['لا توجد صور في هذا اليوم.', 'No photos on this day.'], inPhoto: ['حضور', 'In'], outPhoto: ['انصراف', 'Out'],
  // appraisals
  newCycle: ['دورة تقييم جديدة', 'New review cycle'], cycle: ['الدورة', 'Cycle'], period_start: ['بداية الفترة', 'Period start'], period_end: ['نهاية الفترة', 'Period end'], criteria: ['معايير التقييم والأوزان', 'Criteria and weights'],
  self_review: ['يقيّم الموظف نفسه أولًا', 'Employees review themselves first'], openCycle: ['بدء التقييم', 'Start the review'], closeCycle: ['إغلاق الدورة', 'Close cycle'],
  openCycleQ: ['سيتم إنشاء تقييم لكل موظفي الشركة وإشعارهم. هل تريد البدء؟', 'A review will be created for every employee of the company and they will be notified. Start?'],
  open_c: ['جارية', 'Open'], closed_c: ['مغلقة', 'Closed'], draft_c: ['مسودة', 'Draft'], reviewer: ['المقيّم', 'Reviewer'], selfDone: ['التقييم الذاتي', 'Self-review'], finalScore: ['النتيجة', 'Score'],
  evaluate: ['تقييم', 'Review'], toReview: ['بانتظار تقييمك', 'Waiting for your review'], selfReview: ['التقييم الذاتي', 'Self-review'], startSelf: ['ابدأ تقييمك الذاتي', 'Start your self-review'],
  yourScores: ['تقييمك', 'Your rating'], empScores: ['تقييم الموظف لنفسه', 'Employee\'s own rating'], mgrComment: ['ملاحظات المقيّم', 'Reviewer notes'], comment: ['ملاحظات', 'Notes'],
  completed: ['مكتمل', 'Completed'], pending_a: ['قيد التقييم', 'In progress'], waitingMgr: ['تم إرسال تقييمك الذاتي، بانتظار تقييم المدير.', 'Self-review sent, waiting for your manager.'], noReviews: ['لا توجد تقييمات حاليًا.', 'No reviews right now.'],
  progress: ['التقدم', 'Progress'], crit1: ['جودة العمل', 'Quality of work'], crit2: ['خدمة العملاء', 'Customer service'], crit3: ['العمل الجماعي', 'Teamwork'], crit4: ['الالتزام والانضباط', 'Commitment & attendance'], crit5: ['المبادرة والتطوير', 'Initiative & growth'], crit6: ['تحقيق الأهداف والمبيعات', 'Targets & sales'],
  weight: ['الوزن', 'Weight'], r1: ['ضعيف', 'Poor'], r2: ['يحتاج تحسين', 'Needs work'], r3: ['جيد', 'Good'], r4: ['جيد جدًا', 'Very good'], r5: ['ممتاز', 'Excellent'],
  // recognition
  sendThanks: ['قدّم شكرًا', 'Send thanks'], to_person: ['إلى', 'To'], badge: ['الوسام', 'Badge'], message: ['رسالتك', 'Your message'], celebrations: ['مناسبات قادمة', 'Coming up'],
  bday: ['عيد ميلاد', 'Birthday'], anniv: ['ذكرى التعيين', 'Work anniversary'], yearsN: ['{n} سنة', '{n} years'], todayW: ['اليوم', 'Today'], topThanked: ['الأكثر تقديرًا هذا الشهر', 'Most thanked this month'],
  b_thanks: ['شكرًا لك', 'Thank you'], b_teamwork: ['روح الفريق', 'Team player'], b_customer_hero: ['بطل خدمة العملاء', 'Customer hero'], b_above_beyond: ['فوق التوقعات', 'Above & beyond'],
  b_innovator: ['مبادر ومبتكر', 'Innovator'], b_helper: ['يد العون', 'Helping hand'], b_leader: ['قائد ملهم', 'Inspiring leader'], b_star: ['نجم الشهر', 'Star of the month'],
  wallEmpty: ['كن أول من يشكر زميلًا اليوم.', 'Be the first to thank a colleague today.'], celebToday: ['مناسبات اليوم', 'Celebrating today'], thanksSent: ['وصل شكرك', 'Your thanks was sent'],
});
Object.assign(A.ERR, { CYCLE_NOT_OPEN: ['دورة التقييم غير مفتوحة.', 'This review cycle is not open.'], NO_CRITERIA: ['أضف معايير التقييم أولًا.', 'Add the review criteria first.'], BAD_SCORES: ['التقييم يجب أن يكون من 1 إلى 5.', 'Ratings must be 1 to 5.'], BAD_TITLE: ['اكتب عنوانًا للإشعار.', 'Write a title.'] });

const ico = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.I[k] || ''}</svg>`;
const dubai = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const loc = () => A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
const fmtDay = d => d ? parseD(String(d).slice(0, 10)).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtTime = ts => ts ? new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }) : '—';
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const safe = pr => Promise.resolve(pr).then(x => x, () => []);
const hue = s => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const ini = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const avN = (id, name, cls = '') => `<span class="mav ${cls}" style="--h:${hue(id)}">${esc(ini(name))}</span>`;
const av = (pid, cls = '') => { const p = personById(pid); return avN(pid, p ? pname(p) : '?', cls); };
const empOf = pid => { const p = personById(pid); return p && ((p.employments || []).find(e => e.is_sponsor && e.status !== 'terminated') || (p.employments || [])[0]); };
const ago = ts => { const m = Math.round((Date.now() - new Date(ts)) / 60000); if (m < 60) return A.lang === 'ar' ? `منذ ${Math.max(1, m)} د` : `${Math.max(1, m)}m ago`; const h = Math.round(m / 60); if (h < 24) return A.lang === 'ar' ? `منذ ${h} س` : `${h}h ago`; return fmtDay(ts); };
const geo = () => new Promise(res => { if (!navigator.geolocation) return res(null); navigator.geolocation.getCurrentPosition(p => res(p.coords), () => res(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }); });
const loadCss = h => { if (!document.querySelector(`link[href="${h}"]`)) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${h}">`); };
const loadScript = src => new Promise((res, rej) => { if (window.L && src.includes('leaflet')) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('map')); document.head.appendChild(s); });
const LEAF = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet';

/* =====================================================================
   FIELD VISITS
   ===================================================================== */
const PURP = ['client', 'embassy', 'hotel', 'airport', 'supplier', 'government', 'office', 'other'];
A.visitForm = () => { const me = S.me?.person_id; if (!me) return;
  const VS = [['place_name', 'text', { req: 1, full: 1 }], ['purpose', 'select', { req: 1, blank: false, opts: PURP.map(k => [k, t('p_' + k)]) }], ['note', 'textarea', {}], ['file', 'file', { label: t('visitPhoto'), accept: 'image/*' }]];
  const f = modal(t('visitNow'), `<div class="grid">${fields(VS)}</div><p class="mut small" id="vsLoc"></p>`, async f2 => {
    const o = readForm(f2, VS); $('#vsLoc', f2).textContent = t('locating'); const c = await geo(); if (!c) toast(t('noLocation'));
    const file = f2.elements.file.files[0]; if (file) o.photo_path = await A.uploadFile(`people/${me}`, file, 'selfie-visit');
    await q(sb.from('field_visits').insert({ ...o, person_id: me, lat: c ? Number(c.latitude.toFixed(6)) : null, lng: c ? Number(c.longitude.toFixed(6)) : null, accuracy_m: c ? Math.round(c.accuracy) : null }));
    toast(t('saved')); route(); }, { saveLabel: t('visitNow') });
  f.elements.file.setAttribute('capture', 'environment'); };

const prevMyAtt = views.myAttendance;
views.myAttendance = async m => { await prevMyAtt(m); const me = S.me?.person_id; if (!me || !A.feat('fieldVisits')) return;
  const rows = await safe(q(sb.from('field_visits').select('*').eq('person_id', me).gte('visited_at', dubai() + 'T00:00:00+04:00').order('visited_at', { ascending: false })));
  const html = `<section class="card attReq"><h2>${esc(t('myVisits'))}<button class="btn small" type="button" id="vsBtn">${ico('compass', 16)} ${esc(t('visitNow'))}</button></h2>
    ${rows.map(v => `<div class="li"><span class="rqI k-visit">${ico('compass', 16)}</span><div><b>${esc(v.place_name)}</b><small>${esc(t('p_' + v.purpose))} · <span class="n">${fmtTime(v.visited_at)}</span>${v.note ? ' · ' + esc(v.note) : ''}</small></div>${v.lat ? `<a class="btn link small" target="_blank" rel="noopener" href="https://maps.google.com/?q=${v.lat},${v.lng}">${esc(t('openMap'))}</a>` : ''}</div>`).join('') || `<p class="mut">${esc(t('none'))}</p>`}</section>`;
  const anchor = $('.attReq', m); anchor ? anchor.insertAdjacentHTML('beforebegin', html) : m.insertAdjacentHTML('beforeend', html);
  $('#vsBtn', m).onclick = () => A.visitForm(); };

let vsDay = null, vsMode = 'list';
views.fieldVisits = async m => {
  vsDay = vsDay || dubai();
  const rows = (await q(sb.from('field_visits').select('*').gte('visited_at', vsDay + 'T00:00:00+04:00').lte('visited_at', vsDay + 'T23:59:59+04:00').order('visited_at', { ascending: false }))).filter(v => inFilter(v.company_id));
  m.innerHTML = `<div class="top"><div><h1>${esc(t('fieldVisits'))}</h1><p>${esc(t('d_fieldVisits'))}</p></div><div class="tools"><input type="date" class="inp" id="vsD" value="${vsDay}"><div class="seg" id="vsSeg"></div></div></div>
  <div class="stats4"><div class="st"><span>${esc(t('fieldVisits'))}</span><b class="n">${rows.length}</b></div><div class="st"><span>${esc(t('employees'))}</span><b class="n">${new Set(rows.map(r => r.person_id)).size}</b></div>${['client', 'embassy'].map(k => `<div class="st"><span>${esc(t('p_' + k))}</span><b class="n">${rows.filter(r => r.purpose === k).length}</b></div>`).join('')}</div><div id="vsBody"></div>`;
  const draw = async () => { const b = $('#vsBody');
    if (vsMode === 'list') { b.innerHTML = table([{ h: t('employee'), f: v => `<span class="pc">${av(v.person_id, 'sm')}<a href="#person-${v.person_id}">${esc(pn(v.person_id))}</a></span>` }, { h: t('time'), f: v => `<span class="n">${fmtTime(v.visited_at)}</span>` },
      { h: t('place_name'), f: v => `<b>${esc(v.place_name)}</b>` }, { h: t('purpose'), f: v => `<span class="pill info">${esc(t('p_' + v.purpose))}</span>` }, { h: t('note'), f: v => esc(v.note || '') },
      { h: '', f: v => `<div class="list">${v.photo_path ? `<button class="btn link small" type="button" data-rc="${esc(v.photo_path)}">${ico('camera', 16)}</button>` : ''}${v.lat ? `<a class="btn link small" target="_blank" rel="noopener" href="https://maps.google.com/?q=${v.lat},${v.lng}">${esc(t('openMap'))}</a>` : ''}</div>` }], rows);
      $$('[data-rc]', b).forEach(x => x.onclick = () => A.openFile(x.dataset.rc)); return; }
    b.innerHTML = '<div class="vsMap" id="vsMap"></div>';
    try { loadCss(LEAF + '.css'); await loadScript(LEAF + '.js'); } catch (e) { b.textContent = e.message; return; }
    const pts = rows.filter(v => v.lat); const map = window.L.map('vsMap').setView(pts.length ? [pts[0].lat, pts[0].lng] : [25.2, 55.3], 11);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    pts.forEach(v => window.L.marker([v.lat, v.lng]).addTo(map).bindPopup(`<b>${esc(pn(v.person_id))}</b><br>${esc(v.place_name)} · ${esc(t('p_' + v.purpose))}<br>${fmtTime(v.visited_at)}`));
    if (pts.length > 1) map.fitBounds(pts.map(v => [v.lat, v.lng]), { padding: [30, 30] }); };
  $('#vsD').onchange = e => { vsDay = e.target.value || dubai(); route(); };
  seg($('#vsSeg'), [['list', t('list')], ['map', t('map')]], vsMode, v => { vsMode = v; draw(); }); draw();
};

/* =====================================================================
   CUSTOM NOTIFICATIONS
   ===================================================================== */
views.notices = async m => {
  const [offs, deps, hist] = await Promise.all([safe(q(sb.from('offices').select('id,name,company_id'))), safe(q(sb.from('departments').select('id,name_en,name_ar,company_id'))), safe(q(sb.from('notices').select('*').order('created_at', { ascending: false }).limit(50)))]);
  const scopes = [...(A.isSuper() || hrCos().length ? ['all'] : []), 'company', 'office', 'department', 'person'];
  const targets = sc => sc === 'company' ? A.coOpts() : sc === 'office' ? offs.filter(o => isHR(o.company_id)).map(o => [o.id, `${o.name} · ${cname(coById(o.company_id))}`])
    : sc === 'department' ? deps.filter(d => isHR(d.company_id)).map(d => [d.id, `${L(d.name_ar, d.name_en)} · ${cname(coById(d.company_id))}`]) : sc === 'person' ? personOpts().filter(([id]) => (personById(id).employments || []).some(e => isHR(e.company_id))) : [];
  const nameOf = n => n.scope === 'all' ? t('sc_all') : n.scope === 'company' ? cname(coById(n.target_id)) : n.scope === 'office' ? (offs.find(o => o.id === n.target_id) || {}).name : n.scope === 'department' ? L((deps.find(d => d.id === n.target_id) || {}).name_ar, (deps.find(d => d.id === n.target_id) || {}).name_en) : pn(n.target_id);
  const links = [['', '—'], ['#myHome', t('myHome')], ['#announcements', t('announcements')], ['#myAttendance', t('myAttendance')], ['#myLeave', t('myLeave')], ['#tasks', t('tasks')], ['#recognition', t('recognition')], ['#mySurveys', t('mySurveys')], ['#myAppraisals', t('myAppraisals')]];
  m.innerHTML = `<div class="top"><div><h1>${esc(t('notices'))}</h1><p>${esc(t('noticeHint'))}</p></div></div>
  <div class="cols"><section class="card"><form id="ntF" class="grid">
    <label class="fld"><span class="req">${esc(t('sendTo'))}</span><select name="scope">${scopes.map(s => `<option value="${s}">${esc(t('sc_' + s))}</option>`).join('')}</select></label>
    <label class="fld" id="ntT"><span>${esc(t('target'))}</span><select name="target"></select></label>
    <label class="fld full"><span class="req">${esc(t('title'))}</span><input name="title" required maxlength="120"></label>
    <label class="fld full"><span>${esc(t('description'))}</span><textarea name="body" maxlength="500"></textarea></label>
    <label class="fld"><span>${esc(t('openPage'))}</span><select name="link">${links.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
    <div class="full"><button class="btn pri" type="submit">${ico('bellPlus', 16)} ${esc(t('sendNotice'))}</button></div></form></section>
  <section class="card"><h2>${esc(t('history'))}</h2>${hist.map(n => `<div class="li"><span class="rqI k-letter">${ico('bellPlus', 16)}</span><div><b>${esc(n.title)}</b><small>${esc(nameOf(n) || '')} · <span class="n">${esc(fmtDay(n.created_at))}</span></small></div><span class="pill">${n.recipients} ${esc(t('recipients'))}</span></div>`).join('') || `<p class="mut">${esc(t('none'))}</p>`}</section></div>`;
  const f = $('#ntF'); const syncT = () => { const sc = f.elements.scope.value; $('#ntT').hidden = sc === 'all'; f.elements.target.innerHTML = targets(sc).map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join(''); };
  f.elements.scope.onchange = syncT; syncT();
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('.btn.pri'); b.disabled = true;
    try { const n = await q(sb.rpc('send_notice', { p_scope: f.elements.scope.value, p_target: f.elements.scope.value === 'all' ? null : f.elements.target.value || null, p_title: f.elements.title.value.trim(), p_body: f.elements.body.value.trim() || null, p_link: f.elements.link.value || null }));
      toast(fill(t('sentTo'), { n })); route(); } catch (er) { fail(er); } finally { b.disabled = false; } };
};

/* =====================================================================
   REPORTS CENTER
   ===================================================================== */
const h1 = mins => Math.round((mins || 0) / 6) / 10;
const offName = (offs, id) => (offs.find(o => o.id === id) || {}).name || '';
const empCode = pid => empOf(pid)?.employee_code || '';
const REPORTS = [
  ['att_summary', 'clock', true, async (fr, to) => { const r = await q(sb.rpc('report_attendance', { p_from: fr, p_to: to, p_company: S.filter || null }));
    return [[t('employee'), 'Code', t('company'), t('planned'), t('present'), t('absent'), t('lateDays'), t('lateMins'), t('earlyDays'), t('flagged'), t('remoteDays'), t('workedH'), t('otH'), t('permH')],
      ...r.map(x => [pn(x.person_id), empCode(x.person_id), cname(coById(x.company_id)), x.planned, x.present, x.absent, x.late_days, x.late_min, x.early_days, x.flagged_days, x.wfh_days, h1(x.worked_min), h1(x.ot_min), h1(x.perm_min)])]; }],
  ['att_log', 'table', true, async (fr, to) => { const [r, offs] = await Promise.all([q(sb.from('attendance').select('*').gte('day', fr).lte('day', to).order('day').limit(5000)), safe(q(sb.from('offices').select('id,name')))]);
    return [[t('employee'), 'Code', t('date'), t('checkIn'), t('checkOut'), 'Mode', t('branch'), 'Flags'], ...r.filter(x => inFilter(x.company_id)).map(x => [pn(x.person_id), empCode(x.person_id), x.day, fmtTime(x.check_in), fmtTime(x.check_out), x.mode || '', offName(offs, x.office_id), (x.flags || []).join(' ')])]; }],
  ['lateness', 'hourglass', true, async (fr, to) => { const r = (await q(sb.rpc('report_attendance', { p_from: fr, p_to: to, p_company: S.filter || null }))).filter(x => x.late_min > 0).sort((a, b) => b.late_min - a.late_min);
    return [['#', t('employee'), t('company'), t('lateDays'), t('lateMins')], ...r.map((x, i) => [i + 1, pn(x.person_id), cname(coById(x.company_id)), x.late_days, x.late_min])]; }],
  ['leave_bal', 'plane', false, async () => { const r = await q(sb.rpc('report_leave_balances', { p_company: S.filter || null }));
    return [[t('employee'), 'Code', t('company'), 'Type', 'Entitled', 'Accrued', 'Taken', 'Pending', 'Adjusted', t('balance')], ...r.map(x => [pn(x.person_id), empCode(x.person_id), cname(coById(x.company_id)), ltName(x.leave_type), x.entitled, x.accrued, x.taken, x.pending, x.adjusted, x.balance])]; }],
  ['leave_log', 'cal', true, async (fr, to) => { const r = await q(sb.from('leave_requests').select('*').lte('start_date', to).gte('end_date', fr).order('start_date'));
    return [[t('employee'), 'Type', t('from'), t('to'), t('days'), t('status'), t('reason')], ...r.filter(x => inFilter(x.company_id)).map(x => [pn(x.person_id), ltName(x.leave_type), x.start_date, x.end_date, x.days, t(x.status), x.reason || ''])]; }],
  ['overtime', 'clockPlus', true, async (fr, to) => { const r = await q(sb.from('overtime_requests').select('*').gte('day', fr).lte('day', to).order('day'));
    return [[t('employee'), t('date'), 'Minutes', t('status'), t('reason')], ...r.filter(x => inFilter(x.company_id)).map(x => [pn(x.person_id), x.day, x.minutes, t(x.status), x.reason || ''])]; }],
  ['permissions', 'door', true, async (fr, to) => { const r = await q(sb.from('permission_requests').select('*').gte('day', fr).lte('day', to).order('day'));
    return [[t('employee'), t('date'), t('from'), t('to'), 'Minutes', t('status')], ...r.filter(x => inFilter(x.company_id)).map(x => [pn(x.person_id), x.day, String(x.from_time).slice(0, 5), String(x.to_time).slice(0, 5), x.minutes, t(x.status)])]; }],
  ['visits', 'compass', true, async (fr, to) => { const r = await q(sb.from('field_visits').select('*').gte('visited_at', fr + 'T00:00:00+04:00').lte('visited_at', to + 'T23:59:59+04:00').order('visited_at'));
    return [[t('employee'), t('date'), t('time'), t('place_name'), t('purpose'), t('note'), 'Lat', 'Lng'], ...r.filter(x => inFilter(x.company_id)).map(x => [pn(x.person_id), new Date(x.visited_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' }), fmtTime(x.visited_at), x.place_name, t('p_' + x.purpose), x.note || '', x.lat ?? '', x.lng ?? ''])]; }],
  ['petty', 'wallet', true, async (fr, to) => { const r = await q(sb.from('petty_entries').select('*, fund:petty_funds(person_id,company_id,purpose)').gte('spend_date', fr).lte('spend_date', to).order('spend_date'));
    return [[t('employee'), t('fund'), t('spend_date'), t('category'), t('amount'), t('description'), t('status')], ...r.filter(x => inFilter(x.fund?.company_id)).map(x => [pn(x.fund?.person_id), x.fund?.purpose || '', x.spend_date, t(x.category), x.amount, x.description || '', t(x.status)])]; }],
  ['co_exp', 'building', true, async (fr, to) => { const r = await q(sb.from('company_expenses').select('*').gte('spend_date', fr).lte('spend_date', to).order('spend_date'));
    return [[t('company'), t('spend_date'), t('category'), t('vendor'), t('amount'), t('description')], ...r.filter(x => inFilter(x.company_id)).map(x => [cname(coById(x.company_id)), x.spend_date, t(x.category), x.vendor || '', x.amount, x.description || ''])]; }],
  ['docs', 'doc', false, async () => { const r = await q(sb.from('v_expiring_documents').select('*').order('expiry_date'));
    return [['Scope', t('employee') + ' / ' + t('company'), 'Document', 'Expiry', 'Days left'], ...r.filter(x => inFilter(x.company_id)).map(x => [x.scope, x.person_id ? pn(x.person_id) : cname(coById(x.company_id)), L(x.type_name_ar, x.type_name_en), x.expiry_date, x.days_left])]; }],
  ['headcount', 'users', false, async () => [[t('employee'), 'Name (AR)', 'Code', t('company'), 'Job', 'Hire date', t('status'), 'Email'],
    ...S.people.flatMap(p => (p.employments || []).filter(e => inFilter(e.company_id)).map(e => [pname(p), p.full_name_ar || '', e.employee_code || '', cname(coById(e.company_id)), L(e.job_title_ar, e.job_title_en) || '', e.hire_date || '', e.status, p.work_email || '']))]],
  ['assets', 'box', false, async () => { const r = await q(sb.from('assets').select('*').order('name'));
    return [['Asset', t('category'), 'Serial', t('employee'), 'Assigned', 'Returned', t('note')], ...r.filter(x => inFilter(x.company_id)).map(x => [x.name, x.category || '', x.serial_no || '', x.person_id ? pn(x.person_id) : '', x.assigned_at || '', x.returned_at || '', x.note || ''])]; }],
];
let rpFrom = null, rpTo = null;
views.reports = async m => {
  const d0 = dubai(); rpFrom = rpFrom || d0.slice(0, 8) + '01'; rpTo = rpTo || d0;
  const list = REPORTS.filter(r => anyHR() || ['att_summary', 'att_log', 'lateness', 'leave_bal', 'leave_log', 'overtime', 'permissions', 'visits'].includes(r[0]));
  m.innerHTML = `<div class="top"><div><h1>${esc(t('reports'))}</h1><p>${esc(t('d_reports'))}</p></div><div class="tools"><label class="small mut">${esc(t('from'))}</label><input type="date" class="inp" id="rpF" value="${rpFrom}"><label class="small mut">${esc(t('to'))}</label><input type="date" class="inp" id="rpT" value="${rpTo}"></div></div>
  <div class="rpGrid">${list.map(([k, i, ranged]) => `<button type="button" class="rpCard" data-rp="${k}"><span class="rqI k-${['clock', 'table', 'hourglass'].includes(i) ? 'leave' : 'shift'}">${ico(i, 18)}</span><b>${esc(t('r_' + k))}</b><small>${esc(t('rd_' + k))}</small>${ranged ? `<em class="n">${esc(rpFrom)} → ${esc(rpTo)}</em>` : ''}</button>`).join('')}</div><div id="rpOut"></div>`;
  $('#rpF').onchange = e => { rpFrom = e.target.value; route(); }; $('#rpT').onchange = e => { rpTo = e.target.value; route(); };
  $$('[data-rp]', m).forEach(b => b.onclick = async () => { const r = REPORTS.find(x => x[0] === b.dataset.rp); const out = $('#rpOut');
    $$('.rpCard', m).forEach(x => x.classList.toggle('on', x === b)); out.innerHTML = '<div class="loading"><div class="spin"></div></div>';
    try { const rows = await r[3](rpFrom, rpTo); const [head, ...body] = rows;
      out.innerHTML = `<section class="card rpRes"><h2>${esc(t('r_' + r[0]))} <span class="pill">${body.length} ${esc(t('rows'))}</span><button class="btn pri small" type="button" id="rpDl">${ico('download', 16)} ${esc(t('downloadXl'))}</button></h2><p class="mut small">${esc(t('preview'))}</p>
        <div class="tbl scroll"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.slice(0, 200).map(row => `<tr>${row.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}" class="mut">${esc(t('none'))}</td></tr>`}</tbody></table></div></section>`;
      $('#rpDl').onclick = () => A.downloadText(`${r[0]}_${r[2] ? rpFrom + '_' + rpTo : d0}.csv`, '﻿' + rows.map(A.csvRow).join('\r\n'), 'text/csv;charset=utf-8');
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) { fail(e); out.innerHTML = ''; } });
};

/* =====================================================================
   ATTENDANCE PHOTOS
   ===================================================================== */
let phDay = null;
views.attendancePhotos = async m => {
  phDay = phDay || dubai();
  const rows = (await q(sb.from('attendance').select('id,person_id,company_id,day,check_in,check_out,mode,flags,selfie_in_path,selfie_out_path').eq('day', phDay).or('selfie_in_path.not.is.null,selfie_out_path.not.is.null'))).filter(r => inFilter(r.company_id));
  const paths = rows.flatMap(r => [r.selfie_in_path, r.selfie_out_path]).filter(Boolean);
  let urls = {}; if (paths.length) { const s = await sb.storage.from(A.BUCKET).createSignedUrls(paths, 600); (s.data || []).forEach(x => { if (x.signedUrl) urls[x.path] = x.signedUrl; }); }
  m.innerHTML = `<div class="top"><div><h1>${esc(t('attendancePhotos'))}</h1><p>${esc(t('photosHint'))}</p></div><div class="tools"><input type="date" class="inp" id="phD" value="${phDay}"></div></div>
  ${rows.length ? `<div class="phGrid">${rows.map(r => `<article class="phc"><div class="phImgs">${[['selfie_in_path', 'inPhoto', 'check_in'], ['selfie_out_path', 'outPhoto', 'check_out']].filter(([k]) => r[k]).map(([k, l, tk]) => `<a href="${esc(urls[r[k]] || '#')}" target="_blank" rel="noopener"><img loading="lazy" alt="${esc(pn(r.person_id))}" src="${esc(urls[r[k]] || '')}"><span>${esc(t(l))} · <b class="n">${fmtTime(r[tk])}</b></span></a>`).join('')}</div>
    <footer>${av(r.person_id, 'sm')}<div><a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a><small>${esc(r.mode === 'home' ? t('st_home') : t('st_office'))}</small></div>${(r.flags || []).length ? `<span class="pill warn">${(r.flags || []).length}</span>` : ''}</footer></article>`).join('')}</div>` : `<div class="empty">${esc(t('noPhotos'))}</div>`}`;
  $('#phD').onchange = e => { phDay = e.target.value || dubai(); route(); };
};

/* =====================================================================
   PERFORMANCE APPRAISALS
   ===================================================================== */
const starsOut = v => { const n = Math.round(Number(v) || 0); return `<span class="stars5" aria-label="${v}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`; };
const rateInput = (name, val) => `<div class="rate" role="radiogroup">${[1, 2, 3, 4, 5].map(i => `<label class="${i <= Number(val || 0) ? 'on' : ''}" title="${esc(t('r' + i))}"><input type="radio" name="${name}" value="${i}"${Number(val) === i ? ' checked' : ''} required><span>★</span></label>`).join('')}</div>`;
const scoreForm = (title, cyc, ap, as) => new Promise(res => {
  const crit = cyc.criteria || [], other = as === 'manager' ? ap.self_scores : null, mine = as === 'manager' ? ap.mgr_scores : ap.self_scores;
  modal(title, `${as === 'manager' ? `<div class="apHead">${av(ap.person_id)}<div><b>${esc(pn(ap.person_id))}</b><small>${esc(cyc.name)}</small></div></div>` : `<p class="mut">${esc(cyc.name)}</p>`}
    <div class="critList">${crit.map((c, i) => `<div class="crit"><div><b>${esc(c.name)}</b><small>${esc(t('weight'))} ${esc(c.weight ?? 1)}${other && other[i] ? ` · ${esc(t('empScores'))}: ${starsOut(other[i])}` : ''}</small></div>${rateInput('c' + i, mine?.[i])}</div>`).join('')}</div>
    ${as === 'manager' && ap.self_comment ? `<p class="tkDesc"><b>${esc(t('selfReview'))}:</b> ${esc(ap.self_comment)}</p>` : ''}
    <label class="fld full"><span>${esc(t('comment'))}</span><textarea name="comment">${esc((as === 'manager' ? ap.mgr_comment : ap.self_comment) || '')}</textarea></label>`,
  async f => { const sc = {}; crit.forEach((c, i) => { const v = f.querySelector(`input[name=c${i}]:checked`); if (v) sc[i] = Number(v.value); });
    await q(sb.rpc('submit_appraisal', { p_id: ap.id, p_as: as, p_scores: sc, p_comment: f.elements.comment.value.trim() || null })); toast(t('saved')); res(true); route(); }, { onClose: () => res(false) });
});
document.addEventListener('change', e => { const r = e.target.closest?.('.rate input'); if (!r) return; const v = Number(r.value); $$('label', r.closest('.rate')).forEach((l, i) => l.classList.toggle('on', i < v)); });
const defaultCriteria = () => [1, 2, 3, 4, 5, 6].map(i => ({ name: t('crit' + i), weight: i <= 2 ? 2 : 1 }));
const cycleForm = () => { const CS = [['company_id', 'select', { req: 1, blank: false, label: t('company'), opts: A.coOpts(), def: S.filter || hrCos()[0]?.id }], ['name', 'text', { req: 1, def: `${t('appraisals')} ${new Date().getFullYear()}` }],
  ['period_start', 'date', { req: 1, def: new Date().getFullYear() + '-01-01' }], ['period_end', 'date', { req: 1, def: new Date().getFullYear() + '-12-31' }], ['self_review', 'check', { def: true }]];
  modal(t('newCycle'), `<div class="grid">${fields(CS)}</div><div class="sec">${esc(t('criteria'))}</div><div class="critEd">${[...defaultCriteria(), { name: '', weight: 1 }, { name: '', weight: 1 }].map((c, i) => `<div class="ce"><input name="cn${i}" value="${esc(c.name)}" placeholder="${esc(t('crit1'))}"><input name="cw${i}" type="number" min="0" max="10" step="0.5" value="${c.weight}" aria-label="${esc(t('weight'))}"></div>`).join('')}</div>`,
  async f => { const o = readForm(f, CS); const crit = [...Array(8)].map((_, i) => ({ name: f.elements['cn' + i].value.trim(), weight: Number(f.elements['cw' + i].value || 1) })).filter(c => c.name);
    await q(sb.from('review_cycles').insert({ ...o, criteria: crit })); toast(t('saved')); route(); }); };

let apCycle = null;
views.appraisals = async m => {
  const me = S.me?.person_id;
  const [cycles, aps] = await Promise.all([safe(q(sb.from('review_cycles').select('*').order('created_at', { ascending: false }))), safe(q(sb.from('appraisals').select('*')))]);
  const cyc = id => cycles.find(c => c.id === id) || {};
  const mine = aps.filter(a => a.reviewer_person_id === me && a.person_id !== me && cyc(a.cycle_id).status === 'open' && a.status === 'pending');
  const hrCycles = cycles.filter(c => isHR(c.company_id) && inFilter(c.company_id));
  const prog = c => { const l = aps.filter(a => a.cycle_id === c.id); const d = l.filter(a => a.status !== 'pending').length; return [d, l.length]; };
  const view = apCycle && cycles.find(c => c.id === apCycle);
  if (view) {
    const l = aps.filter(a => a.cycle_id === view.id).sort((a, b) => pn(a.person_id).localeCompare(pn(b.person_id)));
    const avg = l.filter(a => a.final_score).reduce((s, a, _, arr) => s + Number(a.final_score) / arr.length, 0);
    m.innerHTML = `<div class="top"><div><button class="btn link small" type="button" id="apBack">← ${esc(t('appraisals'))}</button><h1>${esc(view.name)}</h1><p>${esc(cname(coById(view.company_id)))} · <span class="n">${esc(fmtDay(view.period_start))} → ${esc(fmtDay(view.period_end))}</span></p></div>
      <div class="tools">${isHR(view.company_id) && view.status === 'open' ? `<button class="btn" type="button" id="apClose">${esc(t('closeCycle'))}</button>` : ''}</div></div>
      <div class="stats4"><div class="st"><span>${esc(t('employees'))}</span><b class="n">${l.length}</b></div><div class="st ok"><span>${esc(t('completed'))}</span><b class="n">${l.filter(a => a.status !== 'pending').length}</b></div><div class="st"><span>${esc(t('selfDone'))}</span><b class="n">${l.filter(a => a.self_at).length}</b></div><div class="st"><span>${esc(t('finalScore'))}</span><b class="n">${avg ? avg.toFixed(2) : '—'}</b></div></div>`
      + table([{ h: t('employee'), f: a => `<span class="pc">${av(a.person_id, 'sm')}<a href="#person-${a.person_id}">${esc(pn(a.person_id))}</a></span>` }, { h: t('reviewer'), f: a => esc(a.reviewer_person_id ? pn(a.reviewer_person_id) : '—') },
        { h: t('selfDone'), f: a => a.self_at ? `<span class="pill ok">✓</span>` : '—' }, { h: t('finalScore'), f: a => a.final_score ? `${starsOut(a.final_score)} <b class="n">${Number(a.final_score).toFixed(2)}</b>` : '—' },
        { h: t('status'), f: a => `<span class="pill ${a.status === 'pending' ? 'warn' : 'ok'}">${esc(t(a.status === 'pending' ? 'pending_a' : a.status))}</span>` },
        { h: '', f: a => view.status === 'open' && a.person_id !== me && a.status !== 'acknowledged' && (isHR(view.company_id) || a.reviewer_person_id === me) ? `<button class="btn small rqYes" type="button" data-ev="${a.id}">${esc(t('evaluate'))}</button>` : '' }], l);
    $('#apBack').onclick = () => { apCycle = null; route(); };
    $$('[data-ev]', m).forEach(b => b.onclick = () => scoreForm(t('evaluate'), view, l.find(a => a.id === b.dataset.ev), 'manager'));
    const cl = $('#apClose'); if (cl) cl.onclick = async () => { if (!await confirmBox(t('closeCycle'), t('closeCycle'))) return; try { await q(sb.from('review_cycles').update({ status: 'closed' }).eq('id', view.id)); route(); } catch (e) { fail(e); } };
    return;
  }
  m.innerHTML = `<div class="top"><div><h1>${esc(t('appraisals'))}</h1><p>${esc(t('d_appraisals'))}</p></div><div class="tools">${anyHR() ? `<button class="btn pri" type="button" id="apNew">${ico('plus', 16)} ${esc(t('newCycle'))}</button>` : ''}</div></div>
  ${mine.length ? `<section class="card" style="margin-bottom:16px"><h2>${esc(t('toReview'))} <span class="pill warn">${mine.length}</span></h2>${mine.map(a => `<div class="li">${av(a.person_id, 'sm')}<div><b>${esc(pn(a.person_id))}</b><small>${esc(cyc(a.cycle_id).name)}${a.self_at ? ' · ' + esc(t('selfDone')) + ' ✓' : ''}</small></div><button class="btn small rqYes" type="button" data-ev="${a.id}">${esc(t('evaluate'))}</button></div>`).join('')}</section>` : ''}
  <div class="cyGrid">${hrCycles.map(c => { const [d, n] = prog(c); return `<article class="cy"><header><span class="rqI k-overtime">${ico('award', 18)}</span><div><b>${esc(c.name)}</b><small>${esc(cname(coById(c.company_id)))} · <span class="n">${esc(fmtDay(c.period_start))} → ${esc(fmtDay(c.period_end))}</span></small></div><span class="pill ${c.status === 'open' ? 'ok' : c.status === 'draft' ? 'warn' : ''}">${esc(t(c.status + '_c'))}</span></header>
    <div class="cyCrit">${(c.criteria || []).map(x => `<span>${esc(x.name)} <i class="n">×${esc(x.weight ?? 1)}</i></span>`).join('')}</div>
    ${c.status !== 'draft' ? `<div class="bar2"><i style="width:${n ? d / n * 100 : 0}%"></i></div><small class="mut">${esc(t('progress'))}: <span class="n">${d} / ${n}</span></small>` : ''}
    <footer>${c.status === 'draft' ? `<button class="btn small rqYes" type="button" data-oc="${c.id}">${esc(t('openCycle'))}</button><button class="btn small ghost danger" type="button" data-dc="${c.id}">${esc(t('delete'))}</button>` : `<button class="btn small" type="button" data-vc="${c.id}">${esc(t('showAll'))}</button>`}</footer></article>`; }).join('') || (anyHR() ? `<div class="empty">${esc(t('noReviews'))}</div>` : (mine.length ? '' : `<div class="empty">${esc(t('noReviews'))}</div>`))}</div>`;
  const nb = $('#apNew'); if (nb) nb.onclick = cycleForm;
  $$('[data-ev]', m).forEach(b => b.onclick = () => { const a = aps.find(x => x.id === b.dataset.ev); scoreForm(t('evaluate'), cyc(a.cycle_id), a, 'manager'); });
  $$('[data-vc]', m).forEach(b => b.onclick = () => { apCycle = b.dataset.vc; route(); });
  $$('[data-oc]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('openCycleQ'), t('openCycle'))) return; try { const n = await q(sb.rpc('open_review_cycle', { p_cycle: b.dataset.oc })); toast(`${t('openCycle')} · ${n}`); route(); } catch (e) { fail(e); } });
  $$('[data-dc]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('delete'))) return; try { await q(sb.from('review_cycles').delete().eq('id', b.dataset.dc)); route(); } catch (e) { fail(e); } });
};

views.myAppraisals = async m => {
  const me = S.me?.person_id; if (!me) { m.innerHTML = `<div class="empty">${esc(t('noProfile'))}</div>`; return; }
  const [aps, cycles] = await Promise.all([safe(q(sb.from('appraisals').select('*').eq('person_id', me).order('created_at', { ascending: false }))), safe(q(sb.from('review_cycles').select('*')))]);
  const cyc = id => cycles.find(c => c.id === id) || { criteria: [] };
  m.innerHTML = `<div class="top"><h1>${esc(t('myAppraisals'))}</h1></div>` + (aps.map(a => { const c = cyc(a.cycle_id);
    const head = `<header class="myApH"><span class="rqI k-overtime">${ico('award', 18)}</span><div><b>${esc(c.name || '')}</b><small class="n">${esc(fmtDay(c.period_start))} → ${esc(fmtDay(c.period_end))}</small></div>${a.final_score ? `<div class="bigScore"><b class="n">${Number(a.final_score).toFixed(2)}</b><small>/ 5</small>${starsOut(a.final_score)}</div>` : ''}</header>`;
    if (a.status === 'pending') return `<section class="card myAp">${head}${c.status === 'open' && c.self_review && !a.self_at ? `<p>${esc(t('d_appraisals'))}</p><button class="btn pri" type="button" data-sf="${a.id}">${ico('star', 16)} ${esc(t('startSelf'))}</button>` : `<p class="mut">${esc(a.self_at ? t('waitingMgr') : t('pending_a'))}</p>`}${a.self_at && c.status === 'open' ? ` <button class="btn small" type="button" data-sf="${a.id}">${esc(t('edit'))}</button>` : ''}</section>`;
    return `<section class="card myAp">${head}<div class="critRes">${(c.criteria || []).map((x, i) => `<div><span>${esc(x.name)}</span>${starsOut(a.mgr_scores?.[i])}${a.self_scores?.[i] ? `<small class="mut">${esc(t('yourScores'))}: ${a.self_scores[i]}</small>` : ''}</div>`).join('')}</div>
      ${a.mgr_comment ? `<p class="tkDesc"><b>${esc(t('mgrComment'))}:</b> ${esc(a.mgr_comment)}</p>` : ''}${a.status === 'completed' ? `<button class="btn pri" type="button" data-ak="${a.id}">${esc(t('acknowledge'))}</button>` : `<span class="pill ok">${esc(t('acknowledged'))}</span>`}</section>`; }).join('') || `<div class="empty">${esc(t('noReviews'))}</div>`);
  $$('[data-sf]', m).forEach(b => b.onclick = () => { const a = aps.find(x => x.id === b.dataset.sf); scoreForm(t('selfReview'), cyc(a.cycle_id), a, 'self'); });
  $$('[data-ak]', m).forEach(b => b.onclick = async () => { try { await q(sb.rpc('acknowledge_appraisal', { p_id: b.dataset.ak })); route(); } catch (e) { fail(e); } });
};

/* =====================================================================
   RECOGNITION WALL
   ===================================================================== */
const BADGES = [['thanks', 'heart', '#e5484d'], ['teamwork', 'users', '#1a9bef'], ['customer_hero', 'star', '#f59e0b'], ['above_beyond', 'rocket', '#7c3aed'], ['innovator', 'bulb', '#ca8a04'], ['helper', 'hands', '#16a34a'], ['leader', 'crown', '#0f9488'], ['star', 'medal', '#db2777']];
const badge = k => BADGES.find(b => b[0] === k) || BADGES[0];
A.kudosForm = async (toId) => {
  const col = await safe(q(sb.rpc('colleagues'))); if (!col.length) { toast(t('none')); return; }
  const f = modal(t('sendThanks'), `<label class="fld"><span class="req">${esc(t('to_person'))}</span><select name="to" required>${col.sort((a, b) => L(a.name_ar, a.name_en).localeCompare(L(b.name_ar, b.name_en))).map(c => `<option value="${c.person_id}"${c.person_id === toId ? ' selected' : ''}>${esc(L(c.name_ar, c.name_en) || c.name_en)}</option>`).join('')}</select></label>
    <div class="sec">${esc(t('badge'))}</div><div class="bdGrid">${BADGES.map(([k, i, c], n) => `<label class="bd" style="--c:${c}"><input type="radio" name="badge" value="${k}"${n === 0 ? ' checked' : ''}><span>${ico(i, 22)}</span><b>${esc(t('b_' + k))}</b></label>`).join('')}</div>
    <label class="fld full"><span class="req">${esc(t('message'))}</span><textarea name="message" required minlength="2" maxlength="500"></textarea></label>`,
  async f2 => { await q(sb.from('kudos').insert({ to_person: f2.elements.to.value, badge: f2.querySelector('input[name=badge]:checked').value, message: f2.elements.message.value.trim() })); toast(t('thanksSent')); if ((location.hash.slice(1) || '').startsWith('recognition')) route(); else location.hash = '#recognition'; }, { saveLabel: t('send') });
};
views.recognition = async m => {
  const [feed, cel] = await Promise.all([safe(q(sb.rpc('kudos_feed', { p_limit: 80 }))), safe(q(sb.rpc('celebrations', { p_days: 30 })))]);
  const d0 = dubai(), month = d0.slice(0, 7);
  const top = Object.values(feed.filter(k => String(k.created_at).slice(0, 7) === month).reduce((o, k) => { (o[k.to_person] = o[k.to_person] || { id: k.to_person, n: 0, name: L(k.to_ar, k.to_en) }).n++; return o; }, {})).sort((a, b) => b.n - a.n).slice(0, 5);
  m.innerHTML = `<section class="recHero"><div><h1>${esc(t('recognition'))}</h1><p>${esc(t('d_recognition'))}</p></div>${S.me?.person_id ? `<button class="btn" type="button" id="kdNew">${ico('heart', 16)} ${esc(t('sendThanks'))}</button>` : ''}<span class="recArt" aria-hidden="true">${ico('award', 120)}</span></section>
  <div class="recCols"><div class="kdFeed">${feed.map(k => { const [b, i, c] = badge(k.badge); return `<article class="kd" style="--c:${c}"><header>${avN(k.from_person, L(k.from_ar, k.from_en))}<div><b>${esc(L(k.from_ar, k.from_en))}</b> <span class="mut">→</span> <b>${esc(L(k.to_ar, k.to_en))}</b><small>${esc(ago(k.created_at))}</small></div><span class="kdB">${ico(i, 16)}${esc(t('b_' + b))}</span></header><p>${esc(k.message)}</p></article>`; }).join('') || `<div class="empty">${esc(t('wallEmpty'))}</div>`}</div>
  <aside class="stack"><section class="card"><h2>${esc(t('celebrations'))}</h2>${cel.map(c => `<div class="li cel${c.day === d0 ? ' today' : ''}">${avN(c.person_id, L(c.name_ar, c.name_en), 'sm')}<div><b>${esc(L(c.name_ar, c.name_en))}</b><small>${esc(t(c.kind === 'birthday' ? 'bday' : 'anniv'))}${c.years ? ' · ' + esc(fill(t('yearsN'), { n: c.years })) : ''}</small></div><span class="celD ${c.kind}">${ico(c.kind === 'birthday' ? 'cake' : 'medal', 16)}<span class="n">${c.day === d0 ? esc(t('todayW')) : esc(parseD(c.day).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }))}</span></span></div>`).join('') || `<p class="mut">${esc(t('none'))}</p>`}</section>
  ${top.length ? `<section class="card"><h2>${esc(t('topThanked'))}</h2>${top.map((x, i) => `<div class="li">${i === 0 ? `<span class="rqI k-loan">${ico('crown', 16)}</span>` : `<span class="rank n">${i + 1}</span>`}${avN(x.id, x.name, 'sm')}<div><b>${esc(x.name)}</b></div><span class="pill info">${x.n} ${ico('heart', 12)}</span></div>`).join('')}</section>` : ''}</aside></div>`;
  const nb = $('#kdNew'); if (nb) nb.onclick = () => A.kudosForm();
};

/* today's celebrations on the employee home */
const prevHome = views.myHome;
views.myHome = async m => { await prevHome(m); if (!S.me?.person_id || !A.feat('recognition')) return;
  const cel = await safe(q(sb.rpc('celebrations', { p_days: 0 }))); if (!cel.length) return;
  const html = `<a class="celCard" href="#recognition"><span>${ico('cake', 22)}</span><div><b>${esc(t('celebToday'))}</b><small>${cel.map(c => esc(L(c.name_ar, c.name_en)) + ' · ' + esc(t(c.kind === 'birthday' ? 'bday' : 'anniv'))).join('، ')}</small></div><em>${esc(t('sendThanks'))} ›</em></a>`;
  const hero = $('.eStats', m) || $('.hero', m); hero ? hero.insertAdjacentHTML('beforebegin', html) : m.insertAdjacentHTML('afterbegin', html); };
})();
