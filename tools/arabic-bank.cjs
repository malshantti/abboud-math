#!/usr/bin/env node
// Builds the school question bank (backend/resources/school/bank/gN-arabic.json) for the
// ui7 Arabic apps (g6, g8) from their own content.js, in the same shape as the g6 bank:
//   unit  {id:'P1U1', t:'الوحدة 1: <read title>', les:[...]}
//   L1    vocabulary of the reading text  → done in the app as P1U1:read
//   L2    the grammar questions of the unit → done in the app as P1U1:grammar
//   L3    vocabulary of the poem            → done in the app as P1U1:poem
// Usage: node tools/arabic-bank.cjs 8            (writes the file)
//        node tools/arabic-bank.cjs 6 --check    (prints how far it matches the committed bank)
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const grade = process.argv[2];
const check = process.argv.includes('--check');
if (!/^[68]$/.test(grade || '')) { console.error('usage: arabic-bank.cjs 6|8 [--check]'); process.exit(2); }

global.window = {};
require(path.join(root, 'g' + grade, 'arabic', 'content.js'));
const U = window.UNITS;

// a final dot may carry a stray haraka from the PDF text («تَرْخُصُ.ُ»)
const clean = s => String(s).trim().replace(/^[\u064b-\u0652]+/, '').replace(/\.[\u064b-\u0652]+$/, '').replace(/[.،,؛:]+$/, '').trim();
// A source line or the tail of the previous meaning (a «word» with a comma), not a word: «(البقرة: ٢٦٩)» split into word and meaning.
const junk = (w, m) => /[،,]/.test(w) || /^[(（]/.test(w) || /[)）]$/.test(m) || /^[\d٠-٩\s)]+$/.test(m);

function vocabQs(u, only) {
  const items = [];
  for (const k of only) {
    const s = u.sec[k];
    if (!s || !Array.isArray(s.voc)) continue;
    for (const [w, m] of s.voc) {
      if (w && m && !junk(clean(w), clean(m))) items.push({ w: clean(w), m: clean(m), pg: s.pg || null });
    }
  }
  // Distractors come from other meanings of the same unit first, then of the neighbouring units.
  const pool = [...new Set(items.map(x => x.m))];
  const extra = [];
  const i0 = U.indexOf(u);
  for (const d of [1, -1, 2, -2]) {
    const v = U[i0 + d];
    if (!v) continue;
    for (const k of ['read', 'poem']) for (const p of (v.sec[k] && v.sec[k].voc) || []) if (p[0] && p[1] && !junk(clean(p[0]), clean(p[1]))) extra.push(clean(p[1]));
  }
  return items.map((x, i) => {
    const others = pool.filter(m => m !== x.m);
    const picks = [];
    const step = Math.max(1, Math.floor(others.length / 3));
    for (const j of [i, i + step, i + 2 * step]) { // three wrong meanings, as in the other banks (four options)
      const m = others.length ? others[j % others.length] : null;
      if (m && !picks.includes(m)) picks.push(m);
    }
    for (const m of extra) { if (picks.length >= 3) break; if (m && m !== x.m && !picks.includes(m)) picks.push(m); }
    return ['ما معنى كلمة «' + x.w + '» كما وردت في الدرس؟', [x.m, ...picks.slice(0, 3)], 0, x.pg];
  }).filter(q => q[1].length >= 2);
}

function grammarQs(u) {
  const g = u.sec.grammar;
  if (!g || !Array.isArray(g.q)) return [];
  return g.q.filter(q => Array.isArray(q) && Array.isArray(q[1]) && q[1].length >= 2 && Number.isInteger(q[2]))
    .map(q => [q[0], q[1].slice(), q[2], g.pg || null]);
}

const bank = U.map((u, ui) => {
  const les = [];
  const v = vocabQs(u, ['read']);
  if (v.length) les.push({ id: u.id + 'L1', t: 'مفردات: ' + u.sec.read.t, q: v });
  const g = grammarQs(u);
  if (g.length) les.push({ id: u.id + 'L2', t: u.sec.grammar.t, q: g });
  const p = vocabQs(u, ['poem']);
  if (p.length) les.push({ id: u.id + 'L3', t: 'مفردات القصيدة: ' + u.sec.poem.t, q: p });
  return { id: u.id, t: 'الوحدة ' + (ui + 1) + ': ' + (u.sec.read ? u.sec.read.t : u.id), les };
}).filter(u => u.les.length);

const out = path.join(root, 'backend', 'resources', 'school', 'bank', 'g' + grade + '-arabic.json');
if (check) {
  const old = JSON.parse(fs.readFileSync(out, 'utf8'));
  const key = b => b.flatMap(u => [u.id + '|' + u.t].concat(u.les.flatMap(l => [l.id + '|' + l.t].concat(l.q.map(q => l.id + '|' + q[0] + '|' + q[1][q[2]] + '|' + q[3])))));
  const a = new Set(key(old)); const b = new Set(key(bank));
  const miss = [...a].filter(x => !b.has(x)); const add = [...b].filter(x => !a.has(x));
  console.log('committed', a.size, 'generated', b.size, 'missing', miss.length, 'extra', add.length);
  miss.slice(0, 8).forEach(x => console.log('- ' + x)); add.slice(0, 8).forEach(x => console.log('+ ' + x));
  process.exit(0);
}
fs.writeFileSync(out, JSON.stringify(bank) + '\n');
console.log('wrote', path.relative(root, out), bank.length, 'units', bank.reduce((n, u) => n + u.les.length, 0), 'lessons',
  bank.reduce((n, u) => n + u.les.reduce((m, l) => m + l.q.length, 0), 0), 'questions');
