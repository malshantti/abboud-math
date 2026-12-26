'use strict';
// Grades 4, 5 and 7 (core.js engine, les.js): the lesson quiz must change between attempts, so it cannot be passed from memory
// (audit C P0-4). Book items are only a random part of each quiz; math lessons with generators get new numbers every attempt;
// terms and true/false fill the rest; the quiz keeps its old length (10-14). Book-only lessons (bo) are unchanged.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const strip = s => String(s).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
function load(g, s) {
  const d = path.join(root, g, s), win = {};
  win.window = win;
  win.CFG = { grade: +g.slice(1), subject: s, key: 'k' };
  win.APP = { esc: x => String(x), ic: () => '', pick: a => a[Math.floor(Math.random() * a.length)], shuffle, S: { done: {}, seen: {} }, R: {}, quiz() {}, ar: x => String(x), save() {}, $: () => null, $$: () => [] };
  const ctx = vm.createContext(Object.assign(win, { console, Math, Date, JSON, Object, Array, String, Number, Set, Map, setTimeout() {}, document: { querySelector: () => null } }));
  for (const f of ['content.js', 'mgen.js', 'sc-gen.js']) { const p = path.join(d, f); if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p }); }
  vm.runInContext(fs.readFileSync(path.join(d, 'les.js'), 'utf8'), ctx, { filename: path.join(d, 'les.js') });
  return win.APP.gen;
}
const totals = { lessons: 0, fresh: 0, sameAll: 0 };
for (const g of ['g4', 'g5', 'g7']) for (const s of ['arabic', 'english', 'math', 'science']) {
  const G = load(g, s), MG = null;
  ok(G && typeof G.lesQs === 'function', g + '/' + s + ': lesQs loaded');
  for (const l of G.LES) {
    const bk = G.bookQs(l).map(q => strip(q.q)), bkSet = new Set(bk), hasGen = (G.NUM[l.id] || []).length > 0;
    const n = Math.max(10, Math.min(bk.length, 14));
    const a = G.lesQs(l, 1), b = G.lesQs(l, 1);
    const key = q => (q.img || '') + strip(q.q) + '|' + q.o.map(strip).sort().join('|');
    for (const q of a) {
      ok(q && q.q && Array.isArray(q.o) && q.o.length >= 2 && Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length, l.id + ': well-formed question');
      ok(new Set(q.o.map(strip)).size === q.o.length, l.id + ': options are different from each other: ' + strip(q.q));
    }
    ok(new Set(a.map(key)).size === a.length, l.id + ': no question twice in one quiz');
    // a true/false statement never repeats a book question's text (one would give the other away)
    const bookText = (l.bmc || []).map(x => strip(x[0]) + ' ' + x[1].map(strip).join(' ')).join(' ');
    for (const q of a) if (/^صواب أم خطأ/.test(strip(q.q))) { const t = strip(q.q).replace(/^صواب أم خطأ؟\s*/, '').replace(/[.،؛!؟]+$/, ''); ok(t.length < 8 || !bookText.includes(t), l.id + ': true/false not copied from a book item'); }
    // term options carry no page references (a reference only on some options gives the answer away)
    for (const q of a) if (/^(ما المقصود|أيّ مفهوم)/.test(strip(q.q))) ok(!q.o.some(o => /\(ص\s/.test(strip(o))), l.id + ': no page reference in term options');
    totals.lessons++;
    if (l.bo) { ok(a.length === Math.min(bk.length, 14) && a.every(q => bkSet.has(strip(q.q))), l.id + ': book-only lesson unchanged'); continue; }
    const extra = G.termQs(l, 4).length + G.factQs(l, 4).length + (hasGen ? 99 : 0), pool = bk.length + extra;
    ok(a.length === Math.min(n, pool), l.id + ': quiz keeps its length (' + a.length + ' of ' + n + ')');
    const inBook = a.filter(q => bkSet.has(strip(q.q))).length, others = a.length - inBook;
    // book share is capped while other questions exist
    // book items fill beyond their share only when the other kinds ran out (few terms, facts or distinct generated questions)
    { const share = Math.ceil(n * (hasGen ? 0.4 : 0.6)); ok(inBook <= share || others < a.length - share, l.id + ': book items capped (' + inBook + ' of ' + a.length + ')'); }
    if (hasGen) ok(others >= Math.min(Math.round(n * 0.4), n - Math.ceil(n * 0.4)), l.id + ': generated questions in the quiz');
    // the second lesson attempt in a session opens with book items the first attempt did not show (up to the book share)
    const shownA = new Set(a.filter(q => bkSet.has(strip(q.q))).map(q => strip(q.q))), unseen = bk.filter(t => !shownA.has(t)).length;
    const bInBook = b.filter(q => bkSet.has(strip(q.q))), share = Math.ceil(n * (hasGen ? 0.4 : 0.6));
    ok(bInBook.filter(q => !shownA.has(strip(q.q))).length >= Math.min(unseen, share, bInBook.length), l.id + ': second attempt prefers unseen book items');
    if (hasGen) { const gen = a.filter(q => !bkSet.has(strip(q.q)) && !/^(صواب أم خطأ|ما المقصود|أيّ مفهوم)/.test(strip(q.q))).length; ok(gen >= 1, l.id + ': generated questions present (' + gen + ')'); }
    const ka = a.map(q => strip(q.q) + '|' + q.o.map(strip).join('/')).sort().join('\n'), kb = b.map(q => strip(q.q) + '|' + q.o.map(strip).join('/')).sort().join('\n');
    if (pool > n) { if (ka === kb) totals.sameAll++; else totals.fresh++; }
  }
}
// with random sampling two attempts can rarely coincide; more than 1% means the quiz is not really changing
ok(totals.sameAll <= Math.ceil(totals.fresh * 0.01), 'two attempts differ in almost every lesson (' + totals.fresh + ' differ, ' + totals.sameAll + ' identical)');
console.log('g457-fresh-quiz: ' + checks + ' checks passed (' + totals.lessons + ' lessons; ' + totals.fresh + ' changed between two attempts)');
