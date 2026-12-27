// Run: node tests/problem-report.cjs. problem.js: the «أبلغ عن مشكلة» button and the automatic errors, on every subject page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const src = read('problem.js'), profiles = read('profiles.js'), sync = read('sync.js'), php = read('backend/app/Http/Controllers/Api/ProblemController.php');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
// loading: a separate file, cached for offline with the version profiles.js asks for
ok(profiles.includes("new URL('problem.js',me)"), 'profiles.js loads problem.js');
const subjects = fs.readdirSync(root).filter(d => /^g\d+$/.test(d)).flatMap(g => fs.readdirSync(path.join(root, g)).filter(s => fs.existsSync(path.join(root, g, s, 'sw.js'))).map(s => g + '/' + s));
assert.equal(subjects.length, 32); checks++;
for (const s of subjects) {
  const v = read(s + '/index.html').match(/profiles\.js\?v=([\w.-]+)/)[1];
  ok(read(s + '/sw.js').includes('../../problem.js?v=' + v), s + ': sw.js caches problem.js with the version of profiles.js (' + v + ')');
}
// the lesson never depends on it
ok(/^\(function\(\)\{\s*'use strict';\s*try\{/m.test(src) && /\}catch\(e\)\{\}\s*\}\)\(\);\s*$/.test(src), 'the whole file is inside try/catch');
// progress keys are not touched: only its own device keys are written
const keys = [...src.matchAll(/(?:QK|EK|NK)='(\w+)'/g)].map(m => m[1]).sort();
assert.deepEqual(keys, ['bk_pr_e', 'bk_pr_n', 'bk_pr_q']); checks++;
ok(!/localStorage\.(setItem|removeItem|clear)/.test(src.replace(/const LS=.*\n/, '')), 'every write goes through put()');
ok([...src.matchAll(/put\((\w+)/g)].every(m => ['QK', 'EK'].includes(m[1])), 'put() is used for its own keys only');
// no name or email is attached
ok(!/student_name|\.email|account\.name/.test(src) && src.split("['name']").length === 2 && /const myName=.*\['name'\]/.test(src), 'no email is read; the name is read only to hide it');
// what the page attaches is what the server keeps
const STATE = php.match(/const STATE = \[([^\]]*)\]/)[1];
for (const k of ['q', 'options', 'choice', 'answer', 'step', 'mode', 'engine', 'theme', 'offline']) ok(STATE.includes("'" + k + "'"), 'server keeps state.' + k);
for (const c of [...src.matchAll(/\['(answer|typo|media|broken|other)',/g)].map(m => m[1])) ok(read('backend/app/Models/ProblemReport.php').includes("'" + c + "'"), 'category ' + c);
// failures of saving and syncing are announced, and the sync message has no ids
ok(/bustan:problem',\{detail:\{k:'save'/.test(profiles), 'profiles.js announces a failed save');
ok(/bustan:problem',\{detail:\{k:'api'.*replace\(\/\\d\+\/g,'#'\)/.test(sync), 'sync.js announces a server error without ids');
for (const g of ['g1', 'g2']) ok(read(g + '/shared/early.js').includes("dataset.at=(sourceLesson(item)||lesson).id"), g + ' dialog says which lesson is open');

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('problem-report: ' + checks + ' static checks passed (jsdom not installed; DOM test skipped)'); process.exit(0); }
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const page = async (html, url, { rules, name, online = true, status = 201 } = {}) => {
    const dom = new jsdom.JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true }), w = dom.window, sent = [], errs = [];
    w.HTMLElement.prototype.getBoundingClientRect = function () { return this.closest('[hidden]') ? { width: 0, height: 0 } : { width: 100, height: 40 }; };
    w.HTMLDialogElement && (w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }, w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); });
    let on = online; Object.defineProperty(w.navigator, 'onLine', { get: () => on }); w.BK_PR_TEST = 1; if (rules) w.BUSTAN_RULES = rules;
    if (name) w.PROFILES = { current: () => ({ id: 'p1', name }) }; w.LEARNER = { lessonFromHash: (c, h) => (h.match(/^#\/u\/(\w+)/) || [])[1] || null, lessonTitle: (c, id) => id === 'U2L1' ? 'ضرب الكسور' : null };
    w.fetch = async (u, o) => { if (!on) throw new TypeError('Failed to fetch'); if (/err$/.test(u)) errs.push(...JSON.parse(o.body).items); else if (/report$/.test(u)) sent.push(Object.fromEntries(o.body)); return { ok: status < 300, status: status, json: async () => ({ message: 'سبب' }) }; };
    w.eval(src); await wait(60);
    return { w, d: w.document, sent, errs, net: v => { on = v; w.dispatchEvent(new w.Event(v ? 'online' : 'offline')); }, status: v => { status = v; } };
  };
  const HEAD = '<header class="top"><div class="stats"><a class="mini bc-has-lbl">الصف</a><button class="mini" id="theme"></button></div></header>';
  const Q = HEAD + '<main id="app"><div class="qz"><div class="qq">ما ناتج <span class="frac"><span>٣</span><span>٤</span></span> + ١؟</div><button class="opt sel">١</button><button class="opt">٢</button></div></main>';
  const U = 'https://bustankids.com/g5/math/#/u/U2L1';
  const send = async (p, cat = 'answer') => { p.d.querySelector('.bk-flag').click(); p.d.querySelector('.bk-pr input[value=' + cat + ']').checked = true; p.d.querySelector('.bk-pr form').dispatchEvent(new p.w.Event('submit', { cancelable: true })); await wait(40); };
  let p = await page(Q, U);
  assert.equal(p.d.querySelectorAll('.bk-flag').length, 1); checks++;
  ok(p.d.querySelector('.bk-flag').nextSibling.id === 'theme', 'the button sits beside the theme button');
  p.w.location.hash = '#/quiz'; await wait(30); // the quiz address has no lesson id: the last opened lesson is used
  await send(p); let r = p.sent[0], st = JSON.parse(r.state);
  assert.deepEqual([r.subject, r.lesson, r.title, r.category, st.q, st.options, st.choice], ['g5-math', 'U2L1', 'ضرب الكسور', 'answer', 'ما ناتج ٣/٤ + ١؟', '١ | ٢', '١']); checks++;
  ok(/^[A-Za-z0-9-]{16,40}$/.test(r.id) && p.d.querySelector('.bk-pr h2').textContent.includes('وصلنا'), 'sent and thanked'); p.w.close();
  // offline: waits on the device, then goes out once with the same id
  p = await page(Q, U, { online: false }); await send(p);
  const q = JSON.parse(p.w.localStorage.getItem('bk_pr_q')); assert.equal(q.length, 1); assert.equal(p.sent.length, 0); checks += 2;
  p.net(true); await wait(1700); assert.equal(p.sent.length, 1); assert.equal(p.sent[0].id, q[0].id); assert.equal(p.w.localStorage.getItem('bk_pr_q'), null); checks += 3;
  // busy server: stays queued. refused: the reason is shown and nothing is queued
  p.d.querySelector('.bk-pr-go').click(); p.status(429); await send(p); assert.equal(JSON.parse(p.w.localStorage.getItem('bk_pr_q')).length, 1); checks++;
  p.w.localStorage.clear(); p.d.querySelector('.bk-pr-go').click(); p.status(422); await send(p); assert.equal(p.d.querySelector('.bk-pr-e').textContent, 'سبب'); assert.equal(p.w.localStorage.getItem('bk_pr_q'), null); checks += 2; p.w.close();
  // a wrong or old lesson link draws the home page: its greeting has the child's name and is not sent, nor is the name in an answer box
  for (const [h, n] of [['أهلًا مي، <span>ما الدرس التالي؟</span>', 'مي'], ['أهلاً مي!', 'مي'], ['رحلة مي', 'مي'], ['أهلًا ضيف، ما الدرس التالي؟', null]]) {
    p = await page(HEAD + '<main id="app"><h1>' + h + '</h1><h2>وحدات الكتاب</h2></main>', 'https://bustankids.com/g5/math/#/u/U99', { name: n }); await send(p);
    assert.equal(p.sent[0].title, undefined, h); assert.ok(!JSON.stringify(p.sent[0]).includes('مي'), h); checks += 2; p.w.close();
  }
  p = await page(Q.replace('</main>', '').replace('<button class="opt">٢', '<input value="اسمي مي وميسان"><button class="opt">٢') + '</main>', U, { name: 'مي أحمد' }); await send(p);
  assert.equal(JSON.parse(p.sent[0].state).answer, 'اسمي [اسم] وميسان'); assert.equal(p.sent[0].title, 'ضرب الكسور'); checks += 2; p.w.close();
  // the admin switch
  p = await page(Q, U, { rules: { report: false } }); assert.equal(p.d.querySelectorAll('.bk-flag').length, 0); checks++;
  p.w.dispatchEvent(new p.w.CustomEvent('bustan:problem', { detail: { k: 'save', m: 'x' } })); await wait(4100); assert.equal(p.errs.length, 0); checks++; p.w.close();
  // automatic: similar ones once, ten at most, other people's scripts ignored
  p = await page(Q, U); const fail = (m, stack) => p.w.dispatchEvent(new p.w.ErrorEvent('error', { message: m, filename: 'https://bustankids.com/g5/math/core.js', error: Object.assign(new p.w.Error(m), { stack }) }));
  fail('a 1', 'at https://bustankids.com/g5/math/core.js?v=c9:1:1'); fail('a 2', 'x'); p.w.dispatchEvent(new p.w.ErrorEvent('error', { message: 'Script error.' }));
  p.w.dispatchEvent(new p.w.ErrorEvent('error', { message: 'bad', filename: 'chrome-extension://q/x.js' })); 'bcdefghijklmn'.split('').forEach(c => fail('e ' + c, 'x'));
  await wait(4200); assert.equal(p.errs.length, 10); assert.equal(p.errs.filter(e => / a \d/.test(e.m)).length, 1); assert.deepEqual([p.errs[0].k, p.errs[0].lesson, p.errs[0].v], ['js', 'U2L1', 'c9']); checks += 3; p.w.close();
  console.log('problem-report: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
