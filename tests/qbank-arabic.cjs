'use strict';
// Arabic grades 4, 5 and 7: the extra question bank gX/arabic/qbank-ai.js (window.QBANK, AI-written, not teacher-reviewed).
// Checks shape (8 per lesson, 3-4 distinct options, a in range, non-empty ex and src), that every lesson id exists in
// content.js (window.UNITS) and every UNITS lesson has a bank, that src points at a real part of the lesson, that the file
// header marks it as AI-written and not reviewed, and that no question repeats a book item, a worked example, a term,
// a fact or another bank question (exact after normalising, or near-identical by word overlap).
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
const norm = s => String(s).replace(/\(ص\s*[\d٠-٩–-]+\)|\(تمرين من الكتاب[^)]*\)/g, '')
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[^\u0621-\u064A0-9a-zA-Z]+/g, ' ').trim();
const words = s => new Set(norm(s).split(' ').filter(w => w.length > 1));
const jacc = (a, b) => { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n); };
const SRC = /^(pts|terms|facts|ex|bq|bmc)\[(\d+)\]$/;
const totals = {};
for (const g of ['g4', 'g5', 'g7']) {
  const d = path.join(root, g, 'arabic'), file = path.join(d, 'qbank-ai.js');
  ok(fs.existsSync(file), g + ': qbank-ai.js exists');
  const src = fs.readFileSync(file, 'utf8'), head = src.split('\n').slice(0, 6).join('\n');
  ok(/AI-written/.test(head) && /NOT teacher-reviewed/.test(head) && /2026-12-23/.test(head), g + ': header marks the bank as AI-written, not teacher-reviewed, dated');
  ok(!/<[a-z\/][^>]*>/i.test(src.slice(src.indexOf('\nwindow.QBANK'))), g + ': no HTML in the bank data');
  const win = {}; win.window = win; const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(d, 'content.js'), 'utf8'), ctx);
  vm.runInContext(src, ctx, { filename: file });
  const U = win.UNITS, QB = win.QBANK;
  ok(Array.isArray(U) && QB && typeof QB === 'object', g + ': UNITS and QBANK load');
  const LES = new Map(); U.forEach(u => u.les.forEach(l => LES.set(l.id, l)));
  for (const id of Object.keys(QB)) ok(LES.has(id), g + ': bank lesson ' + id + ' exists in UNITS');
  // every text the child already meets in this subject: book items, worked examples, book exercises, terms, facts
  const seen = [];
  for (const l of LES.values()) {
    (l.bmc || []).forEach(b => seen.push([l.id, b[0]]));
    (l.ex || []).forEach(e => seen.push([l.id, e[0]]));
    (l.bq || []).forEach(e => seen.push([l.id, e[0]]));
    (l.terms || []).forEach(t => seen.push([l.id, t[1]]));
    (l.facts || []).forEach(f => seen.push([l.id, f[0]]));
  }
  const seenNorm = new Set(seen.map(x => norm(x[1])));
  const bankNorm = new Map();
  let n = 0;
  for (const [id, l] of LES) {
    const qs = QB[id];
    ok(Array.isArray(qs) && qs.length === 8, g + ' ' + id + ': exactly 8 bank questions (got ' + (qs && qs.length) + ')');
    const own = seen.filter(x => x[0] === id).map(x => x[1]);
    qs.forEach((q, i) => {
      const at = g + ' ' + id + ' #' + i + ': ';
      ok(q && typeof q.q === 'string' && norm(q.q).length > 3, at + 'question text');
      ok(Array.isArray(q.o) && q.o.length >= 3 && q.o.length <= 4, at + '3-4 options');
      ok(q.o.every(o => typeof o === 'string' && o.trim().length > 0), at + 'options are non-empty text');
      ok(new Set(q.o.map(o => o.replace(/\s+/g, ' ').trim())).size === q.o.length, at + 'options are distinct (diacritics count: سمعتَ ≠ سمعتِ)');
      ok(Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length, at + 'answer index in range');
      ok(typeof q.ex === 'string' && norm(q.ex).length > 12 && !/^الاجابه\s/.test(norm(q.ex)), at + 'explanation teaches, not just the answer');
      const m = SRC.exec(q.src || '');
      ok(m && Array.isArray(l[m[1]]) && +m[2] < l[m[1]].length, at + 'src points at a real part of the lesson (' + q.src + ')');
      ok(norm(q.o[q.a]) !== norm(q.q), at + 'answer is not the question');
      const k = norm(q.q);
      ok(!seenNorm.has(k), at + 'question text does not repeat a book item, example, term or fact');
      ok(!own.some(t => jacc(t, q.q) >= 0.8), at + 'question is not a near-copy of a book item of the lesson');
      const kk = k + '|' + q.o.map(norm).sort().join('|'); // a shared stem such as «أيّ جملة صحيحة؟» is fine with other options
      ok(!bankNorm.has(kk), at + 'question is not repeated elsewhere in the bank (' + (bankNorm.get(kk) || '') + ')');
      bankNorm.set(kk, id + '#' + i);
      n++;
    });
  }
  totals[g] = { lessons: LES.size, questions: n };
}
console.log('qbank-arabic: ' + checks + ' checks ok', JSON.stringify(totals));
