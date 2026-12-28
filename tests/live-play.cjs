// Run: node tests/live-play.cjs. Labs and adventures added in the panel (live-play.js): asked for only when there are some, never counted
// or mixed with the lessons, drawn under the subject's own, and played to the end. The second half needs jsdom.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), { hash } = require('../live-merge.js');
const php = read('backend/app/Support/MadeLessons.php'), js = read('live-play.js');

// the panel offers exactly what the page can play, and text of the panel is never read as HTML
const offered = [.../PLAYS = \[([^;]*)\];/.exec(php)[1].matchAll(/'(\w+)' =>/g)].map(m => m[1]), played = [...js.slice(js.indexOf('const PLAY = {')).matchAll(/^    (\w+)\(it, body, end\) \{/gm)].map(m => m[1]);
assert.deepEqual([...offered].sort(), [...played].sort()); assert.equal(offered.length, 5);
assert.doesNotMatch(js, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
assert.doesNotMatch(js, /speechSynthesis/);
// the window's names are its own: a page that uses the same class would lay its rules on it
const own = [...new Set([...js.matchAll(/\.(bxp[\w-]*)/g)].map(m => m[1]))]; assert.ok(own.length > 15);
for (const f of require('node:child_process').execFileSync('git', ['ls-files', '*.css', '*.js', '*.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(f => f && !/^(backend|tests|tools|docs|content)\//.test(f) && f !== 'live-play.js' && fs.existsSync(path.join(root, f)))) assert.ok(!/\bbxp\b/.test(read(f)), f + ' uses the name bxp');

const items = { quiz: [1, 2, 3].map(n => ({ q: 'سؤال ' + n, o: ['خطأ', 'صحيح ' + n, 'غيره'], a: 1, ex: 'شرح', img: '' })), match: [['أ', '١'], ['ب', '٢'], ['ج', '٣'], ['د', '٤'], ['هـ', '٥'], ['و', '٦'], ['ز', '٧']],
  order: ['يلعب الطفل في الحديقة', 'The boy plays football.'], cards: [['وجه', 'ظهر'], ['<b>', 'اثنان'], ['ثلاثة', 'أربعة']], steps: [{ h: 'أولًا', b: 'نقيس.', img: '' }, { h: '', b: 'نكتب.', img: 'bookimg/p1.webp' }] };
const list = offered.map((play, n) => ({ id: (n % 2 ? 'adv' : 'lab') + '-x' + (n + 1), play, t: 'نشاط ' + play, s: 'وصف', items: items[play], ...(play === 'steps' ? { facts: [['عبارة صحيحة', 1, ''], ['عبارة خاطئة', 0, 'لأن']] } : {}) }));
const file = (d, key) => { const t = JSON.stringify(d); return 'BUSTAN_LIVE(' + JSON.stringify(key) + ',1,"' + hash(t) + '",' + JSON.stringify(t) + ')'; };
const live = (play, more = {}) => ({ lessons: Object.fromEntries(list.map(x => [x.id, { data: x }])), order: {}, hidden: { units: [], lessons: [] }, play, ...more });

// one subject of each way of writing lessons
let subjects = 0;
for (const [dir, content] of [['g1/math', ['content.js']], ['g3/math', ['content.js']], ['g4/science', ['content.js']], ['g6/arabic', ['content.js']], ['g6/math', null], ['g6/english', null]]) {
  const html = read(dir + '/index.html'), all = [...html.matchAll(/<script[^>]* src="([^"?]+)/g)].map(m => m[1]), cut = all.indexOf('../../live-merge.js'), files = (content || all.slice(0, cut)).filter(f => all.indexOf(f) < cut && !f.startsWith('../../'));
  const run = d => {
    const asked = [], w = { console, URL, location: { pathname: '/' + dir + '/', hash: '' }, document: { currentScript: { src: 'https://x.test/live-merge.js?v=9' }, createElement: () => ({}), head: { appendChild: s => asked.push(s.src) }, addEventListener() {} } }; w.window = w; vm.createContext(w);
    for (const f of files) { try { vm.runInContext(read(path.posix.normalize(dir + '/' + f)), w); } catch (e) {} }
    vm.runInContext(read('live-merge.js'), w); vm.runInContext(file(d, dir.replace('/', '-')), w);
    const data = ['G1_COURSE', 'G3', 'UNITS', 'CURR', 'CONTENT', 'ENC'].map(k => w[k]); assert.ok(data.some(Boolean), dir + ' has its lessons'); return { w, asked, data: JSON.stringify(data) };
  };
  const none = run(live([])), some = run(live(list.map(x => x.id), { open: 'adv-x2' })), odd = run(live(['gone', 'lab-x1', 3]));
  assert.deepEqual([none.asked, none.w.BUSTAN_PLAY], [[], undefined], dir + ': nothing to play, nothing to load');
  assert.deepEqual(some.asked, ['https://x.test/live-play.js?v=9'], 'the same version as live-merge.js');
  assert.deepEqual([some.w.BUSTAN_PLAY.subject, some.w.BUSTAN_PLAY.items.length, some.w.BUSTAN_PLAY.open], [dir.replace('/', '-'), 5, 'adv-x2']);
  assert.equal(odd.w.BUSTAN_PLAY.items.length, 1);
  assert.equal(some.data, none.data, dir + ': the lessons are as they were'); subjects++;
}
console.log('live-play: ' + subjects + ' subjects, ' + offered.length + ' kinds, lessons untouched');

let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIPPED: playing them (jsdom not resolvable)'); return; }
(async () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><main id="app"><h1>المختبر</h1></main></body></html>', { url: 'https://x.test/g4/science/#/lab', runScripts: 'outside-only', pretendToBeVisual: true }), w = dom.window, d = w.document;
  const D = w.HTMLDialogElement.prototype; D.showModal = function () { this.setAttribute('open', ''); }; D.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
  const wait = (n = 40) => new Promise(r => setTimeout(r, n)), $ = q => [...d.querySelectorAll(q)], text = q => $(q).map(e => e.textContent).join('|');
  w.PROFILES = { current: () => ({ id: 'p1' }) }; w.BUSTAN_PLAY = { subject: 'g4-science', items: list, open: null }; w.eval(js); await wait();
  const page = async h => { w.location.hash = h; await wait(); d.getElementById('app').innerHTML = '<h1>صفحة</h1>'; await wait(60); };
  assert.equal($('.bxp-tile').length, 3); await page('#/play'); assert.deepEqual($('.bxp-tile').map(e => e.dataset.id), ['adv-x2', 'adv-x4']); await page('#/home'); assert.equal($('.bxp-more').length, 0);
  const button = t => { const b = $('dialog button').find(e => e.textContent === t && !e.disabled); assert.ok(b, t + ' in ' + text('dialog')); b.click(); };
  const next = () => { const b = $('dialog .bxp-go').find(e => /^(التالي|التالية|النتيجة|الجولة التالية)$/.test(e.textContent)); if (b) b.click(); return !!b; };
  const PLAY = {
    quiz(x, right) { for (const _ of x.items) { const n = /سؤال (\d)/.exec(text('.bxp-q'))[1]; button(right ? 'صحيح ' + n : 'خطأ'); assert.match(text('.bxp-say'), right ? /صحيح/ : /الجواب: صحيح \d/); next(); } },
    match(x, right) { for (let left = x.items.length; left;) { const a = $('.bxp-two>div')[0].querySelector('button:not(:disabled)'), p = x.items.find(i => i[0] === a.textContent); if (!right) { const b = [...$('.bxp-two>div')[1].querySelectorAll('button:not(:disabled)')].find(e => e.textContent !== p[1]); if (b) { a.click(); b.click(); assert.match(text('.bxp-say'), /ليسا زوجًا/); } } a.click(); button(p[1]); left--; next(); } },
    order(x, right) { for (const _ of x.items) { const s = x.items.find(s => s.split(' ').length === $('.bxp-row [data-k]').length && s.split(' ').includes($('.bxp-row [data-k]')[0].textContent)), w1 = s.split(' '); assert.equal($('.bxp-line')[0].getAttribute('dir'), /^[A-Z]/.test(s) ? 'ltr' : 'rtl');
      const type = ws => ws.forEach(t => [...$('.bxp-row')[1].querySelectorAll('[data-k]')].find(e => e.textContent === t).click()); button('تحقّق'); assert.match(text('.bxp-say'), /كل الكلمات/);
      if (!right) { type(w1.slice().reverse()); button('تحقّق'); assert.match(text('.bxp-say'), /ليس هذا الترتيب/); while ($('.bxp-line [data-k]').length) $('.bxp-line [data-k]')[0].click(); } type(w1); button('تحقّق'); assert.match(text('.bxp-say'), /صحيح/); next(); } },
    cards(x, right) { if (!right) { $('.bxp-card')[0].click(); button('أراجعها'); } for (const _ of x.items) { const c = $('.bxp-card')[0], p = x.items.find(i => i[0] === c.textContent); c.click(); assert.equal(c.textContent, p[1]); button('عرفتها'); } },
    steps(x, right) { button('الخطوة التالية'); assert.equal($('.bxp-pic')[0].getAttribute('src'), 'bookimg/p1.webp'); button('السابقة'); button('الخطوة التالية'); button('أتوقّع ثم أتحقّق'); for (const _ of x.facts) { const yes = /صحيحة/.test(text('.bxp-q')); button(yes === right ? 'أتوقّع: صحيحة' : 'أتوقّع: خاطئة'); next(); } }
  };
  const score = { quiz: 0, match: 0, order: 0, cards: null, steps: 0 }, box = () => (JSON.parse(w.localStorage.getItem('bustan_play_best')) || {}).p1 || {};
  for (const right of [false, true, false]) for (const x of list) {
    const was = box()['g4-science/' + x.id]; await page(x.id.startsWith('lab') ? '#/lab' : '#/play'); $('.bxp-tile').find(e => e.dataset.id === x.id).click(); PLAY[x.play](x, right);
    assert.equal($('.bxp-end').length, 1, x.play + ' comes to its end'); const now = box()['g4-science/' + x.id];
    if (score[x.play] === null) assert.equal(now, undefined); else if (right) assert.equal(now, 100); else if (was === undefined) assert.ok(now < 100, x.play); else assert.equal(now, 100, 'the best result stays');
    button('مرّة أخرى'); assert.equal($('.bxp-end').length, 0); button('إغلاق'); await wait(30); assert.equal($('dialog').length, 0);
    if (now !== undefined) assert.match($('.bxp-tile').find(e => e.dataset.id === x.id).textContent, /أفضل نتيجة/);
  }
  // another child on the same device has results of their own; a page that changes closes what is open
  w.PROFILES.current = () => ({ id: 'p2' }); await page('#/play'); assert.equal($('.bxp-best').length, 0);
  $('.bxp-tile')[0].click(); assert.equal($('dialog').length, 1); w.location.hash = '#/home'; await wait(60); assert.equal($('dialog').length, 0);
  console.log('live-play: every kind played to its end, wrong and right'); w.close();
})().catch(e => { console.error(e); process.exit(1); });
