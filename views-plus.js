/* HR System — QR check-in & branch kiosk, violations & disciplinary actions, overtime requests */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, parseD, fmtT, pill, pn, pname, personById, coById, cname,
  isHR, anyHR, hrCos, inFilter, filterCos, fields, readForm, modal, confirmBox, views, route, seg, table } = A;

Object.assign(A.D, {
  qr_mode: ['التحقق برمز QR في الفرع', 'QR check at this branch'], qr_off: ['غير مفعّل', 'Off'], qr_flag: ['مطلوب (يُسجَّل ملاحظة إن لم يُمسح)', 'Required (flag if not scanned)'],
  kioskLink: ['رابط شاشة الفرع', 'Branch screen link'], kioskHint: ['افتح هذا الرابط على جهاز لوحي ثابت في الفرع. الرمز يتغير كل 30 ثانية، ويمسحه الموظف من التطبيق قبل تسجيل الحضور أو الانصراف.', 'Open this link on a tablet fixed in the branch. The code changes every 30 seconds; employees scan it in the app before checking in or out.'],
  openLink: ['فتح', 'Open'], rotateKey: ['إلغاء الرابط القديم وإنشاء جديد', 'Revoke and create a new link'],
  scanQr: ['مسح رمز الفرع', 'Scan branch code'], scanHint: ['وجّه الكاميرا إلى الرمز المعروض على شاشة الفرع', 'Point the camera at the code on the branch screen'],
  qrOk: ['تم التحقق من الفرع', 'Branch verified'], f_no_qr: ['دون مسح رمز الفرع', 'Branch code not scanned'], cameraFail: ['تعذّر تشغيل الكاميرا. اسمح للتطبيق باستخدامها.', 'Camera unavailable. Allow camera access.'],
  kioskTitle: ['سجّل حضورك', 'Check in'], kioskSub: ['افتح التطبيق ← حضوري ← مسح رمز الفرع', 'Open the app → My attendance → Scan branch code'], kioskBad: ['رابط الشاشة غير صالح. اطلب رابطًا جديدًا من الموارد البشرية.', 'This screen link is not valid. Ask HR for a new one.'],
  discipline: ['المخالفات والإنذارات', 'Violations & warnings'], violationRules: ['قواعد المخالفات', 'Violation rules'], evaluate: ['فحص المخالفات', 'Check violations'],
  metric: ['المقياس', 'Metric'], threshold: ['يُطبَّق عند', 'When reaching'], action: ['الإجراء', 'Action'], deduction_days: ['أيام الخصم', 'Deduction days'], active: ['مفعّل', 'Active'],
  m_late_days: ['أيام التأخير في الشهر', 'Late days in the month'], m_late_minutes: ['دقائق التأخير في الشهر', 'Late minutes in the month'], m_absent_days: ['أيام الغياب في الشهر', 'Absent days in the month'],
  m_early_days: ['أيام الخروج المبكر في الشهر', 'Early-leave days in the month'], m_flag_days: ['أيام بملاحظات حضور في الشهر', 'Flagged days in the month'],
  a_verbal: ['تنبيه شفهي', 'Verbal notice'], a_warning: ['إنذار كتابي', 'Written warning'], a_final_warning: ['إنذار نهائي', 'Final warning'], a_deduction: ['خصم من الراتب', 'Salary deduction'], a_note: ['ملاحظة', 'Note'],
  draft: ['مسودة', 'Draft'], issued: ['صدر', 'Issued'], acknowledged: ['تم الإقرار', 'Acknowledged'], cancelled: ['ملغي', 'Cancelled'],
  issue: ['إصدار', 'Issue'], acknowledge: ['أقرّ بالاستلام', 'Acknowledge'], yourComment: ['تعليقك (اختياري)', 'Your comment (optional)'], myNotices: ['الإجراءات الإدارية', 'Disciplinary notices'],
  rulesHint: ['تُفحص المخالفات تلقائيًا كل ليلة، وتظهر هنا كمسودة. لا يرى الموظف شيئًا قبل أن تصدره الموارد البشرية. احرص على أن تطابق القواعد لائحة الجزاءات المعتمدة في شركتك.', 'Violations are checked every night and appear here as drafts. Employees see nothing until HR issues it. Keep the rules in line with your approved penalty regulations.'],
  newAction: ['إجراء جديد', 'New action'], warningLetter: ['خطاب إنذار', 'Warning letter'], value: ['القيمة', 'Value'],
  overtime: ['طلبات الوقت الإضافي', 'Overtime requests'], newOvertime: ['طلب وقت إضافي', 'Request overtime'], otMinutes: ['المدة (دقيقة)', 'Duration (minutes)'],
  onboardingTab: ['الاستلام والتسليم', 'On/Offboarding'],
});
Object.assign(A.ERR, { QR_INVALID: ['الرمز غير صحيح. امسح الرمز المعروض على شاشة الفرع.', 'Invalid code. Scan the code on the branch screen.'], QR_EXPIRED: ['انتهت صلاحية الرمز. امسح الرمز الحالي.', 'The code expired. Scan the current one.'], KIOSK_INVALID: ['رابط الشاشة غير صالح.', 'Invalid screen link.'] });

const ico = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.I[k] || ''}</svg>`;
const loadScript = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
const dubai = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const sponsorCo = pid => { const p = personById(pid); return p && ((p.employments || []).find(e => e.is_sponsor && e.status !== 'terminated') || (p.employments || [])[0])?.company_id; };
const isMyReport = pid => personById(pid)?.employments?.some(e => e.manager_person_id === S.me?.person_id);
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js', JSQR = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
const pageBase = () => location.origin + location.pathname;

/* =================== branch kiosk (no login) =================== */
A.kiosk = async () => {
  const [, office, key] = location.hash.match(/^#kiosk-([0-9a-f-]{36})-([0-9a-f]+)$/i) || [];
  document.body.className = 'kioskMode'; document.body.innerHTML = `<main class="kiosk"><div class="aur" aria-hidden="true"><i></i><i></i><i></i></div><div class="kBox"><p class="kCo" id="kCo"></p><h1>${t('kioskTitle')}</h1><div class="kQr" id="kQr"></div><div class="kBar"><i id="kBar"></i></div><p class="kSub">${t('kioskSub')}</p><p class="kTime n" id="kTime"></p></div></main>`;
  const lang = document.documentElement; lang.dir = A.lang === 'ar' ? 'rtl' : 'ltr';
  if (!office) { $('#kQr').innerHTML = `<p>${t('kioskBad')}</p>`; return; }
  try { await loadScript(QR_LIB); } catch (e) { $('#kQr').textContent = e.message; return; }
  let left = 0;
  const draw = async () => {
    try { const r = await q(sb.rpc('kiosk_token', { p_office: office, p_key: key })); const qr = qrcode(0, 'M'); qr.addData(r.token); qr.make();
      $('#kQr').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); $('#kCo').textContent = `${A.lang === 'ar' ? r.company : r.company_en} · ${r.office}`; left = r.expires_in; setTimeout(draw, Math.max(1, r.expires_in) * 1000 + 300);
    } catch (e) { $('#kQr').innerHTML = `<p>${esc(A.errMsg(e))}</p>`; setTimeout(draw, 15000); }
  };
  setInterval(() => { left = Math.max(0, left - 1); const b = $('#kBar'); if (b) b.style.width = (left / 30 * 100) + '%'; $('#kTime').textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }); }, 1000);
  draw();
};

// HR: link for the branch screen
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-kiosk]'); if (!b) return;
  try { const show = async rotate => { const id = await q(sb.rpc('kiosk_link', { p_office: b.dataset.kiosk, p_rotate: !!rotate })); return `${pageBase()}#kiosk-${id}`; };
    let url = await show(false);
    const f = modal(t('kioskLink'), `<p class="mut">${t('kioskHint')}</p><div class="fld"><input id="kUrl" dir="ltr" readonly value="${esc(url)}"></div>`, null,
      { extra: `<button type="button" class="btn" id="kCopy">${A.D.copy ? t('copy') : 'Copy'}</button><a class="btn" id="kOpen" target="_blank" rel="noopener" href="${esc(url)}">${t('openLink')}</a><button type="button" class="btn danger" id="kRot">${t('rotateKey')}</button>` });
    $('#kCopy', f).onclick = async () => { try { await navigator.clipboard.writeText($('#kUrl', f).value); toast(t('copied')); } catch (x) { $('#kUrl', f).select(); } };
    $('#kRot', f).onclick = async () => { if (!await confirmBox(t('rotateKey') + '?', t('rotateKey'))) return; url = await show(true); $('#kUrl', f).value = url; $('#kOpen', f).href = url; toast(t('saved')); };
  } catch (x) { fail(x); }
});

/* =================== employee: scan the branch code =================== */
async function scanQr() {
  const f = modal(t('scanQr'), `<p class="mut small">${t('scanHint')}</p><div class="scanBox"><video id="qrV" playsinline muted></video><span class="scanFrame"></span></div>`, null, { onClose: () => stop() });
  let stream, raf, done = false;
  const stop = () => { done = true; cancelAnimationFrame(raf); stream && stream.getTracks().forEach(x => x.stop()); };
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); } catch (e) { toast(t('cameraFail'), true); f.close(); return null; }
  const v = $('#qrV', f); v.srcObject = stream; await v.play();
  const det = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
  if (!det) await loadScript(JSQR).catch(() => {});
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  return new Promise(res => {
    const tick = async () => {
      if (done) return res(null);
      try {
        let txt = null;
        if (det) { const r = await det.detect(v); txt = r[0]?.rawValue || null; }
        else if (window.jsQR && v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const img = cx.getImageData(0, 0, cv.width, cv.height); txt = jsQR(img.data, img.width, img.height)?.data || null; }
        if (txt && txt.startsWith('HRQR1.')) { stop(); f.close(); return res(txt); }
      } catch (e) { /* keep trying */ }
      raf = requestAnimationFrame(tick);
    };
    tick();
  });
}
A.scanQr = async () => { const tok = await scanQr(); if (!tok) return false; try { const r = await q(sb.rpc('qr_scan', { p_token: tok })); toast(`${t('qrOk')}: ${r.office}`); return true; } catch (e) { fail(e); return false; } };

/* =================== disciplinary =================== */
const ACTS = ['verbal', 'warning', 'final_warning', 'deduction', 'note'], METRICS = ['late_days', 'late_minutes', 'absent_days', 'early_days', 'flag_days'];
let dcMonth = null, dcSt = 'draft';
views.discipline = async m => {
  dcMonth = dcMonth || dubai().slice(0, 7);
  const rows = (await q(sb.from('disciplinary_actions').select('*').eq('period', dcMonth + '-01').order('created_at', { ascending: false }))).filter(r => inFilter(r.company_id));
  m.innerHTML = `<div class="top"><div><h1>${t('discipline')}</h1><p>${t('rulesHint')}</p></div><div class="tools"><label class="fld"><input type="month" id="dcM" value="${dcMonth}"></label><button class="btn" id="dcEval" type="button">${t('evaluate')}</button><button class="btn pri" id="dcNew" type="button">+ ${t('newAction')}</button></div></div><div class="seg" id="dcSeg" style="margin-bottom:12px"></div><div id="dcList"></div>`;
  const draw = () => { const list = rows.filter(r => dcSt === 'all' || r.status === dcSt);
    $('#dcList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a><div class="mut small">${esc(coById(r.company_id)?.code || '')}</div>` },
      { h: t('action'), f: r => `<b>${t('a_' + r.action)}</b>${r.deduction_days > 0 ? ` <span class="mut small">(${r.deduction_days} ${t('days')})</span>` : ''}` },
      { h: t('metric'), f: r => r.metric ? `${esc(t('m_' + r.metric))}: <b class="n">${r.metric_value}</b>` : '' }, { h: t('reason'), f: r => esc(r.reason || '') },
      { h: t('status'), f: r => `<span class="pill ${r.status === 'draft' ? 'warn' : r.status === 'cancelled' ? '' : 'ok'}">${t(r.status)}</span>${r.employee_comment ? `<div class="mut small">${esc(r.employee_comment)}</div>` : ''}` },
      { h: '', f: r => `<div class="list">${r.status === 'draft' ? `<button class="btn small ok" type="button" data-di="${r.id}">${t('issue')}</button><button class="btn small" type="button" data-dc="${r.id}">${t('cancel')}</button>` : ''}${['issued', 'acknowledged'].includes(r.status) ? `<button class="btn small" type="button" data-dp="${r.id}">${t('print')}</button>` : ''}</div>` }], list); bind(); };
  const bind = () => {
    $$('[data-di]', m).forEach(b => b.onclick = () => { const r = rows.find(x => x.id === b.dataset.di); const IS = [['reason', 'textarea', { req: 1, full: 1, label: t('reason') }], ['deduction_days', 'number', { attrs: ' step="0.5" min="0" max="5"' }]];
      modal(`${t('issue')} · ${t('a_' + r.action)} · ${pn(r.person_id)}`, `<div class="grid">${fields(IS, { ...r, reason: r.reason || defReason(r) })}</div>`, async f => { const o = readForm(f, IS); await q(sb.from('disciplinary_actions').update({ ...o, deduction_days: Number(o.deduction_days || 0), status: 'issued' }).eq('id', r.id)); toast(t('saved')); A.refreshCounts(); route(); }, { saveLabel: t('issue') }); });
    $$('[data-dc]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('disciplinary_actions').update({ status: 'cancelled' }).eq('id', b.dataset.dc)); A.refreshCounts(); route(); } catch (e) { fail(e); } });
    $$('[data-dp]', m).forEach(b => b.onclick = () => printNotice(rows.find(x => x.id === b.dataset.dp)));
  };
  seg($('#dcSeg'), [['draft', t('draft')], ['issued', t('issued')], ['acknowledged', t('acknowledged')], ['all', t('all')]], dcSt, v => { dcSt = v; draw(); }); draw();
  $('#dcM').onchange = e => { dcMonth = e.target.value; route(); };
  $('#dcEval').onclick = async e => { e.currentTarget.disabled = true; try { let n = 0; for (const c of filterCos().filter(c => isHR(c.id))) n += await q(sb.rpc('evaluate_violations', { p_company: c.id, p_month: dcMonth + '-01' })); toast(`${t('done')}: ${n}`); A.refreshCounts(); route(); } catch (x) { fail(x); e.currentTarget.disabled = false; } };
  $('#dcNew').onclick = () => { const NS = [['person_id', 'select', { req: 1, label: t('employee'), opts: A.personOpts(S.filter) }], ['action', 'select', { req: 1, blank: false, label: t('action'), opts: ACTS.map(a => [a, t('a_' + a)]) }], ['reason', 'textarea', { req: 1, full: 1, label: t('reason') }], ['deduction_days', 'number', { attrs: ' step="0.5" min="0" max="5"' }]];
    modal(t('newAction'), `<div class="grid">${fields(NS)}</div>`, async f => { const o = readForm(f, NS); await q(sb.from('disciplinary_actions').insert({ ...o, deduction_days: Number(o.deduction_days || 0), company_id: sponsorCo(o.person_id), period: dcMonth + '-01', status: 'draft' })); toast(t('saved')); A.refreshCounts(); route(); }); };
};
const defReason = r => r.metric ? `${t('m_' + r.metric)}: ${r.metric_value}` : '';
function printNotice(r) {
  const p = personById(r.person_id), c = coById(r.company_id), emp = (p?.employments || []).find(e => e.company_id === r.company_id) || {};
  const body = `<div class="slip" dir="rtl" style="text-align:right;line-height:2"><h2 style="text-align:center">${esc(c?.name_ar || '')}</h2><p style="text-align:center"><b>${t('a_' + r.action)}</b></p>
    <p>التاريخ: <span class="n">${esc((r.issued_at || r.created_at || '').slice(0, 10))}</span></p><p>إلى الموظف: <b>${esc(p?.full_name_ar || pname(p))}</b>${emp.employee_code ? ` — رمز الموظف: <span class="n">${esc(emp.employee_code)}</span>` : ''}</p>
    <p>نحيطكم علمًا بأنه قد ثبت في حقكم ما يلي: ${esc(r.reason || defReason(r))}.</p>${r.deduction_days > 0 ? `<p>وبناءً عليه تقرر خصم أجر ${r.deduction_days} يوم من راتبكم، وفق لائحة الجزاءات المعتمدة.</p>` : ''}
    <p>نأمل الالتزام بأنظمة العمل وعدم تكرار ذلك، علمًا بأن التكرار قد يترتب عليه إجراء أشد وفق لائحة الجزاءات وقانون العمل.</p>
    <p style="margin-top:40px">الموارد البشرية: ____________________ &nbsp;&nbsp;&nbsp; توقيع الموظف بالاستلام: ____________________</p>${r.acknowledged_at ? `<p class="mut small">أقرّ الموظف بالاستلام إلكترونيًا بتاريخ <span class="n">${esc(r.acknowledged_at.slice(0, 10))}</span>${r.employee_comment ? ` — تعليقه: ${esc(r.employee_comment)}` : ''}</p>` : ''}</div>`;
  modal(t('warningLetter'), body, async () => { window.print(); return 'keep'; }, { saveLabel: t('print'), wide: 1 });
}

// person file tab
A.personTabs.discipline = async (b, { id }) => {
  const rows = await q(sb.from('disciplinary_actions').select('*').eq('person_id', id).order('created_at', { ascending: false }));
  b.innerHTML = table([{ h: t('date'), f: r => `<span class="n">${esc((r.issued_at || r.created_at).slice(0, 10))}</span>` }, { h: t('action'), f: r => t('a_' + r.action) }, { h: t('reason'), f: r => esc(r.reason || defReason(r)) }, { h: t('status'), f: r => `<span class="pill ${r.status === 'draft' ? 'warn' : ''}">${t(r.status)}</span>` }, { h: '', f: r => ['issued', 'acknowledged'].includes(r.status) ? `<button class="btn small" type="button" data-dp="${r.id}">${t('print')}</button>` : '' }], rows);
  $$('[data-dp]', b).forEach(x => x.onclick = () => printNotice(rows.find(r => r.id === x.dataset.dp)));
};

// employee: own notices on the profile page
const prevProfile = views.myProfile;
views.myProfile = async m => {
  await prevProfile(m);
  if (!S.me.person_id) return;
  const rows = await q(sb.from('disciplinary_actions').select('*').eq('person_id', S.me.person_id).order('issued_at', { ascending: false }));
  if (!rows.length) return;
  m.insertAdjacentHTML('beforeend', `<section class="card" style="margin-top:16px"><h2>${t('myNotices')}</h2>${rows.map(r => `<div class="list" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${t('a_' + r.action)}</b> · <span class="n">${esc((r.issued_at || '').slice(0, 10))}</span><div class="small">${esc(r.reason || '')}</div></span><span>${r.status === 'issued' ? `<button class="btn small pri" type="button" data-ack="${r.id}">${t('acknowledge')}</button>` : `<span class="pill ok">${t('acknowledged')}</span>`}</span></div>`).join('')}</section>`);
  $$('[data-ack]', m).forEach(b => b.onclick = () => { const AS = [['comment', 'textarea', { label: t('yourComment'), full: 1 }]]; modal(t('acknowledge'), `<div class="grid">${fields(AS)}</div>`, async f => { await q(sb.rpc('acknowledge_action', { p_id: b.dataset.ack, p_comment: f.elements.comment.value })); toast(t('saved')); route(); }, { saveLabel: t('acknowledge') }); });
};

// configuration → violation rules
A.cfgRules = async body => {
  const rules = (await q(sb.from('violation_rules').select('*').order('metric').order('threshold'))).filter(r => inFilter(r.company_id));
  const RS = [['company_id', 'select', { req: 1, blank: false, label: t('company'), opts: hrCos().map(c => [c.id, cname(c)]) }], ['metric', 'select', { req: 1, blank: false, label: t('metric'), opts: METRICS.map(x => [x, t('m_' + x)]) }], ['threshold', 'number', { req: 1, attrs: ' min="1"' }], ['action', 'select', { req: 1, blank: false, label: t('action'), opts: ACTS.filter(a => a !== 'note').map(a => [a, t('a_' + a)]) }], ['deduction_days', 'number', { attrs: ' step="0.5" min="0" max="5"' }]];
  body.innerHTML = `<p class="mut">${t('rulesHint')}</p><div class="tools" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" id="addR" type="button">+ ${t('add')}</button></div>` +
    table([{ h: t('company'), f: r => esc(coById(r.company_id)?.code || '') }, { h: t('metric'), f: r => esc(t('m_' + r.metric)) }, { h: t('threshold'), r: 1, f: r => r.threshold }, { h: t('action'), f: r => `${t('a_' + r.action)}${r.deduction_days > 0 ? ` (${r.deduction_days})` : ''}` }, { h: t('active'), f: r => `<input type="checkbox" data-ra="${r.id}"${r.is_active ? ' checked' : ''} aria-label="${t('active')}">` }, { h: '', f: r => `<button class="btn small danger" type="button" data-rd="${r.id}">${t('delete')}</button>` }], rules);
  $('#addR').onclick = () => modal(t('violationRules'), `<div class="grid">${fields(RS, { company_id: S.filter || hrCos()[0]?.id, threshold: 3 })}</div>`, async f => { const o = readForm(f, RS); await q(sb.from('violation_rules').insert({ ...o, threshold: Number(o.threshold), deduction_days: Number(o.deduction_days || 0) })); toast(t('saved')); A.cfgRules(body); });
  $$('[data-ra]', body).forEach(c => c.onchange = async () => { try { await q(sb.from('violation_rules').update({ is_active: c.checked }).eq('id', c.dataset.ra)); toast(t('saved')); } catch (e) { fail(e); } });
  $$('[data-rd]', body).forEach(b => b.onclick = async () => { if (!await confirmBox(t('confirmDelete'))) return; try { await q(sb.from('violation_rules').delete().eq('id', b.dataset.rd)); A.cfgRules(body); } catch (e) { fail(e); } });
};

/* =================== overtime =================== */
let otSt = 'pending';
views.overtime = async m => {
  const rows = (await q(sb.from('overtime_requests').select('*').order('day', { ascending: false }).limit(500))).filter(r => inFilter(r.company_id));
  const canDec = r => r.status === 'pending' && (isHR(r.company_id) || isMyReport(r.person_id));
  m.innerHTML = `<div class="top"><h1>${t('overtime')}</h1><div class="tools"><div class="seg" id="otSeg"></div></div></div><div id="otList"></div>`;
  const draw = () => { $('#otList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('date'), f: r => `<span class="n">${esc(r.day)}</span>` }, { h: t('otMinutes'), r: 1, f: r => r.minutes }, { h: t('reason'), f: r => esc(r.reason || '') }, { h: t('status'), f: r => pill(r.status) },
    { h: '', f: r => canDec(r) ? `<div class="list"><button class="btn small ok" type="button" data-od="${r.id}|1">${t('approve')}</button><button class="btn small danger" type="button" data-od="${r.id}|0">${t('reject')}</button></div>` : '' }], rows.filter(r => otSt === 'all' || r.status === otSt));
    $$('[data-od]', m).forEach(b => b.onclick = async () => { const [id, ok] = b.dataset.od.split('|'); try { await q(sb.rpc('decide_overtime', { p_id: id, p_approve: ok === '1' })); A.refreshCounts(); route(); } catch (e) { fail(e); } }); };
  seg($('#otSeg'), [['pending', t('pending')], ['approved', t('approved')], ['rejected', t('rejected')], ['all', t('all')]], otSt, v => { otSt = v; draw(); }); draw();
};

/* =================== employee check-in screen: QR button + overtime card =================== */
const prevMyAtt = views.myAttendance;
views.myAttendance = async m => {
  await prevMyAtt(m);
  const me = S.me.person_id; if (!me) return;
  const tools = $('.clockCard .tools', m), btnIn = $('#doIn', m), btnOut = $('#doOut', m);
  if (tools && (btnIn || btnOut)) {
    tools.insertAdjacentHTML('afterbegin', `<button class="btn big qrBtn" type="button" id="qrBtn">${ico('qr')} ${t('scanQr')}</button>`);
    $('#qrBtn', m).onclick = async () => { if (await A.scanQr()) (btnIn || btnOut)?.click(); };
  }
  const rows = await q(sb.from('overtime_requests').select('*').eq('person_id', me).order('day', { ascending: false }).limit(6));
  const html = `<section class="card" style="margin-top:16px"><h2>${t('overtime')} <button class="btn small" type="button" id="otBtn">+ ${t('newOvertime')}</button></h2>${rows.map(r => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span class="n">${esc(r.day)} · ${r.minutes} ${A.lang === 'ar' ? 'دقيقة' : 'min'}</span><span>${pill(r.status)}${r.status === 'pending' ? ` <button class="btn link small" type="button" data-co="${r.id}">${t('cancel')}</button>` : ''}</span></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section>`;
  const anchor = $('.cols', m); anchor ? anchor.insertAdjacentHTML('beforebegin', html) : m.insertAdjacentHTML('beforeend', html);
  $('#otBtn', m).onclick = () => { const OS = [['day', 'date', { req: 1, def: dubai() }], ['minutes', 'number', { req: 1, label: t('otMinutes'), attrs: ' min="15" max="720" step="15"' }], ['reason', 'text', { req: 1, full: 1 }]];
    modal(t('newOvertime'), `<div class="grid">${fields(OS)}</div>`, async f => { const o = readForm(f, OS); await q(sb.from('overtime_requests').insert({ ...o, minutes: Number(o.minutes), person_id: me, company_id: sponsorCo(me) })); toast(t('saved')); route(); }); };
  $$('[data-co]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('overtime_requests').update({ status: 'cancelled' }).eq('id', b.dataset.co)); route(); } catch (e) { fail(e); } });
};

views.qr = async m => { m.innerHTML = '<div class="loading"><div class="spin"></div></div>'; };
// #qr-<token> links (scanned with the phone camera)
document.addEventListener('hr:route', async () => {
  const mm = location.hash.match(/^#qr-(HRQR1\..+)$/); if (!mm) return;
  try { const r = await q(sb.rpc('qr_scan', { p_token: decodeURIComponent(mm[1]) })); toast(`${t('qrOk')}: ${r.office}`); } catch (e) { fail(e); }
  location.hash = 'myAttendance';
});
})();
