// Run: node tests/lesson-totals.cjs. Ar::LESSON_TOTALS (parent report, admin page, teacher dashboard)
// must equal the counts tools/lesson-totals.cjs takes from each subject's real data, and cover every
// active subject in catalog.js. When a subject gains or loses lessons, run the tool and paste its line.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { compute, keyOf, activeSubjects } = require(path.join(root, 'tools/lesson-totals.cjs'));
const php = fs.readFileSync(path.join(root, 'backend/app/Support/Ar.php'), 'utf8');
const m = php.match(/LESSON_TOTALS = \[([^\]]+)\]/);
assert.ok(m, 'Ar.php defines LESSON_TOTALS');
const inPhp = Object.fromEntries([...m[1].matchAll(/'(\w+)' => (\d+)/g)].map(x => [x[1], +x[2]]));
const all = compute();
let checks = 0;
for (const { g, s } of activeSubjects()) {
  const key = keyOf(g, s);
  assert.ok(all[key], 'tool counts ' + key); checks++;
  assert.ok(all[key].total > 0, key + ' has lessons'); checks++;
  assert.equal(inPhp[key], all[key].total, key + ': Ar::LESSON_TOTALS is ' + inPhp[key] + ' but the subject data has ' + all[key].total + ' (node tools/lesson-totals.cjs)'); checks++;
  const ids = all[key].ids || [];
  assert.equal(new Set(ids).size, ids.length, key + ': lesson ids are unique'); checks++;
  assert.ok(!ids.some(id => /^(T|lab|adv|b|std):/.test(id)), key + ': tests, labs and adventures are not lessons'); checks++;
  if (all[key].foundations) { // Ar::lessonsDone skips early-grade foundations by str_contains($id, 'found')
    assert.ok(all[key].foundations.every(id => id.includes('found')), key + ': every foundation id contains "found"'); checks++;
    assert.ok(!ids.some(id => id.includes('found')), key + ': no curriculum lesson id contains "found"'); checks++;
  }
}
assert.deepEqual(Object.keys(inPhp).sort(), Object.keys(all).sort(), 'no stale or missing keys in LESSON_TOTALS'); checks++;
console.log('lesson-totals: ' + checks + ' checks passed');
