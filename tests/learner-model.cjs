// Run: node tests/learner-model.cjs
// learner.js turns each engine family's stored progress into one SubjectSummary. Fixtures are written in each
// engine's real save shape (early.js normalize, core.js blank(), the shared engine's serializeProgress, ui7 app.js fresh()/blank()).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

// The generated lesson index matches the content files exactly.
const { build } = require(path.join(root, 'tools/build-learner-index.cjs'));
eq(read('learner-index.js'), build(), 'learner-index.js is current (run node tools/build-learner-index.cjs)');
const win = {}; vm.runInNewContext(read('learner-index.js'), { window: win });
const IDX = win.BUSTAN_LESSONS.subjects;
const L = require(path.join(root, 'learner.js'));
const S = (code, raw) => L.summarize(code, raw, IDX);

// Every active catalog subject has an index entry whose key is a per-child progress key.
const cat = {}; vm.runInNewContext(read('catalog.js'), { window: cat });
const per = JSON.parse(read('profiles.js').match(/const PER=(\[[^\]]*\])/)[1].replace(/'/g, '"'));
const active = cat.CATALOG.entries.filter(e => e.status === 'active');
eq(active.length, 32, '32 active subjects');
for (const e of active) {
  const code = 'g' + e.grade + '-' + e.subject, d = IDX[code];
  ok(d, code + ' indexed');
  eq(d.p, e.path, code + ' path');
  ok(per.includes(d.k), code + ' key ' + d.k + ' is in PROFILES.PER');
  // The key is the one the engine actually saves under.
  const dir = e.path, html = read(dir + 'index.html');
  const real = d.f === 'early' ? (read(dir + 'content.js').match(/key:\s*'([^']+)'/) || [])[1]
    : /^ui7/.test(d.f) ? (read(dir + 'app.js').match(/KEY='([^']+)'/) || [])[1]
    : (html.match(/CFG\s*=\s*\{[^}]*key:'([^']+)'/) || [])[1];
  eq(d.k, real, code + ' key matches the engine');
  ok(d.l.length > 5 && d.l.every(r => typeof r[0] === 'string' && r[1]), code + ' has titled lessons');
  ok(new Set(d.l.map(r => r[0])).size === d.l.length, code + ' lesson ids are unique');
  // No stored data, empty strings, corrupted JSON and wrong types never throw and give an empty summary.
  for (const raw of [null, undefined, '', '{', 'null', '[]', '42', '"x"', '{"done":"oops","skills":7,"units":null,"completed":[],"log":{}}']) {
    const s = S(code, raw);
    eq([s.subject, s.grade, s.done, s.total, s.percent, s.stars, s.lastLesson], [code, e.grade, 0, d.l.length, 0, 0, null], code + ' empty for ' + String(raw));
    eq(s.nextLesson && s.nextLesson.id, (d.l.find(r => !r[3]) || d.l[0])[0], code + ' next is the first lesson');
  }
}

// Route grammar: each family's deep link is a route its engine's router really handles.
const has = (f, re, m) => ok(re.test(read(f)), m);
has('g3/shared/g3.js', /R\.u=function\(id\)/, 'g3 routes #/u/<id>');
has('g7/math/les.js', /R\.u=function\(id\)/, 'core les.js routes #/u/<id>');
has('assets/engine/engine.js', /ALIASES = \{ u: 'lesson'/, 'shared engine aliases #/u/ to #/lesson/');
has('g6/science/sc.js', /R\.u=function\(id\)/, 'g6 science routes #/u/<id>');
has('g6/arabic/ar.js', /R\.u=function\(id,k\)/, 'g6/g8 Arabic routes #/u/<unit>/<section>');
has('g8/math/app.js', /V\.lesson=id=>/, 'ui7 math routes #/lesson/<id>');
has('g8/english/app.js', /case'u':return unit\(p\[1\]\)/, 'ui7 English routes #/u/<unit>');
for (const f of ['g1/shared/early.js', 'g2/shared/early.js']) has(f, /function openLinked\(\)\{const m=\/\^#\\\/home\\\?l=/, f + ' opens #/home?l=<id> (term, then the lesson)');
eq(L.lessonHref('g7-math', 'U1L3', IDX), '/g7/math/#/u/U1L3', 'core href');
eq(L.lessonHref('g8-arabic', 'P1U2:grammar', IDX), '/g8/arabic/#/u/P1U2/grammar', 'sections href');
eq(L.lessonHref('g6-math', 'S1-1-2', IDX), '/g6/math/#/lesson/S1-1-2', 'ui7 math href');
eq(L.lessonHref('g6-english', 'U3', IDX), '/g6/english/#/u/U3', 'ui7 English href');
eq(L.lessonHref('g2-life', 'l2-1-1', IDX), '/g2/life/#/home?l=l2-1-1', 'early href lands on the lesson (early.js opens it)');
eq(L.lessonFromHash('g2-life', '#/home?l=l2-1-1', IDX), 'l2-1-1', 'early hash to lesson');
eq(L.lessonFromHash('g8-arabic', '#/u/P1U2/grammar', IDX), 'P1U2:grammar', 'hash to section');
eq(L.lessonFromHash('g7-math', '#/lesson/U1L2', IDX), 'U1L2', 'engine hash to lesson');
eq(L.lessonFromHash('g7-math', '#/u/NOPE', IDX), null, 'unknown lesson');
eq(L.codeFromPath('/g7/math/'), 'g7-math', 'code from path');

const T = Date.parse('2026-12-15T09:00:00Z');
const ids = code => IDX[code].l.map(r => r[0]);

// early (g1/g2): {version:1,completed:{id:{at,attempts}},rounds,last}; merged lessons count for their target.
{
  const code = 'g1-math', I = ids(code), at = new Date(T).toISOString();
  const partial = S(code, JSON.stringify({ version: 1, completed: { [I[0]]: { at, attempts: 2 }, [I[1]]: { at: 'bad', attempts: 1 }, [I[2]]: { at, attempts: 0 } }, rounds: 3, last: I[0] }));
  eq([partial.done, partial.stars, partial.lastLesson.id, partial.nextLesson.id, partial.updatedAt], [1, 3, I[0], I[1], T], 'early partial (invalid records ignored like early.js)');
  const all = {}; I.forEach(id => { all[id] = { at, attempts: 1 }; });
  const full = S(code, { version: 1, completed: all, rounds: 9, last: null });
  eq([full.done, full.percent, full.nextLesson, full.stars], [I.length, 100, null, I.length * 3], 'early complete');
  eq(S(code, { version: 2, completed: all }).done, 0, 'early rejects an unknown version like early.js');
  const life = IDX['g1-life'], [target, olds] = Object.entries(life.m)[0];
  eq(L.lessonStates('g1-life', { version: 1, completed: { [olds[0]]: { at, attempts: 1 } } }, IDX).lessons[target].done, true, 'merged lesson counts for its target');
  const opt = IDX['g1-math'].l.find(r => r[3]);
  if (opt) { const before = IDX['g1-math'].l.filter(r => !r[3] && r !== opt); const c = {}; IDX['g1-math'].l.slice(0, IDX['g1-math'].l.indexOf(opt)).forEach(r => { c[r[0]] = { at, attempts: 1 }; });
    ok(S('g1-math', { version: 1, completed: c }).nextLesson.id !== opt[0] || before.length === 0, 'early next skips optional lessons'); }
}
// g3 and core (g4/g5/g7, g6/g8 science): core.js blank() shape; mastery at 70%.
for (const code of ['g3-math', 'g7-math', 'g4-science', 'g8-science']) {
  const I = ids(code);
  const blob = { xp: 120, streak: 2, last: '2026-12-15', hearts: 4, hday: '2026-12-15', done: { [I[0]]: 100, [I[1]]: 75, [I[2]]: 40, ['T:U1']: 90, ['lab:' + I[0]]: 100 }, seen: { [I[3]]: 1 }, ach: [], days: {}, log: [{ t: T, k: I[1], n: 'x', pc: 75 }, { t: T + 5, k: I[0], n: 'x', pc: 100, review: true }], qs: 20, ok: 15 };
  const s = S(code, JSON.stringify(blob));
  eq([s.done, s.stars, s.lastLesson.id, s.nextLesson.id, s.updatedAt], [2, 3 + 2 + 1, I[1], I[2], T], code + ' partial');
  const full = {}; I.forEach(id => { full[id] = 95; });
  eq([S(code, { done: full }).done, S(code, { done: full }).percent, S(code, { done: full }).nextLesson], [I.length, 100, null], code + ' complete');
}
// The shared engine (assets/engine, ?engine=2) writes the same key: points+xp mirror, done% and skills.status, log {id,score,at}.
{
  const code = 'g7-math', I = ids(code);
  const engineBlob = { name: '', points: 60, xp: 60, streak: 1, lastDay: '2026-12-15', last: '2026-12-15', hearts: 5, done: { [I[0]]: 80 },
    skills: { [I[0]]: { status: 'mastered', att: 0, cor: 0, best: 80, lastAt: T }, [I[1]]: { status: 'mastered', best: 100, lastAt: T + 1000 } },
    log: [{ id: I[0], score: 80, at: '2026-12-15' }], quizzes: [{ id: I[0], mode: 'quiz', score: 80, at: new Date(T).toISOString() }], ach: [] };
  const s = S(code, engineBlob);
  eq([s.done, s.lastLesson.id, s.nextLesson.id, s.stars], [2, I[1], I[2], 2 + 3], 'shared engine blob');
}
// sections (g6/g8 Arabic): done{"P1U1:read":%}.
{
  const code = 'g6-arabic', I = ids(code);
  const s = S(code, { done: { [I[0]]: 90, [I[1]]: 69, 'adv:x': 100 }, log: [{ t: T, k: I[1], pc: 69 }] });
  eq([s.done, s.lastLesson.id, s.nextLesson.id, s.nextLesson.href], [1, I[1], I[1], L.lessonHref(code, I[1], IDX)], 'sections partial');
}
// ui7 math (g6/g8): skills{id:{status,best,lastAt}}; prerequisite skills (P01…) are not lessons.
{
  const code = 'g8-math', I = ids(code);
  const blob = { name: 'x', points: 300, streak: 3, lastDay: '2026-12-15', skills: { P01: { status: 'mastered' }, [I[0]]: { status: 'mastered', best: 100, lastAt: T }, [I[1]]: { status: 'learning', best: 50, lastAt: T + 9 } }, mis: {}, diag: null, quizzes: [], sessions: [] };
  const s = S(code, blob);
  eq([s.done, s.stars, s.lastLesson.id, s.nextLesson.id, s.total], [1, 3 + 1, I[1], I[1], IDX[code].l.length], 'ui7 math partial');
  ok(!IDX[code].l.some(r => /تمارين عامة/.test(r[1])), 'ui7 review lessons are not counted, like app.js ALLSK');
}
// ui7 English (g6/g8): units{id:{quiz:{best}}}, mastered at 80%.
{
  const code = 'g6-english', I = ids(code);
  const blob = { v: 1, xp: 90, units: { [I[0]]: { lesson: 1, prac: { n: 3, ok: 2 }, quiz: { best: 85, last: 85, n: 1 }, speak: { n: 0, best: 0 } }, [I[1]]: { lesson: 1, prac: { n: 0, ok: 0 }, quiz: { best: 70, last: 70, n: 1 } } }, log: [{ d: '2026-12-14', u: I[0], m: 'quiz', ok: 8, n: 10 }, { d: '2026-12-15', u: I[1], m: 'quiz', ok: 7, n: 10 }] };
  const s = S(code, blob);
  eq([s.done, s.stars, s.lastLesson.id, s.nextLesson.id], [1, 2 + 1, I[1], I[1]], 'ui7 English partial');
  // The app logs a date without a time (d: YYYY-MM-DD). It is a local calendar day, not UTC midnight,
  // and the lesson state says only the day is known, so the detector can judge freshness by the day (round 2, P0-2).
  const st = L.lessonStates(code, blob, IDX);
  eq(st.lessons[I[0]].t, new Date(2026, 11, 14).getTime(), 'date-only log entry read as a local day');
  eq([st.lessons[I[0]].day, st.lessons[I[1]].day], ['2026-12-14', '2026-12-15'], 'date-only precision kept as day');
  eq(L.lessonStates('g7-math', { done: { U1L1: 90 }, log: [{ t: T, k: 'U1L1' }] }, IDX).lessons.U1L1.day, undefined, 'full timestamps carry no day field');
}
// Seed for display (round 2, P1-1): live per-subject streaks and lesson stars from data saved before the journal.
{
  const LS = {}, saved = { bustan_g7_math_v1: { streak: 20, last: '2026-12-15', done: { U1L1: 95, U1L2: 75 } },
    bustan_g6_math_v1: { streak: 9, lastDay: '2026-12-10', skills: {} },
    bustan_g1_math_v1: { version: 1, completed: { 'm-1-1': { at: '2026-12-14T08:00:00', attempts: 1 }, 'm-1-2': { at: '2026-12-15T08:00:00', attempts: 1 } } } };
  for (const [k, v] of Object.entries(saved)) LS[k] = JSON.stringify(v);
  const saveG = global.localStorage; global.localStorage = { getItem: k => (k in LS ? LS[k] : null), setItem() {}, removeItem() {} };
  const now = new Date(2026, 11, 15, 18).getTime();
  const seed = L.legacy(IDX, now);
  eq(seed.streak, 20, 'a live subject streak (last active today) is kept');
  eq(seed.today, true, 'active today');
  eq(seed.stars, 3 + 2 + 3 + 3, 'stars from every saved lesson result (g7 math 95%+75%, two g1 lessons)');
  eq(L.legacy(IDX, new Date(2026, 11, 18, 9).getTime()).streak, 0, 'a broken streak (last active three days ago) is not shown');
  LS.bustan_g7_math_v1 = JSON.stringify({ streak: 4, last: '2026-12-14', done: {} });
  eq(L.legacy(IDX, now).streak, 4, 'last active yesterday still counts');
  LS.bustan_g7_math_v1 = JSON.stringify({});
  eq(L.legacy(IDX, now).streak, 2, 'early grades: consecutive days with a completed lesson');
  global.localStorage = saveG;
}
// Pure: summarize never touches storage and never mutates its input.
{
  const blob = { done: { U1L1: 90 } }, copy = JSON.stringify(blob);
  S('g7-math', blob); eq(JSON.stringify(blob), copy, 'input not mutated');
  eq(S('g99-math', '{}').total, 0, 'unknown subject gives an empty summary');
}
console.log('learner-model: ' + checks + ' checks passed');
