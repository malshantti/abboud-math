'use strict';
// Grade 5 math, part 1: the book's «تمارين عامة» lesson at the end of units 1–5 (audit D P1-5), added in content-review.js
// (AI-assembled from the book's exercise pages, not teacher-reviewed). Checks: ids and book pages, no existing lesson changed,
// every book-question key recomputed here, no option equal in value to the key, the lesson quiz builds, totals, learner
// index, review registry, cache tokens, and (with jsdom) the real page.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), cp = require('node:child_process'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.equal(JSON.stringify(a), JSON.stringify(b), m); checks++; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function load(files) {
  const win = {}; win.window = win;
  win.CFG = { grade: 5, subject: 'math', key: 'k' };
  win.APP = { esc: x => String(x), ic: () => '', pick: a => a[Math.floor(Math.random() * a.length)], shuffle, S: { done: {}, seen: {} }, R: {}, quiz() {}, ar: x => String(x), save() {}, $: () => null, $$: () => [] };
  const ctx = vm.createContext(Object.assign(win, { console, Math, Date, JSON, Object, Array, String, Number, Set, Map, setTimeout() {}, document: { querySelector: () => null } }));
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  return win;
}
const W = load(['ar-count.js', 'g5/math/content.js', 'g5/math/content-review.js', 'g5/math/mgen.js', 'g5/math/les.js']);
const U = W.UNITS, G = W.APP.gen, MG = W.MG;
// Book index (MATH05P1, 3rd ed. 2021): the review lesson of each unit, its lesson number and page.
const TOC = { U1: ['U1L5', 24], U2: ['U2L5', 49], U3: ['U3L4', 69], U4: ['U4L6', 92], U5: ['U5L4', 110] };
const base = process.env.CACHE_BASE_REF || 'origin/main';
try {
  const o = {}; o.window = o; vm.runInContext(cp.execFileSync('git', ['show', base + ':g5/math/content.js'], { cwd: root, encoding: 'utf8' }), vm.createContext(o));
  for (const u of o.UNITS) { const now = U.find(x => x.id === u.id); eq(now.les.slice(0, u.les.length).map(l => l.id + ':' + JSON.stringify(l, (k, v) => k === 'u' ? undefined : v)), u.les.map(l => l.id + ':' + JSON.stringify(l).replace(/٫/g, ',')), u.id + ': existing lessons unchanged'); }
  for (const u of o.UNITS) { const extra = U.find(x => x.id === u.id).les.length - u.les.length; eq(extra, TOC[u.id] ? 1 : 0, u.id + ': one lesson added only to units 1–5'); }
} catch (e) { if (!/unknown revision|bad revision|not a git/.test(String(e))) throw e; }
{ const again = load(['g5/math/content.js', 'g5/math/content-review.js', 'g5/math/content-review.js']); eq(again.UNITS.reduce((n, u) => n + u.les.length, 0), U.reduce((n, u) => n + u.les.length, 0), 'loading the file twice adds nothing'); }
const all = U.flatMap(u => u.les.map(l => l.id)); eq(new Set(all).size, all.length, 'lesson ids are unique');
const NEW = [];
for (const [uid, [id, pg]] of Object.entries(TOC)) {
  const u = U.find(x => x.id === uid), l = u.les[u.les.length - 1]; NEW.push(l);
  eq([l.id, l.t, l.pg], [id, 'تمارين عامة', pg], uid + ': last lesson is the book review lesson');
  ok(l.gen.length && l.gen.every(k => typeof MG[k] === 'function') && l.gen.every(k => u.les.slice(0, -1).some(x => (x.gen || []).includes(k))), id + ': practice mixes the generators of the unit\'s own lessons');
  eq(l.gen.slice().sort(), [...new Set(u.les.slice(0, -1).flatMap(x => x.gen || []))].sort(), id + ': every lesson of the unit is in the review');
  ok(l.img.every(p => fs.existsSync(path.join(root, 'g5/math/bookimg/p' + p + '.webp')) && p >= pg && p < pg + 5), id + ': book page images exist');
  ok(l.bmc.length >= 4 && l.bmc.every(b => b[2] === 0 && b[3] >= pg && b[3] <= pg + 1), id + ': book questions from the review pages');
  ok(l.facts.some(f => f[1] === 0) && l.facts.some(f => f[1] === 1) && l.ex.length >= 2, id + ': facts and worked examples');
  for (const m of JSON.stringify([l.pts, l.ex]).matchAll(/\(ص\s*(\d+)/g)) ok(+m[1] >= pg && +m[1] <= pg + 1, id + ': cites only its review pages');
}
ok(/الذكاء الاصطناعي/.test(read('g5/math/content-review.js').split('\n').slice(0, 3).join('')) && /لم يراجعها معلّم/.test(read('g5/math/content-review.js').split('\n').slice(0, 3).join('')), 'header marks the file as AI-assembled and not teacher-reviewed');

// ---------- book-question keys, recomputed ----------
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
const R = s => { const m = String(s).trim().match(/^(\d+)\/(\d+)$/); if (m) return +m[1] / +m[2]; const n = String(s).trim().replace(/\s*(سم|م|أجزاء)$/, ''); return /^\d+(\.\d+)?$/.test(n) ? +n : NaN; };
const calc = e => Function('return ' + e.replace(/(\d+(?:\.\d+)?)\/(\d+)/g, '($1/$2)').replace(/×/g, '*').replace(/÷/g, '/'))(); // a/b is one number: 7 ÷ 1/8 = 56
const VIS = { 'السبت': 250, 'الأحد': 500, 'الاثنين': 350, 'الثلاثاء': 400, 'الأربعاء': 200, 'الخميس': 150 };
const primes = n => { const f = []; for (let d = 2; n > 1; d++) while (n % d === 0) { f.push(d); n /= d; } return f; };
const want = {
  'أيّ من الأعداد الآتية يقبل العدد 49 القسمة عليه؟': o => 49 % +o === 0,
  'ما أوّل 3 مضاعفات للعدد 9؟': o => o === '9، 18، 27',
  'كم عاملًا للعدد الأوّلي؟': o => o === 'عاملان',
  'أيّ من الأعداد الآتية عدد أوّلي؟': o => +o > 1 && primes(+o).length === 1,
  'ما العدد الأوّلي الزوجي من بين الأعداد الزوجية الآتية؟': o => +o === 2,
  'ما التحليل الصحيح للعدد 36 إلى عوامله الأوّلية؟': o => { const f = o.split(' × ').map(Number); return f.reduce((a, b) => a * b, 1) === 36 && f.every(x => primes(x).length === 1); },
  'ما (ع.م.أ) للعددين 10 و20؟': o => +o === gcd(10, 20),
  'ما (م.م.أ) للعددين 10 و20؟': o => +o === 20,
  'ما أبسط صورة للكسر 8/20؟': o => o === '2/5',
  'ما ناتج 1/2 ÷ 2/3؟': o => Math.abs(R(o) - 0.75) < 1e-9,
  'ما ناتج 5/7 × 21/15؟': o => Math.abs(R(o) - 1) < 1e-9,
  'كم جزءًا متساويًا يمكن تقسيم كعكتين؛ بحيث يكون كلّ جزء 2/4 كعكة؟': o => R(o) === 2 / (2 / 4),
  'ممرّ حديقة فيه 12 بلاطة، طول كلّ بلاطة 1/2 م، فما طول هذا الممرّ؟': o => R(o) === 6,
  'أيّ من الوحدات الآتية وحدة قياس مساحة؟': o => /مربّع/.test(o),
  'ما طول ضلع مربّع مساحته 36 سم²؟': o => o === '6 سم',
  'ما عرض مستطيل مساحته 80 سم²، وطوله 10 سم؟': o => o === '8 سم',
  'مثلث إحدى زواياه قائمة. ما نوعه من حيث الزوايا؟': o => o === 'قائم الزاوية'
};
for (const l of NEW) for (const b of l.bmc) {
  const q = b[0].replace(/^عدد زوّار[^.]*\. /, ''), opts = b[1];
  eq(new Set(opts).size, opts.length, l.id + ': options differ: ' + q);
  let f = want[q], m;
  if (!f && (m = q.match(/^ما ناتج ([\d.]+ [×÷] [\d.]+(?: [×÷] [\d.]+)?)؟$/))) { const v = calc(m[1]); f = o => Math.abs(+o - v) < 1e-9; }
  if (!f && /يوم الخميس/.test(q)) f = o => +o === VIS['الخميس'];
  if (!f && /أكثر ما يكون/.test(q)) f = o => VIS[o] === Math.max(...Object.values(VIS));
  if (!f && /أقلّ ما يكون/.test(q)) f = o => VIS[o] === Math.min(...Object.values(VIS));
  if (!f && /الثلاثاء والأربعاء/.test(q)) f = o => +o === VIS['الثلاثاء'] + VIS['الأربعاء'];
  if (!f && /الفرق بين/.test(q)) f = o => +o === Math.max(...Object.values(VIS)) - Math.min(...Object.values(VIS));
  ok(f, l.id + ': the test knows how to check: ' + q);
  ok(f(opts[0]), l.id + ': key is right: ' + q + ' → ' + opts[0]);
  ok(opts.slice(1).every(o => !f(o)), l.id + ': only one right option: ' + q);
  const vals = opts.map(R); if (vals.every(v => !isNaN(v))) ok(new Set(vals.map(v => v.toFixed(9))).size === vals.length, l.id + ': no option equals the key in another form: ' + q);
  if (/الخميس|الأحد|الثلاثاء/.test(b[0])) ok(/السبت 250، الأحد 500، الاثنين 350، الثلاثاء 400، الأربعاء 200، الخميس 150/.test(b[0]), l.id + ': chart questions carry their data');
}
// worked examples with plain numeric chains hold
const AR = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.');
for (const l of NEW) for (const [, a] of l.ex) for (const seg of AR(a).split(/[،؛:]|\(|\)/)) {
  const parts = seg.split('=').map(s => s.replace(/(سم|زائرًا|كيلومترًا)\.?$/, '').trim());
  if (parts.length < 2 || !parts.every(p => /^\d([\d\s+−×÷/.]*\d)?$/.test(p))) continue;
  const v = parts.map(p => calc(p.replace(/−/g, '-')));
  for (let i = 1; i < v.length; i++) ok(Math.abs(v[i] - v[0]) < 1e-9, l.id + ': worked example holds: ' + seg.trim());
}
eq(AR('١٥٠٠ = ٢ × ٢ × ٣ × ٥ × ٥ × ٥').split(' = ').map(x => calc(x)), [1500, 1500], 'U1L5: 1500 factorisation');

// ---------- the lesson quiz ----------
for (const l of G.LES.filter(x => NEW.includes(x))) for (let r = 0; r < 5; r++) {
  const qs = G.lesQs(l, 1), plain = s => String(s).replace(/<[^>]+>/g, '').trim();
  ok(qs.length >= 10 && qs.length <= 14, l.id + ': quiz length ' + qs.length);
  ok(qs.every(q => q.o.length >= 2 && new Set(q.o.map(plain)).size === q.o.length && q.a < q.o.length), l.id + ': quiz questions well-formed');
  ok(qs.some(q => /من أسئلة كتاب الطالب/.test(q.q)) && qs.some(q => !/من أسئلة كتاب الطالب|^صواب أم خطأ/.test(plain(q.q))), l.id + ': book questions and generated questions');
}

// ---------- totals, learner index, admin counts, registry, cache ----------
const LT = require(path.join(root, 'tools/lesson-totals.cjs')).compute();
eq(LT.bustan_g5_math_v1.total, 48, 'lesson totals: g5 math has 48 lessons');
ok(/'bustan_g5_math_v1' => 48/.test(read('backend/app/Support/Ar.php')), 'Ar.php LESSON_TOTALS has 48 for g5 math');
{ const w = {}; w.window = w; vm.runInContext(read('learner-index.js'), vm.createContext(w)); const s = w.BUSTAN_LESSONS.subjects['g5-math']; eq(s.l.length, 48, 'learner index: 48 g5 math lessons'); const ids = s.l.map(x => x[0]); ok(ids.indexOf('U1L5') === ids.indexOf('U1L4') + 1 && ids.indexOf('U5L4') === ids.indexOf('U5L3') + 1, 'learner index keeps book order'); }
const reg = JSON.parse(read('content/review/registry.json')), auto = JSON.parse(read('content/review/auto/2026-12-23-ai-written-g5-review.json'));
for (const l of NEW) { const r = reg.lessons.find(x => x.key === 'g5-math/' + l.id), a = auto.records.find(x => x.key === 'g5-math/' + l.id); ok(r && a && a.status === 'ai_flagged' && a.contentHash === r.hash, l.id + ': registry entry and AI-written flag on the current hash'); }
const html = read('g5/math/index.html'), sw = read('g5/math/sw.js'), tok = (html.match(/"content-review\.js\?v=([^"]+)"/) || [])[1];
ok(tok && html.indexOf('"content.js?v=') < html.indexOf('"content-review.js?v=') && html.indexOf('"content-review.js?v=') < html.indexOf('"les.js?v='), 'index.html loads content-review.js after content.js, before the engine');
ok(sw.includes('"content-review.js?v=' + tok + '"'), 'sw.js caches content-review.js with the same token');

// ---------- the real page ----------
let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('g5-review-lessons: ' + checks + ' checks passed (jsdom not installed; real-page part skipped)'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; try { return fs.readFileSync(path.join(root, decodeURIComponent(u.pathname))); } catch (e) { return /^\/content-live\//.test(u.pathname) ? fs.readFileSync(path.join(root, 'live-none.js')) : null; } }; // كما في .htaccess: لا شيء منشور = ملف فارغ
const resources = () => requestInterceptor
  ? { interceptors: [requestInterceptor(req => { const b = local(req.url), ext = new URL(req.url).pathname.split('.').pop(); return b ? new Response(b, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } }) : new Response('', { status: 404 }); })] }
  : new (class extends ResourceLoader { fetch(url) { const b = local(url); return b ? Promise.resolve(b) : null; } })();
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const vc = new VirtualConsole(), errors = [];
  vc.on('jsdomError', e => { if (!/Not implemented|Could not load/.test(e.message)) errors.push(e.message); });
  const prof = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: JSON.stringify({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1' };
  const dom = new JSDOM(read('g5/math/index.html'), { runScripts: 'dangerously', resources: resources(), url: 'https://bustankids.com/g5/math/#/u/U5L4', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) { for (const [k, v] of Object.entries(prof)) w.localStorage.setItem(k, v); w.fetch = () => Promise.reject(new Error('offline test')); w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.requestIdleCallback = () => 0; } });
  const w = dom.window, txt = () => w.document.querySelector('#app').textContent.replace(/\s+/g, ' ');
  for (let i = 0; i < 80 && !(w.APP && w.APP.gen); i++) await wait(100);
  await wait(400);
  ok(/تمارين عامة/.test(txt()) && /كتاب الطالب ص ١١٠/.test(txt()), 'U5L4 lesson page shows its title and book page');
  w.document.querySelector('#go').click(); await wait(300);
  ok(w.location.hash === '#/quiz' && w.document.querySelectorAll('.opt').length >= 2, 'U5L4 quiz opens');
  eq(errors, [], 'no script errors on the page');
  await wait(50); w.requestAnimationFrame = () => 0; w.close();
  console.log('g5-review-lessons: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
