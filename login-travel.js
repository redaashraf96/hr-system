/* HR System — travel sign-in: dotted world map with live routes from Dubai, a departures board and a boarding-pass form */
(() => {
const A = App, { t, esc, $, $$ } = A;
Object.assign(A.D, {
  tvEy: ['بوابة الموظفين', 'Staff gateway'], tvH1: ['كل رحلة ناجحة تبدأ بفريق مستعد.', 'Every great trip starts with a team that is ready.'],
  tvSub: ['الحضور، الإجازات، الطلبات والمهام لفرق دوبامين وجولدن إيجل وبرافو، في مكان واحد.', 'Attendance, leave, requests and tasks for the Dopamine, Golden Eagle and Bravo teams, in one place.'],
  tvPass: ['بطاقة صعود', 'Boarding pass'], tvClass: ['درجة رجال الأعمال', 'Business class'], tvFrom: ['دبي', 'Dubai'], tvTo: ['مساحة العمل', 'Workspace'],
  tvDate: ['التاريخ', 'Date'], tvGate: ['البوابة', 'Gate'], tvSeat: ['المقعد', 'Seat'], tvBoardBtn: ['تسجيل الدخول', 'Sign in'],
  tvDeps: ['المغادرون من دبي', 'Departures · Dubai'], tvTime: ['الوقت', 'Time'], tvDest: ['الوجهة', 'Destination'], tvFlight: ['الرحلة', 'Flight'], tvStatus: ['الحالة', 'Status'],
  s_ontime: ['في الموعد', 'On time'], s_boarding: ['الصعود الآن', 'Boarding'], s_gate: ['البوابة مفتوحة', 'Gate open'], s_departed: ['أقلعت', 'Departed'],
  tvSecurity: ['نقطة التفتيش الأمني', 'Security check'],
});
const WORLD = {"w":164,"h":62,"lat0":78,"lon0":-170,"step":2.2,"rows":[[[27,27],[32,34],[39,42],[45,67],[84,85],[87,87]],[[25,26],[28,29],[31,32],[36,36],[40,40],[50,68],[104,106],[120,129],[140,142]],[[21,24],[29,29],[32,36],[38,38],[40,41],[52,67],[103,103],[115,125],[128,128],[130,130],[134,134],[142,142]],[[25,29],[34,34],[37,44],[54,67],[102,102],[108,109],[111,111],[113,114],[116,136],[138,139],[141,145],[159,160]],[[3,14],[16,23],[26,31],[33,33],[35,35],[39,40],[43,46],[55,65],[85,93],[100,100],[105,106],[109,153],[155,158]],[[4,40],[45,49],[53,61],[84,96],[98,109],[111,162]],[[2,3],[5,37],[39,39],[42,47],[54,58],[67,70],[83,86],[89,94],[96,158],[162,162]],[[3,35],[46,47],[55,57],[81,85],[87,151],[153,158]],[[3,9],[12,34],[42,45],[57,57],[80,85],[88,89],[91,147],[151,153]],[[6,8],[16,35],[42,48],[75,75],[81,81],[83,84],[89,141],[150,150]],[[4,5],[18,37],[41,41],[43,49],[75,76],[81,81],[83,83],[87,139],[149,150]],[[17,17],[19,39],[42,51],[73,74],[76,77],[82,139],[141,141],[149,149]],[[20,40],[42,51],[73,73],[76,77],[80,142],[149,149]],[[20,20],[22,46],[49,49],[51,52],[78,142]],[[21,47],[53,53],[77,94],[96,140],[142,142]],[[21,46],[48,49],[77,82],[85,90],[93,93],[95,139],[142,142]],[[21,45],[74,78],[82,83],[86,89],[96,136],[141,142]],[[21,43],[74,77],[85,85],[87,88],[91,135],[141,141]],[[22,43],[74,77],[87,88],[90,130],[135,135],[141,141]],[[22,42],[78,82],[90,90],[92,92],[94,132],[135,136],[140,141]],[[24,41],[75,81],[94,131],[138,139]],[[25,40],[73,84],[87,88],[94,132],[137,137]],[[25,25],[27,34],[36,36],[40,40],[73,91],[93,99],[101,132]],[[26,26],[28,33],[40,40],[72,92],[94,99],[102,132]],[[28,32],[71,93],[95,100],[108,131]],[[30,32],[40,40],[70,93],[95,104],[109,130],[132,132]],[[30,33],[37,37],[42,42],[70,94],[96,103],[111,116],[120,125]],[[31,34],[36,37],[45,46],[70,94],[97,103],[111,115],[121,125],[127,127]],[[33,38],[70,95],[97,101],[111,114],[121,126],[132,132]],[[36,39],[70,99],[112,113],[122,126],[133,133]],[[38,39],[70,96],[112,113],[124,126],[134,134]],[[39,39],[43,49],[72,100],[112,113],[125,125],[133,133]],[[42,50],[72,99],[114,114],[134,134]],[[43,53],[73,77],[80,99],[123,124],[130,131]],[[43,54],[82,98],[122,122],[124,124],[129,130]],[[42,54],[82,97],[123,124],[127,131],[134,134]],[[41,56],[82,96],[123,124],[128,130],[132,133],[137,138]],[[41,59],[83,95],[124,125],[129,130],[135,136],[138,142]],[[41,61],[83,94],[125,125],[132,133],[141,143],[145,146]],[[42,61],[84,95],[128,129],[137,137],[140,142],[144,144]],[[42,60],[84,95],[132,132],[145,146]],[[43,60],[84,95],[138,138],[142,142]],[[43,59],[83,95],[99,100],[135,135],[137,138],[142,143]],[[45,59],[83,95],[98,99],[134,140],[142,143],[159,159]],[[46,59],[83,93],[98,99],[133,143]],[[46,58],[84,93],[98,99],[131,145]],[[46,56],[84,93],[98,98],[129,145]],[[46,55],[85,92],[98,98],[130,146]],[[46,55],[85,92],[130,146]],[[45,54],[86,91],[130,146]],[[45,53],[86,90],[130,135],[138,146]],[[45,52],[86,87],[130,131],[139,145]],[[45,51],[141,145]],[[44,50],[144,144],[157,158]],[[44,48],[157,157]],[[45,48],[144,144],[155,155]],[[44,47],[154,154]],[[44,47]],[[43,46],[109,109]],[[44,45],[50,50]],[[46,46]],[]]};
const CITIES = [
  ['dxb', 25.25, 55.36, 'دبي', 'Dubai'], ['lon', 51.5, -0.12, 'لندن', 'London'], ['par', 48.86, 2.35, 'باريس', 'Paris'], ['ist', 41.01, 28.98, 'إسطنبول', 'Istanbul'],
  ['cai', 30.04, 31.24, 'القاهرة', 'Cairo'], ['mle', 4.18, 73.51, 'المالديف', 'Maldives'], ['bkk', 13.75, 100.5, 'بانكوك', 'Bangkok'], ['tyo', 35.68, 139.69, 'طوكيو', 'Tokyo'],
  ['gyd', 40.41, 49.87, 'باكو', 'Baku'], ['tbs', 41.72, 44.79, 'تبليسي', 'Tbilisi'], ['dps', -8.41, 115.19, 'بالي', 'Bali'], ['sel', 37.57, 126.98, 'سيول', 'Seoul'],
  ['nyc', 40.71, -74.0, 'نيويورك', 'New York'], ['zrh', 47.37, 8.54, 'زيورخ', 'Zurich'], ['kul', 3.14, 101.69, 'كوالالمبور', 'Kuala Lumpur'], ['cpt', -33.92, 18.42, 'كيب تاون', 'Cape Town'],
  ['mru', -20.16, 57.5, 'موريشيوس', 'Mauritius'], ['sez', -4.62, 55.45, 'سيشل', 'Seychelles']];
const L = (ar, en) => A.lang === 'ar' ? ar : en;

function sky() {
  const cv = $('#tvCanvas'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, S, ox, oy, dots = [], flights = [], raf, t0 = performance.now();
  const proj = (lat, lon) => [ox + (lon - WORLD.lon0) / WORLD.step * S, oy + (WORLD.lat0 - lat) / WORLD.step * S];
  const resize = () => {
    W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mob = W < 860; S = mob ? Math.max(W / WORLD.w, H * 0.45 / WORLD.h) : Math.max(W / WORLD.w, H * 0.62 / WORLD.h);
    // keep Dubai in view: on wide screens it sits a little off centre so the routes spread over the page
    const [dx] = [(55.36 - WORLD.lon0) / WORLD.step * S]; ox = Math.min(0, Math.max(W - WORLD.w * S, W * (mob ? 0.5 : 0.55) - dx)); oy = mob ? -WORLD.h * S * 0.08 : (H - WORLD.h * S) / 2 + H * 0.02;
    dots = []; WORLD.rows.forEach((runs, i) => runs.forEach(([a, b]) => { for (let j = a; j <= b; j++) dots.push([ox + j * S, oy + i * S, Math.random() * 6.28]); }));
    const dxb = CITIES[0]; flights = CITIES.slice(1).map((c, i) => { const p0 = proj(dxb[1], dxb[2]), p1 = proj(c[1], c[2]); const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      return { c, p0, p1, cp: [mx, my - d * 0.32], dur: 3800 + d * 6, delay: i * 900 + Math.random() * 1500 }; });
  };
  const bez = (f, u) => { const a = 1 - u; return [a * a * f.p0[0] + 2 * a * u * f.cp[0] + u * u * f.p1[0], a * a * f.p0[1] + 2 * a * u * f.cp[1] + u * u * f.p1[1]]; };
  const plane = (x, y, ang) => { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(125,211,252,.9)'; ctx.shadowBlur = 10; ctx.beginPath();
    ctx.moveTo(7, 0); ctx.lineTo(-4, -1.2); ctx.lineTo(-6, -6); ctx.lineTo(-7.5, -6); ctx.lineTo(-5.5, -1.2); ctx.lineTo(-8, -1); ctx.lineTo(-9.5, -3); ctx.lineTo(-10.5, -3); ctx.lineTo(-9.5, 0);
    ctx.lineTo(-10.5, 3); ctx.lineTo(-9.5, 3); ctx.lineTo(-8, 1); ctx.lineTo(-5.5, 1.2); ctx.lineTo(-7.5, 6); ctx.lineTo(-6, 6); ctx.lineTo(-4, 1.2); ctx.closePath(); ctx.fill(); ctx.restore(); };
  const frame = now => {
    if ($('#loginView').hidden) { cancelAnimationFrame(raf); cv.dataset.on = ''; return; }
    const tt = now - t0; ctx.clearRect(0, 0, W, H);
    const r = Math.max(0.9, S * 0.2);
    for (const d of dots) { ctx.globalAlpha = reduce ? .45 : .32 + .18 * Math.sin(d[2] + tt / 1400); ctx.fillStyle = '#8cc8ff'; ctx.beginPath(); ctx.arc(d[0], d[1], r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const f of flights) {
      ctx.strokeStyle = 'rgba(140,200,255,.13)'; ctx.lineWidth = 1; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(f.p0[0], f.p0[1]); ctx.quadraticCurveTo(f.cp[0], f.cp[1], f.p1[0], f.p1[1]); ctx.stroke(); ctx.setLineDash([]);
      const cyc = f.dur + 2600, k = reduce ? 1 : ((tt - f.delay) % cyc + cyc) % cyc, u = Math.min(1, Math.max(0, k / f.dur)), started = reduce || tt > f.delay;
      if (started && u > 0) {
        const steps = 40, from = Math.max(0, u - 0.35);
        for (let i = 0; i < steps; i++) { const a = from + (u - from) * i / steps, b = from + (u - from) * (i + 1) / steps, A0 = bez(f, a), B0 = bez(f, b);
          ctx.strokeStyle = `rgba(255,200,87,${(i / steps) * .9})`; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(A0[0], A0[1]); ctx.lineTo(B0[0], B0[1]); ctx.stroke(); }
        if (u < 1) { const p = bez(f, u), q = bez(f, Math.min(1, u + .01)); plane(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0])); }
      }
      // destination pin
      const arr = started && u >= 1, pulse = arr ? (k - f.dur) / 2600 : 0;
      if (arr && !reduce) { ctx.strokeStyle = `rgba(255,200,87,${1 - pulse})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(f.p1[0], f.p1[1], 3 + pulse * 16, 0, 6.283); ctx.stroke(); }
      ctx.fillStyle = arr ? '#ffc857' : 'rgba(190,225,255,.85)'; ctx.beginPath(); ctx.arc(f.p1[0], f.p1[1], 2.6, 0, 6.283); ctx.fill();
      if (W > 600) { ctx.font = `500 11px ${A.lang === 'ar' ? '"IBM Plex Sans Arabic"' : 'Poppins'},sans-serif`; ctx.fillStyle = arr ? 'rgba(255,224,160,.95)' : 'rgba(200,228,255,.55)'; ctx.textAlign = 'center'; ctx.fillText(L(f.c[3], f.c[4]), f.p1[0], f.p1[1] - 9); }
    }
    // Dubai hub
    const h = proj(25.25, 55.36), pu = (tt % 2200) / 2200;
    ctx.strokeStyle = `rgba(255,200,87,${.8 - pu * .8})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h[0], h[1], 5 + pu * 22, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#ffc857'; ctx.shadowColor = '#ffc857'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(h[0], h[1], 4.5, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = `600 13px ${A.lang === 'ar' ? '"IBM Plex Sans Arabic"' : 'Poppins'},sans-serif`; ctx.fillStyle = '#ffe0a0'; ctx.textAlign = 'center'; ctx.fillText(L('دبي', 'DUBAI'), h[0], h[1] + 22);
    if (!reduce) raf = requestAnimationFrame(frame);
  };
  addEventListener('resize', () => { if (!$('#loginView').hidden) resize(); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { resize(); raf = requestAnimationFrame(frame); });
}

/* departures board */
let bTimer, bOff = 0;
const CODES = ['DP', 'GE', 'BR'];
function board() {
  const el = $('#tvRows'); if (!el) return; clearInterval(bTimer);
  const now = new Date(), base = now.getHours() * 60 + now.getMinutes();
  const rows = CITIES.slice(1).map((c, i) => ({ c, code: CODES[i % 3] + ' ' + (300 + i * 17), m: base + 12 + i * 23 }));
  const st = i => i === 0 ? 's_boarding' : i === 1 ? 's_gate' : 's_ontime';
  const draw = () => { const vis = [0, 1, 2, 3, 4].map(i => rows[(bOff + i) % rows.length]);
    el.innerHTML = vis.map((r, i) => { const mm = ((r.m + bOff * 23) % 1440 + 1440) % 1440; return `<div class="tvRow" style="--d:${i * 70}ms"><span class="n" dir="ltr">${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}</span><b>${esc(L(r.c[3], r.c[4]))}</b><span class="n" dir="ltr">${r.code}</span><span class="st ${st(i)}">${esc(t(st(i)))}</span></div>`; }).join(''); };
  draw(); bTimer = setInterval(() => { if ($('#loginView').hidden) return clearInterval(bTimer); bOff = (bOff + 1) % rows.length; draw(); }, 3600);
}
function passDate() { const d = $('#tvDate'); if (d) d.textContent = new Date().toLocaleDateString(A.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' }); }
/* show / hide the password on the sign-in form */
document.addEventListener('click', e => {
  const b = e.target.closest('#loginEye'); if (!b) return;
  const i = $('#loginPass'), show = i.type === 'password';
  i.type = show ? 'text' : 'password'; b.classList.toggle('on', show); b.setAttribute('aria-pressed', show);
  b.setAttribute('aria-label', A.lang === 'ar' ? (show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور') : (show ? 'Hide password' : 'Show password'));
  b.innerHTML = show ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>'
                  : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  i.focus();
});
// hide it again after signing in or leaving the page
document.addEventListener('submit', e => { if (e.target.id === 'loginForm') { const i = $('#loginPass'); if (i && i.type === 'text') $('#loginEye').click(); } }, true);
const on = () => { if ($('#loginView') && !$('#loginView').hidden) { sky(); board(); passDate(); } };
new MutationObserver(on).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('click', e => { if (e.target.closest('[data-lang]')) setTimeout(() => { if (!$('#loginView').hidden) { board(); passDate(); } }, 40); });
on();
})();
