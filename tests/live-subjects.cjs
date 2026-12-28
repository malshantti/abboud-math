// Run: node tests/live-subjects.cjs. The published file works for every subject, whatever shape its lessons have:
// each page loads it right after its last content file, lessons are the same rows the database holds,
// and hiding or ordering them leaves nothing pointing at a lesson that is gone.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const R = require('../tools/review-registry.cjs'), { hash } = require('../live-merge.js');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const snap = require('../tools/content-snapshot.cjs').build(root), index = vm.runInNewContext('var window={};' + read('learner-index.js') + ';window.BUSTAN_LESSONS');
const DATA = /^(content[\w-]*|data|illustrations|foundations|book-activities|book-skills|skill-drills|practice|bank)\.js$/, REVIEW = /تمارين عامة/;
const J = JSON.stringify, copy = v => JSON.parse(J(v)), same = (a, b, why) => assert.deepEqual(copy(a), copy(b), why); // the pages run in their own realm
let edits = 0, hides = 0, adds = 0;
const MADE = /(?:^|[UL-])x\d+/; // MadeLessons::ID

for (const s of snap.subjects) {
  const key = s.key, dir = key.replace('-', '/'), html = read(dir + '/index.html');
  // ———— the page ————
  const tags = [...html.matchAll(/<script\b[^>]*\bsrc="([^"?#]+)[^>]*>/g)], srcs = tags.map(m => m[1]), m = srcs.indexOf('../../live-merge.js');
  const last = srcs.reduce((n, f, i) => DATA.test(f) ? i : n, -1);
  assert.ok(m === last + 1 && srcs[m + 1] === '../../content-live/' + key + '/current.js', key + ': the published file comes right after the last content file');
  assert.equal(new Set(tags.slice(last, m + 2).map(t => /\bdefer\b/.test(t[0]))).size, 1, key + ': the same defer as the content, so they run in this order');
  assert.ok(srcs.slice(m + 2).some(f => /(?:^|\/)(?:les|early|g3|app|ar|sc)\.js$/.test(f)), key + ': the lesson pages come after it');
  // everything the snapshot loads (data, generators, audio lists), up to the merge, as the page does
  const before = [...new Set(srcs.slice(0, m))].filter(f => !f.includes('/')), files = before.filter(f => DATA.test(f) || R.attachFiles(root, dir).includes(f) || /^audio[\w-]*\.js$/.test(f));
  const load = live => {
    const { g, errors } = R.loadSubject(root, dir, [...files, '../../live-merge.js']); same(errors, [], key);
    g.BUSTAN_LESSONS = copy(index);
    if (live) { const t = J({ lessons: {}, order: {}, hidden: { units: [], lessons: [] }, ...live }); vm.runInContext('BUSTAN_LIVE(' + J(key) + ',3,"' + hash(t) + '",' + J(t) + ')', g); }
    return g;
  };
  const rows = g => R.enumerate(g).items.map(i => [String(i.id), i.unit ? String(i.unit.id) : null, J(i.payload)]);
  const plain = load(), site = rows(plain), db = snap.lessons.filter(l => l.subject === key), dbUnits = snap.units.filter(u => u.subject === key);
  // ———— the same rows as the database ————
  same(site, db.map(l => [l.id, l.unit, l.payload]), key + ': the page has the lessons the database has');
  const free = l => { const p = JSON.parse(l.payload); return !!(p.mergedInto || (p.item && REVIEW.test(p.item.title))); };
  const real = db.filter(l => l.unit && !free(l)), freeIds = new Set(db.filter(free).map(l => l.id));
  same(index.subjects[key].l.map(r => r[0]), real.map(l => l.id), key + ': the home page counts the same lessons');

  // published as they are: the same page
  const view = g => J([R.enumerate(g).items, g.CONTENT, g.EN_CONTENT, g.ENC && Object.keys(g.ENC.byId), g.G1_COURSE, g.G3, g.CURR, g.UNITS]);
  const as = load({ lessons: Object.fromEntries(db.map(l => [l.id, { data: JSON.parse(l.payload) }])) });
  assert.equal(view(as), view(plain), key); same([as.BUSTAN_LIVE_STATE.lessons.length, copy(as.BUSTAN_LIVE_STATE.skipped)], [db.length, []], key);

  // every lesson edited, its foundations too
  const edit = l => { const d = JSON.parse(l.payload), put = o => { if (o && typeof o === 'object') { if (typeof o.t === 'string') o.t = 'جديد ' + l.id; if (typeof o.title === 'string') o.title = 'جديد ' + l.id; o.extra = [1]; } }; 'id' in d ? put(d) : Object.values(d).forEach(put); return d; };
  const want = Object.fromEntries(db.filter(l => !freeIds.has(l.id)).map(l => [l.id, edit(l)]));
  const e = load({ lessons: Object.fromEntries(Object.entries(want).map(([id, data]) => [id, { data }])) });
  same(copy(e.BUSTAN_LIVE_STATE.skipped), [], key);
  for (const [id, , p] of rows(e)) if (want[id]) { assert.equal(p, J(want[id]), key + '/' + id); edits++; }
  const sections = s.shape === 'UNITS' && 'section' in JSON.parse(real[0].payload);
  same(e.BUSTAN_LESSONS.subjects[key].l.map(r => r[1]), sections ? index.subjects[key].l.map(r => r[1]) : real.map(l => 'جديد ' + l.id), key);
  // a half of a lesson that lost a field keeps the original
  const one = real.find(l => !('id' in JSON.parse(l.payload)));
  if (one) { const d = JSON.parse(one.payload), k = Object.keys(d).find(x => d[x] && typeof d[x] === 'object'); delete d[k][Object.keys(d[k])[0]];
    const b = load({ lessons: { [one.id]: { data: d } } }); assert.equal(view(b), view(plain), key); same(copy(b.BUSTAN_LIVE_STATE.skipped), [one.id], key); }

  // ———— hidden ————
  const units = dbUnits.filter(u => real.some(l => l.unit === u.id)), ls = u => real.filter(l => l.unit === u.id), partOf = {};
  { let p = null; for (const u of units) { p = s.shape === 'G3' ? u.part || p : u.part; partOf[u.id] = p; } }
  const parts = [...new Set(Object.values(partOf))], inPart = p => units.filter(u => partOf[u.id] === p);
  const hide = (what, hu, hl) => {
    const g = load({ hidden: { units: hu, lessons: hl } }), off = new Set(real.filter(l => hu.includes(l.unit) || hl.includes(l.id)).map(l => l.id)), seen = rows(g);
    const gone = u => ls(u).every(l => off.has(l.id)), left = db.filter(l => !off.has(l.id) && !(l.unit && freeIds.has(l.id) && gone(units.find(u => u.id === l.unit))));
    same(seen.map(r => r[0]), left.map(l => l.id), key + ' ' + what); hides++;
    same(copy(g.BUSTAN_LIVE_STATE.off).sort(), [...off].sort(), key + ' ' + what);
    const names = g.BUSTAN_LIVE_STATE.names; for (const l of db) if (!left.includes(l)) assert.ok(l.id in names, key + '/' + l.id + ' is still known by name');
    for (const l of left) assert.ok(!(l.id in names));
    same(g.BUSTAN_LESSONS.subjects[key].l.map(r => r[0]), real.filter(l => !off.has(l.id)).map(l => l.id), key + ' ' + what);
    assert.ok(R.enumerate(g).items.every(i => !i.unit || i.unit.id !== null));
    if (g.ENC) assert.ok(g.ENC.units.every(u => g.ENC.byId[u.id] === u) && [...off].every(id => !(id in g.ENC.byId)), key);
    if (g.CURR) for (const x of [...g.CURR.prerequisites, ...g.CURR.semesters.flatMap(s => s.units.flatMap(u => u.lessons))]) for (const f of ['prerequisites', 'needed_by_lessons']) for (const id of x[f] || []) assert.ok(!off.has(id), key + '/' + x.id + ' leads to a hidden lesson');
    if (g.G3) { let p = null; for (const u of g.G3.units) { assert.equal(u.part || null, partOf[u.id] === p ? null : partOf[u.id], key + ' ' + what + ': the heading of the part'); p = partOf[u.id]; } }
    if (sections) for (const u of g.UNITS) { const r = db.find(l => l.id === u.id + ':read'); if (r && !u.sec.read) assert.equal(u.name, JSON.parse(r.payload).section.t); }
    return g;
  };
  const many = units.filter(u => ls(u).length > 1);
  if (many.length) hide('the first lesson of every unit', [], many.map(u => ls(u)[0].id));
  for (const p of parts) if (inPart(p).length > 1) {
    hide('the first unit of a part', [inPart(p)[0].id], []);
    hide('all but the last unit', inPart(p).slice(0, -1).map(u => u.id), []);
    hide('all lessons of a unit, one by one', [], ls(inPart(p)[1]).map(l => l.id));
  }
  // a whole part is never emptied
  assert.equal(view(load({ hidden: { units: inPart(parts[0]).map(u => u.id), lessons: [] } })), view(plain), key);

  // ———— order: units turned around inside every part, lessons inside every unit (sections of a unit have a fixed order) ————
  const uo = parts.flatMap(p => inPart(p).map(u => u.id).reverse()), lo = Object.fromEntries(units.map(u => [u.id, ls(u).map(l => l.id).reverse()]));
  const o = load({ order: { units: uo, lessons: lo } }), got = rows(o).filter(r => r[1] && !freeIds.has(r[0])).map(r => r[0]);
  same(got, uo.flatMap(u => sections ? [...lo[u]].reverse() : lo[u]), key + ': order');
  same(o.BUSTAN_LESSONS.subjects[key].l.map(r => r[0]), got, key + ': order on the home page');
  same(rows(o).map(r => r[2]).sort(), site.map(r => r[2]).sort(), key + ': nothing else changes');
  if (o.G3) { let p = null; for (const u of o.G3.units) { assert.equal(u.part || null, partOf[u.id] === p ? null : partOf[u.id], key); p = partOf[u.id]; } }

  // ———— added in the panel: a lesson in a unit that is there, and a new unit in every part (their data: a lesson of the site under another id) ————
  assert.ok(![...db, ...dbUnits].some(x => MADE.test(x.id)), key + ': no lesson or unit of the site has the id of an added one');
  const model = id => { const l = real.find(l => l.id === id), d = JSON.parse(l.payload); delete d.listen; return as => { const c = copy(d); if ('id' in c) c.id = as; for (const h of ['item', 'unit']) if (c[h]) c[h].id = as; return c; }; };
  const whole = s.shape === 'ENC', home = r => r[1], u0 = units[0], got0 = ls(u0)[0].id;
  const shape = (unit, n) => whole ? unit : sections ? unit + ':read' : s.shape === 'CURR' ? partOf[u0.id] + '-1-x' + n : s.shape === 'UNITS' ? unit + 'Lx' + n : 'x' + n;
  const added = { units: parts.map((p, i) => ({ id: (sections ? 'P' + p : '') + (s.shape === 'G1_COURSE' || s.shape === 'G3' ? 'ux' : 'Ux') + (i + 1), title: 'وحدة جديدة ' + i, part: p == null ? '' : String(p) })), lessons: {} }, data = {}, build = model(sections ? real.find(l => l.id.endsWith(':read')).id : got0);
  const put = (unit, n) => { const id = shape(unit, n); added.lessons[id] = unit; data[id] = { data: build(id), ...(whole || sections ? {} : { qbank: [{ q: 'س', o: ['أ', 'ب'], a: 1, ex: 'شرح' }] }) }; return id; };
  const inUnit = whole || sections ? null : put(u0.id, 1), inNew = added.units.map((u, i) => put(u.id, i + 2));
  const g = load({ lessons: data, added }), after = rows(g);
  same(copy(g.BUSTAN_LIVE_STATE.skipped), [], key); same([...g.BUSTAN_LIVE_STATE.added].sort(), Object.keys(data).sort(), key);
  const at = []; for (const u of units) { at.push(...ls(u).map(l => l.id)); if (u === u0 && inUnit) at.push(inUnit); const p = partOf[u.id]; if (inPart(p).at(-1) === u) at.push(inNew[parts.indexOf(p)]); }
  same(after.filter(r => r[1] && !freeIds.has(r[0])).map(r => r[0]), at, key + ': where added lessons go');
  same(after.filter(r => !MADE.test(r[0])), site, key + ": the site's own lessons are as they were");
  for (const [id, , p] of after) if (MADE.test(id)) { assert.equal(p, J(data[id].data), key + '/' + id); adds++; }
  const list = g.BUSTAN_LESSONS.subjects[key]; same(list.l.map(r => r[0]), at, key + ': the home page');
  for (const u of added.units) { const r = list.l.find(r => added.lessons[r[0]] === u.id); assert.equal(list.u[r[2]], whole ? home(r) : u.title, key + ': the name of the new unit'); }
  if (inUnit) assert.equal(list.l.find(r => r[0] === inUnit)[2], list.l[0][2]);
  if (g.G3) { let p = null; for (const u of g.G3.units) { const q = u.made ? parts[added.units.findIndex(x => x.id === u.id)] : partOf[u.id]; assert.equal(u.part || null, q === p ? null : q, key + ': the heading of the part'); p = q; } }
  if (g.CURR) { vm.runInContext('GEN={}', g); const it = g.GEN[inUnit](); assert.equal(it.steps[0].a, 'ب'); same(it.steps[0].choices.filter(c => c.ok).map(c => c.t), ['ب'], key); }
  // hidden, or its unit is gone from the site, or its data is not a lesson: the rest is as it was
  const less = load({ lessons: data, added, hidden: { units: added.units.map(u => u.id), lessons: inUnit ? [inUnit] : [] } }); same(rows(less), site, key + ': added and hidden');
  same(less.BUSTAN_LESSONS.subjects[key].l, index.subjects[key].l, key);
  for (const bad of [{ units: added.units.map(u => ({ ...u, part: 'zz' })), lessons: Object.fromEntries(inNew.map((id, i) => [id, added.units[i].id])) }, { units: 5, lessons: { x9: 'nowhere' } }, { units: [], lessons: whole || sections ? { [inNew[0]]: u0.id } : { [inNew[0]]: 'x' } }, { units: [], lessons: sections ? { [got0]: u0.id, [u0.id + ':zz']: u0.id } : {} }, 'x'])
    assert.equal(view(load({ lessons: data, added: bad })), view(plain), key + ': added data that does not fit');

  // ———— a child's saved progress survives a hidden lesson (grades 1 and 2 keep only the ids they know) ————
  if (s.shape === 'G1_COURSE') {
    const w = { console }; w.window = w; vm.runInNewContext(read(dir.split('/')[0] + '/shared/early.js'), w); const N = w.G1_PROGRESS.normalize, hidden = hide('one lesson', [], [ls(many[0])[0].id]), src = read(dir.split('/')[0] + '/shared/early.js');
    const ids = src.match(/ids=(\[\.\.\.lessons\.map[^;]*\]);/)[1], id = ls(many[0])[0].id;
    const newer = N({ version: 1, completed: { x3: { at: '2026-10-18T10:00:00Z', attempts: 2 }, y3: { at: '2026-10-18T10:00:00Z', attempts: 2 } }, last: 'x3' }, []);
    same([Object.keys(newer.completed), newer.last], [['x3'], 'x3'], key + ': progress of an added lesson is kept where the page does not have it');
    const all = vm.runInNewContext(ids, { window: hidden, lessons: R.enumerate(hidden).items, merged: {}, Object });
    assert.ok(all.includes(id), key);
    const kept = N({ version: 1, completed: { [id]: { at: '2026-10-18T10:00:00Z', attempts: 2 } }, last: id }, all);
    assert.ok(kept.completed[id] && kept.last === id, key + ': progress of a hidden lesson is kept');
  }
}
console.log('live-subjects: ' + snap.subjects.length + ' subjects, ' + snap.lessons.length + ' lessons the same as the database, ' + edits + ' edited, ' + adds + ' added, ' + hides + ' ways of hiding');
