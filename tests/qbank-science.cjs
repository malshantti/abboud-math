'use strict';
// AI-written question banks for science in grades 4, 5 and 7 (g4/science, g5/science, g7/science qbank-ai.js).
// Each file defines window.QBANK = { lessonId: [ {q, o, a, ex, src}, ... ] }. This test checks the shape only;
// it cannot judge scientific accuracy (that needs a teacher's review). Checked here:
// - the file says it is AI-written and not teacher-reviewed, and is dated
// - every lesson id in content.js has exactly 8 questions, and no unknown lesson ids
// - 3-4 options, all distinct and non-empty, a in range, non-empty explanation, non-empty src
// - every src reference (pts[i], terms[i], facts[i], ex[i], bmc[i]) points at an item that exists in that lesson
// - no question repeats a book item (bmc, bq, ex) of the same lesson or another bank question of the same grade
// - no HTML-significant characters, because les.js renders question text as HTML
// The bank is not wired into les.js or sw.js by this change; the test does not require that.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
// Normalise Arabic text for duplicate checks: drop diacritics, tatweel, punctuation, page notes in brackets.
const norm = s => String(s)
  .replace(/\((?:ص|تمرين)[^)]*\)/g, ' ')
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[^\p{L}\p{N}−-]+/gu, ' ').trim();
const counts = {};
for (const g of ['g4', 'g5', 'g7']) {
  const dir = path.join(root, g, 'science');
  const src = fs.readFileSync(path.join(dir, 'qbank-ai.js'), 'utf8');
  const head = src.split('\n').slice(0, 4).join('\n');
  ok(/AI-written/.test(head) && /NOT teacher-reviewed/.test(head) && /2026-12-23/.test(head), g + ': header marks the bank AI-written, not teacher-reviewed, dated');
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(dir, 'content.js'), 'utf8'), ctx);
  vm.runInContext(src, ctx, { filename: g + '/science/qbank-ai.js' });
  const UNITS = ctx.window.UNITS, QB = ctx.window.QBANK;
  ok(Array.isArray(UNITS) && QB && typeof QB === 'object', g + ': content and bank load');
  const LES = {}; UNITS.forEach(u => u.les.forEach(l => { LES[l.id] = l; }));
  for (const id of Object.keys(QB)) ok(LES[id], g + ': bank lesson id ' + id + ' exists in content.js');
  const seenQ = new Map();
  let n = 0;
  for (const [id, l] of Object.entries(LES)) {
    const qs = QB[id];
    ok(Array.isArray(qs) && qs.length === 8, g + ' ' + id + ': exactly 8 questions (got ' + (qs ? qs.length : 0) + ')');
    const book = new Set([...(l.bmc || []).map(b => norm(b[0])), ...(l.bq || []).map(b => norm(b[0])), ...(l.ex || []).map(e => norm(e[0]))]);
    qs.forEach((q, i) => {
      const tag = g + ' ' + id + ' #' + (i + 1);
      ok(typeof q.q === 'string' && q.q.trim().length >= 8, tag + ': question text');
      ok(Array.isArray(q.o) && q.o.length >= 3 && q.o.length <= 4, tag + ': 3-4 options');
      ok(q.o.every(o => typeof o === 'string' && o.trim()), tag + ': options non-empty');
      ok(new Set(q.o.map(norm)).size === q.o.length, tag + ': options distinct');
      ok(Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length, tag + ': answer index in range');
      ok(typeof q.ex === 'string' && q.ex.trim().length >= 10, tag + ': explanation');
      ok(typeof q.src === 'string' && q.src.trim(), tag + ': src given');
      const refs = [...q.src.matchAll(/(pts|terms|facts|ex|bmc|bq)\[(\d+)\]/g)];
      ok(refs.length > 0, tag + ': src names lesson parts');
      for (const [, k, j] of refs) ok(Array.isArray(l[k]) && l[k][+j] !== undefined, tag + ': src ' + k + '[' + j + '] exists in lesson');
      const all = [q.q, ...q.o, q.ex].join(' ');
      ok(!/[<>&]/.test(all), tag + ': no HTML-significant characters');
      const nq = norm(q.q);
      ok(!book.has(nq), tag + ': not a copy of a book item');
      ok(!seenQ.has(nq), tag + ': not a repeat of ' + seenQ.get(nq));
      seenQ.set(nq, tag);
      n++;
    });
  }
  counts[g] = { lessons: Object.keys(LES).length, questions: n };
}
console.log('qbank-science: ' + checks + ' checks passed', JSON.stringify(counts));
