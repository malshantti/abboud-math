'use strict';
// The new student home (home/): every subject is a tree that grows with its lessons. It is behind a trial switch that only
// the site admin has, it only reads the child's progress, and its «next lesson» follows the same rule as entry.js.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const page = read('home/index.html'), js = read('home/home.js'), css = read('home/home.css'), index = read('index.html'), login = read('login.js'), sw = read('sw.js');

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
eq((js.match(/set\('bustan_grade'/g) || []).length, 2, 'bustan_grade: only in the grade picker'); ok(js.indexOf("if(me.id!==PREVIEW)return;") > 0 && js.indexOf("if(me.id!==PREVIEW)return;") < js.indexOf("set('bustan_grade'"), 'and only for the admin\'s preview profile');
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
const now = new Date(2026, 11, 30, 12).getTime(); // a Wednesday
const raw = (code, n) => { const d = IDX[code], ids = d.l.slice(0, n).map(l => l[0]), at = new Date(now - 36e5).toISOString();
  return d.f === 'early' ? { version: 1, completed: Object.fromEntries(ids.map(i => [i, { at, attempts: 1 }])) } : d.f === 'ui7m' ? { skills: Object.fromEntries(ids.map(i => [i, { status: 'mastered', best: 95, lastAt: at }])) } : d.f === 'ui7e' ? { units: Object.fromEntries(ids.map(i => [i, { quiz: { best: 95 } }])) } : { done: Object.fromEntries(ids.map(i => [i, 95])), log: ids.map(i => ({ t: now - 36e5, k: i, pc: 95 })) }; };
const build = (grade, done, o) => G.build(Object.assign({ C, L, read: c => (done[c] ? raw(c, done[c]) : null), grade, me: { name: 'ليان' }, acct: { grade }, ent: () => 'ok', hidden: () => false, j: { days: {}, last: null }, st: { streak: 0, stars: 0, activeToday: false }, now }, o));
const hrefs = h => [...h.matchAll(/href="([^"]*)"/g)].map(m => m[1]);
for (let g = 1; g <= 8; g++) {
  const own = Object.keys(IDX).filter(c => c.startsWith('g' + g + '-')), first = own.find(c => c.endsWith('-math'));
  let m = build(g, {}); eq(m.rows.length, 4, `grade ${g}: four subjects`); ok(m.fresh && m.isNew && m.cont.code === first && m.cont.id === IDX[first].l[0][0], `grade ${g}: a new child starts at the first lesson`);
  let h = G.shell(m, 'home'); ok(/>ابدأ </.test(h) && /هنا بستانك/.test(h) && !/undefined|null|NaN/.test(h), `grade ${g}: new child`); eq((h.match(/any-0-d/g) || []).length, 4, `grade ${g}: four seeds`);
  m = build(g, { [first]: 3 }); eq([m.cont.href, m.rows.find(r => r.code === first).d, m.fresh], [L.summarize(first, raw(first, 3)).nextLesson.href, 3, false], `grade ${g}: next lesson after three`);
  for (const v of G.NAV.map(n => n[0])) { h = G.shell(m, v); ok((h.match(/aria-current="page"/g) || []).length === 2 && (h.match(/id="h"/g) || []).length === 1 && !/undefined|null|NaN/.test(h), `grade ${g} ${v}: one title, marked in both menus`); }
  eq(hrefs(G.VIEWS.lab(m)), m.rows.map(r => '../' + r.path + '#/lab'), `grade ${g}: a lab for every subject`);
  ok(m.rows.every(r => hrefs(G.VIEWS.family(m)).includes('../' + r.path + '#/report')), `grade ${g}: a report for every subject`);
  ok(m.rows.every(r => hrefs(G.VIEWS.awards(m)).includes('../' + r.path + (g > 2 ? '#/ach' : ''))), `grade ${g}: awards`);
}
// Everything today's page leads to stays reachable.
let m = build(4, { 'g4-math': 29, 'g4-science': 6 }), all = G.NAV.flatMap(n => hrefs(G.shell(m, n[0])));
for (const u of ['/account', '../login.html?switch=1', '../login.html?logout=1', '../?welcome=1', '../?change=1', '../g4/math/', '../g4/science/#/u/' + L.summarize('g4-science', raw('g4-science', 6)).nextLesson.id]) ok(all.includes(u), 'reachable: ' + u);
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
console.log('garden-home: ' + checks + ' checks passed');
