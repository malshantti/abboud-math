// Run: node tools/build-village-rules.cjs
// qaryati/village-rules.json is the one source of the village rules. This script:
//   1. fills each grade's subjects from learner-index.js: the save key, the engine family (its mastery rule), old lesson ids
//      that still count (early engines), and the book's units split in order into as many groups as the layout has
//      buildings for that subject (grade 3 math: 9 units into 5 buildings), lessons and unit reviews (mr*) apart,
//   2. copies the question skills (name, subject, grade, group) from qaryati/questions.js,
//   3. embeds the rules in qaryati/village.js (between RULES:BEGIN and RULES:END),
//   4. copies them to backend/resources/village-rules.json, which backend/app/Support/Village.php reads.
// tests/qaryati-village.cjs fails when any of them drift.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const rulesFile = path.join(root, 'qaryati/village-rules.json');
const rules = JSON.parse(fs.readFileSync(rulesFile, 'utf8'));
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'learner-index.js'), 'utf8'), ctx);
const clean = t => String(t).replace(/^الوحدة\s+[^:]+:\s*/, '').replace(/\s*—\s*الجزء (الأول|الثاني)$/, '').trim();

/* units in order → n contiguous groups of about the same number of lessons (a group is never empty) */
function split(units, n) {
  const total = units.reduce((a, u) => a + u.lessons.length, 0), out = [];
  let cur = [], acc = 0;
  units.forEach((u, i) => {
    cur.push(u); acc += u.lessons.length;
    const left = units.length - i - 1, need = n - out.length - 1;
    if (need > 0 && (acc >= total * (out.length + 1) / n || left === need)) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out.map(list => ({ title: [...new Set(list.map(u => u.title))].join('، '), lessons: list.flatMap(u => u.lessons), reviews: list.flatMap(u => u.reviews) }));
}

for (const [g, G] of Object.entries(rules.grades)) {
  for (const [s, S] of Object.entries(G.subjects)) {
    const d = ctx.BUSTAN_LESSONS.subjects[S.code];
    if (!d) throw new Error('learner-index has no ' + S.code);
    S.key = d.k; S.family = d.f;
    if (!Object.prototype.hasOwnProperty.call(rules.mastery, d.f) && d.f !== 'early') throw new Error(S.code + ': no mastery rule for family ' + d.f);
    const units = d.u.map(t => ({ title: clean(t), lessons: [], reviews: [] }));
    for (const [id, , u] of d.l) (/^mr\d/.test(id) ? units[u].reviews : units[u].lessons).push(id);
    S.units = split(units.filter(u => u.lessons.length || u.reviews.length), S.groups);
    if (S.units.length !== S.groups) throw new Error(S.code + ': ' + S.units.length + ' groups for ' + S.groups + ' buildings');
    S.alias = d.m ? JSON.parse(JSON.stringify(d.m)) : {};
  }
}
const qctx = {}; qctx.window = qctx; vm.createContext(qctx);
vm.runInContext(fs.readFileSync(path.join(root, 'qaryati/questions.js'), 'utf8'), qctx);
rules.skills = JSON.parse(JSON.stringify(qctx.QARYATI_Q.SKILLS));
const text = JSON.stringify(rules, null, 1) + '\n';
fs.writeFileSync(rulesFile, text);
fs.mkdirSync(path.join(root, 'backend/resources'), { recursive: true });
fs.writeFileSync(path.join(root, 'backend/resources/village-rules.json'), text);
const js = path.join(root, 'qaryati/village.js');
const src = fs.readFileSync(js, 'utf8');
const re = /(\/\* RULES:BEGIN[^\n]*\n\s*const RULES = )[\s\S]*?(;\n\s*\/\* RULES:END \*\/)/;
if (!re.test(src)) throw new Error('village.js has no RULES:BEGIN … RULES:END block');
fs.writeFileSync(js, src.replace(re, (m, a, b) => a + JSON.stringify(rules) + b));
console.log('village rules: grades ' + Object.keys(rules.grades).join(',') + ', ' + Object.keys(rules.skills).length + ' skills, ' + (text.length / 1024).toFixed(0) + ' KB');
