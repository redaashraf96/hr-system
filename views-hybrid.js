/* HR System — hybrid attendance: live board, WFH requests, check-in screen, devices, home location */
(() => {
const A = App, { sb, S, t, L, esc, $, $$, q, toast, fail, today, addDays, parseD, fmtT, pill, pn, pname, personById, coById, cn, isHR, anyHR, inFilter, fields, readForm, modal, confirmBox, views, route, seg, table } = A;
Object.assign(A.D, {
  liveBoard: ['الحضور المباشر', 'Live board'], wfhRequests: ['طلبات العمل من المنزل', 'Work from home'], newWfh: ['طلب عمل من المنزل', 'Request work from home'],
  at_office: ['في المكتب', 'At office'], at_home: ['من المنزل', 'From home'], checked_out: ['انصرف', 'Checked out'], missing: ['لم يسجل حضور', 'Not checked in'], not_started: ['لم يبدأ دوامه', 'Not started yet'], on_leave: ['في إجازة', 'On leave'], day_off: ['راحة', 'Day off'],
  office: ['المكتب / الفرع', 'Office / branch'], home: ['من المنزل', 'From home'], mode: ['مكان العمل', 'Work location'], expected: ['المتوقع', 'Planned'], lateBy: ['متأخر', 'Late'], flagsT: ['ملاحظات', 'Flags'], refresh: ['تحديث', 'Refresh'], onlyIssues: ['المشاكل فقط', 'Issues only'],
  f_outside_office: ['خارج نطاق الفرع', 'Outside office radius'], f_wrong_branch: ['فرع غير المخصص له', 'Wrong branch'], f_no_location: ['دون موقع', 'No location'], f_low_accuracy: ['موقع غير دقيق', 'Low GPS accuracy'], f_new_device: ['جهاز جديد', 'New phone'], f_shared_device: ['جهاز استخدمه موظف آخر اليوم', 'Phone used by another employee today'], f_device_changed: ['جهاز مختلف عن جهاز الحضور', 'Different phone than check-in'], f_home_unapproved: ['من المنزل دون موافقة', 'Home without approval'], f_home_not_set: ['موقع المنزل غير محفوظ', 'Home location not saved'], f_away_from_home: ['بعيد عن عنوان المنزل', 'Away from home address'], f_no_offices: ['لا توجد إحداثيات للفروع', 'No branch coordinates'], f_auto_checkout: ['انصراف تلقائي', 'Auto check-out'], f_no_device: ['جهاز غير معروف', 'Unknown device'], f_out: ['عند الانصراف', 'at check-out'],
  devices: ['الأجهزة', 'Devices'], blocked: ['محظور', 'Blocked'], block: ['حظر', 'Block'], homeLocation: ['موقع المنزل', 'Home location'], setHome: ['حفظ موقع المنزل', 'Save my home location (at home)'], resetHome: ['مسح موقع المنزل', 'Reset home location'], homeSaved: ['موقع المنزل محفوظ', 'Home location saved'], homeHint: ['اضغط هذا الزر وأنت في منزلك. لا يمكن تغييره بعد الحفظ إلا عن طريق الموارد البشرية.', 'Press this while you are at home. Only HR can change it afterwards.'],
  todayPlan: ['خطة اليوم', 'Today’s plan'], homeApproved: ['العمل من المنزل موافق عليه اليوم', 'Work from home approved today'], selfie: ['صورة شخصية', 'Selfie'], takeSelfie: ['التقط صورة', 'Take a selfie'], locating: ['جارٍ تحديد الموقع…', 'Getting your location…'], overLimit: ['يتجاوز حد أيام العمل من المنزل', 'Over the weekly home limit'], weekLimit: ['أيام العمل من المنزل المسموحة أسبوعيًا', 'Home days allowed per week'],
  wfh_days_per_week: ['أيام العمل من المنزل المسموحة أسبوعيًا', 'Home days per week'], home_radius_m: ['نطاق المنزل (متر)', 'Home radius (m)'], require_selfie: ['الصورة الشخصية مطلوبة', 'Selfie required'], never: ['أبدًا', 'Never'], always: ['دائمًا', 'Always'], auto_checkout_hours: ['انصراف تلقائي بعد نهاية الدوام بـ (ساعات)', 'Auto check-out after shift end (hours)'], late_alert_minutes: ['تنبيه التأخير بعد (دقيقة)', 'Late alert after (minutes)'],
  installApp: ['ثبّت التطبيق على هاتفك', 'Install the app on your phone'], installHint: ['iPhone: زر المشاركة ← إضافة إلى الشاشة الرئيسية. Android: القائمة ⋮ ← تثبيت التطبيق.', 'iPhone: Share → Add to Home Screen. Android: menu ⋮ → Install app.'],
});
const flagTxt = f => f.startsWith('out_') ? `${t('f_' + f.slice(4))} (${t('f_out')})` : t('f_' + f);
const BAD = ['no_qr', 'outside_office', 'wrong_branch', 'home_unapproved', 'away_from_home', 'shared_device', 'device_changed', 'no_location'];
const flagPills = fl => { fl = (fl || []).filter((f, i, a) => a.findIndex(x => flagTxt(x) === flagTxt(f)) === i); return fl.length ? `<span class="flagWrap">${fl.map(f => `<span class="pill ${BAD.includes(f.replace(/^out_/, '')) ? 'bad' : 'warn'}">${esc(flagTxt(f))}</span>`).join('')}</span>` : ''; };
A.flagPills = flagPills;

/* ---------- live board ---------- */
let boardTimer = null, issuesOnly = false;
views.liveBoard = async m => {
  clearInterval(boardTimer);
  try { await sb.rpc('close_open_attendance'); } catch (e) { /* not critical */ }
  const [rows, offices] = await Promise.all([q(sb.rpc('live_board')), q(sb.from('offices').select('id,name,company_id'))]);
  const off = id => offices.find(o => o.id === id)?.name || '';
  const vis = rows.filter(r => inFilter(r.company_id));
  const C = k => vis.filter(r => r.state === k).length;
  const late = vis.filter(r => (r.state === 'at_office' || r.state === 'at_home') && r.minutes_late > 0).length;
  const issues = r => r.state === 'missing' || (r.flags || []).length || r.minutes_late > 0 && ['at_office', 'at_home'].includes(r.state) || (r.state === 'at_home' && r.expected_mode !== 'home');
  const order = { missing: 0, at_home: 1, at_office: 2, on_break: 2, on_permission: 3, not_started: 3, checked_out: 4, on_leave: 5, day_off: 6 };
  const list = vis.filter(r => !issuesOnly || issues(r)).sort((a, b) => (order[a.state] - order[b.state]) || pn(a.person_id).localeCompare(pn(b.person_id)));
  const stCls = { at_office: 'ok', at_home: 'info', on_break: 'warn', on_permission: 'warn', checked_out: '', missing: 'bad', not_started: '', on_leave: 'info', day_off: '' };
  m.innerHTML = `<div class="top"><div><h1>${t('liveBoard')}</h1><p class="n">${esc(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dubai', weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }))}</p></div><div class="tools"><label class="fld chk"><input type="checkbox" id="issOnly"${issuesOnly ? ' checked' : ''}><span>${t('onlyIssues')}</span></label><button class="btn" id="rf" type="button">${t('refresh')}</button></div></div>
  <div class="kpis"><div class="kpi"><span>${t('at_office')}</span><b style="color:var(--ok)">${C('at_office')}</b></div><div class="kpi"><span>${t('at_home')}</span><b style="color:var(--acc)">${C('at_home')}</b></div><div class="kpi key"><span>${t('missing')}</span><b>${C('missing')}</b></div><div class="kpi"><span>${t('lateBy')}</span><b class="lv-warning">${late}</b></div><div class="kpi"><span>${t('on_leave')} · ${t('day_off')}</span><b>${C('on_leave') + C('day_off')}</b></div><div class="kpi"><span>${t('checked_out')}</span><b>${C('checked_out')}</b></div></div>` +
    table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}"><b>${esc(pn(r.person_id))}</b></a><div class="mut small">${esc(coById(r.company_id)?.code || '')}</div>` },
      { h: t('status'), f: r => `<span class="pill ${stCls[r.state]}">${esc(t(r.state))}</span>${r.leave_type ? ` <span class="mut small">${esc(A.ltName(r.leave_type))}</span>` : ''}` },
      { h: t('expected'), f: r => `<span class="n">${r.shift_start ? r.shift_start.slice(0, 5) + '–' + (r.shift_end || '').slice(0, 5) : ''}</span><div class="mut small">${r.expected_mode === 'home' ? t('home') : esc(off(r.expected_office_id) || t('office'))}</div>` },
      { h: t('checkIn'), f: r => `<span class="n">${fmtT(r.check_in)}</span>${r.minutes_late > 0 && ['at_office', 'at_home', 'checked_out', 'missing'].includes(r.state) ? ` <span class="pill ${r.state === 'missing' ? 'bad' : 'warn'} n">+${r.minutes_late}′</span>` : ''}` },
      { h: t('mode'), f: r => r.mode ? (r.mode === 'home' ? `<span class="pill info">${t('home')}</span>` : `<span class="pill">${esc(off(r.office_id) || t('office'))}</span>`) : '' },
      { h: t('checkOut'), f: r => `<span class="n">${fmtT(r.check_out)}</span>` },
      { h: t('flagsT'), f: r => `${flagPills(r.flags)}${r.selfie_in_path ? ` <button class="btn link small" type="button" data-self="${esc(r.selfie_in_path)}">📷</button>` : ''}` }], list);
  $('#rf').onclick = () => route();
  $('#issOnly').onchange = e => { issuesOnly = e.target.checked; route(); };
  $$('[data-self]', m).forEach(b => b.onclick = () => A.openFile(b.dataset.self));
  boardTimer = setInterval(() => { if (location.hash.slice(1) === 'liveBoard' && !document.querySelector('.modal')) route(); else clearInterval(boardTimer); }, 60000);
};

/* ---------- WFH requests ---------- */
let wfSt = 'pending';
views.wfhRequests = async m => {
  const rows = (await q(sb.from('wfh_requests').select('*').order('day', { ascending: false }).limit(500))).filter(r => inFilter(r.company_id));
  const canDec = r => r.status === 'pending' && (isHR(r.company_id) || personById(r.person_id)?.employments.some(e => e.manager_person_id === S.me.person_id));
  m.innerHTML = `<div class="top"><h1>${t('wfhRequests')}</h1><div class="tools"><div class="seg" id="wfSeg"></div>${anyHR() ? `<button class="btn pri" id="addWf" type="button">+ ${t('newWfh')}</button>` : ''}</div></div><div id="wfList"></div>`;
  const draw = () => { $('#wfList').innerHTML = table([{ h: t('employee'), f: r => `<a href="#person-${r.person_id}">${esc(pn(r.person_id))}</a>` }, { h: t('date'), f: r => `<span class="n">${esc(r.day)}</span> <span class="mut small">${esc(parseD(r.day).toLocaleDateString(A.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' }))}</span>` }, { h: t('reason'), f: r => esc(r.reason || '') }, { h: t('status'), f: r => `${pill(r.status)}${r.over_limit ? ` <span class="pill warn">${t('overLimit')}</span>` : ''}` },
    { h: '', f: r => canDec(r) ? `<div class="list"><button class="btn small ok" type="button" data-wd="${r.id}|1">${t('approve')}</button><button class="btn small danger" type="button" data-wd="${r.id}|0">${t('reject')}</button></div>` : '' }], rows.filter(r => wfSt === 'all' || r.status === wfSt));
    $$('[data-wd]', m).forEach(b => b.onclick = async () => { const [id, ok] = b.dataset.wd.split('|'); try { await q(sb.rpc('decide_wfh', { p_id: id, p_approve: ok === '1' })); A.refreshCounts(); route(); } catch (e) { fail(e); } }); };
  seg($('#wfSeg'), [['pending', t('pending')], ['approved', t('approved')], ['rejected', t('rejected')], ['all', t('all')]], wfSt, v => { wfSt = v; draw(); }); draw();
  $('#addWf')?.addEventListener('click', () => { const WS = [['person_id', 'select', { req: 1, label: t('employee'), opts: A.personOpts(S.filter) }], ['day', 'date', { req: 1, def: today() }], ['reason', 'text', { full: 1 }]]; modal(t('newWfh'), `<div class="grid">${fields(WS)}</div>`, async f => { const o = readForm(f, WS); const p = personById(o.person_id); const co = (p.employments.find(e => e.is_sponsor) || p.employments[0]).company_id; await q(sb.from('wfh_requests').insert({ ...o, company_id: co, status: 'approved', decided_by: S.user.id })); toast(t('saved')); route(); }); });
};

/* ---------- employee check-in screen (replaces the simple one) ---------- */
views.myAttendance = async m => {
  if (!S.me.person_id) { m.innerHTML = `<div class="empty">${t('noProfile')}</div>`; return; }
  const me = S.me.person_id, dubai = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
  const p = personById(me), co = (p.employments.find(e => e.is_sponsor && e.status !== 'terminated') || p.employments[0]).company_id;
  const [rows, sa, wf, ws, mine] = await Promise.all([q(sb.from('attendance').select('*').eq('person_id', me).order('day', { ascending: false }).limit(31)), q(sb.from('shift_assignments').select('*, shift:shifts(name,start_time,end_time)').eq('person_id', me).gte('day', dubai).order('day').limit(8)), q(sb.from('wfh_requests').select('*').eq('person_id', me).gte('day', addDays(dubai, -30)).order('day', { ascending: false })), q(sb.from('work_schedules').select('*').eq('company_id', co)), q(sb.from('people').select('home_lat,home_lng').eq('id', me).single())]);
  const td = rows.find(r => r.day === dubai), w = ws[0] || {}, plan = sa.find(s => s.day === dubai);
  const homeOk = (plan && plan.mode === 'home') || wf.some(x => x.day === dubai && x.status === 'approved');
  const needSelfie = mode => w.require_selfie === 'always' || w.require_selfie === mode;
  let mode = homeOk ? 'home' : 'office';
  m.innerHTML = `<div class="top"><h1>${t('myAttendance')}</h1></div>
  <section class="card" style="margin-bottom:16px"><div class="clockCard"><div class="t n" id="clk">--:--</div>
    <div><b>${esc(new Date().toLocaleDateString(A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' }))}</b>
      <div class="mut small">${t('todayPlan')}: ${plan ? (plan.shift ? `${esc(plan.shift.name)} <span class="n">${plan.shift.start_time.slice(0, 5)}–${plan.shift.end_time.slice(0, 5)}</span>` : t('dayOff')) : `<span class="n">${(w.start_time || '09:00').slice(0, 5)}–${(w.end_time || '18:00').slice(0, 5)}</span>`} ${homeOk ? `· <span class="pill info">${t('homeApproved')}</span>` : ''}</div>
      <div class="mut small">${t('checkIn')}: <span class="n">${fmtT(td?.check_in)}</span>${td?.mode ? ' (' + t(td.mode) + ')' : ''} · ${t('checkOut')}: <span class="n">${fmtT(td?.check_out)}</span></div>
      ${td?.flags?.length ? `<div style="margin-top:6px">${flagPills(td.flags)}</div>` : ''}</div>
    <div class="tools" style="flex-direction:column;align-items:stretch">${!td?.check_in ? `<div class="seg" id="modeSeg"></div><button class="btn pri big" type="button" id="doIn">${t('checkIn')}</button>` : !td?.check_out ? `<button class="btn big" type="button" id="doOut">${t('checkOut')}</button>` : `<span class="pill ok">✓ ${t('done')}</span>`}</div></div>
    <input type="file" id="selfieIn" accept="image/*" capture="user" hidden><p class="mut small" id="clkMsg" style="margin:10px 0 0" role="status"></p></section>
  <div class="cols"><section class="card"><h2>${t('wfhRequests')} <button class="btn small" id="reqWf" type="button">+ ${t('newWfh')}</button></h2><p class="mut small" style="margin-top:0">${t('weekLimit')}: <b class="n">${w.wfh_days_per_week ?? 2}</b></p>${wf.slice(0, 8).map(x => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span class="n">${esc(x.day)}</span><span>${pill(x.status)}${x.over_limit ? ` <span class="pill warn">${t('overLimit')}</span>` : ''}${x.status === 'pending' ? ` <button class="btn link small" type="button" data-cw="${x.id}">${t('cancel')}</button>` : ''}</span></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section>
  <section class="card"><h2>${t('homeLocation')}</h2>${mine.home_lat ? `<p><span class="pill ok">✓ ${t('homeSaved')}</span></p>` : `<p class="mut small">${t('homeHint')}</p><button class="btn" id="setHome" type="button">${t('setHome')}</button>`}
    <h2 style="margin-top:18px">${t('installApp')}</h2><p class="mut small" style="margin:0">${t('installHint')}</p></section></div>
  <h2 style="font-size:18px;margin:20px 0 10px">${t('attendance')}</h2>` +
    table([{ h: t('date'), f: a => `<span class="n">${esc(a.day)}</span>` }, { h: t('mode'), f: a => a.check_in ? esc(t(a.mode)) : '' }, { h: t('checkIn'), f: a => `<span class="n">${fmtT(a.check_in)}</span>` }, { h: t('checkOut'), f: a => `<span class="n">${fmtT(a.check_out)}</span>` }, { h: t('hours'), r: 1, f: a => a.check_in && a.check_out ? ((new Date(a.check_out) - new Date(a.check_in)) / 36e5).toFixed(1) : '' }, { h: t('flagsT'), f: a => flagPills(a.flags) }], rows);
  const tick = () => { const el = $('#clk'); if (!el) return clearInterval(iv); el.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }); }; const iv = setInterval(tick, 10000); tick();
  if ($('#modeSeg')) seg($('#modeSeg'), [['office', t('office')], ['home', t('home')]], mode, v => { mode = v; });
  const msg = s => { $('#clkMsg').textContent = s || ''; };
  const locate = () => new Promise(res => { if (!navigator.geolocation) return res(null); msg(t('locating')); navigator.geolocation.getCurrentPosition(p => res(p.coords), () => res(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); });
  const pickSelfie = () => new Promise(res => { const inp = $('#selfieIn'); inp.value = ''; inp.onchange = () => res(inp.files[0] || null); inp.click(); });
  const go = async (action, btn) => {
    btn.disabled = true;
    try {
      const md = action === 'in' ? mode : (td?.mode || 'office');
      let selfie = null;
      if (needSelfie(md)) { const f = await pickSelfie(); if (!f) throw new Error('SELFIE_REQUIRED'); selfie = await A.uploadFile(`people/${me}`, f, 'selfie'); }
      const c = await locate(); if (!c) toast(t('geoFail'), true);
      const r = await q(sb.rpc('clock2', { p_action: action, p_mode: md, p_lat: c ? c.latitude : null, p_lng: c ? c.longitude : null, p_accuracy: c ? Math.round(c.accuracy) : null, p_device: A.deviceId(), p_selfie: selfie }));
      const fl = (r.flags || []).filter(f => action === 'in' ? !f.startsWith('out_') : f.startsWith('out_'));
      toast(fl.length ? fl.map(flagTxt).join(' · ') : t('done'), fl.some(f => BAD.includes(f.replace(/^out_/, ''))));
      route();
    } catch (e) { fail(e); btn.disabled = false; msg(''); }
  };
  $('#doIn')?.addEventListener('click', e => go('in', e.currentTarget)); $('#doOut')?.addEventListener('click', e => go('out', e.currentTarget));
  $('#setHome')?.addEventListener('click', async e => { const b = e.currentTarget; b.disabled = true; const c = await locate(); msg(''); if (!c) { toast(t('geoFail'), true); b.disabled = false; return; } if (c.accuracy > 150) { toast(t('f_low_accuracy'), true); b.disabled = false; return; } try { await q(sb.rpc('set_my_home', { p_lat: c.latitude, p_lng: c.longitude })); toast(t('homeSaved')); route(); } catch (x) { fail(x); b.disabled = false; } });
  $('#reqWf').onclick = () => { const WS = [['day', 'date', { req: 1, def: addDays(dubai, 1) }], ['reason', 'text', { full: 1 }]]; modal(t('newWfh'), `<div class="grid">${fields(WS)}</div>`, async f => { const r = await q(sb.from('wfh_requests').insert({ ...readForm(f, WS), person_id: me, company_id: co }).select().single()); toast(r.over_limit ? t('overLimit') : t('saved'), r.over_limit); route(); }); };
  $$('[data-cw]', m).forEach(b => b.onclick = async () => { try { await q(sb.from('wfh_requests').update({ status: 'cancelled' }).eq('id', b.dataset.cw)); route(); } catch (e) { fail(e); } });
};

/* ---------- person file: attendance tab with devices + home location ---------- */
A.personTabs.attendance = async (b, { id, canEdit }) => {
  const [rows, devs, pp, wf] = await Promise.all([q(sb.from('attendance').select('*').eq('person_id', id).order('day', { ascending: false }).limit(60)), q(sb.from('devices').select('*').eq('person_id', id).order('first_seen')), q(sb.from('people').select('home_lat,home_lng,home_set_at').eq('id', id).single()), q(sb.from('wfh_requests').select('*').eq('person_id', id).order('day', { ascending: false }).limit(10))]);
  b.innerHTML = `<div class="cols" style="margin-bottom:16px"><section class="card"><h2>${t('devices')}</h2>${devs.map(d => `<div class="list" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span class="n small" dir="ltr">${esc(d.device_id.slice(0, 15))}… · ${esc(A.fmtD(d.last_seen))}</span><span class="list">${pill(d.status === 'approved' ? 'approved' : d.status === 'pending' ? 'pending' : 'rejected')}${canEdit ? `${d.status !== 'approved' ? `<button class="btn small ok" type="button" data-dv="${d.id}|approved">${t('approve')}</button>` : ''}${d.status !== 'blocked' ? `<button class="btn small danger" type="button" data-dv="${d.id}|blocked">${t('block')}</button>` : ''}` : ''}</span></div>`).join('') || `<p class="mut">${t('none')}</p>`}</section>
  <section class="card"><h2>${t('homeLocation')}</h2>${pp.home_lat ? `<p class="n" dir="ltr">${pp.home_lat}, ${pp.home_lng} · <a href="https://maps.google.com/?q=${pp.home_lat},${pp.home_lng}" target="_blank" rel="noopener">Maps</a></p>${canEdit ? `<button class="btn small danger" type="button" id="rsHome">${t('resetHome')}</button>` : ''}` : `<p class="mut">${t('f_home_not_set')}</p>`}
  <h2 style="margin-top:16px">${t('wfhRequests')}</h2>${wf.map(x => `<div class="list" style="justify-content:space-between;padding:4px 0"><span class="n">${esc(x.day)}</span>${pill(x.status)}</div>`).join('') || `<p class="mut">${t('none')}</p>`}</section></div>` +
    table([{ h: t('date'), f: a => `<span class="n">${esc(a.day)}</span>` }, { h: t('mode'), f: a => a.check_in ? esc(t(a.mode)) : '' }, { h: t('checkIn'), f: a => `<span class="n">${fmtT(a.check_in)}</span>${a.in_distance_m != null ? ` <span class="mut small n">${a.in_distance_m}m</span>` : ''}` }, { h: t('checkOut'), f: a => `<span class="n">${fmtT(a.check_out)}</span>` }, { h: t('hours'), r: 1, f: a => a.check_in && a.check_out ? ((new Date(a.check_out) - new Date(a.check_in)) / 36e5).toFixed(1) : '' }, { h: t('flagsT'), f: a => `${flagPills(a.flags)}${a.selfie_in_path ? ` <button class="btn link small" type="button" data-self="${esc(a.selfie_in_path)}">📷</button>` : ''}${a.in_lat ? ` <a class="small" href="https://maps.google.com/?q=${a.in_lat},${a.in_lng}" target="_blank" rel="noopener">📍</a>` : ''}` }], rows);
  $$('[data-dv]', b).forEach(x => x.onclick = async () => { const [did, st] = x.dataset.dv.split('|'); try { await q(sb.from('devices').update({ status: st }).eq('id', did)); route(); } catch (e) { fail(e); } });
  $$('[data-self]', b).forEach(x => x.onclick = () => A.openFile(x.dataset.self));
  $('#rsHome', b)?.addEventListener('click', async () => { if (!await confirmBox(t('resetHome') + '?', t('resetHome'))) return; try { await q(sb.from('people').update({ home_lat: null, home_lng: null, home_set_at: null }).eq('id', id)); route(); } catch (e) { fail(e); } });
};
})();
