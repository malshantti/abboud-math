// Run: node tests/content-snapshot.cjs. Every lesson goes into the snapshot and comes back exactly as the site has it.
const assert = require('node:assert/strict');
const path = require('node:path');
const S = require('../tools/content-snapshot.cjs'), R = require('../tools/review-registry.cjs');
const root = path.resolve(__dirname, '..');
const snap = S.build(root), body = S.serialize(snap);
assert.equal(S.serialize(S.build(root)), body, 'the same files give the same bytes');

// the same lessons, in the same order, with the same review hash as the committed registry
const reg = require('../content/review/registry.json');
assert.equal(snap.subjects.length, 32);
assert.equal(snap.lessons.length, reg.totals.lessons);
const byKey = new Map(reg.lessons.map(l => [l.key, l]));
for (const l of snap.lessons) {
  const r = byKey.get(l.key);
  assert.ok(r, l.key + ' is not in the registry');
  assert.deepEqual([l.kind, l.title, l.review, l.unit], [r.kind, r.title, r.hash, r.unit ? String(r.unit.id) : null], l.key);
}

// lesson by lesson, then the whole subject: letter for letter, key order included
let letters = 0;
for (const e of R.catalog(root)) {
  const key = 'g' + e.grade + '-' + e.subject, { g, shape, items } = S.load(root, e), mine = snap.lessons.filter(l => l.subject === key);
  assert.equal(mine.length, items.length, key);
  items.forEach((it, i) => { assert.equal(mine[i].payload, JSON.stringify(it.payload), mine[i].key); letters += mine[i].payload.length; });
  const site = S.rootsOf(g, shape), back = S.rebuild(snap.subjects.find(s => s.key === key), snap.units, snap.lessons);
  assert.equal(JSON.stringify(back), JSON.stringify(site), key + ': rebuilt from its rows');
  assert.ok(!mine.some(l => /"\$(lesson|unit)"/.test(l.payload)), key + ': a lesson never refers to another row');
}

// text the page adds while it loads is there: the listen buttons of grade 3 English
assert.ok(snap.lessons.filter(l => l.subject === 'g3-english' && l.payload.includes('class=\\"au\\"')).length >= 10, 'g3-english has its listen buttons');

// what JSON would lose is refused, not dropped
for (const [bad, why] of [[{ a: () => 1 }, 'function'], [{ a: NaN }, 'number'], [{ a: -0 }, 'number'], [[1, undefined], 'undefined'], [[, 1], 'holes'], [{ a: new Date(0) }, 'Date'], [{ $lesson: 'x' }, 'reserved']])
  assert.throws(() => S.text(bad, 'x'), new RegExp(why));
const loop = {}; loop.a = loop; assert.throws(() => S.text(loop, 'x'), /itself/);
console.log('content-snapshot: ' + snap.lessons.length + ' lessons and ' + snap.subjects.length + ' subjects come back letter for letter (' + letters + ' characters)');
