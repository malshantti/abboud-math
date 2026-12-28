// Run: node tools/build-village-rules.cjs
// qaryati/village-rules.json is the one source of the village rules. This script:
//   1. refreshes each grade's "units" from learner-index.js: the book's units, grouped by "groups" so that one building
//      stands for one group (grade 4 has 11 units for 9 buildings), lessons and unit reviews (mr*) apart,
//   2. copies the question skills (name, subject, unit) from qaryati/questions.js,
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
for (const [g, G] of Object.entries(rules.grades)) {
  const d = ctx.BUSTAN_LESSONS.subjects[G.subject];
  if (!d || d.k !== G.key) throw new Error('learner-index has no ' + G.subject + ' saved under ' + G.key);
  const used = G.groups.flat().sort((a, b) => a - b);
  if (used.join() !== d.u.map((_, i) => i).join()) throw new Error('grade ' + g + ': groups must use every unit once');
  G.units = G.groups.map(list => ({ title: list.map(i => d.u[i].replace(/^الوحدة\s+[٠-٩0-9]+:\s*/, '').replace(/\s*—\s*الجزء الثاني$/, '')).join('، '), lessons: [], reviews: [] }));
  const where = {}; G.groups.forEach((list, gi) => list.forEach(i => { where[i] = gi; }));
  for (const [id, , u] of d.l) (/^mr\d/.test(id) ? G.units[where[u]].reviews : G.units[where[u]].lessons).push(id);
}
const qctx = {}; qctx.window = qctx; vm.createContext(qctx);
vm.runInContext(fs.readFileSync(path.join(root, 'qaryati/questions.js'), 'utf8'), qctx);
rules.skills = JSON.parse(JSON.stringify(qctx.QARYATI_Q.SKILLS));
const text = JSON.stringify(rules, null, 2) + '\n';
fs.writeFileSync(rulesFile, text);
fs.mkdirSync(path.join(root, 'backend/resources'), { recursive: true });
fs.writeFileSync(path.join(root, 'backend/resources/village-rules.json'), text);
const js = path.join(root, 'qaryati/village.js');
const src = fs.readFileSync(js, 'utf8');
const re = /(\/\* RULES:BEGIN[^\n]*\n\s*const RULES = )[\s\S]*?(;\n\s*\/\* RULES:END \*\/)/;
if (!re.test(src)) throw new Error('village.js has no RULES:BEGIN … RULES:END block');
fs.writeFileSync(js, src.replace(re, (m, a, b) => a + text.trim().split('\n').join('\n  ') + b));
console.log('village rules: ' + Object.entries(rules.grades).map(([g, G]) => 'grade ' + g + ' ' + G.units.length + ' groups').join(', ') + ', ' + Object.keys(rules.skills).length + ' skills');
