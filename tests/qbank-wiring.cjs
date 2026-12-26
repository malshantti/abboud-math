'use strict';
// Grades 4, 5 and 7: the AI-written question banks (qbank-ai.js, QBANK) and the extra generators (mgen2.js, MG_EXTRA) reach the lesson quiz.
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
  for (const f of ['content.js', 'mgen.js', 'sc-gen.js', 'mgen2.js', 'qbank-ai.js']) { const p = path.join(d, f); if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p }); }
  vm.runInContext(fs.readFileSync(path.join(d, 'les.js'), 'utf8'), ctx, { filename: path.join(d, 'les.js') });
  return win.APP.gen;
}
let withBank = 0, withExtra = 0;
for (const g of ['g4', 'g5', 'g7']) for (const s of ['arabic', 'english', 'math', 'science']) {
  const d = path.join(root, g, s), G = load(g, s);
  const html = fs.readFileSync(path.join(d, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(d, 'sw.js'), 'utf8');
  for (const f of ['qbank-ai.js', 'mgen2.js']) if (fs.existsSync(path.join(d, f))) {
    ok(html.indexOf('src="' + f + '?v=') > 0 && html.indexOf('src="' + f + '?v=') < html.indexOf('src="les.js?v='), g + '/' + s + ': ' + f + ' loads before les.js');
    ok(sw.includes('"' + f + '?v='), g + '/' + s + ': ' + f + ' precached in sw.js');
  }
  const QB = (() => { const ctx = { window: {} }; ctx.window.window = ctx.window; const p = path.join(d, 'qbank-ai.js'); if (fs.existsSync(p)) { vm.createContext(ctx); vm.runInContext(fs.readFileSync(p, 'utf8'), ctx); } return ctx.window.QBANK || {}; })();
  for (const l of G.LES) {
    if (l.bo) continue;
    if (QB[l.id]) {
      let seen = 0; for (let t = 0; t < 5; t++) seen += G.lesQs(l).filter(q => q.ai === 1).length;
      ok(seen > 0, l.id + ' ' + g + '/' + s + ': bank questions reach the lesson quiz'); withBank++;
    }
    if ((G.NUM[l.id] || []).length && !(l.gen || []).length) withExtra++;
  }
}
ok(withBank >= 217, 'lessons with a bank in the quiz: ' + withBank);
ok(withExtra >= 60, 'lessons whose only generators come from mgen2.js: ' + withExtra);
console.log('qbank-wiring: ' + checks + ' checks passed (' + withBank + ' lessons with bank questions, ' + withExtra + ' with new generators)');
