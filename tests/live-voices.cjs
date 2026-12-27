// Run: node tests/live-voices.cjs. A lesson edited in the admin panel never plays a recording of other words:
// a recording moves with its text, goes away when the words change, and stays when only the diacritics or the commas do.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { hash } = require('../live-merge.js');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), J = JSON.stringify, copy = v => JSON.parse(J(v));

/** The page's own data scripts, in its order, and what is published between them. */
function page(key, lessons) {
  const dir = key.replace('-', '/'), srcs = [...read(dir + '/index.html').matchAll(/<script\b[^>]*\bsrc="([^"?#]+)/g)].map(m => m[1]);
  const w = { console, CFG: { grade: +key[1], subject: key.slice(3) } }; w.window = w; vm.createContext(w);
  for (const f of srcs) {
    if (/^(content[\w-]*|illustrations|audio-ar|foundations|book-activities|book-skills|skill-drills|practice|bank)\.js$/.test(f) || f === '../../live-merge.js') vm.runInContext(read(path.posix.normalize(dir + '/' + f)), w, { filename: f });
    if (f.includes('content-live/') && lessons) { const t = J({ lessons, order: {}, hidden: { units: [], lessons: [] } }); vm.runInContext('BUSTAN_LIVE(' + J(key) + ',3,"' + hash(t) + '",' + J(t) + ')', w); assert.equal(w.BUSTAN_LIVE_STATE.skipped.length, 0, key); }
  }
  return w;
}
let moved = 0, gone = 0;

for (const key of ['g4-arabic', 'g5-arabic', 'g6-arabic', 'g7-arabic', 'g8-arabic']) {
  const site = page(key), ap = key.replace('-arabic', 'ar'), all = copy(site.AR_AUDIO), sections = !!site.UNITS[0].sec;
  /** [lesson id, what is stored for it, the list that is read aloud, name of its recordings] */
  const rows = site.UNITS.flatMap(u => sections
    ? Object.entries(u.sec).map(([k, s]) => { const f = { read: 'paras', grammar: 'pts', poem: (s.verses || []).length ? 'verses' : 'lines' }[k], data = k === 'read' && u.listen !== undefined ? { section: s, listen: u.listen } : { section: s }; return [u.id + ':' + k, copy(data), f, ap + '-' + u.id + '-' + { read: 'read', grammar: 'gr', poem: 'poem' }[k] + '-']; })
    : u.les.map(l => [l.id, copy(l), 'pts', ap + '-' + l.id + '-gr-'])).filter(r => r[2] && Array.isArray((r[1].section || r[1])[r[2]]));
  const spoken = (r, d) => (d.section || d)[r[2]].filter(t => t !== '*'), has = rows.filter(r => spoken(r, r[1]).some((_, i) => all[r[3] + i]));
  assert.ok(has.length > 5, key + ' has recordings'); assert.equal(Object.keys(all).filter(k => !has.some(r => k.startsWith(r[3]))).length, 0, key + ': every recording belongs to a text of a lesson');
  const run = change => { const d = Object.fromEntries(has.map(r => { const x = copy(r[1]), o = x.section || x; o[r[2]] = change(o[r[2]]); return [r[0], { data: x }]; })); return [page(key, d).AR_AUDIO, r => spoken(r, d[r[0]].data)]; };

  let [a] = run(l => l); assert.deepEqual(copy(a), all, key + ': the same texts');
  const mark = t => Array.isArray(t) ? t.map(mark) : t === '*' ? t : t.replace(/([\u0628\u062a\u062c])(?![\u064b-\u0652])/, '$1\u064e') + '!';
  [a] = run(l => l.map(mark)); assert.deepEqual(copy(a), all, key + ': only diacritics and punctuation');

  // turned around, with the first text changed: each text plays its own recording, and the changed one plays none
  const other = t => Array.isArray(t) ? [t[0] + ' جديد', t[1]] : t + ' جديد';
  let now; [a, now] = run(l => { const i = l.findIndex(t => t !== '*'); return l.map((t, n) => n === i ? other(t) : t).reverse(); });
  for (const r of has) {
    const before = spoken(r, r[1]), after = now(r);
    after.forEach((t, i) => { const old = before.findLastIndex((x, n) => J(x) === J(t) && all[r[3] + n]); if (old < 0) { assert.equal(a[r[3] + i], undefined, key + ' ' + r[0] + ' line ' + i); gone++; } else { assert.equal(a[r[3] + i], all[r[3] + old], key + ' ' + r[0] + ' line ' + i); moved++; } });
    assert.equal(a[r[3] + after.length], undefined);
  }
  // one lesson shorter: the others keep theirs
  const r = has[0], x = copy(r[1]), o = x.section || x; o[r[2]] = o[r[2]].slice(0, 1); a = page(key, { [r[0]]: { data: x } }).AR_AUDIO;
  assert.deepEqual(Object.keys(a).filter(k => !k.startsWith(r[3])).sort(), Object.keys(all).filter(k => !k.startsWith(r[3])).sort(), key);
}

for (const key of ['g3-arabic', 'g3-english', 'g3-math', 'g3-science']) {
  const site = page(key), les = site.G3.units.flatMap(u => u.les), d = Object.fromEntries(les.map(l => [l.id, { data: copy(l) }]));
  for (const { data } of Object.values(d)) { data.steps.forEach((s, i) => { if (i === 0) s.b = s.b.replace(/([^>\s<])(?=[^<>]*(<|$))/, '$1 جديد '); else s.b += '<b></b>'; }); data.steps.push({ h: 'خطوة', b: '<p>جديدة</p>' }); }
  const got = page(key, d).G3.units.flatMap(u => u.les);
  got.forEach((l, i) => l.steps.forEach((s, n) => { const say = (les[i].steps[n] || {}).say; if (n === 0) { assert.ok(!s.say, key + ' ' + l.id); gone += !!say; } else { assert.equal(s.say, say, key + ' ' + l.id + ' step ' + n); moved += !!say; } }));
}
// Grades 1 and 2: what is said is written beside the text. A diacritic can be the lesson there, so it counts as a change;
// in a listening question the sound is the question itself, so it stays when the words around it change.
for (const key of ['g1-arabic', 'g1-english', 'g1-life', 'g1-math', 'g2-arabic', 'g2-english', 'g2-life', 'g2-math']) {
  const all = w => w.G1_COURSE.units.flatMap(u => u.lessons), les = all(page(key)).map(copy), d = Object.fromEntries(les.map(l => [l.id, { data: copy(l) }]));
  const add = (o, k) => { o[k] = o[k].slice(0, 1) + '\u064e' + o[k].slice(1); };
  let texts = 0;
  for (const { data: l } of Object.values(d)) { if (l.steps[0].say) add(l.steps[0], 'text'); l.tasks.forEach(t => { add(t, 'prompt'); if ((t.choices || [])[1]) add(t.choices[1], 'label'); }); }
  all(page(key, d)).forEach((l, i) => {
    const was = les[i], now = copy(l), say = (o, old, keep, why) => { assert.equal(o.say || '', keep ? old.say || '' : '', key + ' ' + l.id + ' ' + why); if (old.say) keep ? moved++ : gone++; texts++; };
    now.steps.forEach((s, n) => say(s, was.steps[n], n > 0, 'step ' + n));
    now.tasks.forEach((t, n) => { say(t, was.tasks[n], t.listen === true, 'question ' + n); (t.choices || []).forEach((c, m) => say(c, was.tasks[n].choices[m], m !== 1, 'option ' + m)); });
  });
  assert.ok(texts > 50, key);
}
console.log('live-voices: ' + moved + ' recordings stayed with their words, ' + gone + ' went with words that changed');
