'use strict';
/* New question sources for grades 4, 5 and 7 math, part-2 lessons that had no generator
   (gX/math/mgen2.js → window.MG + window.MG_EXTRA, gX/math/qbank-ai.js → window.QBANK).
   AI-written content, not teacher-reviewed (2026-12-23).
   - mgen2.js adds new keys only; every existing mgen.js key keeps the same function.
   - Every lesson with no generator today gets new generators (MG_EXTRA) or 8 static questions (QBANK).
   - Each new generator runs 500 times: valid shape, distinct options, no NaN/undefined, and the key is
     recomputed here independently from the question text (its own parser and arithmetic, not the
     generator's code): exactly one option is right and it is o[a]. Operands are checked against the
     lesson's range (taken from the lesson's own examples and book items).
   Run: node tests/qbank-math.cjs */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), read = p => fs.readFileSync(path.join(root, p), 'utf8');
const RUNS = 500;
let seed = +(process.env.QB_SEED || 20261223); const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
const st = s => String(s).replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
const BAD = /NaN|undefined|Infinity|null|\[object/;

// ── exact rationals ──
const g = (a, b) => b ? g(b, a % b) : Math.abs(a);
const R = (n, d) => { if (d < 0) { n = -n; d = -d; } const k = g(n, d) || 1; return [n / k, d / k]; };
const req = (a, b) => a && b && a[0] * b[1] === b[0] * a[1];
const radd = (a, b) => R(a[0] * b[1] + b[0] * a[1], a[1] * b[1]), rsub = (a, b) => radd(a, [-b[0], b[1]]);
const rmul = (a, b) => R(a[0] * b[0], a[1] * b[1]), rdiv = (a, b) => R(a[0] * b[1], a[1] * b[0]);
function dec(s) { s = st(s); const m = s.match(/^(-?)(\d+)(?:\.(\d+))?$/); if (!m) return null; const f = m[3] || ''; return R((m[1] ? -1 : 1) * Number(m[2] + f), 10 ** f.length); }
function frac(s) { s = st(s); let m;
  if ((m = s.match(/^(\d+) (\d+)\/(\d+)$/))) return R(+m[1] * +m[3] + +m[2], +m[3]);
  if ((m = s.match(/^(-?\d+)\/(\d+)$/))) return R(+m[1], +m[2]);
  return dec(s); }
const canonF = r => { const [n, d] = R(r[0], r[1]); if (d === 1) return String(n); return n > d ? Math.floor(n / d) + ' ' + (n % d) + '/' + d : n + '/' + d; };
const num = s => { const r = dec(String(s).replace(/°$/, '')); return r ? r[0] / r[1] : NaN; };
const between = (x, lo, hi, w) => ok(x >= lo && x <= hi, w + ': ' + x + ' within ' + lo + '..' + hi);

// one right option, and it is o[a]: by value (rationals) or by a predicate on the option text
function oneBy(q, test, where) { const hits = q.o.map((o, i) => test(st(o)) ? i : -1).filter(i => i >= 0);
  ok(hits.length === 1, where + ': exactly one correct option (got ' + hits.length + ')'); ok(hits[0] === q.a, where + ': key is the correct option'); }
const oneVal = (q, r, parse, where) => oneBy(q, o => req(parse(o), r), where);
const oneNum = (q, n, where) => oneVal(q, [n, 1], o => dec(o.replace(/°$/, '')), where);
const oneText = (q, t, where) => oneBy(q, o => o === t, where);

// sets {a، b} / Ø
const setOf = s => { s = st(s); if (s === 'Ø') return []; const m = s.match(/^\{(.*)\}$/); return m ? (m[1].trim() ? m[1].split('، ').map(x => x.trim()) : []) : null; };
const skey = a => a ? [...new Set(a.map(String))].sort().join('|') : '#';
const oneSet = (q, els, where) => oneBy(q, o => setOf(o) !== null && skey(setOf(o)) === skey(els), where);
const range = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
const isPrime = x => x > 1 && range(2, x - 1).every(y => x % y);

// algebra: polynomial = Map(monomialKey → coefficient); monomial tokens like س، س²
function mono(rest) { const v = {}; for (const t of rest.trim().split(/\s+/).filter(Boolean)) { const m = t.match(/^([\u0621-\u064A])(²?)$/); if (!m) return null; v[m[1]] = (v[m[1]] || 0) + (m[2] ? 2 : 1); } return Object.keys(v).sort().map(k => k + v[k]).join(''); }
function poly(s) { s = st(s).replace(/^\((.*)\)$/, '$1'); const P = new Map(); const terms = (' ' + s).replace(/ − /g, ' +-').replace(/ \+ /g, ' +').trim().split(/ \+/);
  for (let t of terms) { t = t.trim(); const m = t.match(/^(-?)(\d*)(.*)$/); if (!m) return null; const c = (m[1] ? -1 : 1) * (m[2] ? +m[2] : 1); const k = mono(m[3]); if (k === null) return null; if (!m[2] && !m[3].trim()) return null; P.set(k, (P.get(k) || 0) + c); }
  for (const [k, c] of P) if (c === 0) P.delete(k); return P; }
const pkey = P => P ? [...P].sort().map(([k, c]) => k + ':' + c).join(';') : '#';
const pmul = (A, B) => { const P = new Map(); for (const [a, x] of A) for (const [b, y] of B) { const v = {}; for (const k of [a, b]) for (const m of k.matchAll(/([\u0621-\u064A])(\d+)/g)) v[m[1]] = (v[m[1]] || 0) + +m[2]; const key = Object.keys(v).sort().map(k => k + v[k]).join(''); P.set(key, (P.get(key) || 0) + x * y); } for (const [k, c] of P) if (c === 0) P.delete(k); return P; };
const onePoly = (q, P, where) => oneBy(q, o => pkey(poly(o)) === pkey(P), where);
function evalPoly(P, vals) { let s = 0; for (const [k, c] of P) { let t = c; for (const m of k.matchAll(/([\u0621-\u064A])(\d+)/g)) t *= vals[m[1]] ** +m[2]; s += t; } return s; }

// units: value in a base unit per family
const UNIT = { 'كم': ['L', 1e6], 'م': ['L', 1e3], 'سم': ['L', 10], 'ملم': ['L', 1], 'طن': ['M', 1e6], 'كغم': ['M', 1e3], 'غم': ['M', 1], 'لتر': ['V', 1e3], 'لترات': ['V', 1e3], 'لترًا': ['V', 1e3], 'مللتر': ['V', 1],
  'أيام': ['T', 86400], 'يوم': ['T', 86400], 'ساعات': ['T', 3600], 'ساعة': ['T', 3600], 'دقائق': ['T', 60], 'دقيقة': ['T', 60], 'ثانية': ['T', 1] };
function convQ(q, where, lim) { const m = st(q.q).match(/^أحوّل: (.+) = … (\S+)$/); if (!m) return false;
  let tot = [0, 1], fam = null; for (const part of m[1].split(' و')) { const p = part.match(/^([\d.]+) (\S+)$/); assert.ok(p, where + ': unit part ' + part); const u = UNIT[p[2]]; assert.ok(u, where + ': known unit ' + p[2]); fam = fam || u[0]; assert.equal(u[0], fam, where + ': same family');
    if (lim) lim(+p[1], p[2]); tot = radd(tot, rmul(dec(p[1]), [u[1], 1])); }
  const to = UNIT[m[2]]; assert.equal(to[0], fam, where + ': target unit family'); oneVal(q, rdiv(tot, [to[1], 1]), dec, where); return true; }

function load(gr) {
  const w = {}; w.window = w; const M = Object.create(Math); M.random = rand;
  const ctx = vm.createContext(Object.assign(w, { console, Math: M }));
  for (const f of ['content.js', 'mgen.js']) vm.runInContext(read(gr + '/math/' + f), ctx, { filename: f });
  const before = Object.assign({}, w.MG);
  vm.runInContext(read(gr + '/math/mgen2.js'), ctx, { filename: gr + '/math/mgen2.js' });
  const qb = path.join(root, gr, 'math/qbank-ai.js'); if (fs.existsSync(qb)) vm.runInContext(fs.readFileSync(qb, 'utf8'), ctx, { filename: qb });
  return { w, before };
}

const V = {}; // verifiers: key → (q, where) ; each must recognise every question its generator makes
const T = q => st(q.q);
// ——— grade 4 ———
const ORD = ['الأوّل', 'الثّاني', 'الثّالث', 'الرّابع', 'الخامس', 'السّادس', 'السّابع', 'الثّامن', 'التّاسع', 'العاشر'];
V.g4multiple = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^ما المضاعف (\S+) للعدد (\d+) ؟$/))) { const k = ORD.indexOf(m[1]) + 1, n = +m[2]; between(n, 2, 12, w); between(k, 2, 10, w); return oneNum(q, n * k, w); }
  if ((m = s.match(/^ما العدد المفقود في مضاعفات العدد (\d+): (.+) ؟$/))) { const n = +m[1], seq = m[2].split('، '); between(n, 2, 12, w); seq.forEach((x, i) => x === '…' || assert.equal(+x, n * (i + 1), w)); return oneNum(q, n * (seq.indexOf('…') + 1), w); }
  m = s.match(/^أيّ الأعداد الآتية من مضاعفات العدد (\d+) ؟$/); assert.ok(m, w); const n = +m[1]; between(n, 2, 12, w); oneBy(q, o => +o % n === 0 && +o <= 120, w); };
V.g4div2 = (q, w) => { const s = T(q); let m;
  if (s === 'أيّ الأعداد الآتية يقبل القسمة على 2؟') { q.o.forEach(o => between(+st(o), 100, 999, w)); return oneBy(q, o => +o % 2 === 0, w); }
  if ((m = s.match(/^ما الباقي عند قسمة (\d+) على 2؟$/))) return oneNum(q, +m[1] % 2, w);
  m = s.match(/^أيّ عدد يقع بين (\d+) و(\d+) ولا يقبل القسمة على 2؟$/); assert.ok(m, w); oneBy(q, o => +o > +m[1] && +o < +m[2] && +o % 2 === 1, w); };
const dsum = n => String(n).split('').reduce((a, b) => a + +b, 0);
V.g4div3 = (q, w) => { const s = T(q); let m;
  if (s === 'أيّ الأعداد الآتية يقبل القسمة على 3؟') { q.o.forEach(o => between(+st(o), 100, 9999, w)); return oneBy(q, o => +o % 3 === 0, w); }
  if ((m = s.match(/^أجد ناتج: (\d+) ÷ 3$/))) { between(+m[1], 100, 999, w); return oneNum(q, +m[1] / 3, w); }
  m = s.match(/^هل يقبل العدد (\d+) القسمة على 3؟$/); assert.ok(m, w); const n = +m[1], yes = n % 3 === 0;
  oneBy(q, o => { const sm = o.match(/مجموع أرقامه (\d+)/); if (sm) assert.equal(+sm[1], dsum(n), w + ': digit sum quoted right'); return o.startsWith(yes ? 'نعم' : 'لا'); }, w); };
V.g4div6 = (q, w) => { const s = T(q); let m;
  if (s === 'أيّ الأعداد الآتية يقبل القسمة على 6؟') return oneBy(q, o => +o % 6 === 0, w);
  if ((m = s.match(/^(\d+) لترًا من الزيت نعبّئها في عبوات سعة كلّ منها 6 لترات\. كم عبوة نحتاج؟$/))) { between(+m[1], 30, 96, w); return oneNum(q, +m[1] / 6, w); }
  m = s.match(/^هل يقبل العدد (\d+) القسمة على 6؟$/); assert.ok(m, w); const n = +m[1];
  const truth = { 'نعم، لأنّه يقبل القسمة على 2 و3 معًا': n % 6 === 0, 'لا، لأنّه لا يقبل القسمة على 3': n % 3 !== 0, 'لا، لأنّه لا يقبل القسمة على 2': n % 2 !== 0,
    'نعم، لأنّه عدد زوجيّ': false, 'نعم، لأنّ مجموع أرقامه من مضاعفات 3': false, 'لا، لأنّ رقم آحاده ليس 6': false };
  oneBy(q, o => { assert.ok(o in truth, w + ': known reason ' + o); return truth[o] && (o.startsWith('نعم') === (n % 6 === 0)); }, w); };
V.g4div5 = (q, w) => { const s = T(q); let m;
  if (s === 'أيّ الأعداد الآتية يقبل القسمة على 5؟') return oneBy(q, o => +o % 5 === 0, w);
  if ((m = s.match(/^ما الباقي عند قسمة (\d+) على 5؟$/))) return oneNum(q, +m[1] % 5, w);
  if ((m = s.match(/^ما أكبر عدد مكوّن من (\d+) منازل ويقبل القسمة على 5؟$/))) { between(+m[1], 2, 7, w); return oneNum(q, 10 ** +m[1] - 5, w); }
  m = s.match(/^ما أصغر عدد مكوّن من (\d+) منازل ويقبل القسمة على 5؟$/); assert.ok(m, w); oneNum(q, 10 ** (+m[1] - 1), w); };
const r10 = x => Math.round(x / 10) * 10;
const mulV = (alo, ahi) => (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^أجد ناتج: (\d+) × (\d+)$/))) { between(+m[1], alo, ahi, w); between(+m[2], 12, 99, w); return oneNum(q, +m[1] * +m[2], w); }
  m = s.match(/^أقدّر ناتج (\d+) × (\d+) بتقريب كلّ عدد إلى أقرب عشرة\.$/); assert.ok(m, w); assert.ok(+m[1] % 10 !== 5 && +m[2] % 10 !== 5, w + ': no tie when rounding'); oneNum(q, r10(+m[1]) * r10(+m[2]), w); };
V.g4mul22 = mulV(11, 99); V.g4mul32 = mulV(101, 999);
const divV = (nlo, nhi, dhi) => (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^قسمنا عددًا على (\d+) فكان الناتج (\d+) والباقي (\d+)\. ما العدد؟$/))) { ok(+m[3] < +m[1], w + ': remainder < divisor'); return oneNum(q, +m[1] * +m[2] + +m[3], w); }
  m = s.match(/^أجد ناتج القسمة والباقي: (\d+) ÷ (\d+)$/); assert.ok(m, w); const n = +m[1], d = +m[2]; between(n, nlo, nhi, w); between(d, 11, dhi, w);
  oneBy(q, o => { const p = o.match(/^(\d+) والباقي (\d+)$/); assert.ok(p, w + ': option format'); return +p[1] === Math.floor(n / d) && +p[2] === n % d; }, w); };
V.g4div22 = divV(11, 99, 49); V.g4div32 = divV(100, 999, 99);
V.g4decfrac = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^أكتب الكسر (\d+)\/(\d+) بصورة كسر عشريّ\.$/))) { ok([2, 4, 5, 10, 20, 25, 40, 50, 100].includes(+m[2]), w); return oneVal(q, R(+m[1], +m[2]), dec, w); }
  m = s.match(/^أكتب ([\d.]+) بصورة كسر عاديّ\.$/); assert.ok(m, w); const x = dec(m[1]); ok(x[0] < x[1], w + ': below 1');
  oneBy(q, o => req(frac(o), x) && /\/(10|100)$/.test(o), w); };
const PLACE = ['عشرات', 'آحاد', 'جزء من عشرة', 'جزء من مئة'];
V.g4decnum = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^أكتب العدد الكسريّ (\d+) (\d+)\/(10|100) بصورة عدد عشريّ\.$/))) { between(+m[1], 1, 99, w); return oneVal(q, R(+m[1] * +m[3] + +m[2], +m[3]), dec, w); }
  if ((m = s.match(/^ما القيمة المنزليّة للرقم (\d) في العدد (\d\d)\.(\d\d) ؟$/))) { const ds = (m[2] + m[3]).split(''); ok(ds.filter(d => d === m[1]).length === 1, w + ': digit appears once'); return oneText(q, PLACE[ds.indexOf(m[1])], w); }
  if ((m = s.match(/^أقرّب ([\d.]+) إلى أقرب عدد صحيح\.$/))) { const x = dec(m[1]), fr = rsub(x, [Math.floor(x[0] / x[1]), 1]); ok(!req(fr, [1, 2]), w + ': no .5 tie'); return oneVal(q, [Math.floor(x[0] / x[1] + 0.5), 1], dec, w); }
  m = s.match(/^أقرّب (\d+)\.(\d\d) إلى أقرب جزء من عشرة\.$/); assert.ok(m, w); const h = +m[1] * 100 + +m[2]; ok(h % 10 !== 5, w + ': no tie');
  const r = Math.floor(h / 10) + (h % 10 > 5 ? 1 : 0); ok(r % 10 !== 0, w + ': answer keeps a tenth digit'); oneVal(q, R(r, 10), dec, w); };
const decOp = (lim) => (q, w) => { const m = T(q).match(/^أجد ناتج: ([\d.]+) ([+−]) ([\d.]+)$/); assert.ok(m, w); const a = dec(m[1]), b = dec(m[3]); lim(a[0] / a[1], b[0] / b[1], w, m[2]);
  for (const x of [m[1], m[3]]) ok(!/\.\d{3}/.test(x), w + ': at most hundredths'); const r = m[2] === '+' ? radd(a, b) : rsub(a, b); ok(r[0] >= 0, w + ': non-negative'); oneVal(q, r, dec, w); };
V.g4decadd1 = decOp((a, b, w) => { ok(a < 1 && b < 1 && a + b < 1, w + ': both and sum below 1'); });
V.g4decsub1 = decOp((a, b, w) => { ok(a < 1 && b < a, w + ': below 1, a > b'); });
V.g4decadd2 = decOp((a, b, w) => { between(a, 1, 100, w); between(b, 1, 100, w); });
V.g4decsub2 = decOp((a, b, w) => { between(a, 10, 500, w); ok(b < a, w); });
V.g4deccmp = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^أضع الإشارة المناسبة: ([\d.]+) ○ ([\d.]+)$/))) { const a = dec(m[1]), b = dec(m[2]), c = a[0] * b[1] - b[0] * a[1]; return oneText(q, c > 0 ? '>' : c < 0 ? '<' : '=', w); }
  const list = t => t.split(' ، ').map(dec);
  if ((m = s.match(/^أرتّب الأعداد تصاعديًّا \(من الأصغر إلى الأكبر\): (.+)$/))) { const xs = list(m[1]).sort((p, r) => p[0] * r[1] - r[0] * p[1]); return oneBy(q, o => { const ys = list(o); return ys.length === xs.length && ys.every((y, i) => req(y, xs[i])); }, w); }
  m = s.match(/^ما أصغر عدد من الأعداد: (.+) ؟$/); assert.ok(m, w); const xs = list(m[1]), mn = xs.reduce((p, r) => p[0] * r[1] <= r[0] * p[1] ? p : r); oneVal(q, mn, dec, w); };
V.g4sqper = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^مربّع طول ضلعه (\d+) (سم|م)\. ما محيطه (بالسنتيمتر|بالمتر)؟$/))) { between(+m[1], 2, 100, w); return oneNum(q, 4 * +m[1], w); }
  if ((m = s.match(/^مربّع محيطه (\d+) (سم|م)\. ما طول ضلعه (بالسنتيمتر|بالمتر)؟$/))) { ok(+m[1] % 4 === 0, w); return oneNum(q, +m[1] / 4, w); }
  m = s.match(/^أرض مربّعة الشكل طول ضلعها (\d+) م، وثمن المتر الواحد من السياج (\d+) دنانير\. ما ثمن السياج حول الأرض كلّها بالدينار؟$/); assert.ok(m, w); between(+m[2], 3, 10, w); oneNum(q, 4 * +m[1] * +m[2], w); };
V.g4recper = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^مستطيل طوله (\d+) (سم|م) وعرضه (\d+) (سم|م)\. ما محيطه (بالسنتيمتر|بالمتر)؟$/))) { ok(+m[1] > +m[3], w); between(+m[1], 3, 99, w); return oneNum(q, 2 * (+m[1] + +m[3]), w); }
  m = s.match(/^مستطيل محيطه (\d+) (سم|م)، وطول أحد ضلعيه المتجاورين (\d+) (سم|م)\. ما طول الضلع الآخر (بالسنتيمتر|بالمتر)؟$/); assert.ok(m, w); const o = +m[1] / 2 - +m[3]; ok(o > 0, w); oneNum(q, o, w); };
V.g4units = (q, w) => { ok(convQ(q, w, (v, u) => { if (u === 'أيام') between(v, 3, 7, w); if (u === 'ساعات' || u === 'دقائق') between(v, 3, 10, w); }), w + ': conversion question'); };
V.g4vol = (q, w) => { const ns = [...T(q).matchAll(/= (\d+)/g)].map(m => +m[1]); ok(ns.length >= 2 && ns.length <= 3, w); ns.forEach(n => between(n, 2, 36, w)); oneNum(q, ns.reduce((a, b) => a * b, 1), w); };
const FEM = { 'حمراء': 'الأحمر', 'زرقاء': 'الأزرق', 'خضراء': 'الأخضر', 'صفراء': 'الأصفر', 'بيضاء': 'الأبيض', 'سوداء': 'الأسود' };
V.g4chance = (q, w) => { const s = T(q), box = {}; for (const m of s.matchAll(/(\d+) كرات (\S+?)(?=[ ،]| فقط)/g)) { between(+m[1], 3, 10, w); box[m[2]] = +m[1]; } ok(Object.keys(box).length >= 1, w); let m;
  const masc = Object.fromEntries(Object.entries(FEM).map(([f, ms]) => [ms, f]));
  if (/أيّ لون فرصة ظهوره أكبر؟$/.test(s)) { const mx = Math.max(...Object.values(box)); ok(Object.values(box).filter(x => x === mx).length === 1, w); return oneBy(q, o => box[masc[o]] === mx, w); }
  if (/أيّ لون فرصة ظهوره أقلّ؟$/.test(s)) { const mn = Math.min(...Object.values(box)); q.o.forEach(o => ok(masc[st(o)] in box, w + ': only colours in the box')); return oneBy(q, o => box[masc[o]] === mn, w); }
  if ((m = s.match(/فرصة ظهور كرة (\S+) ○ فرصة ظهور كرة (\S+)$/))) { const a = box[m[1]], b = box[m[2]]; return oneText(q, a > b ? '>' : a < b ? '<' : '=', w); }
  m = s.match(/ما إمكانيّة سحب كرة (\S+)؟$/); assert.ok(m, w); const n = Object.keys(box).length;
  oneText(q, !(m[1] in box) ? 'غير ممكنة' : n === 1 ? 'مؤكّدة' : '?', w); };

// ——— grade 5 ———
function fracExpr(s) { const m = s.match(/^أجد الناتج في أبسط صورة: (.+) ([×÷]) (.+)$/); if (!m) return null; return { a: m[1], op: m[2], b: m[3], A: frac(m[1]), B: frac(m[3]) }; }
const kind = x => /^\d+ \d+\/\d+$/.test(x) ? 'mixed' : /^\d+\/\d+$/.test(x) ? 'frac' : /^\d+$/.test(x) ? 'whole' : '?';
const fracV = (op, kinds) => (q, w) => { const e = fracExpr(T(q)); assert.ok(e, w); assert.equal(e.op, op, w); const ks = [kind(e.a), kind(e.b)];
  ok(kinds.some(k => k[0] === ks[0] && k[1] === ks[1]), w + ': operand kinds ' + ks);
  for (const x of [e.a, e.b]) { const p = x.match(/(\d+)\/(\d+)$/); if (p) { ok(+p[1] < +p[2], w + ': proper fraction part'); between(+p[2], 2, 12, w); } }
  const r = op === '×' ? rmul(e.A, e.B) : rdiv(e.A, e.B);
  oneVal(q, r, frac, w); ok(st(q.o[q.a]) === canonF(r), w + ': answer in simplest form'); ok(R(r[0], r[1])[1] <= 80, w + ': answer denominator within the book range'); q.o.forEach(o => ok(st(o) === canonF(frac(o)), w + ': option in simplest form')); };
V.g5mixwhole = fracV('×', [['whole', 'mixed'], ['mixed', 'whole']]);
V.g5mixfrac = fracV('×', [['frac', 'mixed'], ['mixed', 'frac']]);
V.g5mixmix = fracV('×', [['mixed', 'mixed']]);
V.g5fracdivmix = fracV('÷', [['frac', 'mixed']]);
V.g5mixdivfrac = fracV('÷', [['mixed', 'frac']]);
V.g5mixdivmix = fracV('÷', [['mixed', 'mixed']]);
const dp = x => (String(x).split('.')[1] || '').length;
const decMD = (op, lim) => (q, w) => { const m = T(q).match(/^أجد ناتج: ([\d.]+) ([×÷]) ([\d.]+)$/); assert.ok(m, w); assert.equal(m[2], op, w); lim(m[1], m[3], w);
  const r = op === '×' ? rmul(dec(m[1]), dec(m[3])) : rdiv(dec(m[1]), dec(m[3])); ok([1, 2, 4, 5, 8, 10, 20, 25, 50, 100, 1000, 10000, 100000].includes(r[1]) || 10 ** 6 % r[1] === 0, w + ': terminating'); oneVal(q, r, dec, w); };
V.g5decwhole = decMD('×', (a, b, w) => { const [d, n] = /\./.test(a) ? [a, b] : [b, a]; ok(dp(d) >= 1 && dp(d) <= 3, w + ': 1-3 decimal places'); ok(/^\d+$/.test(n), w + ': whole factor'); ok((+n >= 2 && +n <= 12) || [10, 100, 1000].includes(+n), w + ': whole factor range'); });
V.g5decxfrac = decMD('×', (a, b, w) => { const xs = [num(a), num(b)].sort((p, r) => p - r); ok(xs[0] < 1 && xs[1] >= 1, w + ': a decimal fraction times a decimal number'); ok(dp(a) <= 2 && dp(b) <= 2, w); });
V.g5decxdec = decMD('×', (a, b, w) => { ok(num(a) > 1 && num(b) > 1 && dp(a) >= 1 && dp(b) >= 1, w + ': both decimals above 1'); });
V.g5decdiv = decMD('÷', (a, b, w) => { ok(/^\d+$/.test(b) ? (+b >= 2 && +b <= 9) || [10, 100, 1000].includes(+b) : (dp(b) === 1 && num(b) > 1 && /^\d+$/.test(a)), w + ': divisor kind'); });
V.g5divfrac = decMD('÷', (a, b, w) => { ok(num(b) < 1 && dp(b) >= 1, w + ': divisor is a decimal fraction'); });
V.g5divdec = decMD('÷', (a, b, w) => { ok(num(b) > 1 && num(b) < 10 && dp(b) >= 1, w + ': divisor is a decimal number'); });
V.g5quad = (q, w) => { const s = T(q); let m, r;
  if ((m = s.match(/^شكل رباعيّ قياسات ثلاث من زواياه (\d+)° و(\d+)° و(\d+)°\. ما قياس الزاوية الرابعة؟$/))) r = 360 - +m[1] - +m[2] - +m[3];
  else if ((m = s.match(/^شكل رباعيّ مجموع قياسي زاويتين فيه (\d+)°، وقياس الزاوية الثالثة (\d+)°\. ما قياس الزاوية الرابعة؟$/))) r = 360 - +m[1] - +m[2];
  else { m = s.match(/^شكل رباعيّ إحدى زواياه (\d+)°، وزواياه الثلاث الأخرى متساوية في القياس\. ما قياس كلّ منها؟$/); assert.ok(m, w); r = (360 - +m[1]) / 3; }
  between(r, 30, 179, w); q.o.forEach(o => ok(/°$/.test(st(o)), w + ': degrees')); oneNum(q, r, w); };
V.g5rectsq = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^مستطيل طوله (\d+) سم وعرضه (\d+) سم\. ما (مساحته|محيطه) (بالسنتيمتر المربّع|بالسنتيمتر)؟$/))) { between(+m[1], 3, 20, w); return oneNum(q, m[3] === 'مساحته' ? +m[1] * +m[2] : 2 * (+m[1] + +m[2]), w); }
  if ((m = s.match(/^مربّع طول ضلعه (\d+) سم\. ما (مساحته|محيطه) (بالسنتيمتر المربّع|بالسنتيمتر)؟$/))) { between(+m[1], 3, 15, w); return oneNum(q, m[2] === 'مساحته' ? (+m[1]) ** 2 : 4 * +m[1], w); }
  if ((m = s.match(/^(مربّع|مستطيل) أ ب جـ د، طول قطره أ جـ = (\d+) سم، وم نقطة تقاطع القطرين\. ما طول أ م بالسنتيمتر؟$/))) return oneNum(q, +m[2] / 2, w);
  m = s.match(/^(مربّع|مستطيل) طول أحد قطريه (\d+) سم\. ما طول قطره الآخر بالسنتيمتر؟$/); assert.ok(m, w); oneNum(q, +m[2], w); };
V.g5vol = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^متوازي مستطيلات طوله (\d+) سم، وعرضه (\d+) سم، وارتفاعه (\d+) سم\./))) return oneNum(q, +m[1] * +m[2] * +m[3], w);
  if ((m = s.match(/^مكعّب طول حرفه (\d+) سم\./))) { between(+m[1], 2, 12, w); return oneNum(q, (+m[1]) ** 3, w); }
  m = s.match(/أبعاده من الداخل (\d+) سم و(\d+) سم و(\d+) سم\. ما أكبر عدد من المكعّبات التي طول حرف كلّ منها (\d+) سم/); assert.ok(m, w); const e = +m[4];
  oneNum(q, Math.floor(+m[1] / e) * Math.floor(+m[2] / e) * Math.floor(+m[3] / e), w); };
const hm = t => { const p = t.match(/^(\d+):(\d\d)$/); return p ? +p[1] * 60 + +p[2] : NaN; };
V.g5units = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^انطلقت حافلة الساعة (\d+:\d\d)، واستغرقت رحلتها (\d+) دقيقة\. متى وصلت؟$/))) { const e = hm(m[1]) + +m[2]; return oneBy(q, o => hm(o) === e && /^\d+:[0-5]\d$/.test(o), w); }
  ok(convQ(q, w), w + ': conversion question'); };
const MASC = { 'حمراء': 'أحمر', 'زرقاء': 'أزرق', 'بيضاء': 'أبيض', 'خضراء': 'أخضر', 'صفراء': 'أصفر', 'سوداء': 'أسود' };
V.g5space = (q, w) => { const s = T(q); let m;
  if (s.startsWith('كيس فيه')) { const cs = [...s.matchAll(/(\d+) كرات (\S+?)(?=[ .])/g)].map(x => MASC[x[2]]); ok(cs.every(Boolean), w); return oneSet(q, cs, w); }
  if ((m = s.match(/كُتبت عليها (الأعداد الفرديّة|الأعداد الزوجيّة|مضاعفات العدد 3) الأقلّ من (\d+)،/))) { const L = +m[2], f = { 'الأعداد الفرديّة': x => x % 2 === 1, 'الأعداد الزوجيّة': x => x % 2 === 0 && x > 0, 'مضاعفات العدد 3': x => x % 3 === 0 }[m[1]]; return oneNum(q, range(1, L - 1).filter(f).length, w); }
  m = s.match(/حروف كلمة «(\S+)»/); assert.ok(m, w); oneNum(q, new Set([...m[1]]).size, w); };
function dieEvent(t) { let m; const D = range(1, 6);
  const P = { 'ظهور عدد زوجيّ': x => x % 2 === 0, 'ظهور عدد فرديّ': x => x % 2 === 1, 'ظهور عدد أوّليّ': isPrime, 'ظهور عدد من مضاعفات العدد 3': x => x % 3 === 0, 'ظهور عدد زوجيّ من مضاعفات العدد 3': x => x % 6 === 0,
    'ظهور عدد فرديّ أوّليّ': x => x % 2 === 1 && isPrime(x), 'ظهور عدد زوجيّ أوّليّ': x => x % 2 === 0 && isPrime(x), 'ظهور عدد فرديّ من مضاعفات العدد 3': x => x % 2 === 1 && x % 3 === 0,
    'ظهور عدد مكوّن من منزلتين': x => x >= 10, 'ظهور عدد من 1 إلى 6': x => x >= 1 && x <= 6 };
  if (P[t]) return D.filter(P[t]);
  if ((m = t.match(/^ظهور عدد أكبر من أو يساوي (\d+)$/))) return D.filter(x => x >= +m[1]);
  if ((m = t.match(/^ظهور عدد أكبر من (\d+)$/))) return D.filter(x => x > +m[1]);
  if ((m = t.match(/^ظهور عدد (?:أقلّ|أصغر) من (\d+)$/))) return D.filter(x => x < +m[1]);
  if ((m = t.match(/^ظهور العدد (\d+)$/))) return D.filter(x => x === +m[1]);
  throw new Error('unknown event ' + t); }
V.g5event = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^عند رمي حجر نرد مرّة واحدة، ما الحادث «(.+)»؟$/))) return oneSet(q, dieEvent(m[1]).map(String), w);
  if ((m = s.match(/^عند رمي حجر نرد مرّة واحدة، ما نوع حادث «(.+)»؟$/))) { const n = dieEvent(m[1]).length; ok([0, 1, 6].includes(n), w + ': classifiable event'); return oneText(q, n === 0 ? 'حادث مستحيل' : n === 6 ? 'حادث أكيد' : 'حادث بسيط', w); }
  m = s.match(/^عند رمي حجر نرد مرّة واحدة، كم عدد نواتج حادث «(.+)»؟$/); assert.ok(m, w); oneNum(q, dieEvent(m[1]).length, w); };

// ——— grade 7 ———
V.g7setlist = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^س = \{أ: أ عدد محصور بين (\d+) و(\d+)، وأ يقبل القسمة على (\d+)\}\./))) return oneSet(q, range(+m[1] + 1, +m[2] - 1).filter(x => x % +m[3] === 0).map(String), w);
  if ((m = s.match(/^ص = \{ب: ب عدد صحيح، (-?\d+) ≤ ب ≤ (-?\d+)\}\. كم عدد عناصر ص؟$/))) return oneNum(q, +m[2] - +m[1] + 1, w);
  if ((m = s.match(/^ع = مجموعة أرقام العدد (\d+)\. كم عدد عناصر ع؟$/))) return oneNum(q, new Set(m[1]).size, w);
  if ((m = s.match(/^ما مجموعة عوامل العدد (\d+)؟$/))) { const n = +m[1]; between(n, 6, 36, w); return oneSet(q, range(1, n).filter(x => n % x === 0).map(String), w); }
  m = s.match(/^أ = \{هـ: هـ عدد طبيعيّ أوّليّ، هـ ≤ (\d+)\}\./); assert.ok(m, w); oneSet(q, range(1, +m[1]).filter(isPrime).map(String), w); };
V.g7member = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^إذا كانت س = (\{.*?\})، فأيّ العبارات الآتية صحيحة؟$/))) { const S = setOf(m[1]);
    return oneBy(q, o => { let p; if ((p = o.match(/^(-?\d+) ∈ س$/))) return S.includes(p[1]); if ((p = o.match(/^(-?\d+) ∉ س$/))) return !S.includes(p[1]); p = o.match(/^(\{.*\}) ⊆ س$/); assert.ok(p, w + ': statement ' + o); return setOf(p[1]).every(x => S.includes(x)); }, w); }
  if ((m = s.match(/^أضع الرمز المناسب: (.+) \.{7} (\{.*\})$/))) { const S = setOf(m[2]), L = setOf(m[1]);
    return oneBy(q, o => L ? (o === '⊆' ? L.every(x => S.includes(x)) : o === '⊄' ? !L.every(x => S.includes(x)) : false) : (o === '∈' ? S.includes(m[1]) : o === '∉' ? !S.includes(m[1]) : false), w); }
  if ((m = s.match(/^هل (.+) منتهية أم غير منتهية؟$/))) { const inf = /مضاعفات العدد|الأعداد الأوّليّة$|الأكبر من/.test(m[1]); ok(/مضاعفات العدد|قواسم العدد|الأعداد الأوّليّة|الأصغر من|الأكبر من/.test(m[1]), w); return oneText(q, inf ? 'غير منتهية' : 'منتهية', w); }
  m = s.match(/^كم عدد عناصر مجموعة الأعداد الفرديّة الأصغر من (\d+)؟$/); assert.ok(m, w); oneNum(q, range(1, +m[1] - 1).filter(x => x % 2).length, w); };
V.g7subsets = (q, w) => { const s = T(q); let m, n;
  if ((m = s.match(/أحد أرقام العدد (\d+)\}؟$/))) n = new Set(m[1]).size;
  else if ((m = s.match(/أحد أحرف كلمة «(\S+)»\}؟$/))) n = new Set([...m[1]]).size;
  else { m = s.match(/س = (\{[^}:]*\})؟$/); assert.ok(m, w); n = new Set(setOf(m[1])).size; }
  between(n, 1, 5, w); oneNum(q, 2 ** n, w); };
V.g7setcomp = (q, w) => { const s = T(q); let m, K, S;
  if ((m = s.match(/^ك = \{1، 2، …، (\d+)\}، س = \{هـ: (.+)، هـ ∈ ك\}\. /))) { K = range(1, +m[1]); let p;
    const f = (p = m[2].match(/^هـ من قواسم العدد (\d+)$/)) ? (x => +p[1] % x === 0) : { 'هـ عدد فرديّ': x => x % 2 === 1, 'هـ عدد زوجيّ': x => x % 2 === 0, 'هـ من مضاعفات العدد 3': x => x % 3 === 0, 'هـ عدد أوّليّ': isPrime }[m[2]]; assert.ok(f, w); S = K.filter(f); }
  else { m = s.match(/^ك = (\{.*?\})، س = (\{.*?\})\. /); assert.ok(m, w); K = setOf(m[1]).map(Number); S = setOf(m[2]).map(Number); ok(S.every(x => K.includes(x)), w + ': س ⊆ ك'); }
  const C = K.filter(x => !S.includes(x)); if (/كم عدد عناصر سَ؟$/.test(s)) return oneNum(q, C.length, w); oneSet(q, C.map(String), w); };
V.g7setops = (q, w) => { const m = T(q).match(/^س = (\{.*?\}|Ø)، ص = (\{.*?\}|Ø)\. أجد س (∪|∩) ص\.$/); assert.ok(m, w); const A = setOf(m[1]), B = setOf(m[2]);
  oneSet(q, m[3] === '∪' ? [...new Set(A.concat(B))] : A.filter(x => B.includes(x)), w); };
V.g7setdiff = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^س = (\{.*?\})، ص = (\{.*?\})\. أجد (س − ص|ص − س)\.$/))) { const A = setOf(m[1]), B = setOf(m[2]), [X, Y] = m[3] === 'س − ص' ? [A, B] : [B, A]; return oneSet(q, X.filter(x => !Y.includes(x)), w); }
  m = s.match(/^في صفّ (\d+) طالبًا، نجح (\d+) منهم في العلوم، و(\d+) في الرياضيّات، و(\d+) في المبحثين معًا\. (.+)$/); assert.ok(m, w); const [Tt, A, B, C] = [1, 2, 3, 4].map(i => +m[i]);
  ok(C < A && C < B && A + B - C < Tt, w + ': consistent Venn data');
  const ans = { 'كم طالبًا نجح في العلوم فقط؟': A - C, 'كم طالبًا نجح في الرياضيّات فقط؟': B - C, 'كم طالبًا لم ينجح في أيّ من المبحثين؟': Tt - (A + B - C), 'كم طالبًا نجح في مبحث واحد على الأقلّ؟': A + B - C }[m[5]];
  assert.ok(ans !== undefined, w); oneNum(q, ans, w); };
const valsOf = t => Object.fromEntries([...t.matchAll(/([\u0621-\u064A]) = (-?\d+)/g)].map(m => [m[1], +m[2]]));
V.g7eval = (q, w) => { const m = T(q).match(/^ما القيمة العدديّة للمقدار (.+) عندما (.+)؟$/); assert.ok(m, w); const P = poly(m[1]); assert.ok(P, w + ': expression parses'); const vals = valsOf(m[2]);
  Object.values(vals).forEach(v => { between(Math.abs(v), 1, 6, w); }); oneNum(q, evalPoly(P, vals), w); };
function mgcd(A, B) { const [[ka, ca]] = [...A], [[kb, cb]] = [...B], va = {}, vb = {}; for (const x of ka.matchAll(/([\u0621-\u064A])(\d+)/g)) va[x[1]] = +x[2]; for (const x of kb.matchAll(/([\u0621-\u064A])(\d+)/g)) vb[x[1]] = +x[2];
  const key = Object.keys(va).filter(v => v in vb).sort().map(v => v + Math.min(va[v], vb[v])).join(''); return new Map([[key, g(ca, cb)]]); }
V.g7simplify = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^أكتب المقدار في أبسط صورة: (.+)$/))) { const P = poly(m[1]); assert.ok(P, w); onePoly(q, P, w); const ans = st(q.o[q.a]); ok(ans.split(/ [+−] /).length === P.size, w + ': like terms collected'); return; }
  if ((m = s.match(/^أجد الناتج: (.+) × (.+)$/))) return onePoly(q, pmul(poly(m[1]), poly(m[2])), w);
  if ((m = s.match(/^أجد مفكوك: (\d+)\((.+)\)$/))) return onePoly(q, pmul(new Map([['', +m[1]]]), poly(m[2])), w);
  if ((m = s.match(/^ما العامل المشترك الأكبر للحدّين (.+) ، (.+)؟$/))) return onePoly(q, mgcd(poly(m[1]), poly(m[2])), w);
  m = s.match(/^أجد الناتج: (.+) ÷ (.+)$/); assert.ok(m, w); const A = poly(m[1]), B = poly(m[2]); const [[kb, cb]] = [...B];
  const out = new Map(); for (const [ka, ca] of A) { const va = {}; for (const x of ka.matchAll(/([\u0621-\u064A])(\d+)/g)) va[x[1]] = +x[2]; for (const x of kb.matchAll(/([\u0621-\u064A])(\d+)/g)) va[x[1]] -= +x[2];
    ok(Object.values(va).every(e => e >= 0) && ca % cb === 0, w + ': exact division'); out.set(Object.keys(va).filter(v => va[v]).sort().map(v => v + va[v]).join(''), ca / cb); } onePoly(q, out, w); };
function solveLin(l, r, v, w) { const L = poly(l), Rr = poly(r); assert.ok(L && Rr, w + ': equation parses'); const a = (L.get(v + '1') || 0) - (Rr.get(v + '1') || 0), b = (Rr.get('') || 0) - (L.get('') || 0);
  for (const k of [...L.keys(), ...Rr.keys()]) ok(k === '' || k === v + '1', w + ': linear in one variable'); ok(a !== 0 && b % a === 0, w + ': integer solution'); return b / a; }
V.g7lin1 = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^أحلّ المعادلة: (.+) = (.+)\. ما قيمة ([\u0621-\u064A])؟$/))) { const x = solveLin(m[1], m[2], m[3], w); ok(!poly(m[2]).has(m[3] + '1'), w + ': variable on one side'); between(x, -12, 30, w); return oneNum(q, x, w); }
  m = s.match(/^ضُرب عدد في (\d+)، وأُضيف إلى الناتج (\d+)، فكان الناتج (\d+)\. ما العدد؟$/); assert.ok(m, w); ok((+m[3] - +m[2]) % +m[1] === 0, w); oneNum(q, (+m[3] - +m[2]) / +m[1], w); };
const MTH = { 'مثلَي': 2, 'ثلاثة أمثال': 3, 'أربعة أمثال': 4, 'خمسة أمثال': 5 };
V.g7lin2 = (q, w) => { const s = T(q); let m;
  if ((m = s.match(/^أحلّ المعادلة: (.+) = (.+)\. ما قيمة ([\u0621-\u064A])؟$/))) { ok(poly(m[1]).has(m[3] + '1') && poly(m[2]).has(m[3] + '1'), w + ': variable on both sides'); const x = solveLin(m[1], m[2], m[3], w); between(x, -6, 12, w); return oneNum(q, x, w); }
  m = s.match(/^عدد يساوي (.+) عدد آخر، ومجموع العددين (\d+)\. ما العدد (الأكبر|الأصغر)؟$/); assert.ok(m, w); const k = MTH[m[1]]; assert.ok(k, w); const S = +m[2]; ok(S % (k + 1) === 0, w);
  oneNum(q, m[3] === 'الأكبر' ? S / (k + 1) * k : S / (k + 1), w); };

// ── run ──
const totals = { gens: 0, runs: 0, lessonsGen: 0, lessonsStatic: 0, static: 0 };
for (const gr of ['g4', 'g5', 'g7']) {
  const { w, before } = load(gr), MG = w.MG, EX = w.MG_EXTRA || {}, QB = w.QBANK || {};
  const LES = new Map(); w.UNITS.forEach(u => u.les.forEach(l => LES.set(l.id, l)));
  for (const k of Object.keys(before)) ok(MG[k] === before[k], gr + ': existing key ' + k + ' unchanged');
  const fresh = Object.keys(MG).filter(k => !(k in before));
  ok(fresh.length > 0, gr + ': new generators added');
  const noGen = [...LES.values()].filter(l => !(l.gen || []).some(k => before[k])).map(l => l.id);
  for (const id of noGen) ok(EX[id] || QB[id], gr + ' ' + id + ': lesson without a generator now has new questions');
  for (const [id, ks] of Object.entries(EX)) { ok(LES.has(id), gr + ' ' + id + ': MG_EXTRA lesson exists'); ok(noGen.includes(id), gr + ' ' + id + ': had no generator');
    ok(Array.isArray(ks) && ks.length > 0, gr + ' ' + id + ': keys'); ks.forEach(k => ok(fresh.includes(k), gr + ' ' + id + ': ' + k + ' is a new MG key')); }
  for (const k of fresh) ok(Object.values(EX).some(ks => ks.includes(k)), gr + ': ' + k + ' is used by a lesson');
  // generators
  for (const k of fresh) { assert.ok(V[k], gr + ': verifier for ' + k); totals.gens++;
    for (let i = 0; i < RUNS; i++) { const q = MG[k](), where = gr + ' ' + k + ' #' + i + ': ' + st(q && q.q) + ' | ' + (q && q.o || []).map(st).join(' ; ');
      ok(q && typeof q.q === 'string' && q.q.length > 5 && Array.isArray(q.o) && q.o.length >= 3 && q.o.length <= 4 && q.a === 0 && typeof q.ex === 'string' && q.ex.length > 5, where + ': shape');
      ok(new Set(q.o.map(st)).size === q.o.length, where + ': distinct options');
      ok(!BAD.test(q.q + q.o.join('') + q.ex), where + ': no NaN/undefined');
      ok(!/[<>&]/.test(q.q.replace(/[\u2066-\u2069]/g, '')), where + ': question text has no raw HTML');
      ok(q.o.every(o => st(o).length > 0), where + ': no empty option');
      V[k](q, where); totals.runs++; }
    const kinds = new Set(); for (let i = 0; i < 300; i++) { const q = MG[k](); kinds.add(st(q.q) + '|' + q.o.map(st).sort().join('|')); }
    ok(kinds.size >= 60, gr + ' ' + k + ': fresh questions (' + kinds.size + ' different in 300 calls)'); }
  // static bank
  for (const [id, qs] of Object.entries(QB)) { const l = LES.get(id); ok(l, gr + ' ' + id + ': QBANK lesson exists'); ok(!EX[id], gr + ' ' + id + ': static or generated, not both'); ok(qs.length === 8, gr + ' ' + id + ': 8 static questions');
    totals.lessonsStatic++; const strip = s => String(s).replace(/\s*\(ص[^)]*\)/g, '').replace(/[\u064B-\u0652]/g, '').trim(), book = new Set((l.bmc || []).map(b => strip(b[0])));
    const seen = new Set();
    for (const x of qs) { const where = gr + ' ' + id + ' static: ' + x.q; totals.static++;
      ok(typeof x.q === 'string' && x.q.length > 8 && Array.isArray(x.o) && x.o.length >= 2 && x.o.length <= 4 && Number.isInteger(x.a) && x.a >= 0 && x.a < x.o.length, where + ': shape');
      ok(typeof x.ex === 'string' && x.ex.length > 5 && typeof x.src === 'string' && x.src.length > 2, where + ': ex and src');
      ok(new Set(x.o.map(o => strip(o))).size === x.o.length, where + ': distinct options');
      ok(!BAD.test(JSON.stringify(x)) && !/[<>&]/.test(x.q), where + ': clean text');
      ok(!book.has(strip(x.q)), where + ': not a copy of a book item'); ok(!seen.has(x.q), where + ': not repeated'); seen.add(x.q);
      ok(!/\(ص\s/.test(x.q + x.o.join('')), where + ': no page reference in question or options'); } }
  totals.lessonsGen += Object.keys(EX).length;
  // wiring as the coordinating session will do it: lesQs sees l.gen + MG_EXTRA[l.id] and still builds a full, fresh quiz
  { const win = {}; win.window = win; win.CFG = { grade: +gr.slice(1), subject: 'math', key: 'k' };
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    win.APP = { esc: x => String(x), ic: () => '', pick: a => a[Math.floor(rand() * a.length)], shuffle, S: { done: {}, seen: {} }, R: {}, quiz() {}, ar: x => String(x), save() {}, $: () => null, $$: () => [] };
    const M = Object.create(Math); M.random = rand; const c2 = vm.createContext(Object.assign(win, { console, Math: M }));
    for (const f of ['content.js', 'mgen.js', 'mgen2.js']) vm.runInContext(read(gr + '/math/' + f), c2);
    win.UNITS.forEach(u => u.les.forEach(l => { if (win.MG_EXTRA[l.id]) l.gen = (l.gen || []).concat(win.MG_EXTRA[l.id]); }));
    vm.runInContext(read(gr + '/math/les.js'), c2); const GN = win.APP.gen;
    for (const id of Object.keys(EX)) { const l = GN.LES.find(x => x.id === id), book = new Set(GN.bookQs(l).map(x => st(x.q)));
      for (let r = 0; r < 3; r++) { const qs = GN.lesQs(l, 1); ok(qs.length >= 10 && qs.length <= 14, gr + ' ' + id + ': wired quiz length ' + qs.length);
        ok(qs.filter(x => !book.has(st(x.q)) && x.o.length >= 3 && !x.keep).length >= 4, gr + ' ' + id + ': wired quiz has generated questions'); } } }
}
console.log('qbank-math: ' + checks + ' checks passed — ' + totals.gens + ' new generators × ' + RUNS + ' runs (' + totals.runs + ' questions verified), ' + totals.lessonsGen + ' lessons with generators, ' + totals.lessonsStatic + ' lessons with ' + totals.static + ' static questions');
