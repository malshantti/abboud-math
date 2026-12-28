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

// units = learner-index g3-math units, in order, reviews (mr*) kept apart
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'learner-index.js'), 'utf8'), ctx);
const sub = ctx.BUSTAN_LESSONS.subjects[json.subject];
ok(sub && sub.k === json.key, 'the subject and its save key exist in learner-index');
const all = json.units.flatMap(u => [...u.lessons, ...u.reviews]);
eq(new Set(all).size, all.length, 'no lesson in two units');
eq(all.sort(), Array.from(sub.l, r => String(r[0])).sort(), 'every grade 3 math lesson belongs to one unit');
json.units.forEach(u => u.reviews.forEach(id => ok(/^mr/.test(id), id + ' is a unit review')));
for (const [b, r] of Object.entries(json.buildings)) {
  ok(r.unit === null || (r.unit >= 0 && r.unit < json.units.length), b + ' points at a unit');
}
ok(new Set(Object.values(json.buildings).map(r => r.unit).filter(u => u !== null)).size === Object.values(json.buildings).filter(r => r.unit !== null).length, 'one building per unit');

// shared cases
const { cases } = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/village-cases.json'), 'utf8'));
ok(cases.length >= 8, 'fixture cases');
for (const c of cases) {
  const P = V.progress(c.progress, 0), A = V.apply(V.normalize(c.ledger), P);
  eq({ earned: P.earned, mastered: P.mastered, market: P.market, spent: A.spent, balance: A.balance, levels: A.levels, accepted: A.accepted }, c.expect, c.name);
  const S = V.state(c.progress, c.ledger, 0);
  eq([S.earned, S.balance], [c.expect.earned, c.expect.balance], c.name + ' (state)');
}

// building through the API: id format, cost, refusal
const d1 = {}; json.units[0].lessons.forEach(id => d1[id] = 90);
const p1 = JSON.stringify({ done: d1 });
let r = V.build(p1, null, 'taboon', 1000, 'dev12345');
ok(!r.error && /^[\w-]{4,40}$/.test(r.op.id), 'a build op gets a valid id');
let st = V.state(p1, r.ledger, 1000);
eq([st.buildings.taboon.lv, st.balance], [1, json.units[0].lessons.length * json.earn.lesson - json.cost[0]], 'built and paid');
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
const day = 864e5, now = 50 * day, first = json.units[0].lessons[0];
const dust = n => V.state(JSON.stringify({ done: d1, rv: { [first]: { box: 1, due: now - n * day, n: 1 } } }), r.ledger, now).buildings.taboon.cond;
eq([dust(0), dust(json.decay.dust - 1), dust(json.decay.dust), dust(json.decay.cracked), dust(json.decay.ruin)], [0, 0, 1, 2, 3], 'clean, dusty, cracked, ruined');
eq(V.state(JSON.stringify({ done: d1, rv: { [first]: { box: 1, due: now + day, n: 1 } } }), r.ledger, now).buildings.taboon.cond, 0, 'a review not yet due leaves it clean');

// the page: client files exist, the key syncs, the game file has the LIVE switch
for (const f of ['index.html', 'live.js', 'qaryati.js', 'village.js']) ok(fs.existsSync(path.join(root, 'qaryati', f)), 'qaryati/' + f);
const html = fs.readFileSync(path.join(root, 'qaryati/index.html'), 'utf8');
ok(/noindex/.test(html), 'the trial page is not indexed');
ok(/login\.html\?next=/.test(html), 'the page needs a signed-in student');
ok(/const LIVE=!!\(window\.BUSTAN_LIVE&&window\.VILLAGE\)/.test(fs.readFileSync(path.join(root, 'qaryati/qaryati.js'), 'utf8')), 'the game reads the village only through BUSTAN_LIVE');
ok(/access\)?\.village|\.village === true/.test(fs.readFileSync(path.join(root, 'qaryati/live.js'), 'utf8')), 'the page opens only when the server says so');
console.log(`qaryati-village: ${checks} checks passed`);
