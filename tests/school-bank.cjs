// Run: node tests/school-bank.cjs. The lessons a teacher can set (backend/resources/school/bank) are lessons the site has:
// each id exists, grade 1 questions are still in their lesson, and the page opens the lesson the homework links to.
// If this fails after a lesson got a new id: put the new id in the bank, and the old one in SchoolTasks::RENAMED, because saved
// homework keeps the id it was given. build-bank.cjs rebuilds the subjects that have UNITS; the grade 1 banks are edited by hand.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), dir = 'backend/resources/school/bank/';
const snap = require('../tools/content-snapshot.cjs').build(root), J = JSON.stringify, list = a => [...a].join(', ');
const idsOf = (rows, code) => new Set(rows.filter(r => r.subject === code).map(r => String(r.id)));
const banks = Object.fromEntries(fs.readdirSync(path.join(root, dir)).map(f => [f.replace('.json', ''), JSON.parse(read(dir + f))]));
const php = read('backend/app/Support/SchoolTasks.php');

// ———— every id is on the site ————
// These four banks name a lesson U3L1 where the site has the unit U3 or its section P1U1:read (SchoolTasks::siteLesson).
const SECTION = { L1: 'read', L2: 'grammar', L3: 'poem' };
const site = (code, id) => /^g[68]-arabic$/.test(code) ? id.replace(/^(P\d+U\d+)(L[123])$/, (_, u, l) => u + ':' + SECTION[l]) : /^g[68]-english$/.test(code) ? id.replace(/^(U\d+)L\d+$/, '$1') : id;
let n = 0;
for (const [code, units] of Object.entries(banks)) {
  const lessons = idsOf(snap.lessons, code), known = idsOf(snap.units, code), ids = units.flatMap(u => u.les.map(l => l.id));
  assert.ok(lessons.size && ids.length, code + ': the site has this subject');
  assert.equal(list(ids.filter(id => !lessons.has(site(code, id)))), '', code + ': bank lessons the site does not have');
  assert.equal(list(units.map(u => u.id).filter(id => !known.has(id))), '', code + ': bank units the site does not have');
  assert.equal(new Set(ids).size, ids.length, code + ': a lesson is in the bank once');
  n += ids.length;
}

// ———— old ids of saved homework ————
const block = /const RENAMED = \[([\s\S]*?)\n    \];/.exec(php);
assert.ok(block, 'SchoolTasks::RENAMED');
let old = 0;
for (const [, code, rows] of block[1].matchAll(/'(g\d-[a-z]+)' => \[([\s\S]*?)\]/g)) {
  const lessons = idsOf(snap.lessons, code), inBank = new Set(banks[code].flatMap(u => u.les.map(l => l.id)));
  for (const [, from, to] of rows.matchAll(/'([\w:-]+)' => '([\w:-]+)'/g)) {
    assert.ok(!lessons.has(from) && !inBank.has(from), code + '/' + from + ' is an old id');
    assert.ok(lessons.has(to) && inBank.has(to), code + '/' + from + ' leads to a lesson that is there: ' + to);
    old++;
  }
}
assert.ok(old >= 28, 'the 28 ids the grade 1 Arabic bank had until December 2026');

// ———— grade 1 questions are still in their lesson ————
let qs = 0;
const text = c => String(c && c.label !== undefined ? c.label : c);
for (const code of ['g1-arabic', 'g1-english']) for (const u of banks[code]) for (const l of u.les) {
  const row = snap.lessons.find(x => x.subject === code && x.id === l.id), d = JSON.parse(row.payload);
  assert.deepEqual([row.unit, d.title], [u.id, l.t], code + '/' + l.id + ': the same unit and title');
  for (const [q, options, right, page] of l.q) {
    const t = d.tasks.find(t => t.choices && t.prompt === q), why = code + '/' + l.id + ': ' + q;
    assert.ok(t, why + ' is not in the lesson');
    assert.equal(options[right], text(t.choices[t.answer]), why + ' has the same answer');
    assert.equal(page, d.page, why + ' is on the same page');
    qs++;
  }
}

// ———— the link in «واجباتي» opens the lesson ————
// SchoolProgressFamiliesTest checks that grade 1 homework links to #/home?l=<id>; here the real page opens each of them.
let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('school-bank: ' + n + ' lessons, ' + old + ' old ids, ' + qs + ' grade 1 questions (jsdom not installed; opening them skipped)'); process.exit(0); }
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let opened = 0;
  for (const code of ['g1-arabic', 'g1-english']) {
    const p = code.replace('-', '/') + '/', html = read(p + 'index.html');
    const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"?#]+)[^>]*>/g)].map(m => path.posix.join(p, m[1])).filter(f => !f.startsWith('content-live/'));
    const vc = new jsdom.VirtualConsole(), bank = banks[code].flatMap(u => u.les);
    const w = new jsdom.JSDOM(html.replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://bustankids.com/' + p + '#/home?l=' + bank[0].id, virtualConsole: vc, pretendToBeVisual: true }).window;
    for (const [k, v] of Object.entries({ bustan_profiles: J([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: J({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1' })) w.localStorage.setItem(k, v);
    w.fetch = () => Promise.reject(new Error('offline test')); w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.requestIdleCallback = () => 0;
    if (!w.HTMLDialogElement.prototype.showModal) { w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); }; }
    for (const f of srcs) if (fs.existsSync(path.join(root, f))) w.eval(read(f));
    const title = () => { const d = w.document.querySelector('#g1-lesson-dialog'); return d && d.hasAttribute('open') ? d.textContent : ''; };
    for (let i = 0; i < 40 && !title(); i++) await wait(50);
    for (const [i, l] of bank.entries()) {
      if (i) { const d = w.document.querySelector('#g1-lesson-dialog'); if (d) d.removeAttribute('open'); w.location.hash = '#/home?l=' + l.id; for (let k = 0; k < 20 && !title(); k++) await wait(10); }
      assert.ok(title().includes(l.t), code + '/' + l.id + ': the page opens «' + l.t + '»');
      opened++;
    }
    w.requestAnimationFrame = () => 0; w.close();
  }
  console.log('school-bank: ' + n + ' lessons are on the site, ' + old + ' old ids lead to one, ' + qs + ' grade 1 questions are in their lesson, ' + opened + ' links open it');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
