// Run: node tools/build-village-rules.cjs
// qaryati/village-rules.json is the one source of the village rules. This script:
//   1. refreshes its "units" (lesson ids per unit) from learner-index.js for the subject it names (g3-math),
//   2. embeds the rules in qaryati/village.js (between RULES:BEGIN and RULES:END),
//   3. copies them to backend/resources/village-rules.json, which backend/app/Support/Village.php reads.
// tests/qaryati-village.cjs fails when any of the three drift.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const rulesFile = path.join(root, 'qaryati/village-rules.json');
const rules = JSON.parse(fs.readFileSync(rulesFile, 'utf8'));
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'learner-index.js'), 'utf8'), ctx);
const d = ctx.BUSTAN_LESSONS.subjects[rules.subject];
if (!d || d.k !== rules.key) throw new Error('learner-index has no ' + rules.subject + ' saved under ' + rules.key);
rules.units = d.u.map(t => ({ title: t, lessons: [], reviews: [] }));
for (const [id, , u] of d.l) (id.startsWith('mr') ? rules.units[u].reviews : rules.units[u].lessons).push(id);
const text = JSON.stringify(rules, null, 2) + '\n';
fs.writeFileSync(rulesFile, text);
fs.mkdirSync(path.join(root, 'backend/resources'), { recursive: true });
fs.writeFileSync(path.join(root, 'backend/resources/village-rules.json'), text);
const js = path.join(root, 'qaryati/village.js');
const src = fs.readFileSync(js, 'utf8');
const re = /(\/\* RULES:BEGIN[^\n]*\n\s*const RULES = )[\s\S]*?(;\n\s*\/\* RULES:END \*\/)/;
if (!re.test(src)) throw new Error('village.js has no RULES:BEGIN … RULES:END block');
fs.writeFileSync(js, src.replace(re, (m, a, b) => a + text.trim().split('\n').join('\n  ') + b));
console.log('village rules: ' + rules.units.length + ' units, ' + Object.keys(rules.buildings).length + ' buildings');
