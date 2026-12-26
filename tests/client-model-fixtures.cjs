'use strict';
// The PHP client models of the merge property tests (backend/tests/Unit/G3ClientModel.php, EarlyClientModel.php 'patched') against
// the real JS of the learning-loop branches. Random sessions run through the real plan(); each step stores its inputs and a hash of
// what the real code saved. backend/tests/Unit/ClientModelFixtureTest.php replays the steps with the PHP model and compares.
//
//   node tests/client-model-fixtures.cjs                       check: regenerate each fixture from the JS it names and compare
//   node tests/client-model-fixtures.cjs --write NAME [REV]    write backend/tests/fixtures/client-model/NAME.json from the JS at
//                                                              REV (a commit or branch; default: the working tree), then run the
//                                                              PHP test (ClientModelFixtureTest) against it
//
// The JS comes from the working tree when its sha256 is the fixture's, otherwise from the fixture's commit (git), otherwise the
// check prints SKIPPED. When the working tree has the learning loop's file (it exports plan()) and it differs from the fixture's
// source, the check fails: regenerate the fixture and run the PHP test, so the PHP model is checked against the code that ships.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'backend/tests/fixtures/client-model');
const SETS = {
  g3: {file: 'g3/shared/loop.js', branch: 'claude/g3-learning-loop', gen: genG3},
  g1: {file: 'g1/shared/early.js', branch: 'claude/g1-learning-loop', gen: genEarly},
  g2: {file: 'g2/shared/early.js', branch: 'claude/g2-learning-loop', gen: genEarly},
};
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

// canonical JSON (keys sorted, an empty object written as []) so that PHP's json_decode/json_encode gives the same text
function canon(x) {
  if (Array.isArray(x)) return x.map(canon);
  if (x && typeof x === 'object') {
    const k = Object.keys(x).sort();
    if (!k.length) return [];
    const o = {};
    for (const key of k) if (x[key] !== undefined) o[key] = canon(x[key]);
    return o;
  }
  return x;
}
const hash = x => sha(JSON.stringify(canon(x))).slice(0, 16);
function lcg(seed) { let s = seed; const r = n => { s = (s * 1103515245 + 12345) % 2147483648; return s % n }; return r }

// ———— grade 3: G3LOOP (normalize, dueList, plan) and core.js finish()'s log entry ————
function genG3(src) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx, {filename: 'loop.js'});
  const P = ctx.G3LOOP;
  assert.ok(P && typeof P.plan === 'function', 'G3LOOP.plan');
  const ids = ['m1', 'm2', 'm3', 'm4', 'm5'], QS = ['س١', 'س٢', 'س٣', 'س٤', 'س٥', 'س٦', 'س٧', 'س٨'];
  const starts = [
    // a blob from main (no ll): 70–79 results stay mastered
    {seed: 7, start: {done: {m1: 75, m2: 72}, seen: {}, log: [{t: 1764500000000, k: 'm1', n: 'x', pc: 75}, {t: 1764600000000, k: 'm2', n: 'x', pc: 72}]}},
    // an ll of 0 counts as unset (R9 P2-1)
    {seed: 11, start: {ll: 0, done: {m3: 78}, seen: {}, log: []}},
    {seed: 23, start: {done: {}, seen: {}, log: []}},
  ];
  const runs = [];
  for (const {seed, start} of starts) {
    const rnd = lcg(seed);
    let S = JSON.parse(JSON.stringify(start)), now = 1765000000000;
    const steps = [];
    for (let i = 0; i < 400; i++) {
      now += rnd(3) * 86400000 + rnd(3600000);
      const step = {};
      // sometimes a device still on main scored 70–79 and its copy was merged in: an untagged log entry (R10 P1-2)
      if (rnd(100) < 8) {
        const k = ids[rnd(ids.length)], pc = 70 + rnd(10), t = now - 1000;
        S.done = Object.assign({}, S.done, {[k]: Math.max(S.done[k] || 0, pc)});
        S.log = S.log.concat([{t, k, n: 'x', pc}]).slice(-200);
        step.inj = [k, pc, t];
      }
      const cur = P.normalize(JSON.parse(JSON.stringify(S)), now);
      const due = P.dueList(cur, now, ids).slice(0, 3);
      let mode, key = null, record = false, items = [];
      const mk = (from, n, gen) => Array.from({length: n}, () => [rnd(QS.length), from, gen && rnd(3) === 0 ? 1 : 0]);
      const r = rnd(100);
      if (due.length && r < 35) { mode = 'spaced'; due.forEach(id => items.push(...mk(id, 1 + rnd(3), false))) }
      else if (r < 50) {
        mode = 'mixed'; key = rnd(2) ? 'T:u1' : null; record = !!key;
        ids.forEach(id => { if (rnd(2)) items.push(...mk(id, 1 + rnd(2), true)) });
        if (!items.length) items = mk('m1', 1, false);
      } else { mode = 'lesson'; key = ids[rnd(ids.length)]; record = true; items = mk(null, 10, true) }
      const first = items.map(() => rnd(10) < 7);
      const qitems = items.map(([q, from, g], idx) => { const y = {idx, back: false, q: QS[q], g}; if (from) y.from = from; return y });
      const out = P.plan(cur, {mode, key, record, items: qitems, res: first.map(f => ({first: f})), now});
      Object.assign(step, {m: mode, k: key, r: record, it: items, f: first.map(f => f ? 1 : 0).join(''), t: now, pc: out.pc,
        h: hash({done: out.next.done, ll: out.next.ll, rgone: out.next.rgone, rv: out.next.rv, seen: out.next.seen})});
      steps.push(step);
      // core.js finish(): the loop's log entry (tagged lp)
      const log = {t: now, k: key || '', n: 'x', pc: out.pc};
      if (mode === 'spaced') log.review = true;
      log.lp = 1;
      S = out.next; S.log = (S.log || []).concat([log]).slice(-200);
    }
    runs.push({start, steps});
  }
  return {qs: QS, runs};
}

// ———— grades 1–2: G1_PROGRESS / G2_PROGRESS (normalize, dueList, plan) ————
function genEarly(src) {
  const ctx = {window: {}}; vm.runInNewContext(src, ctx, {filename: 'early.js'});
  const P = ctx.window.G1_PROGRESS || ctx.window.G2_PROGRESS;
  assert.ok(P && typeof P.plan === 'function' && typeof P.dueList === 'function', 'G1_PROGRESS/G2_PROGRESS.plan');
  const ids = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];
  const runs = [];
  for (const seed of [7, 19]) {
    const rnd = lcg(seed);
    let state = null, now = 1765000000000;
    const steps = [];
    for (let i = 0; i < 500; i++) {
      now += rnd(3) * 86400000 + rnd(3600000);
      const cur = P.normalize(state, ids, now), done = Object.keys(cur.completed), due = P.dueList(cur, now).slice(0, 3);
      let o, mode, points = 0, missed = [], picked = [], lesson = null;
      const attempts = 1 + rnd(30), r = rnd(100);
      if (due.length && r < 35) {
        mode = 'review'; picked = due; missed = picked.filter(() => rnd(4) === 0);
        const items = []; picked.forEach(id => { items.push({idx: items.length, requeue: false, from: id}); items.push({idx: items.length, requeue: false, from: id}) });
        o = {mode, items, results: items.map(it => ({first: !missed.includes(it.from) || it.idx % 2 === 1, credit: 1})), now, ids};
      } else if (r < 50 && done.length) {
        mode = 'adventure'; missed = done.filter(() => rnd(3) === 0);
        const items = done.map((id, k) => ({idx: k, requeue: false, from: id}));
        o = {mode, items, results: items.map(it => ({first: !missed.includes(it.from), credit: 1})), now, ids};
      } else {
        mode = 'lesson'; lesson = ids[rnd(ids.length)]; const k = rnd(2) ? rnd(11) : 8 + rnd(3); points = k * 10; // half of them 80–100, so reviews finish
        const items = Array.from({length: 10}, (_, j) => ({idx: j, requeue: false, from: lesson}));
        o = {mode, lessonId: lesson, items, results: items.map((_, j) => ({first: j < k, credit: j < k ? 1 : 0})), now, ids, attempts};
      }
      const out = P.plan(cur, o);
      steps.push({m: mode, l: lesson, p: points, x: missed, k: picked, a: attempts, t: now, h: hash(out.next)});
      state = JSON.stringify(out.next);
    }
    runs.push({steps});
  }
  return {ids, runs};
}

// ———— sources ————
function git(args) { return execFileSync('git', args, {cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26}) }
function sourceAt(rev, file) {
  if (!rev) { const p = path.join(ROOT, file); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null }
  try { return git(['show', rev + ':' + file]) } catch { return null }
}
const hasLoop = (name, src) => name === 'g3' ? /G3LOOP/.test(src) && /function plan\(/.test(src) : /rgone/.test(src) && /function plan\(/.test(src);
function build(name, src, commit) {
  const set = SETS[name];
  return Object.assign({source: {branch: set.branch, commit, file: set.file, sha256: sha(src)},
    generator: 'tests/client-model-fixtures.cjs'}, set.gen(src));
}

if (process.argv[2] === '--write') {
  const name = process.argv[3], rev = process.argv[4] || null, set = SETS[name];
  assert.ok(set, 'name: ' + Object.keys(SETS).join(', '));
  const src = sourceAt(rev, set.file);
  assert.ok(src, 'no ' + set.file + (rev ? ' at ' + rev : ' in the working tree'));
  const commit = rev ? git(['rev-parse', rev]).trim() : 'working tree';
  fs.mkdirSync(DIR, {recursive: true});
  fs.writeFileSync(path.join(DIR, name + '.json'), JSON.stringify(build(name, src, commit)) + '\n');
  console.log('wrote', path.relative(ROOT, path.join(DIR, name + '.json')), 'from', set.file, '@', commit);
  process.exit(0);
}

let checked = 0;
for (const name of Object.keys(SETS)) {
  const f = path.join(DIR, name + '.json');
  assert.ok(fs.existsSync(f), 'missing fixture ' + path.relative(ROOT, f));
  const fx = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.strictEqual(fx.source.file, SETS[name].file);
  const tree = sourceAt(null, fx.source.file);
  let src = null, from;
  if (tree && sha(tree) === fx.source.sha256) { src = tree; from = 'working tree' }
  else {
    // the working tree has the learning loop, but not the code the fixture came from: the PHP model is unchecked against it
    assert.ok(!(tree && hasLoop(name, tree)), name + ': ' + fx.source.file + ' differs from the fixture\'s source (' + fx.source.commit +
      '); run node tests/client-model-fixtures.cjs --write ' + name + ' and the PHP test ClientModelFixtureTest');
    const c = /^[0-9a-f]{40}$/.test(fx.source.commit) ? sourceAt(fx.source.commit, fx.source.file) : null;
    if (c && sha(c) === fx.source.sha256) { src = c; from = 'commit ' + fx.source.commit.slice(0, 8) }
  }
  if (!src) { console.log('SKIPPED', name + ':', fx.source.file, 'of', fx.source.commit, 'is not available here'); continue }
  const again = build(name, src, fx.source.commit);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(again)), fx, name + ': the fixture is not what the real code gives');
  console.log('ok', name + ':', fx.runs.reduce((a, r) => a + r.steps.length, 0), 'steps match', fx.source.file, 'from', from);
  checked++;
}
console.log('ok: client-model fixtures (' + checked + ' of ' + Object.keys(SETS).length + ' checked against their source)');
