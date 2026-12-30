'use strict';
// «إنجازاتي» and «تقرير التعلّم» of the new look (home/progress.js): one page for all subjects, read only, behind the same trial switch as home/.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const js = read('home/progress.js'), home = read('home/home.js'), css = read('home/progress.css'), page = read('home/index.html');
const w = {}; w.window = w; vm.runInNewContext(read('learner-index.js') + '\n' + read('catalog.js') + '\n' + read('home/subjects.js'), w);
const plain = o => JSON.parse(JSON.stringify(o)), IDX = plain(w.BUSTAN_LESSONS.subjects), C = plain(w.CATALOG), L0 = require(path.join(root, 'learner.js')), G = require(path.join(root, 'home/home.js')), P = G.PROG;
const L = Object.assign({}, L0, { codes: () => Object.keys(IDX), summarize: (c, r) => L0.summarize(c, r, IDX), lessonStates: (c, r) => L0.lessonStates(c, r, IDX), lessonTitle: (c, i) => L0.lessonTitle(c, i, IDX), lessonHref: (c, i) => L0.lessonHref(c, i, IDX) });
const OUT = G.outline(IDX, plain(w.BUSTAN_UNITS)), H = 36e5, now = new Date(2026, 11, 30, 12).getTime(), D = n => { const d = new Date(2026, 11, 30 - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// n lessons done `ago` hours ago with this score, as each engine saves them.
const raw = (code, n, ago = 1, score = 95) => { const d = IDX[code], ids = d.l.slice(0, n).map(l => l[0]), t = now - ago * H, at = new Date(t).toISOString(), map = f => Object.fromEntries(ids.map(i => [i, f]));
  return d.f === 'early' ? { version: 1, completed: map({ at, attempts: 1, best: score }) } : d.f === 'ui7m' ? { skills: map({ status: 'mastered', best: score, lastAt: at }) } : d.f === 'ui7e' ? { units: map({ quiz: { best: score } }), log: ids.map(u => ({ u, d: D(Math.floor(ago / 24)) })) } : { done: map(score), log: ids.map(k => ({ t, k, pc: score })) }; };
const build = (grade, data, o) => G.build(Object.assign({ C, L, read: c => data[c] || null, grade, me: { name: 'ليان' }, acct: { grade }, ent: g => (g === grade ? 'ok' : 'grade'), hidden: () => false, j: { days: {}, events: [], last: null }, st: { streak: 0, stars: 0, activeToday: false }, now, index: IDX, outline: OUT }, o));
const hrefs = h => [...h.matchAll(/href="([^"]*)"/g)].map(m => m[1]), clean = h => !/undefined|NaN|>null<|\[object/.test(h), medal = (m, id) => m.awards().medals.find(x => x.id === id);

// ——— 1. Read only, and nothing older phones do not know ———
ok(!/localStorage|sessionStorage|document\.|fetch\(|\.writer|setItem/.test(js), 'progress.js only calculates and draws');
eq([...home.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/PROFILES\.(set\w+|restore|rename|remove|writer)/g)].map(m => m[1]), ['setParent'], 'home.js: the only profile write is the parents\' PIN');
ok(page.indexOf('progress.js?v=') > 0 && page.indexOf('progress.js?v=') < page.indexOf('home.js?v='), 'loaded before home.js');
const vs = ['progress.css', 'progress.js', 'home.js'].map(f => page.split(f + '?v=')[1].split('"')[0]); eq(new Set(vs).size, 1, 'the three files change version together');
ok(!/progress\.css/.test(read('home/lesson.js')) && !/\.medals|\.tiles|\.wrongs/.test(read('home/home.css')), 'lesson pages load home.css, so these styles stay out of it');
ok(/@media print/.test(css) && /beforeprint/.test(home), 'the report can be printed'); ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(js), 'no emoji');

// ——— 2. Every grade, new and started: the two pages draw for all subjects ———
for (let g = 1; g <= 8; g++) {
  const own = Object.keys(IDX).filter(c => c.startsWith(`g${g}-`));
  let m = build(g, {}), h = G.shell(m, 'report', ''); ok(clean(h) && /ابدؤوا معًا بأول درس/.test(h) && !/آخر سبعة أيام/.test(h), `grade ${g}: a new child gets one first step, not a table of zeros`);
  eq(m.awards().medals.map(a => [a.n, a.k]), Array(6).fill([0, 0]), `grade ${g}: no medals yet`); ok(clean(G.shell(m, 'awards')), `grade ${g}: awards, new`);
  m = build(g, Object.fromEntries(own.map((c, i) => [c, raw(c, 3 + i, 5)]))); h = G.shell(m, 'report', ''); const R = m.report();
  eq([R.learned.length, R.subjects.map(s => s.week).sort(), R.help.length, R.idle], [3 + 4 + 5 + 6, [3, 4, 5, 6], 0, 0], `grade ${g}: lessons of this week`);
  ok(clean(h) && (h.match(/id="h"/g) || []).length === 1 && (h.match(/aria-current="true"/g) || []).length === 2, `grade ${g}: report, one title, «للأهل» marked`);
  ok(own.every(c => hrefs(h).includes('#report/' + c)), `grade ${g}: a page for every subject`);
  for (const c of own) { h = G.shell(m, 'report', c); const N = IDX[c].l.length; ok(clean(h) && (h.match(/class="les /g) || []).length === N, `${c}: all ${N} lessons are listed`); ok(hrefs(h).includes(`../${m.rows.find(r => r.code === c).path}#/report`), `${c}: today's full table stays one press away`); }
  eq(medal(m, 'lessons').n, 18, `grade ${g}: lessons counted once`); ok(clean(G.shell(m, 'awards')), `grade ${g}: awards`);
}
eq(G.shell(build(4, {}), 'report', 'g9-x'), G.shell(build(4, {}), 'report', ''), 'an unknown subject shows the whole report');

// ——— 3. The report's numbers ———
const ids = IDX['g4-math'].l.map(l => l[0]);
const data = { 'g4-math': { done: { [ids[0]]: 100, [ids[1]]: 90, [ids[2]]: 40, [ids[3]]: 60, [ids[4]]: 80 }, log: [{ t: now - 200 * H, k: ids[0], pc: 100 }, { t: now - 30 * H, k: ids[1], pc: 90 }, { t: now - 3 * H, k: ids[2], pc: 40 }, { t: now - 400 * H, k: ids[3], pc: 60 }] }, 'g4-science': raw('g4-science', 2, 60) };
const log = { v: 1, subj: { 'g4-math': { ms: 40 * 6e4, n: 50, ok: 40, days: { [D(0)]: 10 * 6e4, [D(2)]: 5 * 6e4, [D(9)]: 25 * 6e4 }, dn: { [D(0)]: [10, 8], [D(9)]: [40, 32] }, lessons: {}, wrong: [{ l: 'قديم', q: 'سؤال قديم', a: '1', t: now - 300 * H }, { l: 'عام', q: 'كم ٢ + ٣؟', a: '٦', c: '٥', t: now - 2 * H }] }, 'g4-arabic': { ms: 20e3, n: 0, ok: 0, days: { [D(4)]: 20e3 } }, 'g7-math': { ms: 9e6, n: 9, ok: 0, days: { [D(0)]: 9e6 } } } };
let m = build(4, data, { log: JSON.stringify(log), j: { days: { [D(5)]: { a: { stars: 3, lessons: 1, answers: 4, subjects: [] } } }, events: [{ t: now - 120 * H, type: 'lesson_complete', subject: 'g4-math', lesson: ids[4], score: 80, stars: 2 }], last: null } }), R = m.report();
eq(R.days.map(d => d.min), [0, 0, 1, 0, 5, 0, 10], 'minutes of each of the last seven days, today last; under a minute counts as one');
eq([R.minutes, R.answered, R.correct], [15, 10, 8], 'this week only, this grade only');
eq(R.learned.map(x => x.id).sort(), [ids[1], ids[4], ...IDX['g4-science'].l.slice(0, 2).map(l => l[0])].sort(), 'learned: by the lesson\'s own time or the journal; older lessons are left out');
eq(R.help.map(x => [x.id, x.score]), [[ids[2], 40], [ids[3], 60]], 'needs help: tried and not passed, latest first, however old'); eq(R.wrong.map(x => x.q), ['كم ٢ + ٣؟'], 'wrong answers of this week'); eq(R.subjects[0].wrong.length, 2, 'older ones are in the subject\'s page');
eq(R.days.map(d => (d.on ? 1 : 0)), [0, 1, 0, 0, 1, 1, 1], 'days of learning');
let h = G.shell(m, 'report', ''); ok(/راجعوا معه درسًا واحدًا/.test(h) && h.includes(`../g4/math/#/u/${ids[2]}`), 'the first line is one step: the latest lesson that was not passed'); ok(/الصحيح: <bdi>٥/.test(h) && !/، <bdi>عام/.test(h), 'the right answer is shown, the placeholder lesson name is not');
m = build(4, { 'g4-math': raw('g4-math', 3, 24 * 9) }); ok(/حان وقت العودة/.test(G.shell(m, 'report', '')) && m.report().idle === 9 && /قبل ٩ أيام/.test(G.shell(m, 'report', '')), 'nine quiet days');
m = build(4, { 'g4-math': raw('g4-math', 3) }); h = G.shell(m, 'report', ''); ok(/أداء جيّد/.test(h) && h.includes('لا وقت مسجّل'), 'a good week; no recorded time is not «zero minutes»');
m = build(4, Object.fromEntries(['math', 'arabic', 'english', 'science'].map(s => ['g4-' + s, raw('g4-' + s, 999)]))); ok(/أتمّ كل الدروس/.test(G.shell(m, 'report', '')), 'everything finished');
for (const bad of ['', '{', '[]', '{"subj":5}', '{"v":1,"subj":{"g4-math":{"days":[1],"dn":{"2026-12-30":"x"},"wrong":[null,5,{"q":7},{"q":" "}],"n":"a","ok":9}}}', null, { subj: null }]) ok(clean(G.shell(build(4, { 'g4-math': raw('g4-math', 1) }, { log: bad, j: null }), 'report', '')), 'a damaged log does not break the page: ' + JSON.stringify(bad));
h = G.shell(build(4, { 'g4-math': raw('g4-math', 1) }, { me: { name: '<img src=x>' }, log: { v: 1, subj: { 'g4-math': { n: 1, ok: 0, days: {}, wrong: [{ l: '<img src=x>', q: '<img src=x>', a: '<img src=x>', c: '<img src=x>', t: now }] } } } }), 'report', ''); ok(!h.includes('<img src=x>') && h.includes('&lt;img'), 'everything the child typed or saw is escaped');
m = build(4, data, { ent: (g, s) => (s === 'math' ? 'locked' : 'ok') }); ok(!hrefs(G.shell(m, 'report', '')).some(u => /g4-math|g4\/math/.test(u)), 'a locked subject is left out'); ok(/اشترك/.test(G.shell(build(4, {}, { ent: () => 'locked' }), 'report', '')), 'all locked');

m = build(1, { 'g1-math': raw('g1-math', 2, 5, 40), 'g1-life': raw('g1-life', 2, 5, 80) }); eq([m.report().learned.length, m.report().help.map(x => x.code + x.score)], [4, ['g1-math40', 'g1-math40']], 'grades 1 and 2 finish a lesson with any score, so a weak one is also named as needing help');

// ——— 4. The parents' PIN ———
m = build(4, data, { gate: true, pin: true }); for (const c of ['', 'g4-math']) { h = G.VIEWS.report(m, c); ok(/data-pin="ask"/.test(h) && !/كم ٢|سبعة أيام|class="les|class="tiles/.test(h) && !hrefs(h).some(u => /#report|#\/u\//.test(u)), 'closed: nothing of the report is in the page ' + c); }
ok(/حساب العائلة/.test(h), 'a forgotten PIN: the report is in the family account too'); ok(/data-pin="new"/.test(G.VIEWS.report(build(4, data), '')) && !/data-pin/.test(G.VIEWS.report(build(4, data, { pin: true }), '')), 'a PIN is offered once');
ok(/if\(v!=='report'\)opened=false/.test(home) && /lockedFor\('parent'\)/.test(home) && /PROFILES\.fail\('parent'\)/.test(home), 'it closes on leaving the report, and waits after five wrong tries');

// ——— 5. Medals: nothing earned is lost ———
eq([['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10'], ['2026-02-28', '2026-03-01'], []].map(ds => P.longest(Object.fromEntries(ds.map(d => [d, { a: { lessons: 1 } }])))), [3, 2, 0], 'longest run of days'); eq(P.longest({ '2026-12-01': { a: { lessons: 0, answers: 5 } } }), 0, 'a day without a lesson does not count');
m = build(4, { 'g4-math': raw('g4-math', 3) }, { st: { streak: 0, stars: 9 }, j: { days: Object.fromEntries([20, 21, 22, 23, 24, 25, 26, 27].map(n => [D(n), { a: { lessons: 1 } }])), events: [], last: null } }); eq([medal(m, 'streak').n, medal(m, 'streak').k, medal(m, 'stars').k], [8, 3, 1], 'a streak that ended keeps its medal');
m = build(5, { 'g4-math': raw('g4-math', 30, 5, 100) }); eq([medal(m, 'lessons').n, medal(m, 'full').n > 0, medal(m, 'units').n > 0, m.rows.every(r => r.d === 0)], [30, true, true, true], 'moving to a new grade keeps the medals of the last one');
m = build(4, { 'g4-math': Object.assign(raw('g4-math', 2), { ach: ['first', 'x100', 'lab', 'st7', 'p100', 'unknown', 'constructor'] }) }); eq([m.awards().old, medal(m, 'streak').n, medal(m, 'full').n], [[{ code: 'g4-math', names: ['مئة نقطة', 'مجرّب'] }], 7, 1], 'badges of today\'s pages: shown by name, or counted in the new medal');
m = build(6, { 'g6-math': Object.assign(raw('g6-math', 2), { ach: { u2: '2026-01-01', vill: '2026-01-02', m1: '2026-01-02' } }), 'g6-english': Object.assign(raw('g6-english', 1), { place: { score: 50 } }) }); eq(m.awards().old, [{ code: 'g6-math', names: ['سيد الأشكال', 'باني القرية'] }, { code: 'g6-english', names: ['المستكشف'] }], 'grades 6 and 8');
eq(build(8, { 'g8-math': { skills: {}, ach: { u2: 'x' } } }).awards().old[0].names, ['سيد الجبر'], 'grade 8 has its own name');
// Every badge of today's engines has a place: a name here, or one of the six medals.
const covered = new Set(['first', 'st3', 'st7', 'p100', 'u5', 'u20', 'm1', 'm5', 'm15', 'q100', 's3', 's7']);
for (const [f, code] of [['g4/math/core.js', 'g4-math'], ['g3/shared/core.js', 'g3-math'], ['g6/arabic/core.js', 'g6-arabic'], ['g6/math/app.js', 'g6-math'], ['g8/math/app.js', 'g8-math']]) {
  const src = read(f).match(/const ACH=\[[\s\S]*?\];/)[0], extra = /math\/app/.test(f) ? read(f.replace('app.js', 'v4.js')).match(/A\.ACH\.push\([\s\S]*?\);/)[0] : '';
  const keys = [...(src + extra).matchAll(/\['(\w+)','[^']+','[^']+'/g)].map(x => x[1]); ok(keys.length >= 10, f + ': ' + keys.length + ' badges');
  for (const k of keys.filter(k => !covered.has(k))) eq(build(+code[1], { [code]: { ach: [k] } }).awards().old.length, 1, `${f}: ${k} keeps its name`);
}
for (const d of P.MEDALS) ok(d.at.every((x, i) => !i || x > d.at[i - 1]) && d.w.length === 4 && home.includes(d.pic + ":'M"), 'medal ' + d.id);
console.log('garden-progress: ' + checks + ' checks passed');
