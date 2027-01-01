'use strict';
// What the new look needs before children see it: saving a subject for offline use, the home page offline,
// the site tour, the gift and the install card on home/.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const plain = o => JSON.parse(JSON.stringify(o)), tick = () => new Promise(r => setImmediate(r));
const js = read('home/home.js'), page = read('home/index.html'), tour = read('tour.js'), sw = read('sw.js');
const w = {}; w.window = w; vm.runInNewContext(read('catalog.js'), w); const C = plain(w.CATALOG), G = require(path.join(root, 'home/home.js'));
const media = code => { const x = {}; vm.runInNewContext(read(code.replace('-', '/') + '/media.js'), { window: x }); return plain(x.MEDIA); };

(async () => {
  // ——— 1. Which subjects have the button: exactly those with a download list, and the same cache their own worker reads ———
  const active = C.entries.filter(e => e.status === 'active').map(e => 'g' + e.grade + '-' + e.subject);
  eq(Object.keys(G.SAVE).sort(), active.filter(c => has(c.replace('-', '/') + '/media.js')).sort(), 'a button wherever there is a book to download');
  for (const [c, [pre, mb]] of Object.entries(G.SAVE)) {
    const dir = c.replace('-', '/'), worker = read(dir + '/sw.js'), files = media(c);
    ok(worker.includes(`PRE='${pre}-'`) && worker.includes("PRE+'media'"), c + ': the cache of its own worker');
    ok(files.every(u => /^(?:bookimg|audio)\/[^?#]+$/.test(u) && !/\.\.|%2e/i.test(u) && has(dir + '/' + u)), c + ': every file is accepted and exists');
    const real = files.reduce((a, u) => a + fs.statSync(path.join(root, dir, u)).size, 0) / 1e6; ok(Math.abs(real - mb) <= Math.max(1, real * .15), `${c}: the size shown (${mb}) is the real one (${real.toFixed(1)} MB)`);
  }
  // ——— 2. Files of the new lesson are in the worker of each subject, with the version the page asks for ———
  const prof = read('profiles.js'), lesson = read('home/lesson.js'), v = (s, f) => s.match(new RegExp(f.replace('.', '\\.') + "\\?v=([\\w.-]+)"))[1];
  for (const c of active) {
    const [g, s] = c.slice(1).split('-'), F = read(`g${g}/${s}/sw.js`), want = [];
    if (g === '3' && s === 'life') continue;
    if (g < 4) want.push(['lesson-early.js', v(prof, 'lesson-early.js')], ['lesson-early.css', v(prof, 'lesson-early.js')]);
    else {
      const n = v(prof, '/home/lesson.js'), own = (g === '6' || g === '8') && /math|english/.test(s);
      want.push(['lesson.js', n], ['lesson.css', n], ['home.css', lesson.match(/\['home\.css','(\w+)'\]/)[1]], ['activity.css', n]);
      if (g === '6' || g === '8') want.push(['lesson-up.js', n]);
      want.push(...(own ? [['activity-up.js', n], ['activity-up.css', n]] : [['activity.js', n]]));
      ok(F.includes('quit-confirm.js?v=' + v(lesson, 'quit-confirm.js')), c + ': the «leave?» question too');
    }
    for (const i of ['icon-' + s, 'star', 'zaytoun-water']) ok(F.includes(`"../../home/img/${i}.webp"`) && has(`home/img/${i}.webp`), `${c}: picture ${i}`);
    for (const [f, n] of want) ok(F.includes(`"../../home/${f}?v=${n}"`), `${c}: ${f}?v=${n} is saved with the subject`);
  }

  for (const f of ['home/lesson.js', 'home/lesson-early.js']) ok(/addEventListener\('error',e=>\{const t=e\.target;if\(t&&t\.tagName==='IMG'/.test(read(f)), f + ': a picture that did not arrive is hidden, not shown broken');

  // ——— 3. Saving, run for real against a fake network and cache ———
  const src = js.slice(js.indexOf("const SAVED='bustan_saved_v1'"), js.indexOf('/* ———————— الرئيسية بدون إنترنت'));
  function rig(o) {
    const store = { ...(o.store || {}) }, boxes = new Map(Object.entries(o.caches || {}).map(([k, a]) => [k, new Map(a.map(u => [u, 1]))])), asked = [], regs = [], list = media('g4-science').slice(0, 30);
    const node = () => ({ textContent: '', hidden: false, disabled: false, innerHTML: '', firstChild: { style: {} } }), parts = {}, box = { dataset: { save: 'g4-science' }, classList: { toggle(k, on) { box.ok = on; } }, querySelector: q => parts[q] || (parts[q] = node()) };
    const ctx = {
      A: G, CATALOG: C, $: q => (q === '#save' ? box : null), J: (k, d) => (k in store ? JSON.parse(store[k]) : d), set: (k, x) => { store[k] = x; }, location: { href: 'https://x.test/home/' }, URL, AbortController, setTimeout, clearTimeout, Promise, Error, Set,
      navigator: { onLine: !o.offline, serviceWorker: o.noWorker ? undefined : { getRegistration: async u => (o.known ? { scope: u, active: {} } : { scope: 'https://x.test/', active: {} }), register: async u => { regs.push(u); return { active: {} }; } } },
      fetch: async u => { asked.push(u); if (o.stop && asked.length > o.stop && /bookimg|audio/.test(u)) throw Error('net'); return { ok: !(o.noIndex && /media\.js$/.test(u)), text: async () => 'window.MEDIA=' + JSON.stringify(o.list || list) + ';' }; },
    };
    ctx.caches = { has: async k => boxes.has(k), open: async k => { if (!boxes.has(k)) boxes.set(k, new Map()); const m = boxes.get(k); return { match: async u => m.get(u), put: async u => { if (o.full && m.size >= o.full) { const e = Error('q'); e.name = 'QuotaExceededError'; throw e; } m.set(u, 1); }, keys: async () => [...m.keys()] }; } };
    ctx.window = ctx; vm.runInNewContext(src + '\nthis.save=save;this.paintSave=paintSave;this.BS=BS', ctx);
    return { ctx, store, boxes, asked, regs, list, box, o, msg: () => parts['.msg'].textContent, btn: () => parts['[data-save-btn]'].textContent, title: () => parts.h3.textContent };
  }
  const saved = r => JSON.parse(r.store.bustan_saved_v1 || '{}')['g4-science'];
  let r = rig({}); await r.ctx.save('g4-science');
  eq([r.regs, r.boxes.get('g4sc-media').size, saved(r), r.title()], [['https://x.test/g4/science/sw.js'], 30, 30, 'المادة محفوظة على هذا الجهاز'], 'everything saved, and the worker of the subject is installed (not taken for the one of the whole site)');
  ok([...r.boxes.get('g4sc-media').keys()].every(u => u.startsWith('https://x.test/g4/science/')), 'under the addresses the lessons ask for');
  r = rig({ known: true }); await r.ctx.save('g4-science'); eq(r.regs, [], 'a subject opened before keeps its worker');
  r = rig({ stop: 12 }); await r.ctx.save('g4-science'); ok(saved(r) === undefined && r.boxes.get('g4sc-media').size === 11 && /^حُفظ ١١ من ٣٠ ملفًا/.test(r.msg()) && r.btn() === 'إكمال الحفظ', 'cut in the middle: says how much, is not marked saved');
  r.o.stop = 0; const before = r.asked.length; await r.ctx.save('g4-science'); eq([r.asked.length - before, saved(r)], [1 + 19, 30], 'going on downloads only what is missing');
  r = rig({ full: 5 }); await r.ctx.save('g4-science'); ok(/لا توجد مساحة كافية/.test(r.msg()) && saved(r) === undefined && r.asked.length < 15, 'device full: says so and stops');
  r = rig({ offline: true }); await r.ctx.save('g4-science'); ok(/لا يوجد إنترنت/.test(r.msg()) && !r.asked.length, 'no internet'); r = rig({ noWorker: true }); await r.ctx.save('g4-science'); ok(/لا يحفظ المواد/.test(r.msg()), 'a browser that cannot');
  r = rig({ noIndex: true }); await r.ctx.save('g4-science'); ok(/لم يبدأ الحفظ/.test(r.msg()) && saved(r) === undefined, 'no list');
  r = rig({ list: ['https://evil.test/a.webp', '../math/bookimg/a.webp', 'bookimg/../../x.js', 'bookimg/%2e%2e/x.js', 'app.js'] }); await r.ctx.save('g4-science'); eq(r.asked.length, 1, 'only files of this subject');
  r = rig({ store: { bustan_saved_v1: '{"g4-science":30}' }, caches: { 'g4sc-media': ['a', 'b'] } }); r.ctx.paintSave(); eq(r.title(), 'المادة محفوظة على هذا الجهاز', 'remembered'); for (let i = 0; i < 9; i++) await tick(); eq([r.btn(), saved(r)], ['إكمال الحفظ', undefined], 'and checked: the browser may drop files when space is short');
  eq([...js.matchAll(/data-save="\$\{c\}"/g)].length, 1, 'one card'); ok(/getRegistration\(base\)/.test(js), 'asks for the subject scope');

  // ——— 4. The worker of the whole site leaves these downloads to the subject's own cache, and nothing else ———
  const on = {}, sx = { URL, Response, location: { origin: 'https://x.test' }, self: { registration: { scope: 'https://x.test/' }, addEventListener: (n, f) => { on[n] = f; } }, setTimeout, clearTimeout, fetch: async () => new Response('x'), caches: { match: async () => null, open: async () => ({ put: async () => {} }) } };
  vm.runInNewContext(sw, sx); const taken = (u, cache) => { let t = false; on.fetch({ request: { url: 'https://x.test/' + u, method: 'GET', mode: 'cors', cache }, respondWith: p => { t = true; p.catch(() => {}); }, waitUntil: p => p.catch(() => {}) }); return t; };
  eq([taken('g4/science/bookimg/a.webp', 'reload'), taken('g7/arabic/audio/a.mp3', 'reload'), taken('g4/science/bookimg/a.webp', 'default'), taken('g4/science/core.js', 'reload'), taken('home/home.js', 'reload')], [false, false, true, true, true], 'no second copy of the book');

  // ——— 5. The home page offline: kept by visiting it, asked again after each new version ———
  ok(/serviceWorker\.register\('\.\.\/sw\.js'\)/.test(page), 'home/ installs the site worker'); ok(/controllerchange',\(\)=>setTimeout\(warm/.test(js) && /setTimeout\(warm,3000\)/.test(js) && /net&&net\.saveData/.test(js), 'after opening, after a new version, and not when saving data');
  ok(/new Set\(\['\.\/',\.\.\.own,/.test(js), 'the page itself and its files');

  // ——— 6. Gift, install card and tour on home/ ———
  const ver = (t, f) => (t.match(new RegExp(f.replace('.', '\\.') + '\\?v=(\\w+)')) || [])[1], front = read('index.html');
  for (const f of ['gift.js', 'app-install.js']) eq([ver(page, f), !!ver(page, f)], [ver(front, f), true], f + ': on home/ too, same version as the front page'); eq(ver(read('login.html'), 'gift.js'), ver(front, 'gift.js'), 'gift.js on the login page'); eq(ver(sw, 'app-install.js'), ver(front, 'app-install.js'), 'app-install.js in sw.js');
  ok(/dataset\.entry='student'/.test(js) && /dataset\.entry==='student'/.test(read('app-install.js')), 'the install card waits for the child\'s page');
  ok(/\.bt-ov\.on,\.gm-back/.test(read('app-install.js')) && /dialog\[open\],\.gm-back,\.bk-sheet/.test(tour), 'one window at a time');
  ok(/login\\\.html\|\^\\\/home\\\//.test(read('gift.js')), 'the gift button stays on home/');
  // The tour speaks about things that are on the page.
  const steps = k => plain(vm.runInNewContext('(' + tour.slice(tour.indexOf('var STEPS=') + 10, tour.indexOf('\n// الطفل في الصفحة')).trim().replace(/;$/, '') + ')'))[k];
  const L0 = require(path.join(root, 'learner.js')); vm.runInNewContext(read('learner-index.js'), w); const IDX = plain(w.BUSTAN_LESSONS.subjects), U = {}; vm.runInNewContext(read('home/subjects.js'), { window: U });
  const L = Object.assign({}, L0, { codes: () => Object.keys(IDX), summarize: (c, x) => L0.summarize(c, x, IDX), lessonStates: (c, x) => L0.lessonStates(c, x, IDX), lessonTitle: (c, i) => L0.lessonTitle(c, i, IDX), lessonHref: (c, i) => L0.lessonHref(c, i, IDX) });
  const build = (grade, open) => G.build({ C, L, read: () => null, grade, me: { name: 'ليان' }, acct: { grade }, ent: () => 'ok', hidden: () => false, j: { days: {}, last: null }, st: { streak: 0, stars: 0 }, open, index: IDX, outline: G.outline(IDX, plain(U.BUSTAN_UNITS)), now: Date.now() });
  const mark = { '.go': 'class="go"', '.steps li': 'class="steps"', '.subj+.go': 'class="go"', '.tools': 'class="tools"', '.unitbox summary': 'unitbox', '.units header': 'class="units"', '#save': 'id="save"' };
  const there = (h, el) => [].concat(el).some(q => { const a = /^nav a\[href="(#\w+)"\]$/.exec(q); ok(a || mark[q], 'known: ' + q); return h.includes(a ? `href="${a[1]}"` : mark[q]); });
  eq(steps('garden').length, 5, 'home: five steps'); eq(steps('gsubject').length, 4, 'subject: four steps');
  for (let g = 1; g <= 8; g++) { const h = G.shell(build(g), 'home'); for (const s of steps('garden')) ok(there(h, s.el), `grade ${g}: «${s.t}» is on the home page`); }
  for (const c of active) { const h = G.shell(build(+c[1], c), c); for (const s of steps('gsubject')) eq(there(h, s.el), s.el !== '#save' || c in G.SAVE, `${c}: «${s.t}»`); }
  ok(/data-tour-replay/.test(G.VIEWS.family(build(4))), 'the parents\' page opens it again'); ok(/if\(G\)\{garden\(\);return\}/.test(tour), 'no floating button on home/');
  // The same versions in every page.
  eq([...new Set([...front.matchAll(/tour\.js\?v=\w+of(\d)/g)].map(m => m[1]))].length, 1, 'tour.js version');

  // ——— 7. Grades 1 and 2: the «next» arrow points left, as Arabic reads ———
  for (const g of ['g1', 'g2']) ok(/arrow:'<path d="M37 13 18 32l19 19M18 32h36"\/>'/.test(read(g + '/shared/art.js')), g + ': arrow'); ok(!/be-flip/.test(read('home/lesson-early.js') + read('home/lesson-early.css')), 'and is not turned a second time');
  console.log('garden-ready: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
