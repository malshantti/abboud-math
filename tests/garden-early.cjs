'use strict';
// The new lesson for grades 1 to 3 (home/lesson-early.js + .css): a look laid over today's lesson, behind the same trial switch as home/. This file guards what must never break:
// children keep today's lesson; the layer never scores, saves, plays sound or hides the hooks other files read; its colours stay those of home.css.
// Since phase 18 it also covers المختبر, المغامرات and الأساسيات of the same grades: a header, a banner and a footer around today's own page.
// The walk through all 1031 lessons in a real browser, with the saved progress compared, is described in docs/PROJECT-LOG.md (phase 17).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'), has = f => fs.existsSync(path.join(root, f));
let checks = 0; const ok = (v, m) => { checks++; assert.ok(v, m); }, eq = (a, b, m) => { checks++; assert.deepEqual(a, b, m); };
const js = read('home/lesson-early.js'), css = read('home/lesson-early.css'), home = read('home/home.css'), prof = read('profiles.js'), e1 = read('g1/shared/early.js'), e2 = read('g2/shared/early.js'), core = read('g3/shared/core.js'), g3 = read('g3/shared/g3.js');

// ——— 1. Who gets it ———
const hook = prof.match(/try\{\(function\(\)\{\n var m=[\s\S]*?\}\)\(\)\}catch\(e\)\{\}/)[0];
const account = (kind, extra) => Object.assign({ bustan_account: '{"email":"a@b.test"}', bustan_roster: JSON.stringify({ email: 'a@b.test', access: { kind }, students: [] }) }, extra);
function visit(pathname, hash, store, search) {
  const cls = new Set(), added = [], on = {}, late = [], w = { location: { pathname, search: search || '', hash, replace: u => { w.location.hash = u; } }, history: { state: null, replaceState() {} }, addEventListener() {}, clearTimeout() {}, setTimeout: (f, ms) => { late.push([f, ms]); }, JSON,
    localStorage: { getItem: k => (k in store ? store[k] : null), removeItem: k => { delete store[k]; } },
    document: { querySelector: () => null, createElement: t => ({ t, setAttribute(k, v) { this[k] = v; } }), head: { appendChild() {} }, body: { appendChild: e => added.push(e) }, documentElement: { classList: { add: c => cls.add(c), remove: c => cls.delete(c) } }, addEventListener: (t, f) => { on[t] = f; } } }; w.window = w;
  vm.runInNewContext(hook, w); if (on.DOMContentLoaded) on.DOMContentLoaded(); return { from: added.map(e => e['data-from'])[0], src: added.map(e => e.src), wait: cls.has('bl-wait'), hash: w.location.hash, fail: () => { added[0].onerror(); return cls.has('bl-wait'); }, late: () => { late.filter(l => l[1] === 5000).forEach(l => l[0]()); return cls.has('bl-wait'); } };
}
const trial = () => account('staff', { bustan_garden: '1' }), PAGES = [];
for (const g of [1, 2]) for (const s of ['math', 'arabic', 'english', 'life']) PAGES.push([`/g${g}/${s}/`, '#/home?l=x']);
for (const s of ['math', 'arabic', 'english', 'science']) for (const h of ['#/u/x', '#/s/x/0', '#/test/x']) PAGES.push([`/g3/${s}/`, h]);
for (const g of [1, 2]) for (const s of ['math', 'arabic', 'english', 'life']) for (const h of ['#/lab', '#/play', '#/basics']) PAGES.push([`/g${g}/${s}/`, h]);
for (const s of ['math', 'arabic', 'english', 'science']) for (const h of ['#/lab', '#/l/x', '#/play', '#/adv/race', '#/basics', '#/b/x']) PAGES.push([`/g3/${s}/`, h]);
for (const [p, h] of PAGES) {
  const v = visit(p, h, trial()); ok(v.src.length === 1 && /^\/home\/lesson-early\.js\?v=\w+$/.test(v.src[0]) && v.wait && v.hash === h && v.from === h, p + h + ': and tells the file where the child came from'); eq(v.fail(), false, 'the file did not arrive: today\'s lesson shows'); eq(visit(p, h, trial()).late(), false, 'never hidden longer than five seconds');
  for (const kind of ['trial', 'free', 'open', 'paid', 'expired', 'school']) { const c = visit(p, h, account(kind, { bustan_garden: '1' })); eq([c.src, c.wait, c.hash], [[], false, h], kind + ': today\'s lesson, untouched'); }
  eq(visit(p, h, account('staff')).src, [], 'the admin who did not choose the trial'); eq(visit(p, h, trial(), '?garden=0').src, [], 'garden=0');
}
for (const [p, h] of [['/g1/math/', '#/report'], ['/g2/life/', '#/report'], ['/g3/math/', '#/place'], ['/g3/arabic/', '#/ach'], ['/g3/life/', '#/lab']]) eq(visit(p, h, trial()).wait, false, 'other pages are never hidden ' + h);
ok(!visit('/g4/math/', '#/u/U1L1', trial()).src.some(s => /early/.test(s)), 'grades 4 to 8 keep their own file');

// ——— 2. Only a look: no saving, no scoring, no sound, no answers ———
ok(!/localStorage|sessionStorage|\.save\(|addXP|BUSTAN_REPORT|new Audio|\.play\(|fetch\(|XMLHttp/.test(js), 'the layer writes and plays nothing');
ok(!/\.oo\b|task\.answer|\.ck\.a\b/.test(js), 'and does not know the answers'); ok(!/\.innerHTML=''|replaceChildren/.test(js), 'and empties nothing');
ok(/catch\(e\)\{look\(false\)\}/.test(js), 'an error brings today\'s look back');
eq([...new Set([...js.matchAll(/\.log\[|S\.(\w+)/g)].map(m => m[1]).filter(Boolean))], ['log'], 'reads the last result only');

// ——— 3. The parts it reads are still drawn by the engines ———
for (const [n, e] of [['g1', e1], ['g2', e2]]) for (const x of ['g1-lesson-dialog', 'class="g1-modal-head"', 'class="g1-progress"', 'aria-valuemax=', 'aria-valuenow', 'class="g1-modal-body"', 'id="g1-activity-title"', 'class="g1-actionbar"', 'class="g1-finish g1-finish-', 'g1-finish-actions', 'g1-stars-lg']) ok(e.includes(x), n + ' ' + x);
for (const f of ['g1/shared/art.js', 'g2/shared/art.js']) { const a = read(f).match(/arrow:'([^']+)'/)[1], in$ = js.match(/\/\^(<path d="m27[^/]*)\//)[1]; ok(a.startsWith(in$), 'the arrow it turns round: ' + f); }
for (const x of ['id="qx"', 'class="qbar"', 'class="track"', 'id="qchk"', 'id="fb"', 'page qz end card', 'id="endh"', 'id="again"']) ok(core.includes(x), 'g3 ' + x);
for (const x of ['class="g3-dots"', 'row g3-nav', 'class="btn big" href="#/s/', 'class="mut small"', 'id="go"', 'card hero']) ok(g3.includes(x), 'g3 ' + x);
ok(/'#g1-lesson-dialog>\.g1-progress'/.test(e1) && !/append\(bar|prepend\(bar|bar\.remove/.test(js), 'early.js finds its progress bar where it left it');
ok(/setAttribute\('data-lesson-title',title\(id\)\)/.test(js) && /\[data-lesson-title\]/.test(read('report-log.js')), 'the quick questions are logged under the lesson, not under an activity heading');
ok(/\.ltop/.test(read('problem.js')) && /'ltop be-top'/.test(js), 'the report button finds its place'); ok(/classList\.contains\('be'\)/.test(read('tour.js')), 'the tour of today\'s page stays away');

// ——— 4. المختبر, المغامرات, الأساسيات ———
for (const [n, e] of [['g1', e1], ['g2', e2]]) for (const x of ['class="j-workspace" data-route="', 'id="main"', 'j-page-intro', 'j-basics-hero', 'j-adventure-card', 'j-adventure-image', "'finish'", "location.hash='/home'"]) ok(e.includes(x), n + ' activities: ' + x);
ok(/data-action="adventure"|'adventure'/.test(e1) && /data-action="adventure"|'adventure'/.test(e2), 'the button that starts an adventure');
for (const x of ['id="rgo"', 'id="rbox"', 'class="g3-match"', 'g3-cards', 'card g3-lab', 'id="go"', 'class="grid"']) ok(g3.includes(x), 'g3 activities: ' + x);
for (const z of ['lab', 'basket', 'teacher']) ok(has(`home/img/zaytoun-${z}.webp`) && js.includes(`'${z}'`), 'the picture on the banner: ' + z);
ok(!/j-adventure-card button/.test(css + js) && /\.au-row\{position:relative;z-index:1\}/.test(css), 'in English the listen buttons on a card stay small and can be pressed');
ok(/class="g3-match"/.test(g3) && /!\(b\.closest&&b\.closest\('\.g3-match'\)\)\)setTimeout/.test(read('report-log.js')), 'in the matching game a solved pair is not reported as the right answer of another card');
ok(/function refit\(c\)/.test(js) && /if\(c\)refit\(c\)/.test(js) && /lineWidth/.test(js), 'the drawing board is measured again after the look arrives, so the line stays under the finger');
ok(/data-action=finish\][^\n]*route\(\);if\(k\)setTimeout\(\(\)=>\{if\(location\.hash==='#\/home'\)location\.replace\('#\/'\+k\)\},0\)/.test(js), 'after an adventure the child returns to the list, before profiles.js sees #/home');
ok(/setTimeout\(go,30\)/.test(prof), 'and profiles.js still waits long enough for that');

// ——— 5. Files and colours ———
for (const s of ['math', 'arabic', 'english', 'science', 'life']) ok(has(`home/img/icon-${s}.webp`), s);
for (const f of ['zaytoun-water', 'zaytoun-teacher', 'star']) ok(has(`home/img/${f}.webp`), f);
for (const s of ['any-0', 'any-1', ...['math', 'arabic', 'english', 'science', 'life'].flatMap(s => [2, 3, 4].map(n => s + '-' + n))]) for (const d of 'dn') ok(has(`home/art/${s}-${d}.webp`), s + d);
const tokens = (t, sel) => { const i = t.indexOf(sel); assert.ok(i >= 0, sel); return Object.fromEntries([...t.slice(i, t.indexOf('}', i)).matchAll(/(--[\w-]+):([^;]+)/g)].map(m => [m[1], m[2]])); };
for (const [a, b] of [['html.be{', ':root{'], ['html.be[data-theme=dark]{', ':root[data-theme=dark]{']]) { const mine = tokens(css, a), base = tokens(home, b); let n = 0; for (const k of ['--bg', '--surface', '--sunken', '--line', '--line-strong', '--ink', '--ink-2', '--brand', '--brand-hover', '--brand-edge', '--on-brand', '--brand-soft', '--brand-ink', '--focus', '--sun-soft', '--sun-ink', '--info-soft', '--info', '--sky1', '--sky2', '--haze', '--hills', '--grass']) { eq(mine[k], base[k], a + k + ' as in home.css'); n++; } ok(n === 23, a); }
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*\}/g, '').replace(/@media[^{]*\{/g, '').split('}').map(r => r.split('{')[0].trim()).filter(Boolean);
ok(rules.length > 100 && rules.every(r => r.split(/,(?![^(]*\))/).every(s => s.trim().startsWith('html.be'))), 'every rule waits for html.be: today\'s look cannot change');
ok(/html\.be\{overflow-x:hidden\}/.test(css), 'the full-width bars add no sideways scrollbar on a computer');
ok(!/light-dark\(|:has\(|color-mix\(|@container|\ddvh/.test(css), 'css for old phones'); ok(!/\p{Extended_Pictographic}/u.test(css + js), 'no emoji');
for (const m of css.matchAll(/font(?:-size)?:[^;}]*?(\d*\.?\d+)(rem|px)/g)) ok(+m[1] * (m[2] === 'rem' ? 16 : 1) >= 14, 'text is never under 14px: ' + m[0]);
console.log(`garden-early: ${checks} checks passed`);
