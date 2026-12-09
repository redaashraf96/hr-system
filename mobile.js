/* HR System — "My space" home + mobile app shell (bottom tab bar, app bar, bottom sheets) */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, today, addDays, parseD, money, fmtT, pill, pname, personById, coById, cname, views, route } = A;

Object.assign(A.D, {
  myHome: ['مساحتي', 'My space'], tb_myAttendance: ['حضوري', 'Attendance'], tb_myLeave: ['إجازاتي', 'Time off'], tb_myPay: ['راتبي', 'Pay'], tb_myRequests: ['طلباتي', 'Requests'], tb_myHome: ['مساحتي', 'Home'], more: ['المزيد', 'More'],
  gm: ['صباح الخير', 'Good morning'], ga: ['مساء الخير', 'Good afternoon'], ge: ['مساء الخير', 'Good evening'],
  st_none: ['لم تسجّل حضورك بعد', 'Not checked in yet'], st_office: ['في المكتب', 'At the office'], st_home: ['تعمل من المنزل', 'Working from home'],
  st_done: ['انتهى يوم عملك', 'Workday complete'], st_rest: ['يوم راحة', 'Rest day'], st_leave: ['في إجازة', 'On leave'],
  worked: ['ساعات العمل اليوم', 'Worked today'], checkInNow: ['سجّل حضورك', 'Check in'], checkOutNow: ['سجّل انصرافك', 'Check out'], viewDay: ['تفاصيل اليوم', 'Day details'],
  annualBal: ['رصيد الإجازة السنوية', 'Annual leave balance'], homeWeek: ['أيام المنزل هذا الأسبوع', 'Home days this week'], lastNet: ['صافي آخر راتب', 'Last net pay'],
  quick: ['إجراءات سريعة', 'Quick actions'], qLeave: ['إجازة', 'Leave'], qHome: ['عمل من المنزل', 'Remote day'], qLetter: ['خطاب', 'Letter'], qExpense: ['مصروف', 'Expense'],
  thisWeek: ['أسبوعي', 'My week'], d_office: ['مكتب', 'Office'], d_home: ['منزل', 'Home'], d_rest: ['راحة', 'Rest'], d_leave: ['إجازة', 'Leave'], d_hol: ['عطلة', 'Holiday'],
  news: ['آخر الإعلانات', 'Latest news'], nextHoliday: ['العطلة القادمة', 'Next holiday'], aed: ['درهم', 'AED'], hoursShort: ['س', 'h'], minShort: ['د', 'm'],
});

const isMobile = () => matchMedia('(max-width:760px)').matches;
const ico = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.I[k] || ''}</svg>`;
const dubaiDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const hm = mins => `${Math.floor(mins / 60)}:${String(Math.floor(mins % 60)).padStart(2, '0')}`;
const toMin = s => { const [h, m] = (s || '0:0').split(':').map(Number); return h * 60 + m; };

/* ---------- shell: app bar + bottom tab bar ---------- */
const TABS = () => [['myHome', 'spark'], ['myAttendance', 'clock'], ['myLeave', 'plane'], A.payrollOn ? ['myPay', 'wallet'] : ['myRequests', 'inbox'], ['more', 'grid']];
function shell() {
  document.body.classList.add('mx');
  if (!$('#mNav')) {
    const n = document.createElement('nav'); n.id = 'mNav'; n.setAttribute('aria-label', 'App'); document.body.appendChild(n);
    n.addEventListener('click', e => { const b = e.target.closest('[data-more]'); if (b) { e.preventDefault(); $('#rail').classList.toggle('open'); } });
    const bar = document.createElement('div'); bar.id = 'mBar'; $('.work').prepend(bar);
    bar.addEventListener('click', e => { if (e.target.closest('[data-rail]')) $('#rail').classList.toggle('open'); });
  }
  const me = personById(S.me?.person_id);
  $('#mNav').hidden = !S.me?.person_id;
  $('#mNav').innerHTML = TABS().map(([k, i]) => k === 'more' ? `<a href="#" data-more>${ico(i)}<span>${esc(t('more'))}</span></a>` : `<a href="#${k}" data-m="${k}">${ico(i)}<span>${esc(t('tb_' + k))}</span></a>`).join('');
  $('#mBar').innerHTML = `<button type="button" class="mAv" data-rail aria-label="Menu">${esc(me ? A.initials(me) : (S.user?.email || '?')[0].toUpperCase())}</button><b id="mTitle"></b><button type="button" class="bellBtn" data-bell aria-label="Notifications">${ico('bell')}<i hidden></i></button><button type="button" class="mLang" data-lang>${A.lang === 'ar' ? 'EN' : 'ع'}</button>`;
  mark(); A.drawBells && A.drawBells();
}
function mark() {
  const v = (location.hash.slice(1) || '').split('-')[0] || (S.me?.person_id ? 'myHome' : '');
  $$('#mNav [data-m]').forEach(a => a.classList.toggle('on', a.dataset.m === v));
  const tt = $('#mTitle'); if (tt) tt.textContent = A.D[v] ? t(v) : t('appName');
  document.body.dataset.view = v;
}
document.addEventListener('hr:route', () => { if (S.me) { if (!$('#mNav')) shell(); mark(); } });
document.addEventListener('click', e => { if (e.target.closest('[data-lang]') && $('#mNav')) setTimeout(shell, 0); });

/* ---------- My space ---------- */
views.myHome = async m => {
  const me = S.me.person_id;
  if (!me) { m.innerHTML = `<div class="empty">${t('noProfile')}</div>`; return; }
  const p = personById(me), emp = (p.employments || []).find(e => e.is_sponsor && e.status !== 'terminated') || (p.employments || [])[0] || {};
  const co = coById(emp.company_id), day = dubaiDay();
  const d0 = parseD(day), mon = addDays(day, -((d0.getDay() + 6) % 7)), week = [...Array(7)].map((_, i) => addDays(mon, i));
  const safe = pr => pr.then(x => x, () => null);
  const [att, ws, sa, wf, lv, bal, pay, ann, hol, wk, brk, sc] = await Promise.all([
    safe(q(sb.from('attendance').select('*').eq('person_id', me).eq('day', day))),
    safe(q(sb.from('work_schedules').select('*').eq('company_id', emp.company_id))),
    safe(q(sb.from('shift_assignments').select('*, shift:shifts(name,start_time,end_time)').eq('person_id', me).gte('day', week[0]).lte('day', week[6]))),
    safe(q(sb.from('wfh_requests').select('day,status').eq('person_id', me).gte('day', week[0]).lte('day', week[6]))),
    safe(q(sb.from('leave_requests').select('start_date,end_date,status,leave_type').eq('person_id', me).eq('status', 'approved').lte('start_date', week[6]).gte('end_date', week[0]))),
    safe(q(sb.rpc('my_leave_balances', { p_person: me }))),
    safe(q(sb.from('payroll_lines').select('net, run:payroll_runs(month,status)').eq('person_id', me))),
    safe(q(sb.from('announcements').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(3))),
    safe(q(sb.from('public_holidays').select('*').gte('day', day).order('day').limit(1))),
    safe(A.loadWeekends ? A.loadWeekends(day) : Promise.resolve({})),
    safe(q(sb.from('attendance_breaks').select('id').eq('person_id', me).is('end_at', null))),
    A.payrollOn ? Promise.resolve(null) : safe(q(sb.rpc('weekly_scores', { p_week: week[0] }))),
  ]);
  const w = (ws || [])[0] || {}, rest = (wk || {})[me]?.weekend_days || w.weekend_days || [0, 6], a = (att || [])[0];
  const kind = d => { const s = (sa || []).find(x => x.day === d); if ((lv || []).some(r => r.start_date <= d && r.end_date >= d)) return 'leave'; if (s) return s.shift_id ? (s.mode === 'home' ? 'home' : 'office') : 'rest'; if ((hol || []).some(h => h.day === d)) return 'hol'; if (rest.includes(parseD(d).getDay())) return 'rest'; return (wf || []).some(x => x.day === d && x.status === 'approved') ? 'home' : 'office'; };
  const todayK = kind(day), plan = (sa || []).find(x => x.day === day);
  const st = (plan?.shift?.start_time || w.start_time || '09:00').slice(0, 5), en = (plan?.shift?.end_time || w.end_time || '18:00').slice(0, 5);
  const target = Math.max(60, (toMin(en) - toMin(st) + 1440) % 1440 || 480);
  const workedMin = a?.check_in ? Math.max(0, ((a.check_out ? new Date(a.check_out) : new Date()) - new Date(a.check_in)) / 60000) : 0;
  const status = todayK === 'leave' ? 'st_leave' : a?.check_out ? 'st_done' : a?.check_in ? ((brk || []).length ? 'st_on_break' : a.mode === 'home' ? 'st_home' : 'st_office') : (todayK === 'rest' || todayK === 'hol') ? 'st_rest' : 'st_none';
  const hr = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Dubai' }));
  const greet = t(hr < 12 ? 'gm' : hr < 17 ? 'ga' : 'ge'), first = A.lang === 'ar' ? ((p.full_name_ar || '').split(' ')[0] || p.first_name_en) : p.first_name_en;
  const pct = Math.min(1, workedMin / target), R = 54, C = 2 * Math.PI * R;
  const annual = (bal || []).find(b => b.leave_type === 'annual');
  const homeUsed = week.filter(d => kind(d) === 'home').length, homeMax = w.wfh_days_per_week ?? 2;
  const lastPay = (pay || []).filter(x => x.run).sort((x, y) => (y.run.month || '').localeCompare(x.run.month || ''))[0];
  const myCos = (p.employments || []).map(e => e.company_id);
  const news = (ann || []).filter(x => !x.company_id || myCos.includes(x.company_id));
  const cta = status === 'st_none' ? ['checkInNow', 'pri'] : ['st_office', 'st_home', 'st_on_break'].includes(status) ? ['checkOutNow', ''] : ['viewDay', 'ghostL'];
  const dateTxt = new Date().toLocaleDateString(A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' });
  const job = L(emp.job_title_ar, emp.job_title_en) || '';

  m.innerHTML = `<div class="mh">
  <section class="hero" aria-label="${esc(t('myHome'))}">
    <div class="aur" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="hTop"><span class="chip">${esc(co ? cname(co) : '')}</span><span class="hDate">${esc(dateTxt)}</span></div>
    <h1 class="hGreet">${esc(greet)}${A.lang === 'ar' ? '، ' : ', '}<span>${esc(first || '')}</span></h1>
    ${job ? `<p class="hJob">${esc(job)}</p>` : ''}
    <div class="hBody">
      <div class="ring" role="img" aria-label="${esc(t('worked'))} ${hm(workedMin)}"><svg viewBox="0 0 128 128"><circle cx="64" cy="64" r="${R}" class="trk"/><circle cx="64" cy="64" r="${R}" class="val" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - pct)}"/></svg>
        <div class="rIn"><b class="n">${hm(workedMin)}</b><small>${esc(t('worked'))}</small></div></div>
      <div class="hSide">
        <span class="stat s-${status}"><i></i>${esc(t(status))}</span>
        <div class="hShift n" dir="ltr">${esc(st)} — ${esc(en)}</div>
        <div class="hIo"><span>${esc(t('checkIn'))} <b class="n">${fmtT(a?.check_in)}</b></span><span>${esc(t('checkOut'))} <b class="n">${fmtT(a?.check_out)}</b></span></div>
      </div>
    </div>
    <a class="hCta ${cta[1]}" href="#myAttendance">${esc(t(cta[0]))}<span aria-hidden="true">${A.lang === 'ar' ? '←' : '→'}</span></a>
  </section>

  <div class="tiles">
    <a class="tile" href="#myLeave"><span>${esc(t('annualBal'))}</span><b class="n">${annual ? Number(annual.balance).toLocaleString('en-US', { maximumFractionDigits: 1 }) : '—'}</b><small>${esc(t('days'))}</small></a>
    <a class="tile" href="#myAttendance"><span>${esc(t('homeWeek'))}</span><b class="n">${homeUsed}<em>/${homeMax}</em></b><div class="mini"><i style="width:${Math.min(100, homeMax ? homeUsed / homeMax * 100 : 0)}%"></i></div></a>
    ${A.payrollOn ? `<a class="tile" href="#myPay"><span>${esc(t('lastNet'))}</span><b class="n">${lastPay ? money(lastPay.net) : '—'}</b><small>${lastPay ? esc(t('aed')) + ' · ' + esc(A.monthName ? A.monthName(lastPay.run.month) : lastPay.run.month) : ''}</small></a>`
      : (() => { const my = (sc || []).find(x => x.person_id === me); return `<a class="tile" href="#myAttendance"><span>${esc(t('myScore'))}</span><b class="n">${my ? my.score : '—'}<em>/100</em></b><div class="mini"><i style="width:${my ? my.score : 0}%"></i></div></a>`; })()}
  </div>

  <h2 class="mh2">${esc(t('quick'))}</h2>
  <div class="acts4">
    <a href="#myLeave" data-qa="#newML"><span>${ico('plane')}</span>${esc(t('qLeave'))}</a>
    <a href="#myAttendance" data-qa="#reqWf"><span>${ico('house')}</span>${esc(t('qHome'))}</a>
    <a href="#myRequests" data-qa="#nLt"><span>${ico('mail')}</span>${esc(t('qLetter'))}</a>
    <a href="#myRequests" data-qa="#nEx"><span>${ico('rec')}</span>${esc(t('qExpense'))}</a>
  </div>

  <h2 class="mh2">${esc(t('thisWeek'))}</h2>
  <div class="week">${week.map(d => { const k = kind(d), dd = parseD(d); return `<div class="wd k-${k}${d === day ? ' now' : ''}"><small>${esc(dd.toLocaleDateString(A.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' }))}</small><b class="n">${dd.getDate()}</b><span>${esc(t('d_' + k))}</span></div>`; }).join('')}</div>

  ${(hol || [])[0] ? `<div class="hol"><span>${ico('cal')}</span><div><small>${esc(t('nextHoliday'))}</small><b>${esc(L(hol[0].name_ar, hol[0].name_en))}</b></div><b class="n">${esc(hol[0].day)}</b></div>` : ''}

  ${news.length ? `<h2 class="mh2">${esc(t('news'))}</h2><div class="news">${news.map(x => `<article>${x.pinned ? `<span class="pin">${ico('pin')}</span>` : ''}<h3>${esc(x.title)}</h3>${x.body ? `<p>${esc(x.body.length > 160 ? x.body.slice(0, 160) + '…' : x.body)}</p>` : ''}<small class="n">${esc((x.created_at || '').slice(0, 10))}</small></article>`).join('')}</div>` : ''}
  </div>`;
  $$('[data-qa]', m).forEach(x => x.addEventListener('click', () => { try { sessionStorage.setItem('hr_qa', x.dataset.qa); } catch (e) {} }));
};

// open the requested form after a quick action lands on its page
document.addEventListener('hr:route', () => { let s = null; try { s = sessionStorage.getItem('hr_qa'); sessionStorage.removeItem('hr_qa'); } catch (e) {} if (!s) return; let n = 0; const iv = setInterval(() => { const b = $(s); if (b) { clearInterval(iv); b.click(); } else if (++n > 40) clearInterval(iv); }, 100); });

// bottom-sheet modals on phones: swipe-free close by tapping the handle
new MutationObserver(ms => ms.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('modal') && isMobile()) { const b = n.querySelector('.box'); if (b && !b.querySelector('.grab')) b.insertAdjacentHTML('afterbegin', '<span class="grab" aria-hidden="true"></span>'); } }))).observe(document.body, { childList: true });

// theme-color for the phone status bar
const meta = document.querySelector('meta[name=theme-color]') || Object.assign(document.head.appendChild(document.createElement('meta')), { name: 'theme-color' });
meta.content = '#0b1020';
})();
