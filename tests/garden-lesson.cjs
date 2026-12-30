'use strict';
// The new lesson (home/lesson.js) for grades 4, 5 and 7: a skin over today's lesson page, behind the same trial switch as home/. This file guards what must
// never break: children keep today's lesson, progress is saved exactly as core.js saves it (no hearts), hints never give the answer, and the answer log keeps its hooks.
// The walk through all 427 lessons in a real browser is described in docs/PROJECT-LOG.md (phase 15).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));
let checks = 0; const ok = (v, m) => { checks++; assert.ok(v, m); }, eq = (a, b, m) => { checks++; assert.deepEqual(a, b, m); };
const js = read('home/lesson.js'), css = read('home/lesson.css'), prof = read('profiles.js'), core = read('g4/math/core.js');

// ——— 1. Who gets it ———
const hook = prof.match(/try\{\(function\(\)\{\r?\n var m=[\s\S]*?\}\)\(\)\}catch\(e\)\{\}/)[0];
const account = (kind, extra) => Object.assign({ bustan_account: '{"email":"a@b.test"}', bustan_roster: JSON.stringify({ email: 'a@b.test', access: { kind }, students: [] }) }, extra);
const trial = () => account('staff', { bustan_garden: '1' });
function visit(pathname, hash, store, search) {
  const cls = new Set(), added = [], on = {}, w = { location: { pathname, search: search || '', hash, replace: u => { w.location.hash = u; } }, history: { state: null, replaceState: (a, b, u) => { w.location.hash = u; } }, addEventListener() {}, clearTimeout() {}, setTimeout() {}, JSON,
    localStorage: { getItem: k => (k in store ? store[k] : null), removeItem: k => { delete store[k]; } },
    document: { querySelector: () => null, createElement: t => ({ t }), head: { appendChild() {} }, body: { appendChild: e => added.push(e) }, documentElement: { classList: { add: c => cls.add(c), remove: c => cls.delete(c) } }, addEventListener: (t, f) => { on[t] = f; } } }; w.window = w;
  vm.runInNewContext(hook, w); if (on.DOMContentLoaded) on.DOMContentLoaded(); return { src: added.map(e => e.src), wait: cls.has('bl-wait'), hash: w.location.hash, fail: () => { added[0].onerror(); return [cls.has('bl-wait'), w.location.hash]; } };
}
for (const g of [4, 5, 7]) for (const s of ['math', 'arabic', 'english', 'science']) { const v = visit(`/g${g}/${s}/`, '#/u/U1L1', trial()); ok(v.src.length === 1 && /^\/home\/lesson\.js\?v=\w+$/.test(v.src[0]) && v.wait && v.hash === '#/u/U1L1', `g${g} ${s}`); }
for (const p of ['/g1/math/', '/g2/arabic/', '/g3/science/', '/g6/math/', '/g8/english/', '/g3/life/']) eq(visit(p, '#/u/U1L1', trial()).src, [], 'not yet: ' + p);
for (const kind of ['trial', 'free', 'open', 'paid', 'expired', 'school']) { const v = visit('/g4/math/', '#/test/U1', account(kind, { bustan_garden: '1' })); eq([v.src, v.wait, v.hash], [[], false, '#/test/U1'], kind + ': today\'s lesson, untouched'); }
eq(visit('/g4/math/', '#/u/U1L1', account('staff')).src, [], 'the admin who did not choose the trial'); eq(visit('/g4/math/', '#/u/U1L1', trial(), '?garden=0').src, [], 'garden=0');
let v = visit('/g4/math/', '#/l/U1L1', trial()); eq([v.hash, v.wait], ['#/wait', true], 'a workshop waits, or today\'s page would start it first'); eq(v.fail(), [false, '#/l/U1L1'], 'the file did not arrive: today\'s page opens the same link');
eq(visit('/g4/math/', '#/lab', trial()).wait, false, 'other pages are never hidden');
ok(/setTimeout\(show,5000\)/.test(hook), 'never hidden for longer than five seconds');
ok(/classList\.contains\('bl'\)\)return;/.test(read('tour.js')), 'the tour of today\'s page stays away');

// ——— 2. Files ———
const home = read('home/index.html').match(/home\.css\?v=(\w+)/)[1]; ok(js.includes(`['home.css','${home}']`), 'the same home.css version as home/index.html');
for (const s of ['math', 'arabic', 'english', 'science']) ok(has(`home/img/icon-${s}.webp`), s);
for (const f of ['assets/img/z-think.webp', 'assets/img/z-celebrate.webp', 'assets/img/z-encourage.webp', 'home/img/zaytoun-encourage.webp', 'quit-confirm.js']) { ok(has(f), f); }
for (const n of ['any-0', 'any-1']) for (const d of 'dn') ok(has(`home/art/${n}-${d}.webp`), n);
ok(!/light-dark\(|:has\(|color-mix\(|@container|\ddvh/.test(css) && !/\{[^{}@]*&/.test(css), 'css for old phones'); ok(!/\p{Extended_Pictographic}/u.test(css + js), 'no emoji');
ok(css.split('\n').every(l => !/^\.(?:btn|card|scene|sheet)\b[^.]*\{/.test(l)), 'home.css pieces are not redefined');

// ——— 3. Saving: the same as finish() in core.js, without hearts ———
ok(/ok\*10\+\(pc===100\?20:0\)/.test(core) && /run\.ok\*10\+\(pc===100\?20:0\)/.test(js), 'points');
ok(/S\.done\[run\.key\]=Math\.max\(S\.done\[run\.key\]\|\|0,pc\)/.test(js) && /if\(run\.key&&!run\.review\)/.test(js), 'the best result stays'); ok(/S\.log\.length>200\)S\.log\.shift\(\)/.test(js), 'log'); ok(!/S\.(?:hearts|hday)\s*[-+=]|S\.(?:hearts|hday)--/.test(js), 'hearts are never touched');
eq([...new Set([...js.matchAll(/localStorage\.(?:setItem|removeItem)\((\w+|'[^']*')/g)].map(m => m[1]))], ['PK'], 'one key of its own'); ok(/PK='bustan_place_v1'/.test(js) && !/bustan_place_v1/.test(prof), 'and it is not a progress key');
// ——— 4. What the answer log, the mistakes log and the problem report look for ———
for (const x of ['root.className=\'qz\'', 'class="qbar"', 'class="qq q', 'class="opts ', 'class="opt\'', 'id="qchk"', '>تحقّق</button>', "classList.add('tried')", "classList.add('ok')", "classList.add('bad')", "classList.toggle('sel'", 'data-lesson-title="']) ok(js.includes(x), x);

// ——— 5. Hints ———
function load(grade, subject, units) {
  const node = () => ({ dataset: {}, classList: { toggle() {}, contains: () => false, add() {}, remove() {} }, append() {}, addEventListener() {} });
  const doc = Object.assign(node(), { documentElement: node(), head: node(), createElement: node, querySelector: () => null, querySelectorAll: () => [], currentScript: { src: 'https://x.test/home/lesson.js?v=t' } });
  const w = { document: doc, location: { pathname: `/g${grade}/${subject}/`, hash: '', href: `https://x.test/g${grade}/${subject}/` }, URL, addEventListener() {}, UNITS: units, setTimeout() {} }; w.window = w;
  const E = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  w.APP = { S: { done: {}, log: [], seen: {} }, R: {}, esc: s => String(s).replace(/[&<>"]/g, c => E[c]), ar: s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]), shuffle: a => a, pick: a => a[0], gen: { LES: units.flatMap(u => u.les), NUM: {} } };
  vm.runInNewContext(js, w); return w.BUSTAN_LESSON;
}
const Q = (q, o, a) => ({ q, oo: o.map((t, i) => ({ t, ok: i === a })) });
const one = l => [{ id: 'U1', t: 'و', les: [Object.assign({ id: 'U1L1', t: 'د', pts: [], terms: [] }, l)] }];
{ const B = load(4, 'math', one({}));
  const c = B.compare(Q('أقارن: 3456789 ○ 3465000', ['&lt;', '&gt;', '='], 0)); ok((c.match(/class="df"/g) || []).length === 2 && (c.match(/class="eq"/g) || []).length === 4, 'two numbers: the first different digit is lit'); ok(!/[<>=]\s*<\/i>/.test(c) && !/&[lg]t;/.test(c), 'the sign is not shown');
  eq(B.compare(Q('أقارن: 0.18 ○ 0.29', ['<', '>', '='], 0)), '', 'not for decimals'); eq(B.compare(Q('أيّ الأعداد أكبر: 475 أم 546؟', ['475', '546'], 1)), '', 'not when the numbers are the answers');
  ok(B.leaks('نقارن من اليسار: 546 أكبر', Q('?', ['475', '546'], 1)) && !B.leaks('نقارن 5460', Q('?', ['475', '546'], 1)) && B.leaks('الناتج ٥٤٦.', Q('?', ['475', '546'], 1)), 'numbers');
  ok(B.leaks('أحرف العطف: و، أو، ف، ثمّ.', Q('?', ['ثمّ', 'قرأت'], 0)) && B.leaks('ضمير الغائب: هو، هي، هم...', Q('?', ['هم', 'هي'], 0)), 'short words before a full stop'); }
let hints = 0;
for (const g of [4, 5, 7]) for (const s of ['math', 'arabic', 'english', 'science']) {
  const w = {}; w.window = w; vm.runInNewContext(read(`g${g}/${s}/content.js`), w); const units = w.UNITS; units.forEach(u => u.les.forEach(l => { l.u = u; })); const B = load(g, s, units);
  for (const u of units) for (const l of u.les) { const T = (l.terms || []).filter(t => t[1]);
    for (const t of T) { // «أيّ مفهوم يدلّ عليه التعريف؟» كما يصنعه les.js
      const others = T.filter(x => x !== t).map(x => x[0]).slice(0, 3); if (others.length < 2) continue; const q = Q('أيّ مفهوم يدلّ عليه التّعريف الآتي؟ ' + t[1], [t[0], ...others], 0);
      const all = [].concat((l.pts || []), T.map(x => x[0] + ': ' + x[1])).filter(x => !B.leaks(x, q)); const bare = x => x.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا');
      ok(all.every(x => t[0].length < 4 || !bare(x).toLowerCase().includes(bare(t[0]).toLowerCase())), `${g}-${s} ${l.id}: a hint holds the answer «${t[0]}»`); hints++; } }
}
ok(hints > 800, 'many questions tried: ' + hints);
console.log('garden-lesson: ' + checks + ' checks passed');
