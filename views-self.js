/* HR System — views: employee self-service */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, money, fmtD, fmtT, pill, opt, pname, personById, coById, cn, fields, readForm, modal, confirmBox, views, route, seg, table, drawDocs, ltName } = A;
const meId = () => S.me.person_id;
const need = m => { if (!meId()) { m.innerHTML = `<div class="empty">${t('noProfile')}</div>`; return false; } return true; };
const sponsorCo = () => { const p = personById(meId()); return (p?.employments.find(e => e.is_sponsor && e.status !== 'terminated') || p?.employments[0])?.company_id; };

views.myProfile = async m => {
  if (!need(m)) return;
  const id = meId();
  const [p, emps, docs, assets] = await Promise.all([q(sb.from('people').select('*').eq('id', id).single()), q(sb.from('employments').select('*, department:departments(name_en,name_ar)').eq('person_id', id)), q(sb.from('person_documents').select('*').eq('person_id', id).order('expiry_date')), q(sb.from('assets').select('*').eq('person_id', id))]);
  const MS = [['mobile', 'tel', { ltr: 1 }], ['personal_email', 'email', { ltr: 1 }], ['home_address', 'text'], ['emergency_name', 'text'], ['emergency_relation', 'text'], ['emergency_phone', 'tel', { ltr: 1 }]];
  m.innerHTML = `<div class="top"><div class="ph"><div class="av">${esc(A.initials(p))}</div><div><h1>${esc(pname(p))}</h1><div class="list" style="margin-top:6px">${emps.map(e => `<span class="pill${e.is_sponsor ? ' sp' : ''}">${esc(cn(e.company_id))} · ${esc(L(e.job_title_ar, e.job_title_en) || '')}</span>`).join('')}</div></div></div></div>
  <div class="cols"><div class="stack"><section class="card"><h2>${t('personal')}</h2><dl class="dl">${[['work_email', p.work_email], ['emirates_id_no', p.emirates_id_no], ['passport_no', p.passport_no], ['date_of_birth', p.date_of_birth], ['nationality', p.nationality], ...emps.map(e => ['hire_date', e.hire_date + ' · ' + (coById(e.company_id)?.code || '')]), ...emps.filter(e => e.manager_person_id).map(e => ['manager_person_id', A.pn(e.manager_person_id)])].map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${esc(v || '—')}</dd></div>`).join('')}</dl></section>
  <section class="card"><h2>${t('documents')}</h2><div id="meDocs"></div></section>
  ${assets.length ? `<section class="card"><h2>${t('assets')}</h2>${assets.map(a => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(a.name)}</span><span class="mut small n">${esc(a.serial_no || '')}</span></div>`).join('')}</section>` : ''}</div>
  <form class="card" id="meForm"><h2>${t('myContact')}</h2><div class="grid">${fields(MS, p)}</div><div class="tools" style="justify-content:flex-end;margin-top:12px"><button class="btn pri" type="submit">${t('save')}</button></div></form></div>
  <section style="margin-top:16px" id="mePerf"></section>`;
  drawDocs($('#meDocs'), docs, false, { person_id: id });
  A.drawPerf($('#mePerf'), id, emps);
  $('#meForm').addEventListener('submit', async e => { e.preventDefault(); const o = readForm(e.target, MS); try { await q(sb.rpc('update_my_contact', { p_mobile: o.mobile, p_personal_email: o.personal_email, p_home_address: o.home_address, p_emergency_name: o.emergency_name, p_emergency_relation: o.emergency_relation, p_emergency_phone: o.emergency_phone })); toast(t('saved')); } catch (x) { fail(x); } });
};

views.myLeave = async m => {
  if (!need(m)) return;
  const [bal, rows] = await Promise.all([q(sb.rpc('my_leave_balances', { p_person: meId() })), q(sb.from('leave_requests').select('*').eq('person_id', meId()).order('start_date', { ascending: false }))]);
  m.innerHTML = `<div class="top"><h1>${t('myLeave')}</h1><button class="btn pri" id="newML" type="button">+ ${t('newLeave')}</button></div>${A.balanceCards(bal)}` +
    table([{ h: t('leave_type'), f: r => esc(ltName(r.leave_type)) }, { h: t('from'), f: r => `<span class="n">${esc(r.start_date)}</span>` }, { h: t('to'), f: r => `<span class="n">${esc(r.end_date)}</span>` }, { h: t('days'), r: 1, f: r => r.days }, { h: t('status'), f: r => pill(r.status) }, { h: t('note'), f: r => esc(r.hr_note || r.manager_note || '') }, { h: '', f: r => ['pending', 'manager_approved'].includes(r.status) ? `<button class="btn small" type="button" data-cx="${r.id}">${t('cancel')}</button>` : '' }], rows, { empty: t('noRequests') });
  $('#newML').onclick = () => A.newLeave(meId());
  $$('[data-cx]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('leave_requests').update({ status: 'cancelled' }).eq('id', b.dataset.cx)); route(); } catch (e) { fail(e); } });
};

views.myAttendance = async m => {
  if (!need(m)) return;
  const rows = await q(sb.from('attendance').select('*').eq('person_id', meId()).order('day', { ascending: false }).limit(31));
  const dubai = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' }); const td = rows.find(r => r.day === dubai);
  const sh = await q(sb.from('shift_assignments').select('*, shift:shifts(name,start_time,end_time)').eq('person_id', meId()).eq('published', true).gte('day', today()).order('day').limit(7));
  m.innerHTML = `<div class="top"><h1>${t('myAttendance')}</h1></div>
  <section class="card clockCard" style="margin-bottom:16px"><div class="t n" id="clk">--:--</div><div><b>${esc(new Date().toLocaleDateString(A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' }))}</b><div class="mut small">${t('checkIn')}: <span class="n">${fmtT(td?.check_in)}</span> · ${t('checkOut')}: <span class="n">${fmtT(td?.check_out)}</span></div></div>
  <div class="tools">${!td?.check_in ? `<button class="btn pri big" type="button" data-clock="in">${t('checkIn')}</button>` : !td?.check_out ? `<button class="btn big" type="button" data-clock="out">${t('checkOut')}</button>` : `<span class="pill ok">✓ ${t('done')}</span>`}</div></section>
  ${sh.length ? `<section class="card" style="margin-bottom:16px"><h2>${t('shifts')}</h2><div class="list">${sh.map(s => `<span class="pill">${esc(s.day)} · ${s.shift ? esc(s.shift.name) + ' ' + s.shift.start_time.slice(0, 5) + '–' + s.shift.end_time.slice(0, 5) : t('dayOff')}</span>`).join('')}</div></section>` : ''}` +
    table([{ h: t('date'), f: a => `<span class="n">${esc(a.day)}</span>` }, { h: t('checkIn'), f: a => `<span class="n">${fmtT(a.check_in)}</span>` }, { h: t('checkOut'), f: a => `<span class="n">${fmtT(a.check_out)}</span>` }, { h: t('hours'), r: 1, f: a => a.check_in && a.check_out ? ((new Date(a.check_out) - new Date(a.check_in)) / 36e5).toFixed(1) : '' }], rows);
  const tick = () => { const el = $('#clk'); if (!el) return clearInterval(iv); el.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }); }; const iv = setInterval(tick, 10000); tick();
  $$('[data-clock]', m).forEach(b => b.onclick = async () => { b.disabled = true; const act = b.dataset.clock;
    const go = async (lat, lng) => { try { const r = await q(sb.rpc('clock', { p_action: act, p_lat: lat, p_lng: lng })); toast(r.outside_geofence ? t('outside') : t('done'), r.outside_geofence); route(); } catch (e) { fail(e); b.disabled = false; } };
    if (!navigator.geolocation) return go(null, null);
    navigator.geolocation.getCurrentPosition(p => go(p.coords.latitude, p.coords.longitude), () => { toast(t('geoFail')); go(null, null); }, { enableHighAccuracy: true, timeout: 10000 }); });
};

views.myPay = async m => {
  if (!need(m)) return;
  const [lines, sal] = await Promise.all([q(sb.from('payroll_lines').select('*, run:payroll_runs(month,status)').eq('person_id', meId())), q(sb.from('salary_structures').select('*').eq('person_id', meId()).order('effective_from', { ascending: false }).limit(1))]);
  lines.sort((a, b) => (b.run?.month || '').localeCompare(a.run?.month || ''));
  const s = sal[0];
  m.innerHTML = `<div class="top"><h1>${t('myPay')}</h1></div>${s ? `<div class="kpis"><div class="kpi key"><span>${t('total')} (AED)</span><b class="n">${money(Number(s.basic) + Number(s.housing) + Number(s.transport) + Number(s.other))}</b></div><div class="kpi"><span>${t('basic')}</span><b class="n">${money(s.basic)}</b></div><div class="kpi"><span>${t('housing')}</span><b class="n">${money(s.housing)}</b></div><div class="kpi"><span>${t('transport')}</span><b class="n">${money(s.transport)}</b></div></div>` : ''}` +
    table([{ h: t('month'), f: l => esc(l.run ? A.monthName(l.run.month) : '') }, { h: t('gross'), r: 1, f: l => money(l.fixed_pay) }, { h: t('additions'), r: 1, f: l => money(l.additions) }, { h: t('deductions'), r: 1, f: l => money(l.deductions) }, { h: t('net'), r: 1, f: l => `<b>${money(l.net)}</b>` }, { h: '', f: l => `<button class="btn small" type="button" data-slip="${l.id}">${t('payslip')}</button>` }], lines);
  $$('[data-slip]', m).forEach(b => b.onclick = () => { const l = lines.find(x => x.id === b.dataset.slip); A.showSlip(l, l.run); });
};

views.myRequests = async m => {
  if (!need(m)) return;
  const id = meId(), co = sponsorCo();
  const [ex, lt, ln] = await Promise.all([q(sb.from('expense_claims').select('*').eq('person_id', id).order('created_at', { ascending: false })), q(sb.from('letter_requests').select('*').eq('person_id', id).order('created_at', { ascending: false })), q(sb.from('loans').select('*').eq('person_id', id).order('created_at', { ascending: false }))]);
  m.innerHTML = `<div class="top"><h1>${t('myRequests')}</h1><div class="tools"><button class="btn" id="nLt" type="button">+ ${t('newLetter')}</button><button class="btn" id="nLn" type="button">+ ${t('newLoan')}</button><button class="btn pri" id="nEx" type="button">+ ${t('newExpense')}</button></div></div>
  <h2 style="font-size:18px;margin:6px 0 10px">${t('expenses')}</h2>${table([{ h: t('category'), f: r => esc(t(r.category)) }, { h: t('spend_date'), f: r => `<span class="n">${esc(r.spend_date)}</span>` }, { h: t('amount'), r: 1, f: r => money(r.amount) }, { h: t('description'), f: r => esc(r.description || '') }, { h: t('status'), f: r => pill(r.status) }], ex)}
  <h2 style="font-size:18px;margin:20px 0 10px">${t('letters')}</h2>${table([{ h: t('letter_type'), f: r => esc(t(r.letter_type)) }, { h: t('addressee'), f: r => esc(r.addressee || '') }, { h: t('date'), f: r => `<span class="n">${esc(fmtD(r.created_at))}</span>` }, { h: t('status'), f: r => pill(r.status) }], lt)}
  <h2 style="font-size:18px;margin:20px 0 10px">${t('loans')}</h2>${table([{ h: t('amount'), r: 1, f: r => money(r.total) }, { h: t('installments'), r: 1, f: r => r.installments }, { h: t('start_month'), f: r => `<span class="n">${esc(r.start_month.slice(0, 7))}</span>` }, { h: t('status'), f: r => pill(r.status) }], ln)}`;
  $('#nEx').onclick = () => { const ES = A.expenseSpec(); modal(t('newExpense'), `<div class="grid">${fields(ES)}</div>`, async f => { const o = readForm(f, ES); const file = f.elements.file.files[0]; if (file) o.receipt_path = await A.uploadFile(`people/${id}`, file, 'receipt'); await q(sb.from('expense_claims').insert({ ...o, person_id: id, company_id: co })); toast(t('saved')); route(); }); };
  $('#nLt').onclick = () => { const LS = [['letter_type', 'select', { req: 1, blank: false, opts: opt(['salary_certificate', 'employment', 'noc', 'bank', 'other']) }], ['addressee', 'text'], ['purpose', 'text', { full: 1 }]]; A.D.employment = A.D.employment; modal(t('newLetter'), `<div class="grid">${fields(LS)}</div>`, async f => { await q(sb.from('letter_requests').insert({ ...readForm(f, LS), person_id: id, company_id: co })); toast(t('saved')); route(); }); };
  $('#nLn').onclick = () => { const LS = [['total', 'number', { req: 1, label: t('amount'), attrs: ' step="0.01" min="1"' }], ['installments', 'number', { req: 1, def: 1, attrs: ' min="1" max="12"' }], ['start_month', 'month', { req: 1, def: today().slice(0, 7) }], ['reason', 'text', { full: 1 }]]; modal(t('newLoan'), `<div class="grid">${fields(LS)}</div>`, async f => { const o = readForm(f, LS); await q(sb.from('loans').insert({ ...o, start_month: o.start_month + '-01', person_id: id, company_id: co, kind: 'advance' })); toast(t('saved')); route(); }); };
};
})();
