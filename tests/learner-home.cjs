'use strict';
// Learner Home v1 (entry.js + #student-home): the continue card deep-links to the exact lesson, one «اليوم»
// suggestion per started subject, a progress ring per subject of the child's grade, one streak and one star count,
// and the old picker stays below as «كل المواد». Static checks always run; rendering needs jsdom.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const html = read('index.html'), entry = read('entry.js'), welcome = read('welcome.js'), sw = read('sw.js');
ok(/<section id="learn" class="learn hidden" aria-labelledby="learn-h">/.test(html), '#learn section in #student-home');
ok(/id="all-h"[^>]*>كل المواد</.test(html), '«كل المواد» heading before the picker');
ok(html.indexOf('id="learn"') < html.indexOf('id="s1h"'), 'learner home comes before the picker');
ok(/script\('entry\.js\?v=ln2hb1pg2sc3lm4'\)/.test(welcome) && sw.includes('"entry.js?v=ln2hb1pg2sc3lm4"'), 'entry.js cache token matches welcome.js and sw.js');
ok(/entry\.css\?v=ln1hb1/.test(html) && sw.includes('"entry.css?v=ln1hb1"'), 'entry.css cache token matches');
ok(/'learner-index\.js','learner\.js','journal\.js'/.test(entry), 'entry.js loads the learner files itself (welcome.js script list unchanged)');
ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(entry), 'no emoji in entry.js');

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('learner-home: ' + checks + ' checks passed (jsdom not installed; rendering test skipped)'); process.exit(0); }
const body = html.slice(html.indexOf('<div class="wrap" id="student-home"'), html.indexOf('<script src="welcome.js'));
const libs = ['profiles.js', 'catalog.js', 'learner-index.js', 'learner.js', 'journal.js'].map(read);
const prof = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: JSON.stringify({ id: 'pA', t: 1 }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1' };
const day = (off = 0) => { const d = new Date(Date.now() - off * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const journal = (last, days) => JSON.stringify({ version: 1, days: days || {}, events: [], last });
function hub(local) {
  const dom = new jsdom.JSDOM('<!doctype html><html lang="ar" dir="rtl"><head></head><body><a class="skip" href="#main">x</a>' + body + '</body></html>', { url: 'https://bustankids.com/?hub=1', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  for (const [k, v] of Object.entries(local || {})) w.localStorage.setItem(k, v);
  libs.forEach(s => w.eval(s));
  w.eval(entry);
  return w;
}
const $ = (w, s) => w.document.querySelector(s), $$ = (w, s) => [...w.document.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const both = (k, v) => ({ [k]: v, ['bustan_p_pA__' + k]: v });

(async () => {
  // 1. Child in grade 7 who opened U1L2 of math (not done yet) after finishing U1L1; arabic started too.
  const math = JSON.stringify({ xp: 30, done: { U1L1: 90 }, log: [{ t: Date.now() - 3e5, k: 'U1L1', pc: 90 }] });
  const ar = JSON.stringify({ xp: 10, done: { U1L1: 80, U1L2: 75 }, log: [{ t: Date.now() - 864e5, k: 'U1L2', pc: 75 }] });
  const jn = journal({ subject: 'g7-math', lesson: 'U1L2', href: '/g7/math/#/u/U1L2', t: Date.now() }, { [day()]: { abcd1234: { stars: 3, lessons: 1, answers: 5, subjects: ['g7-math'] } }, [day(1)]: { zzzz9999: { stars: 2, lessons: 1, answers: 0, subjects: ['g7-arabic'] } } });
  let w = hub(Object.assign({}, prof, { bustan_grade: '7' }, both('bustan_g7_math_v1', math), both('bustan_g7_arabic_v1', ar), both('bustan_journal_v1', jn)));
  await wait(30);
  ok(!$(w, '#learn').classList.contains('hidden'), 'learner home shown');
  ok($(w, '#resume').classList.contains('hidden'), 'old «درس اليوم» card replaced');
  ok(!$(w, '#all-h').classList.contains('hidden'), '«كل المواد» heading shown');
  eq($(w, '#ln-cont-h').textContent, 'أكمل من حيث توقفت', 'continue heading');
  const cta = $(w, '.ln-cont a.btn');
  eq(cta.getAttribute('href'), 'g7/math/#/u/U1L2', 'continue card deep-links to the exact unfinished lesson');
  ok(/أكمل الدرس/.test(cta.textContent) && /المقارنة والترتيب/.test($(w, '.ln-cont .ln-title').textContent), 'continue card names the lesson');
  const today = $$(w, '.ln-today li a');
  eq(today.map(a => a.dataset.code), ['g7-arabic'], 'one «اليوم» suggestion per other started subject');
  eq(today[0].getAttribute('href'), 'g7/arabic/#/u/U1L3', 'suggestion is the next lesson in book order');
  const rings = $$(w, '.ln-rings li a');
  eq(rings.map(a => a.dataset.code), ['g7-math', 'g7-arabic', 'g7-english', 'g7-science'], 'a ring per active subject of grade 7');
  ok(/٪/.test(rings[0].getAttribute('aria-label')) && /الرياضيات/.test(rings[0].getAttribute('aria-label')), 'ring has an Arabic accessible name with the percent');
  eq(rings[0].getAttribute('href'), 'g7/math/', 'ring opens the subject');
  ok(/يومان/.test($(w, '.ln-fire b').textContent) && $(w, '.ln-fire').classList.contains('on'), 'streak sums both devices (today + yesterday)');
  // The journal has 5 stars; the saved lessons earned 7 (math 90% = 3, arabic 80% and 75% = 2 + 2). The count never shows less than that (P1-1).
  ok(/٧ نجوم/.test($(w, '.ln-star b').textContent), 'one star count, never below the stars of saved lessons: ' + $(w, '.ln-star b').textContent);
  ok(/أتممت درسًا واحدًا من/.test(rings[0].getAttribute('aria-label')), 'ring label in correct Arabic (accusative): ' + rings[0].getAttribute('aria-label'));
  ok(/أتممت درسين من/.test(rings[1].getAttribute('aria-label')), 'two lessons: «درسين»');
  eq(cta.getAttribute('aria-describedby'), 'ln-cont-t', 'continue button described by the lesson title');
  cta.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  eq(JSON.parse(w.localStorage.getItem('bustan_last')).subject, 'math', 'click remembers the subject for the picker');
  w.close();

  // 2. Last lesson already done: the card points to the next lesson.
  w = hub(Object.assign({}, prof, { bustan_grade: '7' }, both('bustan_g7_math_v1', math), both('bustan_journal_v1', journal({ subject: 'g7-math', lesson: 'U1L1', href: '/g7/math/#/u/U1L1', t: Date.now() }))));
  await wait(30);
  eq($(w, '.ln-cont a.btn').getAttribute('href'), 'g7/math/#/u/U1L2', 'finished last lesson: next lesson');
  ok(/الدرس التالي/.test($(w, '.ln-cont a.btn').textContent), 'labelled as the next lesson');
  ok(/تبدأ اليوم/.test($(w, '.ln-fire b').textContent), 'no streak yet reads «تبدأ اليوم»');
  w.close();

  // 3. New child in grade 3: «ابدأ رحلتك» with the first lesson; rings at 0%; no «اليوم».
  w = hub(Object.assign({}, prof, { bustan_grade: '3' }));
  await wait(30);
  eq($(w, '#ln-cont-h').textContent, 'ابدأ رحلتك', 'fresh start heading');
  eq($(w, '.ln-cont a.btn').getAttribute('href'), 'g3/math/#/u/m1', 'first lesson of the first subject');
  eq($$(w, '.ln-today').length, 0, 'no «اليوم» list before any subject starts');
  ok($$(w, '.ln-rings .pc').every(p => p.textContent === '٠٪'), 'rings at zero');
  eq($$(w, '.ln-rings circle.pr').length, 0, 'a 0% ring draws no progress arc (no stray dot)');
  ok(/لم يكتمل أي درس بعد من/.test($(w, '.ln-rings li a').getAttribute('aria-label')), 'zero lessons in neutral Arabic');
  w.close();

  // 4. A subject hidden by the supervisor is left out everywhere; corrupt blobs do not break the page.
  w = hub(Object.assign({}, prof, { bustan_grade: '7', bustan_rules: JSON.stringify({ hidden: ['g7-math'] }) }, both('bustan_g7_math_v1', math), both('bustan_g7_arabic_v1', '{not json'), both('bustan_journal_v1', jn)));
  await wait(30);
  ok(!$$(w, '#learn a').some(a => a.dataset.code === 'g7-math'), 'hidden subject not suggested');
  ok($$(w, '.ln-rings li').length === 3, 'hidden subject has no ring');
  ok($(w, '.ln-cont'), 'continue card still renders (falls back to an available subject)');
  w.close();

  // 5. Child with no grade and nothing started: the picker stays primary.
  w = hub(Object.assign({}, prof));
  await wait(30);
  ok($(w, '#learn').classList.contains('hidden') && $(w, '#all-h').classList.contains('hidden'), 'nothing to show: learner home hidden');
  ok($$(w, '#grades .tile').length > 0, 'picker rendered');
  w.close();
  // 6. P1-1: at launch a child with a 20-day streak in math (journal still empty) does not see 0.
  const old = JSON.stringify({ xp: 900, streak: 20, last: (d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate())(new Date()), done: { U1L1: 95, U1L2: 80 }, log: [] });
  w = hub(Object.assign({}, prof, { bustan_grade: '7' }, both('bustan_g7_math_v1', old)));
  await wait(30);
  ok(/٢٠ يومًا/.test($(w, '.ln-fire b').textContent) && $(w, '.ln-fire').classList.contains('on'), 'existing streak kept at launch: ' + $(w, '.ln-fire b').textContent);
  ok(/٥ نجوم/.test($(w, '.ln-star b').textContent), 'stars of saved lessons shown at launch: ' + $(w, '.ln-star b').textContent);
  w.close();
  console.log('PASS learner-home: ' + checks + ' checks');
})().catch(e => { console.error(e); process.exitCode = 1; });
