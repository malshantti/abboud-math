'use strict';
// Run: node tests/review-registry.cjs
// Guards content/review/: the committed list of lessons and hashes is what the generator
// makes from today's content, and no review is kept in this repository. Who reviewed a
// lesson, when, and what they wrote is in the server's database only (ReviewTest.php).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const REG = require(path.join(root, 'tools/review-registry.cjs'));
let checks = 0;
const check = (ok, msg) => { assert.ok(ok, msg); checks++; };
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

// 1. The committed registry is exactly what the generator produces from today's content.
const { registry, problems } = REG.build(root);
assert.deepEqual(problems, [], 'generator reports no problems');
const keys = new Set(registry.lessons.map(l => l.key));
const committed = read(REG.OUT);
if (committed !== REG.serialize(registry)) {
  const prev = new Map(JSON.parse(committed).lessons.map(l => [l.key, JSON.stringify(l)]));
  const diff = registry.lessons.filter(l => prev.get(l.key) !== JSON.stringify(l)).map(l => l.key).concat([...prev.keys()].filter(k => !keys.has(k)));
  assert.fail('content/review/registry.json is out of date (' + diff.length + ' keys differ, e.g. ' + diff.slice(0, 5).join(', ') + '). Run: node tools/review-registry.cjs');
}
checks++;
check(REG.serialize(REG.build(root).registry) === committed, 'generator output is stable across runs');

// 2. Its shape: unique keys, every active catalog subject, and nothing but the lesson itself.
check(keys.size === registry.lessons.length, 'registry keys are unique');
for (const e of REG.catalog(root)) check(registry.lessons.some(l => l.key.startsWith('g' + e.grade + '-' + e.subject + '/')), 'catalog subject has lessons: ' + e.dir);
const FIELDS = new Set(['key', 'grade', 'subject', 'id', 'kind', 'title', 'unit', 'page', 'hash', 'attached']);
for (const l of registry.lessons) {
  if (!/^g\d+-[a-z]+\/\S+$/.test(l.key) || !/^sha256:[0-9a-f]{64}$/.test(l.hash) || !l.title) assert.fail('malformed registry entry ' + JSON.stringify(l));
  const extra = Object.keys(l).filter(k => !FIELDS.has(k));
  if (extra.length) assert.fail(l.key + ': the registry lists lessons only, not ' + extra.join(', '));
}
checks++;

// 3. No review in the repository: what is committed stays in its history after it is deleted.
const KEPT = ['README.md', 'registry.json'];
const list = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? list(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const here = list(path.join(root, 'content/review')).map(f => path.relative(path.join(root, 'content/review'), f).replace(/\\/g, '/')).sort();
assert.deepEqual(here, KEPT, 'content/review/ holds the lesson list only; reviews stay in the server\'s database'); checks++;
// A copy of the database or a list a teacher filled in, and the fields an exported review has.
const DUMP = /\.(sql|sqlite3?|db|dump|bak|xlsx?|ods|csv|tsv)(\.gz|\.zip)?$/i;
const DATA = /\.(json|jsonl|ndjson|txt|yml|yaml|xml|js|html)$/i;
const REVIEW = /["']?\b(actor_name|actor_role|displayName|recordedBy|checklistSha256|reviewer_assignments|review_events|review_comments|invite_tokens)\b["']?\s*[:=\[]/;
const CLIPS = 'docs/audit/2026-12-16/F-english-arabic-voiced-clips.tsv'; // a list of sound files, no person in it
const isReview = (file, text) => (DUMP.test(file) && file !== CLIPS) || (DATA.test(file) && REVIEW.test(text));
for (const [f, t] of [['x/reviews.csv', ''], ['backup.sql.gz', ''], ['a.json', '{"actor_name":"x"}'], ['a.json', '{"review_events":[]}'], ['data.js', 'var R={displayName:"x"}']]) check(isReview(f, t), 'the guard catches ' + f + ' ' + t);
check(!isReview('content/a.json', '{"title":"المراجعة","review":1}'), 'the guard spares lesson data');
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 }).split('\0').filter(f => f && !/^(tests|backend\/tests)\//.test(f));
check(tracked.length > 1000, 'the repository files are listed');
for (const f of tracked) {
  if (!DUMP.test(f) && !DATA.test(f)) continue;
  const p = path.join(root, f); if (!fs.existsSync(p)) continue; // deleted, not committed yet
  if (isReview(f, DUMP.test(f) ? '' : fs.readFileSync(p, 'utf8'))) assert.fail(f + ' looks like a review or a copy of the database. Reviews and reviewer names never go in this repository.');
}
checks++;

// 4. The old review page is gone, and nothing points to it.
for (const f of ['admin/index.html', 'admin/sw.js']) check(!/reviews\.(html|js|css)|review-state/.test(read(f)), f + ' does not use the old review page');
const robots = read('robots.txt');
for (const d of ['/admin/', '/content/review/', '/reviews/']) check(new RegExp('^Disallow: ' + d.replace(/\//g, '\\/') + '$', 'm').test(robots), 'robots.txt disallows ' + d);
check(!/content\/review|\/reviews\//.test(read('sitemap.xml')), 'sitemap does not list review data');

console.log('review-registry: ' + checks + ' checks passed (' + registry.lessons.length + ' lessons)');
