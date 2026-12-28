// Run: node tests/answers.cjs. answers.js: what a child answers in the lessons goes to the server in quiet batches.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const src = read('answers.js'), log = read('report-log.js'), php = read('backend/app/Support/Answers.php');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

// loading: on every subject page, cached for offline with the version profiles.js asks for
ok(read('profiles.js').includes("new URL('answers.js',me)"), 'profiles.js loads answers.js');
const subjects = fs.readdirSync(root).filter(d => /^g\d+$/.test(d)).flatMap(g => fs.readdirSync(path.join(root, g)).filter(s => fs.existsSync(path.join(root, g, s, 'sw.js'))).map(s => g + '/' + s));
eq(subjects.length, 32);
for (const s of subjects) ok(read(s + '/sw.js').includes('../../answers.js?v=' + read(s + '/index.html').match(/profiles\.js\?v=([\w.-]+)/)[1] + '"'), s + ' caches answers.js');
// the lesson never depends on it, and progress is not touched
ok(/^\(function\(\)\{\s*'use strict';\s*try\{/m.test(src) && /\}catch\(e\)\{\}\s*\}\)\(\);\s*$/.test(src), 'the whole file is inside try/catch');
ok([...src.matchAll(/localStorage\.(?:setItem|removeItem)\((\w+)/g)].every(m => m[1] === 'QK') && src.includes("QK='bk_ans_q'"), 'it writes its own key only');
ok(!/bk_ans_q/.test(read('profiles.js')), 'the queue is not a progress key');
ok(!/\.name\b|email/.test(src), 'no name is read');
eq(+src.match(/BATCH=(\d+)/)[1], +php.match(/const BATCH = (\d+)/)[1], 'one batch size on both sides');
eq(+src.match(/KEEP=(\d+)\*864e5/)[1], +php.match(/LATE_DAYS = (\d+)/)[1], 'one waiting time on both sides');

// In a page: a small window, enough for this file (jsdom is not needed).
function page(url, { sid = 7, rules = null, send, online = true, titles = {} } = {}) {
  const u = new URL(url), store = new Map(), on = {}, timers = [], sent = [];
  let now = 1.8e12;
  const fire = (t, d) => (on[t] || []).forEach(f => f(d));
  class FakeDate extends Date { static now() { return now; } }
  const w = {
    location: { pathname: u.pathname, protocol: u.protocol, hash: u.hash }, URL, Date: FakeDate, JSON, Math: Object.assign(Object.create(Math), { random: () => 0 }), Map, Set, Uint8Array,
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    navigator: { onLine: online }, crypto: require('node:crypto').webcrypto,
    document: { readyState: 'complete', hidden: false, documentElement: {}, querySelector: () => null, addEventListener: (t, f) => (on['d:' + t] = on['d:' + t] || []).push(f) },
    addEventListener: (t, f) => (on[t] = on[t] || []).push(f), MutationObserver: class { observe() {} },
    setTimeout: (f, ms) => { const t = { f, at: now + (ms || 0) }; timers.push(t); return t; }, clearTimeout: t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); },
    PROFILES: { current: () => ({ id: 'p1' }), accountStudent: () => sid ? { sid } : null },
    LEARNER: { lessonFromHash: (c, h) => (h.match(/^#\/u\/(\w+)$/) || [])[1] || null, lessonTitle: (c, id) => titles[id] || null },
    BUSTAN_SYNC: { send: async (p, b, leaving) => { if (send) { const r = send(p, b); if (r instanceof Error) throw r; if (r) return r; } sent.push({ p, items: b.items, leaving }); return { ok: true, saved: b.items.length }; } },
    BUSTAN_RULES: rules,
  };
  w.window = w; vm.runInNewContext(src, w);
  return {
    w, sent, queue: () => JSON.parse(store.get('bk_ans_q') || '[]'), store,
    answer: d => fire('bustan:answer', { detail: { l: 'القسمة', a: '٣', ...d } }),
    saved: key => fire('bustan:progress-saved', { detail: { key } }),
    learn: event => fire('bustan:journal', { detail: { event } }),
    go: h => { const oldURL = u.origin + u.pathname + w.location.hash; w.location.hash = h; fire('hashchange', { oldURL }); },
    hide: () => { w.document.hidden = true; fire('d:visibilitychange'); w.document.hidden = false; },
    async pass(ms) { const end = now + ms; for (;;) { const t = timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!t) break; timers.splice(timers.indexOf(t), 1); now = Math.max(now, t.at); t.f(); for (let i = 0; i < 40; i++) await null; } now = end; for (let i = 0; i < 40; i++) await null; },
  };
}
const G4 = 'https://bustankids.com/g4/math/';
(async () => {
  // a lesson: opened, a wrong try, the second try, then finished; the quiz belongs to the lesson it started from
  let p = page(G4 + '#/u/U4L1'); await p.pass(2000);
  p.go('#/quiz'); await p.pass(9000); p.answer({ ok: false, q: 'كم الباقي؟' }); await p.pass(3000); p.answer({ ok: true, q: 'كم الباقي؟', a: '٢' }); p.answer({ ok: true, q: 'سؤال ثانٍ', a: '٥' });
  p.learn({ type: 'lesson_complete', subject: 'g4-math', lesson: 'U4L1', score: 90 }); p.learn({ type: 'lesson_complete', subject: 'g4-arabic', lesson: 'X', score: 90 });
  eq(p.sent.length, 0, 'nothing is sent while the child answers');
  await p.pass(5000); eq(p.sent.length, 1); eq(p.sent[0].p, 'students/7/answers');
  const it = p.sent[0].items; eq(it.map(x => x.k + x.l), ['oU4L1', 'aU4L1', 'aU4L1', 'aU4L1', 'fU4L1']);
  eq(it.slice(1, 4).map(x => [x.y, x.n, x.r, x.m]), [[0, 1, '', 9000], [1, 2, '٢', 3000], [1, 1, '٥', 0]]); eq([it[4].z, it[1].g], [90, 'g4-math']);
  ok(new Set(it.map(x => x.i)).size === 5 && it.every(x => /^[a-z0-9]{8,24}$/.test(x.i) && !('s' in x)), 'every item has its own number'); eq(p.queue(), []);
  // the same question right first, then again: a new first try. Wrong long ago: also a new one.
  p.answer({ ok: true, q: 'أ' }); p.answer({ ok: true, q: 'أ' }); p.answer({ ok: false, q: 'ب' }); await p.pass(16 * 6e4); p.answer({ ok: false, q: 'ب' });
  eq([...p.sent.slice(1).flatMap(x => x.items), ...p.queue()].map(x => x.n), [1, 1, 1, 1]);
  // the quiz of a finished lesson again: known from the time of its result in the saved progress, once
  p = page(G4 + '#/u/U4L1'); p.go('#/quiz'); await p.pass(3e5); p.w.BUSTAN_LESSONS = { subjects: { 'g4-math': { k: 'K' } } }; p.w.LEARNER.read = () => null; p.w.LEARNER.lessonStates = () => ({ lessons: { U4L1: { score: 80, t: 1.8e12 + 299e3 } } });
  p.saved('OTHER'); p.saved('K'); p.saved('K'); await p.pass(1000); p.learn({ type: 'quiz_result', subject: 'g4-math', lesson: 'U4L1', score: 80 }); p.saved('K'); await p.pass(1000);
  eq(p.queue().filter(x => x.k === 'f').map(x => [x.l, x.z]), [['U4L1', 80]]);
  // the line that names the page of the book is not part of the question; digits of the right answer as the child sees them
  p.answer({ ok: false, q: 'كم آحاد ٩٠١؟من أسئلة كتاب الطالب ص ١٠ ج١', a: '٩', c: '1' }); eq([p.queue().at(-1).q, p.queue().at(-1).r], ['كم آحاد ٩٠١؟', '١']);
  // a unit test starts from the unit page, not from the last lesson
  p = page(G4 + '#/u/U4L1'); p.go('#/s/U4'); p.go('#/quiz'); p.answer({ ok: true, q: 'أ' }); eq(p.queue().at(-1).l, 's/U4');
  // offline: waits, then goes out when the connection is back, and leaving the page sends what is there
  p = page(G4 + '#/u/U4L1', { online: false }); p.answer({ ok: true, q: 'أ' }); await p.pass(6e5); eq([p.sent.length, p.queue().length], [0, 2]);
  p.w.navigator.onLine = true; p.hide(); await p.pass(0); eq([p.sent.length, p.sent[0].leaving, p.queue().length], [1, true, 0]);
  // a busy server: tried again later and less often. A final refusal: dropped. Switched off: emptied, and nothing more is kept
  let n = 0; p = page(G4 + '#/u/U4L1', { send: () => { n++; return Error('http 503'); } }); p.answer({ ok: true, q: 'أ' }); await p.pass(36e5); ok(n >= 3 && n <= 8, 'tried ' + n + ' times in an hour'); eq(p.queue().length, 2);
  p = page(G4 + '#/u/U4L1', { send: () => Error('http 404') }); p.answer({ ok: true, q: 'أ' }); await p.pass(9e4); eq(p.queue(), []);
  p = page(G4 + '#/u/U4L1', { send: () => ({ ok: true, off: true }) }); p.answer({ ok: true, q: 'أ' }); await p.pass(9e4); eq(p.queue(), []);
  p = page(G4 + '#/u/U4L1', { rules: { answers: false } }); p.answer({ ok: true, q: 'أ' }); eq(p.queue(), []);
  // a guest has no account to send to
  p = page(G4 + '#/u/U4L1', { sid: null }); p.answer({ ok: true, q: 'أ' }); await p.pass(9e4); eq([p.queue().length, p.sent.length], [0, 0]);
  // a long time offline: the newest 400 stay, sent 50 at a time
  p = page(G4 + '#/u/U4L1', { online: false }); for (let i = 0; i < 450; i++) p.answer({ ok: true, q: 'س' + i }); eq(p.queue().length, 400); p.w.navigator.onLine = true; await p.pass(9e4); await p.pass(9e4);
  eq([p.queue().length, p.sent.length, Math.max(...p.sent.map(x => x.items.length))], [0, 8, 50]);
  // two children on one device: each batch has one of them
  p = page(G4 + '#/u/U4L1', { online: false }); p.answer({ ok: true, q: 'أ' }); p.w.PROFILES.accountStudent = () => ({ sid: 8 }); p.answer({ ok: true, q: 'أ' }); p.w.navigator.onLine = true; await p.pass(9e4); eq(p.sent.map(x => x.p), ['students/7/answers', 'students/8/answers']);

  // report-log.js tells about every answer once, also the wrong first try that its own counters leave out
  ok(/contains\('tried'\)\)tell\(b,false,\{\}\)/.test(log) && /seen\.add\(b\);tell\(b,ok,o\)/.test(log), 'report-log.js announces answers');
  ok(/question\};/.test(read('problem.js')), 'problem.js reads the open question for it');
  console.log('answers: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
