/* HR System — request center, tasks board, petty cash, company expenses, branch assignments,
   attendance corrections & shift changes, statistics dashboards, top bar and the "+" request sheet */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, parseD, money, fmtT, pill, pn, pname, personById, coById, cname,
  isHR, anyHR, hrCos, isStaff, inFilter, fields, readForm, modal, confirmBox, views, route, seg, table, ltName, opt, personOpts } = A;

Object.assign(A.I, {
  kanban: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>',
  building: '<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
  fix: '<path d="M12 8v4l2 2"/><circle cx="12" cy="12" r="9"/><path d="M17 3l4 4"/>', shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13h2"/>',
  absent: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>', wifi: '<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r=".8"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>', bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
});

Object.assign(A.D, {
  requests: ['مركز الطلبات', 'Requests'], tasks: ['المهام', 'Tasks'], assignments: ['التكليفات والورديات', 'Assignments & shifts'],
  pettyCash: ['العُهد النقدية', 'Petty cash'], myPetty: ['عهدتي', 'My petty cash'], companyExpenses: ['مصروفات الشركة', 'Company expenses'],
  k_all: ['الكل', 'All'], k_leave: ['إجازة', 'Leave'], k_permission: ['استئذان', 'Permission'], k_wfh: ['عمل عن بُعد', 'Remote work'], k_overtime: ['وقت إضافي', 'Overtime'],
  k_correction: ['تعديل حضور', 'Edit attendance'], k_shift: ['تغيير وردية', 'Change shift'], k_loan: ['سلفة', 'Advance'], k_claim: ['استرداد مصروف', 'Claim'], k_petty: ['مصروف عهدة', 'Petty cash'],
  k_letter: ['خطاب', 'Letter'], k_task: ['مهمة', 'Task'],
  approve: ['موافقة', 'Approve'], reject: ['رفض', 'Reject'], selectMode: ['تحديد', 'Select'], approveSel: ['الموافقة على المحدد', 'Approve selected'], rejectSel: ['رفض المحدد', 'Reject selected'],
  bulkConfirm: ['سيتم تنفيذ القرار على {n} طلب. هل تريد المتابعة؟', 'This will apply to {n} requests. Continue?'], done: ['تم', 'Done'], searchName: ['ابحث بالاسم', 'Search by name'],
  halfDay: ['نصف يوم', 'Half day'], am: ['الفترة الأولى', 'First half'], pm_half: ['الفترة الثانية', 'Second half'], inOut: ['الحضور ← الانصراف', 'In → Out'],
  newRequest: ['طلب جديد', 'New request'], chooseRequest: ['ما نوع الطلب؟', 'What would you like to request?'],
  correctionReq: ['طلب تعديل حضور', 'Edit attendance request'], correctionHint: ['نسيت تسجيل الحضور أو الانصراف؟ اكتب الوقت الصحيح وسبب التعديل، وسيصل الطلب إلى مديرك.', 'Forgot to check in or out? Enter the correct time and the reason; your manager will review it.'],
  req_in: ['وقت الحضور الصحيح', 'Correct check-in'], req_out: ['وقت الانصراف الصحيح', 'Correct check-out'], shiftReq: ['طلب تغيير وردية', 'Change shift request'], toShift: ['الوردية المطلوبة', 'Requested shift'],
  dayOffShift: ['يوم راحة', 'Day off'], noShifts: ['لا توجد ورديات معرّفة لشركتك بعد.', 'No shifts are defined for your company yet.'], attReqs: ['طلبات الحضور والورديات', 'Attendance & shift requests'],
  assignedBranch: ['أنت مكلّف بالعمل في فرع {o} حتى {d}', 'You are assigned to {o} until {d}'],
  // tasks
  todo: ['للتنفيذ', 'To do'], in_progress: ['قيد التنفيذ', 'In progress'], review: ['للمراجعة', 'In review'], done_col: ['مكتملة', 'Done'],
  low: ['منخفضة', 'Low'], medium: ['متوسطة', 'Medium'], high: ['عالية', 'High'], urgent: ['عاجلة', 'Urgent'], priority: ['الأولوية', 'Priority'],
  newTask: ['مهمة جديدة', 'New task'], title: ['العنوان', 'Title'], description: ['الوصف', 'Description'], assignee: ['المسؤول', 'Assignee'], due_date: ['تاريخ الاستحقاق', 'Due date'],
  myTasksOnly: ['مهامي', 'My tasks'], allTasks: ['كل المهام', 'All tasks'], comments: ['التعليقات', 'Comments'], addComment: ['أضف تعليقًا', 'Add a comment'], send: ['إرسال', 'Send'],
  overdue: ['متأخرة', 'Overdue'], unassigned: ['غير مسندة', 'Unassigned'], createdBy: ['أنشأها', 'Created by'], moveTo: ['نقل إلى', 'Move to'], dragHint: ['اسحب البطاقة لتغيير حالتها', 'Drag a card to change its status'],
  // petty cash
  issueCash: ['صرف عهدة', 'Issue cash'], issued_on: ['تاريخ الصرف', 'Issued on'], purpose: ['الغرض', 'Purpose'], spent: ['المصروف', 'Spent'], balance: ['المتبقي', 'Balance'],
  pendingAmt: ['بانتظار الاعتماد', 'Pending'], open: ['مفتوحة', 'Open'], closed: ['مغلقة', 'Closed'], closeFund: ['إغلاق العهدة', 'Close'], closeFundQ: ['إغلاق العهدة يمنع تسجيل مصروفات جديدة عليها. هل تريد المتابعة؟', 'Closing stops new expenses on this fund. Continue?'],
  addSpend: ['تسجيل مصروف', 'Add expense'], entries: ['المصروفات', 'Expenses'], fund: ['العهدة', 'Fund'], totalIssued: ['إجمالي العهد المفتوحة', 'Open funds'], noFunds: ['لا توجد لديك عهدة نقدية حاليًا.', 'You have no petty cash right now.'],
  transport: ['مواصلات', 'Transport'], printing: ['طباعة', 'Printing'], courier: ['شحن وتوصيل', 'Courier'], government: ['رسوم حكومية', 'Government fees'], hospitality: ['ضيافة', 'Hospitality'], maintenance: ['صيانة', 'Maintenance'],
  rent: ['إيجار', 'Rent'], utilities: ['كهرباء ومياه', 'Utilities'], telecom: ['اتصالات وإنترنت', 'Telecom'], office_supplies: ['مستلزمات مكتبية', 'Office supplies'], marketing: ['تسويق', 'Marketing'], software: ['برمجيات واشتراكات', 'Software'],
  vendor: ['المورّد', 'Vendor'], byCategory: ['حسب الفئة', 'By category'], monthTotal: ['إجمالي الشهر', 'Month total'], newExpenseCo: ['مصروف جديد', 'New expense'], branch: ['الفرع', 'Branch'],
  // assignments
  branchAssign: ['التكليف بفرع آخر', 'Branch assignments'], shiftChanges: ['طلبات تغيير الوردية', 'Shift change requests'], newAssign: ['تكليف جديد', 'New assignment'],
  date_from: ['من', 'From'], date_to: ['إلى', 'To'], assignHint: ['خلال فترة التكليف يُعتبر هذا الفرع هو فرع الموظف المتوقع عند تسجيل الحضور.', 'During the assignment, this branch is the expected branch when the employee checks in.'], current: ['حالي', 'Current'], upcoming: ['قادم', 'Upcoming'], ended: ['انتهى', 'Ended'],
  // dashboards
  statistics: ['الإحصاءات', 'Statistics'], employeesNow: ['الموظفون', 'Employees'], showAll: ['عرض الكل', 'Show all'], onTime: ['في الموعد', 'On time'], lateNow: ['متأخرون', 'Late'],
  notSigned: ['لم يسجّلوا', 'Not signed in'], onLeaveNow: ['في إجازة', 'On leave'], dayOffNow: ['يوم راحة', 'Day off'], remoteNow: ['عن بُعد', 'Remote'], pendingReqs: ['الطلبات المعلّقة', 'Pending requests'], seeMore: ['المزيد', 'See more'],
  empBalance: ['رصيدي', 'My balance'], hoursMonth: ['ساعات العمل هذا الشهر', 'Hours worked this month'], absentDays: ['أيام الغياب', 'Absent'], remoteUsed: ['أيام العمل عن بُعد', 'Remote days'],
  lateMin: ['دقائق التأخير', 'Late minutes'], permUsed: ['ساعات الاستئذان', 'Permission hours'], otAccepted: ['وقت إضافي معتمد', 'Approved overtime'], breakTime: ['وقت الاستراحات', 'Break time'],
  openTasks: ['مهام مفتوحة', 'Open tasks'], pettyBal: ['رصيد العهدة', 'Petty cash balance'], sickBal: ['رصيد الإجازة المرضية', 'Sick leave balance'], thisMonth: ['هذا الشهر', 'This month'],
});
Object.assign(A.ERR, { FUND_CLOSED: ['هذه العهدة مغلقة.', 'This fund is closed.'], HALF_DAY_ONE_DATE: ['نصف اليوم يكون في تاريخ واحد فقط.', 'A half day must be a single date.'], WRONG_COMPANY: ['الموظف لا يعمل في هذه الشركة.', 'This employee does not work for this company.'] });

const ico = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.I[k] || ''}</svg>`;
const dubai = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const loc = () => A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
const fmtDay = d => d ? parseD(String(d).slice(0, 10)).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const tm = s => s ? String(s).slice(0, 5) : '—';
const hmTxt = m => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return A.lang === 'ar' ? `${h}س ${r}د` : `${h}h ${r}m`; };
const sponsorEmp = pid => { const p = personById(pid); return p && ((p.employments || []).find(e => e.is_sponsor && e.status !== 'terminated') || (p.employments || [])[0]); };
const sponsorCo = pid => sponsorEmp(pid)?.company_id;
const job = pid => { const e = sponsorEmp(pid); return e ? (L(e.job_title_ar, e.job_title_en) || '') : ''; };
const isMyReport = pid => personById(pid)?.employments?.some(e => e.manager_person_id === S.me?.person_id);
const hue = s => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const av = (pid, cls = '') => { const p = personById(pid); return `<span class="mav ${cls}" style="--h:${hue(pid)}">${esc(p ? A.initials(p) : '?')}</span>`; };
const personByUser = uid => S.people.find(p => p.user_id === uid);
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const safe = pr => Promise.resolve(pr).then(x => x, () => []);

/* =====================================================================
   REQUEST CENTER — every request type in one card grid
   ===================================================================== */
const KINDS = ['leave', 'permission', 'wfh', 'overtime', 'correction', 'shift', 'loan', 'claim', 'petty'];
const KIND_ICON = { leave: 'plane', permission: 'door', wfh: 'house', overtime: 'clockPlus', correction: 'fix', shift: 'shuffle', loan: 'coin', claim: 'rec', petty: 'wallet' };
const KFEAT = { leave: 'leave', permission: 'permissions', wfh: 'wfh', overtime: 'overtime', shift: 'assignments', loan: 'loans', claim: 'expenses', petty: 'pettyCash', letter: 'letters', task: 'tasks', visit: 'fieldVisits', kudos: 'recognition' };
const kOn = k => A.feat(KFEAT[k]);
const isOpen = s => ['pending', 'requested', 'manager_approved'].includes(s);
let rqKind = 'all', rqSt = 'pending', rqSearch = '', rqSel = null;

async function loadRequests() {
  const [lv, pm, wf, ot, cr, sc, ln, cl, pe, sh] = await Promise.all([
    safe(q(sb.from('leave_requests').select('*').order('created_at', { ascending: false }).limit(400))),
    safe(q(sb.from('permission_requests').select('*').order('created_at', { ascending: false }).limit(400))),
    safe(q(sb.from('wfh_requests').select('*').order('created_at', { ascending: false }).limit(400))),
    safe(q(sb.from('overtime_requests').select('*').order('created_at', { ascending: false }).limit(400))),
    safe(q(sb.from('attendance_corrections').select('*').order('created_at', { ascending: false }).limit(400))),
    safe(q(sb.from('shift_change_requests').select('*').order('created_at', { ascending: false }).limit(400))),
    anyHR() ? safe(q(sb.from('loans').select('*').order('created_at', { ascending: false }).limit(300))) : [],
    anyHR() ? safe(q(sb.from('expense_claims').select('*').order('created_at', { ascending: false }).limit(300))) : [],
    anyHR() ? safe(q(sb.from('petty_entries').select('*, fund:petty_funds(person_id,company_id)').order('created_at', { ascending: false }).limit(300))) : [],
    safe(q(sb.from('shifts').select('id,name,start_time,end_time')))]);
  const mgrOrHR = r => isHR(r.company_id) || isMyReport(r.person_id);
  const rpc = (fn, extra = {}) => async (id, ok) => q(sb.rpc(fn, { p_id: id, p_approve: ok, ...extra }));
  const out = [];
  lv.forEach(r => out.push({ kind: 'leave', r, date: r.start_date, detail: `${esc(ltName(r.leave_type))} · <span class="n">${esc(fmtDay(r.start_date))}${r.end_date !== r.start_date ? ' → ' + esc(fmtDay(r.end_date)) : ''}</span> (${r.half_day ? esc(t('halfDay')) : `<span class="n">${Number(r.days)}</span> ${esc(t('days'))}`})`,
    can: (r.status === 'pending' && mgrOrHR(r)) || (r.status === 'manager_approved' && isHR(r.company_id)), act: rpc('decide_leave', { p_note: null }) }));
  pm.forEach(r => out.push({ kind: 'permission', r, date: r.day, detail: `<span class="n" dir="ltr">${tm(r.from_time)} – ${tm(r.to_time)}</span> (${esc(hmTxt(r.minutes))})`, can: r.status === 'pending' && mgrOrHR(r), act: rpc('decide_permission') }));
  wf.forEach(r => out.push({ kind: 'wfh', r, date: r.day, detail: `<span class="n">${esc(fmtDay(r.day))}</span>`, can: r.status === 'pending' && mgrOrHR(r), act: rpc('decide_wfh') }));
  ot.forEach(r => out.push({ kind: 'overtime', r, date: r.day, detail: `<span class="n">${esc(fmtDay(r.day))}</span> · ${esc(hmTxt(r.minutes))}`, can: r.status === 'pending' && mgrOrHR(r), act: rpc('decide_overtime') }));
  cr.forEach(r => out.push({ kind: 'correction', r, date: r.day, detail: `<span class="n">${esc(fmtDay(r.day))}</span> · <span class="n" dir="ltr">${tm(r.req_in)} → ${tm(r.req_out)}</span>`, can: r.status === 'pending' && mgrOrHR(r), act: rpc('decide_correction') }));
  sc.forEach(r => { const s = sh.find(x => x.id === r.shift_id); out.push({ kind: 'shift', r, date: r.day, detail: `<span class="n">${esc(fmtDay(r.day))}</span> → ${s ? `${esc(s.name)} <span class="n" dir="ltr">${tm(s.start_time)}–${tm(s.end_time)}</span>` : esc(t('dayOffShift'))}`, can: r.status === 'pending' && mgrOrHR(r), act: rpc('decide_shift_change') }); });
  ln.forEach(r => out.push({ kind: 'loan', r: { ...r, status: r.status }, date: r.created_at, detail: `<b class="n">${money(r.total)}</b> ${esc(t('aed'))} · <span class="n">${r.installments}</span> ${A.lang === 'ar' ? 'قسط' : 'instalments'}`, can: r.status === 'requested' && isHR(r.company_id),
    act: async (id, ok) => q(sb.from('loans').update({ status: ok ? 'active' : 'rejected', decided_by: S.user.id }).eq('id', id)) }));
  cl.forEach(r => out.push({ kind: 'claim', r, date: r.spend_date, detail: `<b class="n">${money(r.amount)}</b> ${esc(t('aed'))} · ${esc(t(r.category))}`, can: r.status === 'pending' && isHR(r.company_id),
    act: async (id, ok) => q(sb.from('expense_claims').update({ status: ok ? 'approved' : 'rejected', decided_by: S.user.id, decided_at: new Date().toISOString() }).eq('id', id)) }));
  pe.forEach(r => out.push({ kind: 'petty', r: { ...r, person_id: r.fund?.person_id, company_id: r.fund?.company_id }, date: r.spend_date, detail: `<b class="n">${money(r.amount)}</b> ${esc(t('aed'))} · ${esc(t(r.category))}`, can: r.status === 'pending' && isHR(r.fund?.company_id), act: rpc('decide_petty') }));
  return out.filter(x => x.r.person_id && inFilter(x.r.company_id) && kOn(x.kind));
}

const rqCard = x => { const r = x.r, pid = r.person_id; return `<article class="rq${rqSel && rqSel.has(x.kind + ':' + r.id) ? ' sel' : ''}" data-k="${x.kind}:${r.id}">
  <header>${rqSel && x.can ? `<input type="checkbox" class="rqChk" aria-label="${esc(pn(pid))}"${rqSel.has(x.kind + ':' + r.id) ? ' checked' : ''}>` : ''}${av(pid)}<div class="who"><a href="#person-${pid}">${esc(pn(pid))}</a><small>${esc(job(pid))}</small></div><time class="n">${esc(fmtDay(r.created_at))}</time></header>
  <div class="rqT"><span class="rqI k-${x.kind}">${ico(KIND_ICON[x.kind], 16)}</span><b>${esc(t('k_' + x.kind))}</b>${pill(r.status)}</div>
  <p class="rqD">${x.detail}</p>${r.reason || r.description ? `<p class="rqR">${esc(r.reason || r.description)}</p>` : ''}${r.receipt_path ? `<button class="btn link small" type="button" data-rc="${esc(r.receipt_path)}">📎 ${esc(t('receipt'))}</button>` : ''}
  ${x.can ? `<footer><button class="btn rqNo" type="button" data-dec="0">${esc(t('reject'))}</button><button class="btn rqYes" type="button" data-dec="1">${esc(t('approve'))}</button></footer>` : ''}
</article>`; };

views.requests = async m => {
  m.innerHTML = `<div class="loading"><div class="spin"></div></div>`;
  let all = await loadRequests();
  const draw = () => {
    const byKind = k => all.filter(x => (k === 'all' || x.kind === k) && (rqSt === 'all' || (rqSt === 'pending' ? isOpen(x.r.status) : x.r.status === rqSt || (rqSt === 'approved' && ['active', 'paid', 'in_payroll'].includes(x.r.status)))));
    const list = byKind(rqKind).filter(x => !rqSearch || pn(x.r.person_id).toLowerCase().includes(rqSearch.toLowerCase())).sort((a, b) => String(b.r.created_at).localeCompare(String(a.r.created_at)));
    $('#rqKinds').innerHTML = ['all', ...KINDS].map(k => { const n = byKind(k).length; if (k !== 'all' && !n && rqKind !== k && !all.some(x => x.kind === k)) return ''; return `<button type="button" class="chipB${rqKind === k ? ' on' : ''}" data-kind="${k}">${k === 'all' ? '' : ico(KIND_ICON[k], 16)}${esc(t('k_' + k))}<i class="n">${n}</i></button>`; }).join('');
    const decidable = list.filter(x => x.can);
    $('#rqBulk').hidden = !rqSel; $('#rqSelBtn').classList.toggle('on', !!rqSel);
    $('#rqBulkN').textContent = rqSel ? rqSel.size : 0;
    $('#rqGrid').innerHTML = list.length ? list.slice(0, 240).map(rqCard).join('') : `<div class="empty">${esc(t('none'))}</div>`;
    $$('[data-kind]', m).forEach(b => b.onclick = () => { rqKind = b.dataset.kind; draw(); });
    $$('.rq', m).forEach(c => {
      const x = all.find(y => y.kind + ':' + y.r.id === c.dataset.k);
      $$('[data-dec]', c).forEach(b => b.onclick = async () => { $$('button', c).forEach(z => z.disabled = true); try { await x.act(x.r.id, b.dataset.dec === '1'); toast(t('done')); all = await loadRequests(); A.refreshCounts(); draw(); } catch (e) { fail(e); $$('button', c).forEach(z => z.disabled = false); } });
      const chk = $('.rqChk', c); if (chk) chk.onchange = () => { chk.checked ? rqSel.add(c.dataset.k) : rqSel.delete(c.dataset.k); c.classList.toggle('sel', chk.checked); $('#rqBulkN').textContent = rqSel.size; };
      $$('[data-rc]', c).forEach(b => b.onclick = () => A.openFile(b.dataset.rc));
    });
    $('#rqAll').onclick = () => { decidable.forEach(x => rqSel.add(x.kind + ':' + x.r.id)); draw(); };
  };
  m.innerHTML = `<div class="top"><div><h1>${esc(t('requests'))}</h1></div><div class="tools"><div class="seg" id="rqSeg"></div><button class="btn dark" type="button" id="rqSelBtn">${ico('check', 16)} ${esc(t('selectMode'))}</button></div></div>
  <div class="rqBar"><label class="search inl">${ico('search', 16)}<input type="search" id="rqQ" placeholder="${esc(t('searchName'))}" value="${esc(rqSearch)}"></label><div class="chipRow" id="rqKinds"></div></div>
  <div class="rqBulk" id="rqBulk" hidden><span><b class="n" id="rqBulkN">0</b> ${A.lang === 'ar' ? 'محدد' : 'selected'}</span><button class="btn link small" type="button" id="rqAll">${esc(t('k_all'))}</button><span class="sp"></span><button class="btn small rqNo" type="button" data-bulk="0">${esc(t('rejectSel'))}</button><button class="btn small rqYes" type="button" data-bulk="1">${esc(t('approveSel'))}</button></div>
  <div class="rqGrid" id="rqGrid"></div>`;
  seg($('#rqSeg'), [['pending', t('pending')], ['approved', t('approved')], ['rejected', t('rejected')], ['all', t('all')]], rqSt, v => { rqSt = v; draw(); });
  $('#rqQ').oninput = e => { rqSearch = e.target.value; draw(); };
  $('#rqSelBtn').onclick = () => { rqSel = rqSel ? null : new Set(); draw(); };
  $$('[data-bulk]', m).forEach(b => b.onclick = async () => {
    if (!rqSel || !rqSel.size) return; const items = all.filter(x => rqSel.has(x.kind + ':' + x.r.id) && x.can);
    if (!await confirmBox(fill(t('bulkConfirm'), { n: items.length }), b.dataset.bulk === '1' ? t('approve') : t('reject'))) return;
    let bad = 0; for (const x of items) { try { await x.act(x.r.id, b.dataset.bulk === '1'); } catch (e) { bad++; } }
    toast(bad ? `${t('done')} · ${bad} ✕` : t('done')); rqSel = new Set(); all = await loadRequests(); A.refreshCounts(); draw();
  });
  draw();
};

/* =====================================================================
   NEW REQUEST SHEET (the "+" button)
   ===================================================================== */
const goQA = (hash, btn) => { try { sessionStorage.setItem('hr_qa', btn); } catch (e) {} if (location.hash === hash) { route(); } else location.hash = hash; };
async function myOpenFunds() { const me = S.me?.person_id; if (!me) return []; return safe(q(sb.from('petty_funds').select('*').eq('person_id', me).eq('status', 'open').order('issued_on', { ascending: false }))); }

A.correctionForm = (day) => { const me = S.me.person_id; const CS = [['day', 'date', { req: 1, def: day || addDays(dubai(), -1), attrs: ` max="${dubai()}"` }], ['req_in', 'time', { ltr: 1 }], ['req_out', 'time', { ltr: 1 }], ['reason', 'textarea', { req: 1 }]];
  modal(t('correctionReq'), `<p class="mut small">${esc(t('correctionHint'))}</p><div class="grid">${fields(CS)}</div>`, async f => { const o = readForm(f, CS); if (!o.req_in && !o.req_out) throw new Error(t('req_in') + ' / ' + t('req_out')); await q(sb.from('attendance_corrections').insert({ ...o, person_id: me, company_id: sponsorCo(me) })); toast(t('saved')); route(); }); };
A.shiftForm = async () => { const me = S.me.person_id, co = sponsorCo(me); const sh = await safe(q(sb.from('shifts').select('id,name,start_time,end_time').eq('company_id', co).order('start_time')));
  if (!sh.length) { toast(t('noShifts')); return; }
  const SS = [['day', 'date', { req: 1, def: addDays(dubai(), 1) }], ['shift_id', 'select', { label: t('toShift'), opts: [['', t('dayOffShift')], ...sh.map(s => [s.id, `${s.name} · ${tm(s.start_time)}–${tm(s.end_time)}`])], blank: false }], ['reason', 'textarea', {}]];
  modal(t('shiftReq'), `<div class="grid">${fields(SS)}</div>`, async f => { const o = readForm(f, SS); await q(sb.from('shift_change_requests').insert({ ...o, person_id: me, company_id: co })); toast(t('saved')); route(); }); };
const PCATS = ['transport', 'fuel', 'meals', 'supplies', 'printing', 'courier', 'government', 'hospitality', 'maintenance', 'other'];
A.pettyForm = async (fundId) => { const me = S.me.person_id; const funds = await myOpenFunds(); if (!funds.length) { toast(t('noFunds')); return; }
  const PS = [['fund_id', 'select', { req: 1, blank: false, label: t('fund'), def: fundId, opts: funds.map(f => [f.id, `${f.purpose || t('fund')} · ${money(f.amount)} ${t('aed')}`]) }], ['spend_date', 'date', { req: 1, def: dubai() }], ['amount', 'number', { req: 1, attrs: ' step="0.01" min="0.01"' }], ['category', 'select', { req: 1, blank: false, opts: opt(PCATS) }], ['description', 'text', { full: 1 }], ['file', 'file', { label: t('receipt') }]];
  modal(t('addSpend'), `<div class="grid">${fields(PS)}</div>`, async f => { const o = readForm(f, PS); const file = f.elements.file.files[0]; if (file) o.receipt_path = await A.uploadFile(`people/${me}`, file, 'receipt'); await q(sb.from('petty_entries').insert(o)); toast(t('saved')); route(); }); };

A.newRequest = async () => {
  const me = S.me?.person_id; if (!me) return;
  const hasFund = (await myOpenFunds()).length > 0;
  const items = [['leave', 'plane', () => goQA('#myLeave', '#newML')], ['permission', 'door', () => goQA('#myAttendance', '#pmBtn')], ['wfh', 'house', () => goQA('#myAttendance', '#reqWf')],
    ['overtime', 'clockPlus', () => goQA('#myAttendance', '#otBtn')], ['correction', 'fix', () => A.correctionForm()], ['shift', 'shuffle', () => A.shiftForm()],
    ['loan', 'coin', () => goQA('#myRequests', '#nLn')], ['claim', 'rec', () => goQA('#myRequests', '#nEx')], ['letter', 'mail', () => goQA('#myRequests', '#nLt')],
    ...(hasFund ? [['petty', 'wallet', () => A.pettyForm()]] : []), ['visit', 'compass', () => A.visitForm && A.visitForm()], ['kudos', 'heart', () => A.kudosForm && A.kudosForm()], ['task', 'kanban', () => A.taskForm()]].filter(x => kOn(x[0]));
  const f = modal(t('newRequest'), `<p class="mut">${esc(t('chooseRequest'))}</p><div class="nrGrid">${items.map(([k, i]) => `<button type="button" class="nrItem" data-nr="${k}"><span class="k-${k}">${ico(i, 22)}</span>${esc(t('k_' + k))}</button>`).join('')}</div>`, null);
  $$('[data-nr]', f).forEach(b => b.onclick = () => { f.close(); items.find(x => x[0] === b.dataset.nr)[2](); });
};

/* employee attendance page: corrections, shift changes, current branch assignment */
const prevMyAtt = views.myAttendance;
views.myAttendance = async m => {
  await prevMyAtt(m);
  const me = S.me?.person_id; if (!me) return;
  const [cr, sc, oa, sh, off] = await Promise.all([safe(q(sb.from('attendance_corrections').select('*').eq('person_id', me).order('created_at', { ascending: false }).limit(8))),
    safe(q(sb.from('shift_change_requests').select('*').eq('person_id', me).order('created_at', { ascending: false }).limit(8))),
    safe(q(sb.from('office_assignments').select('*').eq('person_id', me).gte('date_to', dubai()).order('date_from'))),
    safe(q(sb.from('shifts').select('id,name,start_time,end_time'))), safe(q(sb.from('offices').select('id,name')))]);
  const cur = oa.find(a => a.date_from <= dubai());
  if (cur) m.insertAdjacentHTML('afterbegin', `<div class="banner info">${ico('route', 18)}<span>${esc(fill(t('assignedBranch'), { o: (off.find(o => o.id === cur.office_id) || {}).name || '', d: fmtDay(cur.date_to) }))}</span></div>`);
  const rows = [...cr.map(r => ({ r, k: 'correction', tbl: 'attendance_corrections', d: `<span class="n">${esc(fmtDay(r.day))}</span> · <span class="n" dir="ltr">${tm(r.req_in)} → ${tm(r.req_out)}</span>` })),
    ...sc.map(r => { const s = sh.find(x => x.id === r.shift_id); return { r, k: 'shift', tbl: 'shift_change_requests', d: `<span class="n">${esc(fmtDay(r.day))}</span> → ${esc(s ? s.name : t('dayOffShift'))}` }; })].sort((a, b) => String(b.r.created_at).localeCompare(String(a.r.created_at)));
  const html = `<section class="card attReq"><h2>${esc(t('attReqs'))}<span class="list"><button class="btn small" type="button" id="crBtn">+ ${esc(t('k_correction'))}</button><button class="btn small" type="button" id="scBtn">+ ${esc(t('k_shift'))}</button></span></h2>
    ${rows.map(x => `<div class="li"><span class="rqI k-${x.k}">${ico(KIND_ICON[x.k], 16)}</span><div><b>${esc(t('k_' + x.k))}</b><small>${x.d}</small></div><span>${pill(x.r.status)}${x.r.status === 'pending' ? ` <button class="btn link small" type="button" data-cx="${x.tbl}|${x.r.id}">${esc(t('cancel'))}</button>` : ''}</span></div>`).join('') || `<p class="mut">${esc(t('none'))}</p>`}</section>`;
  const anchor = $('.cols', m); anchor ? anchor.insertAdjacentHTML('beforebegin', html) : m.insertAdjacentHTML('beforeend', html);
  $('#crBtn', m).onclick = () => A.correctionForm(); $('#scBtn', m).onclick = () => A.shiftForm();
  $$('[data-cx]', m).forEach(b => b.onclick = async () => { const [tbl, id] = b.dataset.cx.split('|'); try { await q(sb.from(tbl).update({ status: 'cancelled' }).eq('id', id)); route(); } catch (e) { fail(e); } });
};

/* leave form: half day option (wraps the employee leave page's form) */
new MutationObserver(ms => ms.forEach(r => r.addedNodes.forEach(n => {
  if (n.nodeType !== 1 || !n.classList.contains('modal')) return;
  const f = n.querySelector('form'); if (!f || !f.elements.leave_type || !f.elements.start_date || f.elements.half_day) return;
  const g = f.querySelector('.grid'); if (!g) return;
  g.insertAdjacentHTML('beforeend', `<label class="fld"><span>${esc(t('halfDay'))}</span><select name="half_day"><option value="">—</option><option value="am">${esc(t('am'))}</option><option value="pm">${esc(t('pm_half'))}</option></select></label>`);
  const hd = f.elements.half_day; hd.onchange = () => { if (hd.value && f.elements.end_date) { f.elements.end_date.value = f.elements.start_date.value; } };
}))).observe(document.body, { childList: true });
// the leave insert goes through supabase-js; pass half_day by patching insert for leave_requests while a half-day form is open
const origFrom = sb.from.bind(sb);
sb.from = (tbl) => { const b = origFrom(tbl); if (tbl !== 'leave_requests') return b; const ins = b.insert.bind(b);
  b.insert = (row, o) => { const f = $$('.modal form').reverse().find(x => x.elements.half_day); const v = f?.elements.half_day.value; if (v && row && !Array.isArray(row)) row = { ...row, half_day: v, end_date: row.start_date }; return ins(row, o); }; return b; };

/* =====================================================================
   TASKS BOARD
   ===================================================================== */
const COLS = ['todo', 'in_progress', 'review', 'done'];
let tkMine = null, tkQ = '';
const scopePeople = () => { const me = S.me?.person_id; let ids = new Set(); if (anyHR()) S.people.forEach(p => { if ((p.employments || []).some(e => isHR(e.company_id) && e.status !== 'terminated')) ids.add(p.id); });
  S.people.forEach(p => { if (isMyReport(p.id)) ids.add(p.id); }); if (me) ids.add(me); return [...ids].map(id => [id, pn(id)]).sort((a, b) => a[1].localeCompare(b[1])); };
const taskCo = pid => { const p = personById(pid); const es = (p?.employments || []).filter(e => e.status !== 'terminated'); return (es.find(e => isHR(e.company_id) && inFilter(e.company_id)) || es.find(e => isHR(e.company_id)) || es.find(e => e.is_sponsor) || es[0] || {}).company_id; };
A.taskForm = (tk) => {
  const TS = [['title', 'text', { req: 1, full: 1 }], ['description', 'textarea', {}], ['assignee_person_id', 'select', { label: t('assignee'), opts: scopePeople(), def: tk ? tk.assignee_person_id : S.me?.person_id }],
    ['priority', 'select', { blank: false, opts: opt(['low', 'medium', 'high', 'urgent']), def: 'medium' }], ['due_date', 'date', {}]];
  modal(tk ? t('edit') : t('newTask'), `<div class="grid">${fields(TS, tk || {})}</div>`, async f => { const o = readForm(f, TS);
    if (tk) await q(sb.from('tasks').update(o).eq('id', tk.id)); else { const pid = o.assignee_person_id || S.me?.person_id; await q(sb.from('tasks').insert({ ...o, company_id: taskCo(pid) || A.hrCos()[0]?.id })); }
    toast(t('saved')); if ((location.hash.slice(1) || '').startsWith('tasks')) route(); else location.hash = '#tasks'; });
};
const prioCls = { low: '', medium: 'info', high: 'warn', urgent: 'bad' };
const tkCard = x => { const od = x.due_date && x.status !== 'done' && x.due_date < dubai(); return `<article class="tk" draggable="true" data-tk="${x.id}" tabindex="0">
  <div class="tkTop"><span class="pill ${prioCls[x.priority]}">${esc(t(x.priority))}</span>${x.due_date ? `<span class="tkDue${od ? ' od' : ''}">${ico('cal', 14)}<span class="n">${esc(fmtDay(x.due_date))}</span></span>` : ''}</div>
  <h3>${esc(x.title)}</h3>${x.description ? `<p>${esc(x.description)}</p>` : ''}
  <footer>${x.assignee_person_id ? `${av(x.assignee_person_id, 'sm')}<span>${esc(pn(x.assignee_person_id))}</span>` : `<span class="mut">${esc(t('unassigned'))}</span>`}</footer></article>`; };
views.tasks = async m => {
  const me = S.me?.person_id; if (tkMine === null) tkMine = !anyHR();
  let rows = (await q(sb.from('tasks').select('*').order('created_at', { ascending: false }).limit(800))).filter(x => inFilter(x.company_id));
  m.innerHTML = `<div class="top"><div><h1>${esc(t('tasks'))}</h1><p class="hideM">${esc(t('dragHint'))}</p></div><div class="tools">${isStaff() ? '<div class="seg" id="tkSeg"></div>' : ''}<label class="search inl">${ico('search', 16)}<input type="search" id="tkQ" placeholder="${esc(t('title'))}" value="${esc(tkQ)}"></label><button class="btn pri" type="button" id="tkNew">${ico('plus', 16)} ${esc(t('newTask'))}</button></div></div><div class="board" id="tkBoard"></div>`;
  const draw = () => {
    const vis = rows.filter(x => (!tkMine || x.assignee_person_id === me || x.creator_person_id === me) && (!tkQ || (x.title + ' ' + (x.description || '')).toLowerCase().includes(tkQ.toLowerCase())));
    $('#tkBoard').innerHTML = COLS.map(c => { const list = vis.filter(x => x.status === c).sort((a, b) => ['urgent', 'high', 'medium', 'low'].indexOf(a.priority) - ['urgent', 'high', 'medium', 'low'].indexOf(b.priority) || String(a.due_date || '9').localeCompare(String(b.due_date || '9')));
      return `<section class="col c-${c}" data-col="${c}"><h2><i></i>${esc(t(c === 'done' ? 'done_col' : c))}<span class="n">${list.length}</span></h2><div class="colBody">${list.map(tkCard).join('')}</div></section>`; }).join('');
    $$('.tk', m).forEach(el => { el.onclick = () => openTask(rows.find(x => x.id === el.dataset.tk)); el.onkeydown = e => { if (e.key === 'Enter') el.click(); };
      el.ondragstart = e => { e.dataTransfer.setData('text/plain', el.dataset.tk); el.classList.add('drag'); }; el.ondragend = () => el.classList.remove('drag'); });
    $$('.col', m).forEach(col => { col.ondragover = e => { e.preventDefault(); col.classList.add('over'); }; col.ondragleave = () => col.classList.remove('over');
      col.ondrop = async e => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'), x = rows.find(r => r.id === id); if (!x || x.status === col.dataset.col) return;
        const old = x.status; x.status = col.dataset.col; draw(); try { await q(sb.from('tasks').update({ status: x.status }).eq('id', id)); } catch (er) { x.status = old; draw(); fail(er); } }; });
  };
  const openTask = async x => {
    const cm = await safe(q(sb.from('task_comments').select('*').eq('task_id', x.id).order('created_at')));
    const canEdit = isHR(x.company_id) || x.creator_person_id === me || (x.assignee_person_id && isMyReport(x.assignee_person_id));
    const f = modal(x.title, `<div class="tkMeta"><span class="pill ${prioCls[x.priority]}">${esc(t(x.priority))}</span>${x.due_date ? `<span>${ico('cal', 14)} <span class="n">${esc(fmtDay(x.due_date))}</span></span>` : ''}<span>${esc(t('assignee'))}: <b>${esc(x.assignee_person_id ? pn(x.assignee_person_id) : t('unassigned'))}</b></span>${x.creator_person_id ? `<span>${esc(t('createdBy'))}: ${esc(pn(x.creator_person_id))}</span>` : ''}</div>
      ${x.description ? `<p class="tkDesc">${esc(x.description)}</p>` : ''}
      <label class="fld"><span>${esc(t('status'))}</span><select name="status">${COLS.map(c => `<option value="${c}"${x.status === c ? ' selected' : ''}>${esc(t(c === 'done' ? 'done_col' : c))}</option>`).join('')}</select></label>
      <h3 class="tkH">${esc(t('comments'))}</h3><div class="tkCm">${cm.map(c => { const p = personByUser(c.author); return `<div class="cm">${p ? av(p.id, 'sm') : ''}<div><b>${esc(p ? pname(p) : '—')}</b> <small class="n">${esc(new Date(c.created_at).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }))}</small><p>${esc(c.body)}</p></div></div>`; }).join('') || `<p class="mut small">${esc(t('none'))}</p>`}</div>
      <div class="cmNew"><input name="cmt" placeholder="${esc(t('addComment'))}"><button class="btn small" type="button" id="cmGo">${esc(t('send'))}</button></div>`,
    async f2 => { if (f2.elements.status.value !== x.status) { await q(sb.from('tasks').update({ status: f2.elements.status.value }).eq('id', x.id)); } route(); },
    { extra: canEdit ? `<button class="btn ghost danger" type="button" id="tkDel">${esc(t('delete'))}</button><button class="btn ghost" type="button" id="tkEd">${ico('edit', 16)} ${esc(t('edit'))}</button>` : '' });
    $('#cmGo', f).onclick = async () => { const v = f.elements.cmt.value.trim(); if (!v) return; try { await q(sb.from('task_comments').insert({ task_id: x.id, body: v })); f.close(); openTask(x); } catch (e) { fail(e); } };
    const ed = $('#tkEd', f); if (ed) ed.onclick = () => { f.close(); A.taskForm(x); };
    const dl = $('#tkDel', f); if (dl) dl.onclick = async () => { if (!await confirmBox(x.title)) return; try { await q(sb.from('tasks').delete().eq('id', x.id)); f.close(); route(); } catch (e) { fail(e); } };
  };
  if ($('#tkSeg')) seg($('#tkSeg'), [['mine', t('myTasksOnly')], ['all', t('allTasks')]], tkMine ? 'mine' : 'all', v => { tkMine = v === 'mine'; draw(); });
  $('#tkQ').oninput = e => { tkQ = e.target.value; draw(); };
  $('#tkNew').onclick = () => A.taskForm();
  draw();
};

/* =====================================================================
   PETTY CASH — HR
   ===================================================================== */
const fundTotals = (f, ents) => { const e = ents.filter(x => x.fund_id === f.id); const spent = e.filter(x => x.status === 'approved').reduce((s, x) => s + Number(x.amount), 0), pend = e.filter(x => x.status === 'pending').reduce((s, x) => s + Number(x.amount), 0); return { spent, pend, bal: Number(f.amount) - spent - pend, list: e }; };
views.pettyCash = async m => {
  const [funds, ents] = await Promise.all([q(sb.from('petty_funds').select('*').order('issued_on', { ascending: false })), q(sb.from('petty_entries').select('*').order('spend_date', { ascending: false }))]);
  const fs = funds.filter(f => inFilter(f.company_id)); let st = 'open';
  const open = fs.filter(f => f.status === 'open').map(f => ({ f, ...fundTotals(f, ents) }));
  const sum = k => open.reduce((s, x) => s + (k === 'amt' ? Number(x.f.amount) : x[k]), 0);
  m.innerHTML = `<div class="top"><h1>${esc(t('pettyCash'))}</h1><div class="tools"><div class="seg" id="pcSeg"></div><button class="btn pri" type="button" id="pcNew">${ico('plus', 16)} ${esc(t('issueCash'))}</button></div></div>
  <div class="stats4"><div class="st"><span>${esc(t('totalIssued'))}</span><b class="n">${money(sum('amt'))}</b></div><div class="st"><span>${esc(t('spent'))}</span><b class="n">${money(sum('spent'))}</b></div><div class="st warn"><span>${esc(t('pendingAmt'))}</span><b class="n">${money(sum('pend'))}</b></div><div class="st ok"><span>${esc(t('balance'))}</span><b class="n">${money(sum('bal'))}</b></div></div><div id="pcList"></div>`;
  const draw = () => { $('#pcList').innerHTML = table([{ h: t('employee'), f: x => `<span class="pc">${av(x.f.person_id, 'sm')}<a href="#person-${x.f.person_id}">${esc(pn(x.f.person_id))}</a></span>` }, { h: t('purpose'), f: x => esc(x.f.purpose || '') },
    { h: t('issued_on'), f: x => `<span class="n">${esc(fmtDay(x.f.issued_on))}</span>` }, { h: t('amount'), r: 1, f: x => money(x.f.amount) }, { h: t('spent'), r: 1, f: x => money(x.spent) }, { h: t('pendingAmt'), r: 1, f: x => x.pend ? `<span class="lv-warning">${money(x.pend)}</span>` : '—' },
    { h: t('balance'), r: 1, f: x => `<b>${money(x.bal)}</b>` }, { h: t('status'), f: x => `<span class="pill ${x.f.status === 'open' ? 'ok' : ''}">${esc(t(x.f.status))}</span>` }],
    fs.filter(f => st === 'all' || f.status === st).map(f => ({ f, ...fundTotals(f, ents) })), { click: x => x.f.id });
    $$('#pcList tr[data-row]').forEach(tr => tr.onclick = e => { if (e.target.closest('a')) return; openFund(fs.find(f => f.id === tr.dataset.row)); }); };
  const openFund = f => { const x = fundTotals(f, ents);
    const box = modal(`${pn(f.person_id)} · ${f.purpose || t('fund')}`, `<div class="stats4 sm"><div class="st"><span>${esc(t('amount'))}</span><b class="n">${money(f.amount)}</b></div><div class="st"><span>${esc(t('spent'))}</span><b class="n">${money(x.spent)}</b></div><div class="st warn"><span>${esc(t('pendingAmt'))}</span><b class="n">${money(x.pend)}</b></div><div class="st ok"><span>${esc(t('balance'))}</span><b class="n">${money(x.bal)}</b></div></div>
      ${table([{ h: t('spend_date'), f: e => `<span class="n">${esc(e.spend_date)}</span>` }, { h: t('category'), f: e => esc(t(e.category)) }, { h: t('amount'), r: 1, f: e => money(e.amount) }, { h: t('description'), f: e => `${esc(e.description || '')}${e.receipt_path ? ` <button class="btn link small" type="button" data-rc="${esc(e.receipt_path)}">📎</button>` : ''}` }, { h: t('status'), f: e => pill(e.status) },
        { h: '', f: e => e.status === 'pending' ? `<div class="list"><button class="btn small rqYes" type="button" data-pd="${e.id}|1">${esc(t('approve'))}</button><button class="btn small rqNo" type="button" data-pd="${e.id}|0">${esc(t('reject'))}</button></div>` : '' }], x.list)}`, null,
      { wide: true, extra: f.status === 'open' ? `<button class="btn ghost danger" type="button" id="pcClose">${esc(t('closeFund'))}</button>` : '' });
    $$('[data-rc]', box).forEach(b => b.onclick = () => A.openFile(b.dataset.rc));
    $$('[data-pd]', box).forEach(b => b.onclick = async () => { const [id, ok] = b.dataset.pd.split('|'); try { await q(sb.rpc('decide_petty', { p_id: id, p_approve: ok === '1' })); box.close(); A.refreshCounts(); route(); } catch (e) { fail(e); } });
    const c = $('#pcClose', box); if (c) c.onclick = async () => { if (!await confirmBox(t('closeFundQ'), t('closeFund'))) return; try { await q(sb.from('petty_funds').update({ status: 'closed', closed_at: new Date().toISOString() }).eq('id', f.id)); box.close(); route(); } catch (e) { fail(e); } };
  };
  seg($('#pcSeg'), [['open', t('open')], ['closed', t('closed')], ['all', t('all')]], st, v => { st = v; draw(); });
  $('#pcNew').onclick = () => { const FS = [['person_id', 'select', { req: 1, label: t('employee'), opts: personOpts().filter(([id]) => (personById(id).employments || []).some(e => isHR(e.company_id))) }], ['amount', 'number', { req: 1, attrs: ' step="0.01" min="1"' }], ['issued_on', 'date', { req: 1, def: dubai() }], ['purpose', 'text', { full: 1 }]];
    modal(t('issueCash'), `<div class="grid">${fields(FS)}</div>`, async f => { const o = readForm(f, FS); await q(sb.from('petty_funds').insert({ ...o, company_id: taskCo(o.person_id) })); toast(t('saved')); route(); }); };
  draw();
};
/* PETTY CASH — employee */
views.myPetty = async m => {
  const me = S.me?.person_id; if (!me) { m.innerHTML = `<div class="empty">${esc(t('noProfile'))}</div>`; return; }
  const funds = await q(sb.from('petty_funds').select('*').eq('person_id', me).order('issued_on', { ascending: false }));
  const ents = funds.length ? await q(sb.from('petty_entries').select('*').in('fund_id', funds.map(f => f.id)).order('spend_date', { ascending: false })) : [];
  m.innerHTML = `<div class="top"><h1>${esc(t('myPetty'))}</h1><div class="tools">${funds.some(f => f.status === 'open') ? `<button class="btn pri" type="button" id="mpAdd">${ico('plus', 16)} ${esc(t('addSpend'))}</button>` : ''}</div></div>
  ${funds.length ? funds.map(f => { const x = fundTotals(f, ents), pct = Math.min(100, (x.spent + x.pend) / Number(f.amount) * 100); return `<section class="card fundC"><div class="fundH"><div><small>${esc(f.purpose || t('fund'))} · <span class="n">${esc(fmtDay(f.issued_on))}</span></small><b class="n">${money(x.bal)} <em>${esc(t('aed'))}</em></b><span class="mut small">${esc(t('balance'))} / <span class="n">${money(f.amount)}</span></span></div><span class="pill ${f.status === 'open' ? 'ok' : ''}">${esc(t(f.status))}</span></div>
    <div class="bar2"><i style="width:${pct}%"></i></div>
    ${x.list.map(e => `<div class="li"><span class="rqI k-petty">${ico('wallet', 16)}</span><div><b>${esc(t(e.category))}</b><small><span class="n">${esc(fmtDay(e.spend_date))}</span>${e.description ? ' · ' + esc(e.description) : ''}</small></div><span><b class="n">${money(e.amount)}</b> ${pill(e.status)}${e.status === 'pending' ? ` <button class="btn link small" type="button" data-pdel="${e.id}">${esc(t('delete'))}</button>` : ''}</span></div>`).join('') || `<p class="mut small">${esc(t('none'))}</p>`}</section>`; }).join('') : `<div class="empty">${esc(t('noFunds'))}</div>`}`;
  const b = $('#mpAdd', m); if (b) b.onclick = () => A.pettyForm();
  $$('[data-pdel]', m).forEach(x => x.onclick = async () => { try { await q(sb.from('petty_entries').delete().eq('id', x.dataset.pdel)); route(); } catch (e) { fail(e); } });
};

/* =====================================================================
   COMPANY EXPENSES
   ===================================================================== */
const CCATS = ['rent', 'utilities', 'telecom', 'office_supplies', 'marketing', 'travel', 'government', 'maintenance', 'software', 'hospitality', 'other'];
let ceMonth = null;
views.companyExpenses = async m => {
  ceMonth = ceMonth || dubai().slice(0, 7);
  const from = ceMonth + '-01', to = addDays(new Date(Date.UTC(+ceMonth.slice(0, 4), +ceMonth.slice(5, 7), 1)).toISOString().slice(0, 10), -1);
  const [rows, offs] = await Promise.all([q(sb.from('company_expenses').select('*').gte('spend_date', from).lte('spend_date', to).order('spend_date', { ascending: false })), safe(q(sb.from('offices').select('id,name,company_id')))]);
  const vis = rows.filter(r => inFilter(r.company_id)), total = vis.reduce((s, r) => s + Number(r.amount), 0);
  const byCat = CCATS.map(c => [c, vis.filter(r => r.category === c).reduce((s, r) => s + Number(r.amount), 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  m.innerHTML = `<div class="top"><h1>${esc(t('companyExpenses'))}</h1><div class="tools"><input type="month" id="ceM" class="inp" value="${ceMonth}"><button class="btn pri" type="button" id="ceNew">${ico('plus', 16)} ${esc(t('newExpenseCo'))}</button></div></div>
  <div class="cols"><div id="ceList"></div><section class="card"><h2>${esc(t('byCategory'))}</h2><div class="stTot"><span>${esc(t('monthTotal'))}</span><b class="n">${money(total)} <em>${esc(t('aed'))}</em></b></div>
  ${byCat.map(([c, v]) => `<div class="hb"><span>${esc(t(c))}</span><b class="n">${money(v)}</b><i style="width:${total ? v / total * 100 : 0}%"></i></div>`).join('') || `<p class="mut">${esc(t('none'))}</p>`}</section></div>`;
  $('#ceList').innerHTML = table([{ h: t('spend_date'), f: r => `<span class="n">${esc(r.spend_date)}</span>` }, { h: t('category'), f: r => esc(t(r.category)) }, { h: t('vendor'), f: r => esc(r.vendor || '') }, { h: t('branch'), f: r => esc((offs.find(o => o.id === r.office_id) || {}).name || '') },
    { h: t('amount'), r: 1, f: r => money(r.amount) }, { h: t('description'), f: r => `${esc(r.description || '')}${r.receipt_path ? ` <button class="btn link small" type="button" data-rc="${esc(r.receipt_path)}">📎</button>` : ''}` }, { h: '', f: r => `<button class="btn link small" type="button" data-cdel="${r.id}">${esc(t('delete'))}</button>` }], vis);
  $('#ceM').onchange = e => { ceMonth = e.target.value || ceMonth; route(); };
  $$('[data-rc]', m).forEach(b => b.onclick = () => A.openFile(b.dataset.rc));
  $$('[data-cdel]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('delete'))) return; try { await q(sb.from('company_expenses').delete().eq('id', b.dataset.cdel)); route(); } catch (e) { fail(e); } });
  $('#ceNew').onclick = () => { const cos = hrCos(); const CS = [['company_id', 'select', { req: 1, blank: false, label: t('company'), opts: A.coOpts(), def: S.filter || cos[0]?.id }], ['office_id', 'select', { label: t('branch'), opts: offs.filter(o => cos.some(c => c.id === o.company_id)).map(o => [o.id, `${o.name} · ${cname(coById(o.company_id))}`]) }],
    ['category', 'select', { req: 1, blank: false, opts: opt(CCATS) }], ['spend_date', 'date', { req: 1, def: dubai() }], ['amount', 'number', { req: 1, attrs: ' step="0.01" min="0.01"' }], ['vendor', 'text', {}], ['description', 'text', { full: 1 }], ['file', 'file', { label: t('receipt') }]];
    modal(t('newExpenseCo'), `<div class="grid">${fields(CS)}</div>`, async f => { const o = readForm(f, CS); const file = f.elements.file.files[0]; if (file) o.receipt_path = await A.uploadFile(`companies/${o.company_id}`, file, 'expense'); await q(sb.from('company_expenses').insert(o)); toast(t('saved')); route(); }); };
};

/* =====================================================================
   ASSIGNMENTS & SHIFT CHANGES
   ===================================================================== */
let asTab = 'branch';
views.assignments = async m => {
  const [oa, sc, offs, sh] = await Promise.all([safe(q(sb.from('office_assignments').select('*').order('date_from', { ascending: false }).limit(500))), safe(q(sb.from('shift_change_requests').select('*').order('created_at', { ascending: false }).limit(500))),
    safe(q(sb.from('offices').select('id,name,company_id'))), safe(q(sb.from('shifts').select('id,name,start_time,end_time')))]);
  const d0 = dubai(), phase = a => a.date_to < d0 ? 'ended' : a.date_from > d0 ? 'upcoming' : 'current';
  m.innerHTML = `<div class="top"><h1>${esc(t('assignments'))}</h1><div class="tools"><div class="seg" id="asSeg"></div>${anyHR() ? `<button class="btn pri" type="button" id="asNew">${ico('plus', 16)} ${esc(t('newAssign'))}</button>` : ''}</div></div><div id="asBody"></div>`;
  const draw = () => {
    if (asTab === 'branch') $('#asBody').innerHTML = `<p class="mut small">${esc(t('assignHint'))}</p>` + table([{ h: t('employee'), f: a => `<span class="pc">${av(a.person_id, 'sm')}<a href="#person-${a.person_id}">${esc(pn(a.person_id))}</a></span>` }, { h: t('branch'), f: a => esc((offs.find(o => o.id === a.office_id) || {}).name || '') },
      { h: t('date_from'), f: a => `<span class="n">${esc(fmtDay(a.date_from))}</span>` }, { h: t('date_to'), f: a => `<span class="n">${esc(fmtDay(a.date_to))}</span>` }, { h: t('status'), f: a => `<span class="pill ${phase(a) === 'current' ? 'ok' : phase(a) === 'upcoming' ? 'info' : ''}">${esc(t(phase(a)))}</span>` }, { h: t('note'), f: a => esc(a.note || '') },
      { h: '', f: a => isHR(a.company_id) ? `<button class="btn link small" type="button" data-adel="${a.id}">${esc(t('delete'))}</button>` : '' }], oa.filter(a => inFilter(a.company_id)));
    else $('#asBody').innerHTML = table([{ h: t('employee'), f: r => `<span class="pc">${av(r.person_id, 'sm')}<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a></span>` }, { h: t('date'), f: r => `<span class="n">${esc(fmtDay(r.day))}</span>` },
      { h: t('toShift'), f: r => { const s = sh.find(x => x.id === r.shift_id); return s ? `${esc(s.name)} <span class="n" dir="ltr">${tm(s.start_time)}–${tm(s.end_time)}</span>` : esc(t('dayOffShift')); } }, { h: t('reason'), f: r => esc(r.reason || '') }, { h: t('status'), f: r => pill(r.status) },
      { h: '', f: r => r.status === 'pending' && (isHR(r.company_id) || isMyReport(r.person_id)) ? `<div class="list"><button class="btn small rqYes" type="button" data-sd="${r.id}|1">${esc(t('approve'))}</button><button class="btn small rqNo" type="button" data-sd="${r.id}|0">${esc(t('reject'))}</button></div>` : '' }], sc.filter(r => inFilter(r.company_id)));
    $$('[data-adel]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('delete'))) return; try { await q(sb.from('office_assignments').delete().eq('id', b.dataset.adel)); route(); } catch (e) { fail(e); } });
    $$('[data-sd]', m).forEach(b => b.onclick = async () => { const [id, ok] = b.dataset.sd.split('|'); try { await q(sb.rpc('decide_shift_change', { p_id: id, p_approve: ok === '1' })); A.refreshCounts(); route(); } catch (e) { fail(e); } });
  };
  seg($('#asSeg'), [['branch', t('branchAssign')], ['shift', t('shiftChanges')]], asTab, v => { asTab = v; draw(); });
  const nb = $('#asNew'); if (nb) nb.onclick = () => { const AS = [['person_id', 'select', { req: 1, label: t('employee'), opts: personOpts().filter(([id]) => (personById(id).employments || []).some(e => isHR(e.company_id))) }], ['office_id', 'select', { req: 1, label: t('branch'), opts: offs.filter(o => isHR(o.company_id)).map(o => [o.id, `${o.name} · ${cname(coById(o.company_id))}`]) }],
    ['date_from', 'date', { req: 1, def: d0 }], ['date_to', 'date', { req: 1, def: addDays(d0, 6) }], ['note', 'text', { full: 1 }]];
    modal(t('newAssign'), `<p class="mut small">${esc(t('assignHint'))}</p><div class="grid">${fields(AS)}</div>`, async f => { const o = readForm(f, AS); const off = offs.find(x => x.id === o.office_id); await q(sb.from('office_assignments').insert({ ...o, company_id: off.company_id })); toast(t('saved')); route(); }); };
  draw();
};

/* =====================================================================
   DASHBOARDS — manager statistics + employee balance
   ===================================================================== */
const statTile = (href, label, n, icon, tone, sub) => `<a class="sTile t-${tone}" href="${href}"><span class="sL">${esc(label)}</span><b class="n">${n}</b>${sub ? `<small>${sub}</small>` : ''}<span class="sI">${ico(icon, 22)}</span><span class="sMore">${esc(t('showAll'))}</span></a>`;
const prevDash = views.dashboard;
views.dashboard = async m => {
  await prevDash(m);
  if (!isStaff()) return;
  let lb = []; try { lb = (await q(sb.rpc('live_board'))).filter(r => inFilter(r.company_id)); } catch (e) {}
  const C = st => lb.filter(r => st.includes(r.state)).length, present = ['at_office', 'at_home', 'checked_out', 'on_break', 'on_permission'];
  const late = lb.filter(r => present.includes(r.state) && r.minutes_late > 0).length, onTime = lb.filter(r => present.includes(r.state) && !(r.minutes_late > 0)).length;
  const cn = A.counts || {};
  const html = `<section class="mStats"><div class="mHead"><h2>${esc(t('statistics'))}</h2></div>
  <a class="bigTile" href="#liveBoard"><span>${esc(t('employeesNow'))}</span><b class="n">${lb.length}</b><span class="sI">${ico('users', 28)}</span><span class="pillW">${esc(t('showAll'))}</span></a>
  <div class="sGrid">${statTile('#liveBoard', t('onTime'), onTime, 'check', 'ok')}${statTile('#liveBoard', t('lateNow'), late, 'hourglass', 'red')}${statTile('#liveBoard', t('notSigned'), C(['missing']), 'absent', 'amb')}${statTile('#liveBoard', t('remoteNow'), lb.filter(r => r.state === 'at_home').length, 'wifi', 'blue')}${statTile('#liveBoard', t('onLeaveNow'), C(['on_leave']), 'plane', 'yel')}${statTile('#liveBoard', t('dayOffNow'), C(['day_off']), 'cal', 'gray')}</div>
  <div class="mHead"><h2>${esc(t('pendingReqs'))}</h2><a class="btn link small" href="#requests">${esc(t('showAll'))}</a></div>
  <div class="rGrid">${[['permission', cn.perm], ['leave', cn.leave], ['correction', cn.corr], ['overtime', cn.ot], ['wfh', cn.wfh], ['shift', cn.shc], ...(anyHR() ? [['claim', cn.exp], ['loan', cn.loan], ['petty', cn.pet]] : [])].filter(([k]) => kOn(k)).map(([k, n]) => `<a class="rTile" href="#requests" data-rk="${k}"><span class="rqI k-${k}">${ico(KIND_ICON[k], 16)}</span><span>${esc(t('k_' + k))}</span><b class="n">${n || 0}</b><em>${esc(t('seeMore'))} ›</em></a>`).join('')}</div></section>`;
  const top = $('.top', m); top ? top.insertAdjacentHTML('afterend', html) : m.insertAdjacentHTML('afterbegin', html);
  $$('[data-rk]', m).forEach(a => a.onclick = () => { rqKind = a.dataset.rk; rqSt = 'pending'; });
};

const prevHome = views.myHome;
views.myHome = async m => {
  await prevHome(m);
  const me = S.me?.person_id; if (!me) return;
  const [ms, bal] = await Promise.all([safe(q(sb.rpc('my_month_stats'))), safe(q(sb.rpc('my_leave_balances', { p_person: me })))]);
  const s = ms && !Array.isArray(ms) ? ms : {}; const b = k => (bal || []).find(x => x.leave_type === k);
  const f1 = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
  const pct = s.target_min ? Math.min(100, s.worked_min / s.target_min * 100) : 0;
  const monthTxt = new Date().toLocaleDateString(loc(), { month: 'long', timeZone: 'Asia/Dubai' });
  const tile = (href, n, unit, label, icon, tone) => `<a class="eTile t-${tone}" href="${href}"><b class="n">${n}<small>${esc(unit || '')}</small></b><span>${esc(label)}</span><span class="sI">${ico(icon, 20)}</span></a>`;
  const html = `<section class="eStats">
    <h2 class="mh2">${esc(t('empBalance'))}</h2>
    <div class="balRow">${['annual', 'sick', 'emergency'].filter(k => b(k)).slice(0, 2).map(k => `<a href="#myLeave"><b class="n">${f1(b(k).balance)}</b><span>${esc(ltName(k))}</span></a>`).join('')}<a href="#myAttendance"><b class="n">${f1((s.perm_min || 0) / 60)}</b><span>${esc(t('permUsed'))}</span></a></div>
    <a class="hoursCard" href="#myAttendance"><div><b class="n">${Math.round((s.worked_min || 0) / 60)}<small> / ${Math.round((s.target_min || 0) / 60)}</small></b><span>${esc(t('hoursMonth'))}</span></div><em>${esc(monthTxt)}</em><div class="hBar"><i style="width:${pct}%"></i></div><span class="sI">${ico('clock', 26)}</span></a>
    <div class="eGrid">
      ${tile('#myAttendance', s.absent ?? '—', A.lang === 'ar' ? ' يوم' : ' days', t('absentDays'), 'absent', 'red')}
      ${tile('#myAttendance', s.wfh_days ?? '—', A.lang === 'ar' ? ' يوم' : ' days', t('remoteUsed'), 'wifi', 'blue')}
      ${tile('#myAttendance', s.late_min ?? '—', A.lang === 'ar' ? ' د' : ' min', t('lateMin'), 'hourglass', 'amb')}
      ${tile('#myAttendance', hmTxt(s.ot_min), '', t('otAccepted'), 'bolt', 'ok')}
      ${tile('#myAttendance', hmTxt(s.break_min), '', t('breakTime'), 'clockPlus', 'yel')}
      ${A.feat('tasks') ? tile('#tasks', s.open_tasks ?? 0, '', t('openTasks'), 'kanban', 'vio') : ''}
      ${Number(s.petty_balance) > 0 && A.feat('pettyCash') ? tile('#myPetty', money(s.petty_balance), ' ' + t('aed'), t('pettyBal'), 'wallet', 'gray') : ''}
    </div></section>`;
  const hero = $('.hero', m); hero ? hero.insertAdjacentHTML('afterend', html) : m.insertAdjacentHTML('afterbegin', html);
};

/* =====================================================================
   SHELL: desktop top bar (date, clock, user) + mobile tab bar with the "+" button
   ===================================================================== */
let clockIv = null;
function topBar() {
  const bar = $('.bar'); if (!bar || !S.me) return;
  if (!$('#tbExtra', bar)) {
    bar.insertAdjacentHTML('beforeend', `<div class="tbExtra" id="tbExtra"><span class="tbPill" id="tbDate"></span><span class="tbPill n" id="tbTime" dir="ltr"></span><button type="button" class="tbPill tbLang" data-lang></button><span class="tbUser" id="tbUser"></span></div>`);
    if (S.me?.person_id) bar.insertAdjacentHTML('beforeend', `<button class="btn dark tbNew" type="button" id="tbNew">${ico('plus', 16)} ${esc(t('newRequest'))}</button>`);
    const nb = $('#tbNew', bar); if (nb) nb.onclick = () => A.newRequest();
    clearInterval(clockIv); clockIv = setInterval(tick, 1000);
  }
  const me = personById(S.me.person_id); const name = me ? pname(me) : (S.user?.email || '');
  $('#tbUser').innerHTML = `<span>${esc(name)}</span>${me ? av(me.id) : `<span class="mav" style="--h:210">${esc((S.user?.email || '?')[0].toUpperCase())}</span>`}`;
  $('.tbLang').textContent = A.lang === 'ar' ? 'EN' : 'ع'; const nb = $('#tbNew'); if (nb) nb.innerHTML = `${ico('plus', 16)} ${esc(t('newRequest'))}`;
  tick();
}
function tick() { const d = new Date(); const a = $('#tbDate'), b = $('#tbTime'); if (!a) return;
  a.textContent = d.toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' });
  b.textContent = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Dubai' }); }

function mobileNav() {
  const n = $('#mNav'); if (!n || n.hidden) return;
  const staff = isStaff();
  const tabs = staff ? [['dashboard', 'home', 'dashboard'], A.feat('requests') ? ['requests', 'inbox', 'requests'] : ['liveBoard', 'pin', 'liveBoard'], null, A.feat('tasks') ? ['tasks', 'kanban', 'tasks'] : ['employees', 'users', 'employees'], ['more', 'grid']]
                     : [['myHome', 'spark', 'tb_myHome'], ['myRequests', 'inbox', 'tb_myRequests'], null, ['myAttendance', 'clock', 'tb_myAttendance'], ['more', 'grid']];
  const sig = (staff ? 's' : 'e') + A.lang + A.feat('requests') + A.feat('tasks');
  if (n.dataset.maw !== sig) {
    n.innerHTML = tabs.map(x => !x ? `<button type="button" class="fab" id="mFab" aria-label="${esc(t('newRequest'))}">${ico('plus', 26)}</button>`
      : x[0] === 'more' ? `<a href="#" data-more>${ico(x[1])}<span>${esc(t('more'))}</span></a>` : `<a href="#${x[0]}" data-m="${x[0]}">${ico(x[1])}<span>${esc(t(x[2]))}</span></a>`).join('');
    n.dataset.maw = sig; $('#mFab').onclick = () => S.me?.person_id ? A.newRequest() : A.feat('tasks') ? A.taskForm() : null;
  }
  const v = (location.hash.slice(1) || '').split('-')[0]; $$('#mNav [data-m]').forEach(a => a.classList.toggle('on', a.dataset.m === v));
}
document.addEventListener('hr:route', () => { if (!S.me) return; topBar(); setTimeout(mobileNav, 0); petty(); });
document.addEventListener('click', e => { if (e.target.closest('[data-lang]')) setTimeout(() => { const n = $('#mNav'); if (n) n.dataset.maw = ''; mobileNav(); topBar(); }, 30); });
let pettyChecked = false;
async function petty() { if (pettyChecked || !S.me?.person_id) return; pettyChecked = true; try { const r = await q(sb.from('petty_funds').select('id').eq('person_id', S.me.person_id).limit(1)); if (r.length) { S.hasPetty = true; A.drawNav(); } } catch (e) {} }
})();
