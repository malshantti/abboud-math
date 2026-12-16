'use strict';
// shell.js learner layer: one streak/star badge in every subject header, and the «ماذا بعد» sheet after a lesson
// completion (once per completion, never during an active question or over another overlay). Needs jsdom for the DOM part.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const shell = read('shell.js'), css = read('shell.css');
ok(/bustan:journal/.test(shell) && /lesson_complete/.test(shell), 'sheet listens for journal lesson_complete');
ok(/prefers-reduced-motion:reduce\)\{\.bk-next-in\{animation:none\}/.test(css), 'sheet respects reduced motion');
ok(/@media\(max-width:420px\)/.test(css) && /\.bk-learn\{/.test(css), 'badge has a small-screen rule');

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('learner-shell: ' + checks + ' checks passed (jsdom not installed; DOM test skipped)'); process.exit(0); }
const libs = ['profiles.js', 'learner-index.js', 'learner.js', 'journal.js'].map(read);
const prof = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: JSON.stringify({ id: 'pA', t: 1 }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1' };
const TOP = '<header class="top"><div class="stats"><span class="pill"><b id="hstreak">3</b></span><span class="pill"><b id="hpts">120</b></span><span class="pill lvl">م٢</span></div></header><main id="app"></main>';
function page(url, markup, local) {
  const dom = new jsdom.JSDOM('<!doctype html><html lang="ar" dir="rtl"><head></head><body>' + markup + '</body></html>', { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  for (const [k, v] of Object.entries(Object.assign({}, prof, local || {}))) w.localStorage.setItem(k, v);
  libs.forEach(s => w.eval(s));
  w.eval(shell);
  delete w.document.documentElement.dataset.gate; // sync.js clears the sign-in gate on a real page
  return w;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = (w, s) => w.document.querySelector(s);
const shut = async w => { await wait(100); w.requestAnimationFrame = () => 0; w.close(); }; // closing mutates the DOM; no frame may be queued after close
const save = (w, done) => { const v = JSON.stringify({ xp: 10, done, log: [{ t: Date.now(), k: Object.keys(done).pop(), pc: 90 }] }); w.localStorage.setItem('bustan_g7_math_v1', v); w.localStorage.setItem('bustan_p_pA__bustan_g7_math_v1', v); };
const complete = (w, lesson, subject = 'g7-math') => w.JOURNAL.record({ type: 'lesson_complete', subject, lesson, score: 90, stars: 3 });

(async () => {
  // Badge in g3-g8 headers
  let w = page('https://bustankids.com/g7/math/', TOP);
  await wait(60);
  const badge = $(w, '.top .stats .bk-learn');
  ok(badge && /سلسلة التعلّم/.test(badge.getAttribute('aria-label')) && /نجومك/.test(badge.getAttribute('aria-label')), 'badge with an Arabic accessible label');
  ok($(w, '#hstreak').closest('.pill').classList.contains('bk-sub-hidden') && $(w, '#hpts').closest('.pill').classList.contains('bk-sub-hidden') && !$(w, '.pill.lvl').classList.contains('bk-sub-hidden'), 'the subject streak and points pills give way; level stays');
  eq(badge.getAttribute('href'), 'https://bustankids.com/?hub=1', 'badge opens the learner home');

  // While the sign-in gate is still checking, nothing shows.
  w.document.documentElement.dataset.gate = 'checking';
  save(w, { U1L1: 90 }); await complete(w, 'U1L1'); await wait(600);
  ok(!$(w, '.bk-next'), 'waits for the sign-in gate');
  delete w.document.documentElement.dataset.gate; await wait(800);
  ok($(w, '.bk-next'), 'then shows');
  $(w, '.bk-next-x').click(); w.sessionStorage.removeItem('bustan_ln_next');
  w.localStorage.removeItem('bustan_p_pA__bustan_journal_v1'); w.localStorage.removeItem('bustan_journal_v1');
  // Sheet after a completion: next lesson here, a sibling subject, the streak nudge; focus moves in, Escape closes.
  const before = w.document.createElement('button'); w.document.body.append(before); before.focus();
  save(w, { U1L1: 90 }); await complete(w, 'U1L1'); await wait(600);
  let sh = $(w, '.bk-next');
  ok(sh && sh.getAttribute('role') === 'dialog' && sh.getAttribute('aria-modal') === 'true', 'sheet shown as a modal dialog');
  eq($(w, '.bk-next-go').getAttribute('href'), '#/u/U1L2', 'next lesson in this subject, one tap');
  ok(/^https:\/\/bustankids\.com\/g7\/(arabic|english|science)\/#\/u\//.test($(w, '.bk-next-alt').getAttribute('href')), 'one suggestion from another subject of the same grade');
  ok(/سلسلة أيامك/.test($(w, '.bk-next-s').textContent), 'streak nudge');
  ok(/٣ نجوم/.test($(w, '.bk-next-stars').getAttribute('aria-label')), 'stars earned announced in words');
  eq(w.document.activeElement, $(w, '.bk-next-go'), 'focus moves to the primary action');
  eq($(w, '.bk-next-x').getAttribute('aria-label'), 'إغلاق', 'close button labelled in Arabic');
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(!$(w, '.bk-next'), 'Escape closes the sheet');
  eq(w.document.activeElement, before, 'focus returns to where it was');
  // Badge repaints with the new totals.
  ok(/^🔥١⭐٣$/.test(badge.textContent.replace(/\s/g, '')), 'badge shows one streak day and three stars: ' + badge.textContent);

  // Once per completion: the same event again does not reopen it.
  w.dispatchEvent(new w.CustomEvent('bustan:journal', { detail: { event: { type: 'lesson_complete', subject: 'g7-math', lesson: 'U1L1', t: Date.now() } } }));
  await wait(600);
  ok(!$(w, '.bk-next'), 'shown at most once per completion');

  // Another subject's completion (e.g. a sync of the hub) does not show the sheet here.
  await complete(w, 'U1L1', 'g7-arabic'); await wait(600);
  ok(!$(w, '.bk-next'), 'no sheet for another subject');

  // Active question: wait until the quiz ends.
  const qz = w.document.createElement('div'); qz.className = 'qz'; $(w, '#app').append(qz);
  save(w, { U1L1: 90, U1L2: 85 }); await complete(w, 'U1L2'); await wait(900);
  ok(!$(w, '.bk-next'), 'never during an active question');
  qz.classList.add('end'); await wait(900);
  ok($(w, '.bk-next'), 'shown once the question screen ends');
  $(w, '.bk-next-later').click();
  ok(!$(w, '.bk-next'), '«لاحقًا» dismisses');

  // Another overlay open: wait; it does not stack.
  const ov = w.document.createElement('div'); ov.setAttribute('role', 'dialog'); ov.id = 'bustan-locked'; w.document.body.append(ov);
  save(w, { U1L1: 90, U1L2: 85, U1L3: 95 }); await complete(w, 'U1L3'); await wait(900);
  ok(!$(w, '.bk-next'), 'does not stack over another dialog');
  ov.remove(); await wait(900);
  ok($(w, '.bk-next'), 'shown after the other dialog closes');
  $(w, '.bk-next-x').click();

  // The child moves on to another lesson before it shows: dropped.
  qz.classList.remove('end');
  save(w, { U1L1: 90, U1L2: 85, U1L3: 95, U1L4: 90 }); await complete(w, 'U1L4'); await wait(100);
  w.location.hash = '#/u/U1L5'; await wait(50); qz.classList.add('end'); await wait(900);
  ok(!$(w, '.bk-next'), 'pending sheet dropped when the child opens another lesson');
  await shut(w);

  // Hidden sibling subjects are never suggested; early grades get the badge in .g1-actions.
  w = page('https://bustankids.com/g7/math/', TOP, { bustan_rules: JSON.stringify({ hidden: ['g7-arabic', 'g7-english'] }) });
  await wait(60); save(w, { U1L1: 90 }); await complete(w, 'U1L1'); await wait(600);
  ok(/\/g7\/science\//.test($(w, '.bk-next-alt').getAttribute('href')), 'hidden subjects skipped for the suggestion');
  await shut(w);
  w = page('https://bustankids.com/g1/math/', '<div class="g1-topbar"><span class="j-topbar-title">رحلتي</span><div class="g1-actions"></div></div><main id="app"></main>');
  await wait(60);
  ok($(w, '.g1-actions .bk-learn'), 'badge in the early-grades top bar');
  await shut(w);
  console.log('PASS learner-shell: ' + checks + ' checks');
})().catch(e => { console.error(e); process.exitCode = 1; });
