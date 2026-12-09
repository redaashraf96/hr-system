/* HR System — views: time off, calendar, shifts, attendance, exceptions */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, parseD, ymd, fmtD, fmtT, money, pill, pn, coById, cn, isHR, anyHR, hrCos, inFilter, fields, readForm, modal, confirmBox, personOpts, coOpts, views, route, seg, table, ltName } = A;

/* ---------- leave ---------- */
A.leaveSpec = (personId) => [
  ...(personId ? [] : [['person_id', 'select', { req: 1, label: t('employee'), opts: personOpts(S.filter) }]]),
  ['leave_type', 'select', { req: 1, blank: false, opts: S.leaveTypes.filter(l => l.is_active).map(l => [l.code, L(l.name_ar, l.name_en)]) }],
  ['start_date', 'date', { req: 1, def: today() }], ['end_date', 'date', { req: 1, def: today(), label: t('to') }], ['reason', 'textarea'], ['file', 'file', { label: t('attachment') }]];
A.newLeave = (personId, after) => {
  const spec = A.leaveSpec(personId);
  modal(t('newLeave'), `<div class="grid">${fields(spec)}</div>`, async f => {
    const o = readForm(f, spec); const pid = personId || o.person_id; const file = f.elements.file.files[0];
    const row = { person_id: pid, leave_type: o.leave_type, start_date: o.start_date, end_date: o.end_date, reason: o.reason };
    if (file) row.attachment_path = await A.uploadFile(`people/${pid}`, file, 'leave');
    const r = await q(sb.from('leave_requests').insert(row).select().single());
    toast(`${t('saved')} · ${r.days} ${t('days')}`); A.refreshCounts(); after ? after() : route();
  });
};
const leaveCols = (actions) => [
  { h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a><div class="mut small">${esc(coById(r.company_id)?.code || '')}</div>` },
  { h: t('leave_type'), f: r => esc(ltName(r.leave_type)) },
  { h: t('from'), f: r => `<span class="n">${esc(r.start_date)}</span>` }, { h: t('to'), f: r => `<span class="n">${esc(r.end_date)}</span>` },
  { h: t('days'), r: 1, f: r => r.days },
  { h: t('reason'), f: r => `${esc(r.reason || '')}${r.attachment_path ? ` <button class="btn link small" type="button" data-att="${esc(r.attachment_path)}">📎</button>` : ''}${r.manager_note ? `<div class="mut small">↳ ${esc(r.manager_note)}</div>` : ''}${r.hr_note ? `<div class="mut small">↳ ${esc(r.hr_note)}</div>` : ''}` },
  { h: t('status'), f: r => pill(r.status) },
  ...(actions ? [{ h: '', f: actions }] : [])];
const bindLeave = (m) => {
  $$('[data-att]', m).forEach(b => b.onclick = () => A.openFile(b.dataset.att));
  $$('[data-dec]', m).forEach(b => b.onclick = () => { const [id, ok] = b.dataset.dec.split('|'); const f = modal(ok === '1' ? t('approve') : t('reject'), `<div class="grid">${fields([['note', 'textarea']])}</div>`, async f => { await q(sb.rpc('decide_leave', { p_id: id, p_approve: ok === '1', p_note: f.elements.note.value || null })); toast(t('done')); A.refreshCounts(); route(); }, { saveLabel: ok === '1' ? t('approve') : t('reject') }); });
  $$('[data-cancel]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('cancel') + '?', t('cancel'))) return; try { await q(sb.from('leave_requests').update({ status: 'cancelled' }).eq('id', b.dataset.cancel)); A.refreshCounts(); route(); } catch (e) { fail(e); } });
};
const canDecide = r => ['pending', 'manager_approved'].includes(r.status) && (isHR(r.company_id) || (r.status === 'pending' && r.manager_person_id === S.me.person_id));
views.leaveRequests = async m => {
  let st = 'open';
  const rows = (await q(sb.from('leave_requests').select('*').order('start_date', { ascending: false }).limit(500))).filter(r => inFilter(r.company_id));
  m.innerHTML = `<div class="top"><h1>${t('leaveRequests')}</h1><div class="tools"><div class="seg" id="lrSeg"></div>${anyHR() ? `<button class="btn pri" id="newL" type="button">+ ${t('newLeave')}</button>` : ''}</div></div><div id="lrList"></div>`;
  const draw = () => { $('#lrList').innerHTML = table(leaveCols(r => canDecide(r) ? `<div class="list"><button class="btn small ok" type="button" data-dec="${r.id}|1">${t('approve')}</button><button class="btn small danger" type="button" data-dec="${r.id}|0">${t('reject')}</button></div>` : (r.status === 'approved' && isHR(r.company_id) ? `<button class="btn small" type="button" data-cancel="${r.id}">${t('cancel')}</button>` : '')), rows.filter(r => st === 'all' || (st === 'open' ? ['pending', 'manager_approved'].includes(r.status) : r.status === st)), { empty: t('noRequests') }); bindLeave(m); };
  seg($('#lrSeg'), [['open', t('pending')], ['approved', t('approved')], ['rejected', t('rejected')], ['all', t('all')]], st, v => { st = v; draw(); }); draw();
  $('#newL')?.addEventListener('click', () => A.newLeave(null));
};
A.personTabs.leaveRequests = async (b, { id, canEdit }) => {
  const [bal, rows] = await Promise.all([q(sb.rpc('my_leave_balances', { p_person: id })), q(sb.from('leave_requests').select('*').eq('person_id', id).order('start_date', { ascending: false }))]);
  b.innerHTML = `${A.balanceCards(bal)}<div class="tools" style="justify-content:flex-end;margin:14px 0 10px">${canEdit ? `<button class="btn" id="adjB" type="button">${t('balance')} ±</button>` : ''}<button class="btn pri" id="newPL" type="button">+ ${t('newLeave')}</button></div>` + table(leaveCols(r => canDecide(r) ? `<div class="list"><button class="btn small ok" type="button" data-dec="${r.id}|1">${t('approve')}</button><button class="btn small danger" type="button" data-dec="${r.id}|0">${t('reject')}</button></div>` : ''), rows, { empty: t('noRequests') });
  bindLeave(b); $('#newPL').onclick = () => A.newLeave(id);
  $('#adjB')?.addEventListener('click', () => { const AS = [['leave_type', 'select', { req: 1, blank: false, opts: S.leaveTypes.map(l => [l.code, L(l.name_ar, l.name_en)]) }], ['days', 'number', { req: 1, attrs: ' step="0.5"', label: t('days') + ' (+/−)' }], ['note', 'text']]; modal(t('balance'), `<div class="grid">${fields(AS)}</div>`, async f => { const o = readForm(f, AS); await q(sb.from('leave_adjustments').insert({ ...o, person_id: id, company_id: A.S.people.find(p => p.id === id)?.employments.find(e => e.is_sponsor)?.company_id || A.S.people.find(p => p.id === id)?.employments[0]?.company_id })); toast(t('saved')); route(); }); });
};
A.balanceCards = bal => `<div class="kpis">${bal.filter(x => x.accrued > 0 || x.taken > 0 || x.adjusted != 0).map((x, i) => `<div class="kpi${i === 0 ? ' key' : ''}"><span>${esc(L(x.name_ar, x.name_en))}</span><b>${Number(x.balance)}</b><span class="small">${t('accrued')} ${Number(x.accrued)} · ${t('taken')} ${Number(x.taken)}${Number(x.pending) ? ` · ${t('pending')} ${Number(x.pending)}` : ''}</span></div>`).join('')}</div>`;

/* ---------- calendar ---------- */
let calMonth = today().slice(0, 7);
views.calendar = async m => {
  const first = calMonth + '-01', d0 = parseD(first), last = ymd(new Date(d0.getFullYear(), d0.getMonth() + 1, 0));
  const [rows, hol] = await Promise.all([q(sb.from('leave_requests').select('*').in('status', ['approved', 'manager_approved', 'pending']).lte('start_date', last).gte('end_date', first)), q(sb.from('public_holidays').select('*').gte('day', first).lte('day', last))]);
  const lv = rows.filter(r => inFilter(r.company_id));
  const startPad = d0.getDay(), nDays = Number(last.slice(8));
  const wd = [0, 1, 2, 3, 4, 5, 6].map(i => new Date(2024, 0, 7 + i).toLocaleDateString(A.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' }));
  let cells = '';
  for (let i = 0; i < startPad; i++) cells += '<div class="d off"></div>';
  for (let d = 1; d <= nDays; d++) { const ds = `${calMonth}-${String(d).padStart(2, '0')}`; const dow = new Date(d0.getFullYear(), d0.getMonth(), d).getDay(); const h = hol.find(x => x.day === ds);
    cells += `<div class="d${dow === 0 || dow === 6 ? ' off' : ''}"><span class="dn">${d}</span>${h ? `<span class="ev hol">${esc(L(h.name_ar, h.name_en))}</span>` : ''}${lv.filter(r => r.start_date <= ds && r.end_date >= ds).map(r => `<a class="ev" style="${r.status !== 'approved' ? 'opacity:.6;border:1px dashed currentColor' : ''}" href="#person-${r.person_id}" title="${esc(ltName(r.leave_type))}">${esc(pn(r.person_id))}</a>`).join('')}</div>`; }
  m.innerHTML = `<div class="top"><h1>${t('calendar')}</h1><div class="tools"><button class="btn" id="cPrev" type="button">‹</button><b style="min-width:150px;text-align:center">${esc(A.monthName(first))}</b><button class="btn" id="cNext" type="button">›</button></div></div><div class="scroll"><div class="cal" style="min-width:720px">${wd.map(w => `<div class="h">${esc(w)}</div>`).join('')}${cells}</div></div>`;
  const mv = n => { const d = new Date(d0.getFullYear(), d0.getMonth() + n, 1); calMonth = ymd(d).slice(0, 7); route(); };
  $('#cPrev').onclick = () => mv(A.lang === 'ar' ? 1 : -1); $('#cNext').onclick = () => mv(A.lang === 'ar' ? -1 : 1);
};

/* ---------- shift scheduler ---------- */
let wkStart = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return ymd(d); })();
views.shifts = async m => {
  const co = A.S.filter || hrCos()[0]?.id; if (!co) { m.innerHTML = `<div class="empty">${t('noAccess')}</div>`; return; }
  const days = [...Array(7)].map((_, i) => addDays(wkStart, i));
  const [shifts, asg, offices, wk] = await Promise.all([q(sb.from('shifts').select('*').eq('company_id', co).order('start_time')), q(sb.from('shift_assignments').select('*').eq('company_id', co).gte('day', days[0]).lte('day', days[6])), q(sb.from('offices').select('id,name').eq('company_id', co)), A.loadWeekends(days[0])]);
  const ppl = A.S.people.filter(p => (p.employments || []).some(e => e.company_id === co && e.status !== 'terminated'));
  const shById = id => shifts.find(s => s.id === id);
  m.innerHTML = `<div class="top"><div><h1>${t('shifts')}</h1><p>${esc(cn(co))}${A.S.filter ? '' : ' · ' + (A.lang === 'ar' ? 'اختر شركة من الأعلى لتغييرها' : 'pick a company at the top to switch')}</p></div><div class="tools"><button class="btn" id="wPrev" type="button">‹</button><b class="n">${esc(days[0])} → ${esc(days[6])}</b><button class="btn" id="wNext" type="button">›</button><button class="btn" id="copyW" type="button">${t('copyWeek')}</button><button class="btn pri" id="pubW" type="button">${t('publish')}</button></div></div>
  ${shifts.length ? `<div class="list" style="margin-bottom:10px">${shifts.map(s => `<span class="pill" style="background:${esc(s.color)};color:#12161c">${esc(s.name)} <span class="n">${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}</span></span>`).join('')}</div>` : `<div class="empty" style="margin-bottom:10px">${A.lang === 'ar' ? 'لا توجد ورديات. أضفها من الإعدادات العامة ← الورديات.' : 'No shifts yet. Add them in Configuration → Shifts.'} <a href="#config">${t('config')}</a></div>`}
  <div class="tbl scroll"><table class="sched"><thead><tr><th>${t('employee')}</th>${days.map(d => `<th>${esc(parseD(d).toLocaleDateString(A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric' }))}</th>`).join('')}</tr></thead><tbody>${ppl.map(p => `<tr><td><b>${esc(A.pname(p))}</b></td>${days.map(d => { const a = asg.find(x => x.person_id === p.id && x.day === d); const s = a && shById(a.shift_id); return `<td><button type="button" class="cell${a ? (s ? ' has' : ' offd') : ''}" style="${s ? `background:${esc(s.color)}` : ''}" data-cell="${p.id}|${d}">${a ? (s ? `${a.mode === 'home' ? '🏠 ' : ''}${esc(s.name)}<br><span class="n">${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}</span>${a.published ? '' : ' •'}` : t('dayOff')) : ((wk[p.id]?.weekend_days || []).includes(parseD(d).getDay()) ? `<span class="mut small">${t('dayOff')}</span>` : '')}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="mut small">• ${A.lang === 'ar' ? 'غير منشور بعد' : 'not published yet'}</p>`;
  const mv = n => { wkStart = addDays(wkStart, 7 * n); route(); };
  $('#wPrev').onclick = () => mv(A.lang === 'ar' ? 1 : -1); $('#wNext').onclick = () => mv(A.lang === 'ar' ? -1 : 1);
  $$('[data-cell]', m).forEach(b => b.onclick = () => { const [pid, d] = b.dataset.cell.split('|'); const a = asg.find(x => x.person_id === pid && x.day === d); const SS = [['shift_id', 'select', { label: t('shift'), opts: [['off', t('dayOff')], ...shifts.map(s => [s.id, `${s.name} ${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`])] }], ['mode', 'select', { blank: false, label: t('mode'), opts: [['office', t('office')], ['home', t('home')]] }], ['office_id', 'select', { opts: offices.map(o => [o.id, o.name]) }], ['repeat', 'check', { label: A.lang === 'ar' ? 'طبّق على باقي أيام الأسبوع' : 'Apply to the rest of the week' }]];
    modal(`${A.pname(A.personById(pid))} · ${d}`, `<div class="grid">${fields(SS, a ? { shift_id: a.shift_id || 'off', office_id: a.office_id, mode: a.mode } : {})}</div>`, async f => { const o = readForm(f, SS); const target = o.repeat ? days.filter(x => x >= d) : [d];
      if (!o.shift_id) { await q(sb.from('shift_assignments').delete().eq('person_id', pid).in('day', target)); }
      else await q(sb.from('shift_assignments').upsert(target.map(day => ({ person_id: pid, company_id: co, day, shift_id: o.shift_id === 'off' ? null : o.shift_id, office_id: o.office_id, mode: o.mode || 'office', published: false })), { onConflict: 'person_id,day' }));
      toast(t('saved')); route(); }, { extra: a ? `<button type="button" class="btn danger" id="clrC">${t('delete')}</button>` : '' });
    $('#clrC')?.addEventListener('click', async () => { await q(sb.from('shift_assignments').delete().eq('id', a.id)); document.querySelector('.modal')?.remove(); route(); }); });
  $('#copyW').onclick = async () => { try { const prev = await q(sb.from('shift_assignments').select('*').eq('company_id', co).gte('day', addDays(days[0], -7)).lte('day', addDays(days[6], -7))); if (!prev.length) return toast(t('none')); await q(sb.from('shift_assignments').upsert(prev.map(a => ({ person_id: a.person_id, company_id: co, day: addDays(a.day, 7), shift_id: a.shift_id, office_id: a.office_id, mode: a.mode, published: false })), { onConflict: 'person_id,day' })); toast(t('saved')); route(); } catch (e) { fail(e); } };
  $('#pubW').onclick = async () => { try { await q(sb.from('shift_assignments').update({ published: true }).eq('company_id', co).gte('day', days[0]).lte('day', days[6])); toast(t('done')); route(); } catch (e) { fail(e); } };
};

/* ---------- attendance report ---------- */
let attMode = 'daily', attDay = addDays(today(), 0), attFrom = today().slice(0, 7) + '-01', attTo = today();
views.attendance = async m => {
  const cos = A.S.companies.filter(c => inFilter(c.id) && (isHR(c.id) || A.isMgr()));
  const ppl = A.S.people.filter(p => (p.employments || []).some(e => inFilter(e.company_id) && e.status !== 'terminated' && (isHR(e.company_id) || e.manager_person_id === S.me.person_id)));
  m.innerHTML = `<div class="top"><h1>${t('attendance')}</h1><div class="tools"><div class="seg" id="aSeg"></div><span id="aDates" class="tools"></span><button class="btn" id="aDl" type="button">${t('download')}</button></div></div><div id="aBody"></div>`;
  const dates = () => { $('#aDates').innerHTML = attMode === 'daily' ? `<label class="fld"><input type="date" id="aDay" value="${attDay}"></label>` : `<label class="fld"><input type="date" id="aFrom" value="${attFrom}"></label><label class="fld"><input type="date" id="aTo" value="${attTo}"></label>`; $$('#aDates input').forEach(i => i.onchange = () => { if (i.id === 'aDay') attDay = i.value; if (i.id === 'aFrom') attFrom = i.value; if (i.id === 'aTo') attTo = i.value; draw(); }); };
  let last = [];
  const draw = async () => {
    const from = attMode === 'daily' ? attDay : attFrom, to = attMode === 'daily' ? attDay : attTo;
    const [att, lv, ws, asg, wk] = await Promise.all([q(sb.from('attendance').select('*').gte('day', from).lte('day', to)), q(sb.from('leave_requests').select('person_id,start_date,end_date,leave_type').eq('status', 'approved').lte('start_date', to).gte('end_date', from)), q(sb.from('work_schedules').select('*')), q(sb.from('shift_assignments').select('*, shift:shifts(name,start_time,end_time)').gte('day', from).lte('day', to)), A.loadWeekends(from)]);
    if (attMode === 'daily') {
      const dow = parseD(attDay).getDay();
      last = ppl.map(p => { const co = (p.employments.find(e => e.is_sponsor) || p.employments[0]).company_id; const w = ws.find(x => x.company_id === co) || {}; const a = att.find(x => x.person_id === p.id); const l = lv.find(x => x.person_id === p.id); const s = asg.find(x => x.person_id === p.id);
        const sched = s ? (s.shift ? `${s.shift.start_time.slice(0, 5)}–${s.shift.end_time.slice(0, 5)}` : t('dayOff')) : ((wk[p.id]?.weekend_days || w.weekend_days || [0, 6]).includes(dow) ? t('dayOff') : `${(w.start_time || '').slice(0, 5)}–${(w.end_time || '').slice(0, 5)}`);
        const hrs = a?.check_in && a?.check_out ? ((new Date(a.check_out) - new Date(a.check_in)) / 36e5).toFixed(1) : '';
        const stt = l ? 'onLeave' : a?.check_in ? 'present' : sched === t('dayOff') ? 'dayOff' : 'absent';
        return { p, co, a, sched, hrs, stt }; });
      $('#aBody').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.p.id}">${esc(A.pname(r.p))}</a><div class="mut small">${esc(coById(r.co)?.code)}</div>` }, { h: t('shift'), f: r => `<span class="n">${esc(r.sched)}</span>` }, { h: t('status'), f: r => `<span class="pill ${r.stt === 'present' ? 'ok' : r.stt === 'absent' ? 'bad' : r.stt === 'onLeave' ? 'info' : ''}">${t(r.stt)}</span>` }, { h: t('checkIn'), f: r => `<span class="n">${fmtT(r.a?.check_in)}</span>${r.a?.check_in ? ` <span class="mut small">${esc(t(r.a.mode || 'office'))}</span>` : ''}<div>${A.flagPills ? A.flagPills(r.a?.flags) : ''}</div>` }, { h: t('checkOut'), f: r => `<span class="n">${fmtT(r.a?.check_out)}</span>` }, { h: t('hours'), r: 1, f: r => r.hrs }, { h: '', f: r => isHR(r.co) ? `<button class="btn small" type="button" data-ea="${r.p.id}">${t('edit')}</button>` : '' }], last);
      $$('[data-ea]', m).forEach(b => b.onclick = () => { const r = last.find(x => x.p.id === b.dataset.ea); const tm = s => s ? new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }) : ''; const ES = [['check_in', 'time'], ['check_out', 'time'], ['note', 'text']];
        modal(`${t('edit_att')} · ${A.pname(r.p)} · ${attDay}`, `<div class="grid">${fields(ES, { check_in: tm(r.a?.check_in), check_out: tm(r.a?.check_out), note: r.a?.note })}</div>`, async f => { const o = readForm(f, ES); const iso = v => v ? new Date(`${attDay}T${v}:00+04:00`).toISOString() : null; await q(sb.from('attendance').upsert({ person_id: r.p.id, company_id: r.co, day: attDay, check_in: iso(o.check_in), check_out: iso(o.check_out), note: o.note, source: 'manual', edited_by: S.user.id }, { onConflict: 'person_id,day' })); toast(t('saved')); draw(); }); });
    } else {
      last = ppl.map(p => { const mine = att.filter(a => a.person_id === p.id); const hrs = mine.reduce((s, a) => s + (a.check_in && a.check_out ? (new Date(a.check_out) - new Date(a.check_in)) / 36e5 : 0), 0); const lvDays = lv.filter(x => x.person_id === p.id).length; return { p, present: mine.filter(a => a.check_in).length, hrs: hrs.toFixed(1), lvDays }; });
      $('#aBody').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.p.id}">${esc(A.pname(r.p))}</a>` }, { h: t('present'), r: 1, f: r => r.present }, { h: t('onLeave'), r: 1, f: r => r.lvDays }, { h: t('hours'), r: 1, f: r => r.hrs }], last);
    }
  };
  seg($('#aSeg'), [['daily', t('daily')], ['range', t('range')]], attMode, v => { attMode = v; dates(); draw(); }); dates(); await draw();
  $('#aDl').onclick = () => A.downloadText(`attendance-${attMode === 'daily' ? attDay : attFrom + '_' + attTo}.csv`, '﻿' + (attMode === 'daily' ? [A.csvRow(['name', 'company', 'schedule', 'status', 'in', 'out', 'hours'])].concat(last.map(r => A.csvRow([A.pname(r.p), coById(r.co)?.code, r.sched, r.stt, fmtT(r.a?.check_in), fmtT(r.a?.check_out), r.hrs]))) : [A.csvRow(['name', 'present_days', 'leave_requests', 'hours'])].concat(last.map(r => A.csvRow([A.pname(r.p), r.present, r.lvDays, r.hrs])))).join('\n'), 'text/csv');
};
A.personTabs.attendance = async (b, { id }) => {
  const rows = await q(sb.from('attendance').select('*').eq('person_id', id).order('day', { ascending: false }).limit(60));
  b.innerHTML = table([{ h: t('date'), f: a => `<span class="n">${esc(a.day)}</span>` }, { h: t('checkIn'), f: a => `<span class="n">${fmtT(a.check_in)}</span>` }, { h: t('checkOut'), f: a => `<span class="n">${fmtT(a.check_out)}</span>` }, { h: t('hours'), r: 1, f: a => a.check_in && a.check_out ? ((new Date(a.check_out) - new Date(a.check_in)) / 36e5).toFixed(1) : '' }, { h: t('note'), f: a => esc(a.note || (a.source !== 'mobile' ? a.source : '')) }], rows);
};

/* ---------- time & pay adjustments (attendance exceptions) ---------- */
let exSt = 'pending';
views.exceptions = async m => {
  const rows = (await q(sb.from('attendance_exceptions').select('*').order('day', { ascending: false }).limit(500))).filter(r => inFilter(r.company_id));
  m.innerHTML = `<div class="top"><div><h1>${t('exceptions')}</h1><p>${A.lang === 'ar' ? 'التأخير والغياب والخروج المبكر والعمل الإضافي. حوّل كل بند إلى الرواتب أو الإجازات أو ارفضه.' : 'Late, absent, early leave and overtime. Send each to payroll, to time off, or reject it.'}</p></div><div class="tools"><div class="seg" id="xSeg"></div><button class="btn pri" id="genX" type="button">${t('generate')}</button></div></div><div class="list" id="qf" style="margin-bottom:10px"></div><div id="xList"></div>`;
  let kind = '';
  const draw = () => { const vis = rows.filter(r => (exSt === 'all' || r.status === exSt) && (!kind || r.kind === kind));
    $('#qf').innerHTML = ['late', 'early', 'absent', 'overtime'].map(k => `<button type="button" class="btn small${kind === k ? ' pri' : ''}" data-k="${k}">${t(k)} (${rows.filter(r => r.kind === k && (exSt === 'all' || r.status === exSt)).length})</button>`).join('');
    $$('[data-k]', m).forEach(b => b.onclick = () => { kind = kind === b.dataset.k ? '' : b.dataset.k; draw(); });
    $('#xList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('date'), f: r => `<span class="n">${esc(r.day)}</span>` }, { h: t('type'), f: r => `<span class="pill ${r.kind === 'overtime' ? 'ok' : r.kind === 'absent' ? 'bad' : 'warn'}">${t(r.kind)}</span>` }, { h: t('minutes'), r: 1, f: r => r.minutes || '' }, { h: t('amount'), r: 1, f: r => money(r.amount) }, { h: t('status'), f: r => pill(r.status) },
      { h: '', f: r => r.status === 'pending' ? `<div class="list"><button class="btn small" type="button" data-x="${r.id}|to_payroll">${t('toPayroll')}</button>${r.kind !== 'overtime' ? `<button class="btn small" type="button" data-x="${r.id}|to_timeoff">${t('toTimeoff')}</button>` : ''}<button class="btn small danger" type="button" data-x="${r.id}|rejected">${t('reject')}</button></div>` : (['to_payroll', 'to_timeoff', 'rejected'].includes(r.status) && !r.payroll_run_id ? `<button class="btn small" type="button" data-x="${r.id}|pending">↺</button>` : '') }], vis);
    $$('[data-x]', m).forEach(b => b.onclick = async () => { const [id, st] = b.dataset.x.split('|'); const r = rows.find(x => x.id === id); try {
      if (st === 'to_timeoff') { const days = r.kind === 'absent' ? 1 : Math.round(r.minutes / 60 / 8 * 2) / 2 || 0.5; await q(sb.from('leave_adjustments').insert({ person_id: r.person_id, company_id: r.company_id, leave_type: 'annual', days: -days, note: `${r.kind} ${r.day}` })); }
      await q(sb.from('attendance_exceptions').update({ status: st, decided_by: S.user.id }).eq('id', id)); r.status = st; A.refreshCounts(); draw(); } catch (e) { fail(e); } }); };
  seg($('#xSeg'), [['pending', t('pending')], ['to_payroll', t('to_payroll')], ['to_timeoff', t('to_timeoff')], ['rejected', t('rejected')], ['all', t('all')]], exSt, v => { exSt = v; draw(); }); draw();
  $('#genX').onclick = () => { const GS = [['company_id', 'select', { req: 1, blank: false, opts: coOpts(A.filterCos()) }], ['from', 'date', { req: 1, def: today().slice(0, 7) + '-01' }], ['to', 'date', { req: 1, def: addDays(today(), -1) }]]; modal(t('generate'), `<div class="grid">${fields(GS)}</div><p class="mut small">${A.lang === 'ar' ? 'يقارن الحضور بمواعيد العمل أو الوردية، ويتجاهل الإجازات المعتمدة والعطلات وأيام الراحة.' : 'Compares attendance with the schedule or shift, skipping approved leave, holidays and days off.'}</p>`, async f => { const o = readForm(f, GS); const n = await q(sb.rpc('generate_attendance_exceptions', { p_company: o.company_id, p_from: o.from, p_to: o.to })); toast(`${t('done')} · ${n}`); A.refreshCounts(); route(); }); };
};
})();
