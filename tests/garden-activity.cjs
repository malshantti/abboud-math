'use strict';
// The lab, the adventures and the basics in the new look (home/activity.js) for grades 4, 5 and 7: today's activity pages, moved piece by piece into the shell of home/lesson.js, behind the same
// trial switch as home/. This file guards what must never break: children keep today's pages, the file saves nothing itself, and the pieces of today's pages that it looks for are still there.
// The walk through every activity in a real browser, and the comparison of what is saved in both looks, are described in docs/PROJECT-LOG.md (phase 18, part 2).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));
let checks = 0; const ok = (v, m) => { checks++; assert.ok(v, m); }, eq = (a, b, m) => { checks++; assert.deepEqual(a, b, m); };
const js = read('home/activity.js'), css = read('home/activity.css'), lesson = read('home/lesson.js'), prof = read('profiles.js');
const SUBJECTS = ['g4', 'g5', 'g7'].flatMap(g => ['math', 'arabic', 'english', 'science'].map(s => [g, s])).concat(['g6', 'g8'].flatMap(g => ['arabic', 'science'].map(s => [g, s])));

// ——— 1. Who gets it ———
const hook = prof.match(/try\{\(function\(\)\{\r?\n var m=[\s\S]*?\}\)\(\)\}catch\(e\)\{\}/)[0];
const account = (kind, extra) => Object.assign({ bustan_account: '{"email":"a@b.test"}', bustan_roster: JSON.stringify({ email: 'a@b.test', access: { kind }, students: [] }) }, extra);
const trial = () => account('staff', { bustan_garden: '1' });
function visit(pathname, hash, store) {
  const cls = new Set(), added = [], on = {}, w = { location: { pathname, search: '', hash, replace: u => { w.location.hash = u; } }, history: { state: null, replaceState: (a, b, u) => { w.location.hash = u; } }, addEventListener() {}, clearTimeout() {}, setTimeout() {}, JSON,
    localStorage: { getItem: k => (k in store ? store[k] : null), removeItem: k => { delete store[k]; } },
    document: { querySelector: () => null, createElement: t => ({ t, setAttribute() {} }), head: { appendChild() {} }, body: { appendChild: e => added.push(e) }, documentElement: { classList: { add: c => cls.add(c), remove: c => cls.delete(c) } }, addEventListener: (t, f) => { on[t] = f; } } }; w.window = w;
  vm.createContext(w); vm.runInContext(hook, w); if (on.DOMContentLoaded) on.DOMContentLoaded();
  return { w, src: added.map(e => e.src), wait: cls.has('bl-wait'), hash: w.location.hash, fail: () => { added.find(e => e.onerror).onerror(); return [cls.has('bl-wait'), w.location.hash]; } };
}
for (const [g, s] of SUBJECTS) for (const h of ['#/lab', '#/play/U1', '#/basics', '#/b/glossary']) { const v = visit(`/${g}/${s}/`, h, trial()); ok(v.wait && v.hash === h && v.src.some(x => /^\/home\/activity\.js\?v=\w+$/.test(x)), `${g} ${s} ${h}`); }
for (const h of ['#/adv/tf/U1', '#/adv/mission/U1/all', '#/vq/U1', '#/sq/U1L1', '#/l/x-prime']) { const v = visit('/g4/math/', h, trial()); eq([v.hash, v.wait], ['#/wait', true], h + ' waits, or today\'s page would start its questions first'); eq(v.fail(), [false, h], 'the file did not arrive: today\'s page opens the same link'); }
for (const kind of ['trial', 'free', 'open', 'paid', 'expired', 'school']) { const v = visit('/g5/math/', '#/adv/tf/U1', account(kind, { bustan_garden: '1' })); eq([v.src, v.wait, v.hash, Object.getOwnPropertyDescriptor(v.w, 'APP')], [[], false, '#/adv/tf/U1', undefined], kind + ': today\'s page, untouched'); }
for (const p of ['/g3/math/', '/g1/arabic/']) { const v = visit(p, '#/lab', trial()); ok(v.src.length === 1 && /lesson-early\.js/.test(v.src[0]) && !Object.getOwnPropertyDescriptor(v.w, 'APP'), 'grades 1 to 3 have their own file (tests/garden-early.cjs): ' + p); }
{ const v = visit('/g5/math/', '#/play', trial()), seen = []; vm.runInContext('window.APP={quiz:(q,m)=>{window.seen(q,m)}}', Object.assign(v.w, { seen: (q, m) => seen.push(m) }));
  v.w.APP.quiz([1], 'a'); eq(seen, ['a'], 'without the new look, a round opens in today\'s screen'); v.w.BL_QUIZ = () => false; v.w.APP.quiz([1], 'b'); eq(seen, ['a', 'b'], 'also when the new screen refuses it'); v.w.BL_QUIZ = () => true; v.w.APP.quiz([1], 'c'); eq(seen, ['a', 'b'], 'the new screen took it'); }

// ——— 2. Files ———
const asked = ['/g4/math/', '/g6/arabic/', '/g6/math/'].flatMap(p => visit(p, '#/lab', trial()).src), ver = s => (asked.map(x => x.match(/^\/home\/(.+)\?v=(\w+)$/)).find(m => m && m[1] === s) || [])[2]; ok(ver('activity.js') && ver('activity.js') === ver('lesson.js'), 'one version for activity.js and lesson.js');
ok(/BL_ACT&&!DRV\?\[\['activity\.css',V\]\]/.test(lesson), 'lesson.js brings activity.css with its own version');
{ // moving between two new pages turns the look off and on at once: the stylesheets must not be touched (each change of media downloads them again)
  const links = [{ href: '/g6/arabic/core.css', media: '', dataset: {} }, { href: '/home/home.css', media: 'not all', dataset: {} }]; let writes = 0;
  links.forEach(l => { let m = l.media; Object.defineProperty(l, 'media', { get: () => m, set: x => { writes++; m = x; } }); }); const cls = new Set(), jobs = [];
  const w = vm.createContext({ H: { classList: { contains: c => cls.has(c), toggle: (c, on) => { on ? cls.add(c) : cls.delete(c); } } }, DRV: null, left() {}, root: null, mine: [links[1]], $$: s => s.includes('data-blm') ? links.filter(l => l.dataset.blm != null) : links, queueMicrotask: f => jobs.push(f) });
  vm.runInContext(lesson.slice(lesson.indexOf('function skin(on){'), lesson.indexOf('// ———— أجزاء الدرس')) + ';this.skin=skin', w); const run = () => { while (jobs.length) jobs.shift()(); };
  w.skin(true); eq(links.map(l => l.media), ['not all', 'all'], 'the new look on'); writes = 0; w.skin(false); w.skin(true); run(); eq([writes, links.map(l => l.media)], [0, ['not all', 'all']], 'off and on at once: nothing is downloaded again');
  w.skin(false); run(); eq([links.map(l => l.media), links[0].dataset.blm], [['all', 'not all'], undefined], 'leaving for today\'s page: its own stylesheets are back'); }
for (const n of ['lab', 'basket', 'teacher']) ok(has(`home/img/zaytoun-${n}.webp`), n); ok(has('home/img/star.webp'), 'star');
ok(!/light-dark\(|:has\(|color-mix\(|@container|\ddvh/.test(css) && !/\{[^{}@]*&/.test(css), 'css for old phones'); ok(!/\p{Extended_Pictographic}/u.test(css + js), 'no emoji');
ok(css.split('\n').every(l => !/^\.(?:btn|card|scene|sheet)\b[^.]*\{/.test(l)), 'home.css pieces are not redefined');

// ——— 3. It only reads ———
ok(!/localStorage|sessionStorage|addXP|\.save\(|\.xp\s*[-+]?=(?!=)/.test(js), 'nothing is saved here'); ok(!/S\.(?:done|seen|log|qs|ok)(?:\[[^\]]*\])?\s*(?:[-+]?=(?!=)|\+\+|--)/.test(js), 'progress is only read');
for (const g of ['g6', 'g8']) { const ar = read(g + '/arabic/ar.js'), sc = read(g + '/science/sc.js'); // what the new pages look for in today's pages
  for (const id of ['foundation-start', 'foundation-check', 'foundation-next', 'foundation-close', 'nextw']) ok(ar.includes('id="' + id + '"') && (id === 'foundation-start' || js.includes('#' + id)), g + ' arabic ' + id);
  for (const k of ['imla', 'sarf']) ok(ar.includes("back:'#/l/" + k + "'"), g + ' arabic: a round of ' + k + ' returns to its page'); ok(/id="go"/.test(ar) && /id="go"/.test(sc) && /l\.sim===id/.test(js), g + ': start buttons and the lesson of a simulation'); }
ok(/key:m\.key,log:m\.title/.test(js) && /n:run\.log\|\|run\.title/.test(lesson), 'the log keeps the title that today\'s page writes');
ok(/const safe=f=>function\(\.\.\.a\)\{try\{f\(\.\.\.a\)\}catch\(e\)\{[\s\S]{0,120}K\.off\(\)[\s\S]{0,60}A\.render\(\)\}\}/.test(js), 'an error brings today\'s page back');

// ——— 4. What activity.js looks for in today's pages. If one of these changes, change activity.js with it ———
const all = d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js') && f !== 'sw.js').map(f => read(d + '/' + f)).join('\n'); let labs = 0;
for (const [g, s] of SUBJECTS) {
  const d = `${g}/${s}`, code = all(d); for (const x of ['explore-hero', 'id="unit-scope"', 'R.lab', 'R.play', 'R.basics', 'R.after_adv', 'R.after_l', 'source-note']) ok(code.includes(x), `${d}: ${x}`);
  if (/id="rq"/.test(code)) ok(/انتهى الوقت/.test(code), d + ': the end of the race'); if (/id="dq"/.test(code)) ok(/انتهى التدريب/.test(code), d + ': the end of the drill'); if (/id="mres"/.test(code)) ok(/class="end|\bend"/.test(code), d + ': the end of the matching game');
  // The shell is #bl: a field with the same id in an activity would be taken for it.
  const w = {}; w.window = w; if (has(d + '/labdata.js')) vm.runInNewContext(read(d + '/labdata.js'), w); // grades 6 and 8 list their activities in the page itself
  const items = (w.LAB || {}).items || []; labs += items.length;
  // (Some subjects carry a copy of the bars tool that none of their activities opens.)
  if (items.some(i => i.k === 'bars')) ok(!/id=\\?["']bl(?:-[\w]+)?\\?["']/.test(code) && !/['"]bl['"]\s*,\s*['"]/.test(code), d + ': no activity uses the id of the new shell');
}
ok(labs > 100, 'many activities were read: ' + labs);

// ——— 5. Math and English of grades 6 and 8 have their own engine, so their own file: home/activity-up.js moves the live pieces of today's page and never rebuilds them ———
const up = read('home/activity-up.js'), upCss = read('home/activity-up.css');
for (const g of ['g6', 'g8']) for (const [s, hs] of [['math', ['#/lab', '#/lab/bs', '#/game', '#/play', '#/teach', '#/detective', '#/village', '#/board', '#/coach', '#/basics']], ['english', ['#/lab/tm', '#/play', '#/adv/A1', '#/detective', '#/basics', '#/found', '#/f/F1', '#/listen/U1', '#/speak/U1']]]) for (const h of hs) {
  const v = visit(`/${g}/${s}/`, h, trial()); eq([v.src.map(x => x.replace(/^\/home\/|\.js\?v=\w+$/g, '')), v.wait, v.hash], [['lesson-up', 'activity-up', 'lesson'], true, h], `${g} ${s} ${h}`); eq(v.fail(), [false, h], 'the first file did not arrive: today\'s page shows');
  for (const kind of ['trial', 'paid', 'school']) { const c = visit(`/${g}/${s}/`, h, account(kind, { bustan_garden: '1' })); eq([c.src, c.wait, c.hash], [[], false, h], kind + ': today\'s page, untouched'); } }
eq(['activity-up.js', 'lesson-up.js'].map(ver), [ver('lesson.js'), ver('lesson.js')], 'one version for the files of the new look'); ok((lesson.match(/'activity-up\.css',V\]/) || []).length === 1, 'lesson.js brings activity-up.css with its own version');
ok(!/localStorage(?!\.getItem\()|sessionStorage|addXP|\.save\(|\.xp\s*[-+]?=(?!=)/.test(up), 'progress is read, and nothing is saved here either'); ok(!/\p{Extended_Pictographic}/u.test(up + upCss), 'no emoji in activity-up'); ok(!/light-dark\(|:has\(|color-mix\(|@container|\ddvh/.test(upCss) && !/\{[^{}@]*&/.test(upCss), 'activity-up.css for old phones');
ok(/catch\(e\)\{[^}]*bad\[h\]=1;off\(\);K\.skin\(false\);dispatchEvent\(new HashChangeEvent\('hashchange'\)\)/.test(up), 'an error brings today\'s page back');
{ const inPages = (d, ids) => { const code = all(d); for (const id of ids) ok(code.includes('id="' + id + '"') && up.includes('#' + id), `${d}: #${id}`); };
  for (const g of ['g6', 'g8']) { inPages(g + '/math', ['tact', 'cact', 'rgo']); inPages(g + '/english', ['achk']); ok(all(g + '/math').includes('id="labroot"'), g + ' math: the tool'); } }
ok(/id="pcG"/.test(read('g6/math/lab.js')) && /#pcG\{width:100%\}#bl #pcG \.fcell\{[^}]*box-shadow/.test(upCss), 'the grid of one hundred has a width and visible squares');
console.log('garden-activity ok ' + checks + ' checks');
