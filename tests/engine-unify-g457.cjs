'use strict';
// Engine unification for grades 4, 5 and 7 (shared engine assets/engine, behind ?engine=2):
// A) the quiz no longer throws feedback away (audit C P0-3): choose -> «تحقّق» -> feedback (correct answer + explanation)
//    -> «التالي»; the ending depends on the score; «أعِد الأخطاء» does not change mastery; core-shaped progress.
// B) the engine switch: default stays the old engine (DEFAULT_ENGINE 1), ?engine=2 opts in, ?engine=1 always forces the old one.
// C) real pages in jsdom (one subject per grade): the shared engine's quiz flow with focus, then a progress round trip
//    old -> new -> old -> new on the same storage key, read identically by both engines.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
// values from the jsdom window live in another realm: compare their JSON
const plainOf = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
const eq = (a, b, m) => { assert.deepEqual(plainOf(a), plainOf(b), m); checks++; };

global.window = undefined;
const ENGINE = (() => { const w = {}; global.window = w; require(path.join(root, 'assets/engine/engine.js')); delete global.window; return w.ENGINE; })();
const PILOT = require(path.join(root, 'assets/engine/pilot.js'));

/* ---------- A) the feedback flow and the ending (no DOM) ---------- */
function fakeStorage(init) {
  const map = new Map(Object.entries(init || {}));
  return { map, getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)) };
}
const g7 = JSON.parse(fs.readFileSync(path.join(root, 'g7/math/manifest.json'), 'utf8'));
const content = {
  subject: { grade: 7, id: 'math', title: 'الرياضيات' },
  units: [{ id: 'U1', title: 'الأعداد', part: 1, lessons: [
    { id: 'U1L1', title: 'المقارنة', pages: 4, skills: [], pts: ['فكرة'],
      ex: [['كم ٢ + ٢؟', '٤ لأن ٢ و٢ أربعة']], bq: [['احسب ٣ + ٣', '٦', 1012]],
      facts: [['عبارة خاطئة عمدًا', false]] }
  ] }]
};
const QS = [
  { q: 'أيّهما أكبر؟', o: ['٣ < ٥', '٥ < ٣'], a: 0, ex: 'لأن ٣ أصغر من ٥' },
  { q: 'س٢', o: ['أ', 'ب'], a: 1, ex: '' },
  { q: 'س٣', o: ['أ', 'ب'], a: 0 },
  { q: 'س٤', o: ['أ', 'ب'], a: 0 }
];
function engineWith(storage, extra) {
  return ENGINE.createEngine(Object.assign({
    manifest: Object.assign({}, g7, { endImages: { good: 'img/good.webp', retry: 'img/retry.webp' } }),
    content, storage, profiles: null,
    now: () => Date.parse('2026-12-23T10:00:00Z'),
    hooks: { questionsFor: () => QS.map(q => Object.assign({}, q)) }
  }, extra || {}));
}
{
  const storage = fakeStorage();
  const eng = engineWith(storage);
  let html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('data-eng-check') && /data-eng-check[^>]*disabled/.test(html), 'check button starts disabled');
  ok(html.includes('٣ &lt; ٥'), 'options are escaped unless marked html (a "<" in maths does not break the page)');
  eq(eng.selectChoice(1), 1, 'selecting a choice');
  ok(/class="choice sel"[^>]*data-eng-choice="1"[^>]*aria-pressed="true"/.test(eng.render('#/quiz/U1L1').html), 'selected choice is marked and pressed');
  const r = eng.answerQuiz();
  eq([r.ok, r.explain], [false, 'لأن ٣ أصغر من ٥'], 'answer result keeps ok and the explanation');
  html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('class="eng-fb bad" role="status" aria-live="polite"'), 'wrong answer shows feedback in a live region');
  ok(html.includes('الإجابة الصحيحة: ٣ &lt; ٥'), 'feedback names the correct answer');
  ok(html.includes('لأن ٣ أصغر من ٥'), 'feedback shows the explanation (ex)');
  ok(html.includes('أيّهما أكبر؟') && html.includes('السؤال ١ من ٤'), 'the same question stays on screen (no instant jump to the next)');
  ok(/class="choice ok"[^>]*data-eng-choice="0"[^>]*disabled/.test(html) && /class="choice bad"[^>]*data-eng-choice="1"[^>]*disabled/.test(html), 'correct and chosen answers are marked and locked');
  ok(html.includes('data-eng-next>التالي</button>'), 'a Next button follows the feedback');
  eq(eng.state.qs, 1, 'one answer counted');
  eq(eng.answerQuiz(0).repeated, true, 'a second answer to the same question is ignored');
  eq(eng.state.qs, 1, 'still one answer counted');
  eq(eng.state.hearts, 4, 'core preset: a wrong answer costs a heart, like core.js');
  eng.nextQuestion();
  html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('س٢') && !html.includes('eng-fb'), 'Next shows the next question without feedback');
  eng.answerQuiz(1);
  ok(eng.render('#/quiz/U1L1').html.includes('class="eng-fb ok"'), 'a correct answer shows positive feedback');
  eng.nextQuestion(); eng.answerQuiz(0); eng.nextQuestion(); eng.answerQuiz(0);
  ok(eng.render('#/quiz/U1L1').html.includes('data-eng-next>اعرض النتيجة</button>'), 'the last question offers the result');
  eng.nextQuestion();
  html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('<h2 tabindex="-1" data-eng-focus>ممتاز!</h2>') === false, '75% is not «ممتاز!»');
  ok(html.includes('عمل جيّد') && !html.includes('أحسنت!</h2>'), '75% ends with «عمل جيّد», not a blanket «أحسنت!»');
  ok(html.includes('img/good.webp') && html.includes('٧٥٪') && html.includes('+٣٠'), 'ending shows the mascot, accuracy and points earned');
  ok(html.includes('راجع هذه:') && html.includes('٣ &lt; ٥') && html.includes('data-eng-retry'), 'ending lists the mistake and offers «أعِد الأخطاء»');
  const saved = JSON.parse(storage.map.get(g7.progressKey));
  eq(saved.done.U1L1, 75, 'lesson mastery saved under the lesson id');
  const last = saved.log[saved.log.length - 1];
  eq(Object.keys(last).sort(), ['k', 'n', 'pc', 't'], 'core log entry has the core.js shape {t,k,n,pc}');
  eq([last.k, last.pc, typeof last.t], ['U1L1', 75, 'number'], 'log entry values');
  ok(!('skills' in saved) && !('quizzes' in saved) && !('sessions' in saved) && !('name' in saved), 'no ui7-only fields written into core progress');
  ok(Array.isArray(saved.ach), 'achievements stay an array');
  // «أعِد الأخطاء»: the wrong question again, as review: mastery unchanged
  ok(eng.retryWrong(), 'retry starts');
  html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('أيّهما أكبر؟') && html.includes('السؤال ١ من ١'), 'retry asks only the wrong question');
  eng.answerQuiz(0); eng.nextQuestion();
  html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('ممتاز!') && html.includes('لا يغيّر نتيجة إتقان الدرس'), 'retry ending says it does not change mastery');
  const after = JSON.parse(storage.map.get(g7.progressKey));
  eq(after.done.U1L1, 75, 'retry left mastery alone');
  eq(after.log[after.log.length - 1].review, true, 'retry logged as review (learner.js skips it)');
  // leaving the route clears a finished quiz; coming back starts a new one
  eng.render('#/home');
  ok(eng.render('#/quiz/U1L1').html.includes('السؤال ١ من ٤'), 'a finished quiz is not shown again: a new attempt starts');
}
{
  // low score: encouragement, a link back to the lesson, the retry image; never «أحسنت!» as the heading
  const eng = engineWith(fakeStorage());
  eng.render('#/quiz/U1L1');
  for (let i = 0; i < 4; i++) { eng.answerQuiz(QS[i].a === 0 ? 1 : 0); eng.nextQuestion(); }
  const html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('نتعلّم من الخطأ') && html.includes('راجع الدرس') && html.includes('img/retry.webp'), '0% ends with encouragement and a way back to the lesson');
  ok(!/<h2[^>]*>أحسنت!<\/h2>/.test(html), '0% never says «أحسنت!»');
  eq(eng.state.done.U1L1, 0, '0% recorded');
}
{
  // perfect score: +20 bonus like core.js:89; heading «ممتاز!»
  const eng = engineWith(fakeStorage());
  eng.render('#/quiz/U1L1');
  for (let i = 0; i < 4; i++) { eng.answerQuiz(QS[i].a); eng.nextQuestion(); }
  const html = eng.render('#/quiz/U1L1').html;
  ok(html.includes('ممتاز!') && html.includes('+٦٠') && !html.includes('data-eng-retry'), '100%: «ممتاز!», 4*10+20 points, no retry button');
  eq(eng.state.points, 60, 'points match core.js (ok*10 + 20 perfect)');
}
{
  // a worse later attempt does not unmaster a lesson; log capped at 200 like core.js
  const storage = fakeStorage({ [g7.progressKey]: JSON.stringify({ xp: 0, done: { U1L1: 90 }, log: Array.from({ length: 200 }, (_, i) => ({ t: i, k: 'x', n: '', pc: 50 })) }) });
  const eng = engineWith(storage);
  eng.render('#/quiz/U1L1');
  for (let i = 0; i < 4; i++) { eng.answerQuiz(QS[i].a === 0 ? 1 : 0); eng.nextQuestion(); }
  eng.render('#/quiz/U1L1');
  eq(eng.statusOf('U1L1'), 'mastered', 'a lower later score keeps the lesson mastered');
  eq(eng.state.log.length, 200, 'log capped at 200 entries');
  // stale skills{} from an earlier pilot build must not hide mastery under core
  const e2 = engineWith(fakeStorage({ [g7.progressKey]: JSON.stringify({ done: { U1L1: 90 }, skills: { U1L1: { status: 'learning', best: 40 } } }) }));
  eq(e2.statusOf('U1L1'), 'mastered', 'core mastery follows done% even with a stale skills status');
}
{
  // lesson page: worked examples with hidden solutions, book exercises, no true/false statements shown as ideas
  const eng = engineWith(fakeStorage(), { hooks: { formatText: (l, s) => String(s).replace('1012', '١٢ ج٢'), pageLabel: () => '١٢ ج٢' } });
  const html = eng.render('#/lesson/U1L1').html;
  ok(html.includes('أمثلة محلولة') && html.includes('كم ٢ + ٢؟') && html.includes('<summary>اعرض الحل</summary><p>٤ لأن ٢ و٢ أربعة</p>'), 'worked example with its solution behind «اعرض الحل»');
  ok(html.includes('من تمارين كتاب الطالب') && html.includes('ص ١٢ ج٢') && html.includes('<summary>اعرض الإجابة</summary><p>٦</p>'), 'book exercise with page label and hidden answer');
  ok(!html.includes('عبارة خاطئة عمدًا'), 'true/false statements (some false) are not listed as main ideas');
}

{
  // after a session on the old engine the mirrors written by the shared engine are stale: core's own fields win
  const s = ENGINE.normalizeProgress({ xp: 270, points: 240, last: '2026-12-23', lastDay: '2026-12-20' }, { preset: 'core' });
  eq([s.points, s.lastDay], [270, '2026-12-23'], 'core: xp and last (written by core.js) beat stale points/lastDay mirrors');
  const u = ENGINE.normalizeProgress({ xp: 10, points: 300, lastDay: '2026-12-22' }, { preset: 'ui7' });
  eq([u.points, u.lastDay], [300, '2026-12-22'], 'ui7: points stays authoritative');
}

/* ---------- B) the engine switch ---------- */
eq(PILOT.engineChoice('', 1), 1, 'default 1, no flag: old engine');
eq(PILOT.engineChoice('?engine=2', 1), 2, 'default 1, ?engine=2: shared engine');
eq(PILOT.engineChoice('?engine=1', 1), 1, 'default 1, ?engine=1: old engine');
eq(PILOT.engineChoice('', 2), 2, 'default 2, no flag: shared engine');
eq(PILOT.engineChoice('?engine=1', 2), 1, 'default 2, ?engine=1: escape hatch to the old engine');
eq(PILOT.engineChoice('?engine=9', 2), 2, 'default 2, unknown value: default');
eq(PILOT.DEFAULT_ENGINE, 1, 'default NOT flipped: parity is incomplete (assets/engine/PARITY-G457.md)');
ok(fs.readFileSync(path.join(root, 'assets/engine/pilot.js'), 'utf8').includes("location.pathname + '?engine=1' + location.hash"), 'the load-failure card links to ?engine=1');

/* ---------- C) real pages in jsdom ---------- */
let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('engine-unify-g457: ' + checks + ' checks passed (jsdom not installed; real-page part skipped)'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; const read = p => { try { return fs.readFileSync(path.join(root, decodeURIComponent(p))); } catch (e) { return null; } }; return read(u.pathname) || (/^\/content-live\/.+\.js$/.test(u.pathname) ? read('/live-none.js') : null); }; // كما في .htaccess: لا شيء منشور = ملف فارغ
const resources = () => requestInterceptor
  ? { interceptors: [requestInterceptor(req => { const b = local(req.url), ext = new URL(req.url).pathname.split('.').pop(); return b ? new Response(b, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } }) : new Response('', { status: 404 }); })] }
  : new (class extends ResourceLoader { fetch(url) { const b = local(url); return b ? Promise.resolve(b) : null; } })();
const wait = ms => new Promise(r => setTimeout(r, ms));
const legacyDay = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();

async function open(dir, grade, query, hash, store) {
  const prof = Object.assign({ bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]),
    bustan_session: JSON.stringify({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1', bustan_grade: String(grade),
    ['bustan_warm_g' + grade + '_' + dir.split('/')[1]]: 'skip', bustan_tour_v1: '1', bustan_account: '1' }, store);
  const errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message)); vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(fs.readFileSync(path.join(root, dir, 'index.html'), 'utf8'), { runScripts: 'dangerously', resources: resources(),
    url: 'https://bustankids.com/' + dir + '/index.html' + query + hash, virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) { for (const [k, v] of Object.entries(prof)) w.localStorage.setItem(k, v); w.fetch = () => Promise.reject(new Error('offline test'));
      w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {};
      w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.requestIdleCallback = () => 0; } });
  const w = dom.window;
  const shared = query.includes('engine=2');
  for (let i = 0; i < 80 && !(w.APP && w.APP.S && (!shared || (w.ENGINE_PILOT && w.ENGINE_PILOT.api))); i++) await wait(100);
  await wait(200);
  w.__errors = errors;
  return w;
}
const shut = async w => { await wait(30); w.requestAnimationFrame = () => 0; w.close(); };
const dump = (w, storeKey) => JSON.parse(w.localStorage.getItem(storeKey));
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));

// the old engine answers a lesson quiz on its own screens (core.js R.quiz / R.after_quiz)
async function oldLessonQuiz(w, lessonId, wrongFirst) {
  w.location.hash = '#/u/' + lessonId; await wait(80);
  const go = w.document.querySelector('#go'); ok(go, 'old engine: lesson page has «تمرّن على الدّرس»');
  click(w, go); await wait(80);
  let n = 0;
  for (; n < 30 && w.location.hash === '#/quiz'; n++) {
    const opts = [...w.document.querySelectorAll('.opt')]; if (!opts.length) break;
    // the old engine's shuffled answer is not in the DOM: the first option is enough to run its flow end to end
    const pick = opts[n === 0 && wrongFirst ? 1 : 0];
    click(w, pick); click(w, w.document.querySelector('#qchk')); await wait(10);
    const nx = w.document.querySelector('#qnext'); if (!nx) break; click(w, nx); await wait(20);
    if (w.document.querySelector('.end')) break;
  }
  return n;
}

const SUBJECTS = [['g4/math', 4], ['g5/science', 5], ['g7/arabic', 7]];
(async () => {
  for (const [dir, grade] of SUBJECTS) {
    const tag = dir;
    const manifest = JSON.parse(fs.readFileSync(path.join(root, dir, 'manifest.json'), 'utf8'));
    const storeKey = 'bustan_p_pA__' + manifest.progressKey;
    const units = (() => { const w = {}; const vm = require('node:vm'); const ctx = vm.createContext({ window: w }); vm.runInContext(fs.readFileSync(path.join(root, dir, 'content.js'), 'utf8'), ctx); return ctx.window.UNITS || ctx.UNITS; })();
    const L1 = units[0].les[0].id, L2 = units[0].les[1].id, U1 = units[0].id;
    const now = new Date(), yest = new Date(Date.now() - 864e5);
    const seed = { xp: 120, streak: 2, last: legacyDay(yest), hearts: 5, hday: legacyDay(now), done: { [L2]: 80, ['T:' + U1]: 60 },
      seen: { ['lab:x']: 1 }, ach: ['first'], days: { [legacyDay(yest)]: 40 }, log: [{ t: Date.now() - 864e5, k: L2, n: 'درس', pc: 80 }], qs: 10, ok: 8, labn: { a: 1 } };

    // 1) no flag and ?engine=1: the old engine, untouched
    for (const q of ['', '?engine=1']) {
      const w = await open(dir, grade, q, '#/home', { [storeKey]: JSON.stringify(seed) });
      ok(!w.ENGINE && !(w.ENGINE_PILOT && w.ENGINE_PILOT.api) && !w.document.querySelector('[data-eng-quiz]'), tag + ' ' + (q || 'no flag') + ': shared engine not loaded (old engine is the default)');
      eq(w.APP.S.xp, 120, tag + ' ' + (q || 'no flag') + ': old engine reads the seeded progress');
      await shut(w);
    }

    // 2) ?engine=2: the shared engine reads the same progress, then a lesson quiz with feedback
    let w = await open(dir, grade, '?engine=2', '#/home', { [storeKey]: JSON.stringify(seed) });
    const api = w.ENGINE_PILOT.api;
    ok(api, tag + ': shared engine booted');
    eq([api.state.points, api.state.done[L2], api.state.streak, api.state.qs], [120, 80, 2, 10], tag + ': shared engine reads the old progress');
    eq(api.statusOf(L2), 'mastered', tag + ': 80% read as mastered (threshold 70)');
    // lesson page parity: worked examples with hidden solutions, book exercises, the book's pages, Arabic grammar audio
    {
      const raw = units[0].les[0];
      w.location.hash = '#/lesson/' + L1; await wait(60);
      const page = w.document.querySelector('#app');
      if ((raw.ex || []).length) ok(page.innerHTML.includes('<summary>اعرض الحل</summary>'), tag + ': lesson page shows worked examples with «اعرض الحل»');
      if ((raw.bq || []).length) ok(page.innerHTML.includes('من تمارين كتاب الطالب'), tag + ': lesson page shows book exercises');
      if ((raw.img || []).length) ok(page.querySelector('img[src="bookimg/p' + raw.img[0] + '.webp"]'), tag + ': lesson page shows the book pages');
      ok(!/ص [0-9٠-٩]*1[0٠][0-9٠-٩]{2}(?![0-9٠-٩])/.test(page.textContent), tag + ': no raw part-2 page numbers (ص ١٠xx) in the lesson text');
      if (dir === 'g7/arabic') {
        w.location.hash = '#/lesson/U10L2'; await wait(60);
        ok(w.document.querySelector('#app [data-say="g7ar-U10L2-gr-0"]'), tag + ': recorded grammar audio button on the lesson page');
      }
    }
    w.location.hash = '#/quiz/' + L1; await wait(80);
    const app = w.document.querySelector('#app');
    let quiz = api.quizState();
    ok(quiz && quiz.questions.length >= 10, tag + ': lesson quiz from les.js lesQs (' + (quiz && quiz.questions.length) + ' questions)');
    const total = quiz.questions.length, q0 = quiz.questions[0], wrong = q0.a === 0 ? 1 : 0;
    const chk = app.querySelector('[data-eng-check]');
    ok(chk && chk.disabled, tag + ': «تحقّق» disabled before a choice');
    click(w, app.querySelector('[data-eng-choice="' + wrong + '"]'));
    ok(!app.querySelector('[data-eng-check]').disabled && app.querySelector('[data-eng-choice="' + wrong + '"]').getAttribute('aria-pressed') === 'true', tag + ': choosing enables «تحقّق» and marks the choice');
    click(w, app.querySelector('[data-eng-check]')); await wait(10);
    const fb = app.querySelector('.eng-fb.bad');
    ok(fb && fb.getAttribute('role') === 'status', tag + ': wrong answer shows feedback (status region)');
    const strip = s => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    ok(strip(fb.textContent).includes('الإجابة الصحيحة'), tag + ': feedback names the correct answer');
    if (q0.ex) ok(fb.querySelector('.eng-fb-ex'), tag + ': feedback shows the explanation');
    ok(app.querySelector('.choice.ok[data-eng-choice="' + q0.a + '"]') && app.querySelector('.choice.bad[data-eng-choice="' + wrong + '"]'), tag + ': correct and chosen answers marked');
    eq(api.quizState().i, 0, tag + ': still on question 1 after the answer');
    ok(w.document.activeElement && w.document.activeElement.hasAttribute('data-eng-next'), tag + ': focus moves to «التالي»');
    click(w, app.querySelector('[data-eng-next]')); await wait(10);
    eq(api.quizState().i, 1, tag + ': «التالي» moves to question 2');
    ok(w.document.activeElement && w.document.activeElement.id === 'eng-q', tag + ': focus moves to the new question');
    for (let i = 1; i < total; i++) {
      const q = api.quizState().questions[i];
      click(w, app.querySelector('[data-eng-choice="' + q.a + '"]'));
      click(w, app.querySelector('[data-eng-check]')); await wait(5);
      ok(app.querySelector('.eng-fb.ok'), tag + ': correct answer feedback ' + (i + 1));
      click(w, app.querySelector('[data-eng-next]')); await wait(5);
    }
    const pc = Math.round((total - 1) / total * 100);
    const h2 = app.querySelector('[data-eng-end] h2');
    eq(h2 && h2.textContent, pc >= 90 ? 'ممتاز!' : 'عمل جيّد', tag + ': ending by score (' + pc + '%)');
    ok(w.document.activeElement === h2, tag + ': focus moves to the result heading');
    ok(app.querySelector('[data-eng-end] img[src="img/zaytoun-celebrate.webp"]'), tag + ': mascot image on the ending');
    let saved = dump(w, storeKey);
    eq(saved.done[L1], pc, tag + ': lesson score saved under its id');
    const entry = saved.log[saved.log.length - 1];
    eq([entry.k, entry.pc, typeof entry.t, entry.review], [L1, pc, 'number', undefined], tag + ': core-shaped log entry');
    ok(!('skills' in saved) && !('quizzes' in saved), tag + ': no ui7-only fields in the saved progress');
    eq(saved.labn, { a: 1 }, tag + ': unknown old-engine fields survive (labn)');
    // the parent report log (report-log.js) still receives every answer, with the correct answer of the mistake
    const repRaw = w.localStorage.getItem('bustan_report_v1') || w.localStorage.getItem('bustan_p_pA__bustan_report_v1');
    const repS = repRaw && JSON.parse(repRaw).subj[dir.replace('/', '-')];
    ok(repS && repS.n === total && repS.ok === total - 1, tag + ': parent report log counted ' + (repS && repS.n) + ' answers');
    ok(repS && repS.wrong.length === 1 && repS.wrong[0].c && repS.wrong[0].q, tag + ': parent report log keeps the mistake with its correct answer');
    click(w, app.querySelector('[data-eng-retry]')); await wait(10);
    const rq = api.quizState();
    eq([rq.mode, rq.questions.length], ['retry', 1], tag + ': «أعِد الأخطاء» repeats the one mistake');
    click(w, app.querySelector('[data-eng-choice="' + rq.questions[0].a + '"]')); click(w, app.querySelector('[data-eng-check]')); await wait(5); click(w, app.querySelector('[data-eng-next]')); await wait(5);
    saved = dump(w, storeKey);
    eq(saved.done[L1], pc, tag + ': retry did not change mastery');
    eq(saved.log[saved.log.length - 1].review, true, tag + ': retry logged as review');
    if (grade === 4) {
      // unit test keeps the old key T:<unit>
      w.location.hash = '#/test/' + U1; await wait(60);
      const t = api.quizState(); ok(t && t.questions.length === 12, tag + ': unit test has 12 questions');
      for (let i = 0; i < t.questions.length; i++) { click(w, app.querySelector('[data-eng-choice="' + t.questions[i].a + '"]')); click(w, app.querySelector('[data-eng-check]')); await wait(3); click(w, app.querySelector('[data-eng-next]')); await wait(3); }
      saved = dump(w, storeKey);
      eq(saved.done['T:' + U1], 100, tag + ': unit test saved under T:<unit> like les.js');
      ok(!(U1 in saved.done), tag + ': not under the bare unit id');
    }
    const afterNew = dump(w, storeKey);
    ok(w.__errors.length === 0, tag + ': no script errors in the shared engine run (' + w.__errors.slice(0, 2).join(' | ') + ')');
    await shut(w);

    // 3) back on the old engine: reads what the shared engine wrote, renders its report, and runs its own quiz
    w = await open(dir, grade, '?engine=1', '#/home', { [storeKey]: JSON.stringify(afterNew) });
    eq([w.APP.S.xp, w.APP.S.done[L1], w.APP.S.done[L2], w.APP.S.streak, w.APP.S.qs, w.APP.S.ok], [afterNew.xp, pc, 80, afterNew.streak, afterNew.qs, afterNew.ok], tag + ': old engine reads the shared engine\'s progress identically');
    eq(w.APP.S.ach, afterNew.ach, tag + ': achievements array read as is');
    w.location.hash = '#/report'; await wait(60);
    const rep = w.document.querySelector('#app').textContent;
    ok(rep.includes('تقرير التعلّم') && !rep.includes('Invalid Date'), tag + ': old report renders the shared engine\'s log (no Invalid Date)');
    const answered = await oldLessonQuiz(w, L2, false);
    ok(answered >= 5, tag + ': old engine ran its own lesson quiz (' + answered + ' answers)');
    await wait(50);
    const afterOld = dump(w, storeKey);
    ok(afterOld.log.length === afterNew.log.length + 1 && afterOld.log[afterOld.log.length - 1].k === L2, tag + ': old engine appended its log entry');
    ok(w.__errors.length === 0, tag + ': no script errors in the old engine run (' + w.__errors.slice(0, 2).join(' | ') + ')');
    await shut(w);

    // 4) and the shared engine again: same values the old engine saved
    w = await open(dir, grade, '?engine=2', '#/home', { [storeKey]: JSON.stringify(afterOld) });
    const a2 = w.ENGINE_PILOT.api;
    eq([a2.state.points, a2.state.done[L1], a2.state.done[L2], a2.state.qs, a2.state.ok, a2.state.log.length], [afterOld.xp, afterOld.done[L1], afterOld.done[L2], afterOld.qs, afterOld.ok, afterOld.log.length], tag + ': shared engine reads the old engine\'s progress identically');
    a2.save();
    const resaved = dump(w, storeKey);
    for (const k of ['xp', 'streak', 'last', 'hearts', 'hday', 'done', 'seen', 'ach', 'days', 'log', 'qs', 'ok', 'labn'])
      eq(resaved[k], afterOld[k], tag + ': shared engine rewrites ' + k + ' unchanged');
    await shut(w);
  }
  console.log('engine-unify-g457: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
