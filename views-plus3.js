/* HR System — helpdesk, surveys, org chart, recruitment, training */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, pill, pn, pname, personById, coById, cname,
  isHR, anyHR, hrCos, inFilter, filterCos, fields, readForm, modal, confirmBox, views, route, seg, table } = A;

Object.assign(A.D, {
  helpdesk: ['مكتب طلبات الموظفين', 'HR helpdesk'], myTickets: ['استفساراتي', 'My requests to HR'], newTicket: ['استفسار جديد', 'New request'], subject: ['الموضوع', 'Subject'],
  category: ['التصنيف', 'Category'], priority: ['الأولوية', 'Priority'], c_hr: ['شؤون الموظفين', 'HR'], c_payroll: ['الرواتب', 'Payroll'], c_documents: ['المستندات والإقامة', 'Documents & visa'],
  c_it: ['الأجهزة والأنظمة', 'IT'], c_facilities: ['المكتب والمرافق', 'Facilities'], c_complaint: ['شكوى', 'Complaint'], c_other: ['أخرى', 'Other'],
  p_normal: ['عادية', 'Normal'], p_high: ['عاجلة', 'Urgent'], in_progress: ['قيد المعالجة', 'In progress'], resolved: ['تم الحل', 'Resolved'], closed: ['مغلق', 'Closed'], open: ['مفتوح', 'Open'],
  message: ['الرسالة', 'Message'], reply: ['رد', 'Reply'], internalNote: ['ملاحظة داخلية (لا يراها الموظف)', 'Internal note (hidden from employee)'], send: ['إرسال', 'Send'],
  assignMe: ['تولَّ الطلب', 'Assign to me'], markResolved: ['تم الحل', 'Mark resolved'], closeTicket: ['إغلاق الطلب', 'Close request'], dueBy: ['الموعد المستهدف', 'Target'], late: ['متأخر', 'Late'],
  surveys: ['الاستبيانات', 'Surveys'], mySurveys: ['استبيانات', 'Surveys'], newSurvey: ['استبيان جديد', 'New survey'], anonymous: ['بدون اسم (لا يظهر اسم المشارك)', 'Anonymous'],
  questions: ['الأسئلة', 'Questions'], addQuestion: ['إضافة سؤال', 'Add question'], q_enps: ['من 0 إلى 10: هل توصي بالعمل لدينا؟', '0–10 recommend'], q_rating: ['تقييم من 1 إلى 5', 'Rating 1–5'],
  q_choice: ['اختيار من متعدد', 'Multiple choice'], q_text: ['إجابة نصية', 'Free text'], options: ['الخيارات (افصل بينها بفاصلة)', 'Options (comma separated)'], publish: ['نشر', 'Publish'], closeSurvey: ['إغلاق', 'Close'],
  results: ['النتائج', 'Results'], responsesN: ['المشاركون', 'Responses'], hiddenResults: ['تظهر النتائج بعد 3 مشاركات على الأقل، حفاظًا على سرية المشاركين.', 'Results appear after at least 3 responses to protect anonymity.'],
  enpsScore: ['مؤشر صافي الترويج (eNPS)', 'eNPS'], promoters: ['المروّجون', 'Promoters'], passives: ['المحايدون', 'Passives'], detractors: ['المنتقدون', 'Detractors'], answer: ['المشاركة', 'Answer'],
  surveyThanks: ['شكرًا لمشاركتك', 'Thank you for your answer'], surveyWaiting: ['استبيان بانتظار مشاركتك', 'A survey is waiting for you'], answered: ['شاركت', 'Answered'],
  orgChart: ['الهيكل التنظيمي', 'Org chart'], noManager: ['بدون مدير مباشر', 'No direct manager'],
  insurance_card_no: ['رقم بطاقة التأمين', 'Insurance card no.'], insurance_expiry: ['انتهاء التأمين', 'Insurance expiry'],
  recruitment: ['التوظيف', 'Recruitment'], newJob: ['وظيفة جديدة', 'New job'], jobTitle: ['المسمى الوظيفي', 'Job title'], openings: ['عدد الشواغر', 'Openings'], on_hold: ['متوقفة', 'On hold'],
  candidates: ['المرشحون', 'Candidates'], newCandidate: ['مرشح جديد', 'New candidate'], full_name: ['الاسم الكامل', 'Full name'], phone: ['الهاتف', 'Phone'], expected_salary: ['الراتب المتوقع', 'Expected salary'],
  notice_period: ['فترة الإشعار', 'Notice period'], current_location: ['مكان الإقامة الحالي', 'Current location'], source: ['المصدر', 'Source'], cv: ['السيرة الذاتية', 'CV'], rating: ['التقييم', 'Rating'],
  s_applied: ['متقدم', 'Applied'], s_screening: ['فرز أولي', 'Screening'], s_interview: ['مقابلة', 'Interview'], s_offer: ['عرض وظيفي', 'Offer'], s_hired: ['تم التعيين', 'Hired'], s_rejected: ['مرفوض', 'Rejected'],
  hire: ['تعيين كموظف', 'Hire'], notes: ['ملاحظات', 'Notes'], addNoteC: ['إضافة ملاحظة', 'Add note'], moveTo: ['نقل إلى', 'Move to'],
  training: ['التدريب', 'Training'], myTraining: ['تدريباتي', 'My training'], newCourse: ['دورة جديدة', 'New course'], courseLink: ['الرابط', 'Link'], duration_hours: ['المدة (ساعات)', 'Duration (hours)'],
  mandatory: ['إلزامية', 'Mandatory'], assign: ['تكليف موظفين', 'Assign employees'], assigned: ['مكلَّف', 'Assigned'], completedN: ['أنهوا الدورة', 'Completed'], markDone: ['أنهيت الدورة', 'Mark completed'],
  certificate: ['الشهادة (اختياري)', 'Certificate (optional)'], due_date: ['آخر موعد', 'Due date'],
});
Object.assign(A.ERR, { SURVEY_DONE: ['شاركت في هذا الاستبيان من قبل.', 'You already answered this survey.'], SURVEY_CLOSED: ['الاستبيان مغلق.', 'This survey is closed.'] });
const CATS = ['hr', 'payroll', 'documents', 'it', 'facilities', 'complaint', 'other'], STAGES = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'];
const fmtDT = s => s ? new Date(s).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const sponsorCo = pid => { const p = personById(pid); return p && ((p.employments || []).find(e => e.is_sponsor && e.status !== 'terminated') || (p.employments || [])[0])?.company_id; };
const stPill = s => `<span class="pill ${s === 'open' ? 'warn' : s === 'in_progress' ? 'info' : s === 'resolved' ? 'ok' : ''}">${t(s)}</span>`;

/* =================== helpdesk =================== */
async function ticketModal(tk, asHR) {
  const msgs = await q(sb.from('ticket_messages').select('*').eq('ticket_id', tk.id).order('created_at'));
  const mineUser = S.user.id;
  const f = modal(`${tk.subject}`, `<p class="mut small" style="margin-top:-8px">${esc(pn(tk.person_id))} · ${t('c_' + tk.category)} · ${t('p_' + tk.priority)} · ${stPill(tk.status)}</p>
    <div class="thread">${msgs.map(x => `<div class="msg${x.author === mineUser ? ' me' : ''}${x.internal ? ' internal' : ''}"><p>${esc(x.body)}</p><small class="n">${esc(fmtDT(x.created_at))}${x.internal ? ' · 🔒' : ''}</small></div>`).join('') || `<p class="mut">${t('none')}</p>`}</div>
    ${tk.status !== 'closed' ? `<div class="grid" style="margin-top:12px">${fields([['body', 'textarea', { full: 1, label: t('reply') }]])}</div>${asHR ? `<label class="fld chk"><input type="checkbox" name="internal"><span>${t('internalNote')}</span></label>` : ''}` : ''}`,
    tk.status !== 'closed' ? async f => { const body = f.elements.body.value.trim(); if (!body) throw new Error(t('message')); await q(sb.from('ticket_messages').insert({ ticket_id: tk.id, body, internal: !!f.elements.internal?.checked })); toast(t('saved')); route(); } : null,
    { saveLabel: t('send'), wide: 1, extra: asHR ? `${!tk.assigned_to ? `<button type="button" class="btn" id="tkMe">${t('assignMe')}</button>` : ''}${tk.status !== 'resolved' ? `<button type="button" class="btn ok" id="tkRes">${t('markResolved')}</button>` : ''}` : (tk.status !== 'closed' ? `<button type="button" class="btn" id="tkClose">${t('closeTicket')}</button>` : '') });
  const upd = async o => { try { await q(sb.from('tickets').update(o).eq('id', tk.id)); f.close(); route(); } catch (e) { fail(e); } };
  $('#tkMe', f)?.addEventListener('click', () => upd({ assigned_to: S.user.id, status: 'in_progress' }));
  $('#tkRes', f)?.addEventListener('click', () => upd({ status: 'resolved' }));
  $('#tkClose', f)?.addEventListener('click', () => upd({ status: 'closed' }));
  if (tk.attachment_path) f.querySelector('.thread').insertAdjacentHTML('afterbegin', `<button class="btn small" type="button" id="tkAtt">📎</button>`), $('#tkAtt', f).onclick = () => A.openFile(tk.attachment_path);
}
let hdSt = 'open';
views.helpdesk = async m => {
  const rows = (await q(sb.from('tickets').select('*').order('created_at', { ascending: false }).limit(500))).filter(r => inFilter(r.company_id));
  const now = new Date();
  m.innerHTML = `<div class="top"><h1>${t('helpdesk')}</h1><div class="tools"><div class="seg" id="hdSeg"></div></div></div><div id="hdList"></div>`;
  const draw = () => { $('#hdList').innerHTML = table([{ h: t('subject'), f: r => `<a href="#" data-tk="${r.id}"><b>${esc(r.subject)}</b></a><div class="mut small">${t('c_' + r.category)}</div>` }, { h: t('employee'), f: r => esc(pn(r.person_id)) },
    { h: t('priority'), f: r => r.priority === 'high' ? `<span class="pill bad">${t('p_high')}</span>` : t('p_normal') }, { h: t('status'), f: r => stPill(r.status) },
    { h: t('dueBy'), f: r => `<span class="n${['open', 'in_progress'].includes(r.status) && new Date(r.due_at) < now ? ' lv-critical' : ''}">${esc(fmtDT(r.due_at))}</span>` }, { h: '', f: r => r.assigned_to === S.user.id ? '👤' : '' }],
    rows.filter(r => hdSt === 'all' || (hdSt === 'open' ? ['open', 'in_progress'].includes(r.status) : r.status === hdSt)));
    $$('[data-tk]', m).forEach(a => a.onclick = e => { e.preventDefault(); ticketModal(rows.find(r => r.id === a.dataset.tk), true); }); };
  seg($('#hdSeg'), [['open', t('open')], ['resolved', t('resolved')], ['closed', t('closed')], ['all', t('all')]], hdSt, v => { hdSt = v; draw(); }); draw();
};
views.myTickets = async m => {
  const me = S.me.person_id; if (!me) { m.innerHTML = `<div class="empty">${t('noProfile')}</div>`; return; }
  const rows = await q(sb.from('tickets').select('*').eq('person_id', me).order('created_at', { ascending: false }));
  m.innerHTML = `<div class="top"><h1>${t('myTickets')}</h1><button class="btn pri" id="tkNew" type="button">+ ${t('newTicket')}</button></div>` +
    table([{ h: t('subject'), f: r => `<a href="#" data-tk="${r.id}"><b>${esc(r.subject)}</b></a><div class="mut small">${t('c_' + r.category)} · <span class="n">${esc(fmtDT(r.created_at))}</span></div>` }, { h: t('status'), f: r => stPill(r.status) }], rows);
  $$('[data-tk]', m).forEach(a => a.onclick = e => { e.preventDefault(); ticketModal(rows.find(r => r.id === a.dataset.tk), false); });
  $('#tkNew').onclick = () => { const TS = [['category', 'select', { req: 1, blank: false, label: t('category'), opts: CATS.map(c => [c, t('c_' + c)]) }], ['priority', 'select', { blank: false, label: t('priority'), opts: [['normal', t('p_normal')], ['high', t('p_high')]] }], ['subject', 'text', { req: 1, full: 1, label: t('subject') }], ['body', 'textarea', { req: 1, full: 1, label: t('message') }], ['file', 'file', { label: t('attachment') }]];
    modal(t('newTicket'), `<div class="grid">${fields(TS)}</div>`, async f => { const o = readForm(f, TS); const file = f.elements.file.files[0]; const att = file ? await A.uploadFile(`people/${me}`, file, 'ticket') : null;
      const tk = await q(sb.from('tickets').insert({ person_id: me, company_id: sponsorCo(me), category: o.category, priority: o.priority || 'normal', subject: o.subject, attachment_path: att }).select().single());
      await q(sb.from('ticket_messages').insert({ ticket_id: tk.id, body: o.body })); toast(t('saved')); route(); }); };
};

/* =================== surveys =================== */
const QT = ['enps', 'rating', 'choice', 'text'];
function surveyEditor(sv) {
  const qs = (sv?.questions || [{ type: 'enps', text: A.lang === 'ar' ? 'ما مدى احتمال أن توصي صديقًا بالعمل في شركتنا؟' : 'How likely are you to recommend working here?' }]).map(x => ({ ...x }));
  const SS = [['title', 'text', { req: 1, full: 1 }], ['description', 'textarea', { full: 1 }], ['company_id', 'select', { blank: !!A.isSuper(), label: t('company'), opts: hrCos().map(c => [c.id, cname(c)]) }], ['closes_at', 'date', { label: t('due_date') }], ['anonymous', 'check', { label: t('anonymous') }]];
  const f = modal(sv ? t('edit') : t('newSurvey'), `<div class="grid">${fields(SS, sv || { anonymous: true, company_id: S.filter || hrCos()[0]?.id })}</div><div class="sec">${t('questions')}</div><div id="qList"></div><button class="btn small" type="button" id="qAdd">+ ${t('addQuestion')}</button>`, async f => {
    const o = readForm(f, SS); o.anonymous = f.elements.anonymous.checked; o.company_id = o.company_id || null; o.questions = qs.filter(x => x.text.trim()).map(x => ({ type: x.type, text: x.text.trim(), ...(x.type === 'choice' ? { options: String(x.options || '').split(/[,،]/).map(s => s.trim()).filter(Boolean) } : {}) }));
    if (!o.questions.length) throw new Error(t('questions'));
    if (sv) await q(sb.from('surveys').update(o).eq('id', sv.id)); else await q(sb.from('surveys').insert(o)); toast(t('saved')); route(); }, { wide: 1 });
  const draw = () => { $('#qList', f).innerHTML = qs.map((x, i) => `<div class="qRow"><select data-qt="${i}">${QT.map(k => `<option value="${k}"${x.type === k ? ' selected' : ''}>${esc(t('q_' + k))}</option>`).join('')}</select><input data-qx="${i}" value="${esc(x.text || '')}" placeholder="${esc(t('questions'))}">${x.type === 'choice' ? `<input data-qo="${i}" value="${esc(Array.isArray(x.options) ? x.options.join('، ') : x.options || '')}" placeholder="${esc(t('options'))}">` : ''}<button type="button" class="btn small danger" data-qd="${i}">✕</button></div>`).join('');
    $$('[data-qt]', f).forEach(s => s.onchange = () => { qs[s.dataset.qt].type = s.value; draw(); }); $$('[data-qx]', f).forEach(s => s.oninput = () => { qs[s.dataset.qx].text = s.value; });
    $$('[data-qo]', f).forEach(s => s.oninput = () => { qs[s.dataset.qo].options = s.value; }); $$('[data-qd]', f).forEach(b => b.onclick = () => { qs.splice(b.dataset.qd, 1); draw(); }); };
  $('#qAdd', f).onclick = () => { qs.push({ type: 'rating', text: '' }); draw(); }; draw();
  if (sv && sv.status !== 'draft') $$('#qList input, #qList select, #qAdd', f).forEach(x => x.disabled = true);
}
async function surveyResults(sv) {
  const r = await q(sb.rpc('survey_results', { p_survey: sv.id }));
  const qhtml = r.hidden ? `<p class="mut">${t('hiddenResults')}</p>` : (r.questions || []).map(x => {
    if (x.type === 'enps') return `<section class="card"><h2>${esc(x.text)}</h2><div class="kpis"><div class="kpi key"><span>${t('enpsScore')}</span><b>${x.score ?? '—'}</b></div><div class="kpi"><span>${t('promoters')}</span><b style="color:var(--ok)">${x.promoters}</b></div><div class="kpi"><span>${t('passives')}</span><b>${x.passives}</b></div><div class="kpi"><span>${t('detractors')}</span><b class="lv-critical">${x.detractors}</b></div></div></section>`;
    if (x.type === 'rating') { const mx = Math.max(1, ...x.dist); return `<section class="card"><h2>${esc(x.text)} <span class="n">${x.avg ?? '—'} / 5</span></h2>${x.dist.map((v, i) => `<div class="kv"><span>${'★'.repeat(i + 1)}</span><div class="hbar"><i style="width:${v / mx * 100}%"></i></div><b class="n">${v}</b></div>`).join('')}</section>`; }
    if (x.type === 'choice') { const ent = Object.entries(x.counts || {}); const mx = Math.max(1, ...ent.map(e => e[1])); return `<section class="card"><h2>${esc(x.text)}</h2>${ent.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><div class="hbar"><i style="width:${v / mx * 100}%"></i></div><b class="n">${v}</b></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section>`; }
    return `<section class="card"><h2>${esc(x.text)}</h2>${(x.answers || []).map(a => `<p class="quote">${esc(a)}</p>`).join('') || `<p class="mut">${t('none')}</p>`}</section>`;
  }).join('');
  modal(`${t('results')} · ${sv.title}`, `<p>${t('responsesN')}: <b class="n">${r.responses}</b> / <span class="n">${r.invited}</span></p><div class="resGrid">${qhtml}</div>`, null, { wide: 1 });
}
views.surveys = async m => {
  const rows = (await q(sb.from('surveys').select('*').order('created_at', { ascending: false }))).filter(s => !s.company_id || inFilter(s.company_id));
  const can = s => s.company_id ? isHR(s.company_id) : A.isSuper();
  m.innerHTML = `<div class="top"><h1>${t('surveys')}</h1><button class="btn pri" id="svNew" type="button">+ ${t('newSurvey')}</button></div>` +
    table([{ h: t('title'), f: s => `<b>${esc(s.title)}</b><div class="mut small">${s.company_id ? esc(coById(s.company_id)?.code || '') : t('allCompanies')}${s.anonymous ? ' · 🔒' : ''}</div>` }, { h: t('status'), f: s => `<span class="pill ${s.status === 'open' ? 'ok' : s.status === 'draft' ? 'warn' : ''}">${t(s.status === 'open' ? 'open' : s.status)}</span>` }, { h: t('due_date'), f: s => `<span class="n">${esc(s.closes_at || '')}</span>` },
      { h: '', f: s => `<div class="list">${can(s) && s.status === 'draft' ? `<button class="btn small" type="button" data-se="${s.id}">${t('edit')}</button><button class="btn small ok" type="button" data-sp="${s.id}">${t('publish')}</button>` : ''}${s.status !== 'draft' ? `<button class="btn small" type="button" data-sr="${s.id}">${t('results')}</button>` : ''}${can(s) && s.status === 'open' ? `<button class="btn small" type="button" data-sc="${s.id}">${t('closeSurvey')}</button>` : ''}</div>` }], rows);
  $('#svNew').onclick = () => surveyEditor(null);
  const sv = id => rows.find(s => s.id === id);
  $$('[data-se]', m).forEach(b => b.onclick = () => surveyEditor(sv(b.dataset.se)));
  $$('[data-sr]', m).forEach(b => b.onclick = () => surveyResults(sv(b.dataset.sr)).catch(fail));
  $$('[data-sp]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('surveys').update({ status: 'open' }).eq('id', b.dataset.sp)); toast(t('done')); route(); } catch (e) { fail(e); } });
  $$('[data-sc]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('surveys').update({ status: 'closed' }).eq('id', b.dataset.sc)); route(); } catch (e) { fail(e); } });
};
const openSurveys = async () => { const me = S.me?.person_id; if (!me) return []; const [sv, done] = await Promise.all([q(sb.from('surveys').select('*').eq('status', 'open')), q(sb.from('survey_respondents').select('survey_id').eq('person_id', me))]); const d = new Set(done.map(x => x.survey_id)); const td = new Date().toISOString().slice(0, 10); return sv.filter(s => (!s.closes_at || s.closes_at >= td) && (!s.company_id || (personById(me)?.employments || []).some(e => e.company_id === s.company_id))).map(s => ({ ...s, done: d.has(s.id) })); };
views.mySurveys = async m => {
  const list = await openSurveys();
  m.innerHTML = `<div class="top"><h1>${t('mySurveys')}</h1></div>` + (list.map(s => `<section class="card" style="margin-bottom:12px"><h2>${esc(s.title)} ${s.done ? `<span class="pill ok">${t('answered')}</span>` : ''}</h2>${s.description ? `<p class="mut">${esc(s.description)}</p>` : ''}${s.anonymous ? `<p class="small">🔒 ${t('anonymous')}</p>` : ''}${s.done ? '' : `<button class="btn pri" type="button" data-ans="${s.id}">${t('answer')}</button>`}</section>`).join('') || `<div class="empty">${t('none')}</div>`);
  $$('[data-ans]', m).forEach(b => b.onclick = () => answerSurvey(list.find(s => s.id === b.dataset.ans)));
};
function answerSurvey(s) {
  const ans = s.questions.map(() => null);
  const qh = (x, i) => x.type === 'enps' ? `<div class="scale">${[...Array(11)].map((_, v) => `<button type="button" data-a="${i}" data-v="${v}" class="${v <= 6 ? 'd' : v <= 8 ? 'p' : 'g'}">${v}</button>`).join('')}</div>`
    : x.type === 'rating' ? `<div class="stars">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-a="${i}" data-v="${v}" aria-label="${v}">★</button>`).join('')}</div>`
    : x.type === 'choice' ? `<div class="list">${(x.options || []).map(o => `<button type="button" class="pill" data-a="${i}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`
    : `<textarea data-at="${i}" rows="3" style="width:100%"></textarea>`;
  const f = modal(s.title, `${s.anonymous ? `<p class="small">🔒 ${t('anonymous')}</p>` : ''}${s.questions.map((x, i) => `<div class="qBox"><b>${i + 1}. ${esc(x.text)}</b>${qh(x, i)}</div>`).join('')}`, async () => {
    $$('[data-at]', f).forEach(tx => { ans[tx.dataset.at] = tx.value.trim(); });
    await q(sb.rpc('submit_survey', { p_survey: s.id, p_answers: ans })); toast(t('surveyThanks')); route(); }, { saveLabel: t('send'), wide: 1 });
  $$('[data-a]', f).forEach(b => b.onclick = () => { const i = b.dataset.a; ans[i] = isNaN(b.dataset.v) || s.questions[i].type === 'choice' ? b.dataset.v : Number(b.dataset.v); $$(`[data-a="${i}"]`, f).forEach(x => x.classList.toggle('on', s.questions[i].type === 'rating' ? Number(x.dataset.v) <= ans[i] : x === b)); });
}
// banner on "My space"
const prevHome = views.myHome;
views.myHome = async m => {
  await prevHome(m);
  try { const pend = (await openSurveys()).filter(s => !s.done); if (pend.length) $('.tiles', m)?.insertAdjacentHTML('afterend', `<a class="hol" href="#mySurveys" style="text-decoration:none;color:inherit"><span>✦</span><div><small>${t('surveyWaiting')}</small><b>${esc(pend[0].title)}</b></div><b>${A.lang === 'ar' ? '←' : '→'}</b></a>`); } catch (e) { /* ignore */ }
};

/* =================== org chart =================== */
views.orgChart = async m => {
  const cos = filterCos().filter(c => isHR(c.id) || A.isMgr());
  let co = S.filter || cos[0]?.id;
  const draw = () => {
    const ppl = S.people.filter(p => (p.employments || []).some(e => e.company_id === co && e.status !== 'terminated'));
    const emp = p => p.employments.find(e => e.company_id === co);
    const ids = new Set(ppl.map(p => p.id)), kids = {};
    ppl.forEach(p => { const mg = emp(p).manager_person_id; const k = mg && ids.has(mg) ? mg : 'root'; (kids[k] = kids[k] || []).push(p); });
    const node = (p, depth) => { const e = emp(p), ch = (kids[p.id] || []).sort((a, b) => pname(a).localeCompare(pname(b))); return `<li><a class="oc" href="#person-${p.id}"><span class="av sm">${esc(A.initials(p))}</span><span><b>${esc(pname(p))}</b><small>${esc(L(e.job_title_ar, e.job_title_en) || '')}</small></span>${ch.length ? `<em class="n">${ch.length}</em>` : ''}</a>${ch.length && depth < 12 ? `<ul>${ch.map(c => node(c, depth + 1)).join('')}</ul>` : ''}</li>`; };
    const roots = (kids.root || []).sort((a, b) => (kids[b.id] || []).length - (kids[a.id] || []).length);
    $('#ocBody').innerHTML = `<ul class="org">${roots.map(p => node(p, 0)).join('')}</ul>`;
  };
  m.innerHTML = `<div class="top"><h1>${t('orgChart')}</h1><div class="tools"><div class="seg" id="ocSeg"></div></div></div><div id="ocBody" class="card"></div>`;
  seg($('#ocSeg'), cos.map(c => [c.id, c.code]), co, v => { co = v; draw(); }); draw();
};

/* =================== dependants: insurance fields =================== */
const prevDeps = A.personTabs.dependents;
A.personTabs.dependents = async (b, ctx) => {
  await prevDeps(b, ctx);
  const rows = await q(sb.from('dependents').select('id,full_name,insurance_card_no,insurance_expiry').eq('person_id', ctx.id));
  if (!rows.length) return;
  b.insertAdjacentHTML('beforeend', `<h2 style="font-size:16px;margin:16px 0 8px">${t('insurance_card_no')}</h2>` + table([{ h: t('full_name'), f: d => esc(d.full_name) }, { h: t('insurance_card_no'), f: d => `<span class="n" dir="ltr">${esc(d.insurance_card_no || '—')}</span>` }, { h: t('insurance_expiry'), f: d => `<span class="n${d.insurance_expiry && A.daysLeft(d.insurance_expiry) < 30 ? ' lv-critical' : ''}">${esc(d.insurance_expiry || '—')}</span>` }, { h: '', f: d => ctx.canEdit ? `<button class="btn small" type="button" data-di="${d.id}">${t('edit')}</button>` : '' }], rows));
  $$('[data-di]', b).forEach(x => x.onclick = () => { const d = rows.find(r => r.id === x.dataset.di); const IS = [['insurance_card_no', 'text', { ltr: 1 }], ['insurance_expiry', 'date']]; modal(`${t('insurance_card_no')} · ${d.full_name}`, `<div class="grid">${fields(IS, d)}</div>`, async f => { await q(sb.from('dependents').update(readForm(f, IS)).eq('id', d.id)); toast(t('saved')); A.personTabs.dependents(b, ctx); }); });
};

/* =================== recruitment =================== */
let rcJob = null;
views.recruitment = async m => {
  const [jobs, cands] = await Promise.all([q(sb.from('job_openings').select('*').order('created_at', { ascending: false })), q(sb.from('candidates').select('*').order('created_at', { ascending: false }))]);
  const js = jobs.filter(j => inFilter(j.company_id)); if (!rcJob || !js.some(j => j.id === rcJob)) rcJob = js.find(j => j.status === 'open')?.id || js[0]?.id;
  const job = js.find(j => j.id === rcJob), cs = cands.filter(c => c.job_id === rcJob);
  m.innerHTML = `<div class="top"><h1>${t('recruitment')}</h1><div class="tools"><button class="btn" id="jbNew" type="button">+ ${t('newJob')}</button>${job ? `<button class="btn pri" id="cdNew" type="button">+ ${t('newCandidate')}</button>` : ''}</div></div>
    <div class="jobs">${js.map(j => `<button type="button" class="jobChip${j.id === rcJob ? ' on' : ''}" data-jb="${j.id}"><b>${esc(j.title)}</b><small>${esc(coById(j.company_id)?.code || '')} · ${cands.filter(c => c.job_id === j.id && c.stage !== 'rejected').length} · ${t(j.status === 'open' ? 'open' : j.status)}</small></button>`).join('') || `<div class="empty">${t('none')}</div>`}</div>
    ${job ? `<div class="tools" style="margin:8px 0 12px"><span class="mut small">${t('openings')}: <b class="n">${job.openings}</b></span><button class="btn small" type="button" id="jbEdit">${t('edit')}</button></div>
      <div class="kanban">${STAGES.map(st => `<section class="col"><h3>${t('s_' + st)} <span class="n">${cs.filter(c => c.stage === st).length}</span></h3>${cs.filter(c => c.stage === st).map(c => `<button type="button" class="cand" data-cd="${c.id}"><b>${esc(c.full_name)}</b><small>${esc([c.nationality, c.current_location].filter(Boolean).join(' · '))}</small>${c.rating ? `<span class="stars small">${'★'.repeat(c.rating)}</span>` : ''}</button>`).join('')}</section>`).join('')}</div>` : ''}`;
  $$('[data-jb]', m).forEach(b => b.onclick = () => { rcJob = b.dataset.jb; route(); });
  const JS = [['company_id', 'select', { req: 1, blank: false, label: t('company'), opts: hrCos().map(c => [c.id, cname(c)]) }], ['title', 'text', { req: 1, label: t('jobTitle') }], ['openings', 'number', { def: 1, attrs: ' min="1"' }], ['status', 'select', { blank: false, opts: [['open', t('open')], ['on_hold', t('on_hold')], ['closed', t('closed')]] }], ['description', 'textarea', { full: 1 }]];
  $('#jbNew').onclick = () => modal(t('newJob'), `<div class="grid">${fields(JS, { company_id: S.filter || hrCos()[0]?.id, status: 'open' })}</div>`, async f => { const r = await q(sb.from('job_openings').insert({ ...readForm(f, JS), openings: Number(f.elements.openings.value || 1) }).select().single()); rcJob = r.id; toast(t('saved')); route(); }, { wide: 1 });
  $('#jbEdit')?.addEventListener('click', () => modal(t('edit'), `<div class="grid">${fields(JS, job)}</div>`, async f => { await q(sb.from('job_openings').update({ ...readForm(f, JS), openings: Number(f.elements.openings.value || 1) }).eq('id', job.id)); toast(t('saved')); route(); }, { wide: 1 }));
  const CS = [['full_name', 'text', { req: 1 }], ['phone', 'tel', { ltr: 1 }], ['email', 'email', { ltr: 1 }], ['nationality', 'text', { ltr: 1, attrs: ' maxlength="2"' }], ['current_location', 'text'], ['notice_period', 'text'], ['expected_salary', 'number'], ['source', 'text'], ['file', 'file', { label: t('cv'), accept: '.pdf,.doc,.docx,image/*' }]];
  $('#cdNew')?.addEventListener('click', () => modal(t('newCandidate'), `<div class="grid">${fields(CS)}</div>`, async f => { const o = readForm(f, CS); const file = f.elements.file.files[0]; delete o.file; if (file) o.cv_path = await A.uploadFile(`companies/${job.company_id}`, file, 'cv'); if (o.nationality) o.nationality = o.nationality.toUpperCase(); await q(sb.from('candidates').insert({ ...o, expected_salary: o.expected_salary ? Number(o.expected_salary) : null, job_id: job.id, company_id: job.company_id })); toast(t('saved')); route(); }, { wide: 1 }));
  $$('[data-cd]', m).forEach(b => b.onclick = () => candidateModal(cs.find(c => c.id === b.dataset.cd), job));
};
async function candidateModal(c, job) {
  const notes = await q(sb.from('candidate_notes').select('*').eq('candidate_id', c.id).order('created_at'));
  const f = modal(c.full_name, `<dl class="dl">${[['phone', c.phone], ['email', c.email], ['nationality', c.nationality], ['current_location', c.current_location], ['notice_period', c.notice_period], ['expected_salary', c.expected_salary], ['source', c.source]].map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${esc(v ?? '—')}</dd></div>`).join('')}</dl>
    <div class="tools" style="margin:10px 0">${c.cv_path ? `<button class="btn small" type="button" id="cdCv">📄 ${t('cv')}</button>` : ''}<span class="stars" id="cdRate">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-rv="${v}" class="${v <= (c.rating || 0) ? 'on' : ''}" aria-label="${v}">★</button>`).join('')}</span></div>
    <div class="sec">${t('moveTo')}</div><div class="list">${STAGES.filter(s => s !== 'hired').map(s => `<button type="button" class="pill${c.stage === s ? ' info' : ''}" data-stg="${s}">${t('s_' + s)}</button>`).join('')}</div>
    <div class="sec">${t('notes')}</div><div class="thread">${notes.map(n => `<div class="msg"><p>${esc(n.body)}</p><small class="n">${esc(fmtDT(n.created_at))}</small></div>`).join('') || `<p class="mut">${t('none')}</p>`}</div>
    <div class="grid" style="margin-top:8px">${fields([['note', 'textarea', { full: 1, label: t('addNoteC') }]])}</div>`,
    async f => { const body = f.elements.note.value.trim(); if (body) await q(sb.from('candidate_notes').insert({ candidate_id: c.id, body })); route(); },
    { wide: 1, extra: c.stage !== 'hired' ? `<button type="button" class="btn ok" id="cdHire">${t('hire')}</button>` : '' });
  $('#cdCv', f)?.addEventListener('click', () => A.openFile(c.cv_path));
  $$('[data-rv]', f).forEach(b => b.onclick = async () => { try { await q(sb.from('candidates').update({ rating: Number(b.dataset.rv) }).eq('id', c.id)); $$('[data-rv]', f).forEach(x => x.classList.toggle('on', Number(x.dataset.rv) <= Number(b.dataset.rv))); } catch (e) { fail(e); } });
  $$('[data-stg]', f).forEach(b => b.onclick = async () => { try { await q(sb.from('candidates').update({ stage: b.dataset.stg }).eq('id', c.id)); f.close(); route(); } catch (e) { fail(e); } });
  $('#cdHire', f)?.addEventListener('click', () => { f.close(); const parts = c.full_name.trim().split(/\s+/); const HS = [['first_name_en', 'text', { req: 1, ltr: 1 }], ['last_name_en', 'text', { req: 1, ltr: 1 }], ['work_email', 'email', { ltr: 1 }], ['employee_code', 'text', { ltr: 1 }], ['hire_date', 'date', { req: 1, def: today() }]];
    modal(`${t('hire')} · ${c.full_name}`, `<div class="grid">${fields(HS, { first_name_en: parts[0], last_name_en: parts.slice(1).join(' ') || parts[0], work_email: c.email })}</div>`, async f2 => { const o = readForm(f2, HS);
      const pid = await q(sb.rpc('create_employee', { p_person: { first_name_en: o.first_name_en, last_name_en: o.last_name_en, work_email: o.work_email || null, mobile: c.phone || null, nationality: c.nationality || null },
        p_employment: { company_id: job.company_id, employee_code: o.employee_code || null, job_title_en: job.title, hire_date: o.hire_date, department_id: job.department_id, office_id: job.office_id, is_sponsor: true } }));
      await q(sb.from('candidates').update({ stage: 'hired', hired_person_id: pid }).eq('id', c.id)); toast(t('saved')); await A.reload(true); location.hash = 'person-' + pid; }); });
}

/* =================== training =================== */
views.training = async m => {
  const [courses, asg] = await Promise.all([q(sb.from('courses').select('*').order('created_at', { ascending: false })), q(sb.from('course_assignments').select('*'))]);
  const list = courses.filter(c => !c.company_id || inFilter(c.company_id));
  const can = c => c.company_id ? isHR(c.company_id) : A.isSuper();
  m.innerHTML = `<div class="top"><h1>${t('training')}</h1>${hrCos().length ? `<button class="btn pri" id="crNew" type="button">+ ${t('newCourse')}</button>` : ''}</div>` +
    table([{ h: t('title'), f: c => `<b>${esc(c.title)}</b>${c.mandatory ? ` <span class="pill warn">${t('mandatory')}</span>` : ''}<div class="mut small">${c.company_id ? esc(coById(c.company_id)?.code || '') : t('allCompanies')}${c.duration_hours ? ` · ${c.duration_hours} h` : ''}</div>` },
      { h: t('assigned'), r: 1, f: c => asg.filter(a => a.course_id === c.id).length }, { h: t('completedN'), r: 1, f: c => { const a = asg.filter(x => x.course_id === c.id); const d = a.filter(x => x.status === 'completed').length; return `${d} <span class="mut small">(${a.length ? Math.round(d / a.length * 100) : 0}%)</span>`; } },
      { h: '', f: c => hrCos().length ? `<div class="list"><button class="btn small" type="button" data-ca="${c.id}">${t('assign')}</button><button class="btn small" type="button" data-cv="${c.id}">${t('view')}</button>${can(c) ? `<button class="btn small" type="button" data-ce="${c.id}">${t('edit')}</button>` : ''}</div>` : '' }], list);
  const CS = [['title', 'text', { req: 1, full: 1 }], ['description', 'textarea', { full: 1 }], ['link', 'url', { ltr: 1, label: t('courseLink') }], ['duration_hours', 'number', { attrs: ' step="0.5" min="0"' }], ['company_id', 'select', { blank: !!A.isSuper(), label: t('company'), opts: hrCos().map(c => [c.id, cname(c)]) }], ['mandatory', 'check']];
  const save = c => modal(c ? t('edit') : t('newCourse'), `<div class="grid">${fields(CS, c || { company_id: S.filter || hrCos()[0]?.id })}</div>`, async f => { const o = readForm(f, CS); o.mandatory = f.elements.mandatory.checked; o.company_id = o.company_id || null; o.duration_hours = o.duration_hours ? Number(o.duration_hours) : null; if (c) await q(sb.from('courses').update(o).eq('id', c.id)); else await q(sb.from('courses').insert(o)); toast(t('saved')); route(); }, { wide: 1 });
  $('#crNew')?.addEventListener('click', () => save(null));
  $$('[data-ce]', m).forEach(b => b.onclick = () => save(list.find(c => c.id === b.dataset.ce)));
  $$('[data-cv]', m).forEach(b => b.onclick = () => { const a = asg.filter(x => x.course_id === b.dataset.cv); modal(list.find(c => c.id === b.dataset.cv).title, table([{ h: t('employee'), f: x => esc(pn(x.person_id)) }, { h: t('due_date'), f: x => `<span class="n">${esc(x.due_date || '')}</span>` }, { h: t('status'), f: x => `<span class="pill ${x.status === 'completed' ? 'ok' : 'warn'}">${t(x.status === 'completed' ? 'completed' : 'assigned')}</span>` }, { h: '', f: x => x.certificate_path ? `<button class="btn small" type="button" data-cert="${esc(x.certificate_path)}">📄</button>` : '' }], a), null, { wide: 1 }); $$('[data-cert]').forEach(x => x.onclick = () => A.openFile(x.dataset.cert)); });
  $$('[data-ca]', m).forEach(b => b.onclick = () => { const c = list.find(x => x.id === b.dataset.ca); const ppl = S.people.filter(p => (p.employments || []).some(e => e.status !== 'terminated' && isHR(e.company_id) && (!c.company_id || e.company_id === c.company_id) && inFilter(e.company_id))); const sel = new Set();
    const f = modal(`${t('assign')} · ${c.title}`, `<div class="grid">${fields([['due', 'date', { label: t('due_date') }]])}</div><label class="fld chk"><input type="checkbox" id="caAll"><span>${t('selectAll') || 'All'}</span></label><div class="tbl scroll" style="max-height:46vh"><table><tbody>${ppl.map(p => `<tr><td style="width:36px"><input type="checkbox" data-cp="${p.id}" aria-label="${esc(pname(p))}"></td><td>${esc(pname(p))}</td></tr>`).join('')}</tbody></table></div>`, async f => { if (!sel.size) throw new Error(t('none_selected') || 'Select'); const n = await q(sb.rpc('assign_course', { p_course: c.id, p_people: [...sel], p_due: f.elements.due.value || null })); toast(`${t('saved')}: ${n}`); route(); }, { wide: 1 });
    $$('[data-cp]', f).forEach(x => x.onchange = () => x.checked ? sel.add(x.dataset.cp) : sel.delete(x.dataset.cp));
    $('#caAll', f).onchange = e => $$('[data-cp]', f).forEach(x => { x.checked = e.target.checked; x.onchange(); }); });
};
views.myTraining = async m => {
  const me = S.me.person_id; if (!me) { m.innerHTML = `<div class="empty">${t('noProfile')}</div>`; return; }
  const [asg, courses] = await Promise.all([q(sb.from('course_assignments').select('*').eq('person_id', me)), q(sb.from('courses').select('*'))]);
  const cById = id => courses.find(c => c.id === id) || {};
  m.innerHTML = `<div class="top"><h1>${t('myTraining')}</h1></div>` + (asg.map(a => { const c = cById(a.course_id); return `<section class="card" style="margin-bottom:12px"><h2>${esc(c.title || '')} <span class="pill ${a.status === 'completed' ? 'ok' : 'warn'}">${t(a.status === 'completed' ? 'completed' : 'assigned')}</span></h2>${c.description ? `<p class="mut">${esc(c.description)}</p>` : ''}<p class="small">${c.duration_hours ? `${c.duration_hours} h · ` : ''}${a.due_date ? `${t('due_date')}: <span class="n">${esc(a.due_date)}</span>` : ''}</p><div class="tools">${c.link ? `<a class="btn" href="${esc(c.link)}" target="_blank" rel="noopener">${t('openLink') || 'Open'}</a>` : ''}${a.status !== 'completed' ? `<button class="btn pri" type="button" data-done="${a.id}">${t('markDone')}</button>` : ''}</div></section>`; }).join('') || `<div class="empty">${t('none')}</div>`);
  $$('[data-done]', m).forEach(b => b.onclick = () => modal(t('markDone'), `<div class="grid">${fields([['file', 'file', { label: t('certificate'), accept: '.pdf,image/*' }]])}</div>`, async f => { const file = f.elements.file.files[0]; const path = file ? await A.uploadFile(`people/${me}`, file, 'cert') : null; await q(sb.rpc('complete_course', { p_assignment: b.dataset.done, p_certificate: path })); toast(t('saved')); route(); }));
};
})();
