#!/usr/bin/env node
/* يولّد learner-index.js: قائمة دروس كل مادة نشطة في catalog.js (المعرّف، العنوان، الوحدة) ومفتاح تقدّمها وعائلة محرّكها.
   تقرؤه learner.js في الصفحة الرئيسية وصفحات المواد لتحسب «الدرس التالي» ونسبة الإنجاز دون تحميل محتوى المادة كله.
   الاستعمال:  node tools/build-learner-index.cjs          (يكتب الملف)
              node tools/build-learner-index.cjs --check  (يفشل إن كان الملف قديمًا؛ يستعمله tests/learner-model.cjs)
   المصدر الوحيد هو ملفات المحتوى نفسها كما تحمّلها index.html لكل مادة، فلا تُخمَّن الأعداد ولا العناوين. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/* ملفات الواجهة والمحرّك لا تضيف دروسًا؛ نتخطّاها لأنها تحتاج DOM. ملفات المحتوى والإضافات (book-activities، skill-drills…) تُحمَّل بترتيبها. */
const SKIP = /(?:^|\/)(?:profiles|answer-match|ar-count|pilot|core|app|early|explore|les|g3|lab|lab5|labdata|adv|lesson-visuals|audio[\w-]*|art|language-art|life-art|zaytoun|fx|icons|narration[\w-]*|offline|basics|speech|media|en-audio-ui|qbank|sims|lsim|std|stddata|bookfig|numerals|en-num)\.js$/;

function sandbox() {
  const w = {};
  const noop = () => {};
  const el = () => ({ style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, setAttribute: noop, append: noop, appendChild: noop, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] });
  Object.assign(w, {
    console, URL, Math, JSON, Date, Promise, Set, Map,
    location: { href: 'https://bustankids.com/', hash: '', pathname: '/', search: '' },
    navigator: { onLine: true },
    document: { readyState: 'complete', addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], createElement: el, head: el(), body: el(), documentElement: el() },
    addEventListener: noop, removeEventListener: noop, setTimeout: noop, clearTimeout: noop,
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop }
  });
  w.window = w; w.self = w; w.globalThis = w;
  return vm.createContext(w);
}
function loadSubject(dir) {
  const html = read(dir + 'index.html');
  const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"?]+)(?:\?[^"]*)?"/g)].map(m => m[1]).filter(s => !/^https?:/.test(s) && !SKIP.test(s));
  const ctx = sandbox();
  /* CFG يُعرَّف في سكربت داخلي في index.html (مواد core وg3)؛ نقرؤه كما هو. */
  const cfg = html.match(/CFG\s*=\s*(\{[^}]*\})/);
  if (cfg) vm.runInContext('window.CFG=' + cfg[1], ctx);
  for (const s of srcs) {
    const file = path.posix.normalize(dir + s);
    try { vm.runInContext(read(file), ctx, { filename: file }); } catch (e) { if (process.env.DEBUG) console.error(file, e.message); /* إضافة تحتاج DOM: لا تضيف دروسًا */ }
  }
  return ctx;
}
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const SECTIONS = [['read', 'القراءة'], ['poem', 'النص الشعري'], ['grammar', 'القواعد'], ['balagha', 'البلاغة'], ['imla', 'الإملاء'], ['khatt', 'الخط'], ['taabir', 'التعبير']];

function describe(entry) {
  const dir = entry.path, ctx = loadSubject(dir), code = 'g' + entry.grade + '-' + entry.subject;
  const out = { g: entry.grade, s: entry.subject, p: dir };
  if (ctx.G1_COURSE) {
    /* early (g1/g2): الدروس غير المدموجة بترتيب الوحدات؛ «optional» يتخطّاها الدرس التالي كما في early.js. */
    const C = ctx.G1_COURSE, merged = {}, l = [];
    C.units.forEach(u => u.lessons.forEach(x => {
      if (x.mergedInto) { (merged[x.mergedInto] = merged[x.mergedInto] || []).push(x.id); return; }
      l.push([x.id, clean(x.title), clean(u.title)].concat(x.optional ? [1] : []));
    }));
    Object.assign(out, { f: 'early', k: C.key, l });
    if (Object.keys(merged).length) out.m = merged;
  } else if (ctx.G3) {
    Object.assign(out, { f: 'g3', k: ctx.CFG.key, l: ctx.G3.units.flatMap(u => u.les.map(x => [x.id, clean(x.t), clean(u.t)])) });
  } else if (ctx.UNITS && ctx.CFG) {
    const science = ctx.CFG.subject === 'science' || !!ctx.CFG.lesmode;
    if (science) Object.assign(out, { f: 'core', k: ctx.CFG.key, l: ctx.UNITS.flatMap(u => u.les.map(x => [x.id, clean(x.t), clean(u.t)])) });
    else Object.assign(out, { f: 'sec', k: ctx.CFG.key, l: ctx.UNITS.flatMap(u => {
      const unitTitle = clean((u.sec.read || Object.values(u.sec)[0]).t);
      return SECTIONS.filter(([k]) => u.sec[k]).map(([k, t]) => [u.id + ':' + k, t, unitTitle]);
    }) });
  } else if (ctx.CURR) {
    const key = (read(dir + 'app.js').match(/KEY='([^']+)'/) || [])[1];
    Object.assign(out, { f: 'ui7m', k: key, l: ctx.CURR.semesters.flatMap(s => s.units.flatMap(u => u.lessons.filter(x => !/تمارين عامة/.test(x.title)).map(x => [x.id, clean(x.title), clean(u.title)]))) });
  } else if (ctx.ENC) {
    const key = (read(dir + 'app.js').match(/KEY='([^']+)'/) || [])[1];
    Object.assign(out, { f: 'ui7e', k: key, l: ctx.ENC.units.map(u => [u.id, clean(u.title), u.revision ? 'Revision' : 'Unit ' + u.n]) });
  } else throw new Error('Unknown engine family for ' + code);
  if (!out.k || !out.l.length) throw new Error('No key or lessons for ' + code);
  /* عناوين الوحدات مرة واحدة في u، وكل درس يشير إلى رقم وحدته: [المعرّف، العنوان، رقم الوحدة، 1 إن كان اختياريًا]. */
  const units = [];
  out.l = out.l.map(([id, title, unit, opt]) => { let i = units.indexOf(unit); if (i < 0) i = units.push(unit) - 1; return opt ? [id, title, i, 1] : [id, title, i]; });
  out.u = units;
  return [code, out];
}

function build() {
  const cat = {}; vm.runInNewContext(read('catalog.js'), { window: cat });
  const subjects = {};
  for (const e of cat.CATALOG.entries.filter(e => e.status === 'active')) {
    const [code, d] = describe(e); subjects[code] = d;
  }
  return '/* مولَّد بـ tools/build-learner-index.cjs من محتوى المواد؛ لا تحرّره يدويًا. أعد توليده بعد تغيير دروس أي مادة. */\n' +
    'window.BUSTAN_LESSONS=' + JSON.stringify({ v: 1, subjects }) + ';\n';
}
module.exports = { build, loadSubject, describe };
if (require.main === module) {
  const text = build(), file = path.join(root, 'learner-index.js');
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (cur !== text) { console.error('learner-index.js is stale: run node tools/build-learner-index.cjs'); process.exit(1); }
    console.log('learner-index.js is current');
  } else { fs.writeFileSync(file, text); console.log('wrote learner-index.js', text.length, 'bytes'); }
}
