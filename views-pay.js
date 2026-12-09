/* HR System — views: payroll, adjustments, loans, expenses, transactions & WPS, salary, end of service */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, money, fmtD, pill, opt, pn, pname, personById, coById, cn, cname, isHR, hrCos, inFilter, filterCos, fields, readForm, modal, confirmBox, personOpts, coOpts, views, route, seg, table, csvRow, downloadText } = A;
let payMonth = today().slice(0, 7);
const curCo = () => S.filter || hrCos()[0]?.id;
const coPicker = () => S.filter ? '' : `<span class="mut small">${esc(cn(curCo()))} — ${A.lang === 'ar' ? 'اختر الشركة من الأعلى' : 'pick the company at the top'}</span>`;
const monthInput = id => `<label class="fld"><input type="month" id="${id}" value="${payMonth}"></label>`;

/* ---------- payroll table ---------- */
views.payroll = async m => {
  const co = curCo(); if (!co) return m.innerHTML = `<div class="empty">${t('noAccess')}</div>`;
  const month = payMonth + '-01';
  const run = (await q(sb.from('payroll_runs').select('*').eq('company_id', co).eq('month', month)))[0];
  const lines = run ? await q(sb.from('payroll_lines').select('*').eq('run_id', run.id)) : [];
  const noSal = A.S.people.filter(p => (p.employments || []).some(e => e.company_id === co && e.is_sponsor && e.status !== 'terminated') && !lines.some(l => l.person_id === p.id));
  m.innerHTML = `<div class="top"><div><h1>${t('payroll')}</h1><p>${esc(cn(co))} · ${esc(A.monthName(month))} ${run ? pill(run.status) : ''}</p>${coPicker()}</div><div class="tools">${monthInput('pMonth')}
    ${!run || run.status === 'draft' ? `<button class="btn pri" id="gen" type="button">${t('generatePayroll')}</button>` : ''}
    ${run?.status === 'draft' && lines.length ? `<button class="btn ok" id="appr" type="button">${t('approvePayroll')}</button>` : ''}
    ${run?.status === 'approved' ? `<button class="btn" id="reopen" type="button">${t('reopen')}</button><button class="btn ok" id="paid" type="button">${t('markPaid')}</button>` : ''}
    ${lines.length ? `<button class="btn" id="sif" type="button">${t('wpsFile')}</button><button class="btn" id="csv" type="button">${t('excel')}</button>` : ''}</div></div>
  ${run ? `<div class="kpis"><div class="kpi"><span>${t('members')}</span><b>${run.employees}</b></div><div class="kpi"><span>${t('gross')}</span><b class="n">${money(run.total_gross)}</b></div><div class="kpi"><span>${t('additions')}</span><b class="n">${money(run.total_additions)}</b></div><div class="kpi"><span>${t('deductions')}</span><b class="n">${money(run.total_deductions)}</b></div><div class="kpi key"><span>${t('net')} (AED)</span><b class="n">${money(run.total_net)}</b></div></div>` : `<div class="empty" style="margin-bottom:14px">${t('noPayroll')}</div>`}
  ${lines.length ? table([{ h: t('employee'), f: l => `<a href="#person-${l.person_id}">${esc(pn(l.person_id))}</a>` }, { h: t('basic'), r: 1, f: l => money(l.basic) }, { h: t('housing'), r: 1, f: l => money(l.housing) }, { h: t('transport'), r: 1, f: l => money(Number(l.transport) + Number(l.other)) }, { h: t('days_payable'), r: 1, f: l => `${Number(l.days_payable) - Number(l.unpaid_days)}/30` }, { h: t('gross'), r: 1, f: l => money(l.fixed_pay) }, { h: t('additions'), r: 1, f: l => `<span style="color:var(--ok)">${money(l.additions)}</span>` }, { h: t('deductions'), r: 1, f: l => `<span style="color:var(--red)">${money(l.deductions)}</span>` }, { h: t('net'), r: 1, f: l => `<b>${money(l.net)}</b>` }, { h: t('payment_method'), f: l => esc(t(l.payment_method || '')) }, { h: '', f: l => `<button class="btn small" type="button" data-slip="${l.id}">${t('payslip')}</button>` }], lines) : ''}
  ${noSal.length ? `<div class="card" style="margin-top:14px;border-color:var(--amb)"><b>${t('noSalary')}</b><div class="list" style="margin-top:8px">${noSal.map(p => `<a class="pill warn" href="#person-${p.id}">${esc(pname(p))}</a>`).join('')}</div></div>` : ''}`;
  $('#pMonth').onchange = e => { payMonth = e.target.value; route(); };
  $('#gen')?.addEventListener('click', async e => { e.target.disabled = true; try { await q(sb.rpc('generate_payroll', { p_company: co, p_month: month })); toast(t('done')); route(); } catch (x) { fail(x); e.target.disabled = false; } });
  const setSt = s => async () => { try { await q(sb.rpc('set_payroll_status', { p_run: run.id, p_status: s })); toast(t('done')); route(); } catch (x) { fail(x); } };
  $('#appr')?.addEventListener('click', setSt('approved')); $('#reopen')?.addEventListener('click', setSt('draft')); $('#paid')?.addEventListener('click', async () => { if (await confirmBox(t('markPaid') + '?', t('markPaid'))) setSt('paid')(); });
  $('#sif')?.addEventListener('click', () => A.downloadSIF(coById(co), run, lines));
  $('#csv')?.addEventListener('click', () => downloadText(`payroll-${coById(co).code}-${payMonth}.csv`, '﻿' + [csvRow(['employee', 'mohre_no', 'basic', 'housing', 'transport', 'other', 'payable_days', 'unpaid_days', 'fixed_pay', 'additions', 'deductions', 'net', 'method', 'iban'])].concat(lines.map(l => csvRow([pn(l.person_id), l.mohre_person_no, l.basic, l.housing, l.transport, l.other, l.days_payable, l.unpaid_days, l.fixed_pay, l.additions, l.deductions, l.net, l.payment_method, l.iban]))).join('\n'), 'text/csv'));
  $$('[data-slip]', m).forEach(b => b.onclick = () => A.showSlip(lines.find(l => l.id === b.dataset.slip), run));
};
A.showSlip = (l, run) => {
  const p = personById(l.person_id), c = coById(l.company_id), items = l.items || [];
  const row = (k, v, cls = '') => `<tr><td>${esc(k)}</td><td class="r n ${cls}">${money(v)}</td></tr>`;
  modal(t('payslip'), `<div class="slip"><div class="list" style="justify-content:space-between;margin-bottom:14px"><div><h2 style="margin:0">${esc(cname(c))}</h2><span class="mut small">${esc(A.monthName(run.month))}</span></div><div style="text-align:end"><b>${esc(pname(p))}</b><div class="mut small n">${esc(l.mohre_person_no || '')}</div></div></div>
  <table>${row(t('basic'), l.basic)}${row(t('housing'), l.housing)}${row(t('transport'), l.transport)}${Number(l.other) ? row(t('other_allow'), l.other) : ''}<tr><td>${t('days_payable')}</td><td class="r n">${Number(l.days_payable) - Number(l.unpaid_days)} / 30</td></tr>${row(t('gross'), l.fixed_pay)}
  ${items.filter(i => i.kind === 'addition').map(i => row('+ ' + t(i.category) + (i.note && !i.note.startsWith('auto:') ? ' · ' + i.note : ''), i.amount, 'lv-notice')).join('')}
  ${items.filter(i => i.kind === 'deduction').map(i => row('− ' + t(i.category) + (i.note && !i.note.startsWith('auto:') ? ' · ' + i.note : ''), i.amount, 'lv-critical')).join('')}
  <tr><td><b>${t('net')} (AED)</b></td><td class="r n"><b style="font-size:20px">${money(l.net)}</b></td></tr></table>
  <p class="mut small" style="margin-top:14px">${esc(t(l.payment_method || ''))}${l.iban ? ' · ' + esc(l.iban) : ''}</p></div>`, async () => { window.print(); return 'keep'; }, { saveLabel: t('print') });
};
/* WPS SIF (MOHRE salary information file). Check field rules with your bank/exchange before first upload. */
A.downloadSIF = (c, run, lines) => {
  const miss = [];
  if (!/^\d{13}$/.test(c.mohre_establishment_no || '')) miss.push(t('mohre_establishment_no'));
  if (!/^\d{9}$/.test(c.wps_bank_routing_code || '')) miss.push(t('wps_bank_routing_code'));
  const wpsLines = lines.filter(l => l.payment_method === 'wps' || l.payment_method === 'exchange');
  wpsLines.forEach(l => { if (!/^\d{14}$/.test(l.mohre_person_no || '') || !/^\d{9}$/.test(l.routing_code || '') || !l.iban) miss.push(pn(l.person_id)); });
  if (miss.length) return toast((A.lang === 'ar' ? 'بيانات WPS ناقصة: ' : 'Missing WPS data: ') + [...new Set(miss)].join('، '), true);
  const m = run.month, start = m, end = A.ymd(new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)), now = new Date(), p2 = A.pad;
  const edr = wpsLines.map(l => ['EDR', l.mohre_person_no, l.routing_code, l.iban.replace(/\s/g, ''), start, end, 30, Number(l.fixed_pay).toFixed(2), (Number(l.additions) - Number(l.deductions)).toFixed(2), Number(l.unpaid_days)].join(','));
  const total = wpsLines.reduce((s, l) => s + Number(l.net), 0);
  const scr = ['SCR', c.mohre_establishment_no, c.wps_bank_routing_code, A.ymd(now), p2(now.getHours()) + p2(now.getMinutes()), m.slice(5, 7) + m.slice(0, 4), edr.length, total.toFixed(2), 'AED', c.wps_employer_ref || ''].join(',');
  const name = `${c.mohre_establishment_no}${String(now.getFullYear()).slice(2)}${p2(now.getMonth() + 1)}${p2(now.getDate())}${p2(now.getHours())}${p2(now.getMinutes())}${p2(now.getSeconds())}.SIF`;
  downloadText(name, [...edr, scr].join('\r\n'));
};

/* ---------- adjustments ---------- */
views.adjustments = async m => {
  const co = curCo(); const month = payMonth + '-01';
  const rows = await q(sb.from('payroll_adjustments').select('*').eq('company_id', co).eq('month', month).order('created_at'));
  const AS = [['person_id', 'select', { req: 1, label: t('employee'), opts: personOpts(co) }], ['kind', 'select', { req: 1, blank: false, label: t('kind_adj'), opts: opt(['addition', 'deduction']) }], ['category', 'select', { blank: false, opts: opt(['commission', 'bonus', 'overtime', 'allowance', 'absence', 'late', 'penalty', 'other']) }], ['amount', 'number', { req: 1, attrs: ' step="0.01" min="0.01"' }], ['note', 'text', { full: 1 }]];
  m.innerHTML = `<div class="top"><div><h1>${t('adjustments')}</h1><p>${esc(cn(co))} · ${esc(A.monthName(month))}</p>${coPicker()}</div><div class="tools">${monthInput('aMonth')}<button class="btn" id="bulk" type="button">${t('bulk')}</button><button class="btn pri" id="addAdj" type="button">+ ${t('add')}</button></div></div>` +
    table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('kind_adj'), f: r => `<span class="pill ${r.kind === 'addition' ? 'ok' : 'bad'}">${t(r.kind)}</span>` }, { h: t('category'), f: r => esc(t(r.category)) }, { h: t('amount'), r: 1, f: r => money(r.amount) }, { h: t('note'), f: r => esc((r.note || '').replace(/^auto:\S+ [0-9a-f-]+$/, '')) }, { h: '', f: r => r.payroll_run_id ? `<span class="pill info">${t('in_payroll')}</span>` : `<button class="btn small danger" type="button" data-da="${r.id}">${t('delete')}</button>` }], rows);
  $('#aMonth').onchange = e => { payMonth = e.target.value; route(); };
  $('#addAdj').onclick = () => modal(t('adjustments'), `<div class="grid">${fields(AS)}</div>`, async f => { await q(sb.from('payroll_adjustments').insert({ ...readForm(f, AS), company_id: co, month })); toast(t('saved')); route(); });
  $$('[data-da]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('payroll_adjustments').delete().eq('id', b.dataset.da)); route(); } catch (e) { fail(e); } });
  $('#bulk').onclick = () => { const f = modal(t('bulk'), `<p class="mut">${t('bulkHint')}</p><div class="grid">${fields([['file', 'file', { req: 1, accept: '.csv,text/csv' }]])}</div><button class="btn small" type="button" id="tpl">${t('download')} template</button>`, async f => {
    const text = await f.elements.file.files[0].text(); const rows = A.parseCSV(text.replace(/^﻿/, '')); const head = rows.shift().map(h => h.trim().toLowerCase());
    const ix = k => head.indexOf(k); const out = [], bad = [];
    rows.forEach((r, i) => { const code = r[ix('employee_code')]?.trim(); const p = A.S.people.find(x => (x.employments || []).some(e => e.company_id === co && e.employee_code === code)); const kind = (r[ix('kind')] || '').trim(); const amt = Number(r[ix('amount')]);
      if (!p || !['addition', 'deduction'].includes(kind) || !(amt > 0)) bad.push(i + 2); else out.push({ person_id: p.id, company_id: co, month, kind, category: (r[ix('category')] || 'other').trim() || 'other', amount: amt, note: r[ix('note')] || null }); });
    if (bad.length) throw new Error((A.lang === 'ar' ? 'صفوف تحتوي على أخطاء: ' : 'Invalid rows: ') + bad.join(', '));
    await q(sb.from('payroll_adjustments').insert(out)); toast(`${t('saved')} · ${out.length}`); route(); });
    $('#tpl').onclick = () => downloadText('adjustments-template.csv', 'employee_code,kind,category,amount,note\nD001,addition,commission,1500,December sales\nD002,deduction,penalty,200,late reports\n', 'text/csv'); };
};

/* ---------- loans ---------- */
views.loans = async m => {
  let st = 'requested';
  const rows = (await q(sb.from('loans').select('*').order('created_at', { ascending: false }))).filter(r => inFilter(r.company_id));
  const LS = [['person_id', 'select', { req: 1, label: t('employee'), opts: personOpts(S.filter) }], ['kind', 'select', { blank: false, opts: opt(['advance', 'loan']) }], ['total', 'number', { req: 1, label: t('amount'), attrs: ' step="0.01" min="1"' }], ['installments', 'number', { req: 1, def: 1, attrs: ' min="1" max="60"' }], ['start_month', 'month', { req: 1, def: today().slice(0, 7) }], ['reason', 'text', { full: 1 }]];
  m.innerHTML = `<div class="top"><h1>${t('loans')}</h1><div class="tools"><div class="seg" id="lnSeg"></div><button class="btn pri" id="addLn" type="button">+ ${t('add')}</button></div></div><div id="lnList"></div>`;
  const draw = () => { $('#lnList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('type'), f: r => esc(t(r.kind)) }, { h: t('amount'), r: 1, f: r => money(r.total) }, { h: t('installments'), r: 1, f: r => r.installments }, { h: t('installment'), r: 1, f: r => money(r.total / r.installments) }, { h: t('start_month'), f: r => `<span class="n">${esc(r.start_month.slice(0, 7))}</span>` }, { h: t('reason'), f: r => esc(r.reason || '') }, { h: t('status'), f: r => pill(r.status) }, { h: '', f: r => r.status === 'requested' ? `<div class="list"><button class="btn small ok" type="button" data-ls="${r.id}|active">${t('approve')}</button><button class="btn small danger" type="button" data-ls="${r.id}|rejected">${t('reject')}</button></div>` : r.status === 'active' ? `<button class="btn small" type="button" data-ls="${r.id}|closed">${t('closed')}</button>` : '' }], rows.filter(r => st === 'all' || r.status === st));
    $$('[data-ls]', m).forEach(b => b.onclick = async () => { const [id, s] = b.dataset.ls.split('|'); try { await q(sb.from('loans').update({ status: s, decided_by: S.user.id }).eq('id', id)); A.refreshCounts(); route(); } catch (e) { fail(e); } }); };
  seg($('#lnSeg'), [['requested', t('requested')], ['active', t('active')], ['closed', t('closed')], ['all', t('all')]], st, v => { st = v; draw(); }); draw();
  $('#addLn').onclick = () => modal(t('loans'), `<div class="grid">${fields(LS)}</div>`, async f => { const o = readForm(f, LS); const p = personById(o.person_id); const co = (p.employments.find(e => e.is_sponsor) || p.employments[0]).company_id; await q(sb.from('loans').insert({ ...o, start_month: o.start_month + '-01', company_id: co, status: 'active' })); toast(t('saved')); route(); });
};

/* ---------- expenses ---------- */
A.expenseSpec = () => [['category', 'select', { req: 1, blank: false, opts: opt(['fuel', 'mileage', 'travel', 'meals', 'visa', 'phone', 'supplies', 'other']) }], ['spend_date', 'date', { req: 1, def: today() }], ['amount', 'number', { req: 1, attrs: ' step="0.01" min="0.01"' }], ['description', 'text', { full: 1 }], ['file', 'file', { label: t('receipt') }]];
views.expenses = async m => {
  let st = 'pending';
  const rows = (await q(sb.from('expense_claims').select('*').order('created_at', { ascending: false }))).filter(r => inFilter(r.company_id));
  m.innerHTML = `<div class="top"><h1>${t('expenses')}</h1><div class="seg" id="exSeg"></div></div><div id="exList"></div>`;
  const draw = () => { $('#exList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('category'), f: r => esc(t(r.category)) }, { h: t('spend_date'), f: r => `<span class="n">${esc(r.spend_date)}</span>` }, { h: t('amount'), r: 1, f: r => money(r.amount) }, { h: t('description'), f: r => `${esc(r.description || '')}${r.receipt_path ? ` <button class="btn link small" type="button" data-rc="${esc(r.receipt_path)}">📎 ${t('receipt')}</button>` : ''}` }, { h: t('status'), f: r => pill(r.status) }, { h: '', f: r => r.status === 'pending' ? `<div class="list"><button class="btn small ok" type="button" data-es="${r.id}|approved">${t('approve')}</button><button class="btn small danger" type="button" data-es="${r.id}|rejected">${t('reject')}</button></div>` : '' }], rows.filter(r => st === 'all' || r.status === st));
    $$('[data-rc]', m).forEach(b => b.onclick = () => A.openFile(b.dataset.rc));
    $$('[data-es]', m).forEach(b => b.onclick = async () => { const [id, s] = b.dataset.es.split('|'); try { await q(sb.from('expense_claims').update({ status: s, decided_by: S.user.id, decided_at: new Date().toISOString() }).eq('id', id)); A.refreshCounts(); route(); } catch (e) { fail(e); } }); };
  seg($('#exSeg'), [['pending', t('pending')], ['approved', t('approved')], ['in_payroll', t('in_payroll')], ['paid', t('paid')], ['rejected', t('rejected')], ['all', t('all')]], st, v => { st = v; draw(); }); draw();
};

/* ---------- transactions ---------- */
views.transactions = async m => {
  const runs = (await q(sb.from('payroll_runs').select('*').order('month', { ascending: false }))).filter(r => inFilter(r.company_id));
  m.innerHTML = `<div class="top"><div><h1>${t('transactions')}</h1></div></div><div class="stack">${runs.map(r => `<section class="card"><h2><span>${esc(A.monthName(r.month))} · ${esc(cn(r.company_id))}</span>${pill(r.status)}</h2><div class="list" style="justify-content:space-between"><span class="mut">${r.employees} ${t('members')} · ${t('net')} <b class="n" style="color:var(--ink)">AED ${money(r.total_net)}</b>${r.approved_at ? ` · ${t('approved')} ${esc(fmtD(r.approved_at))}` : ''}${r.paid_at ? ` · ${t('paid')} ${esc(fmtD(r.paid_at))}` : ''}</span><span class="list"><button class="btn small" type="button" data-open="${r.id}">${t('view')}</button><button class="btn small" type="button" data-sif="${r.id}">${t('wpsFile')}</button></span></div></section>`).join('') || `<div class="empty">${t('none')}</div>`}</div>`;
  $$('[data-open]', m).forEach(b => b.onclick = () => { const r = runs.find(x => x.id === b.dataset.open); payMonth = r.month.slice(0, 7); if (!S.filter || S.filter !== r.company_id) { S.filter = r.company_id; $('#coFilter').value = r.company_id; } location.hash = 'payroll'; });
  $$('[data-sif]', m).forEach(b => b.onclick = async () => { const r = runs.find(x => x.id === b.dataset.sif); const lines = await q(sb.from('payroll_lines').select('*').eq('run_id', r.id)); A.downloadSIF(coById(r.company_id), r, lines); });
};

/* ---------- person: salary & end of service ---------- */
A.personTabs.salary = async (b, { id, emps }) => {
  const rows = await q(sb.from('salary_structures').select('*').eq('person_id', id).order('effective_from', { ascending: false }));
  const cos = emps.filter(e => isHR(e.company_id)).map(e => coById(e.company_id));
  const SS = [['company_id', 'select', { req: 1, blank: false, opts: coOpts(cos) }], ['effective_from', 'date', { req: 1, def: today().slice(0, 7) + '-01' }], ['basic', 'number', { req: 1, attrs: ' step="0.01" min="0"' }], ['housing', 'number', { def: 0, attrs: ' step="0.01" min="0"' }], ['transport', 'number', { def: 0, attrs: ' step="0.01" min="0"' }], ['other', 'number', { def: 0, label: t('other_allow'), attrs: ' step="0.01" min="0"' }], ['payment_method', 'select', { blank: false, opts: opt(['wps', 'exchange', 'cash', 'cheque']) }], ['bank_name', 'text'], ['iban', 'text', { ltr: 1, attrs: ' placeholder="AE07 0331 2345 6789 0123 456"' }], ['routing_code', 'text', { ltr: 1, attrs: ' maxlength="9"' }]];
  const sponsor = emps.find(e => e.is_sponsor);
  const cur = rows[0];
  b.innerHTML = `<div class="tools" style="justify-content:space-between;margin-bottom:10px"><span class="mut small">${A.lang === 'ar' ? 'يُصرف الراتب من الشركة الكفيلة' : 'Salary is paid by the sponsoring company'}: <b>${esc(cn(sponsor?.company_id))}</b></span><button class="btn pri" id="addSal" type="button">+ ${t('salary')}</button></div>
  ${cur ? `<div class="kpis"><div class="kpi key"><span>${t('total')} (AED)</span><b class="n">${money(Number(cur.basic) + Number(cur.housing) + Number(cur.transport) + Number(cur.other))}</b></div><div class="kpi"><span>${t('basic')}</span><b class="n">${money(cur.basic)}</b></div><div class="kpi"><span>${t('housing')}</span><b class="n">${money(cur.housing)}</b></div><div class="kpi"><span>${t('transport')}</span><b class="n">${money(cur.transport)}</b></div></div>` : ''}` +
    table([{ h: t('effective_from'), f: r => `<span class="n">${esc(r.effective_from)}</span>` }, { h: t('company'), f: r => esc(coById(r.company_id)?.code) }, { h: t('basic'), r: 1, f: r => money(r.basic) }, { h: t('housing'), r: 1, f: r => money(r.housing) }, { h: t('transport'), r: 1, f: r => money(r.transport) }, { h: t('other_allow'), r: 1, f: r => money(r.other) }, { h: t('payment_method'), f: r => esc(t(r.payment_method)) }, { h: t('iban'), f: r => `<span class="n" dir="ltr">${esc(r.iban || '—')}</span>` }, { h: '', f: r => `<button class="btn small" type="button" data-es="${r.id}">${t('edit')}</button>` }], rows, { empty: t('noSalary') });
  const open = r => modal(t('salary'), `<div class="grid">${fields(SS, r || { company_id: sponsor?.company_id, ...(cur ? { payment_method: cur.payment_method, bank_name: cur.bank_name, iban: cur.iban, routing_code: cur.routing_code } : {}) })}</div>`, async f => { const o = readForm(f, SS); if (r) await q(sb.from('salary_structures').update(o).eq('id', r.id)); else await q(sb.from('salary_structures').insert({ ...o, person_id: id })); toast(t('saved')); route(); });
  $('#addSal').onclick = () => open(); $$('[data-es]', b).forEach(x => x.onclick = () => open(rows.find(r => r.id === x.dataset.es)));
};
A.personTabs.eos = (b, { emps }) => {
  const mine = emps.filter(e => isHR(e.company_id));
  const ES = [['employment', 'select', { req: 1, blank: false, label: t('company'), opts: mine.map(e => [e.id, cn(e.company_id)]) }], ['end_date', 'date', { req: 1, def: today() }], ['end_reason', 'select', { blank: false, opts: [['resignation', A.lang === 'ar' ? 'استقالة' : 'Resignation'], ['termination', A.lang === 'ar' ? 'إنهاء خدمة' : 'Termination'], ['contract_end', A.lang === 'ar' ? 'انتهاء العقد' : 'End of contract'], ['other', t('other')]] }]];
  b.innerHTML = `<div class="cols"><form class="card" id="eosF"><h2>${t('calcEos')}</h2><div class="grid">${fields(ES)}</div><div class="tools" style="justify-content:flex-end;margin-top:12px"><button class="btn pri" type="submit">${t('calcEos')}</button></div><p class="mut small">${t('eosNote')}</p></form><div id="eosR"></div></div>`;
  $('#eosF').addEventListener('submit', async e => { e.preventDefault(); const o = readForm(e.target, ES); try { const r = await q(sb.rpc('calc_end_of_service', { p_employment: o.employment, p_end: o.end_date })); const net = Number(r.total) - Number(r.loans_outstanding);
    $('#eosR').innerHTML = `<section class="card"><h2>${t('eos')}</h2><table>${[['service_years', r.service_years + ' (' + r.service_days + ' ' + t('days') + ')'], ['basic', money(r.basic)], ['gratuity', money(r.gratuity)], ['leave_pay', money(r.leave_pay) + ' (' + r.leave_days + ' ' + t('days') + ')'], ['final_month_pay', money(r.final_month_pay)], ['loans_outstanding', '− ' + money(r.loans_outstanding)]].map(([k, v]) => `<tr><td>${t(k)}</td><td class="r n">${esc(v)}</td></tr>`).join('')}<tr><td><b>${t('total')} (AED)</b></td><td class="r n"><b style="font-size:22px">${money(net)}</b></td></tr></table><div class="tools" style="justify-content:flex-end;margin-top:12px"><button class="btn danger" id="fin" type="button">${t('finalizeExit')}</button></div></section>`;
    $('#fin').onclick = async () => { if (!await confirmBox(t('finalizeExit') + ' — ' + o.end_date, t('finalizeExit'))) return; try { await q(sb.rpc('finalize_exit', { p_employment: o.employment, p_end: o.end_date, p_reason: o.end_reason })); toast(t('done')); A.reload(true); } catch (x) { fail(x); } }; } catch (x) { fail(x); } });
};
})();
