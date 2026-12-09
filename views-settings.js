/* HR System — settings: feature switches (super admin), appearance (night mode, sidebar), top-bar theme button */
(() => {
const A = App, { sb, S, t, esc, $, $$, q, toast, fail, views, route } = A;

Object.assign(A.I, {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10z"/>', chev: '<path d="m15 18-6-6 6-6"/>',
});
Object.assign(A.D, {
  features: ['الميزات', 'Features'], appearance: ['المظهر', 'Appearance'], featureOff: ['هذه الميزة متوقفة حاليًا.', 'This feature is turned off.'],
  featHint: ['شغّل أو أوقف أي جزء من النظام. الميزة المتوقفة تختفي من القائمة ومن الموبايل لكل المستخدمين، وبياناتها تبقى محفوظة وتعود كما هي عند تشغيلها.', 'Turn any part of the system on or off. A feature that is off disappears from the menu and the phone app for everyone; its data is kept and comes back when you turn it on.'],
  featOnlySuper: ['يغيّر هذه الإعدادات مدير النظام فقط.', 'Only the system administrator can change these.'], featSaved: ['تم الحفظ', 'Saved'],
  fg_att: ['الحضور والدوام', 'Attendance & time'], fg_req: ['الطلبات والإجازات', 'Requests & leave'], fg_money: ['المالية', 'Money'], fg_people: ['الموظفون والعمل', 'People & work'], fg_co: ['الشركة', 'Company'],
  f_leave: ['الإجازات', 'Leave'], f_wfh: ['العمل من المنزل', 'Working from home'],
  d_liveBoard: ['من في المكتب ومن في المنزل الآن، مع الموقع والملاحظات.', 'Who is in the office or at home right now, with location and flags.'],
  d_wfh: ['طلبات العمل من المنزل وموافقتها.', 'Requests to work from home and their approval.'], d_shifts: ['جدول الورديات الأسبوعي ونشره.', 'Weekly shift rota and publishing.'],
  d_assignments: ['تكليف الموظف بفرع آخر لفترة، وطلبات تغيير الوردية.', 'Temporary branch assignments and shift change requests.'], d_permissions: ['الاستئذان بالساعات خلال اليوم.', 'Hourly permission during the day.'],
  d_overtime: ['طلبات الوقت الإضافي.', 'Overtime requests.'], d_dailyReports: ['تقرير نهاية اليوم من الموظف.', 'End-of-day report from each employee.'], d_weeklyScore: ['درجة الالتزام الأسبوعية لكل موظف.', 'Weekly commitment score per employee.'],
  d_attendance: ['سجل الحضور والاستثناءات.', 'Attendance log and exceptions.'], d_requests: ['كل الطلبات في صفحة واحدة مع الموافقة السريعة.', 'All requests on one page with quick approval.'], d_leave: ['طلبات الإجازة والأرصدة والتقويم.', 'Leave requests, balances and calendar.'],
  d_letters: ['طلبات الخطابات الرسمية.', 'Official letter requests.'], d_payroll: ['الرواتب والبدلات والخصومات وملف WPS وكشف راتب الموظف.', 'Payroll, allowances, deductions, WPS file and payslips.'],
  d_loans: ['السلف وأقساطها.', 'Advances and instalments.'], d_expenses: ['استرداد مصروفات الموظفين بالإيصال.', 'Employee expense claims with receipts.'], d_pettyCash: ['العهد النقدية ومصروفاتها.', 'Petty cash funds and spending.'],
  d_companyExpenses: ['مصروفات الشركة والفروع حسب الفئة.', 'Company and branch expenses by category.'], d_tasks: ['لوحة المهام وتوزيعها ومتابعتها.', 'Task board, assignment and follow-up.'],
  d_discipline: ['المخالفات والإنذارات التلقائية.', 'Automatic violations and warnings.'], d_onboarding: ['قوائم استلام الموظف الجديد وتسليم المغادر.', 'Onboarding and offboarding checklists.'],
  d_helpdesk: ['طلبات الدعم والاستفسارات من الموظفين.', 'Employee support requests and questions.'], d_recruitment: ['الوظائف المتاحة والمرشحون.', 'Job openings and candidates.'], d_training: ['الدورات التدريبية والشهادات.', 'Training courses and certificates.'],
  d_surveys: ['استبيانات الموظفين دون أسماء.', 'Anonymous employee surveys.'], d_orgChart: ['الهيكل التنظيمي لكل شركة.', 'Org chart for each company.'], d_goals: ['الأهداف والتقييمات.', 'Goals and reviews.'],
  d_assets: ['العُهد والأجهزة المسلّمة للموظفين.', 'Assets handed to employees.'], d_announcements: ['الإعلانات الداخلية.', 'Internal announcements.'], d_analytics: ['تحليلات الحضور والموظفين.', 'Attendance and people analytics.'],
  themeMode: ['الوضع', 'Mode'], th_light: ['فاتح', 'Light'], th_dark: ['ليلي', 'Night'], th_auto: ['حسب الجهاز', 'Match device'],
  sidebar: ['القائمة الجانبية', 'Side menu'], sb_wide: ['موسّعة', 'Expanded'], sb_mini: ['مصغّرة (أيقونات فقط)', 'Collapsed (icons only)'], apHint: ['هذه الإعدادات خاصة بك وتُحفظ على هذا الجهاز.', 'These settings are personal and saved on this device.'],
  demoData: ['بيانات تجريبية', 'Demo data'], demoHint: ['شركة "شركة تجريبية" فيها 20 موظفًا وهميًا مع حضور شهر كامل وطلبات ومهام وتقييمات، لتجربة النظام أو عرضه. لا تختلط بشركاتك الحقيقية وتُحذف بضغطة.', 'A "Demo Company" with 20 fictional employees, a month of attendance, requests, tasks and reviews — to try or present the system. Kept apart from your real companies and removed in one click.'],
  demoOn: ['البيانات التجريبية موجودة', 'Demo data is loaded'], demoOff: ['لا توجد بيانات تجريبية', 'No demo data'], demoCreate: ['إنشاء البيانات التجريبية', 'Create demo data'], demoRecreate: ['إعادة إنشائها (تحديث اليوم)', 'Recreate (refresh today)'],
  demoDelete: ['حذف البيانات التجريبية', 'Delete demo data'], demoDeleteQ: ['سيتم حذف الشركة التجريبية وكل موظفيها وبياناتها نهائيًا. شركاتك الحقيقية لن تتأثر.', 'The demo company, its employees and all its data will be permanently deleted. Your real companies are not affected.'],
  demoDone: ['تم', 'Done'], trackFrom: ['بداية احتساب الحضور', 'Count attendance from'],
  trackHint: ['الأيام قبل هذا التاريخ لا تُحسب غيابًا ولا تأخيرًا ولا مخالفات، حتى لا يظهر الموظفون الجدد على النظام غائبين عن فترة قبل بدء استخدامه.', 'Days before this date never count as absence, lateness or violations, so people added to the system are not marked absent for the time before you started using it.'],
  collapse: ['تصغير القائمة', 'Collapse menu'], expand: ['توسيع القائمة', 'Expand menu'], nightMode: ['الوضع الليلي', 'Night mode'],
});

const ico = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.I[k] || ''}</svg>`;
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

/* ---------- theme ---------- */
const mq = matchMedia('(prefers-color-scheme: dark)');
A.themeMode = () => ls.get('hr_theme') || 'light';
A.applyTheme = () => { const m = A.themeMode(), dark = m === 'dark' || (m === 'auto' && mq.matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = dark ? '#0b111b' : '#ffffff'; drawThemeBtns(); };
mq.addEventListener?.('change', () => A.applyTheme());
function drawThemeBtns() { const dark = document.documentElement.dataset.theme === 'dark';
  $$('[data-theme-btn]').forEach(b => { b.innerHTML = ico(dark ? 'sun' : 'moon', 18); b.title = t('nightMode'); b.setAttribute('aria-pressed', dark); }); }
document.addEventListener('click', e => { if (!e.target.closest('[data-theme-btn]')) return; const dark = document.documentElement.dataset.theme === 'dark'; ls.set('hr_theme', dark ? 'light' : 'dark'); A.applyTheme(); });

/* ---------- collapsible side menu ---------- */
const setMini = on => { document.body.classList.toggle('railMini', on); ls.set('hr_rail', on ? 'mini' : 'wide'); const b = $('#railTog'); if (b) { b.title = t(on ? 'expand' : 'collapse'); b.setAttribute('aria-expanded', !on); } };
function railButton() { const logo = $('.rail .logo'); if (!logo || $('#railTog')) return;
  logo.insertAdjacentHTML('beforeend', `<button type="button" class="railTog" id="railTog">${ico('chev', 18)}</button>`);
  $('#railTog').onclick = () => setMini(!document.body.classList.contains('railMini')); setMini(ls.get('hr_rail') === 'mini'); }

function barButtons() {
  const ex = $('#tbExtra'); if (ex && !$('[data-theme-btn]', ex)) ex.insertAdjacentHTML('afterbegin', `<button type="button" class="tbPill tbIcon" data-theme-btn></button>`);
  const mb = $('#mBar'); if (mb && !$('[data-theme-btn]', mb)) { const l = $('.mLang', mb); l?.insertAdjacentHTML('beforebegin', `<button type="button" class="mLang" data-theme-btn></button>`); }
  drawThemeBtns();
}
document.addEventListener('hr:route', () => { railButton(); setTimeout(barButtons, 20); });
document.addEventListener('click', e => { if (e.target.closest('[data-lang]')) setTimeout(() => { barButtons(); const b = $('#railTog'); if (b) b.title = t(document.body.classList.contains('railMini') ? 'expand' : 'collapse'); }, 60); });

/* ---------- feature switches ---------- */
const CAT = [
  ['fg_req', [['requests', 'inbox'], ['leave', 'plane', 'f_leave'], ['letters', 'mail']]],
  ['fg_att', [['liveBoard', 'pin'], ['wfh', 'house', 'f_wfh'], ['shifts', 'grid'], ['assignments', 'route'], ['permissions', 'door'], ['overtime', 'clockPlus'], ['dailyReports', 'note'], ['weeklyScore', 'chart'], ['attendance', 'clock'], ['fieldVisits', 'compass'], ['attendancePhotos', 'camera']]],
  ['fg_money', [['payroll', 'table'], ['loans', 'coin'], ['expenses', 'rec'], ['pettyCash', 'wallet'], ['companyExpenses', 'building']]],
  ['fg_people', [['tasks', 'kanban'], ['discipline', 'gavel'], ['onboarding', 'check'], ['helpdesk', 'inbox'], ['recruitment', 'target'], ['training', 'cap'], ['surveys', 'spark'], ['orgChart', 'tree'], ['goals', 'target'], ['appraisals', 'award'], ['recognition', 'heart']]],
  ['fg_co', [['announcements', 'mega'], ['notices', 'bellPlus'], ['assets', 'box'], ['analytics', 'chart'], ['reports', 'report']]]];
A.cfgFeatures = async body => {
  const r = await sb.rpc('app_features'); if (!r.error) A.setFeatures(r.data || {});
  const can = A.isSuper();
  const demo = S.companies.find(c => c.code === 'DEMO');
  const demoCard = can ? `<section class="card fGroup demoCard"><h2>${esc(t('demoData'))} <span class="pill ${demo ? 'ok' : ''}">${esc(t(demo ? 'demoOn' : 'demoOff'))}</span></h2><p class="mut small">${esc(t('demoHint'))}</p>
    <div class="list"><button class="btn ${demo ? '' : 'pri'}" type="button" id="dmMake">${esc(t(demo ? 'demoRecreate' : 'demoCreate'))}</button>${demo ? `<button class="btn danger" type="button" id="dmDel">${esc(t('demoDelete'))}</button>` : ''}</div></section>` : '';
  let tf = null; try { tf = (await sb.rpc('get_tracking_start')).data; } catch (e) {}
  const trackCard = can ? `<section class="card fGroup"><h2>${esc(t('trackFrom'))}</h2><p class="mut small">${esc(t('trackHint'))}</p><div class="list"><input type="date" class="inp" id="tfD" value="${esc(tf || '')}"><button class="btn" type="button" id="tfS">${esc(t('save'))}</button></div></section>` : '';
  body.innerHTML = `<p class="mut">${esc(t('featHint'))}</p>${can ? '' : `<div class="offNote">${esc(t('featOnlySuper'))}</div>`}` + trackCard + demoCard + CAT.map(([g, items]) => `<section class="card fGroup"><h2>${esc(t(g))}</h2><div class="fList">${items.map(([k, i, lab]) => { const on = A.feat(k);
    return `<label class="fItem${on ? '' : ' off'}" data-fk="${k}"><span class="rqI">${ico(i, 18)}</span><div><b>${esc(t(lab || k))}</b><small>${esc(t('d_' + k))}</small></div><button type="button" class="sw" role="switch" aria-checked="${on}" aria-label="${esc(t(lab || k))}"${can ? '' : ' disabled'}></button></label>`; }).join('')}</div></section>`).join('');
  const busy = async (b, fn) => { b.disabled = true; const old = b.textContent; b.textContent = '…'; try { await fn(); toast(t('demoDone')); setTimeout(() => location.reload(), 700); } catch (e) { fail(e); b.disabled = false; b.textContent = old; } };
  const tfS = $('#tfS', body); if (tfS) tfS.onclick = async () => { try { await q(sb.rpc('set_tracking_start', { p_day: $('#tfD', body).value })); toast(t('featSaved')); } catch (e) { fail(e); } };
  const mk = $('#dmMake', body); if (mk) mk.onclick = () => busy(mk, () => q(sb.rpc('seed_demo_data')));
  const dl = $('#dmDel', body); if (dl) dl.onclick = async () => { if (!await A.confirmBox(t('demoDeleteQ'), t('demoDelete'))) return; busy(dl, () => q(sb.rpc('delete_demo_data'))); };
  $$('.fItem', body).forEach(it => { const sw = $('.sw', it); sw.onclick = async e => { e.preventDefault(); if (!can) return; const on = sw.getAttribute('aria-checked') !== 'true'; sw.disabled = true;
    try { const v = await q(sb.rpc('set_feature', { p_key: it.dataset.fk, p_on: on })); A.setFeatures(v); sw.setAttribute('aria-checked', on); it.classList.toggle('off', !on); A.drawNav(); const n = $('#mNav'); if (n) n.dataset.maw = ''; toast(t('featSaved')); } catch (er) { fail(er); } finally { sw.disabled = false; } }; });
};

/* ---------- appearance (also its own page for everyone) ---------- */
A.cfgAppearance = body => {
  const tm = A.themeMode(), mini = ls.get('hr_rail') === 'mini';
  body.innerHTML = `<p class="mut">${esc(t('apHint'))}</p><section class="card fGroup"><h2>${esc(t('themeMode'))}</h2><div class="apGrid">${[['light', 'pl'], ['dark', 'pd'], ['auto', 'pa']].map(([k, c]) => `<button type="button" class="apOpt${tm === k ? ' on' : ''}" data-th="${k}"><i class="${c}"></i><b>${esc(t('th_' + k))}</b></button>`).join('')}</div></section>
  <section class="card fGroup hideM"><h2>${esc(t('sidebar'))}</h2><div class="apGrid">${[['wide', 'rw'], ['mini', 'rm']].map(([k, c]) => `<button type="button" class="apOpt${(k === 'mini') === mini ? ' on' : ''}" data-sb="${k}"><i class="${c}"></i><b>${esc(t('sb_' + k))}</b></button>`).join('')}</div></section>`;
  $$('[data-th]', body).forEach(b => b.onclick = () => { ls.set('hr_theme', b.dataset.th); A.applyTheme(); $$('[data-th]', body).forEach(x => x.classList.toggle('on', x === b)); });
  $$('[data-sb]', body).forEach(b => b.onclick = () => { setMini(b.dataset.sb === 'mini'); $$('[data-sb]', body).forEach(x => x.classList.toggle('on', x === b)); });
};
views.appearance = async m => { m.innerHTML = `<div class="top"><h1>${esc(t('appearance'))}</h1></div><div id="apBody"></div>`; A.cfgAppearance($('#apBody', m)); };

A.applyTheme();
})();
