#!/usr/bin/env node
'use strict';
/**
 * lesson-totals.cjs — lessons per subject, counted from the real subject data, for the parent report,
 * the admin student page and the teacher dashboard (backend/app/Support/Ar.php LESSON_TOTALS).
 *
 * The unit of "a lesson" follows what each engine family stores as done (see Ar::lessonsDone):
 *   early g1/g2  G1_COURSE.units[].lessons without `mergedInto`          → completed[id]
 *   g3           G3.units[].les (content.js + content-p2.js)             → done[id]
 *   engine       UNITS[].les (g4, g5, g7, g6/g8 science; content*.js)    → done[U1L1]
 *   g6/g8 arabic UNITS × ORD sections present (ar.js)                    → done['P1U1:read']
 *   ui7 math     book lessons, no reviews, no prerequisites (as learner-index.js) → skills[S…].status = mastered
 *   ui7 english  ENC.units (book units, data.js)                         → units[U1].quiz.best ≥ 80
 *
 * Usage:  node tools/lesson-totals.cjs          prints the PHP constant to paste into Ar.php
 *         node tools/lesson-totals.cjs --json   prints {progressKey: total}
 * tests/lesson-totals.cjs fails when Ar.php drifts from these counts.
 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..');

/** Progress key of a subject folder: the one key the subject's app saves under. */
const keyOf = (g, s) => (g === 8 && s === 'math' ? 'abboud_math_v1' : `bustan_g${g}_${s}_v1`);

function run(dir, files) {
  const ctx = { console: { log() {}, warn() {}, error() {} }, Math, JSON, Date, Object, Array, String, Number, RegExp, Set, Map, Symbol, Error, TypeError, parseInt, parseFloat, isFinite };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  ctx.document = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, append() {} }) };
  ctx.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  ctx.location = { hash: '', pathname: '/' + dir + '/', search: '' };
  ctx.addEventListener = () => {};
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, dir, f), 'utf8'), ctx, { filename: dir + '/' + f });
  return ctx;
}

/** Local scripts the subject page loads, in order (index.html), minus the runtime ones that need a real browser. */
function pageScripts(dir, skip) {
  const html = fs.readFileSync(path.join(ROOT, dir, 'index.html'), 'utf8');
  return [...html.matchAll(/<script[^>]+src="([^"#:]+\.js)/g)].map(m => m[1]).filter(f => !f.startsWith('../') && !skip.test(f));
}

function early(dir) {
  const ctx = run(dir, pageScripts(dir, /audio|art\.js|en-audio-ui/));
  const C = ctx.G1_COURSE;
  const curriculum = C.units.flatMap(u => u.lessons).filter(l => !l.mergedInto);
  const foundations = (C.foundations || []).map(l => l.id);
  return { total: curriculum.length, ids: curriculum.map(l => l.id), foundations };
}

function g3(dir) {
  const files = ['content.js', 'content-p2.js'].filter(f => fs.existsSync(path.join(ROOT, dir, f)));
  if (fs.existsSync(path.join(ROOT, dir, 'illustrations.js'))) files.unshift('illustrations.js');
  const ctx = run(dir, files);
  const les = ctx.G3.units.flatMap(u => u.les || []);
  return { total: les.length, ids: les.map(l => l.id) };
}

function engine(dir) {
  // content.js plus any content-*.js the page loads after it (g7 math: content-u7-u8.js adds units 7 and 8), in page order.
  const files = pageScripts(dir, /^(?!content[\w-]*\.js$)/);
  const ctx = run(dir, files.length ? files : ['content.js']);
  const les = ctx.UNITS.flatMap(u => u.les || []);
  return { total: les.length, ids: les.map(l => l.id) };
}

function arabicSections(dir) {
  const ctx = run(dir, ['content.js']);
  const src = fs.readFileSync(path.join(ROOT, dir, 'ar.js'), 'utf8');
  const ord = JSON.parse(src.match(/ORD=(\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const ids = ctx.UNITS.flatMap(u => ord.filter(k => u.sec && u.sec[k]).map(k => u.id + ':' + k));
  return { total: ids.length, ids };
}

function ui7Math(dir) {
  const app = fs.readFileSync(path.join(ROOT, dir, 'app.js'), 'utf8');
  if (!/ALLSK=\[\.\.\.C\.prerequisites\.map\(p=>p\.id\),\.\.\.Object\.values\(LES\)\.filter\(l=>!l\.review\)/.test(app)) throw Error(dir + ': ALLSK definition changed; update tools/lesson-totals.cjs');
  if (!/l\.review=\/تمارين عامة\/\.test\(l\.title\)/.test(app)) throw Error(dir + ': the review-lesson rule (l.review) changed; update tools/lesson-totals.cjs');
  const C = run(dir, ['data.js']).CURR;
  const lessons = C.semesters.flatMap(s => s.units.flatMap(u => u.lessons)).filter(l => !/تمارين عامة/.test(l.title));
  const ids = lessons.map(l => l.id);
  if (!ids.every(id => /^S\d/.test(id)) || C.prerequisites.some(p => /^S\d/.test(p.id))) throw Error(dir + ': book lesson ids are no longer S…; update Ar::lessonsDone and this tool');
  return { total: ids.length, ids };
}

function ui7English(dir) {
  const E = run(dir, ['foundations.js', 'content.js', 'data.js']).ENC;
  return { total: E.units.length, ids: E.units.map(u => u.id) };
}

/** Folder → counting family. Every active subject in catalog.js must be here (tests/lesson-totals.cjs checks it). */
function familyOf(g, s) {
  if (g <= 2) return early;
  if (g === 3) return g3;
  if ((g === 6 || g === 8) && s === 'math') return ui7Math;
  if ((g === 6 || g === 8) && s === 'english') return ui7English;
  if ((g === 6 || g === 8) && s === 'arabic') return arabicSections;
  return engine;
}

function activeSubjects() {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'catalog.js'), 'utf8'), ctx);
  return ctx.CATALOG.entries.filter(e => e.status === 'active').map(e => ({ g: e.grade, s: e.subject, dir: e.path.replace(/\/$/, '') }));
}

/** {progressKey: {total, ids, family, dir}} for every active subject. */
function compute() {
  const out = {};
  for (const { g, s, dir } of activeSubjects()) {
    const fam = familyOf(g, s);
    out[keyOf(g, s)] = { ...fam(dir), family: fam.name, dir };
  }
  return out;
}

module.exports = { compute, keyOf, activeSubjects };

if (require.main === module) {
  const all = compute();
  const totals = Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, v.total]));
  if (process.argv.includes('--json')) console.log(JSON.stringify(totals, null, 1));
  else console.log('    public const LESSON_TOTALS = [' + Object.entries(totals).map(([k, n]) => `'${k}' => ${n}`).join(', ') + '];');
}
