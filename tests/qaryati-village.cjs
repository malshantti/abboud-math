// Run: node tests/qaryati-village.cjs. «قريتي» (grades 1-8; math, science or life skills, Arabic and English each build their own buildings):
//   - one rules file: qaryati/village-rules.json = the copy embedded in qaryati/village.js = backend/resources/village-rules.json,
//     and its groups are the units of each subject in learner-index.js (refresh with node tools/build-village-rules.cjs)
//   - questions.js asks a checkable question for every group of every grade and subject
//   - village.js counts stone, unlocks and the build ledger exactly as tests/fixtures/village-cases.json says
//     (backend/tests/Feature/VillageTest.php checks Village.php against the same file)
//   - the ledger merges by union, so two devices never lose a build, and a building's dust follows the overdue "نراجع" reviews
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
let checks = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const ok = (v, m) => { assert.ok(v, m); checks++; };

const V = require(path.join(root, 'qaryati/village.js'));
const json = JSON.parse(fs.readFileSync(path.join(root, 'qaryati/village-rules.json'), 'utf8'));
eq(V.RULES, json, 'village.js embeds the current rules (node tools/build-village-rules.cjs)');
eq(JSON.parse(fs.readFileSync(path.join(root, 'backend/resources/village-rules.json'), 'utf8')), json, 'the server reads the same rules');

// each grade's subjects = learner-index subjects: every lesson in one group, groups in book order; reviews (mr*) kept apart
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'learner-index.js'), 'utf8'), ctx);
eq(Object.keys(json.grades), ['1', '2', '3', '4', '5', '6', '7', '8'], 'grades 1 to 8');
const RESN = { math: 'stone', science: 'water', life: 'water', arabic: 'olive', english: 'stamp' };
for (const [g, G] of Object.entries(json.grades)) {
  eq(G.stage, +g <= 2 ? 'hakoura' : 'village', 'grade ' + g + ': its layout');
  const lay = json.layouts[G.stage];
  eq(Object.keys(G.subjects).sort(), (+g <= 2 ? ['life', 'math'] : ['arabic', 'english', 'math', 'science']), 'grade ' + g + ': its subjects');
  for (const [s, d] of Object.entries(G.subjects)) {
    const sub = ctx.BUSTAN_LESSONS.subjects[d.code];
    ok(sub && sub.k === d.key, `grade ${g} ${s}: the subject and its save key exist in learner-index`);
    ok(['early', 'g3', 'core', 'sec', 'ui7m', 'ui7e'].includes(d.family), `grade ${g} ${s}: a known mastery rule`);
    const all = d.units.flatMap(u => [...u.lessons, ...u.reviews]);
    eq(new Set(all).size, all.length, `grade ${g} ${s}: no lesson in two groups`);
    eq(all.slice().sort(), Array.from(sub.l, r => String(r[0])).sort(), `grade ${g} ${s}: every lesson belongs to one group`);
    d.units.forEach(u => u.reviews.forEach(id => ok(/^mr/.test(id), id + ' is a unit review')));
    const places = Object.entries(lay).filter(([, p]) => p && p[0] === s);
    eq(places.map(([, p]) => p[1]).sort(), d.units.map((_, i) => i), `grade ${g} ${s}: one building per group`);
  }
  for (const [b, p] of Object.entries(lay)) if (p) ok(json.res[p[0]] === RESN[p[0]], `${b} pays in its subject's resource`);
}
eq(Object.keys(json.layouts.hakoura).sort(), ['canal', 'guesthouse', 'olive_press', 'taboon'], 'the hakoura has four plots');

// the question bank: every group of every grade asks questions of its own skill, with a checkable answer
const Q = require(path.join(root, 'qaryati/questions.js'));
eq(JSON.parse(JSON.stringify(Q.SKILLS)), json.skills, 'the rules carry the bank\'s skills (node tools/build-village-rules.cjs)');
let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [g, G] of Object.entries(json.grades)) for (const [s, d] of Object.entries(G.subjects)) {
  ok(Q.has(+g, s) && (s === 'math' ? Q.groups(+g, s) === d.units.length : Q.groups(+g, s) === 1), `grade ${g} ${s}: questions for every group (math by group, the others from the grade's bank)`);
  for (let u = 0; u < d.units.length; u++) for (let i = 0; i < 25; i++) {
    const q = Q.make(+g, s, u, rng), sk = json.skills[q.sk], tag = `grade ${g} ${s} group ${u}`;
    ok(sk && sk.subj === s && (s === 'math' ? sk.g <= +g && sk.g >= Math.max(3, +g - 3) || (+g <= 2 && sk.g === +g) : sk.u === null && (sk.g === +g || sk.g === +g - 1) && (sk.g % 2) === 1), `${tag}: skill ${q.sk} is of this subject and grade`);
    ok(typeof q.story === 'string' && q.story.length > 4 && !/NaN|undefined/.test(q.story + q.hint), `${tag}: a readable question`);
    if (q.opts) ok(Number.isInteger(q.ans) && q.ans >= 0 && q.ans < q.opts.length && new Set(q.opts).size === q.opts.length, `${tag}: a choice question with distinct options`);
    else ok(Number.isInteger(q.ans) && q.ans >= 0 && String(q.ans).length <= q.digits, `${tag}: a whole-number answer that fits the keypad`);
    ok(Q.check(q, q.ans) && !Q.check(q, q.opts ? (q.ans + 1) % q.opts.length : q.ans + 1), `${tag}: the check accepts only the answer`);
  }
}

// the banks are big enough not to repeat in a session, and make() avoids the recent ones
for (const [g, G] of Object.entries(json.grades)) for (const s of Object.keys(G.subjects)) if (s !== 'math') {
  const seen = new Set(); for (let i = 0; i < 400; i++) seen.add(Q.make(+g, s, 0, rng).id);
  ok(seen.size >= 12, `grade ${g} ${s}: at least 12 different questions (${seen.size})`);
  const avoid = new Set(); let rep = 0; for (let i = 0; i < 12; i++) { const q = Q.make(+g, s, 0, rng, { avoid }); if (avoid.has(q.id)) rep++; avoid.add(q.id); }
  eq(rep, 0, `grade ${g} ${s}: no repeat in 12 questions`);
}
eq(Q.make(4, 'math', 1, rng, { focus: 'g4_geo' }).sk, 'g4_geo', 'the review can ask for one skill');
for (const [g, G] of Object.entries(json.grades)) for (let u = 0; u < G.subjects.math.units.length; u++) for (let i = 0; i < 20; i++) {
  const q = Q.make(+g, 'math', u, rng, { easy: true });
  ok(q.easy && Q.check(q, q.ans) && !/NaN|undefined/.test(q.story + q.hint) && (q.opts ? q.ans < q.opts.length : Number.isInteger(q.ans) && q.ans >= 0), `grade ${g} group ${u}: an easier question is still a valid one`);
}
eq(Q.placeOf(3, 'ar_word34'), ['arabic', 0], 'a bank skill is asked by its subject');
for (const g of [3, 4, 5, 6, 7, 8]) for (let i = 0; i < 15; i++) {
  const q = Q.make(g, 'english', 0, rng, { listen: true });
  ok(q.listen && q.opts.includes(q.listen) && q.opts[q.ans] === q.listen && Q.check(q, q.ans) && !q.story.includes(q.listen), `grade ${g}: a listening question says a word that is one of its options, and does not show it`);
}

// shared cases (the server checks the same file)
const fx = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/village-cases.json'), 'utf8'));
ok(fx.cases.length >= 18 && fx.reports.length >= 4, 'fixture cases');
const groupsOf = P => Object.fromEntries(Object.entries(P.subjects).map(([s, a]) => [s, a.map(u => [u.n, u.m])]));
for (const c of fx.cases) {
  const P = V.progress(c.progress, 0, c.grade, c.log), A = V.apply(V.normalize(c.ledger), P);
  eq({ earned: P.earned, practice: P.practice, mastered: P.mastered, market: P.market, groups: groupsOf(P), spent: A.spent, balance: A.balance, levels: A.levels, accepted: A.accepted, decor: A.decor, seen: V.normalize(c.ledger).seen, goal: V.normalize(c.ledger).goal }, c.expect, c.name);
  const S = V.state(c.progress, c.ledger, 0, c.grade, c.log);
  eq([S.earned, S.balance], [c.expect.earned, c.expect.balance], c.name + ' (state)');
}
for (const r of fx.reports) eq(V.report(r.log, r.now, r.grade), r.expect, 'report: ' + r.name);

// the log: union by id, newest kept, appended answers carry a valid id
const T = 1767225600000, e = (id, t) => ({ id, t, g: 3, s: 'math', u: 0, sk: 'g3_pv4', n: 0, ms: 1000 });
const la = JSON.stringify({ q: [e('aaaa1', T), e('aaaa2', T + 1)] }), lb = JSON.stringify({ q: [e('aaaa2', T + 1), e('bbbb1', T + 2)] });
eq(V.logMerge(la, lb).q.map(x => x.id), ['aaaa1', 'aaaa2', 'bbbb1'], 'two devices\' answers are both kept, once');
eq(V.logMerge(la, 'not json').q.length, 2, 'a damaged copy loses nothing');
const added = V.logAdd(la, { t: T + 5, g: 3, s: 'arabic', u: 0, sk: 'ar_word34', n: 2, ms: 3000 }, 'dev12345');
ok(added.q.length === 3 && /^[\w-]{4,40}$/.test(added.q[2].id) && added.q[2].n === 2 && added.q[2].s === 'arabic', 'an answer is appended with a valid id and its subject');
const many = { q: Array.from({ length: json.maxLog + 20 }, (_, i) => e('m' + String(i).padStart(5, '0'), T + i)) };
eq(V.logNormalize(many).q.length, json.maxLog, 'the log keeps the newest ' + json.maxLog);
eq(V.logNormalize(many).q[0].id, 'm00020', 'and drops the oldest');

// building through the API: id format, cost in the building's own resource, refusal
const g3m = json.grades[3].subjects.math, d1 = {}; g3m.units[0].lessons.forEach(id => d1[id] = 90);
const p1 = { math: JSON.stringify({ done: d1 }) };
let r = V.build(p1, null, 'taboon', 1000, 'dev12345', 3);
ok(!r.error && /^[\w-]{4,40}$/.test(r.op.id), 'a build op gets a valid id');
let st = V.state(p1, r.ledger, 1000, 3);
eq([st.buildings.taboon.lv, st.balance.stone], [1, g3m.units[0].lessons.length * json.earn.lesson - json.cost[0]], 'built and paid in stone');
eq([st.buildings.taboon.subj, st.buildings.taboon.res, st.buildings.well.res, st.buildings.library.res, st.buildings.post_office.res], ['math', 'stone', 'water', 'olive', 'stamp'], 'each building names its subject and resource');
eq(V.build(p1, r.ledger, 'shop', 1000, 'dev12345', 3).error, 'locked', 'a building whose group has no step stays shut');
eq(V.build(p1, r.ledger, 'well', 1000, 'dev12345', 3).error, 'locked', 'stone does not build the well: it needs science');
const d3 = {}; g3m.units[2].lessons.forEach(id => d3[id] = 90); const p3 = { math: JSON.stringify({ done: d3 }) }; // a short group: all of it opens level 3
let l3 = V.build(p3, null, 'olive_press', 1000, 'dev12345', 3).ledger; l3 = V.build(p3, l3, 'olive_press', 1001, 'dev12345', 3).ledger;
eq(V.build(p3, l3, 'olive_press', 1002, 'dev12345', 3).error, 'cost', 'no stone, no build (level 3 is open but costs more than what is left)');
eq(V.build({}, null, 'taboon', 1000, 'd', 3).error, 'locked', 'nothing mastered, nothing opens');
eq(V.build(p1, r.ledger, 'castle', 1000, 'd', 3).error, 'unknown', 'unknown building');
const g1 = V.state({}, null, 0, 1);
eq([g1.stage, g1.buildings.well.shown, g1.buildings.canal.shown, g1.buildings.canal.res], ['hakoura', false, true, 'water'], 'grade 1: the hakoura shows four plots, the canal runs on life skills');

// merge: union by id, sorted by time, the larger seen per resource
const a = V.build(p1, null, 'taboon', 2000, 'devaaaa1', 3).ledger;
const b = V.build(p1, null, 'taboon', 1000, 'devbbbb1', 3).ledger; // the other device built the same level offline, earlier
const m = V.merge(a, b);
eq(m.ops.length, 2, 'both ops kept');
eq(V.state(p1, JSON.stringify(m), 3000, 3).buildings.taboon.lv, 1, 'the same level twice builds once');
eq(V.state(p1, JSON.stringify(m), 3000, 3).balance, st.balance, 'and is paid once');
eq(V.merge(V.seenEarned(a, { stone: 90, water: 5, olive: 0, stamp: 0 }), V.seenEarned(b, { stone: 30, water: 20, olive: 0, stamp: 0 })).seen, { stone: 90, water: 20, olive: 0, stamp: 0 }, 'the larger seen wins, per resource');
eq(V.merge(a, 'not json').ops.length, 1, 'a damaged copy loses nothing');

// decorations through the API, and the parents' goal merging by time
let dl = V.decorate(p1, null, 'lantern', 1000, 'dev12345', 3);
ok(!dl.error && dl.op.kind === 'deco', 'a decoration op');
eq(V.state(p1, JSON.stringify(dl.ledger), 1000, 3).decor, ['lantern'], 'the lantern is up');
eq(V.decorate(p1, JSON.stringify(dl.ledger), 'lantern', 1001, 'd', 3).error, 'have', 'once each');
eq(V.decorate(p1, null, 'flowers', 1000, 'd', 3).error, 'cost', 'no water, no flowers');
eq(V.decorate(p1, null, 'castle', 1000, 'd', 3).error, 'unknown', 'unknown decoration');
eq(V.merge(JSON.stringify(V.setGoal(null, 'g3_mul', 100)), JSON.stringify(V.setGoal(null, 'g3_frac', 200))).goal, { sk: 'g3_frac', t: 200 }, 'the newest goal wins');
eq(V.merge(JSON.stringify(V.setGoal(null, 'g3_mul', 300)), JSON.stringify(V.setGoal(null, null, 200))).goal.sk, 'g3_mul', 'an older clearing loses');

// dust from overdue reviews (BOX_DAYS spaced review of the g3 save)
const day = 864e5, now = 50 * day, first = g3m.units[0].lessons[0];
const dust = n => V.state({ math: JSON.stringify({ done: d1, rv: { [first]: { box: 1, due: now - n * day, n: 1 } } }) }, r.ledger, now, 3).buildings.taboon.cond;
eq([dust(0), dust(json.decay.dust - 1), dust(json.decay.dust), dust(json.decay.cracked), dust(json.decay.ruin)], [0, 0, 1, 2, 3], 'clean, dusty, cracked, ruined');
eq(V.state({ math: JSON.stringify({ done: d1, rv: { [first]: { box: 1, due: now + day, n: 1 } } }) }, r.ledger, now, 3).buildings.taboon.cond, 0, 'a review not yet due leaves it clean');

// the page: client files exist, the key syncs, the game file has the LIVE switch
for (const f of ['index.html', 'live.js', 'qaryati.js', 'village.js', 'questions.js']) ok(fs.existsSync(path.join(root, 'qaryati', f)), 'qaryati/' + f);
const html = fs.readFileSync(path.join(root, 'qaryati/index.html'), 'utf8');
ok(/noindex/.test(html), 'the trial page is not indexed');
ok(/login\.html\?next=/.test(html), 'the page needs a signed-in student');
ok(/const LIVE=!!\(window\.BUSTAN_LIVE&&window\.VILLAGE\)/.test(fs.readFileSync(path.join(root, 'qaryati/qaryati.js'), 'utf8')), 'the game reads the village only through BUSTAN_LIVE');
ok(/access\)?\.village|\.village === true/.test(fs.readFileSync(path.join(root, 'qaryati/live.js'), 'utf8')), 'the page opens only when the server says so');
console.log(`qaryati-village: ${checks} checks passed`);
