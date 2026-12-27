'use strict';
// Grade 7 math, part 2: units 7 (الهندسة والقياس) and 8 (الاحتمالات), added in content-u7-u8.js (AI-written, not teacher-reviewed).
// Checks: the units load after content.js without touching any existing lesson id; lesson shape and page numbers (only the
// official table-of-contents pages and pages we hold as book images); every new generator answer is recomputed here from
// the question text; the lesson quiz builds; lesson totals, the learner index and the review registry include the 10 lessons;
// cache tokens; and (with jsdom) the real subject page shows the units, a lesson and its quiz.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), cp = require('node:child_process'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), dir = path.join(root, 'g7/math');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; }, eq = (a, b, m) => { assert.equal(JSON.stringify(a), JSON.stringify(b), m); checks++; };

// ---------- 1. load content.js + content-u7-u8.js + mgen.js + les.js, as the page does ----------
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function load(files) {
  const win = {}; win.window = win;
  win.CFG = { grade: 7, subject: 'math', key: 'k' };
  win.APP = { esc: x => String(x), ic: () => '', pick: a => a[Math.floor(Math.random() * a.length)], shuffle, S: { done: {}, seen: {} }, R: {}, quiz() {}, ar: x => String(x), save() {}, $: () => null, $$: () => [] };
  const ctx = vm.createContext(Object.assign(win, { console, Math, Date, JSON, Object, Array, String, Number, Set, Map, setTimeout() {}, document: { querySelector: () => null } }));
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  return win;
}
const W = load(['ar-count.js', 'g7/math/content.js', 'g7/math/content-u7-u8.js', 'g7/math/mgen.js', 'g7/math/les.js']);
const U = W.UNITS, MG = W.MG, G = W.APP.gen;
const base = process.env.CACHE_BASE_REF || 'origin/main';
const oldSrc = (() => { try { return cp.execFileSync('git', ['show', base + ':g7/math/content.js'], { cwd: root, encoding: 'utf8' }); } catch (e) { return null; } })();
if (oldSrc) {
  const o = {}; o.window = o; vm.runInContext(oldSrc, vm.createContext(o));
  const before = o.UNITS.map(u => u.id + ':' + u.les.map(l => l.id).join(','));
  eq(U.slice(0, o.UNITS.length).map(u => u.id + ':' + u.les.map(l => l.id).join(',')), before, 'existing units and lesson ids unchanged, in the same order');
}
eq(U.map(u => u.id), ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'], 'units 7 and 8 follow unit 6');
const all = U.flatMap(u => u.les.map(l => l.id));
eq(new Set(all).size, all.length, 'lesson ids are unique');
{ const again = load(['g7/math/content.js', 'g7/math/content-u7-u8.js', 'g7/math/content-u7-u8.js']); eq(again.UNITS.length, 8, 'loading the file twice adds nothing'); }

// Official table of contents (كتاب الطالب ج٢، elearn.edu.ps/c7/ma7-p2): title and printed page of every lesson.
const TOC = {
  U7L1: ['الزوايا الناتجة من تقاطع مستقيمين', 65], U7L2: ['الزوايا المتتامة', 69], U7L3: ['العلاقات بين الزوايا الناتجة عن مستقيمين متوازيين يقطعهما ثالث', 72],
  U7L4: ['الزوايا الداخلية للمضلع', 80], U7L5: ['الزوايا الخارجية للمضلع المنتظم', 86], U7L6: ['تمارين عامة', 90],
  U8L1: ['الحوادث وأنواعها', 95], U8L2: ['الاحتمال', 101], U8L3: ['قوانين الاحتمالات', 105], U8L4: ['تمارين عامة', 110]
};
const NEW = U.slice(6).flatMap(u => u.les);
eq(NEW.map(l => l.id), Object.keys(TOC), 'the ten new lessons, in book order');
const imgs = new Set(fs.readdirSync(path.join(dir, 'bookimg')).map(f => f.replace(/\.webp$/, '')));
for (const u of U.slice(6)) { ok(u.part === 2 && /— الجزء الثاني$/.test(u.t), u.id + ': part 2'); }
for (const l of NEW) {
  eq([l.t, l.pg - 1000], TOC[l.id], l.id + ': title and page from the book index');
  ok(!l.bmc, l.id + ': no bmc (the engine labels bmc as questions from the book; these are not)');
  ok(Array.isArray(l.pts) && l.pts.length >= 2 && l.pts.every(p => typeof p === 'string' && p.length > 10), l.id + ': main ideas');
  ok(Array.isArray(l.terms) && l.terms.every(t => t.length === 2 && t.every(s => typeof s === 'string' && s)), l.id + ': terms');
  ok(Array.isArray(l.facts) && l.facts.length >= 3 && l.facts.every(f => typeof f[0] === 'string' && (f[1] === 0 || f[1] === 1)), l.id + ': true/false facts');
  ok(l.facts.some(f => f[1] === 0) && l.facts.some(f => f[1] === 1), l.id + ': facts are not all true or all false');
  ok(Array.isArray(l.ex) && l.ex.length >= 3 && l.ex.every(e => e.length === 2 && e[0] && e[1]), l.id + ': worked examples');
  ok(l.gen.length >= 1 && l.gen.every(k => typeof MG[k] === 'function'), l.id + ': generators exist');
  for (const p of l.img || []) ok(imgs.has('p' + p) && p >= l.pg && p < l.pg + 10, l.id + ': book page image p' + p + ' exists and belongs to the lesson');
  // page references in the text: only pages we hold as images (65–69); nothing else is cited
  const text = JSON.stringify([l.pts, l.terms, l.facts, l.ex]);
  for (const m of text.matchAll(/\(ص\s*([0-9٠-٩]+)/g)) ok(['66', '67', '68', '69'].includes(m[1]), l.id + ': cites only pages seen in bookimg, got ' + m[1]);
}
{ const owner = {}; for (const l of U.flatMap(u => u.les)) for (const p of l.img || []) { ok(!owner[p], 'book page p' + p + ' shown in one lesson only (' + (owner[p] || '') + ' ' + l.id + ')'); owner[p] = l.id; } ok(owner[1065] === 'U7L1' && owner[1069] === 'U7L2', 'unit 7 pages 65-69 belong to unit 7, not to U6L5'); }
ok(!/\b\d+\.\d+/.test(read('g7/math/content-u7-u8.js').replace(/^\/\/.*$/gm, '')), 'no decimal points in the new content (the separator convention is still an open decision)');
ok(/الذكاء الاصطناعي/.test(read('g7/math/content-u7-u8.js').split('\n').slice(0, 3).join('\n')) && /لم يراجعه معلّم/.test(read('g7/math/content-u7-u8.js').split('\n').slice(0, 3).join('\n')), 'header marks the file as AI-written and not teacher-reviewed');

// ---------- 2. worked examples: every equation chain in the new lessons holds ----------
const AR = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
for (const l of NEW) for (const [q, a] of l.ex) {
  // plain numeric chains like «٣٦٠° ÷ ١٨ = ٢٠°» or «٧/١٠ + ٥/١٠ − ٨/١٠ = ٤/١٠ = ٢/٥»
  for (const seg of AR(a).split(/[،؛:]|\(|\)/)) {
    const parts = seg.split('=').map(s => s.replace(/°/g, '').trim());
    if (parts.length < 2 || !parts.every(p => /^\d([\d\s+−×÷/]*\d)?$/.test(p))) continue;
    const val = p => Function('return ' + p.replace(/(\d+)\/(\d+)/g, '($1/$2)').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/'))();
    const v = parts.map(val);
    for (let i = 1; i < v.length; i++) ok(Math.abs(v[i] - v[0]) < 1e-9, l.id + ': worked example holds: ' + seg.trim());
  }
}

// ---------- 3. generators: recompute every answer from the question text ----------
const plain = s => String(s).replace(/<span class="frac"[^>]*><span>(\d+)<\/span><span[^>]*>(\d+)<\/span><\/span>/g, '$1/$2').replace(/<[^>]+>/g, '').replace(/[\u2066-\u2069]/g, '').trim();
const num = s => { s = plain(s).replace(/°/g, '').trim(); const m = s.match(/^(-?\d+)(?:\/(\d+))?$/); return m ? (m[2] ? +m[1] / +m[2] : +m[1]) : NaN; };
const N = s => +AR(s);
const DIE = { 'ظهور عدد زوجي': [2, 4, 6], 'ظهور عدد فردي': [1, 3, 5], 'ظهور عدد أوّلي': [2, 3, 5], 'ظهور عدد أكبر من 3': [4, 5, 6], 'ظهور عدد أصغر من 3': [1, 2], 'ظهور عدد من مضاعفات 3': [3, 6], 'ظهور عدد من عوامل 6': [1, 2, 3, 6], 'ظهور عدد أكبر من 4': [5, 6] };
const KIND = { 'ظهور عدد أكبر من 6': [], 'ظهور العدد 0': [], 'ظهور عدد أصغر من 7': [1, 2, 3, 4, 5, 6], 'ظهور عدد من 1 إلى 6': [1, 2, 3, 4, 5, 6], 'ظهور العدد 4': [4], 'ظهور عدد أوّلي زوجي': [2], 'ظهور عدد يقبل القسمة على 5': [5], 'ظهور عدد زوجي': [2, 4, 6], 'ظهور عدد فردي': [1, 3, 5], 'ظهور عدد أكبر من 4': [5, 6] };
const kindOf = s => s.length === 0 ? 'مستحيل' : s.length === 6 ? 'أكيد' : s.length === 1 ? 'بسيط' : 'مركّب';
const setStr = a => a.length ? '{' + a.join('، ') + '}' : '∅';
const parseSet = s => s === '∅' ? [] : s.replace(/[{}]/g, '').split('، ').map(Number);
const isPrime = n => n > 1 && [...Array(n).keys()].slice(2).every(d => n % d);
const frac = s => { const m = s.match(/^(-?\d+)\/(\d+)$/); return m ? +m[1] / +m[2] : +s; };
function solve(k, q) {
  let m;
  const t = plain(q.q);
  if (k === 'g7supp' || k === 'g7comp' || k === 'g7par' || k === 'g7poly' || k === 'g7ext') {
    if ((m = t.match(/متكاملتان، قياس إحداهما (\d+)°/))) return 180 - m[1];
    if ((m = t.match(/الناتجة (\d+)°\. ما قياس الزاوية المقابلة لها بالرأس/))) return +m[1];
    if ((m = t.match(/الناتجة (\d+)°\. ما قياس كلّ زاوية مجاورة لها/))) return 180 - m[1];
    if ((m = t.match(/متقابلتان بالرأس قياساهما \((\d+)س \+ (\d+)\)° و\(س \+ (\d+)\)°/))) return (m[3] - m[2]) / (m[1] - 1);
    if ((m = t.match(/على مستقيم قياساهما (\d*)س° و(\d+)س°\. ما قياس الزاوية الكبرى/))) { const a = +(m[1] || 1), b = +m[2]; return Math.max(a, b) * 180 / (a + b); }
    if ((m = t.match(/(?:متتامتان، قياس إحداهما|إلى زاويتين، قياس إحداهما) (\d+)°/))) return 90 - m[1];
    if ((m = t.match(/متتامتان، قياس إحداهما (ضعف|(\d+) أمثال) قياس الأخرى\. ما قياس الزاوية (الصغرى|الكبرى)/))) { const r = m[1] === 'ضعف' ? 2 : +m[2], s = 90 / (r + 1); return m[3] === 'الصغرى' ? s : r * s; }
    if (/أيّ زوجين من الزوايا الآتية متتامتان/.test(t)) return o => { const [a, b] = plain(o).match(/\d+/g).map(Number); return a + b === 90; };
    if ((m = t.match(/الزاويتان س و ص (متناظرتان|متبادلتان|متحالفتان)، وقياس س = (\d+)°/))) return m[1] === 'متحالفتان' ? 180 - m[2] : +m[2];
    if ((m = t.match(/زاويتان (.+) تُسمّيان زاويتين:/))) return m[1] === 'في الجهة نفسها من القاطع، وكلتاهما بين المستقيمين' ? 'متحالفتين' : m[1] === 'في جهتين مختلفتين من القاطع، وكلتاهما بين المستقيمين' ? 'متبادلتين' : m[1] === 'في الجهة نفسها من القاطع، إحداهما بين المستقيمين والأخرى خارجهما' ? 'متناظرتين' : null;
    if ((m = t.match(/متحالفتان قياساهما \(س(?: \+ (\d+))?\)° و\(2س \+ (\d+)\)°/))) return (180 - (+m[1] || 0) - m[2]) / 3;
    if ((m = t.match(/متحالفتان قياساهما (\d+)° و(\d+)°\. هل المستقيمان متوازيان/))) return o => (+m[1] + +m[2] === 180) === /^نعم؛ لأنّ مجموع/.test(plain(o)) && !/دائمًا|غير متساويين/.test(plain(o)) && (/^(نعم|لا)؛ لأنّ مجموع/.test(plain(o)));
    if ((m = t.match(/مجموع قياسات الزوايا الداخلية لمضلّع عدد أضلاعه (\d+)/))) return (m[1] - 2) * 180;
    if ((m = t.match(/الزاوية الداخلية لمضلّع منتظم عدد أضلاعه (\d+)/))) return (m[1] - 2) * 180 / m[1];
    if ((m = t.match(/مجموع قياسات زواياه الداخلية (\d+)°\. كم عدد أضلاعه/))) return m[1] / 180 + 2;
    if ((m = t.match(/الزاوية الخارجية لمضلّع منتظم عدد أضلاعه (\d+)/))) return 360 / m[1];
    if ((m = t.match(/قياس زاويته الخارجية (\d+)°\. كم عدد أضلاعه/))) return 360 / m[1];
    if ((m = t.match(/قياس زاويته الداخلية (\d+)°\. كم عدد أضلاعه/))) return 360 / (180 - m[1]);
    if (/مجموع قياسات الزوايا الخارجية لمضلّع منتظم/.test(t)) return 360;
  }
  if ((m = t.match(/الحادث «(.+)» حادث:$/))) return kindOf(KIND[m[1]]);
  if ((m = t.match(/الفضاء العيني لتجربة (.+)؟$/))) return { 'إلقاء قطعة نقد مرّة واحدة': 2, 'إلقاء حجر نرد مرّة واحدة': 6, 'إلقاء قطعتي نقد معًا': 4, 'إلقاء قطعة نقد وحجر نرد معًا': 12, 'إلقاء حجري نرد معًا': 36, 'إلقاء ثلاث قطع نقد معًا': 8, 'سحب بطاقة من بطاقات مرقّمة من 1 إلى 10': 10 }[m[1]];
  if ((m = t.match(/ما الحادث «(.+)»؟$/))) return setStr(DIE[m[1]]);
  if ((m = t.match(/ح١ = (\{[^}]*\})، ح٢ = (\{[^}]*\})\. ما ح١ (∩|∪) ح٢/))) { const a = parseSet(m[1]), b = parseSet(m[2]); return setStr(m[3] === '∩' ? a.filter(x => b.includes(x)) : [...new Set(a.concat(b))].sort((x, y) => x - y)); }
  if ((m = t.match(/^أُلقي حجر نرد مرّة واحدة\. ما احتمال (.+)؟$/))) return DIE[m[1]].length / 6;
  if ((m = t.match(/في صندوق (\d+) كر\S* حمراء و(\d+) كر\S* زرقاء و(\d+) كر\S* خضراء\..* تكون (حمراء|زرقاء|خضراء)/))) { const c = [+m[1], +m[2], +m[3]]; return c[['حمراء', 'زرقاء', 'خضراء'].indexOf(m[4])] / (c[0] + c[1] + c[2]); }
  if ((m = t.match(/مرقّمة من 1 إلى (\d+)\. ما احتمال أن يكون عددها (.+)؟/))) { const n = +m[1], f = { 'زوجيًّا': x => x % 2 === 0, 'فرديًّا': x => x % 2 === 1, 'من مضاعفات 3': x => x % 3 === 0, 'من مضاعفات 5': x => x % 5 === 0, 'أوّليًّا': isPrime }[m[2]]; return [...Array(n)].map((_, i) => i + 1).filter(f).length / n; }
  if (/لا يمكن أن يكون احتمالًا لحادث/.test(t)) return o => { const v = frac(plain(o)); return v < 0 || v > 1; };
  if ((m = t.match(/قطعة نقد (\d+) مر\S*، فظهرت الصورة (\d+) منها/))) return m[2] / m[1];
  if ((m = t.match(/فيه (\d+) (?:طالب|طلاب)\S*: (\d+) (?:طالب|طلاب)\S* في فريق الكشّافة، و(\d+) (?:طالب|طلاب)\S* في فريق الإذاعة، و(\d+) (?:طالب|طلاب)\S* منهم في الفريقين/))) { const [T, a, b, c] = m.slice(1).map(Number), u = a + b - c; return /غير مشارك/.test(t) ? (T - u) / T : u / T; }
  if ((m = t.match(/ل\(ح١\) = (\S+)، ل\(ح٢\) = (\S+)، ل\(ح١ ∩ ح٢\) = (\S+)، فما ل\(ح١ ∪ ح٢\)/))) return frac(m[1]) + frac(m[2]) - frac(m[3]);
  if ((m = t.match(/ل\(ح١\) = (\S+)، ل\(ح٢\) = (\S+)، ل\(ح١ ∪ ح٢\) = (\S+)، فما ل\(ح١ ∩ ح٢\)/))) return frac(m[1]) + frac(m[2]) - frac(m[3]);
  if ((m = t.match(/= ∅\)، ل\(ح١\) = (\S+)، ل\(ح٢\) = (\S+)\. ما ل\(ح١ ∪ ح٢\)/))) return frac(m[1]) + frac(m[2]);
  if ((m = t.match(/ح١: (.+)، ح٢: (.+)\. ما ل\(ح١ ∪ ح٢\)/))) return new Set(DIE[m[1]].concat(DIE[m[2]])).size / 6;
  return undefined;
}
const KEYS = ['g7supp', 'g7comp', 'g7par', 'g7poly', 'g7ext', 'g7event', 'g7prob', 'g7plaws'];
const seenForms = {};
for (const k of KEYS) {
  let solved = 0;
  for (let i = 0; i < 1500; i++) {
    const q = MG[k]();
    const opts = q.o.map(plain);
    assert.ok(q.q && q.a === 0 && opts.length >= 3 && opts.length <= 4, k + ': well-formed: ' + plain(q.q));
    assert.ok(new Set(opts).size === opts.length, k + ': options differ: ' + opts.join(' | '));
    assert.ok(!opts.concat(plain(q.q), q.ex).some(s => /NaN|undefined|Infinity|\d\.\d/.test(s)), k + ': no NaN and no decimal point: ' + plain(q.q) + ' ' + opts.join(' | '));
    const vals = opts.map(num);
    if (vals.every(v => !isNaN(v))) assert.ok(new Set(vals.map(v => v.toFixed(9))).size === vals.length, k + ': no option equals the answer in another form: ' + opts.join(' | '));
    const want = solve(k, q);
    assert.ok(want !== undefined && want !== null, k + ': the test can recompute this question: ' + plain(q.q));
    if (typeof want === 'function') { assert.ok(want(q.o[0]), k + ': key is right: ' + plain(q.q) + ' → ' + opts[0]); assert.ok(q.o.slice(1).every(o => !want(o)), k + ': only one right option: ' + plain(q.q) + ' → ' + opts.join(' | ')); }
    else if (typeof want === 'number') { assert.ok(Math.abs(num(q.o[0]) - want) < 1e-9, k + ': key is right: ' + plain(q.q) + ' → ' + opts[0] + ' (want ' + want + ')'); assert.ok(q.o.slice(1).every(o => Math.abs(num(o) - want) > 1e-9), k + ': only one right option: ' + plain(q.q)); }
    else { assert.equal(opts[0], want, k + ': key is right: ' + plain(q.q)); assert.ok(!opts.slice(1).includes(want), k + ': only one right option'); }
    // degrees: no impossible angle in an answer (an angle of a polygon or a pair is between 0 and 360)
    for (const o of opts) if (/°/.test(o) && !/و/.test(o)) assert.ok(num(o) > 0, k + ': angle options are positive: ' + o);
    seenForms[k + ':' + plain(q.q).replace(/\d+/g, '#').slice(0, 40)] = 1;
    solved++;
  }
  checks += solved;
}
ok(Object.keys(seenForms).length >= 30, 'the generators produce many different question forms (' + Object.keys(seenForms).length + ')');

// ---------- 4. the lesson quiz builds for every new lesson (les.js) ----------
for (const l of G.LES.filter(x => /^U[78]L/.test(x.id))) {
  for (let r = 0; r < 5; r++) {
    const qs = G.lesQs(l, 1);
    ok(qs.length === 10, l.id + ': lesson quiz has 10 questions');
    ok(qs.every(q => q.q && Array.isArray(q.o) && q.o.length >= 2 && Number.isInteger(q.a) && q.a < q.o.length && new Set(q.o.map(plain)).size === q.o.length), l.id + ': quiz questions well-formed');
    const key = q => plain(q.q) + '|' + q.o.map(plain).sort().join('|');
    ok(new Set(qs.map(key)).size === qs.length, l.id + ': no question twice');
    ok(qs.filter(q => !/^(صواب أم خطأ|ما المقصود|أيّ مفهوم)/.test(plain(q.q))).length >= 4, l.id + ': generated questions in the quiz');
    ok(!qs.some(q => /من أسئلة كتاب الطالب/.test(q.q)), l.id + ': nothing is presented as a book question');
  }
}
// unit test (R.test) draws from every lesson of the unit
ok(typeof W.APP.R.test === 'function', 'unit test route exists');

// ---------- 5. totals, learner index, admin counts, review registry ----------
const LT = require(path.join(root, 'tools/lesson-totals.cjs')).compute();
eq(LT.bustan_g7_math_v1.total, 41, 'lesson totals: g7 math has 41 lessons');
ok(Object.keys(TOC).every(id => LT.bustan_g7_math_v1.ids.includes(id)), 'lesson totals include the new lessons');
ok(/'bustan_g7_math_v1' => 41/.test(read('backend/app/Support/Ar.php')), 'Ar.php LESSON_TOTALS has 41 for g7 math');
{ const w = {}; w.window = w; vm.runInContext(read('learner-index.js'), vm.createContext(w)); const s = w.BUSTAN_LESSONS.subjects['g7-math']; eq(s.l.length, 41, 'learner index: 41 g7 math lessons'); ok(Object.keys(TOC).every(id => s.l.some(x => x[0] === id)), 'learner index lists the new lessons'); }
const reg = JSON.parse(read('content/review/registry.json'));
const auto = JSON.parse(read('content/review/auto/2026-12-23-ai-written-g7-u7-u8.json'));
for (const id of Object.keys(TOC)) {
  const r = reg.lessons.find(x => x.key === 'g7-math/' + id);
  ok(r, 'registry lists g7-math/' + id);
  const a = auto.records.find(x => x.key === 'g7-math/' + id);
  ok(a && a.status === 'ai_flagged' && a.contentHash === r.hash && /الذكاء الاصطناعي/.test(a.note), 'auto record flags g7-math/' + id + ' as AI-written, on its current hash');
  ok(!/human/.test(JSON.stringify(r.ai || {})), id + ': no human status in the registry');
}

// ---------- 6. cache: the page loads the file after content.js; the worker caches it ----------
const html = read('g7/math/index.html'), sw = read('g7/math/sw.js');
const tok = (html.match(/"content-u7-u8\.js\?v=([^"]+)"/) || [])[1];
ok(tok && html.indexOf('"content.js?v=') < html.indexOf('"content-u7-u8.js?v=') && html.indexOf('"content-u7-u8.js?v=') < html.indexOf('"core.js?v=') && html.indexOf('"content-u7-u8.js?v=') < html.indexOf('"les.js?v='), 'index.html loads content-u7-u8.js after content.js and before the engine');
ok(sw.includes('"content-u7-u8.js?v=' + tok + '"'), 'sw.js caches content-u7-u8.js with the same token');
ok(sw.includes('"' + (html.match(/"(mgen\.js\?v=[^"]+)"/) || [])[1] + '"'), 'sw.js caches the same mgen.js token as the page');

// ---------- 7. the real page (jsdom) ----------
let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('g7-curriculum-u7-u8: ' + checks + ' checks passed (jsdom not installed; real-page part skipped)'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; try { return fs.readFileSync(path.join(root, decodeURIComponent(u.pathname))); } catch (e) { return /^\/content-live\//.test(u.pathname) ? fs.readFileSync(path.join(root, 'live-none.js')) : null; } }; // كما في .htaccess: لا شيء منشور = ملف فارغ
const resources = () => requestInterceptor
  ? { interceptors: [requestInterceptor(req => { const b = local(req.url), ext = new URL(req.url).pathname.split('.').pop(); return b ? new Response(b, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } }) : new Response('', { status: 404 }); })] }
  : new (class extends ResourceLoader { fetch(url) { const b = local(url); return b ? Promise.resolve(b) : null; } })();
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const vc = new VirtualConsole(), errors = [];
  vc.on('jsdomError', e => { if (!/Not implemented|Could not load/.test(e.message)) errors.push(e.message); });
  const prof = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]), bustan_session: JSON.stringify({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1' };
  const dom = new JSDOM(read('g7/math/index.html'), { runScripts: 'dangerously', resources: resources(), url: 'https://bustankids.com/g7/math/#/home/2', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) { for (const [k, v] of Object.entries(prof)) w.localStorage.setItem(k, v); w.fetch = () => Promise.reject(new Error('offline test')); w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.requestIdleCallback = () => 0; } });
  const w = dom.window, app = () => w.document.querySelector('#app'), txt = () => app().textContent.replace(/\s+/g, ' ');
  for (let i = 0; i < 80 && !(w.APP && w.APP.gen); i++) await wait(100);
  await wait(400);
  ok(w.APP && w.APP.gen && w.UNITS.length === 8, 'page loaded with 8 units');
  ok(/الهندسة والقياس/.test(txt()) && /الاحتمالات/.test(txt()), 'part 2 home lists units 7 and 8');
  for (const id of ['U7L1', 'U8L3']) {
    w.location.hash = '#/u/' + id; await wait(300);
    ok(txt().includes(TOC[id][0]) && /كتاب الطالب ص [٠-٩]+ ج٢/.test(txt()), id + ': lesson page shows its title and book page (part 2)');
    if (id === 'U7L1') ok([...app().querySelectorAll('img')].some(i => /bookimg\/p1065\.webp$/.test(i.getAttribute('src'))), 'U7L1 shows the book page p65 image');
    const go = w.document.querySelector('#go'); ok(go, id + ': practice button'); go.click(); await wait(300);
    ok(w.location.hash === '#/quiz' && w.document.querySelectorAll('.opt').length >= 2, id + ': lesson quiz opens with options');
    w.document.querySelector('.opt').click(); w.document.querySelector('#qchk').click(); await wait(50);
    { const tn = w.document.querySelector('#qtry'); ok(w.document.querySelector('#fb').classList.contains('show') || (tn && tn.style.display === 'block' && /ليس بعد/.test(tn.textContent)), id + ': an answer is checked: explained, or a first wrong pick gets a second try'); }
  }
  w.location.hash = '#/test/U8'; await wait(500);
  ok(w.location.hash === '#/quiz' && w.document.querySelectorAll('.opt').length >= 2, 'unit 8 test opens');
  eq(errors, [], 'no script errors on the page');
  await wait(50); w.requestAnimationFrame = () => 0; w.close();
  console.log('g7-curriculum-u7-u8: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
