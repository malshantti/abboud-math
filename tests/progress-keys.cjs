// Run: node tests/progress-keys.cjs. Three lists name the progress keys and must agree:
//   catalog.js       every active subject saves under one key (g8 math: abboud_math_v1, else bustan_g{g}_{s}_v1)
//   profiles.js      PER (per student, backed up, synced) and PROGRESS (per-student progress, never wiped by a null)
//   backend Ar.php   SYNC_KEYS (what the sync API accepts; anything else comes back as rejected)
// A key missing from one of them is lost on a profile switch, not backed up, or refused by the server.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };

// catalog.js
const cctx = {}; cctx.window = cctx; vm.createContext(cctx);
vm.runInContext(fs.readFileSync(path.join(root, 'catalog.js'), 'utf8'), cctx);
const active = cctx.CATALOG.entries.filter(e => e.status === 'active');
ok(active.length >= 32, 'catalog lists the active subjects');
const keyOf = e => (e.grade === 8 && e.subject === 'math' ? 'abboud_math_v1' : `bustan_g${e.grade}_${e.subject}_v1`);
const catalog = active.map(keyOf);

// profiles.js (evaluated, not parsed by regex)
const src = fs.readFileSync(path.join(root, 'profiles.js'), 'utf8');
const store = new Map(); let tail = Promise.resolve();
const ls = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), locks: { request(n, fn) { const p = tail.then(fn, fn); tail = p.catch(() => {}); return p; } } };
const pctx = { localStorage: ls, navigator: { locks: ls.locks }, crypto: require('node:crypto').webcrypto, console, Date, TextEncoder, Uint8Array, URL, setTimeout, clearTimeout, addEventListener() {} };
pctx.window = pctx; vm.runInNewContext(src, pctx);
const PER = Array.from(pctx.PROFILES.PER);
const progressLine = src.match(/const PROGRESS=\[\.\.\.PER\.slice\(0,(\d+)\),([^\]]*)\]/);
ok(progressLine, 'profiles.js PROGRESS has its known form');
const PROGRESS = [...PER.slice(0, +progressLine[1]), ...[...progressLine[2].matchAll(/'([^']+)'/g)].map(m => m[1])];

// Ar::SYNC_KEYS
const php = fs.readFileSync(path.join(root, 'backend/app/Support/Ar.php'), 'utf8');
const sm = php.match(/public const SYNC_KEYS = \[([^\]]+)\]/);
ok(sm, 'Ar.php defines SYNC_KEYS');
const SYNC = [...sm[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

const dup = a => a.filter((k, i) => a.indexOf(k) !== i);
assert.deepEqual(dup(PER), [], 'PER has no duplicates'); checks++;
assert.deepEqual(dup(SYNC), [], 'SYNC_KEYS has no duplicates'); checks++;
assert.deepEqual([...SYNC].sort(), [...PER].sort(), 'Ar::SYNC_KEYS is exactly profiles.js PER (missing on server: ' + PER.filter(k => !SYNC.includes(k)) + '; extra on server: ' + SYNC.filter(k => !PER.includes(k)) + ')'); checks++;
for (const k of PROGRESS) ok(PER.includes(k), 'PROGRESS key ' + k + ' is in PER');
for (const k of catalog) {
  ok(PER.includes(k), k + ' (catalog) is in profiles.js PER');
  ok(PROGRESS.includes(k), k + ' (catalog) is in profiles.js PROGRESS');
  ok(SYNC.includes(k), k + ' (catalog) is in Ar::SYNC_KEYS');
}
// the per-student results outside the subject folders, and the learning journal (shared contract)
for (const k of ['bk_mostawa_v1', 'g8exam:u1u2:v1:last', 'bustan_journal_v1']) {
  ok(PER.includes(k) && PROGRESS.includes(k) && SYNC.includes(k), k + ' is per student, progress and synced');
}
ok(!PER.includes('bustan_device_v1'), 'the device id stays on the device');
ok(!PER.includes('g8exam:u1u2:v1'), 'the in-progress exam stays on the device');
// every catalog key also has a merge or a lesson total on the server side
const totals = php.match(/LESSON_TOTALS = \[([^\]]+)\]/)[1];
for (const k of catalog) ok(totals.includes("'" + k + "'"), k + ' has a lesson total');
console.log('progress-keys: ' + checks + ' checks passed');
