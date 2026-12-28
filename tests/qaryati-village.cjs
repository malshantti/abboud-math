// Run: node tests/qaryati-village.cjs. «قريتي» phase 1 (grade 3 math builds the village):
//   - one rules file: qaryati/village-rules.json = the copy embedded in qaryati/village.js = backend/resources/village-rules.json,
//     and its units are the grade 3 math units of learner-index.js (refresh with node tools/build-village-rules.cjs)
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

// each grade's groups = its learner-index units, in order, every unit once; reviews (mr*) kept apart
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'learner-index.js'), 'utf8'), ctx);
for (const [g, G] of Object.entries(json.grades)) {
  const sub = ctx.BUSTAN_LESSONS.subjects[G.subject];
  ok(sub && sub.k === G.key, 'grade ' + g + ': the subject and its save key exist in learner-index');
  eq(G.units.length, G.groups.length, 'grade ' + g + ': one unit group per building');
  const all = G.units.flatMap(u => [...u.lessons, ...u.reviews]);
  eq(new Set(all).size, all.length, 'grade ' + g + ': no lesson in two groups');
  eq(all.sort(), Array.from(sub.l, r => String(r[0])).sort(), 'grade ' + g + ': every math lesson belongs to one group');
  G.units.forEach(u => u.reviews.forEach(id => ok(/^mr/.test(id), id + ' is a unit review')));
  ok(['g3', 'core'].includes(G.family), 'grade ' + g + ': a known mastery rule');
}
for (const [b, r] of Object.entries(json.buildings)) ok(r.unit === null || (r.unit >= 0 && r.unit < 9), b + ' points at a group');
ok(new Set(Object.values(json.buildings).map(r => r.unit).filter(u => u !== null)).size === Object.values(json.buildings).filter(r => r.unit !== null).length, 'one building per group');

// the question bank: every group of grades 3 and 4 asks questions of its own skill, with a checkable answer
const Q = require(path.join(root, 'qaryati/questions.js'));
eq(JSON.parse(JSON.stringify(Q.SKILLS)), json.skills, 'the rules carry the bank\'s skills (node tools/build-village-rules.cjs)');
let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const g of [3, 4]) {
  eq(Q.units(g), json.grades[g].units.length, 'grade ' + g + ': a question maker for every group');
  for (let u = 0; u < Q.units(g); u++) for (let i = 0; i < 40; i++) {
    const q = Q.make(g, u, rng), sk = json.skills[q.sk];
    ok(sk && sk.g === g && sk.u === u, `grade ${g} group ${u}: skill ${q.sk} belongs here`);
    ok(typeof q.story === 'string' && q.story.length > 10 && !/NaN|undefined/.test(q.story + q.hint), `grade ${g} group ${u}: a readable question`);
    if (q.opts) ok(Number.isInteger(q.ans) && q.ans >= 0 && q.ans < q.opts.length && new Set(q.opts).size === q.opts.length, `grade ${g} group ${u}: a choice question with distinct options`);
    else ok(Number.isInteger(q.ans) && q.ans >= 0 && String(q.ans).length <= q.digits, `grade ${g} group ${u}: a whole-number answer that fits the keypad`);
    ok(Q.check(q, q.ans) && !Q.check(q, q.opts ? (q.ans + 1) % q.opts.length : q.ans + 1), `grade ${g} group ${u}: the check accepts only the answer`);
  }
}

// shared cases (the server checks the same file)
const fx = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/village-cases.json'), 'utf8'));
ok(fx.cases.length >= 14 && fx.reports.length >= 3, 'fixture cases');
for (const c of fx.cases) {
  const P = V.progress(c.progress, 0, c.grade, c.log), A = V.apply(V.normalize(c.ledger), P);
  eq({ earned: P.earned, practice: P.practice, mastered: P.mastered, market: P.market, spent: A.spent, balance: A.balance, levels: A.levels, accepted: A.accepted }, c.expect, c.name);
  const S = V.state(c.progress, c.ledger, 0, c.grade, c.log);
  eq([S.earned, S.balance], [c.expect.earned, c.expect.balance], c.name + ' (state)');
}
for (const r of fx.reports) eq(V.report(r.log, r.now, r.grade), r.expect, 'report: ' + r.name);

// the log: union by id, newest kept, appended answers carry a valid id
const T = 1767225600000, e = (id, t) => ({ id, t, g: 3, u: 0, sk: 'g3_pv4', n: 0, ms: 1000 });
const la = JSON.stringify({ q: [e('aaaa1', T), e('aaaa2', T + 1)] }), lb = JSON.stringify({ q: [e('aaaa2', T + 1), e('bbbb1', T + 2)] });
eq(V.logMerge(la, lb).q.map(x => x.id), ['aaaa1', 'aaaa2', 'bbbb1'], 'two devices\' answers are both kept, once');
eq(V.logMerge(la, 'not json').q.length, 2, 'a damaged copy loses nothing');
const added = V.logAdd(la, { t: T + 5, g: 3, u: 1, sk: 'g3_addsub4', n: 2, ms: 3000 }, 'dev12345');
ok(added.q.length === 3 && /^[\w-]{4,40}$/.test(added.q[2].id) && added.q[2].n === 2, 'an answer is appended with a valid id');
const many = { q: Array.from({ length: json.maxLog + 20 }, (_, i) => e('m' + String(i).padStart(5, '0'), T + i)) };
eq(V.logNormalize(many).q.length, json.maxLog, 'the log keeps the newest ' + json.maxLog);
eq(V.logNormalize(many).q[0].id, 'm00020', 'and drops the oldest');

// building through the API: id format, cost, refusal
const d1 = {}; json.grades[3].units[0].lessons.forEach(id => d1[id] = 90);
const p1 = JSON.stringify({ done: d1 });
let r = V.build(p1, null, 'taboon', 1000, 'dev12345', 3);
ok(!r.error && /^[\w-]{4,40}$/.test(r.op.id), 'a build op gets a valid id');
let st = V.state(p1, r.ledger, 1000);
eq([st.buildings.taboon.lv, st.balance], [1, json.grades[3].units[0].lessons.length * json.earn.lesson - json.cost[0]], 'built and paid');
eq(V.build(p1, r.ledger, 'shop', 1000, 'dev12345').error, 'locked', 'a building whose unit has no mastered lesson stays shut');
let l2 = V.build(p1, r.ledger, 'taboon', 1001, 'dev12345').ledger;
eq(V.build(p1, l2, 'taboon', 1002, 'dev12345').error, 'cost', 'no stone, no build (level 3 costs more than what is left)');
eq(V.build('{}', null, 'taboon', 1000, 'd').error, 'locked', 'nothing mastered, nothing opens');
eq(V.build(p1, r.ledger, 'castle', 1000, 'd').error, 'unknown', 'unknown building');

// merge: union by id, sorted by time, the larger seen
const a = V.build(p1, null, 'taboon', 2000, 'devaaaa1').ledger;
const b = V.build(p1, null, 'taboon', 1000, 'devbbbb1').ledger; // the other device built the same level offline, earlier
const m = V.merge(a, b);
eq(m.ops.length, 2, 'both ops kept');
eq(V.state(p1, JSON.stringify(m), 3000).buildings.taboon.lv, 1, 'the same level twice builds once');
eq(V.state(p1, JSON.stringify(m), 3000).balance, st.balance, 'and is paid once');
eq(V.merge(V.seenEarned(a, 90), V.seenEarned(b, 30)).seen.earned, 90, 'the larger seen earned wins');
eq(V.merge(a, 'not json').ops.length, 1, 'a damaged copy loses nothing');

// dust from overdue reviews (BOX_DAYS spaced review of the g3 save)
const day = 864e5, now = 50 * day, first = json.grades[3].units[0].lessons[0];
const dust = n => V.state(JSON.stringify({ done: d1, rv: { [first]: { box: 1, due: now - n * day, n: 1 } } }), r.ledger, now).buildings.taboon.cond;
eq([dust(0), dust(json.decay.dust - 1), dust(json.decay.dust), dust(json.decay.cracked), dust(json.decay.ruin)], [0, 0, 1, 2, 3], 'clean, dusty, cracked, ruined');
eq(V.state(JSON.stringify({ done: d1, rv: { [first]: { box: 1, due: now + day, n: 1 } } }), r.ledger, now).buildings.taboon.cond, 0, 'a review not yet due leaves it clean');

// the page: client files exist, the key syncs, the game file has the LIVE switch
for (const f of ['index.html', 'live.js', 'qaryati.js', 'village.js', 'questions.js']) ok(fs.existsSync(path.join(root, 'qaryati', f)), 'qaryati/' + f);
const html = fs.readFileSync(path.join(root, 'qaryati/index.html'), 'utf8');
ok(/noindex/.test(html), 'the trial page is not indexed');
ok(/login\.html\?next=/.test(html), 'the page needs a signed-in student');
ok(/const LIVE=!!\(window\.BUSTAN_LIVE&&window\.VILLAGE\)/.test(fs.readFileSync(path.join(root, 'qaryati/qaryati.js'), 'utf8')), 'the game reads the village only through BUSTAN_LIVE');
ok(/access\)?\.village|\.village === true/.test(fs.readFileSync(path.join(root, 'qaryati/live.js'), 'utf8')), 'the page opens only when the server says so');
console.log(`qaryati-village: ${checks} checks passed`);
