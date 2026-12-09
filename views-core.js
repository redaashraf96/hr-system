/* HR System — views: dashboard, company, people, performance, settings */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, daysLeft, money, fmtD, lvl, daysTxt, pill, opt, pname, pn, personById, cname, cn, coById, isSuper, isHR, anyHR, hrCos, isStaff, initials, dtName, inFilter, filterCos, fields, readForm, modal, confirmBox, personOpts, coOpts, views, route, reload, drawDocs, tabs, seg, table } = A;

/* ---------------- dashboard ---------------- */
views.dashboard = async m => {
  if (!isStaff()) return location.hash = 'myProfile';
  const in90 = addDays(today(), 365);
  const [exp, comp, alloc, lvToday, pend] = await Promise.all([
    q(sb.from('v_expiring_documents').select('*').order('days_left')),
    q(sb.from('v_profile_completion').select('person_id,completion_pct,missing_documents,missing_fields')),
    q(sb.from('v_allocation_issues').select('*')),
    q(sb.from('leave_requests').select('person_id,leave_type,end_date').eq('status', 'approved').lte('start_date', today()).gte('end_date', today())),
    q(sb.from('leave_requests').select('id', { count: 'exact' }).in('status', anyHR() ? ['pending', 'manager_approved'] : ['pending']))]);
  const all = await q(sb.from('person_documents').select('person_id,type_code,expiry_date').in('type_code', ['residence_visa', 'passport']).gte('expiry_date', today()).lte('expiry_date', in90));
  const ppl = S.people.filter(p => p.is_active && (p.employments || []).some(e => e.status !== 'terminated' && inFilter(e.company_id)));
  const ids = new Set(ppl.map(p => p.id));
  const ex = exp.filter(r => r.scope === 'company' ? inFilter(r.company_id) : ids.has(r.person_id));
  const cp = comp.filter(c => ids.has(c.person_id));
  const nInc = cp.filter(c => c.completion_pct < 100).length, nMissDocs = cp.filter(c => c.missing_documents.length).length;
  const nCrit = ex.filter(r => r.days_left <= 30).length;
  const strip = code => { const now = new Date(); const cells = []; for (let i = 0; i < 12; i++) { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; const n = all.filter(x => x.type_code === code && ids.has(x.person_id) && x.expiry_date.startsWith(key)).length; cells.push(`<div class="${n && i < 1 ? 'hot' : n && i < 3 ? 'warm' : ''}"><b>${n}</b>${esc(d.toLocaleDateString(A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'short' }))}</div>`); } return `<div class="months">${cells.join('')}</div>`; };
  const cel = []; const td = new Date();
  for (const p of ppl) { const md = s => { if (!s) return null; const d = new Date(td.getFullYear(), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))); if (d < new Date(td.getFullYear(), td.getMonth(), td.getDate())) d.setFullYear(d.getFullYear() + 1); const diff = Math.round((d - td) / 864e5); return diff <= 30 ? [diff, d] : null; };
    const b = md(p.date_of_birth); if (b) cel.push([b[0], p, 'birthday', b[1]]);
    const hd = (p.employments || []).map(e => e.hire_date).sort()[0]; const a = hd && hd.slice(0, 4) < String(td.getFullYear()) ? md(hd) : null; if (a) cel.push([a[0], p, 'anniversary', a[1]]); }
  cel.sort((a, b) => a[0] - b[0]);
  const me = personById(S.me.person_id);
  m.innerHTML = `<div class="top"><div><p>${t('welcome')}${me ? '، ' + esc(pname(me)) : ''}</p><h1>${t('dashboard')}</h1></div></div>
  <div class="kpis">
    <a class="kpi" href="#employees"><span>${t('members')}</span><b>${ids.size}</b></a>
    <a class="kpi key" href="#leaveRequests"><span>${t('pendingRequests')}</span><b>${pend.length ?? 0}</b></a>
    <a class="kpi" href="#employees"><span>${t('incomplete')}</span><b>${nInc}</b></a>
    <a class="kpi" href="#employees"><span>${t('missingDocs')}</span><b>${nMissDocs}</b></a>
    <div class="kpi"><span>${t('critical')}</span><b class="lv-critical">${nCrit}</b></div>
  </div>
  <div class="cols">
    <div class="stack">
      <section class="card"><h2>${t('residencyStrip')}</h2>${strip('residence_visa')}<h2 style="margin-top:18px">${t('passportStrip')}</h2>${strip('passport')}</section>
      <section class="card rows"><h2>${t('expiringBoard')}</h2>${ex.length ? ex.slice(0, 30).map(r => { const d = r.days_left, l = lvl(d), w = d < 0 ? 100 : Math.max(5, 100 - d / 90 * 100); const who = r.scope === 'company' ? cn(r.company_id) : pn(r.person_id) || r.person_name;
        return `<a class="r" href="${r.scope === 'company' ? '#companies' : '#person-' + r.person_id}"><span><b>${esc(who)}</b><small>${esc(L(r.type_name_ar, r.type_name_en))} · <span class="n">${esc(r.expiry_date)}</span></small></span><span class="bar2 lv-${l}"><i style="width:${w}%"></i></span><span class="n lv-${l}" style="text-align:end;font-weight:700;white-space:nowrap">${esc(daysTxt(d))}</span></a>`; }).join('') : `<div class="empty">${t('noExp')}</div>`}</section>
    </div>
    <div class="stack">
      <section class="card"><h2>${t('onLeaveToday')} <span class="pill">${lvToday.filter(x => ids.has(x.person_id)).length}</span></h2>${lvToday.filter(x => ids.has(x.person_id)).map(x => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><a href="#person-${x.person_id}">${esc(pn(x.person_id))}</a><span class="mut small">${esc(A.ltName(x.leave_type))} → ${esc(x.end_date)}</span></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section>
      <section class="card"><h2>${t('celebrations')}</h2>${cel.slice(0, 8).map(([d, p, k, dt]) => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><a href="#person-${p.id}">${esc(pname(p))}</a><span class="small">${esc(t(k))} · <span class="n">${dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span></span></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section>
      <section class="card"><h2>${t('byCompany')}</h2>${S.companies.filter(c => inFilter(c.id)).map(c => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(cname(c))}</span><b class="n">${S.people.filter(p => (p.employments || []).some(e => e.company_id === c.id && e.status !== 'terminated')).length}</b></div>`).join('')}</section>
      ${alloc.length ? `<section class="card"><h2>${t('allocIssues')}</h2>${alloc.map(a => `<div class="list" style="justify-content:space-between;padding:6px 0"><a href="#person-${a.person_id}">${esc(pn(a.person_id))}</a><b class="n lv-warning">${Number(a.total_pct)}%</b></div>`).join('')}</section>` : ''}
    </div>
  </div>`;
};

/* ---------------- companies ---------------- */
views.companies = async m => {
  const cos = filterCos();
  const [deps, offs, docs, ws] = await Promise.all([q(sb.from('departments').select('*').order('name_en')), q(sb.from('offices').select('*').order('name')), q(sb.from('company_documents').select('*').order('expiry_date')), q(sb.from('work_schedules').select('*'))]);
  const CS = [['name_en', 'text', { req: 1 }], ['name_ar', 'text'], ['emirate', 'text'], ['trade_license_no', 'text', { ltr: 1 }], ['trade_license_expiry', 'date'], ['mohre_establishment_no', 'text', { ltr: 1 }], ['establishment_card_no', 'text', { ltr: 1 }], ['establishment_card_expiry', 'date'], ['wps_bank_routing_code', 'text', { ltr: 1 }], ['wps_employer_ref', 'text', { ltr: 1 }]];
  const OS = [['name', 'text', { req: 1 }], ['emirate', 'text'], ['address', 'text'], ['latitude', 'number', { attrs: ' step="0.000001"' }], ['longitude', 'number', { attrs: ' step="0.000001"' }], ['geofence_radius_m', 'number', { def: 150 }], ['qr_mode', 'select', { blank: false, opts: [['off', t('qr_off')], ['flag', t('qr_flag')]] }]];
  m.innerHTML = `<div class="top"><h1>${t('companies')}</h1></div>${cos.map(c => `<section class="card" style="margin-bottom:16px"><h2>${esc(cname(c))} <span class="tools"><span class="pill n">${esc(c.code)}</span><button class="btn small" type="button" data-ec="${c.id}">${t('edit')}</button></span></h2>
  <dl class="dl">${CS.slice(3).map(([k]) => `<div><dt>${t(k)}</dt><dd class="n">${esc(c[k] || '—')}</dd></div>`).join('')}</dl>
  <div class="cols" style="margin-top:16px"><div><h3 style="font-size:15px;margin-bottom:8px">${t('departments')}</h3><div class="list">${deps.filter(d => d.company_id === c.id).map(d => `<span class="pill">${esc(L(d.name_ar, d.name_en))} <button class="btn link small" style="min-height:0;color:var(--red)" type="button" data-dd="${d.id}" aria-label="${t('delete')}">×</button></span>`).join('')}<button class="btn small" type="button" data-ad="${c.id}">+ ${t('add')}</button></div></div>
  <div><h3 style="font-size:15px;margin-bottom:8px">${t('offices')}</h3><div class="list">${offs.filter(o => o.company_id === c.id).map(o => `<span class="pill">${esc(o.name)}${o.latitude ? ' 📍' : ''} <button class="btn link small" style="min-height:0" type="button" data-eo="${o.id}">${t('edit')}</button></span>`).join('')}<button class="btn small" type="button" data-ao="${c.id}">+ ${t('add')}</button></div></div></div>
  <h3 style="font-size:15px;margin:18px 0 8px">${t('companyDocs')}</h3><div data-docs="${c.id}"></div></section>`).join('')}`;
  cos.forEach(c => drawDocs($(`[data-docs="${c.id}"]`, m), docs.filter(d => d.company_id === c.id), true, { company_id: c.id }));
  $$('[data-ec]', m).forEach(b => b.onclick = () => { const c = coById(b.dataset.ec); modal(t('companyInfo'), `<div class="grid">${fields(CS, c)}</div>`, async f => { await q(sb.from('companies').update(readForm(f, CS)).eq('id', c.id)); toast(t('saved')); reload(true); }); });
  $$('[data-ad]', m).forEach(b => b.onclick = () => { const DS = [['name_en', 'text', { req: 1 }], ['name_ar', 'text']]; modal(t('departments'), `<div class="grid">${fields(DS)}</div>`, async f => { await q(sb.from('departments').insert({ ...readForm(f, DS), company_id: b.dataset.ad })); toast(t('saved')); route(); }); });
  $$('[data-ao]', m).forEach(b => b.onclick = () => modal(t('offices'), `<p class="mut small">Google Maps → right-click → copy coordinates</p><div class="grid">${fields(OS)}</div>`, async f => { await q(sb.from('offices').insert({ ...readForm(f, OS), company_id: b.dataset.ao })); toast(t('saved')); route(); }));
  $$('[data-eo]', m).forEach(b => b.onclick = () => { const o = offs.find(x => x.id === b.dataset.eo); modal(t('offices'), `<div class="grid">${fields(OS, o)}</div>`, async f => { await q(sb.from('offices').update(readForm(f, OS)).eq('id', o.id)); toast(t('saved')); route(); }, { extra: `<button type="button" class="btn" data-kiosk="${o.id}">${t('kioskLink')}</button>` }); });
  $$('[data-dd]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('confirmDelete'))) return; try { await q(sb.from('departments').delete().eq('id', b.dataset.dd)); route(); } catch (e) { fail(e); } });
};

/* ---------------- announcements ---------------- */
views.announcements = async m => {
  const rows = await q(sb.from('announcements').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }));
  const AS = [['title', 'text', { req: 1, full: 1 }], ['company_id', 'select', { opts: [['', t('forAll')], ...coOpts()], blank: false }], ['pinned', 'check'], ['body', 'textarea']];
  const canPost = anyHR();
  m.innerHTML = `<div class="top"><h1>${t('announcements')}</h1>${canPost ? `<button class="btn pri" id="addAn" type="button">+ ${t('newAnnouncement')}</button>` : ''}</div>
  <div class="stack">${rows.filter(r => !r.company_id || inFilter(r.company_id)).map(r => `<article class="card"><h2>${esc(r.title)} <span class="list">${r.pinned ? `<span class="pill info">${t('pinned')}</span>` : ''}<span class="pill">${esc(r.company_id ? cn(r.company_id) : t('forAll'))}</span>${canPost && (isSuper() || (r.company_id && isHR(r.company_id))) ? `<button class="btn small danger" type="button" data-del="${r.id}">${t('delete')}</button>` : ''}</span></h2><p style="white-space:pre-wrap;margin:0">${esc(r.body || '')}</p><p class="mut small" style="margin:10px 0 0">${esc(fmtD(r.created_at))}</p></article>`).join('') || `<div class="empty">${t('none')}</div>`}</div>`;
  $('#addAn')?.addEventListener('click', () => modal(t('newAnnouncement'), `<div class="grid">${fields(AS)}</div>`, async f => { const o = readForm(f, AS); await q(sb.from('announcements').insert(o)); toast(t('saved')); route(); }));
  $$('[data-del]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('confirmDelete'))) return; try { await q(sb.from('announcements').delete().eq('id', b.dataset.del)); route(); } catch (e) { fail(e); } });
};

/* ---------------- assets ---------------- */
views.assets = async m => {
  const rows = (await q(sb.from('assets').select('*').order('created_at', { ascending: false }))).filter(r => inFilter(r.company_id));
  const AS = co => [['company_id', 'select', { req: 1, opts: coOpts(), blank: false }], ['name', 'text', { req: 1, label: t('asset') }], ['category', 'text', { label: t('category') }], ['serial_no', 'text', { ltr: 1 }], ['person_id', 'select', { label: t('holder'), opts: personOpts(co) }], ['assigned_at', 'date'], ['returned_at', 'date'], ['note', 'textarea']];
  m.innerHTML = `<div class="top"><h1>${t('assets')}</h1><button class="btn pri" id="addA" type="button">+ ${t('newAsset')}</button></div>` + table([
    { h: t('asset'), f: r => `<b>${esc(r.name)}</b><div class="mut small">${esc(r.category || '')}</div>` }, { h: t('serial_no'), f: r => `<span class="n" dir="ltr">${esc(r.serial_no || '—')}</span>` }, { h: t('holder'), f: r => r.person_id ? `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` : '—' },
    { h: t('company'), f: r => esc(coById(r.company_id)?.code) }, { h: t('assigned_at'), f: r => `<span class="n">${esc(r.assigned_at || '—')}</span>` }, { h: t('status'), f: r => r.returned_at ? `<span class="pill">${t('returned_at')} ${esc(r.returned_at)}</span>` : r.person_id ? `<span class="pill info">${t('holder')}</span>` : '—' },
    { h: '', f: r => `<button class="btn small" type="button" data-ea="${r.id}">${t('edit')}</button>` }], rows);
  const open = r => { const f = modal(t('asset'), `<div class="grid">${fields(AS(r?.company_id), r || { company_id: S.filter || hrCos()[0]?.id })}</div>`, async f => { const o = readForm(f, AS()); if (r) await q(sb.from('assets').update(o).eq('id', r.id)); else await q(sb.from('assets').insert(o)); toast(t('saved')); route(); }); };
  $('#addA').onclick = () => open(); $$('[data-ea]', m).forEach(b => b.onclick = () => open(rows.find(r => r.id === b.dataset.ea)));
};

/* ---------------- employees ---------------- */
const PERSON = [['first_name_en', 'text', { req: 1, ltr: 1 }], ['last_name_en', 'text', { req: 1, ltr: 1 }], ['full_name_ar', 'text'], ['preferred_name', 'text'], ['date_of_birth', 'date'], ['gender', 'select', { opts: opt(['male', 'female']) }], ['nationality', 'text', { ltr: 1, attrs: ' maxlength="2" style="text-transform:uppercase"' }], ['marital_status', 'select', { opts: opt(['single', 'married', 'divorced', 'widowed']) }], ['mobile', 'tel', { ltr: 1 }], ['personal_email', 'email', { ltr: 1 }], ['work_email', 'email', { ltr: 1 }], ['emirates_id_no', 'text', { ltr: 1, attrs: ' placeholder="784-XXXX-XXXXXXX-X"' }], ['passport_no', 'text', { ltr: 1 }], ['home_address', 'text'], ['emergency_name', 'text'], ['emergency_relation', 'text'], ['emergency_phone', 'tel', { ltr: 1 }]];
A.PERSON = PERSON;
const empSpec = cos => [['company_id', 'select', { req: 1, opts: coOpts(cos), blank: false }], ['employee_code', 'text', { ltr: 1 }], ['job_title_en', 'text', { ltr: 1 }], ['job_title_ar', 'text'], ['department_id', 'select', { opts: [] }], ['office_id', 'select', { opts: [] }], ['manager_person_id', 'select', { opts: [] }], ['hire_date', 'date', { req: 1 }], ['kind', 'select', { blank: false, opts: opt(['full_time', 'part_time', 'temporary', 'freelance']) }], ['contract_type', 'select', { blank: false, opts: opt(['unlimited', 'limited']) }], ['probation_end_date', 'date'], ['contract_end_date', 'date'], ['is_sponsor', 'check'], ['cost_allocation_pct', 'number', { def: 100, attrs: ' min="0" max="100" step="0.01"' }], ['mohre_person_no', 'text', { ltr: 1 }], ['labour_card_no', 'text', { ltr: 1 }], ['status', 'select', { blank: false, opts: opt(['active', 'on_notice', 'terminated']) }]];
async function fillCo(f, cid, cur = {}) {
  const [deps, offs] = cid ? await Promise.all([q(sb.from('departments').select('id,name_en,name_ar').eq('company_id', cid)), q(sb.from('offices').select('id,name').eq('company_id', cid))]) : [[], []];
  const set = (k, rows) => { const el = f.elements[k]; if (el) el.innerHTML = '<option value="">—</option>' + rows.map(([v, l]) => `<option value="${esc(v)}"${v === cur[k] ? ' selected' : ''}>${esc(l)}</option>`).join(''); };
  set('department_id', deps.map(d => [d.id, L(d.name_ar, d.name_en)])); set('office_id', offs.map(o => [o.id, o.name])); set('manager_person_id', personOpts(cid).filter(([id]) => id !== cur.person_id));
}
views.employees = async m => {
  const comp = await q(sb.from('v_profile_completion').select('person_id,completion_pct'));
  const C = Object.fromEntries(comp.map(c => [c.person_id, c.completion_pct]));
  let st = 'active';
  m.innerHTML = `<div class="top"><div><h1>${t('employees')}</h1></div><div class="tools">${hrCos().length ? `<button class="btn" id="addShared" type="button">${t('addShared')}</button><button class="btn" id="dl" type="button">${t('download')}</button><button class="btn pri" id="addEmp" type="button">+ ${t('addEmployee')}</button>` : ''}</div></div>
  <div class="tools" style="margin-bottom:12px"><label class="search" style="background:var(--bg)"><input id="empQ" type="search" placeholder="${esc(t('searchEmp'))}"></label><div class="seg" id="stSeg"></div></div><div id="empList"></div>`;
  const rowsF = () => { const s = $('#empQ').value.trim().toLowerCase(); return S.people.filter(p => (p.employments || []).some(e => inFilter(e.company_id) && (st === 'all' || (st === 'active' ? e.status !== 'terminated' : e.status === 'terminated'))) && (!s || [p.first_name_en, p.last_name_en, p.full_name_ar, p.emirates_id_no, p.work_email, ...(p.employments || []).map(e => e.employee_code)].some(x => (x || '').toLowerCase().includes(s)))); };
  const draw = () => { $('#empList').innerHTML = table([
    { h: t('name'), f: p => `<div class="ph" style="gap:10px"><span class="av sm">${esc(initials(p))}</span><span><b>${esc(pname(p))}</b><div class="mut small n" dir="ltr">${esc(p.work_email || p.emirates_id_no || '')}</div></span></div>` },
    { h: t('company'), f: p => (p.employments || []).map(e => `<span class="pill${e.is_sponsor ? ' sp' : ''}" style="margin:2px">${esc(coById(e.company_id)?.code || '')}${e.employee_code ? ' · ' + esc(e.employee_code) : ''}</span>`).join('') },
    { h: t('jobTitle'), f: p => { const e = (p.employments || [])[0] || {}; return esc(L(e.job_title_ar, e.job_title_en) || '—'); } },
    { h: t('hire_date'), f: p => `<span class="n">${esc((p.employments || [])[0]?.hire_date || '—')}</span>` },
    { h: t('completion'), r: 1, f: p => `<span class="n">${C[p.id] ?? '—'}%</span>` },
    { h: t('status'), f: p => pill((p.employments || [])[0]?.status || 'active') }], rowsF(), { click: p => p.id, empty: t('noEmployees') });
    $$('[data-row]', m).forEach(r => r.onclick = () => location.hash = 'person-' + r.dataset.row); };
  seg($('#stSeg'), [['active', t('active')], ['terminated', t('terminated')], ['all', t('all')]], st, v => { st = v; draw(); });
  $('#empQ').oninput = draw; draw();
  $('#addEmp')?.addEventListener('click', () => { const es = empSpec(hrCos()), spec = [...PERSON, ['employment', 'sec'], ...es]; const f = modal(t('addEmployee'), `<div class="grid">${fields(spec, { company_id: S.filter || hrCos()[0]?.id, is_sponsor: true })}</div>`, async f => { const all = readForm(f, spec), per = {}, emp = {}; PERSON.forEach(([k]) => per[k] = all[k]); es.forEach(([k]) => emp[k] = all[k]); if (per.nationality) per.nationality = per.nationality.toUpperCase(); const id = await q(sb.rpc('create_employee', { p_person: per, p_employment: emp })); toast(t('saved')); await reload(true); location.hash = 'person-' + id; }, { wide: 1 }); const cs = f.elements.company_id; cs.onchange = () => fillCo(f, cs.value).catch(fail); cs.onchange(); });
  $('#addShared')?.addEventListener('click', () => { const es = empSpec(hrCos()), spec = [['emirates_id_no', 'text', { req: 1, ltr: 1 }], ...es]; const f = modal(t('addShared'), `<p class="mut">${t('sharedHint')}</p><div class="grid">${fields(spec, { company_id: S.filter || hrCos()[0]?.id, is_sponsor: false, cost_allocation_pct: 0, kind: 'part_time' })}</div>`, async f => { const all = readForm(f, spec), emp = {}; es.forEach(([k]) => emp[k] = all[k]); const id = await q(sb.rpc('add_existing_person_to_company', { p_emirates_id: all.emirates_id_no, p_employment: emp })); toast(t('saved')); await reload(true); location.hash = 'person-' + id; }, { wide: 1 }); const cs = f.elements.company_id; cs.onchange = () => fillCo(f, cs.value).catch(fail); cs.onchange(); });
  $('#dl')?.addEventListener('click', () => A.downloadText('employees.csv', '﻿' + [A.csvRow(['name', 'name_ar', 'email', 'emirates_id', 'companies', 'job_title', 'hire_date', 'completion'])].concat(rowsF().map(p => { const e = (p.employments || [])[0] || {}; return A.csvRow([pname(p), p.full_name_ar, p.work_email, p.emirates_id_no, (p.employments || []).map(x => coById(x.company_id)?.code).join('/'), e.job_title_en, e.hire_date, C[p.id]]); })).join('\n'), 'text/csv'));
};

/* ---------------- person file ---------------- */
let pTab = 'personal';
views.person = async (m, id) => {
  const [p, emps, docs, deps, comp] = await Promise.all([q(sb.from('people').select('*').eq('id', id).single()), q(sb.from('employments').select('*, department:departments(name_en,name_ar), office:offices(name)').eq('person_id', id).order('created_at')), q(sb.from('person_documents').select('*').eq('person_id', id).order('expiry_date', { nullsFirst: false })), q(sb.from('dependents').select('*').eq('person_id', id)), q(sb.from('v_profile_completion').select('*').eq('person_id', id))]);
  const canEdit = isSuper() || emps.some(e => isHR(e.company_id)); const pc = comp[0]; const sp = emps.find(e => e.is_sponsor && e.status !== 'terminated') || emps[0];
  const keys = ['personal', 'employment', 'documents', 'dependents', 'leaveRequests', 'attendance', ...(canEdit ? ['onboardingTab', 'discipline', ...(A.payrollOn ? ['salary'] : []), 'assets', 'performance', ...(A.payrollOn ? ['eos'] : [])] : ['performance'])];
  m.innerHTML = `<div class="top"><div class="ph"><div class="av">${esc(initials(p))}</div><div><h1>${esc(pname(p))}</h1><p>${esc(L(sp?.job_title_ar, sp?.job_title_en) || '')}</p><div class="list" style="margin-top:6px">${emps.map(e => `<span class="pill${e.is_sponsor ? ' sp' : ''}">${esc(cn(e.company_id))}${e.is_sponsor ? ' · ' + t('sponsor') : ''}</span>`).join('')}${pc ? `<span class="pill ${pc.completion_pct === 100 ? 'ok' : 'warn'} n">${pc.completion_pct}%</span>` : ''}</div></div></div><a class="btn ghost" href="#employees">${t('employees')}</a></div>
  ${pc && (pc.missing_documents.length || pc.missing_fields.length) ? `<div class="card small" style="margin-bottom:12px;border-color:var(--amb)">${pc.missing_documents.length ? `<b>${t('missingDocs')}:</b> ${pc.missing_documents.map(c => esc(dtName(c))).join('، ')}<br>` : ''}${pc.missing_fields.length ? `<b>${t('missingFields')}:</b> ${pc.missing_fields.map(k => esc(t(k))).join('، ')}` : ''}</div>` : ''}
  <div class="tabs" id="pTabs"></div><div id="pBody"></div>`;
  const body = $('#pBody');
  const draw = async k => { pTab = k; body.innerHTML = '<div class="loading"><div class="spin"></div></div>'; try { await (P[k] || P.personal)(body, { p, emps, docs, deps, canEdit, id, sp }); } catch (e) { fail(e); body.innerHTML = `<div class="empty">${esc(A.errMsg(e))}</div>`; } };
  if (!keys.includes(pTab)) pTab = 'personal';
  tabs($('#pTabs'), keys, pTab, draw); draw(pTab);
};
const P = A.personTabs = {};
P.personal = (b, { p, canEdit, id }) => {
  b.innerHTML = `${canEdit ? `<div class="tools" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" id="editP" type="button">${t('edit')}</button></div>` : ''}<div class="card"><dl class="dl">${PERSON.map(([k, type]) => `<div><dt>${t(k)}</dt><dd>${esc(type === 'select' && p[k] ? t(p[k]) : p[k] || '—')}</dd></div>`).join('')}</dl></div>`;
  $('#editP')?.addEventListener('click', () => modal(t('personal'), `<div class="grid">${fields(PERSON, p)}</div>`, async f => { const o = readForm(f, PERSON); if (o.nationality) o.nationality = o.nationality.toUpperCase(); await q(sb.from('people').update(o).eq('id', id)); toast(t('saved')); reload(true); }, { wide: 1 }));
};
P.employment = (b, { emps, id }) => {
  b.innerHTML = `${hrCos().length ? `<div class="tools" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" id="addE" type="button">+ ${t('addEmployment')}</button></div>` : ''}${emps.map(e => `<section class="card" style="margin-bottom:12px"><h2>${esc(cn(e.company_id))} <span class="list">${e.is_sponsor ? `<span class="pill sp">${t('sponsor')}</span>` : ''}${pill(e.status)}${isHR(e.company_id) ? `<button class="btn small" type="button" data-ee="${e.id}">${t('edit')}</button>` : ''}</span></h2><dl class="dl">${[['employee_code', e.employee_code], ['jobTitle', L(e.job_title_ar, e.job_title_en)], ['department_id', e.department ? L(e.department.name_ar, e.department.name_en) : ''], ['office_id', e.office?.name], ['manager_person_id', e.manager_person_id ? pn(e.manager_person_id) : ''], ['hire_date', e.hire_date], ['kind', t(e.kind)], ['contract_type', t(e.contract_type)], ['probation_end_date', e.probation_end_date], ['cost_allocation_pct', e.cost_allocation_pct + '%'], ['mohre_person_no', e.mohre_person_no], ['labour_card_no', e.labour_card_no], ['end_date', e.end_date]].map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${esc(v || '—')}</dd></div>`).join('')}</dl></section>`).join('')}`;
  $$('[data-ee]', b).forEach(x => x.onclick = () => { const e = emps.find(y => y.id === x.dataset.ee); const es = empSpec([coById(e.company_id)]); const f = modal(t('employment'), `<div class="grid">${fields(es, e)}</div>`, async f => { const o = readForm(f, es); delete o.company_id; await q(sb.from('employments').update(o).eq('id', e.id)); toast(t('saved')); reload(true); }, { wide: 1 }); f.elements.company_id.disabled = true; fillCo(f, e.company_id, e).catch(fail); });
  $('#addE')?.addEventListener('click', () => { const cos = hrCos().filter(c => !emps.some(e => e.company_id === c.id)); if (!cos.length) return toast(A.errMsg({ message: 'employments_person_id_company_id_key' }), true); const es = empSpec(cos); const f = modal(t('addEmployment'), `<div class="grid">${fields(es, { is_sponsor: !emps.some(e => e.is_sponsor && e.status !== 'terminated'), cost_allocation_pct: Math.max(0, 100 - emps.filter(e => e.status !== 'terminated').reduce((s, e) => s + Number(e.cost_allocation_pct), 0)), kind: 'part_time' })}</div>`, async f => { const o = readForm(f, es); o.person_id = id; await q(sb.from('employments').insert(o)); toast(t('saved')); reload(true); }, { wide: 1 }); const cs = f.elements.company_id; cs.onchange = () => fillCo(f, cs.value, { person_id: id }).catch(fail); cs.onchange(); });
};
P.documents = (b, { docs, canEdit, id }) => drawDocs(b, docs, canEdit, { person_id: id });
P.dependents = (b, { deps, canEdit, id }) => {
  const DS = [['full_name', 'text', { req: 1 }], ['relation', 'select', { req: 1, opts: opt(['spouse', 'child', 'parent', 'other']) }], ['date_of_birth', 'date'], ['gender', 'select', { opts: opt(['male', 'female']) }], ['emirates_id_no', 'text', { ltr: 1 }], ['passport_no', 'text', { ltr: 1 }]];
  b.innerHTML = `${canEdit ? `<div class="tools" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" id="addD" type="button">+ ${t('add')}</button></div>` : ''}` + table([{ h: t('full_name'), f: d => esc(d.full_name) }, { h: t('relation'), f: d => esc(t(d.relation)) }, { h: t('date_of_birth'), f: d => `<span class="n">${esc(d.date_of_birth || '—')}</span>` }, { h: t('emirates_id_no'), f: d => `<span class="n" dir="ltr">${esc(d.emirates_id_no || '—')}</span>` }, { h: '', f: d => canEdit ? `<button class="btn small danger" type="button" data-dd="${d.id}">${t('delete')}</button>` : '' }], deps);
  $('#addD')?.addEventListener('click', () => modal(t('dependents'), `<div class="grid">${fields(DS)}</div>`, async f => { await q(sb.from('dependents').insert({ ...readForm(f, DS), person_id: id })); toast(t('saved')); route(); }));
  $$('[data-dd]', b).forEach(x => x.onclick = async () => { if (!await confirmBox(t('confirmDelete'))) return; try { await q(sb.from('dependents').delete().eq('id', x.dataset.dd)); route(); } catch (e) { fail(e); } });
};
P.assets = async (b, { id }) => { const rows = await q(sb.from('assets').select('*').eq('person_id', id)); b.innerHTML = table([{ h: t('asset'), f: r => esc(r.name) }, { h: t('serial_no'), f: r => `<span class="n">${esc(r.serial_no || '—')}</span>` }, { h: t('assigned_at'), f: r => esc(r.assigned_at || '—') }, { h: t('returned_at'), f: r => esc(r.returned_at || '—') }], rows) + `<p><a href="#assets">${t('assets')} →</a></p>`; };
P.performance = async (b, { id, emps }) => A.drawPerf(b, id, emps);

/* ---------------- letters ---------------- */
views.letters = async m => {
  let st = 'pending';
  const rows = (await q(sb.from('letter_requests').select('*').order('created_at', { ascending: false }))).filter(r => inFilter(r.company_id));
  m.innerHTML = `<div class="top"><h1>${t('letters')}</h1><div class="seg" id="lsSeg"></div></div><div id="lsList"></div>`;
  const draw = () => { $('#lsList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('letter_type'), f: r => esc(t(r.letter_type)) }, { h: t('addressee'), f: r => esc(r.addressee || '—') }, { h: t('purpose'), f: r => esc(r.purpose || '—') }, { h: t('date'), f: r => `<span class="n">${esc(fmtD(r.created_at))}</span>` }, { h: t('status'), f: r => pill(r.status) }, { h: '', f: r => `<div class="list">${r.status === 'pending' ? `<button class="btn small ok" type="button" data-iss="${r.id}">${t('printLetter')}</button><button class="btn small danger" type="button" data-rej="${r.id}">${t('reject')}</button>` : r.status === 'issued' ? `<button class="btn small" type="button" data-iss="${r.id}">${t('print')}</button>` : ''}</div>` }], rows.filter(r => st === 'all' || r.status === st));
    $$('[data-iss]', m).forEach(x => x.onclick = () => A.issueLetter(rows.find(r => r.id === x.dataset.iss)));
    $$('[data-rej]', m).forEach(x => x.onclick = async () => { try { await q(sb.from('letter_requests').update({ status: 'rejected' }).eq('id', x.dataset.rej)); A.refreshCounts(); route(); } catch (e) { fail(e); } }); };
  seg($('#lsSeg'), [['pending', t('pending')], ['issued', t('issued')], ['all', t('all')]], st, v => { st = v; draw(); }); draw();
};
A.issueLetter = async r => {
  const [p, e, s] = await Promise.all([q(sb.from('people').select('*').eq('id', r.person_id).single()), q(sb.from('employments').select('*').eq('person_id', r.person_id).eq('company_id', r.company_id).single()), q(sb.from('salary_structures').select('*').eq('person_id', r.person_id).eq('company_id', r.company_id).order('effective_from', { ascending: false }).limit(1))]);
  const c = coById(r.company_id), sal = s[0], gross = sal ? Number(sal.basic) + Number(sal.housing) + Number(sal.transport) + Number(sal.other) : null;
  const en = `<p style="text-align:end">${today()}</p><p><b>${esc(r.addressee || 'To Whom It May Concern')}</b></p><h3 style="text-align:center;margin:18px 0">${r.letter_type === 'salary_certificate' ? 'SALARY CERTIFICATE' : r.letter_type === 'noc' ? 'NO OBJECTION CERTIFICATE' : 'EMPLOYMENT CERTIFICATE'}</h3>
  <p>This is to certify that <b>${esc(p.first_name_en + ' ' + p.last_name_en)}</b>, ${p.nationality ? 'nationality ' + esc(p.nationality) + ', ' : ''}holder of passport no. <b>${esc(p.passport_no || '—')}</b>, has been employed with <b>${esc(c.name_en)}</b> since <b>${esc(e.hire_date)}</b> as <b>${esc(e.job_title_en || '—')}</b>.</p>
  ${r.letter_type === 'salary_certificate' && sal ? `<p>The employee's monthly salary is <b>AED ${money(gross)}</b> (basic AED ${money(sal.basic)}, housing AED ${money(sal.housing)}, transport AED ${money(sal.transport)}, other AED ${money(sal.other)}).</p>` : ''}
  ${r.letter_type === 'noc' ? `<p>The company has no objection to ${esc(r.purpose || 'the stated purpose')}.</p>` : ''}
  <p>This letter is issued upon the employee's request${r.purpose ? ' for ' + esc(r.purpose) : ''} without any liability on the company.</p><p style="margin-top:48px">Human Resources<br><b>${esc(c.name_en)}</b></p>`;
  modal(t('printLetter'), `<div class="slip" dir="ltr" style="text-align:left">${en}</div>`, async () => { if (r.status !== 'issued') { await q(sb.from('letter_requests').update({ status: 'issued', issued_at: new Date().toISOString() }).eq('id', r.id)); A.refreshCounts(); } window.print(); route(); return 'keep'; }, { saveLabel: t('print'), wide: 1 });
};

/* ---------------- performance ---------------- */
A.drawPerf = async (b, id, emps) => {
  const [goals, revs] = await Promise.all([q(sb.from('kpi_goals').select('*').eq('person_id', id).order('period', { ascending: false })), q(sb.from('reviews').select('*').eq('person_id', id).order('period', { ascending: false }))]);
  const co = (emps.find(e => e.is_sponsor) || emps[0])?.company_id; const can = isHR(co) || emps.some(e => e.manager_person_id === S.me.person_id);
  const q4 = () => { const d = new Date(); return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`; };
  const GS = [['period', 'text', { req: 1, def: q4(), ltr: 1 }], ['title', 'text', { req: 1, full: 1 }], ['unit', 'text'], ['target', 'number', { attrs: ' step="0.01"' }], ['actual', 'number', { attrs: ' step="0.01"' }], ['weight', 'number', { def: 1, attrs: ' step="0.1"' }]];
  const RS = [['period', 'text', { req: 1, def: q4(), ltr: 1 }], ['rating', 'number', { req: 1, attrs: ' min="1" max="5"' }], ['strengths', 'textarea'], ['improvements', 'textarea'], ['status', 'select', { blank: false, opts: opt(['draft', 'submitted']) }]];
  const score = g => g.target ? Math.round(Math.min(150, (g.actual || 0) / g.target * 100)) : null;
  b.innerHTML = `<div class="cols"><section class="card"><h2>${t('goals')} ${can ? `<button class="btn small" id="addG" type="button">+ ${t('newGoal')}</button>` : ''}</h2>${goals.length ? goals.map(g => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="list" style="justify-content:space-between"><b>${esc(g.title)}</b><span class="mut small n">${esc(g.period)}</span></div><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin-top:6px"><span class="bar2" style="color:var(--acc)"><i style="width:${Math.min(100, score(g) || 0)}%"></i></span><span class="n small">${g.actual ?? 0} / ${g.target ?? '—'} ${esc(g.unit || '')} · ${score(g) ?? '—'}%</span></div>${can ? `<button class="btn link small" type="button" data-eg="${g.id}">${t('edit')}</button>` : ''}</div>`).join('') : `<p class="mut">${t('none')}</p>`}</section>
  <section class="card"><h2>${t('newReview').replace('جديد', '').trim() || 'Reviews'} ${can ? `<button class="btn small" id="addR" type="button">+ ${t('newReview')}</button>` : ''}</h2>${revs.map(r => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="list" style="justify-content:space-between"><b class="n">${esc(r.period)} · ${'★'.repeat(r.rating || 0)}${'☆'.repeat(5 - (r.rating || 0))}</b>${pill(r.status)}</div>${r.strengths ? `<p class="small" style="margin:6px 0"><b>${t('strengths')}:</b> ${esc(r.strengths)}</p>` : ''}${r.improvements ? `<p class="small" style="margin:6px 0"><b>${t('improvements')}:</b> ${esc(r.improvements)}</p>` : ''}${r.person_id === S.me.person_id && r.status === 'submitted' ? `<button class="btn small ok" type="button" data-ack="${r.id}">${t('acknowledge')}</button>` : ''}${can && r.status === 'draft' ? `<button class="btn link small" type="button" data-er="${r.id}">${t('edit')}</button>` : ''}</div>`).join('') || `<p class="mut">${t('none')}</p>`}</section></div>`;
  const gOpen = g => modal(t('newGoal'), `<div class="grid">${fields(GS, g)}</div>`, async f => { const o = readForm(f, GS); if (g) await q(sb.from('kpi_goals').update(o).eq('id', g.id)); else await q(sb.from('kpi_goals').insert({ ...o, person_id: id, company_id: co })); toast(t('saved')); route(); });
  const rOpen = r => modal(t('newReview'), `<div class="grid">${fields(RS, r)}</div>`, async f => { const o = readForm(f, RS); if (r) await q(sb.from('reviews').update(o).eq('id', r.id)); else await q(sb.from('reviews').insert({ ...o, person_id: id, company_id: co, reviewer_person_id: S.me.person_id })); toast(t('saved')); route(); });
  $('#addG', b)?.addEventListener('click', () => gOpen()); $('#addR', b)?.addEventListener('click', () => rOpen());
  $$('[data-eg]', b).forEach(x => x.onclick = () => gOpen(goals.find(g => g.id === x.dataset.eg))); $$('[data-er]', b).forEach(x => x.onclick = () => rOpen(revs.find(g => g.id === x.dataset.er)));
  $$('[data-ack]', b).forEach(x => x.onclick = async () => { try { await q(sb.from('reviews').update({ status: 'acknowledged' }).eq('id', x.dataset.ack)); route(); } catch (e) { fail(e); } });
};
views.goals = async m => {
  const [goals, revs] = await Promise.all([q(sb.from('kpi_goals').select('*').order('period', { ascending: false })), q(sb.from('reviews').select('*').order('period', { ascending: false }))]);
  const g = goals.filter(x => inFilter(x.company_id)), r = revs.filter(x => inFilter(x.company_id));
  m.innerHTML = `<div class="top"><div><h1>${t('goals')}</h1><p>${A.lang === 'ar' ? 'أضف الأهداف والتقييمات من ملف كل موظف ← تبويب الأداء.' : 'Add goals and reviews from each employee file → Performance tab.'}</p></div></div><div class="cols"><div>${table([{ h: t('employee'), f: x => `<a href="#person-${x.person_id}">${esc(pn(x.person_id))}</a>` }, { h: t('title'), f: x => esc(x.title) }, { h: t('period'), f: x => `<span class="n">${esc(x.period)}</span>` }, { h: t('score'), r: 1, f: x => x.target ? Math.round((x.actual || 0) / x.target * 100) + '%' : '—' }], g)}</div><div>${table([{ h: t('employee'), f: x => `<a href="#person-${x.person_id}">${esc(pn(x.person_id))}</a>` }, { h: t('period'), f: x => `<span class="n">${esc(x.period)}</span>` }, { h: t('rating'), f: x => '★'.repeat(x.rating || 0) }, { h: t('status'), f: x => pill(x.status) }], r)}</div></div>`;
};

/* ---------------- configuration ---------------- */
views.config = async m => {
  const [ws, hol, sh] = await Promise.all([q(sb.from('work_schedules').select('*')), q(sb.from('public_holidays').select('*').order('day')), q(sb.from('shifts').select('*').order('start_time'))]);
  const days = [0, 1, 2, 3, 4, 5, 6].map(d => [d, new Date(2024, 0, 7 + d).toLocaleDateString(A.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long' })]);
  m.innerHTML = `<div class="top"><h1>${t('config')}</h1></div><div class="tabs" id="cfgTabs"></div><div id="cfgBody"></div>`;
  const body = $('#cfgBody');
  const T = {
    schedule: () => { body.innerHTML = filterCos().map(c => { const w = ws.find(x => x.company_id === c.id) || {}; return `<section class="card" style="margin-bottom:12px"><h2>${esc(cname(c))} <button class="btn small" type="button" data-ews="${c.id}">${t('edit')}</button></h2><dl class="dl"><div><dt>${t('start_time')}</dt><dd class="n">${esc((w.start_time || '').slice(0, 5))}</dd></div><div><dt>${t('end_time')}</dt><dd class="n">${esc((w.end_time || '').slice(0, 5))}</dd></div><div><dt>${t('weekend_days')} (${t('companyDefault')})</dt><dd>${esc((w.weekend_days || []).map(d => days[d][1]).join('، '))}</dd></div><div><dt>${t('grace_minutes')}</dt><dd class="n">${w.grace_minutes ?? '—'}</dd></div><div><dt>${t('daily_hours')}</dt><dd class="n">${w.daily_hours ?? '—'}</dd></div><div><dt>${t('overtime_rate')}</dt><dd class="n">${w.overtime_rate ?? '—'}</dd></div><div><dt>${t('wfh_days_per_week')}</dt><dd class="n">${w.wfh_days_per_week ?? '—'}</dd></div><div><dt>${t('home_radius_m')}</dt><dd class="n">${w.home_radius_m ?? '—'}</dd></div><div><dt>${t('require_selfie')}</dt><dd>${esc(t(w.require_selfie || 'never'))}</dd></div><div><dt>${t('auto_checkout_hours')}</dt><dd class="n">${w.auto_checkout_hours ?? '—'}</dd></div></dl></section>`; }).join('');
      $$('[data-ews]', body).forEach(x => x.onclick = () => { const w = ws.find(y => y.company_id === x.dataset.ews) || {}; const WS = [['start_time', 'time', { req: 1 }], ['end_time', 'time', { req: 1 }], ['grace_minutes', 'number'], ['daily_hours', 'number', { attrs: ' step="0.5"' }], ['overtime_rate', 'number', { attrs: ' step="0.05"' }], ['wfh_days_per_week', 'number', { attrs: ' min="0" max="7"' }], ['home_radius_m', 'number'], ['require_selfie', 'select', { blank: false, opts: [['never', t('never')], ['home', t('home')], ['office', t('office')], ['always', t('always')]] }], ['auto_checkout_hours', 'number', { attrs: ' min="1" max="12"' }]]; modal(t('schedule'), `<div class="grid">${fields(WS, { ...w, start_time: (w.start_time || '09:00').slice(0, 5), end_time: (w.end_time || '18:00').slice(0, 5) })}</div><div class="sec">${t('weekend_days')}</div><div class="list">${days.map(([d, l]) => `<label class="fld chk"><input type="checkbox" name="wd" value="${d}"${(w.weekend_days || []).includes(d) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`, async f => { const o = readForm(f, WS); o.weekend_days = $$('[name=wd]:checked', f).map(i => Number(i.value)); o.company_id = x.dataset.ews; await q(sb.from('work_schedules').upsert(o)); toast(t('saved')); route(); }); }); },
    holidays: () => { const HS = [['day', 'date', { req: 1 }], ['name_en', 'text', { req: 1 }], ['name_ar', 'text']]; body.innerHTML = `<div class="tools" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" id="addH" type="button">+ ${t('add')}</button></div>` + table([{ h: t('date'), f: h => `<span class="n">${esc(h.day)}</span>` }, { h: t('name'), f: h => esc(L(h.name_ar, h.name_en)) }, { h: '', f: h => `<button class="btn small danger" type="button" data-dh="${h.id}">${t('delete')}</button>` }], hol);
      $('#addH').onclick = () => modal(t('holidays'), `<div class="grid">${fields(HS)}</div>`, async f => { await q(sb.from('public_holidays').insert(readForm(f, HS))); toast(t('saved')); route(); });
      $$('[data-dh]', body).forEach(x => x.onclick = async () => { try { await q(sb.from('public_holidays').delete().eq('id', x.dataset.dh)); route(); } catch (e) { fail(e); } }); },
    shifts: () => { const SS = [['company_id', 'select', { req: 1, blank: false, opts: coOpts() }], ['name', 'text', { req: 1 }], ['start_time', 'time', { req: 1 }], ['end_time', 'time', { req: 1 }], ['color', 'color', { def: '#cfe3ff' }]]; body.innerHTML = `<div class="tools" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" id="addS" type="button">+ ${t('newShift')}</button></div>` + table([{ h: t('company'), f: s => esc(coById(s.company_id)?.code) }, { h: t('name'), f: s => `<span class="pill" style="background:${esc(s.color)};color:#12161c">${esc(s.name)}</span>` }, { h: t('start_time'), f: s => `<span class="n">${esc(s.start_time.slice(0, 5))}</span>` }, { h: t('end_time'), f: s => `<span class="n">${esc(s.end_time.slice(0, 5))}</span>` }, { h: '', f: s => `<button class="btn small danger" type="button" data-ds="${s.id}">${t('delete')}</button>` }], sh.filter(s => inFilter(s.company_id)));
      $('#addS').onclick = () => modal(t('newShift'), `<div class="grid">${fields(SS, { company_id: S.filter || hrCos()[0]?.id })}</div>`, async f => { await q(sb.from('shifts').insert(readForm(f, SS))); toast(t('saved')); route(); });
      $$('[data-ds]', body).forEach(x => x.onclick = async () => { if (!await confirmBox(t('confirmDelete'))) return; try { await q(sb.from('shifts').delete().eq('id', x.dataset.ds)); route(); } catch (e) { fail(e); } }); },
    leaveTypes: () => { body.innerHTML = table([{ h: t('name'), f: l => esc(L(l.name_ar, l.name_en)) }, { h: t('days'), r: 1, f: l => l.annual_days }, { h: 'Accrual', f: l => esc(l.accrual) }, { h: t('paid'), f: l => l.paid ? '✓' : '✗' }], S.leaveTypes) + `<p class="mut small">${A.lang === 'ar' ? 'تُستحق الإجازة السنوية شهريًا (2.5 يوم شهريًا حتى 30 يومًا). والمرضية وفق القانون: 15 يومًا بأجر كامل، ثم 30 يومًا بنصف الأجر.' : 'Annual accrues monthly (2.5 days/month up to 30). Sick per law: 15 full-pay days, then 30 half-pay.'}</p>`; },
  };
  T.staffWeekends = () => A.cfgWeekends(body).catch(fail); T.whatsapp = () => A.cfgWhatsApp(body).catch(fail); T.violationRules = () => A.cfgRules(body).catch(fail); T.checklists = () => A.cfgChecklists(body).catch(fail);
  T.features = () => A.cfgFeatures(body).catch(fail); T.appearance = () => A.cfgAppearance(body);
  const first = A.cfgTab || 'features'; A.cfgTab = null;
  tabs($('#cfgTabs'), ['features', 'appearance', 'schedule', 'staffWeekends', 'shifts', 'holidays', 'leaveTypes', 'violationRules', 'checklists', 'whatsapp'], first, k => T[k]()); T[first]();
};
A.D.paid = ['مدفوعة', 'Paid'];

/* ---------------- roles ---------------- */
views.roles = async m => {
  if (!isSuper()) { m.innerHTML = `<div class="empty">${t('noAccess')}</div>`; return; }
  const rows = await q(sb.rpc('list_role_assignments'));
  const RS = [['email', 'email', { req: 1, ltr: 1 }], ['role', 'select', { req: 1, blank: false, opts: opt(['hr', 'super_admin']) }], ['company_id', 'select', { opts: coOpts(S.companies) }]];
  m.innerHTML = `<div class="top"><div><h1>${t('roles')}</h1><p>${t('roleHint')}</p></div><button class="btn pri" type="button" id="grantBtn">+ ${t('grant')}</button></div>` + table([{ h: t('email'), f: r => `<span dir="ltr">${esc(r.email)}</span>` }, { h: t('role'), f: r => esc(t(r.role)) }, { h: t('company'), f: r => esc(r.company_id ? cn(r.company_id) : t('allCompanies')) }, { h: '', f: r => `<button class="btn small danger" type="button" data-rr="${r.id}">${t('delete')}</button>` }], rows);
  $('#grantBtn').onclick = () => modal(t('grant'), `<div class="grid">${fields(RS)}</div>`, async f => { const o = readForm(f, RS); if (o.role === 'hr' && !o.company_id) throw new Error(t('company_id')); await q(sb.rpc('grant_role', { p_email: o.email, p_role: o.role, p_company_id: o.company_id })); toast(t('saved')); route(); });
  $$('[data-rr]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('confirmDelete'))) return; try { await q(sb.from('user_roles').delete().eq('id', b.dataset.rr)); route(); } catch (e) { fail(e); } });
};
})();
