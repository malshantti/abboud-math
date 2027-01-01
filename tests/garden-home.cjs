'use strict';
// The new student home (home/): every subject is a tree that grows with its lessons. It is behind a trial switch that only
// the site admin has, it only reads the child's progress, and its «next lesson» follows the same rule as entry.js.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const page = read('home/index.html'), js = read('home/home.js'), css = read('home/home.css') + read('home/progress.css'), index = read('index.html'), login = read('login.js'), sw = read('sw.js');

// ——— 1. The trial switch ———
const heads = h => [...h.slice(0, h.indexOf('</head>')).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
function run(code, search, store) {
  const to = [], w = { location: { search, hash: '', replace: u => to.push(u) }, document: { documentElement: { dataset: {} } }, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
  w.window = w; vm.runInNewContext(code, w); return { to, store, w };
}
const account = (kind, extra) => Object.assign({ bustan_account: '{"email":"a@b.test"}', bustan_roster: JSON.stringify({ email: 'a@b.test', access: { kind }, students: [] }) }, extra);
for (const kind of ['trial', 'free', 'open', 'paid', 'expired', 'school']) {
  eq(run(heads(page), '', account(kind)).to, ['../?hub=1'], kind + ': home/ sends the child back to today\'s page');
  eq(run(heads(index), '?hub=1', account(kind, { bustan_garden: '1' })).to, [], kind + ': the hub never opens home/, even with the flag');
}
eq(run(heads(page), '', {}).to, ['../?hub=1'], 'signed out: sent back');
eq(run(heads(page), '', { bustan_garden: '1', bustan_account: '{"email":"x@b.test"}', bustan_roster: account('staff').bustan_roster }).to, ['../?hub=1'], 'a roster left by another account does not open it');
let r = run(heads(page), '', account('staff'));
eq([r.to, r.store.bustan_garden], [[], '1'], 'the admin opens it, and it is remembered');
eq(run(heads(index), '?hub=1', r.store).to, ['/home/'], 'then the hub leads to it');
eq(run(heads(index), '?hub=1', account('staff')).to, [], 'the admin who did not choose it keeps today\'s page');
for (const q of ['', '?welcome=1', '?hub=1&change=1', '?change=1', '?hub=1&welcome=1']) eq(run(heads(index), q, account('staff', { bustan_garden: '1' })).to, [], 'not redirected: ' + (q || 'the front page'));
r = run(heads(index), '?hub=1&garden=0', account('staff', { bustan_garden: '1' })); eq([r.to, 'bustan_garden' in r.store], [[], false], 'garden=0 returns to today\'s page and forgets the choice');
ok(page.includes('href="../?hub=1&amp;garden=0"'), 'the way back is on the page');
ok(/<meta name="robots" content="noindex">/.test(page), 'not for search engines');
ok(/data-preview-home/.test(login) && /openPreview\('home\/'/.test(login) && /\|home\)\\\/\$\/\.test\(path\)\|\|!isStaff\(\)/.test(login), 'the login page offers it in the admin preview block only');
ok(!/home\//.test(sw), 'children do not download it with the offline copy');
const v = login => (login.match(/login\.js\?v=([^"]+)"/) || [])[1]; eq(v(read('login.html')), v(sw), 'login.js has the same version in login.html and sw.js');

// ——— 2. Read only: no write to a progress key ———
const writes = [...js.matchAll(/\bset\('([^']+)'/g)].map(m => m[1]);
eq([...new Set(writes)].sort(), ['abboud_theme', 'bustan_garden_seen', 'bustan_grade', 'bustan_last'], 'the only keys it writes');
eq([...js.matchAll(/[^.\w]set\(([^')][^,]*),/g)].map(m => m[1]).filter(k => k !== 'k'), ['SAVED'], 'and the list of subjects saved on this device'); ok(js.includes("SAVED='bustan_saved_v1'"), 'its name');
eq((js.match(/set\('bustan_grade'/g) || []).length, 3, 'bustan_grade: only for the grade picker'); ok(/function pickGrade\(\)\{[^\n]*if\(me\.id!==PREVIEW\|\|/.test(js), 'following a subject\'s grade: only for the preview profile'); ok(js.indexOf("if(me.id!==PREVIEW)return;") > 0 && js.indexOf("if(me.id!==PREVIEW)return;") < js.indexOf("set('bustan_grade'"), 'and only for the admin\'s preview profile');
ok(!/\.writer\(|store\.set|JOURNAL\.(record|setLast)|PROFILES\.restore/.test(js), 'no other way to write progress');

// ——— 3. Files ———
for (const [f, src] of [['profiles.js', read('welcome.js')], ['catalog.js', read('welcome.js')]]) eq(page.split(f + '?v=')[1].split('"')[0], src.split(f + '?v=')[1].split("'")[0], f + ' has the version welcome.js loads');
const LN = read('entry.js').match(/const LN='([^']+)'/)[1]; for (const f of ['learner-index.js', 'learner.js', 'journal.js']) ok(page.includes(f + '?v=' + LN + '"'), f + ' has the version entry.js loads');
for (const m of page.matchAll(/(?:src|href)="([^"#?]+\.(?:js|css|png|webp|woff2|webmanifest))/g)) ok(has('home/' + m[1]), 'exists: ' + m[1]);
for (const m of (js + css).matchAll(/(?:'|\()((?:\.\.\/assets|img|art)\/[\w./-]+\.(?:webp|woff2))/g)) ok(has('home/' + m[1]), 'exists: ' + m[1]);
ok(!/light-dark\(|:has\(|color-mix\(|@container|dvh/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'no CSS that older phones do not know');
ok(![...css.matchAll(/font(?:-size)?:[^;}]*?(\d*\.?\d+)rem/g)].some(m => +m[1] < .875), 'no text under 14px');
ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(js + page), 'no emoji');

// ——— 4. Real lessons ———
const w = {}; w.window = w; vm.runInNewContext(read('learner-index.js') + '\n' + read('catalog.js'), w);
const plain = o => JSON.parse(JSON.stringify(o)), IDX = plain(w.BUSTAN_LESSONS.subjects), C = plain(w.CATALOG), L0 = require(path.join(root, 'learner.js')), G = require(path.join(root, 'home/home.js'));
const L = Object.assign({}, L0, { codes: () => Object.keys(IDX), summarize: (c, r) => L0.summarize(c, r, IDX), lessonStates: (c, r) => L0.lessonStates(c, r, IDX), lessonTitle: (c, i) => L0.lessonTitle(c, i, IDX), lessonHref: (c, i) => L0.lessonHref(c, i, IDX) });
for (const e of C.entries.filter(e => e.status === 'active')) {
  ok(G.ART.includes(e.subject) && has('home/img/icon-' + e.subject + '.webp'), 'picture for ' + e.subject);
  for (const g of [2, 3, 4]) for (const d of 'dn') ok(has(`home/art/${e.subject}-${g}-${d}.webp`), `tree ${e.subject} ${g} ${d}`);
}
for (const n of ['any-0', 'any-1', 'hills', 'grass', 'wall']) for (const d of 'dn') ok(has(`home/art/${n}-${d}.webp`), n + d);
const kb = fs.readdirSync(path.join(root, 'home/art')).reduce((s, f) => s + fs.statSync(path.join(root, 'home/art', f)).size, 0) / 1024; ok(kb < 1500, 'pictures stay light: ' + Math.round(kb) + ' KB');
const UNITS = {}; vm.runInNewContext(read('home/subjects.js'), { window: UNITS }); const OUT = G.outline(IDX, plain(UNITS.BUSTAN_UNITS));
const now = new Date(2026, 11, 30, 12).getTime(); // a Wednesday
const raw = (code, n) => { const d = IDX[code], ids = d.l.slice(0, n).map(l => l[0]), at = new Date(now - 36e5).toISOString();
  return d.f === 'early' ? { version: 1, completed: Object.fromEntries(ids.map(i => [i, { at, attempts: 1 }])) } : d.f === 'ui7m' ? { skills: Object.fromEntries(ids.map(i => [i, { status: 'mastered', best: 95, lastAt: at }])) } : d.f === 'ui7e' ? { units: Object.fromEntries(ids.map(i => [i, { quiz: { best: 95 } }])) } : { done: Object.fromEntries(ids.map(i => [i, 95])), log: ids.map(i => ({ t: now - 36e5, k: i, pc: 95 })) }; };
const build = (grade, done, o) => G.build(Object.assign({ C, L, read: c => (done[c] ? raw(c, done[c]) : null), grade, me: { name: 'ليان' }, acct: { grade }, ent: () => 'ok', hidden: () => false, j: { days: {}, last: null }, st: { streak: 0, stars: 0, activeToday: false }, now, index: IDX, outline: OUT }, o));
const hrefs = h => [...h.matchAll(/href="([^"]*)"/g)].map(m => m[1]);
for (let g = 1; g <= 8; g++) {
  const own = Object.keys(IDX).filter(c => c.startsWith('g' + g + '-')), first = own.find(c => c.endsWith('-math'));
  let m = build(g, {}); eq(m.rows.length, 4, `grade ${g}: four subjects`); ok(m.fresh && m.isNew && m.cont.code === first && m.cont.id === IDX[first].l[0][0], `grade ${g}: a new child starts at the first lesson`);
  let h = G.shell(m, 'home'); ok(/>ابدأ </.test(h) && /هنا بستانك/.test(h) && !/undefined|null|NaN/.test(h), `grade ${g}: new child`); eq((h.match(/any-0-d/g) || []).length, 4, `grade ${g}: four seeds`);
  m = build(g, { [first]: 3 }); eq([m.cont.href, m.rows.find(r => r.code === first).d, m.fresh], [L.summarize(first, raw(first, 3)).nextLesson.href, 3, false], `grade ${g}: next lesson after three`);
  for (const v of G.NAV.map(n => n[0])) { h = G.shell(m, v); ok((h.match(/aria-current="page"/g) || []).length === 2 && (h.match(/id="h"/g) || []).length === 1 && !/undefined|null|NaN/.test(h), `grade ${g} ${v}: one title, marked in both menus`); }
  eq(hrefs(G.VIEWS.lab(m)), m.rows.map(r => '../' + r.path + '#/lab'), `grade ${g}: a lab for every subject`);
  ok(m.rows.every(r => hrefs(G.VIEWS.family(m)).includes('#report/' + r.code)) && hrefs(G.VIEWS.family(m)).includes('#report'), `grade ${g}: a report for every subject`);
  ok(m.rows.every(r => hrefs(G.VIEWS.awards(m)).includes('#' + r.code)), `grade ${g}: awards`);
}
// Everything today's page leads to stays reachable.
let m = build(4, { 'g4-math': 29, 'g4-science': 6 }), all = G.NAV.flatMap(n => hrefs(G.shell(m, n[0])));
for (const u of ['/account', '../login.html?switch=1', '../login.html?logout=1', '../?welcome=1', '../?change=1', '#g4-math', '../g4/science/#/u/' + L.summarize('g4-science', raw('g4-science', 6)).nextLesson.id]) ok(all.includes(u), 'reachable: ' + u);
eq(m.today.map(x => x.code), ['g4-science'], '«today»: the other started subject'); eq(m.rows.map(r => r.stage), [3, 0, 0, 2], 'stages');
// The last lesson opened comes first; if it is done, the next one.
m = build(4, { 'g4-math': 29, 'g4-science': 6 }, { j: { days: {}, last: { subject: 'g4-science', lesson: IDX['g4-science'].l[9][0], t: now } } }); eq([m.cont.code, m.cont.id, m.cont.resume], ['g4-science', IDX['g4-science'].l[9][0], true], 'resume the lesson he left'); ok(/أكمل الدرس/.test(G.shell(m, 'home')), 'and the button says so');
m = build(4, { 'g4-science': 6 }, { j: { days: {}, last: { subject: 'g4-science', lesson: IDX['g4-science'].l[2][0], t: now } } }); eq([m.cont.id, m.cont.resume], [L.summarize('g4-science', raw('g4-science', 6)).nextLesson.id, false], 'a finished last lesson gives the next one');
// Locked and hidden subjects.
m = build(4, { 'g4-math': 29 }, { ent: (g, s) => (s === 'math' ? 'locked' : 'ok') }); let h = G.shell(m, 'home');
ok(m.cont.code !== 'g4-math' && hrefs(h).includes('/account/subscribe') && !h.includes('data-code="g4-math"') && !hrefs(G.VIEWS.lab(m)).some(u => u.includes('math')), 'a locked subject leads to subscribing');
m = build(4, {}, { ent: () => 'locked' }); ok(m.cont === null && /اشترك/.test(G.shell(m, 'home')) && G.NAV.every(n => G.shell(m, n[0]).length > 500), 'all locked');
m = build(4, {}, { hidden: (g, s) => s === 'arabic' }); eq(m.rows.length, 3, 'a subject the admin hid is left out');
m = build(4, Object.fromEntries(['math', 'arabic', 'english', 'science'].map(s => ['g4-' + s, 999]))); ok(m.cont === null && /أتممت كل الدروس/.test(G.shell(m, 'home')) && m.rows.every(r => r.stage === 4), 'everything finished');
ok(!G.shell(build(4, {}, { me: { name: '<img src=x onerror=1>' } }), 'family').includes('<img src=x'), 'the name is escaped');
ok(/أهلًا بك، /.test(G.shell(build(4, {}, { preview: true }), 'home')), 'the preview profile is not greeted by its name');
// Growth and celebration.
eq([[0, 20], [1, 100], [15, 100], [40, 100], [70, 100], [100, 100], [0, 0]].map(a => G.stage(...a)), [0, 1, 2, 3, 4, 4, 0], 'growth stages');
m = build(4, { 'g4-math': 29 }); eq(G.grown(m, { 'g4-math': 2, 'g4-arabic': 0 }).code, 'g4-math', 'a tree that grew'); eq([G.grown(m, undefined), G.grown(m, {}), G.grown(m, { 'g4-math': 3 }), G.grown(m, { 'g4-math': 4 })], [null, null, null, null], 'not on the first visit, twice, or after a reset');
ok(/أزهرت الشجرة!/.test(G.party(m, m.rows[0])), 'celebration text');
// The week starts on Saturday; days come from the journal, and an older streak is not lost.
const D = (d, dev) => ({ ['2026-12-' + d]: { [dev || 'abcd1234']: { stars: 1, lessons: 1, answers: 1, subjects: [] } } });
const on = wk => wk.map(d => (d.on ? 1 : 0)).join('');
eq(on(G.week({ days: Object.assign(D('25'), D('26'), D('28')) }, { streak: 0 }, now)), '1010000', 'journal days of this week only'); eq(G.week({ days: {} }, null, now).findIndex(d => d.now), 4, 'today is Wednesday');
eq(on(G.week({ days: {} }, { streak: 2 }, now)), '0011000', 'a streak from before the journal, not learned today yet'); eq(on(G.week({ days: {} }, { streak: 9, activeToday: true }, now)), '1111100', 'and learned today');

// ——— 5. The subject page (home/#g4-math): one look for the 32 subjects ———
eq(read('home/subjects.js').replace(/\r\n/g, '\n'), require(path.join(root, 'tools/build-home-subjects.cjs')).build(), 'home/subjects.js is current (node tools/build-home-subjects.cjs)');
const open = (code, done, o) => build(+code[1], done, Object.assign({ open: code }, o));
eq(Object.keys(OUT).sort(), Object.keys(IDX).sort(), 'units for every subject');
for (const code of Object.keys(IDX)) {
  const d = IDX[code], N = d.l.length;
  for (const n of [0, 1, Math.ceil(N / 2), N]) {
    m = open(code, { [code]: n }); const s = m.sub, sum = L.summarize(code, raw(code, n)), les = s.groups.flatMap(g => g.les);
    eq([les.map(l => l.id), les.map(l => l.href)], [d.l.map(l => l[0]), d.l.map(l => L.lessonHref(code, l[0]))], `${code} ${n}: every lesson once, in the book's order`);
    eq([s.d, s.n, s.stars, les.filter(l => l.done).length, les.reduce((a, l) => a + l.stars, 0)], [sum.done, sum.total, sum.stars, sum.done, sum.stars], `${code} ${n}: lessons and stars as everywhere else`);
    eq(s.cont && s.cont.id, sum.nextLesson && sum.nextLesson.id, `${code} ${n}: next lesson`);
    let rows = 0, now = 0;
    for (const p of s.parts) { h = G.shell(m, code, p); ok(!/undefined|NaN|>null</.test(h) && (h.match(/id="h"/g) || []).length === 1 && (h.match(/aria-current="true"/g) || []).length === 2 + (s.parts.length > 1), `${code} part ${p}`); rows += (h.match(/class="les /g) || []).length; now += (h.match(/class="les now"/g) || []).length; ok((h.match(/<details[^>]* open>/g) || []).length === (s.flat ? 0 : 1), `${code} part ${p}: one open unit`); }
    eq([rows, now], [N, n === N ? 0 : 1], `${code} ${n}: all lessons are drawn, one is marked`);
  }
  eq(OUT[code].u.reduce((a, u) => a + u[2], 0), N, code + ': unit sizes'); eq([...new Set(OUT[code].u.map(u => u[1]))], [1, 2], code + ': two parts');
}
eq(['g1-math', 'g4-math', 'g6-arabic', 'g6-math', 'g6-english', 'g3-math'].map(c => { const s = open(c, {}).sub; return [s.word, s.groups[0].no, s.groups[0].test ? s.groups[0].test.href : '', s.level, s.flat, s.tools.length].join(' '); }),
  ['الفصل    false 4', 'الجزء الوحدة ١ /g4/math/#/test/U1  false 5', 'الجزء الوحدة ١   false 5', 'الفصل الوحدة الأولى /g6/math/#/quiz/U1 /g6/math/#/diag false 7', 'الفصل   /g6/english/#/place true 6', 'الفصل الوحدة ١ /g3/math/#/test/u1 /g3/math/#/place false 5'], 'what each engine has');
eq(open('g4-math', {}).sub.groups.map(g => g.no + '|' + g.t).slice(5, 7), ['الوحدة ٦|' + IDX['g4-math'].u[5].replace(/^الوحدة [^:]+: /, '').replace(/ — الجزء .*$/, ''), 'الوحدة ٧|نظرية الأعداد'], 'the unit number apart from its name');
ok(open('g1-arabic', {}).sub.groups.filter(g => g.t === 'المراجعة').length > 1, 'units with one name stay apart');
// Unit test, a lesson tried without passing, and no level test once the child has started.
m = open('g4-math', {}, { read: c => (c === 'g4-math' ? { done: { U1L1: 95, U1L2: 40, 'T:U1': 80 }, log: [{ t: now, k: 'U1L2', pc: 40 }] } : null) }); eq([m.sub.groups[0].test.done, m.sub.groups[0].les[1].again, m.sub.cont.id, m.sub.cont.resume], [true, true, 'U1L2', true], 'passed test, tried lesson'); ok(/جرّبه مرة ثانية|أنت هنا/.test(G.shell(m, 'g4-math')), 'and it says so');
eq(open('g3-math', { 'g3-math': 1 }).sub.level, '', 'no level test after starting');
// Edits published from the admin panel: a hidden lesson, one added to a unit, a new unit.
const live = plain(IDX['g4-math']); live.l = live.l.filter(l => l[0] !== 'U1L2'); live.l.splice(1, 0, ['U1X', 'درس مضاف', 0]); live.u.push('وحدة من اللوحة'); live.l.push(['UX1', 'درس الوحدة الجديدة', live.u.length - 1]);
const I2 = Object.assign({}, IDX, { 'g4-math': live }), L2 = Object.assign({}, L, { summarize: (c, r) => L0.summarize(c, r, I2), lessonStates: (c, r) => L0.lessonStates(c, r, I2), lessonTitle: (c, i) => L0.lessonTitle(c, i, I2), lessonHref: (c, i) => L0.lessonHref(c, i, I2) });
m = open('g4-math', {}, { L: L2, index: I2 }); eq([m.sub.groups[0].les.slice(0, 2).map(l => l.id), m.sub.groups.length, m.sub.groups.at(-1).no, m.sub.groups.at(-1).part, m.sub.groups.at(-1).test], [['U1L1', 'U1X'], 12, 'وحدة إضافية', 2, undefined], 'edits from the admin panel');
// Locked, hidden, unknown, another grade.
m = open('g4-math', {}, { ent: () => 'locked' }); h = G.shell(m, 'g4-math'); ok(hrefs(h).includes('/account/subscribe') && !h.includes('class="les') && !h.includes('/g4/math/'), 'a locked subject shows how to subscribe, not its lessons');
eq([open('g4-math', {}, { hidden: (g, s) => s === 'math' }).sub, open('g9-math', {}).sub, open('g4-life', {}).sub], [null, null, null], 'hidden or unknown: no page');
eq(build(4, {}, { open: 'g5-math' }).sub.gname, C.grades.find(g => g.id === 5).name, 'a subject of another grade opens too');
eq(build(1, { 'g4-math': 3, 'g1-math': 2 }, { preview: true, j: { days: {}, last: { subject: 'g4-math', lesson: 'U1L4', t: now } } }).cont.code, 'g1-math', 'the preview follows the chosen grade'); eq(build(1, { 'g4-math': 3, 'g1-math': 2 }, { j: { days: {}, last: { subject: 'g4-math', lesson: 'U1L4', t: now } } }).cont.code, 'g4-math', 'a child goes on where he stopped');
ok(!G.shell(open('g4-math', {}, { L: Object.assign({}, L, { lessonTitle: () => '<img src=x>' }), index: Object.assign({}, IDX, { 'g4-math': Object.assign({}, IDX['g4-math'], { l: IDX['g4-math'].l.map(r => [r[0], '<img src=x>', r[2]]) }) }) }), 'g4-math').includes('<img src=x>'), 'lesson titles are escaped');

// ——— 6. profiles.js: the old subject page opens the new one, for the admin's trial only ———
const hook = read('profiles.js').match(/try\{\(function\(\)\{\r?\n var m=[\s\S]*?\}\)\(\)\}catch\(e\)\{\}/)[0];
function visit(pathname, search, hash, store, then) {
  const to = [], on = [], w = { location: { pathname, search, hash, replace: u => to.push(u) }, document: { querySelector: () => (then && then.dialog ? {} : null) }, localStorage: { getItem: k => (k in store ? store[k] : null), removeItem: k => { delete store[k]; } }, addEventListener: (t, f) => on.push([t, f]), clearTimeout() {}, setTimeout: f => f() }; w.window = w; if (then && then.quit) w.BUSTAN_QUIT = { isOpen: () => true };
  vm.runInNewContext(hook, w); if (then && then.hash) { w.location.hash = then.hash; on.filter(x => x[0] === (then.ev || 'hashchange')).forEach(x => x[1]()); } return to;
}
const trial = () => account('staff', { bustan_garden: '1' });
for (const x of ['', '#/home', '#/home/2', '#/']) eq(visit('/g4/math/', '', x, trial()), ['/home/#g4-math'], 'the subject\'s own home: ' + x);
for (const x of ['#/u/U1L1', '#/home?l=m-1-1', '#/lab', '#/test/U1', '#/ach', '#/report']) eq(visit('/g1/math/', '', x, trial()), [], 'lessons and tools stay: ' + x);
eq(visit('/g4/math/', '', '#/quiz', trial(), { hash: '#/home/1' }), ['/home/#g4-math'], 'after a lesson'); eq(visit('/g4/math/', '', '#/quiz', trial(), { hash: '#/home', quit: 1 }), [], 'not while the quiz asks before leaving');
eq([visit('/g1/math/', '', '#/home?l=m-1-1', trial(), { hash: '#/home', dialog: 1 }), visit('/g1/math/', '', '#/home?l=m-1-1', trial(), { hash: '#/home', ev: 'close' }), visit('/g4/math/', '', '#/quiz', trial(), { hash: '#/home', ev: 'click' })], [[], ['/home/#g1-math'], []], 'grades 1 and 2: a lesson is a dialog over the home; back when it closes');
for (const kind of ['trial', 'free', 'open', 'paid', 'expired', 'school']) eq(visit('/g4/math/', '', '#/home', account(kind, { bustan_garden: '1' })), [], kind + ': nothing changes');
eq(visit('/g4/math/', '', '', account('staff')), [], 'the admin who did not choose the trial'); eq(visit('/g4/math/', '?try=1', '', trial()), [], 'an address with a query (try as a student)'); eq(visit('/home/', '', '', trial()), [], 'other pages');
r = trial(); eq([visit('/g4/math/', '?garden=0', '', r), 'bustan_garden' in r], [[], false], 'garden=0 returns to today\'s subject page');
console.log('garden-home: ' + checks + ' checks passed');
