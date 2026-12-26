// Run: node tests/learner-journal.cjs
// The learner journal (bustan_journal_v1, shared contract with the sync team) and the engine-agnostic completion detector.
// Pure checks always run; the detector checks need jsdom (skipped with a note when it is not installed).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const ok = (v, m) => { assert.ok(v, m); checks++; };
const J = require(path.join(root, 'journal.js'));

// ---------- pure contract ----------
const at = (s, h = 12) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
{
  const j = J.blank();
  ok(J.add(j, { type: 'lesson_complete', subject: 'g7-math', lesson: 'U1L1', score: 95, stars: 3 }, 'devA0001', at('2026-12-15')), 'first completion added');
  eq(J.add(j, { type: 'lesson_complete', subject: 'g7-math', lesson: 'U1L1', score: 95, stars: 3 }, 'devA0001', at('2026-12-15') + 60e3), false, 'same lesson within ten minutes is not counted twice');
  ok(J.add(j, { type: 'lesson_complete', subject: 'g7-math', lesson: 'U1L2', stars: 2 }, 'devA0001', at('2026-12-15') + 60e3), 'another lesson counts');
  eq(J.add(j, { type: 'bogus', subject: 'g7-math' }, 'devA0001', at('2026-12-15')), false, 'unknown type rejected');
  eq(J.add(j, { type: 'lesson_complete' }, 'devA0001', at('2026-12-15')), false, 'subject required');
  eq(j.days['2026-12-15'].devA0001, { stars: 5, lessons: 2, answers: 0, subjects: ['g7-math'] }, 'device counters');
  // A second device writes only its own entry; totals sum devices.
  const k = J.normalize(JSON.stringify(j));
  J.add(k, { type: 'lesson_complete', subject: 'g7-arabic', lesson: 'U1L1', stars: 1 }, 'devB0002', at('2026-12-15', 18));
  eq(Object.keys(k.days['2026-12-15']).sort(), ['devA0001', 'devB0002'], 'two devices, two entries');
  eq(k.days['2026-12-15'].devA0001, j.days['2026-12-15'].devA0001, 'device B leaves device A untouched');
  eq(J.totals(k), { stars: 6, lessons: 3, answers: 0 }, 'totals sum over devices');
}
// Streak: consecutive local days ending today or yesterday, lessons summed over devices.
{
  const j = J.blank();
  const day = (d, dev, n) => { (j.days[d] = j.days[d] || {})[dev] = { stars: 0, lessons: n, answers: 3, subjects: [] }; };
  day('2026-12-12', 'a', 1); day('2026-12-13', 'b', 2); day('2026-12-14', 'a', 0); day('2026-12-14', 'b', 1); day('2026-12-15', 'a', 1);
  eq(J.streak(j, '2026-12-15'), 4, 'four days across two devices (a day counts if any device did a lesson)');
  eq(J.streak(j, '2026-12-16'), 4, 'ending yesterday still counts');
  eq(J.streak(j, '2026-12-17'), 0, 'a missed day breaks the streak');
  day('2026-12-11', 'a', 0);
  eq(J.streak(j, '2026-12-15'), 4, 'a day with answers but no lessons does not extend it');
  // Month and year boundaries use local calendar days.
  const y = J.blank(); ['2026-12-30', '2026-12-31', '2027-01-01'].forEach(d => { y.days[d] = { a: { stars: 0, lessons: 1, answers: 0, subjects: [] } }; });
  eq(J.streak(y, '2027-01-01'), 3, 'streak crosses the year boundary');
  eq(J.prevDay('2026-03-01'), '2026-02-28', 'previous day across months');
  eq(J.dayOf(new Date(2026, 0, 5, 23, 59).getTime()), '2026-01-05', 'local date, zero padded');
}
// 300-event cap keeps the newest by t.
{
  const j = J.blank(), t0 = at('2026-12-01');
  for (let i = 0; i < 320; i++) J.add(j, { type: 'quiz_result', subject: 'g8-math', lesson: 'S1-1-' + i, score: 50, t: t0 + (319 - i) * 1000 }, 'devA0001', t0);
  eq(j.events.length, 300, 'capped at 300');
  eq(j.events[0].t, t0 + 20 * 1000, 'oldest twenty dropped');
  ok(j.events.every((e, i, a) => !i || a[i - 1].t <= e.t), 'sorted by t');
  eq(J.normalize(JSON.stringify(j)).events.length, 300, 'normalize keeps the cap');
}
// normalize is tolerant and keeps unknown fields.
{
  eq(J.normalize('{oops'), J.blank(), 'corrupted JSON gives an empty journal');
  eq(J.normalize(null), J.blank(), 'null');
  const n = J.normalize({ version: 1, future: { x: 1 }, days: { '2026-12-15': { a: { stars: '2', lessons: -1, subjects: ['g1-math', 3] } }, bad: { a: {} } }, events: [{ t: 'x' }, { t: 5, type: 'lesson_open', subject: 'g1-math' }], last: { subject: 'g1-math', lesson: 'm-1-1', href: '/g1/math/#/home', t: 9 } });
  eq(n.days, { '2026-12-15': { a: { stars: 2, lessons: 0, answers: 0, subjects: ['g1-math'] } } }, 'bad counters cleaned, bad dates dropped');
  eq(n.events.length, 1, 'bad events dropped');
  eq(n.future, { x: 1 }, 'unknown fields kept');
  eq(n.last.lesson, 'm-1-1', 'last kept');
}
// Static wiring: the writer announces saves, shell.js loads the learner layer, legacy engines emit bustan:learn.
ok(/bustan:progress-saved/.test(read('profiles.js')), 'PROFILES.writer dispatches bustan:progress-saved');
ok(/'bustan_journal_v1'/.test(read('profiles.js').match(/const PER=\[[^\]]*\]/)[0]), 'journal key registered per child (team B, merged)');
ok(/restored\(\[\.\.\.changes\.keys\(\)\],opt\)/.test(read('profiles.js')) && /bustan:progress-restored/.test(read('profiles.js')), 'PROFILES.restore announces what it wrote');
// Pure: lesson_complete is fuzzy-deduped (ten minutes); a quiz retake is a new event unless it is the same (t,dev,type,subject,lesson).
{
  const j = J.blank(), t = at('2026-12-15');
  ok(J.add(j, { type: 'quiz_result', subject: 'g7-math', lesson: 'U1L1', score: 40, t }, 'devA0001', t), 'first quiz');
  ok(J.add(j, { type: 'quiz_result', subject: 'g7-math', lesson: 'U1L1', score: 80, t: t + 120e3 }, 'devA0001', t), 'retake two minutes later is recorded (P2-7)');
  eq(J.add(j, { type: 'quiz_result', subject: 'g7-math', lesson: 'U1L1', score: 80, t: t + 120e3 }, 'devA0001', t), false, 'the exact same event is not');
}
ok(/\['learner-index\.js','learner\.js','journal\.js'\]/.test(read('shell.js')), 'shell.js loads the learner layer in order');
for (const f of ['g3/shared/core.js', 'g6/arabic/core.js', 'g6/science/core.js', 'g8/arabic/core.js', 'g8/science/core.js']) ok(/bustan:learn',\{detail:\{type:'quiz_result'/.test(read(f)), f + ' emits quiz_result');
for (const f of ['g1/shared/early.js', 'g2/shared/early.js']) ok(/bustan:learn',\{detail:\{type:'lesson_complete'/.test(read(f)), f + ' emits lesson_complete');
for (const f of ['g4/math/core.js', 'g5/math/core.js', 'g7/math/core.js']) ok(!/bustan:learn/.test(read(f)), f + ' is untouched (migrating to the shared engine)');
ok(!/bustan:learn/.test(read('assets/engine/engine.js')), 'assets/engine is untouched');

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('learner-journal: ' + checks + ' checks passed (jsdom not installed; detector test skipped)'); process.exit(0); }

// ---------- detector in a subject page (jsdom) ----------
const scripts = ['profiles.js', 'learner-index.js', 'learner.js', 'journal.js'].map(read);
const KEY = 'bustan_g7_math_v1', JK = 'bustan_journal_v1';
function page(opts = {}) {
  const dom = new jsdom.JSDOM('<!doctype html><html><head></head><body><div id="app"></div></body></html>', { url: opts.url || 'https://bustankids.com/g7/math/' + (opts.hash || ''), runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  if (opts.local) for (const [k, v] of Object.entries(opts.local)) w.localStorage.setItem(k, v);
  if (opts.session) for (const [k, v] of Object.entries(opts.session)) w.sessionStorage.setItem(k, v);
  w.eval(scripts[0]);
  scripts.slice(1).forEach(s => w.eval(s));
  return w;
}
const profileLS = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: JSON.stringify({ id: 'pA', t: 1 }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const lessonsToday = (j, w) => { const d = j.days[w.JOURNAL.dayOf(Date.now())] || {}; return Object.values(d).reduce((a, c) => a + c.lessons, 0); };

(async () => {
  // 1. A child finishes a lesson: the engine saves through PROFILES.writer; the detector records it once.
  let w = page({ local: profileLS });
  await wait(150);
  ok(w.sessionStorage.getItem('bustan_ln_snap'), 'snapshot taken on load');
  eq(w.localStorage.getItem('bustan_p_pA__' + JK), null, 'nothing recorded on load');
  const save = w.PROFILES.writer(KEY);
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await save(JSON.stringify({ xp: 30, done: { U1L1: 90 }, log: [{ t: Date.now(), k: 'U1L1', n: 'x', pc: 90 }] }));
  await wait(200);
  let j = JSON.parse(w.localStorage.getItem('bustan_p_pA__' + JK));
  eq(j.events.map(e => [e.type, e.subject, e.lesson, e.score, e.stars]), [['lesson_complete', 'g7-math', 'U1L1', 90, 3]], 'lesson_complete recorded by the detector');
  eq(lessonsToday(j, w), 1, 'today counter bumped');
  ok(/^[a-z0-9]{8}$/.test(w.localStorage.getItem('bustan_device_v1')) && j.events[0].dev === w.localStorage.getItem('bustan_device_v1'), 'device id created once and used');
  eq(w.localStorage.getItem(JK), w.localStorage.getItem('bustan_p_pA__' + JK), 'working copy mirrors the child slot');
  // 2. The explicit event for the same lesson does not double count; a quiz retake of a mastered lesson is not a new completion.
  w.dispatchEvent(new w.CustomEvent('bustan:learn', { detail: { type: 'lesson_complete', subject: 'g7-math', lesson: 'U1L1', score: 90, stars: 3 } }));
  await save(JSON.stringify({ xp: 60, done: { U1L1: 100 }, log: [{ t: Date.now(), k: 'U1L1', n: 'x', pc: 100 }] }));
  await wait(200);
  j = JSON.parse(w.localStorage.getItem('bustan_p_pA__' + JK));
  eq(lessonsToday(j, w), 1, 'no double count when the explicit event and the detector both fire');
  // 3. Explicit event first, then the save: still one.
  w.dispatchEvent(new w.CustomEvent('bustan:learn', { detail: { type: 'lesson_complete', subject: 'g7-math', lesson: 'U1L2', score: 80 } }));
  await wait(50);
  await save(JSON.stringify({ xp: 90, done: { U1L1: 100, U1L2: 80 }, log: [{ t: Date.now(), k: 'U1L2', n: 'x', pc: 80 }] }));
  await wait(200);
  j = JSON.parse(w.localStorage.getItem('bustan_p_pA__' + JK));
  eq([lessonsToday(j, w), j.events.filter(e => e.lesson === 'U1L2').length, j.events.find(e => e.lesson === 'U1L2').stars], [2, 1, 2], 'explicit then detector: one event, stars from the score');
  // 4. Opening a lesson route updates last (no event).
  w.location.hash = '#/u/U1L3';
  await wait(200);
  j = JSON.parse(w.localStorage.getItem('bustan_p_pA__' + JK));
  eq([j.last.subject, j.last.lesson, j.last.href], ['g7-math', 'U1L3', '/g7/math/#/u/U1L3'], 'last lesson tracked from the route');
  const snap = w.sessionStorage.getItem('bustan_ln_snap'), local = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); local[k] = w.localStorage.getItem(k); }
  w.close();

  // 5. Progress that arrives without the child acting in this tab (e.g. a sync pull, then reload) is not a lesson done here.
  const pulled = Object.assign({}, local, { ['bustan_p_pA__' + KEY]: JSON.stringify({ done: { U1L1: 100, U1L2: 80, U1L3: 95, U1L4: 90 }, log: [{ t: Date.now() - 3600e3, k: 'U1L4', pc: 90 }] }) });
  pulled[KEY] = pulled['bustan_p_pA__' + KEY];
  w = page({ local: pulled, session: { bustan_ln_snap: snap } });
  await wait(200);
  j = JSON.parse(w.localStorage.getItem('bustan_p_pA__' + JK));
  eq(lessonsToday(j, w), 2, 'pulled progress is not counted on this device');
  w.close();

  // 6. Guest page (no child profile): the plain key is used.
  w = page({});
  await wait(150);
  w.document.body.dispatchEvent(new w.Event('keydown', { bubbles: true }));
  w.localStorage.setItem(KEY, JSON.stringify({ done: { U1L1: 100 }, log: [{ t: Date.now(), k: 'U1L1' }] }));
  w.dispatchEvent(new w.Event('hashchange'));
  await wait(200);
  eq(JSON.parse(w.localStorage.getItem(JK)).events.length, 1, 'guest journal in the plain key');
  w.close();

  // 7. The key is registered in PER (team B): the code goes through readProgress/writer.
  const reg = Object.assign({}, profileLS, { ['bustan_p_pA__' + JK]: JSON.stringify(J.blank()), [JK]: JSON.stringify(J.blank()) });
  w = page({ local: reg });
  await wait(150);
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await w.PROFILES.writer(KEY)(JSON.stringify({ done: { U1L1: 100 }, log: [{ t: Date.now(), k: 'U1L1' }] }));
  await wait(250);
  j = JSON.parse(w.PROFILES.readProgress(JK));
  eq(j.events.length, 1, 'registered key: recorded through the per-child writer');
  eq(w.localStorage.getItem('bustan_p_pA__' + JK), w.localStorage.getItem(JK), 'registered key: slot and working copy agree');
  w.close();

  // 8. Explicit quiz_result from a legacy engine triggers the detector even without a writer save event.
  w = page({ local: profileLS, hash: '#/home' });
  await wait(150);
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  w.localStorage.setItem('bustan_p_pA__' + KEY, JSON.stringify({ done: { U1L5: 70 }, log: [{ t: Date.now(), k: 'U1L5' }] }));
  w.dispatchEvent(new w.CustomEvent('bustan:learn', { detail: { type: 'quiz_result', subject: 'g7-math', lesson: 'U1L5', score: 70 } }));
  await wait(250);
  j = JSON.parse(w.localStorage.getItem('bustan_p_pA__' + JK));
  eq(j.events.map(e => e.type).sort(), ['lesson_complete', 'quiz_result'], 'quiz_result kept, and the newly mastered lesson completed');
  w.close();

  // ---------- round 2 ----------
  const restoreSync = (w, data) => w.PROFILES.restore({ app: 'bustan-backup-v1', profiles: [w.PROFILES.find('pA')], data: { pA: data } }, { sync: true });
  const jOf = w => JSON.parse(w.localStorage.getItem('bustan_p_pA__' + JK) || 'null');
  const blobDone = (ids, age = 0) => JSON.stringify({ done: Object.fromEntries(ids.map(i => [i, 95])), log: ids.map(i => ({ t: Date.now() - age, k: i, pc: 95 })) });
  // P0-1 (a): the child is active here; sync pulls a lesson finished 10 minutes ago on the phone; then any check runs. Nothing is recorded.
  w = page({ local: profileLS, hash: '#/home' });
  await wait(150);
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await restoreSync(w, { [KEY]: blobDone(['U1L1'], 10 * 60e3) });
  w.location.hash = '#/u/U1L2'; await wait(200);
  w.dispatchEvent(new w.CustomEvent('bustan:progress-saved', { detail: { key: KEY } })); await wait(200);
  j = jOf(w);
  eq(j ? j.events.filter(e => e.type === 'lesson_complete').length : 0, 0, 'P0-1: a lesson pulled by sync during activity is not recorded on this device');
  ok(JSON.parse(w.sessionStorage.getItem('bustan_ln_snap')).ids.includes('U1L1'), 'P0-1: the pull refreshes the snapshot');
  // ... and a real completion afterwards in this tab still counts.
  await w.PROFILES.writer(KEY)(JSON.stringify({ done: { U1L1: 95, U1L2: 90 }, log: [{ t: Date.now(), k: 'U1L2', pc: 90 }] }));
  await wait(250);
  eq(jOf(w).events.filter(e => e.type === 'lesson_complete').map(e => e.lesson), ['U1L2'], 'P0-1: the child\'s own completion after the pull is recorded');
  const snap2 = w.sessionStorage.getItem('bustan_ln_snap'), act2 = w.sessionStorage.getItem('bustan_ln_act');
  const all = w2 => { const o = {}; for (let i = 0; i < w2.localStorage.length; i++) { const k = w2.localStorage.key(i); o[k] = w2.localStorage.getItem(k); } return o; };
  const local2 = all(w);
  w.close();
  // P0-1 (b): a pull on another page of this tab (the hub) or in another tab, then this subject page loads with the older snapshot.
  w = page({ local: local2, hash: '#/home' }); await wait(100);
  await restoreSync(w, { [KEY]: blobDone(['U1L1', 'U1L2', 'U1L3'], 60e3) });
  const local3 = all(w); w.close();
  w = page({ local: local3, session: { bustan_ln_snap: snap2, bustan_ln_act: act2 } });
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await wait(250);
  eq(jOf(w).events.filter(e => e.type === 'lesson_complete').map(e => e.lesson), ['U1L2'], 'P0-1: progress restored after the snapshot (bustan_restored_at) is not counted at load');
  ok(+w.localStorage.getItem('bustan_restored_at') > 0, 'restore leaves a device-level time stamp');
  w.close();
  // P0-1 (c): another tab writes this subject's progress (storage event): this tab only takes a snapshot.
  w = page({ local: profileLS, hash: '#/home' }); await wait(150);
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  const other = blobDone(['U1L4']);
  w.localStorage.setItem('bustan_p_pA__' + KEY, other); w.localStorage.setItem(KEY, other);
  w.dispatchEvent(new w.StorageEvent('storage', { key: KEY, newValue: other }));
  w.location.hash = '#/u/U1L5'; await wait(200);
  j = jOf(w);
  eq(j ? j.events.filter(e => e.type === 'lesson_complete').length : 0, 0, 'P0-1: progress written by another tab is not recorded here');
  w.close();
  // P0-1 (d): a lesson the journal already records as completed (any device) is not recorded again.
  const jPhone = { version: 1, days: { [J.dayOf(Date.now())]: { phone001: { stars: 3, lessons: 1, answers: 0, subjects: ['g7-math'] } } }, events: [{ t: Date.now() - 60e3, dev: 'phone001', type: 'lesson_complete', subject: 'g7-math', lesson: 'U1L1', score: 95, stars: 3 }], last: null };
  w = page({ local: Object.assign({}, profileLS, { ['bustan_p_pA__' + JK]: JSON.stringify(jPhone), [JK]: JSON.stringify(jPhone) }), hash: '#/home' }); await wait(150);
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  w.localStorage.setItem('bustan_p_pA__' + KEY, blobDone(['U1L1'])); w.dispatchEvent(new w.Event('hashchange')); await wait(250);
  eq(lessonsToday(jOf(w), w), 1, 'P0-1: a completion another device already recorded is not recorded again');
  w.close();

  // P0-2: ui7 English (g6/g8) logs a date without a time (d: UTC date, as app.js today()). A unit quiz passed now is recorded.
  const E = 'bustan_g6_english_v1', u = 'U1';
  w = page({ local: profileLS, url: 'https://bustankids.com/g6/english/#/home' }); await wait(150);
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await w.PROFILES.writer(E)(JSON.stringify({ units: { [u]: { quiz: { n: 1, best: 90, last: 90 } } }, log: [{ d: new Date().toISOString().slice(0, 10), u, m: 'quiz', ok: 9, n: 10 }] }));
  await wait(250);
  eq((jOf(w) || { events: [] }).events.filter(e => e.type === 'lesson_complete').map(e => [e.subject, e.lesson, e.stars]), [['g6-english', u, 3]], 'P0-2: ui7 English unit quiz recorded (date-only log)');
  // An old date-only entry (three days ago) newly appearing is not fresh.
  await w.PROFILES.writer(E)(JSON.stringify({ units: { [u]: { quiz: { best: 90 } }, U2: { quiz: { best: 85 } } }, log: [{ d: new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10), u: 'U2', m: 'quiz' }] }));
  await wait(250);
  eq(jOf(w).events.filter(e => e.type === 'lesson_complete').length, 1, 'P0-2: a date-only entry from days ago is not counted');
  w.close();

  // P0-3: siblings with the merged profiles.js (key in PER and PROGRESS).
  const jA = JSON.stringify({ version: 1, days: { '2026-12-15': { devAAAAA: { stars: 30, lessons: 10, answers: 0, subjects: ['g7-math'] } } }, events: [], last: null });
  const jB = JSON.stringify({ version: 1, days: { '2026-12-15': { devAAAAA: { stars: 3, lessons: 1, answers: 0, subjects: ['g3-math'] } } }, events: [], last: null });
  const sib = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'A', avatar: 'idle', pin: null, salt: null, created: 1 }, { id: 'pB', name: 'B', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_p_pA__store_v1: '1', bustan_p_pB__store_v1: '1', bustan_p_pA__bustan_journal_v1: jA, bustan_p_pB__bustan_journal_v1: jB };
  // (a) the reviewer's state: B is the owner but the working copy is still A's (left by the pre-registration build).
  w = page({ local: Object.assign({}, sib, { bustan_session: JSON.stringify({ id: 'pB', t: 1 }), bustan_owner: 'pB', [JK]: jA }) }); await wait(150);
  let s = w.JOURNAL.stats(w.JOURNAL.read());
  eq([s.stars, s.lessons], [3, 1], 'P0-3: B sees B\'s own journal, not A\'s');
  eq(w.localStorage.getItem(JK), jB, 'P0-3: the working copy is realigned to B\'s slot');
  w.close();
  // (b) A is signed in and uses a subject; the family switches to B (PROFILES.login); B completes a lesson.
  w = page({ local: Object.assign({}, sib, { bustan_session: JSON.stringify({ id: 'pA', t: 1 }), bustan_owner: 'pA', [JK]: jA }) }); await wait(150);
  ok(await w.PROFILES.login('pB'), 'switch to B');
  const local4 = all(w); w.close();
  w = page({ local: local4 }); await wait(150);
  s = w.JOURNAL.stats(w.JOURNAL.read());
  eq([s.stars, s.lessons], [3, 1], 'P0-3: after a real switch B sees only B\'s journal');
  w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await w.PROFILES.writer(KEY)(blobDone(['U1L1']));
  await wait(250);
  eq(JSON.parse(w.localStorage.getItem('bustan_p_pB__' + JK)).events.map(e => e.lesson), ['U1L1'], 'P0-3: B\'s completion goes to B\'s slot');
  eq(w.localStorage.getItem('bustan_p_pA__' + JK), jA, 'P0-3: A\'s journal is untouched');
  w.close();
  // (c) B never had a journal: the switch clears the working copy, so B starts empty.
  const sibNoB = Object.assign({}, sib); delete sibNoB.bustan_p_pB__bustan_journal_v1;
  w = page({ local: Object.assign({}, sibNoB, { bustan_session: JSON.stringify({ id: 'pA', t: 1 }), bustan_owner: 'pA', [JK]: jA }) }); await wait(150);
  await w.PROFILES.login('pB'); const local5 = all(w); w.close();
  w = page({ local: local5 }); await wait(150);
  eq(w.JOURNAL.stats(w.JOURNAL.read()).stars, 0, 'P0-3: a sibling with no journal starts empty');
  w.close();

  // P1-5: a guest who signs up keeps the journal (sync.js guestProgress copies it into the new profile).
  {
    const src = read('sync.js').match(/function guestProgress\(P\)\{[\s\S]*?return Object\.keys\(out\)\.length\?out:null\}/)[0];
    const gp = new Function('LS', src + ';return guestProgress;')({ length: 0, key: () => null });
    const out = gp({ backup: () => ({ data: { pguest: { bustan_g7_math_v1: '{"done":{}}', [JK]: '{"version":1}', bustan_grade: '7' } } }) });
    eq(Object.keys(out).sort(), ['bustan_g7_math_v1', JK], 'P1-5: guest progress and journal carried to the new profile');
  }

  // P2-6: re-opening the same lesson refreshes last.t (at most once a minute).
  {
    const jl = { version: 1, days: {}, events: [], last: { subject: 'g7-math', lesson: 'U1L3', href: '/g7/math/#/u/U1L3', t: Date.now() - 5 * 60e3 } };
    w = page({ local: Object.assign({}, profileLS, { ['bustan_p_pA__' + JK]: JSON.stringify(jl), [JK]: JSON.stringify(jl) }), hash: '#/u/U1L3' }); await wait(250);
    ok(Date.now() - jOf(w).last.t < 5000, 'P2-6: last.t refreshed for the same lesson');
    w.close();
  }
  console.log('learner-journal: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
