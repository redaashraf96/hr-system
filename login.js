/* HR System — sign-in page (particles + daily words), two-step verification, security settings */
(() => {
const A = App, { sb, S, t, esc, $, $$, q, toast, fail, modal, fields, views, route } = A;

Object.assign(A.D, {
  welcomeBack: ['مرحبًا بعودتك', 'Welcome back'], twoStep: ['التحقق بخطوتين', 'Two-step verification'], enterCode: ['أدخل رمز التحقق', 'Enter your code'],
  enterCodeHint: ['افتح تطبيق المصادقة على هاتفك واكتب الرمز المكوّن من 6 أرقام.', 'Open your authenticator app and type the 6-digit code.'], code: ['الرمز', 'Code'],
  verify: ['تحقق', 'Verify'], useOther: ['تسجيل الدخول بحساب آخر', 'Sign in with another account'], badCode: ['الرمز غير صحيح أو انتهت صلاحيته.', 'Wrong or expired code.'],
  security: ['الأمان', 'Security'], mfaOn: ['التحقق بخطوتين مفعّل', 'Two-step verification is on'], mfaOff: ['التحقق بخطوتين غير مفعّل', 'Two-step verification is off'],
  mfaWhy: ['عند تفعيله، يُطلب منك بعد كلمة المرور رمز من تطبيق على هاتفك (Google Authenticator أو Microsoft Authenticator). حتى لو عرف أحد كلمة مرورك، لن يستطيع الدخول.', 'After your password you will be asked for a code from an app on your phone (Google or Microsoft Authenticator). Even with your password, nobody else can sign in.'],
  mfaEnable: ['تفعيل التحقق بخطوتين', 'Turn on two-step verification'], mfaDisable: ['إيقاف التحقق بخطوتين', 'Turn off two-step verification'],
  mfaScan: ['1. امسح هذا الرمز بتطبيق المصادقة', '1. Scan this code with your authenticator app'], mfaManual: ['أو أدخل هذا المفتاح يدويًا', 'or type this key'],
  mfaConfirm: ['2. اكتب الرمز الظاهر في التطبيق للتأكيد', '2. Type the code shown in the app to confirm'], mfaDone: ['تم تفعيل التحقق بخطوتين', 'Two-step verification is on'],
  mfaRequire: ['إلزام الموارد البشرية والمديرين بالتحقق بخطوتين', 'Require two-step verification for HR and admins'],
  mfaRequireHint: ['عند التفعيل، لن تعمل صلاحيات الموارد البشرية لأي حساب إلا بعد تفعيله التحقق بخطوتين والدخول بالرمز.', 'When on, HR powers only work after the account turns on two-step verification and signs in with a code.'],
  mfaMust: ['سياسة الشركة تتطلب تفعيل التحقق بخطوتين لحسابك قبل استخدام صلاحيات الموارد البشرية.', 'Company policy requires two-step verification on your account before you can use HR features.'],
  dailyWord: ['كلمة اليوم', 'Thought for today'], lock: ['', ''],
});
Object.assign(A.ERR, { MFA_REQUIRED: ['سجّل الدخول من جديد باستخدام رمز التحقق.', 'Sign in again with your verification code.'], MFA_ENABLE_FIRST: ['فعّل التحقق بخطوتين لحسابك أولًا.', 'Turn on two-step verification on your own account first.'] });

/* ---------- original words for the team (Arabic / English) ---------- */
A.quotes = [
  ['التزامك اليوم هو سمعتك غدًا.', 'Your commitment today is your reputation tomorrow.'],
  ['حين تتقن التفاصيل الصغيرة، تأتي النتائج الكبيرة وحدها.', 'Master the small details and the big results follow.'],
  ['كل عميل راضٍ هو رحلة نجحت قبل أن تبدأ.', 'Every happy client is a trip that succeeded before it began.'],
  ['النجاح المشترك أجمل من أي نجاح فردي.', 'Shared success is finer than any solo win.'],
  ['كن السبب الذي يجعل يوم زميلك أسهل.', 'Be the reason a colleague\'s day is easier.'],
  ['الاحترافية أن تتقن عملك سواء رآك أحد أم لا.', 'Professionalism is doing it well whether anyone is watching or not.'],
  ['كل تحدٍّ جديد هو مهارة لم تكتسبها بعد.', 'Every new challenge is a skill you have not learned yet.'],
  ['ثق بقدرتك على التعلّم؛ فهي أقوى ما تملك.', 'Trust your ability to learn — it is your strongest asset.'],
  ['التنظيم يمنحك الوقت، والوقت يمنحك الإبداع.', 'Organisation gives you time; time gives you creativity.'],
  ['الطموح بلا خطة أمنية، والخطة بلا تنفيذ ورقة.', 'Ambition without a plan is a wish; a plan without action is paper.'],
  ['اسأل كثيرًا، وتعلّم أكثر، وشارك ما تعرفه.', 'Ask often, learn more, share what you know.'],
  ['بيئة العمل الجميلة يصنعها كل واحد منّا.', 'A great workplace is built by each one of us.'],
  ['رحلتك المهنية تُكتب بقراراتك الصغيرة كل يوم.', 'Your career is written by your small daily choices.'],
  ['حين تحب ما تقدّمه للناس، يصبح العمل رسالة.', 'When you love what you give people, work becomes a mission.'],
  ['الهدوء تحت الضغط مهارة تُتعلّم، وأنت قادر عليها.', 'Calm under pressure is learnable — and you can learn it.'],
  ['تقدّم ولو قليلًا كل يوم؛ فالمسافات الطويلة تُقطع بخطوات.', 'Move forward a little every day; long distances are made of steps.'],
  ['أفضل ما تستثمر فيه هو تطوير نفسك.', 'The best investment you can make is in yourself.'],
  ['الكلمة الطيبة مع العميل تفتح أبوابًا لا يفتحها العرض.', 'A kind word to a client opens doors no offer can.'],
  ['لا تنتظر الظروف المثالية؛ ابدأ بما لديك.', 'Do not wait for perfect conditions — start with what you have.'],
  ['من يتعلّم من خطئه لا يخسر أبدًا.', 'Whoever learns from a mistake never truly loses.'],
  ['الإتقان عادة، وليس مناسبة.', 'Excellence is a habit, not an occasion.'],
  ['ابدأ يومك بهدف واضح، واختمه بإنجاز تفخر به.', 'Start the day with a clear goal; end it with work you are proud of.'],
];
const dayIndex = () => { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
A.quoteOfDay = () => A.quotes[dayIndex() % A.quotes.length];

/* ---------- particle canvas: gold dots that gather into shapes ---------- */
function particles() {
  const cv = $('#lxCanvas'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  const ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, P = [], shapes = [], si = 0, mouse = { x: -9999, y: -9999 }, last = 0, raf;
  const N = () => Math.round(Math.min(1700, Math.max(700, (W * H) / 900)));
  const center = () => { const r = $('.lxArt').getBoundingClientRect(), mob = W < 860; return { cx: r.left + r.width / 2, cy: mob ? r.top + r.height * 0.42 : r.top + r.height * 0.4, size: mob ? Math.min(r.width * 0.62, r.height * 0.5) : Math.min(r.width * 0.5, r.height * 0.5) }; };
  const sample = draw => {
    const { cx, cy, size } = center(), s = Math.round(size), oc = document.createElement('canvas'); oc.width = oc.height = s; const o = oc.getContext('2d');
    o.fillStyle = o.strokeStyle = '#000'; o.lineCap = 'round'; draw(o, s);
    const d = o.getImageData(0, 0, s, s).data, pts = [], step = Math.max(2, Math.round(s / 150));
    for (let y = 0; y < s; y += step) for (let x = 0; x < s; x += step) if (d[(y * s + x) * 4 + 3] > 128) pts.push([cx - s / 2 + x, cy - s / 2 + y]);
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    return pts;
  };
  const build = () => {
    const ring = (o, s, rx, ry, rot = 0) => { o.beginPath(); o.ellipse(s / 2, s / 2, rx, ry, rot, 0, Math.PI * 2); o.stroke(); };
    shapes = [
      sample((o, s) => { o.lineWidth = s * 0.012; const r = s * 0.42; ring(o, s, r, r); [0.25, 0.55, 0.85].forEach(k => ring(o, s, r * k, r)); [-0.62, -0.3, 0, 0.3, 0.62].forEach(k => { const y = s / 2 + r * k, w = Math.sqrt(1 - k * k) * r; o.beginPath(); o.moveTo(s / 2 - w, y); o.lineTo(s / 2 + w, y); o.stroke(); }); }),
      sample((o, s) => { o.save(); o.translate(s / 2, s / 2); o.rotate(-Math.PI / 4); const k = s / 100; o.beginPath();
        o.moveTo(0, -44 * k); o.bezierCurveTo(4 * k, -44 * k, 5 * k, -38 * k, 5 * k, -30 * k); o.lineTo(5 * k, -8 * k); o.lineTo(42 * k, 12 * k); o.lineTo(42 * k, 20 * k); o.lineTo(5 * k, 9 * k); o.lineTo(5 * k, 30 * k);
        o.lineTo(15 * k, 38 * k); o.lineTo(15 * k, 44 * k); o.lineTo(0, 40 * k); o.lineTo(-15 * k, 44 * k); o.lineTo(-15 * k, 38 * k); o.lineTo(-5 * k, 30 * k); o.lineTo(-5 * k, 9 * k); o.lineTo(-42 * k, 20 * k); o.lineTo(-42 * k, 12 * k);
        o.lineTo(-5 * k, -8 * k); o.lineTo(-5 * k, -30 * k); o.bezierCurveTo(-5 * k, -38 * k, -4 * k, -44 * k, 0, -44 * k); o.fill(); o.restore(); }),
      sample((o, s) => { o.lineWidth = s * 0.014; o.save(); o.translate(s / 2, s / 2); const r = s * 0.4; for (const a of [0, Math.PI / 4]) { o.save(); o.rotate(a); o.strokeRect(-r / Math.SQRT2, -r / Math.SQRT2, r * Math.SQRT2, r * Math.SQRT2); o.restore(); }
        o.beginPath(); o.arc(0, 0, r * 0.42, 0, Math.PI * 2); o.stroke(); o.beginPath(); o.arc(0, 0, r * 0.12, 0, Math.PI * 2); o.fill(); o.restore(); }),
      sample((o, s) => { o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = `500 ${s * 0.36}px "Cormorant Garamond", Georgia, serif`; o.fillText('HR', s / 2, s / 2); o.lineWidth = s * 0.008; o.beginPath(); o.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2); o.stroke(); }),
    ];
  };
  const resize = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); build();
    const n = N(); while (P.length < n) P.push({ x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, s: 0.6 + Math.random() * 1.2, a: 0.35 + Math.random() * 0.6, ph: Math.random() * 6.28 }); P.length = n; target(); };
  const target = () => { const pts = shapes[si] || []; P.forEach((p, i) => { const q2 = pts.length ? pts[i % pts.length] : [Math.random() * W, Math.random() * H]; p.tx = q2[0] + (Math.random() - .5) * 1.5; p.ty = q2[1] + (Math.random() - .5) * 1.5; }); };
  const next = () => { si = (si + 1) % shapes.length; P.forEach(p => { p.vx += (Math.random() - .5) * 9; p.vy += (Math.random() - .5) * 9; }); target(); };
  const frame = ts => {
    if ($('#loginView').hidden) { cancelAnimationFrame(raf); cv.dataset.on = ''; return; }
    if (ts - last > 6200) { last = ts; next(); }
    ctx.clearRect(0, 0, W, H);
    for (const p of P) {
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 9000) { const f = (9000 - d2) / 9000 * 1.6; p.vx += dx / Math.sqrt(d2 + 1) * f; p.vy += dy / Math.sqrt(d2 + 1) * f; }
      p.vx = (p.vx + (p.tx - p.x) * 0.012) * 0.88; p.vy = (p.vy + (p.ty - p.y) * 0.012) * 0.88; p.x += p.vx; p.y += p.vy; p.ph += 0.03;
      ctx.globalAlpha = p.a * (0.75 + 0.25 * Math.sin(p.ph)); ctx.fillStyle = '#d8bd86'; ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    ctx.globalAlpha = 1; raf = requestAnimationFrame(frame);
  };
  addEventListener('resize', () => { if (!$('#loginView').hidden) resize(); });
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }); addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { resize(); if (reduce) { si = 2; target(); P.forEach(p => { p.x = p.tx; p.y = p.ty; }); ctx.fillStyle = '#d8bd86'; P.forEach(p => { ctx.globalAlpha = p.a; ctx.fillRect(p.x, p.y, p.s, p.s); }); cv.dataset.on = ''; } else raf = requestAnimationFrame(frame); });
}

/* ---------- rotating words on the sign-in page ---------- */
let qTimer;
function quotes() {
  const el = $('#lxQ'), nEl = $('#lxQn'); if (!el) return; clearInterval(qTimer);
  let i = dayIndex() % A.quotes.length;
  const show = () => { el.classList.remove('in'); setTimeout(() => { const qq = A.quotes[i]; el.textContent = A.lang === 'ar' ? qq[0] : qq[1]; nEl.textContent = String(i + 1).padStart(2, '0') + ' / ' + A.quotes.length; el.classList.add('in'); i = (i + 1) % A.quotes.length; }, 450); };
  show(); qTimer = setInterval(() => { if ($('#loginView').hidden) return clearInterval(qTimer); show(); }, 7000);
}
const onLogin = () => { if ($('#loginView') && !$('#loginView').hidden) { particles(); quotes(); } };
new MutationObserver(onLogin).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('click', e => { if (e.target.closest('[data-lang]')) setTimeout(() => { if (!$('#loginView').hidden) { quotes(); const cv = $('#lxCanvas'); if (cv) { cv.dataset.on = ''; particles(); } } }, 30); });

/* ---------- two-step verification at sign-in ---------- */
const step = n => { $('#lxStep1').hidden = n !== 1; $('#lxStep2').hidden = n !== 2; $('#loginMsg').textContent = ''; if (n === 2) setTimeout(() => $('#mfaCode')?.focus(), 50); };
A.mfaGate = async () => {
  try { const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); if (data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') { step(2); return true; } } catch (e) { /* ignore */ }
  step(1); return false;
};
const verifyCode = async () => {
  const code = ($('#mfaCode').value || '').replace(/\D/g, ''); if (code.length !== 6) { $('#loginMsg').textContent = t('badCode'); return; }
  const b = $('#mfaGo'); b.disabled = true;
  try { const f = await sb.auth.mfa.listFactors(); const tot = (f.data?.totp || []).find(x => x.status === 'verified'); if (!tot) throw new Error('no factor');
    const r = await sb.auth.mfa.challengeAndVerify({ factorId: tot.id, code }); if (r.error) throw r.error; $('#mfaCode').value = ''; step(1); A.start();
  } catch (e) { $('#loginMsg').textContent = t('badCode'); } finally { b.disabled = false; }
};
$('#mfaGo')?.addEventListener('click', verifyCode);
$('#loginForm')?.addEventListener('submit', e => { if (!$('#lxStep2').hidden) { e.preventDefault(); e.stopImmediatePropagation(); verifyCode(); } }, true);
$('#mfaCode')?.addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); if (e.target.value.length === 6) verifyCode(); });
$('#mfaBack')?.addEventListener('click', async () => { await sb.auth.signOut(); step(1); });

/* ---------- security page ---------- */
views.security = async m => {
  const [st, fl] = await Promise.all([q(sb.rpc('security_status')), sb.auth.mfa.listFactors()]);
  const tot = (fl.data?.totp || []).filter(x => x.status === 'verified');
  m.innerHTML = `<div class="top"><h1>${t('security')}</h1></div><section class="card" style="max-width:720px"><h2>${t('twoStep')} <span class="pill ${tot.length ? 'ok' : 'warn'}">${tot.length ? t('mfaOn') : t('mfaOff')}</span></h2><p class="mut">${t('mfaWhy')}</p>
    ${tot.length ? `<button class="btn danger" type="button" id="mfaOff">${t('mfaDisable')}</button>` : `<button class="btn pri" type="button" id="mfaOn">${t('mfaEnable')}</button>`}</section>
    ${A.isSuper() || (st.staff_role && st.aal === 'aal2') ? `<section class="card" style="max-width:720px;margin-top:16px"><h2>${t('mfaRequire')}</h2><p class="mut small">${t('mfaRequireHint')}</p><label class="fld chk"><input type="checkbox" id="mfaReq"${st.require_mfa_staff ? ' checked' : ''}${A.isSuper() ? '' : ' disabled'}><span>${t('mfaRequire')}</span></label></section>` : ''}`;
  $('#mfaOn', m)?.addEventListener('click', enroll);
  $('#mfaOff', m)?.addEventListener('click', async () => { if (!await A.confirmBox(t('mfaDisable') + '?', t('mfaDisable'))) return; try { for (const f of tot) { const r = await sb.auth.mfa.unenroll({ factorId: f.id }); if (r.error) throw r.error; } toast(t('saved')); await sb.auth.refreshSession(); route(); } catch (e) { fail(e); } });
  $('#mfaReq', m)?.addEventListener('change', async e => { try { await q(sb.rpc('set_require_mfa', { p_on: e.target.checked })); toast(t('saved')); } catch (x) { e.target.checked = !e.target.checked; fail(x); } });
};
async function enroll() {
  try {
    const old = await sb.auth.mfa.listFactors(); for (const f of (old.data?.all || []).filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
    const r = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'HR ' + new Date().toISOString().slice(0, 10) }); if (r.error) throw r.error;
    const { id, totp } = r.data;
    const f = modal(t('mfaEnable'), `<p><b>${t('mfaScan')}</b></p><div class="mfaQr"><img alt="QR" src="${esc(totp.qr_code)}"></div><p class="mut small">${t('mfaManual')}: <code dir="ltr" class="n">${esc(totp.secret)}</code></p>
      <p><b>${t('mfaConfirm')}</b></p><div class="grid">${fields([['code', 'text', { req: 1, ltr: 1, label: t('code'), attrs: ' inputmode="numeric" maxlength="6" autocomplete="one-time-code"' }]])}</div>`, async f => {
      const r2 = await sb.auth.mfa.challengeAndVerify({ factorId: id, code: f.elements.code.value.replace(/\D/g, '') }); if (r2.error) throw new Error(t('badCode'));
      toast(t('mfaDone')); await A.reload(true);
    }, { saveLabel: t('verify') });
  } catch (e) { fail(e); }
}

// policy: staff who must use 2-step verification are asked to turn it on
let asked = false;
document.addEventListener('hr:route', async () => {
  if (asked || !S.me) return; asked = true;
  try { const st = await q(sb.rpc('security_status')); if (st.staff_role && st.require_mfa_staff && !st.has_factor) { toast(t('mfaMust'), true); location.hash = 'security'; } } catch (e) { /* ignore */ }
});

/* ---------- daily word on "My space" ---------- */
const prevHome = views.myHome;
views.myHome = async m => {
  await prevHome(m);
  const qq = A.quoteOfDay(); const hero = $('.hero', m);
  if (hero) hero.insertAdjacentHTML('afterend', `<figure class="dayWord"><figcaption>${t('dailyWord')}</figcaption><blockquote>${esc(A.lang === 'ar' ? qq[0] : qq[1])}</blockquote></figure>`);
};
})();
