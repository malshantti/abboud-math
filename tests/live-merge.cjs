// Run: node tests/live-merge.cjs. What the admin publishes is laid over the site's lessons before any page reads them,
// and anything wrong with the published file leaves the site's own lessons as they are.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const R = require('../tools/review-registry.cjs');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const { hash, slots } = require('../live-merge.js');

// the same sums as LiveContent::hash (backend/tests/Feature/LiveContentTest.php reads files back with that one)
assert.equal(hash(''), '811c9dc59dc5811c-0');
assert.match(hash('الجَمْعُ 🌳'), /^[0-9a-f]{16}-11$/);
assert.deepEqual(slots(['a', 'new', 'b', 'c'], ['c', 'gone', 'b', 'a'], x => x), ['c', 'new', 'b', 'a'], 'a lesson the order does not name keeps its place');

/** The subject's page scripts in their order, up to les.js, with the published file as the server writes it. */
const dir = 'g4/math', SUBJECT = 'g4-math';
const html = read(dir + '/index.html'), scripts = [...html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g)].map(m => m[1]);
const at = f => scripts.indexOf(f);
assert.ok(at('content.js') >= 0 && at('../../live-merge.js') === at('content.js') + 1 && at('../../content-live/' + SUBJECT + '/current.js') === at('content.js') + 2, 'the published file comes right after content.js');
for (const f of ['core.js', 'qbank-ai.js', 'les.js', 'labdata.js', 'explore.js', 'std.js']) assert.ok(at(f) > at('content.js') + 2, f + ' reads the lessons after the merge');
const DATA = ['content.js', '../../live-merge.js', 'LIVE', 'mgen2.js', 'qbank-ai.js', 'labdata.js', '../../learner-index.js'];
const file = (data, sum, subject = SUBJECT) => { const t = JSON.stringify(data); return 'window.BUSTAN_LIVE&&BUSTAN_LIVE(' + JSON.stringify(subject) + ',7,"' + (sum || hash(t)) + '",' + JSON.stringify(t) + ');'; };
function page(live) {
  const w = { console, CFG: { grade: 4, subject: 'math' } }; w.window = w; vm.createContext(w);
  for (const f of DATA) {
    if (f !== 'LIVE') { vm.runInContext(read(path.posix.normalize(dir + '/' + f)), w, { filename: f }); continue; }
    if (live != null) try { vm.runInContext(live, w); } catch (e) { assert.equal(e.name, 'SyntaxError'); }
  }
  return w;
}
const view = w => JSON.stringify([w.UNITS, w.QBANK, w.LAB, w.BUSTAN_LESSONS.subjects]);
const plain = page(null), site = view(plain), copy = v => JSON.parse(JSON.stringify(v));
const all = copy(plain.UNITS.flatMap(u => u.les)), ids = w => copy(w.UNITS.map(u => [u.id, u.les.map(l => l.id)]));
const empty = { lessons: {}, order: {}, hidden: { units: [], lessons: [] } };
assert.ok(all.length >= 50 && plain.LAB.items.length > 10);

// nothing published, or a file that is not whole: the site as it is
const good = file({ ...empty, hidden: { units: ['U2'], lessons: ['U1L1'] } });
assert.notEqual(view(page(good)), site);
for (const [why, bad] of Object.entries({ 'an empty file': '', 'nothing changed': file(empty), 'cut in the middle': good.slice(0, good.length >> 1), 'cut at the end': good.slice(0, -3), 'one letter changed': good.replace('U1L1', 'U1L2'),
  'a wrong sum': file(empty, '0000000000000000-2'), 'another subject': file({ ...empty, hidden: { units: ['U2'], lessons: [] } }, null, 'g5-math'), 'not an object': file([1]), 'odd values': file({ lessons: 3, order: 'x', hidden: { units: 5 } }),
  'a page of the server in its place': '<!doctype html><title>404</title>', 'unknown ids': file({ lessons: { X: { data: { id: 'X' } } }, order: { units: ['X'], lessons: { X: ['Y'] } }, hidden: { units: ['X'], lessons: ['Y'] } }),
  'a whole part hidden': file({ ...empty, hidden: { units: plain.UNITS.filter(u => u.part === 2).map(u => u.id), lessons: [] } }) }))
  assert.equal(view(page(bad)), site, why);

// every lesson published as it is: the same site, letter for letter
const same = page(file({ ...empty, lessons: Object.fromEntries(all.map(l => [l.id, { data: l, ...(plain.QBANK[l.id] ? { qbank: plain.QBANK[l.id] } : {}) }])) }));
assert.equal(view(same), site);
assert.equal(same.BUSTAN_LIVE_STATE.lessons.length, all.length);

// every lesson edited; its page, its questions and the home page's list all show the edit
const edited = l => ({ ...copy(l), t: 'جديد ' + l.id, pts: ['فكرة'], extra: 1 }), bank = [{ q: 'س', o: ['أ', 'ب'], a: 0 }];
const w = page(file({ ...empty, lessons: Object.fromEntries(all.map(l => [l.id, { data: edited(l), qbank: bank }])) }));
assert.equal(JSON.stringify(w.UNITS.flatMap(u => u.les)), JSON.stringify(all.map(edited)));
assert.ok(all.every(l => JSON.stringify(w.QBANK[l.id]) === JSON.stringify(bank)));
assert.deepEqual(copy(w.BUSTAN_LESSONS.subjects[SUBJECT].l.map(r => r[1])), all.map(l => 'جديد ' + l.id));

// an edited lesson that lost something keeps its original; the others are still applied
const [a, b] = all, lose = (l, f) => { const x = copy(l); f(x); return { data: x }; };
for (const f of [x => delete x.pts, x => { x.pts = []; }, x => { x.pts = 'x'; }, x => { x.t = ' '; }, x => { x.id = 'U9L9'; }, x => { x.pg = null; }]) {
  const p = page(file({ ...empty, lessons: { [a.id]: lose(a, f), [b.id]: { data: edited(b) } } })), les = p.UNITS.flatMap(u => u.les);
  assert.equal(JSON.stringify(les[0]), JSON.stringify(a)); assert.equal(les[1].t, 'جديد ' + b.id);
  assert.deepEqual(copy(p.BUSTAN_LIVE_STATE.skipped), [a.id]);
}

// each lesson hidden on its own: gone from the units, the labs and the home page's list, and nothing else moves
for (const l of all) {
  const p = page(file({ ...empty, hidden: { units: [], lessons: [l.id] } }));
  assert.deepEqual(ids(p), ids(plain).map(([u, x]) => [u, x.filter(i => i !== l.id)]).filter(x => x[1].length), l.id);
  assert.ok(!JSON.stringify(p.LAB.items.map(i => i.les)).includes('"' + l.id + '"'), l.id + ' in the lab');
  assert.ok(p.LAB.items.every(i => !i.les || i.les.length), l.id + ': a lab with no lesson left');
  const d = p.BUSTAN_LESSONS.subjects[SUBJECT]; assert.deepEqual(copy(d.l.map(r => r[0])), all.map(x => x.id).filter(i => i !== l.id));
  assert.equal(JSON.stringify({ ...p.BUSTAN_LESSONS.subjects, [SUBJECT]: 0 }), JSON.stringify({ ...plain.BUSTAN_LESSONS.subjects, [SUBJECT]: 0 }), 'other subjects');
}
for (const u of plain.UNITS) assert.deepEqual(ids(page(file({ ...empty, hidden: { units: [u.id], lessons: [] } }))), ids(plain).filter(x => x[0] !== u.id), u.id);

// order: lessons turned around inside every unit, and the units of the first part
const first = plain.UNITS.filter(u => u.part === 1).map(u => u.id).reverse(), turned = Object.fromEntries(ids(plain).map(([u, l]) => [u, l.reverse()]));
const p = page(file({ ...empty, order: { units: first, lessons: turned } }));
assert.deepEqual(ids(p), [...first, ...plain.UNITS.filter(u => u.part !== 1).map(u => u.id)].map(u => [u, turned[u]]));
assert.deepEqual(copy(p.BUSTAN_LESSONS.subjects[SUBJECT].l.map(r => r[0])), ids(p).flatMap(x => x[1]));

// the home page: one file for all subjects, before or after the list is loaded
for (const late of [false, true]) {
  const h = { console }; h.window = h; vm.createContext(h);
  const run = f => vm.runInContext(read(f), h), t = JSON.stringify({ [SUBJECT]: { off: [a.id], titles: { [b.id]: 'عنوان' } }, 'g9-x': { off: ['q'] } });
  if (late) run('learner-index.js');
  run('live-merge.js'); vm.runInContext('BUSTAN_LIVE_INDEX("x",' + JSON.stringify(t) + ');BUSTAN_LIVE_INDEX("' + hash(t) + '",' + JSON.stringify(t) + ')', h);
  if (!late) run('learner-index.js');
  run('learner.js');
  const s = h.LEARNER.summarize(SUBJECT, JSON.stringify({ done: { [a.id]: 90, [all[2].id]: 90 } }));
  assert.deepEqual([s.done, s.total, s.nextLesson.id, s.nextLesson.title], [1, all.length - 1, b.id, 'عنوان']);
}

// lessons added in the panel are in the list of the home page: after the lesson they follow, in its unit or in a new one, counted and opened like the others
for (const late of [false, true]) {
  const h = { console }; h.window = h; vm.createContext(h);
  const rows = [['U1Lx1', 'مضاف', a.id, a.id, 'x'], ['Ux1Lx2', 'أول الجديدة', all.at(-1).id, null, 'وحدة جديدة'], ['Ux1Lx3', 'ثاني الجديدة', 'Ux1Lx2', null, 'وحدة جديدة'], [a.id, 'لا يتكرر', null, null, 'y']];
  const run = f => vm.runInContext(read(f), h), t = JSON.stringify({ [SUBJECT]: { add: rows, titles: { U1Lx1: 'بعنوانه' } } });
  if (late) run('learner-index.js');
  run('live-merge.js'); vm.runInContext('BUSTAN_LIVE_INDEX("' + hash(t) + '",' + JSON.stringify(t) + ')', h);
  if (!late) run('learner-index.js');
  run('learner.js');
  const d = h.BUSTAN_LESSONS.subjects[SUBJECT], was = plain.BUSTAN_LESSONS.subjects[SUBJECT];
  assert.deepEqual(copy(d.l.map(r => r[0])), [a.id, 'U1Lx1', ...all.slice(1).map(l => l.id), 'Ux1Lx2', 'Ux1Lx3']);
  assert.deepEqual([d.l[1][1], d.l[1][2], d.u.length, d.u.at(-1), d.l.at(-1)[2], d.l.at(-2)[2]], ['بعنوانه', was.l[0][2], was.u.length + 1, 'وحدة جديدة', was.u.length, was.u.length]);
  const s = h.LEARNER.summarize(SUBJECT, JSON.stringify({ done: { [a.id]: 90 } }));
  assert.deepEqual([s.done, s.total, s.nextLesson.id], [1, all.length + 3, 'U1Lx1']);
}

// ———— the offline worker of every subject (live-sw.js) ————
async function worker(dir) {
  const src = read(dir + '/sw.js'), scope = 'https://bustankids.com/' + dir + '/', url = 'https://bustankids.com/content-live/' + dir.replace('/', '-') + '/current.js';
  const stores = new Map(), listeners = {}; let answer, timers = [];
  const cache = n => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n), k = q => typeof q === 'string' ? new URL(q, scope).href : q.url; return { async match(q) { const r = m.get(k(q)); return r && r.clone(); }, async put(q, r) { m.set(k(q), r); }, async delete(q) { return m.delete(k(q)); }, async addAll() {} }; };
  const ctx = { self: { addEventListener: (t, f) => { listeners[t] = f; }, registration: { scope }, skipWaiting() {}, clients: { claim() {} } }, location: new URL(scope + 'sw.js'), URL, Response, Promise, console,
    caches: { open: async n => cache(n), keys: async () => [...stores.keys()], delete: async n => stores.delete(n) }, fetch: () => answer(),
    importScripts: (...files) => { for (const f of files) vm.runInContext(read(path.posix.normalize(dir + '/' + f.split('?')[0])), ctx); }, setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, clearTimeout() {} };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const ask = async (tick = false) => { timers = []; let r, rest = []; listeners.fetch({ request: { method: 'GET', url, mode: 'no-cors' }, respondWith(x) { r = x; }, waitUntil(x) { rest.push(x); } });
    if (tick) { await new Promise(s => setImmediate(s)); await new Promise(s => setImmediate(s)); assert.equal(timers.length, 1); timers[0][0](); }
    const res = await r; assert.equal(res.status, 200); assert.match(res.headers.get('content-type'), /javascript/); return { text: await res.text(), wait: timers[0] && timers[0][1], rest }; };
  const js = (t, status = 200, type = 'text/javascript') => async () => new Response(t, { status, headers: { 'Content-Type': type } });
  const down = async () => { throw new TypeError('Failed to fetch'); };
  answer = down; assert.equal((await ask()).text, '', 'offline before anything was published');
  answer = js('v1'); assert.equal((await ask()).text, 'v1');
  answer = js('v2'); assert.equal((await ask()).text, 'v2', 'a new release is seen on the next visit');
  answer = down; assert.equal((await ask()).text, 'v2', 'offline: the last one');
  answer = js('<html>', 200, 'text/html'); assert.equal((await ask()).text, 'v2', 'a page in its place is not taken');
  answer = js('no', 503); assert.equal((await ask()).text, 'v2');
  answer = async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('v3 cut')); c.error(new Error('cut')); } }), { headers: { 'Content-Type': 'text/javascript' } });
  assert.equal((await ask()).text, 'v2', 'half a file is not kept');
  let go; answer = () => new Promise(r => { go = () => js('v4')().then(r); });
  const slow = await ask(true); assert.equal(slow.text, 'v2', 'a slow network does not hold the page'); assert.ok(slow.wait <= 1200);
  go(); await Promise.all(slow.rest); answer = down; assert.equal((await ask()).text, 'v4', 'what came late is there next time');
  // a new version of the subject keeps it; then the folder is deleted
  let act; listeners.activate({ waitUntil(x) { act = x; } }); await act; assert.equal((await ask()).text, 'v4');
  answer = js('gone', 404, 'text/html'); assert.equal((await ask()).text, ''); answer = down; assert.equal((await ask()).text, '', 'deleted on the site: gone here too');
}
(async () => {
  const dirs = fs.readdirSync(root).filter(g => /^g\d+$/.test(g)).flatMap(g => fs.readdirSync(path.join(root, g)).filter(d => fs.existsSync(path.join(root, g, d, 'sw.js'))).map(d => g + '/' + d));
  assert.equal(dirs.length, 32); for (const d of dirs) await worker(d).catch(e => { e.message = d + ': ' + e.message; throw e; });
  console.log('live-merge: ' + all.length + ' lessons of ' + SUBJECT + ' merged, hidden, ordered and refused as they should; ' + dirs.length + ' offline workers OK');
})().catch(e => { console.error(e); process.exit(1); });
