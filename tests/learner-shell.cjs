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
// P1-4: the sheet sits below profiles.js (9999) and sync.js (10000+) blocking overlays.
ok(+css.match(/\.bk-next\{[^}]*z-index:(\d+)/)[1] < 9999, 'sheet z-index below the account and profile overlays');
// P2-13: the learner files' version (LN) is the same in shell.js, entry.js and every service worker that precaches them.
{
  const LN = shell.match(/const LN='([^']+)'/)[1];
  eq(read('entry.js').match(/const LN='([^']+)'/)[1], LN, 'entry.js LN matches shell.js');
  const sws = ['sw.js'].concat(fs.readdirSync(root).filter(d => /^g\d$/.test(d)).flatMap(g => fs.readdirSync(path.join(root, g)).map(s => g + '/' + s + '/sw.js')).filter(f => fs.existsSync(path.join(root, f))));
  for (const f of sws) { const src = read(f); for (const m of src.matchAll(/(learner-index|learner|journal)\.js\?v=([A-Za-z0-9]+)/g)) eq(m[2], LN, f + ' precaches ' + m[1] + '.js with LN'); }
}

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('learner-shell: ' + checks + ' checks passed (jsdom not installed; DOM test skipped)'); process.exit(0); }
const libs = ['profiles.js', 'learner-index.js', 'learner.js', 'journal.js'].map(read);
const prof = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: JSON.stringify({ id: 'pA', t: 1 }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1' };
const TOP = '<header class="top"><div class="stats"><span class="pill"><b id="hstreak">3</b></span><span class="pill"><b id="hpts">120</b></span><span class="pill lvl">م٢</span></div></header><main id="app"></main>';
function page(url, markup, local, delay = 300) {
  const dom = new jsdom.JSDOM('<!doctype html><html lang="ar" dir="rtl"><head></head><body>' + markup + '</body></html>', { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  if (delay != null) w.BUSTAN_NEXT_DELAY = delay; // the real wait (2.5 s, so the child sees the result screen) is checked once below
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
  await w.LEARNER.store.set('bustan_journal_v1', JSON.stringify(w.JOURNAL.blank())); // registered key: reset through the per-child writer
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

  // ---------- round 2 ----------
  // P1-4: a blocking overlay that opens while the sheet is shown (sync.js «kicked», maintenance, the profiles.js alert)
  // closes the sheet and releases its focus trap.
  for (const make of [
    d => { const e = d.createElement('div'); e.id = 'bustan-kicked'; e.setAttribute('role', 'alertdialog'); return e; },
    d => { const e = d.createElement('div'); e.id = 'bustan-maint'; e.setAttribute('role', 'alertdialog'); return e; },
    d => { const e = d.createElement('aside'); e.setAttribute('role', 'alert'); e.textContent = 'تغيّر ملف الطالب في تبويب آخر'; return e; }]) {
    w = page('https://bustankids.com/g7/math/', TOP); await wait(60);
    save(w, { U1L1: 90 }); await complete(w, 'U1L1'); await wait(500);
    ok($(w, '.bk-next'), 'sheet shown');
    const wall = make(w.document); const btn = w.document.createElement('button'); wall.append(btn); w.document.body.append(wall);
    await wait(80);
    ok(!$(w, '.bk-next'), 'sheet yields to ' + (wall.id || 'the profile alert'));
    btn.focus();
    const tab = new w.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }); btn.dispatchEvent(tab);
    ok(!tab.defaultPrevented && w.document.activeElement === btn, 'focus trap released: Tab works in the overlay');
    await shut(w);
  }
  // Escape closes the sheet without reaching the app's own handlers.
  w = page('https://bustankids.com/g7/math/', TOP); await wait(60);
  let appSaw = 0; w.document.addEventListener('keydown', e => { if (e.key === 'Escape') appSaw++; });
  save(w, { U1L1: 90 }); await complete(w, 'U1L1'); await wait(500);
  ok($(w, '.bk-next-stars').getAttribute('role') === 'img', 'stars announced as one image with a label');
  ok(/^أحسنت! أتممت الدرس/.test($(w, '#bk-next-t').textContent), 'neutral Arabic (no masculine fatha): ' + $(w, '#bk-next-t').textContent);
  w.document.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  ok(!$(w, '.bk-next') && appSaw === 0, 'Escape handled by the sheet only');
  // A lesson outside the subject index (early «الأساسيات») gets no sheet.
  await complete(w, 'NOT-IN-INDEX'); await wait(500);
  ok(!$(w, '.bk-next'), 'no sheet for a lesson without a title in the index');
  await shut(w);
  // The real wait: the sheet does not cover the result screen right away.
  w = page('https://bustankids.com/g7/math/', TOP, {}, null); await wait(60);
  save(w, { U1L1: 90 }); await complete(w, 'U1L1'); await wait(1200);
  ok(!$(w, '.bk-next'), 'not shown in the first second (the child sees the score first)');
  await wait(1700);
  ok($(w, '.bk-next'), 'shown after about 2.5 s');
  await shut(w);
  // P1-1: at launch the badge keeps the child's existing streak and stars (journal still empty).
  const today = (d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate())(new Date());
  const old = JSON.stringify({ xp: 900, streak: 20, last: today, done: { U1L1: 95 } });
  w = page('https://bustankids.com/g7/math/', TOP, { bustan_g7_math_v1: old, bustan_p_pA__bustan_g7_math_v1: old }); await wait(60);
  ok(/^🔥٢٠⭐٣$/.test($(w, '.bk-learn').textContent.replace(/\s/g, '')), 'badge keeps a 20-day subject streak at launch: ' + $(w, '.bk-learn').textContent);
  ok(/٢٠ يومًا/.test($(w, '.bk-learn').getAttribute('aria-label')), 'accessible label too');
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
