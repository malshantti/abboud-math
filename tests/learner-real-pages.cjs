'use strict';
// Round 2 (learner layer): the real subject pages in jsdom, with their own index.html and scripts.
// - g8 English (ui7e): the child passes a unit quiz through the app's own quiz screens; the app logs a date without a time
//   (d: YYYY-MM-DD). The completion must reach the journal and the «ماذا بعد» sheet (P0-2).
// - g1 math (early): the learner link #/home?l=<id> opens that lesson, in its own term (P1-3).
// Needs jsdom (skipped with a note when it is not installed, like the other DOM tests).
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const app8 = fs.readFileSync(path.join(root, 'g8/english/app.js'), 'utf8');
ok(/const today=\(\)=>new Date\(\)\.toISOString\(\)\.slice\(0,10\)/.test(app8) && /log\.push\(\{d:today\(\)/.test(app8), 'g8 English logs a UTC date without a time');
let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('learner-real-pages: ' + checks + ' checks passed (jsdom not installed; real-page test skipped)'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
// Pages load their own scripts from the repo. jsdom 27+ (CI pins 31.3.0) uses requestInterceptor; older jsdom has ResourceLoader.
// Anything outside the test host gets an empty 404, so nothing reaches the network.
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; try { return fs.readFileSync(path.join(root, decodeURIComponent(u.pathname))); } catch (e) { return /^\/content-live\//.test(u.pathname) ? fs.readFileSync(path.join(root, 'live-none.js')) : null; } }; // كما في .htaccess: لا شيء منشور = ملف فارغ
const resources = () => requestInterceptor
  ? { interceptors: [requestInterceptor(req => { const b = local(req.url), ext = new URL(req.url).pathname.split('.').pop(); return b ? new Response(b, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } }) : new Response('', { status: 404 }); })] }
  : new (class extends ResourceLoader { fetch(url) { const b = local(url); return b ? Promise.resolve(b) : null; } })();
global.window = globalThis; require(path.join(root, 'learner-index.js'));
const IDX = globalThis.BUSTAN_LESSONS.subjects;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open(code, hash, extra) {
  const d = IDX[code], vc = new VirtualConsole();
  const prof = Object.assign({ bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: JSON.stringify({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1', bustan_grade: String(d.g), ['bustan_warm_g' + d.g + '_' + d.s]: 'skip', bustan_tour_v1: '1', bustan_account: '1' }, extra || {});
  const dom = new JSDOM(fs.readFileSync(path.join(root, d.p, 'index.html'), 'utf8'), { runScripts: 'dangerously', resources: resources(), url: 'https://bustankids.com/' + d.p + hash, virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) { for (const [k, v] of Object.entries(prof)) w.localStorage.setItem(k, v); w.fetch = () => Promise.reject(new Error('offline test')); w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {}; w.BUSTAN_NEXT_DELAY = 300;
      w.requestIdleCallback = () => 0; // sync.js comfort() font scan: getComputedStyle on every element is very slow in jsdom and unrelated here
      if (w.HTMLDialogElement && !w.HTMLDialogElement.prototype.showModal) { w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); }; } } });
  const w = dom.window;
  for (let i = 0; i < 60 && !(w.JOURNAL && w.LEARNER); i++) await wait(100);
  await wait(300);
  return w;
}
const shut = async w => { await wait(50); w.requestAnimationFrame = () => 0; w.close(); };

(async () => {
  // ---------- g8 English: a unit quiz passed through the app's own screens ----------
  {
    const code = 'g8-english', unit = IDX[code].l[0][0];
    const w = await open(code, '#/home');
    ok(w.EN_APP && w.JOURNAL, 'g8 English page and the learner layer loaded');
    w.document.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
    w.location.hash = '#/q/' + unit; await wait(300);
    const S = w.EN_APP.ses();
    ok(S && S.quiz && S.qs.length > 0, 'unit quiz started: ' + (S && S.qs.length) + ' questions');
    // Keep the multiple-choice questions so the test can answer them by clicking the right option.
    S.qs = S.qs.filter(q => ['mc', 'listen', 'pic'].includes(q.type)).slice(0, 3); S.i = 0; S.ok = 0; w.EN_APP.show(); await wait(50);
    ok(S.qs.length > 0, 'multiple-choice questions to answer');
    for (let n = 0; n < 40 && w.EN_APP.ses() === S && S.i < S.qs.length; n++) {
      const q = S.qs[S.i], i = q.opts.indexOf(q.ans);
      const b = w.document.querySelector('.opt[data-i="' + i + '"]'); if (!b) break;
      b.click(); await wait(20);
      const nx = w.document.querySelector('#nx'); if (nx) nx.click(); await wait(30);
    }
    await wait(600);
    const blob = JSON.parse(w.localStorage.getItem('bustan_p_pA__' + IDX[code].k));
    ok(blob.units[unit].quiz.best >= 80 && /^\d{4}-\d{2}-\d{2}$/.test(blob.log[blob.log.length - 1].d), 'the app saved a passing quiz with a date-only log entry');
    const j = JSON.parse(w.localStorage.getItem('bustan_p_pA__bustan_journal_v1') || '{"events":[]}');
    eq(j.events.filter(e => e.type === 'lesson_complete').map(e => [e.subject, e.lesson]), [[code, unit]], 'P0-2: the completion reached the journal');
    ok(/^🔥١/.test(w.document.querySelector('.bk-learn').textContent.replace(/\s/g, '')), 'badge moved: ' + w.document.querySelector('.bk-learn').textContent);
    ok(w.document.querySelector('.bk-next'), 'the «ماذا بعد» sheet appeared after the result screen');
    await shut(w);
  }
  // ---------- g1 math: #/home?l=<id> opens the promised lesson in its own term ----------
  {
    const code = 'g1-math', C = IDX[code];
    // A term-2 lesson (the subject home shows term 1 by default).
    const w0 = await open(code, '#/home');
    const t2 = w0.document.querySelectorAll('[data-term]').length;
    await shut(w0);
    ok(t2 === 2, 'early page has a two-term picker');
    const all = C.l.map(r => r[0]);
    const w = await open(code, '#/home?l=' + encodeURIComponent(all[all.length - 1]));
    await wait(300);
    const dlg = w.document.querySelector('#g1-lesson-dialog');
    ok(dlg && dlg.hasAttribute('open'), 'the lesson dialog opened');
    ok(/الفصل الثاني/.test((w.document.querySelector('[data-term].g1-selected') || {}).textContent || ''), 'term picker moved to the lesson\'s term (2)');
    eq(w.location.hash, '#/home', 'the link is replaced by #/home (no reopen on reload)');
    await shut(w);
  }
  console.log('learner-real-pages: ' + checks + ' checks passed');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
