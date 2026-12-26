#!/usr/bin/env node
'use strict';
/* سجلّ المراجعة: كل درس في كل صف ومادة، مع بصمة محتواه.
   Run: node tools/review-registry.cjs          → writes content/review/registry.json
        node tools/review-registry.cjs --check  → exit 1 if the committed file is out of date
   Design: content/review/human/README.md and the backend design (H §4).

   - Each subject's data files are loaded in the order of its index.html <script> tags
     (subject-local data files only), so content-p2.js, practice.js, foundations.js…
     see the objects they extend, exactly as in the browser.
   - Key: g{grade}-{subject}/{localId}. The local id is the existing lesson id, verbatim
     (progress is keyed on it). Subjects whose data has no lesson ids (g6/g8 English)
     are listed per unit (kind "unit").
   - hash = sha256 over a canonical JSON of the lesson's own data (sorted keys, NFC
     strings, functions by their source) plus what the subject attaches to that lesson
     from its practice files (hash scheme 2): its generator functions (mgen.js MG[name],
     gen.js/gen5.js GEN[id], g3 math.js G3X.gen/labs), its English unit tasks
     (tasks.js EN_TASKS), its lab items (labdata.js LAB.items[].les), and its book
     figures and pages (bookfig.js, bookimg.js, lesson-visuals.js LV_PAGES).
     A lesson with nothing attached keeps its scheme-1 payload, so its hash is unchanged.
   - codeHash (per subject) = sha256 over the source of every other subject-local script
     the subject's index.html loads (engine, generators' helpers, banks without lesson
     ids such as ar-banks.js, audio maps, UI). An approval records both hashes; when
     either changes it becomes stale (content stale or code stale). Shared scripts
     outside the subject folder (../../shared/…) are not covered.
   - The registry holds no human status. `ai` summarises content/review/auto/*.json.
   Output is sorted and has no timestamps: running it twice gives identical bytes. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const OUT = 'content/review/registry.json';
const AUTO_DIR = 'content/review/auto';
const HISTORY = 'content/review/hash-history.json';
const HISTORY_SCHEMA = 'bustan-review-hash-history/1';
const SCHEMA = 'bustan-review-registry/1';
// Subject-local files that hold or extend lesson data (never UI/engine code).
const DATA_FILE = /^(content[\w-]*|data|illustrations|foundations|book-activities|book-skills|skill-drills|practice|bank)\.js$/;
// Subject-local practice files loaded only to attach per-lesson slices to the lesson hash.
const ATTACH_FILE = /^(mgen|mgen2|gen|gen5|math|tasks|labdata|bookfig|bookimg|lesson-visuals|qbank-ai)\.js$/;
// Attach files that are nothing but per-lesson data: fully covered by lesson hashes, so
// they stay out of the subject codeHash. Generator files also hold shared helpers, so
// they are in both.
const ATTACH_ONLY = /^(tasks|labdata|bookfig|bookimg|qbank-ai)\.js$/;
// g3 math.js builds G3X from inside an IIFE that reads window.APP: give it an inert stub.
const NEEDS_APP_STUB = /^math\.js$/;
const SECTION_LABEL = { read: 'القراءة', poem: 'النصّ الشعري', grammar: 'القواعد', balagha: 'البلاغة', imla: 'الإملاء', khatt: 'الخطّ', taabir: 'التعبير' };
const AI_STATUSES = ['ai_reviewed', 'ai_flagged']; // statuses an AI record may carry
// registry ai.status: not_reviewed, ai_reviewed, ai_flagged (current version), ai_outdated (only records on older versions)

function printedPage(pg) {
  if (pg == null || pg === '') return null;
  let n = pg;
  if (typeof pg === 'string') {
    const digits = pg.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    if (!/^\d+$/.test(digits)) return pg;
    n = +digits;
  }
  if (typeof n !== 'number' || !isFinite(n)) return String(pg);
  return n >= 1000 ? n - 1000 : n;
}

// ---- canonical JSON + hash -------------------------------------------------
function canonical(value, stack = []) {
  if (value === null || value === undefined) return 'null';
  const t = typeof value;
  if (t === 'string') return JSON.stringify(value.normalize('NFC'));
  if (t === 'number') return isFinite(value) ? JSON.stringify(value) : JSON.stringify(String(value));
  if (t === 'boolean') return value ? 'true' : 'false';
  if (t === 'function') return JSON.stringify('fn:' + String(value).replace(/\r\n?/g, '\n').normalize('NFC'));
  if (t === 'bigint' || t === 'symbol') return JSON.stringify(String(value));
  if (stack.includes(value)) return '"[cycle]"';
  stack.push(value);
  let out;
  if (Array.isArray(value)) out = '[' + Array.from(value, v => canonical(v, stack)).join(',') + ']';
  else {
    const keys = Object.keys(value).filter(k => value[k] !== undefined).sort();
    out = '{' + keys.map(k => JSON.stringify(k.normalize('NFC')) + ':' + canonical(value[k], stack)).join(',') + '}';
  }
  stack.pop();
  return out;
}
const hashOf = payload => 'sha256:' + crypto.createHash('sha256').update(canonical(payload), 'utf8').digest('hex');

// ---- loading ----------------------------------------------------------------
function catalog(root) {
  const g = {}; g.window = g; vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(root, 'catalog.js'), 'utf8'), g, { filename: 'catalog.js' });
  return g.CATALOG.entries.filter(e => e.status === 'active' && /^g\d+\/[a-z]+\/$/.test(e.path))
    .map(e => ({ grade: e.grade, subject: e.subject, dir: e.path.replace(/\/$/, '') }));
}

// Subject-local scripts (no '/' in src) in index.html order.
function localScripts(root, dir) {
  const html = fs.readFileSync(path.join(root, dir, 'index.html'), 'utf8');
  return [...html.matchAll(/<script\b[^>]*\bsrc="([^"?#]+)/g)].map(m => m[1]).filter(src => !src.includes('/'));
}
function dataFiles(root, dir) { return localScripts(root, dir).filter(src => DATA_FILE.test(src)); }
function attachFiles(root, dir) { return localScripts(root, dir).filter(src => !DATA_FILE.test(src) && ATTACH_FILE.test(src)); }
function codeFiles(root, dir) { return [...new Set(localScripts(root, dir).filter(src => !DATA_FILE.test(src) && !ATTACH_ONLY.test(src)))].sort(); }
const sourceOf = (root, dir, f) => fs.readFileSync(path.join(root, dir, f), 'utf8').replace(/\r\n?/g, '\n');
function codeHash(root, dir, files) { return hashOf(files.map(f => [f, sourceOf(root, dir, f)])); }

function loadSubject(root, dir, files) {
  const noop = () => {};
  const el = () => ({ style: {}, dataset: {}, classList: { add: noop, remove: noop }, setAttribute: noop, appendChild: noop, addEventListener: noop });
  const g = {
    console: { log: noop, warn: noop, error: noop, info: noop },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    addEventListener: noop, removeEventListener: noop, navigator: { language: 'ar' },
    location: { hash: '', search: '', pathname: '/' + dir + '/', href: 'https://example.invalid/' + dir + '/' },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: noop,
    document: { documentElement: { dataset: {}, lang: 'ar' }, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: el, body: el(), head: el() }
  };
  g.window = g; g.self = g; vm.createContext(g);
  // Deterministic even if a data file ever draws random values at load time.
  vm.runInContext('(function(){let s=0x9e3779b9;Math.random=function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};})();', g);
  const errors = [];
  for (const f of files) {
    const stub = NEEDS_APP_STUB.test(f) && g.APP === undefined;
    if (stub) { const inert = () => ''; g.APP = new Proxy({}, { get: (t, k) => (k in t ? t[k] : inert) }); }
    try { vm.runInContext(sourceOf(root, dir, f), g, { filename: dir + '/' + f }); }
    catch (e) { errors.push(f + ': ' + e.message); }
    if (stub) delete g.APP;
  }
  return { g, errors };
}

// ---- per-shape enumeration --------------------------------------------------
function enumerate(g) {
  const out = []; // {id, kind, title, unit, page, payload}
  if (g.G1_COURSE) {
    const C = g.G1_COURSE;
    for (const f of C.foundations || []) out.push({ id: f.id, kind: 'foundation', title: f.title, unit: null, page: printedPage(f.page), payload: f });
    for (const u of C.units || []) {
      const unit = { id: u.id, title: u.title || '', part: u.book || u.term || null };
      for (const l of u.lessons || []) out.push({ id: l.id, kind: 'lesson', title: l.title, unit, page: printedPage(l.page), payload: l });
    }
    return { shape: 'G1_COURSE', items: out };
  }
  if (g.G3) {
    for (const b of g.G3.basics || []) out.push({ id: b.id, kind: 'basic', title: b.t, unit: null, page: null, payload: b });
    for (const u of g.G3.units || []) {
      const unit = { id: u.id, title: u.t || '', part: u.part || null };
      for (const l of u.les || []) out.push({ id: l.id, kind: 'lesson', title: l.t, unit, page: printedPage(l.pg), payload: l });
    }
    return { shape: 'G3', items: out };
  }
  if (g.CURR && g.CURR.semesters) {
    const K = g.CONTENT || {};
    for (const p of g.CURR.prerequisites || []) out.push({ id: p.id, kind: 'basic', title: p.title, unit: null, page: null, payload: { item: p, content: K[p.id] || null } });
    for (const s of g.CURR.semesters) for (const u of s.units) {
      const unit = { id: u.id, title: u.title || '', part: s.id || null };
      for (const l of u.lessons) out.push({ id: l.id, kind: 'lesson', title: l.title, unit, page: printedPage(l.page), payload: { item: l, content: K[l.id] || null } });
    }
    return { shape: 'CURR', items: out };
  }
  const ENC = g.ENC || g.EN_CONTENT;
  if (ENC && ENC.units) {
    const extra = g.ENC && g.EN_CONTENT ? g.EN_CONTENT.units || [] : [];
    for (const f of (g.ENC && g.ENC.found) || []) out.push({ id: f.id, kind: 'foundation', title: f.title + (f.ar ? ' — ' + f.ar : ''), unit: null, page: null, payload: f });
    for (const u of ENC.units) {
      const n = u.n || u.number;
      const id = u.id || ('U' + n);
      const unit = { id, title: u.title || '', part: u.sem || u.semester || null };
      const twin = extra.find(x => (x.number || x.n) === n) || null;
      out.push({ id, kind: 'unit', title: 'Unit ' + n + ': ' + (u.title || ''), unit, page: printedPage(u.page), payload: { unit: u, content: twin } });
    }
    return { shape: 'ENC', items: out };
  }
  if (Array.isArray(g.UNITS)) {
    for (const u of g.UNITS) {
      if (u.sec) {
        const readT = u.sec.read && u.sec.read.t;
        const unit = { id: u.id, title: 'الوحدة ' + u.n + (readT ? ' — ' + readT : ''), part: u.part || null };
        for (const k of Object.keys(u.sec)) {
          const s = u.sec[k];
          out.push({ id: u.id + ':' + k, kind: 'section', title: (SECTION_LABEL[k] || k) + (s && s.t ? ': ' + s.t : ''), unit, page: printedPage(s && s.pg),
            payload: k === 'read' && u.listen !== undefined ? { section: s, listen: u.listen } : { section: s } });
        }
      } else {
        const unit = { id: u.id, title: u.t || '', part: u.part || null };
        for (const l of u.les || []) out.push({ id: l.id, kind: 'lesson', title: l.t, unit, page: printedPage(l.pg), payload: l });
      }
    }
    return { shape: 'UNITS', items: out };
  }
  return { shape: null, items: out };
}

// ---- per-lesson attachments (hash scheme 2) ----------------------------------
const names = v => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map(String);
function pick(map, list) { const o = {}; for (const n of list) o[n] = map && Object.prototype.hasOwnProperty.call(map, n) ? map[n] : null; return o; }
function own(map, id) { return map && Object.prototype.hasOwnProperty.call(map, id) ? map[id] : undefined; }
function attachments(g, shape, it) {
  if (it.kind === 'section') return {};
  const raw = shape === 'CURR' ? it.payload.item : shape === 'ENC' ? it.payload.unit : it.payload;
  const id = String(it.id), a = {};
  // UNITS lessons: generators named in the lesson plus mgen2.js extras (MG_EXTRA), and the AI-written question bank (qbank.js QBANK)
  const extra = shape === 'UNITS' ? names(own(g.MG_EXTRA, id)) : [];
  if (shape === 'UNITS' && g.MG && (names(raw && raw.gen).length || extra.length)) a.gen = pick(g.MG, [...new Set(names(raw && raw.gen).concat(extra))]);
  if (shape === 'UNITS' && own(g.QBANK, id) !== undefined) a.qbank = own(g.QBANK, id);
  if (shape === 'G3' && g.G3X) {
    if (names(raw && raw.gen).length) a.gen = pick(g.G3X.gen, names(raw.gen));
    if (names(raw && raw.lab).length) a.lab = pick(g.G3X.labs, names(raw.lab));
  }
  if (shape === 'CURR' && own(g.GEN, id) !== undefined) a.gen = own(g.GEN, id);
  if (g.LAB && Array.isArray(g.LAB.items)) {
    const labs = g.LAB.items.filter(x => x && Array.isArray(x.les) && x.les.map(String).includes(id));
    if (labs.length) a.labs = labs;
  }
  for (const [k, map] of [['tasks', g.EN_TASKS], ['bookImages', g.EN_IMG], ['figures', g.MATH_FIG], ['pages', g.LV_PAGES]]) {
    const v = own(map, id);
    if (v !== undefined) a[k] = v;
  }
  return a;
}

// ---- AI summaries -----------------------------------------------------------
function readAuto(root) {
  const dir = path.join(root, AUTO_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => ({ file: f, data: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }));
}
// AI records by lesson key. A record is current only while its contentHash is the
// lesson's hash; after the lesson changes it is "outdated" (shown for re-checking,
// lower priority, never counted as a flag on the current version).
function aiSummaries(autoFiles) {
  const by = new Map();
  for (const { file, data } of autoFiles) for (const r of data.records || []) {
    if (!AI_STATUSES.includes(r.status)) continue; // the guard test rejects anything else
    if (!by.has(r.key)) by.set(r.key, []);
    by.get(r.key).push({ ref: file.replace(/\.json$/, '') + '#' + r.id, status: r.status, hash: r.contentHash });
  }
  return by;
}
function aiState(list, hash) {
  if (!list || !list.length) return { status: 'not_reviewed' };
  const cur = list.filter(r => r.hash === hash), old = list.filter(r => r.hash !== hash);
  const status = cur.some(r => r.status === 'ai_flagged') ? 'ai_flagged' : cur.length ? 'ai_reviewed' : 'ai_outdated';
  const out = { status, refs: cur.map(r => r.ref).sort() };
  if (old.length) out.outdated = old.map(r => r.ref).sort();
  return out;
}

// ---- build ------------------------------------------------------------------
function build(root = ROOT) {
  const ai = aiSummaries(readAuto(root));
  const subjects = [], lessons = [], problems = [];
  const entries = catalog(root).sort((a, b) => a.grade - b.grade || a.subject.localeCompare(b.subject));
  for (const e of entries) {
    const files = dataFiles(root, e.dir), attach = attachFiles(root, e.dir), code = codeFiles(root, e.dir);
    const order = localScripts(root, e.dir).filter((f, i, all) => all.indexOf(f) === i && (files.includes(f) || attach.includes(f)));
    const { g, errors } = loadSubject(root, e.dir, order);
    const { shape, items } = enumerate(g);
    const prefix = 'g' + e.grade + '-' + e.subject;
    if (errors.length) problems.push(prefix + ': load errors: ' + errors.join('; '));
    if (!items.length) problems.push(prefix + ': no lessons found (shape ' + shape + ')');
    const seen = new Set();
    for (const it of items) {
      const key = prefix + '/' + it.id;
      if (!it.id) problems.push(prefix + ': item without id: ' + it.title);
      if (seen.has(key)) problems.push('duplicate key ' + key);
      seen.add(key);
      const title = String(it.title || '').replace(/\s+/g, ' ').trim();
      if (!title) problems.push(key + ': empty title');
      const s = ai.get(key);
      const att = attachments(g, shape, it), attKeys = Object.keys(att).sort();
      for (const k of ['gen', 'lab']) if (att[k] && typeof att[k] === 'object')
        for (const [n, v] of Object.entries(att[k])) if (v === null) problems.push(key + ': ' + k + ' "' + n + '" is not defined in the subject files');
      const payload = attKeys.length ? { lesson: it.payload, attached: att } : it.payload;
      lessons.push({
        key, grade: e.grade, subject: e.subject, id: String(it.id), kind: it.kind, title,
        unit: it.unit, page: it.page === undefined ? null : it.page, hash: hashOf(payload), ...(attKeys.length ? { attached: attKeys } : {}),
        ai: aiState(s, hashOf(payload))
      });
    }
    const counts = {};
    for (const it of items) counts[it.kind] = (counts[it.kind] || 0) + 1;
    subjects.push({ key: prefix, grade: e.grade, subject: e.subject, dir: e.dir + '/', shape, files, attachFiles: attach, codeFiles: code, codeHash: codeHash(root, e.dir, code), counts, total: items.length });
  }
  const unknownAi = [...ai.keys()].filter(k => !lessons.some(l => l.key === k));
  for (const k of unknownAi) problems.push('auto record for unknown key ' + k);
  return {
    registry: {
      schema: SCHEMA,
      generated_by: 'tools/review-registry.cjs',
      note: 'GENERATED — do not edit. Lists every lesson with a content hash. Holds no human review status; AI summaries come from content/review/auto/ (ai.refs: records on the current hash; ai.outdated: records on an older hash, re-check). Human records: content/review/human/.',
      hash: 'scheme 2: sha256 of canonical JSON (sorted keys, NFC, functions by source) of the lesson data plus its attached practice slices (lessons[].attached); subjects[].codeHash covers the subject\'s other local scripts',
      hashScheme: 2,
      totals: { subjects: subjects.length, lessons: lessons.length },
      subjects, lessons
    },
    problems
  };
}

// One lesson per line: small, readable diffs and stable bytes.
function serialize(reg) {
  const head = Object.assign({}, reg); delete head.lessons; delete head.subjects;
  const lines = Object.entries(head).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v));
  lines.push('  "subjects": [\n' + reg.subjects.map(s => '    ' + JSON.stringify(s)).join(',\n') + '\n  ]');
  lines.push('  "lessons": [\n' + reg.lessons.map(l => '    ' + JSON.stringify(l)).join(',\n') + '\n  ]');
  return '{\n' + lines.join(',\n') + '\n}\n';
}

// ---- hash history (grow-only) -------------------------------------------------
// Every (lesson key, hash) and (subject key, codeHash) pair the tool has ever written.
// A human record may name an older hash only if it is listed here; that makes it
// stale rather than invalid. Lines are sorted, never removed: merge = union of lines.
function readHistory(root = ROOT, text) {
  const t = text !== undefined ? text : fs.existsSync(path.join(root, HISTORY)) ? fs.readFileSync(path.join(root, HISTORY), 'utf8') : '';
  const h = t ? JSON.parse(t) : {};
  return { lessons: (h.lessons || []).map(p => p[0] + '\t' + p[1]), code: (h.code || []).map(p => p[0] + '\t' + p[1]) };
}
function serializeHistory(registry, prev) {
  const lessons = new Set(prev ? prev.lessons : []), code = new Set(prev ? prev.code : []);
  for (const l of registry.lessons) lessons.add(l.key + '\t' + l.hash);
  for (const s of registry.subjects) code.add(s.key + '\t' + s.codeHash);
  const list = set => [...set].sort().map(x => '    ' + JSON.stringify(x.split('\t'))).join(',\n');
  return '{\n  "schema": ' + JSON.stringify(HISTORY_SCHEMA) + ',\n' +
    '  "note": "GENERATED by tools/review-registry.cjs and grow-only: every lesson hash and subject code hash ever written to registry.json. Never remove a line; resolve merge conflicts by keeping both sides.",\n' +
    '  "lessons": [\n' + list(lessons) + '\n  ],\n  "code": [\n' + list(code) + '\n  ]\n}\n';
}

module.exports = { aiState, HISTORY, readHistory, serializeHistory, build, serialize, canonical, hashOf, printedPage, catalog, dataFiles, attachFiles, codeFiles, localScripts, loadSubject, enumerate, attachments, OUT, AUTO_DIR, SCHEMA };

if (require.main === module) {
  const { registry, problems } = build(ROOT);
  if (problems.length) { console.error('review-registry: problems:\n  ' + problems.join('\n  ')); process.exit(1); }
  const text = serialize(registry);
  const file = path.join(ROOT, OUT), histFile = path.join(ROOT, HISTORY);
  const histText = serializeHistory(registry, readHistory(ROOT));
  if (process.argv.includes('--check')) {
    const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    const oldHist = fs.existsSync(histFile) ? fs.readFileSync(histFile, 'utf8') : '';
    if (old === text && oldHist !== histText) { console.error('review-registry: ' + HISTORY + ' is missing current hashes — run node tools/review-registry.cjs'); process.exit(1); }
    if (old === text) { console.log('review-registry: up to date (' + registry.lessons.length + ' entries)'); process.exit(0); }
    const prev = new Map(); try { for (const l of JSON.parse(old).lessons) prev.set(l.key, l.hash); } catch (e) {}
    const now = new Map(registry.lessons.map(l => [l.key, l.hash]));
    const added = [...now.keys()].filter(k => !prev.has(k)), removed = [...prev.keys()].filter(k => !now.has(k));
    const changed = [...now.keys()].filter(k => prev.has(k) && prev.get(k) !== now.get(k));
    console.error('review-registry: OUT OF DATE — run node tools/review-registry.cjs\n  added ' + added.length + ', removed ' + removed.length + ', content changed ' + changed.length +
      [...added.slice(0, 10).map(k => '\n  + ' + k), ...removed.slice(0, 10).map(k => '\n  - ' + k), ...changed.slice(0, 10).map(k => '\n  ~ ' + k)].join(''));
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  fs.writeFileSync(histFile, histText);
  console.log('review-registry: wrote ' + OUT + ' — ' + registry.lessons.length + ' entries in ' + registry.subjects.length + ' subjects');
  for (const s of registry.subjects) console.log('  ' + s.key.padEnd(12) + String(s.total).padStart(5) + '  ' + Object.entries(s.counts).map(([k, v]) => k + ' ' + v).join(', '));
}
