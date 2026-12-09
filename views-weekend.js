/* HR System — personal weekends: each employee has his own rest days (with history) */
(() => {
const A = App, { sb, S, t, esc, $, $$, q, toast, fail, today, coById, isHR, inFilter, fields, readForm, modal, views, table } = A;

Object.assign(A.D, {
  staffWeekends: ['أيام راحة الموظفين', 'Staff rest days'], restDays: ['أيام الراحة', 'Rest days'], myRestDays: ['أيام راحتك', 'Your rest days'],
  companyDefault: ['افتراضي الشركة', 'Company default'], personalW: ['خاص بالموظف', 'Personal'], effective_from: ['يبدأ من', 'Effective from'],
  setRestDays: ['تحديد أيام الراحة', 'Set rest days'], setForSelected: ['تحديد أيام الراحة للمحددين', 'Set rest days for selected'],
  useCompanyDefault: ['العودة إلى إعداد الشركة الافتراضي', 'Back to company default'], selectedN: ['محدد', 'selected'], history: ['السجل', 'History'],
  restHint: ['اختر من يوم واحد إلى 6 أيام. إذا كانت أيام الراحة تتغير من أسبوع لآخر، فحدّد يوم الراحة من جدولة الورديات، وستُعتمد الجدولة في الحساب.', 'Pick 1 to 6 days. For a weekend that changes week to week, set the day off in the shift scheduler — a rostered day always wins.'],
  restPast: ['يسري التغيير اعتبارًا من هذا التاريخ فقط، وتبقى الأشهر السابقة محسوبة بأيام الراحة القديمة.', 'Applies from this date on; earlier months keep the old rest days.'],
  selectAll: ['تحديد الكل', 'Select all'], none_selected: ['اختر موظفًا واحدًا على الأقل', 'Select at least one employee'],
});
Object.assign(A.ERR, { WEEKEND_INVALID: ['اختر من يوم واحد إلى 6 أيام راحة', 'Choose 1 to 6 rest days'] });

const dayNames = (style = 'long') => [0, 1, 2, 3, 4, 5, 6].map(d => [d, new Date(2024, 0, 7 + d).toLocaleDateString(A.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: style })]);
A.restTxt = days => { const n = dayNames(); return (days || []).map(d => n[d][1]).join(A.lang === 'ar' ? '، ' : ', ') || '—'; };
A.loadWeekends = async (day = today()) => { const rows = await q(sb.rpc('current_weekends', { p_day: day })); const m = {}; rows.forEach(r => m[r.person_id] = r); return m; };

// modal used by both the bulk screen and the person file
const restModal = (title, cur, onSave) => {
  const f = modal(title, `<p class="mut small" style="margin-top:0">${t('restHint')}</p>
    <div class="list" id="rdBox">${dayNames().map(([d, l]) => `<label class="fld chk"><input type="checkbox" name="rd" value="${d}"${(cur || []).includes(d) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>
    <label class="fld chk" style="margin-top:8px"><input type="checkbox" name="useDef"><span>${t('useCompanyDefault')}</span></label>
    <div class="grid" style="margin-top:10px">${fields([['effective_from', 'date', { req: 1, def: today() }], ['note', 'text']])}</div>
    <p class="mut small">${t('restPast')}</p>`, async f => {
    const def = f.elements.useDef.checked, days = $$('[name=rd]:checked', f).map(i => Number(i.value));
    if (!def && (days.length < 1 || days.length > 6)) throw new Error('WEEKEND_INVALID');
    await onSave(def ? null : days, f.elements.effective_from.value, f.elements.note.value || null);
    toast(t('saved'));
  });
  f.elements.useDef.onchange = () => $$('[name=rd]', f).forEach(i => { i.disabled = f.elements.useDef.checked; });
  return f;
};

/* ---------- configuration → staff rest days (bulk) ---------- */
A.cfgWeekends = async body => {
  const wk = await A.loadWeekends();
  const ppl = S.people.filter(p => (p.employments || []).some(e => e.status !== 'terminated' && inFilter(e.company_id) && isHR(e.company_id)));
  const sel = new Set();
  body.innerHTML = `<div class="tools" style="margin-bottom:10px;justify-content:space-between"><label class="search" style="background:var(--bg)"><input id="wkQ" type="search" placeholder="${esc(t('searchEmp'))}"></label>
    <span class="tools"><label class="fld chk"><input type="checkbox" id="wkAll"><span>${t('selectAll')}</span></label><span class="mut small"><b class="n" id="wkN">0</b> ${t('selectedN')}</span><button class="btn pri" id="wkSet" type="button">${t('setForSelected')}</button></span></div><div id="wkList"></div>`;
  const rows = () => { const s = $('#wkQ').value.trim().toLowerCase(); return ppl.filter(p => !s || [p.first_name_en, p.last_name_en, p.full_name_ar, p.work_email].join(' ').toLowerCase().includes(s)); };
  const draw = () => {
    const rs = rows();
    $('#wkList').innerHTML = table([
      { h: '', f: p => `<input type="checkbox" data-wk="${p.id}"${sel.has(p.id) ? ' checked' : ''} aria-label="${esc(A.pname(p))}">` },
      { h: t('employee'), f: p => `<a href="#person-${p.id}">${esc(A.pname(p))}</a>` },
      { h: t('company'), f: p => (p.employments || []).filter(e => e.status !== 'terminated').map(e => `<span class="pill${e.is_sponsor ? ' sp' : ''}" style="margin:2px">${esc(coById(e.company_id)?.code || '')}</span>`).join('') },
      { h: t('restDays'), f: p => `<b>${esc(A.restTxt(wk[p.id]?.weekend_days))}</b>` },
      { h: '', f: p => wk[p.id]?.personal ? `<span class="pill info">${t('personalW')}</span> <span class="mut small n">${esc(wk[p.id].effective_from || '')}</span>` : `<span class="mut small">${t('companyDefault')}</span>` }], rs);
    $$('[data-wk]', body).forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.wk) : sel.delete(c.dataset.wk); $('#wkN').textContent = sel.size; });
    const all = $('#wkAll'); if (all) { all.checked = rs.length > 0 && rs.every(p => sel.has(p.id)); all.onchange = () => { rs.forEach(p => all.checked ? sel.add(p.id) : sel.delete(p.id)); $('#wkN').textContent = sel.size; draw(); }; }
  };
  $('#wkQ').oninput = draw; draw();
  $('#wkSet').onclick = () => { if (!sel.size) return toast(t('none_selected'), true); restModal(`${t('setRestDays')} · ${sel.size}`, null, async (days, from, note) => { await q(sb.rpc('set_weekends', { p_people: [...sel], p_days: days, p_from: from, p_note: note })); A.cfgWeekends(body); }); };
};

/* ---------- person file → attendance tab: rest days card on top ---------- */
const origPersonAtt = A.personTabs.attendance;
A.personTabs.attendance = async (b, ctx) => {
  await origPersonAtt(b, ctx);
  const [wk, hist] = await Promise.all([A.loadWeekends(), q(sb.from('person_weekends').select('*').eq('person_id', ctx.id).order('effective_from', { ascending: false }))]);
  const cur = wk[ctx.id] || {};
  const card = document.createElement('section'); card.className = 'card'; card.style.marginBottom = '16px';
  card.innerHTML = `<h2>${t('restDays')} ${ctx.canEdit ? `<button class="btn small" type="button" id="edRest">${t('edit')}</button>` : ''}</h2>
    <p style="margin:0"><b>${esc(A.restTxt(cur.weekend_days))}</b> · ${cur.personal ? `<span class="pill info">${t('personalW')}</span>` : `<span class="mut small">${t('companyDefault')}</span>`}</p>
    ${hist.length ? `<div class="mut small" style="margin-top:8px">${t('history')}: ${hist.map(h => `<span class="n">${esc(h.effective_from)}</span> → ${esc(h.weekend_days ? A.restTxt(h.weekend_days) : t('companyDefault'))}${h.note ? ` (${esc(h.note)})` : ''}`).join(' · ')}</div>` : ''}`;
  b.prepend(card);
  $('#edRest', card)?.addEventListener('click', () => restModal(`${t('setRestDays')} · ${A.pname(ctx.p || A.personById(ctx.id))}`, cur.personal ? cur.weekend_days : null, async (days, from, note) => { await q(sb.rpc('set_weekends', { p_people: [ctx.id], p_days: days, p_from: from, p_note: note })); A.personTabs.attendance(b, ctx); }));
};

/* ---------- employee check-in screen: show his rest days ---------- */
const origMyAtt = views.myAttendance;
views.myAttendance = async m => {
  await origMyAtt(m);
  if (!S.me.person_id) return;
  try { const wk = await A.loadWeekends(); const info = $('.clockCard > div:nth-child(2)', m); if (info) info.insertAdjacentHTML('beforeend', `<div class="mut small">${t('myRestDays')}: <b>${esc(A.restTxt(wk[S.me.person_id]?.weekend_days))}</b></div>`); } catch (e) { /* not critical */ }
};
})();
