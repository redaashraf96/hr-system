/* HR System — onboarding / offboarding checklists, HR analytics */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, parseD, pill, pn, pname, personById, coById, cname,
  isHR, anyHR, hrCos, inFilter, filterCos, fields, readForm, modal, confirmBox, views, route, seg, table } = A;

Object.assign(A.D, {
  onboarding: ['الاستلام والتسليم', 'On/Offboarding'], k_onboarding: ['استلام موظف جديد', 'Onboarding'], k_offboarding: ['تسليم موظف منتهية خدمته', 'Offboarding'],
  startChecklist: ['بدء قائمة مهام', 'Start a checklist'], kindL: ['النوع', 'Type'], progress: ['الإنجاز', 'Progress'], tasks: ['المهام', 'Tasks'], owner: ['المسؤول', 'Owner'],
  o_hr: ['الموارد البشرية', 'HR'], o_manager: ['المدير المباشر', 'Manager'], o_employee: ['الموظف', 'Employee'], due: ['الموعد', 'Due'], open: ['مفتوحة', 'Open'], completed: ['مكتملة', 'Completed'],
  myTasks: ['مهامي', 'My tasks'], overdue: ['متأخرة', 'Overdue'], checklists: ['قوائم المهام', 'Checklists'],
  templatesHint: ['اكتب مهمة في كل سطر بالصيغة: المسؤول | بعد كم يوم | المهمة. المسؤول: hr أو manager أو employee.', 'One task per line: owner | days | task. Owner: hr, manager or employee.'],
  analytics: ['التحليلات', 'Analytics'], headcount: ['عدد الموظفين', 'Headcount'], turnover: ['معدل ترك العمل (12 شهرًا)', 'Turnover (12 months)'], attRate: ['نسبة الحضور (30 يومًا)', 'Attendance rate (30 days)'],
  lateRate: ['نسبة التأخير', 'Late rate'], homeShare: ['نسبة العمل من المنزل', 'Work-from-home share'], joinersLeavers: ['المنضمون والمغادرون', 'Joiners and leavers'], joiners: ['منضمون', 'Joiners'], leavers: ['مغادرون', 'Leavers'],
  byNationality: ['حسب الجنسية', 'By nationality'], byDept: ['حسب القسم', 'By department'], byTenure: ['مدة الخدمة (سنوات)', 'Tenure (years)'], mostLate: ['الأكثر تأخيرًا (30 يومًا)', 'Most late (30 days)'],
  mostAbsent: ['الأكثر غيابًا (30 يومًا)', 'Most absent (30 days)'], leaveByType: ['الإجازات حسب النوع (12 شهرًا)', 'Leave by type (12 months)'], earlyD: ['خروج مبكر', 'Early leave'],
  docs90: ['مستندات تنتهي خلال 90 يومًا', 'Documents expiring in 90 days'], last30: ['آخر 30 يومًا', 'Last 30 days'],
});
const ico = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.I[k] || ''}</svg>`;
const dubai = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const sponsorCo = pid => { const p = personById(pid); return p && ((p.employments || []).find(e => e.is_sponsor && e.status !== 'terminated') || (p.employments || [])[0])?.company_id; };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const bar = (v, max, cls = '') => `<div class="hbar ${cls}"><i style="width:${max ? Math.max(2, v / max * 100) : 0}%"></i></div>`;

/* =================== checklists =================== */
async function loadLists(filter) {
  let qy = sb.from('employee_checklists').select('*, tasks:checklist_tasks(*)').order('created_at', { ascending: false });
  if (filter.person) qy = qy.eq('person_id', filter.person);
  return (await q(qy)).map(c => ({ ...c, tasks: (c.tasks || []).sort((a, b) => a.sort - b.sort) }));
}
const canTick = (c, tk) => isHR(c.company_id) || (tk.owner === 'manager' && personById(c.person_id)?.employments?.some(e => e.manager_person_id === S.me?.person_id)) || (tk.owner === 'employee' && c.person_id === S.me?.person_id && !tk.asset_id);
function taskRows(c) {
  const td = dubai();
  return c.tasks.map(tk => `<label class="task${tk.done_at ? ' done' : ''}"><input type="checkbox" data-tk="${tk.id}"${tk.done_at ? ' checked' : ''}${canTick(c, tk) ? '' : ' disabled'}><span><b>${esc(tk.title)}</b><small>${t('o_' + tk.owner)}${tk.due_date ? ` · <span class="n${!tk.done_at && tk.due_date < td ? ' lv-critical' : ''}">${esc(tk.due_date)}</span>` : ''}</small></span></label>`).join('');
}
function bindTicks(root, after) { $$('[data-tk]', root).forEach(c => c.onchange = async () => { try { await q(sb.rpc('set_task', { p_task: c.dataset.tk, p_done: c.checked })); after && after(); } catch (e) { c.checked = !c.checked; fail(e); } }); }
const prog = c => { const d = c.tasks.filter(x => x.done_at).length; return `<div class="progRow"><div class="hbar ok"><i style="width:${pct(d, c.tasks.length)}%"></i></div><span class="n small">${d}/${c.tasks.length}</span></div>`; };

let obKind = 'onboarding', obSt = 'open';
views.onboarding = async m => {
  const lists = (await loadLists({})).filter(c => inFilter(c.company_id));
  m.innerHTML = `<div class="top"><h1>${t('onboarding')}</h1><div class="tools"><div class="seg" id="obK"></div><div class="seg" id="obS"></div>${anyHR() ? `<button class="btn pri" id="obNew" type="button">+ ${t('startChecklist')}</button>` : ''}</div></div><div id="obList"></div>`;
  const draw = () => { const rows = lists.filter(c => c.kind === obKind && (obSt === 'all' || c.status === obSt));
    $('#obList').innerHTML = rows.length ? `<div class="reps">${rows.map(c => `<article class="card"><h2><a href="#person-${c.person_id}">${esc(pn(c.person_id))}</a><span class="pill ${c.status === 'completed' ? 'ok' : 'info'}">${t(c.status)}</span></h2><p class="mut small" style="margin-top:-6px">${esc(c.title)} · <span class="n">${esc(c.start_date)}</span></p>${prog(c)}<details><summary class="small">${t('tasks')}</summary><div class="tasks">${taskRows(c)}</div></details></article>`).join('')}</div>` : `<div class="empty">${t('none')}</div>`;
    bindTicks(m, () => route()); };
  seg($('#obK'), [['onboarding', t('k_onboarding')], ['offboarding', t('k_offboarding')]], obKind, v => { obKind = v; draw(); });
  seg($('#obS'), [['open', t('open')], ['completed', t('completed')], ['all', t('all')]], obSt, v => { obSt = v; draw(); }); draw();
  $('#obNew')?.addEventListener('click', () => { const NS = [['person_id', 'select', { req: 1, label: t('employee'), opts: A.personOpts(S.filter) }], ['kind', 'select', { req: 1, blank: false, label: t('kindL'), opts: [['onboarding', t('k_onboarding')], ['offboarding', t('k_offboarding')]] }], ['start', 'date', { req: 1, def: dubai(), label: t('from') }]];
    modal(t('startChecklist'), `<div class="grid">${fields(NS, { kind: obKind })}</div>`, async f => { const o = readForm(f, NS); const id = await q(sb.rpc('start_checklist', { p_person: o.person_id, p_company: sponsorCo(o.person_id), p_kind: o.kind, p_start: o.start })); if (!id) toast(A.lang === 'ar' ? 'توجد قائمة مفتوحة بالفعل لهذا الموظف' : 'An open checklist already exists', true); else toast(t('saved')); route(); }); });
};

A.personTabs.onboardingTab = async (b, { id }) => {
  const lists = await loadLists({ person: id });
  const draw = () => { b.innerHTML = (lists.length ? lists.map(c => `<section class="card" style="margin-bottom:12px"><h2>${esc(c.title)} <span class="pill ${c.status === 'completed' ? 'ok' : 'info'}">${t(c.status)}</span></h2>${prog(c)}<div class="tasks">${taskRows(c)}</div></section>`).join('') : `<div class="empty">${t('none')}</div>`) +
    (hrCos().length ? `<div class="tools" style="margin-top:10px"><button class="btn" type="button" data-sc="onboarding">+ ${t('k_onboarding')}</button><button class="btn" type="button" data-sc="offboarding">+ ${t('k_offboarding')}</button></div>` : '');
    bindTicks(b, () => A.personTabs.onboardingTab(b, { id }));
    $$('[data-sc]', b).forEach(x => x.onclick = async () => { try { await q(sb.rpc('start_checklist', { p_person: id, p_company: sponsorCo(id), p_kind: x.dataset.sc, p_start: dubai() })); A.personTabs.onboardingTab(b, { id }); } catch (e) { fail(e); } }); };
  draw();
};

// employee: own tasks on "My space"
const prevHome = views.myHome;
views.myHome = async m => {
  await prevHome(m);
  const me = S.me?.person_id; if (!me) return;
  try {
    const lists = (await loadLists({ person: me })).filter(c => c.status === 'open');
    const mine = lists.flatMap(c => c.tasks.filter(tk => tk.owner === 'employee' && !tk.done_at).map(tk => ({ c, tk })));
    if (!mine.length) return;
    const html = `<h2 class="mh2">${t('myTasks')}</h2><div class="card tasks">${mine.map(({ c, tk }) => `<label class="task"><input type="checkbox" data-tk="${tk.id}"${canTick(c, tk) ? '' : ' disabled'}><span><b>${esc(tk.title)}</b><small>${tk.due_date ? `<span class="n${tk.due_date < dubai() ? ' lv-critical' : ''}">${esc(tk.due_date)}</span>` : ''}</small></span></label>`).join('')}</div>`;
    const anchor = $('.acts4', m); anchor ? anchor.insertAdjacentHTML('afterend', html) : m.insertAdjacentHTML('beforeend', html);
    bindTicks(m, () => route());
  } catch (e) { /* not critical */ }
};

// configuration → checklist templates
A.cfgChecklists = async body => {
  const tpls = await q(sb.from('checklist_templates').select('*').order('kind'));
  const canEdit = tp => tp.company_id ? isHR(tp.company_id) : A.isSuper();
  const toText = items => (items || []).map(i => `${i.owner} | ${i.days ?? 0} | ${i.title}`).join('\n');
  const parse = txt => txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [o, d, ...rest] = l.split('|').map(x => x.trim()); const owner = ['hr', 'manager', 'employee'].includes(o) ? o : 'hr'; return { owner, days: Number(d) || 0, title: rest.join(' | ') || l }; });
  body.innerHTML = `<p class="mut">${t('templatesHint')}</p>` + tpls.map(tp => `<section class="card" style="margin-bottom:12px"><h2>${esc(tp.name)} <span class="mut small">${t('k_' + tp.kind)} · ${tp.company_id ? esc(coById(tp.company_id)?.code || '') : t('all')}</span>${canEdit(tp) ? `<button class="btn small" type="button" data-te="${tp.id}">${t('edit')}</button>` : ''}</h2><ol class="small" style="margin:0;padding-inline-start:20px">${(tp.items || []).map(i => `<li>${esc(i.title)} <span class="mut">— ${t('o_' + i.owner)} · ${i.days}</span></li>`).join('')}</ol></section>`).join('') +
    (hrCos().length ? `<button class="btn" id="tNew" type="button">+ ${t('add')}</button>` : '');
  const edit = tp => { const TS = [['name', 'text', { req: 1 }], ['kind', 'select', { req: 1, blank: false, label: t('kindL'), opts: [['onboarding', t('k_onboarding')], ['offboarding', t('k_offboarding')]] }], ['company_id', 'select', { req: 1, blank: false, label: t('company'), opts: hrCos().map(c => [c.id, cname(c)]) }], ['items', 'textarea', { req: 1, full: 1, label: t('tasks') }]];
    const f = modal(t('checklists'), `<p class="mut small">${t('templatesHint')}</p><div class="grid">${fields(TS, tp ? { ...tp, items: toText(tp.items), company_id: tp.company_id || S.filter || hrCos()[0]?.id } : { kind: 'onboarding', company_id: S.filter || hrCos()[0]?.id })}</div>`, async f => {
      const o = readForm(f, TS); o.items = parse(f.elements.items.value);
      if (tp && tp.company_id === null && !A.isSuper()) throw new Error('NOT_ALLOWED');
      if (tp) await q(sb.from('checklist_templates').update(tp.company_id === null ? { name: o.name, items: o.items } : o).eq('id', tp.id)); else await q(sb.from('checklist_templates').insert(o));
      toast(t('saved')); A.cfgChecklists(body); }, { wide: 1 });
    f.elements.items.rows = 14; if (tp && tp.company_id === null) f.elements.company_id.closest('.fld').hidden = true; };
  $$('[data-te]', body).forEach(b => b.onclick = () => edit(tpls.find(x => x.id === b.dataset.te)));
  $('#tNew', body)?.addEventListener('click', () => edit(null));
};

/* =================== analytics =================== */
views.analytics = async m => {
  const j = await q(sb.rpc('hr_analytics', { p_company: S.filter || null }));
  const ser = j.series || [], maxJL = Math.max(1, ...ser.map(x => Math.max(x.joiners, x.leavers))), maxHC = Math.max(1, ...ser.map(x => x.headcount));
  const list = (arr, label) => { const mx = Math.max(1, ...arr.map(x => x.n)); return arr.map(x => `<div class="kv"><span>${esc(label ? label(x.k) : x.k)}</span>${bar(x.n, mx)}<b class="n">${x.n}</b></div>`).join('') || `<p class="mut">${t('none')}</p>`; };
  const ppl = (arr, f) => arr.map(x => `<div class="kv"><a href="#person-${x.person_id}">${esc(pn(x.person_id))}</a><b class="n">${f(x)}</b></div>`).join('') || `<p class="mut">${t('none')}</p>`;
  const mName = s => new Date(s + 'T00:00:00').toLocaleDateString(A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'short' });
  m.innerHTML = `<div class="top"><div><h1>${t('analytics')}</h1><p>${esc(S.filter ? cname(coById(S.filter)) : t('allCompanies'))}</p></div></div>
  <div class="kpis"><div class="kpi"><span>${t('headcount')}</span><b>${j.headcount}</b></div><div class="kpi"><span>${t('turnover')}</span><b>${j.turnover_pct ?? 0}%</b></div>
    <div class="kpi key"><span>${t('attRate')}</span><b>${pct(j.att_present, j.att_planned)}%</b></div><div class="kpi"><span>${t('lateRate')}</span><b class="lv-warning">${pct(j.att_late, j.att_present)}%</b></div>
    <div class="kpi"><span>${t('homeShare')}</span><b>${j.home_share ?? 0}%</b></div><div class="kpi"><span>${t('docs90')}</span><b>${j.expiring_90}</b></div></div>
  <div class="cols"><section class="card"><h2>${t('joinersLeavers')}</h2><div class="chart12">${ser.map(x => `<div class="c"><div class="bars"><i class="j" style="height:${x.joiners / maxJL * 100}%" title="${x.joiners}"></i><i class="l" style="height:${x.leavers / maxJL * 100}%" title="${x.leavers}"></i></div><div class="hc" style="height:${x.headcount / maxHC * 34}px" title="${x.headcount}"></div><small>${esc(mName(x.month))}</small></div>`).join('')}</div>
      <p class="small"><span class="dot j"></span> ${t('joiners')} &nbsp; <span class="dot l"></span> ${t('leavers')} &nbsp; <span class="dot h"></span> ${t('headcount')}</p></section>
    <section class="card"><h2>${t('attendance')} · ${t('last30')}</h2>
      <div class="kv"><span>${t('presentD')}</span>${bar(j.att_present, j.att_planned, 'ok')}<b class="n">${j.att_present}/${j.att_planned}</b></div>
      <div class="kv"><span>${t('lateD')}</span>${bar(j.att_late, j.att_planned, 'warn')}<b class="n">${j.att_late}</b></div>
      <div class="kv"><span>${t('absentD')}</span>${bar(j.att_absent, j.att_planned, 'bad')}<b class="n">${j.att_absent}</b></div>
      <div class="kv"><span>${t('earlyD')}</span>${bar(j.att_early, j.att_planned, 'warn')}<b class="n">${j.att_early}</b></div>
      <div class="kv"><span>${t('flagD')}</span>${bar(j.att_flagged, j.att_planned, 'bad')}<b class="n">${j.att_flagged}</b></div></section></div>
  <div class="cols3" style="margin-top:16px"><section class="card"><h2>${t('byDept')}</h2>${list(j.departments)}</section><section class="card"><h2>${t('byNationality')}</h2>${list(j.nationality)}</section><section class="card"><h2>${t('byTenure')}</h2>${list(j.tenure)}</section></div>
  <div class="cols3" style="margin-top:16px"><section class="card"><h2>${t('mostLate')}</h2>${ppl(j.most_late, x => `${x.days} · ${x.minutes}′`)}</section><section class="card"><h2>${t('mostAbsent')}</h2>${ppl(j.most_absent, x => x.days)}</section>
    <section class="card"><h2>${t('leaveByType')}</h2>${list((j.leave_by_type || []).map(x => ({ k: x.k, n: Number(x.days) })), k => A.ltName ? A.ltName(k) : k)}</section></div>`;
};
})();
