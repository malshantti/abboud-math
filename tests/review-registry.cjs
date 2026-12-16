'use strict';
// Run: node tests/review-registry.cjs
// Guards the review registry (content/review/): the generated registry and teacher
// checklists match the content, AI records never carry a human status, human records
// name a real reviewer and point at existing lessons and hashes, and an approval whose
// hash no longer matches the lesson is reported as stale.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const REG = require(path.join(root, 'tools/review-registry.cjs'));
const CHECKLIST = require(path.join(root, 'tools/review-checklist.cjs'));
const STATE = require(path.join(root, 'admin/review-state.js'));
let checks = 0;
const check = (ok, msg) => { assert.ok(ok, msg); checks++; };
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

// 0. Build the registry from today's content.
const { registry, problems } = REG.build(root);
assert.deepEqual(problems, [], 'generator reports no problems');
const keys = new Set(registry.lessons.map(l => l.key));

// 1. AI/automated records: AI statuses only, AI/tool reviewers only, known keys.
const autoDir = path.join(root, REG.AUTO_DIR);
const autoFiles = fs.existsSync(autoDir) ? fs.readdirSync(autoDir).filter(f => f.endsWith('.json')) : [];
check(autoFiles.length >= 1, 'at least one AI review import exists');
function scanForHuman(value, where) {
  if (Array.isArray(value)) value.forEach((v, i) => scanForHuman(v, where + '[' + i + ']'));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) {
    if (/status/i.test(k) && typeof v === 'string' && /^(human_|needs_human)/.test(v)) assert.fail(where + '.' + k + ' = ' + v + ': human statuses may not appear in auto/');
    if (k === 'kind' && v === 'human') assert.fail(where + '.kind = human: auto/ is for AI and tool results only');
    scanForHuman(v, where + '.' + k);
  }
}
for (const f of autoFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(autoDir, f), 'utf8'));
  scanForHuman(data, f); checks++;
  check(['ai', 'tool'].includes(data.kind), f + ': file kind is ai or tool');
  const ids = new Set();
  for (const r of data.records) {
    if (!STATE.AI_STATUSES.includes(r.status)) assert.fail(f + ' ' + r.id + ': status must be ai_reviewed or ai_flagged, got ' + r.status);
    if (!r.reviewer || !['ai', 'tool'].includes(r.reviewer.kind)) assert.fail(f + ' ' + r.id + ': reviewer.kind must be ai or tool');
    if (!keys.has(r.key)) assert.fail(f + ' ' + r.id + ': unknown lesson ' + r.key);
    if (ids.has(r.id)) assert.fail(f + ': duplicate record id ' + r.id);
    if (!/^sha256:[0-9a-f]{64}$/.test(r.contentHash || '') || !r.note || !r.report) assert.fail(f + ' ' + r.id + ': needs contentHash, note and report');
    ids.add(r.id);
  }
  checks++;
}

// 2. The committed registry is exactly what the generator produces from today's content.
const committed = read(REG.OUT);
if (committed !== REG.serialize(registry)) {
  const prev = new Map(JSON.parse(committed).lessons.map(l => [l.key, JSON.stringify(l)]));
  const diff = registry.lessons.filter(l => prev.get(l.key) !== JSON.stringify(l)).map(l => l.key).concat([...prev.keys()].filter(k => !keys.has(k)));
  assert.fail('content/review/registry.json is out of date (' + diff.length + ' keys differ, e.g. ' + diff.slice(0, 5).join(', ') + '). Run: node tools/review-registry.cjs');
}
checks++;
check(REG.serialize(REG.build(root).registry) === committed, 'generator output is stable across runs');

// 3. Registry shape: unique keys, every active catalog subject present, no human status inside.
check(keys.size === registry.lessons.length, 'registry keys are unique');
for (const e of REG.catalog(root)) check(registry.lessons.some(l => l.key.startsWith('g' + e.grade + '-' + e.subject + '/')), 'catalog subject has lessons: ' + e.dir);
for (const l of registry.lessons) {
  if (!/^g\d+-[a-z]+\/\S+$/.test(l.key) || !/^sha256:[0-9a-f]{64}$/.test(l.hash) || !l.title) assert.fail('malformed registry entry ' + JSON.stringify(l));
  if (!STATE.REGISTRY_AI.includes(l.ai.status)) assert.fail(l.key + ': registry ai.status must be AI-only, got ' + l.ai.status);
}
checks++;
check(!/"human_/.test(committed), 'registry.json holds no human_* value');
check(STATE.HUMAN_STATUSES.every(s => /^(needs_human|human_)/.test(s)) && STATE.AI_STATUSES.every(s => /^ai_/.test(s)), 'status vocabularies do not overlap');

// 4. Human records: valid, named, pointing at existing lessons and at hashes those lessons really had.
const humanFile = 'content/review/human/records.json';
const human = JSON.parse(read(humanFile));
check(Array.isArray(human), humanFile + ' is an array');
// An older hash is accepted only if the grow-only hash history lists it for that key
// (content/review/hash-history.json, written by the generator; no git history needed).
const histText = read(REG.HISTORY);
check(histText === REG.serializeHistory(registry, REG.readHistory(root)), REG.HISTORY + ' lists every current hash. Run: node tools/review-registry.cjs');
const history = REG.readHistory(root);
const histLessons = new Set(history.lessons), histCode = new Set(history.code);
const knownHash = (key, hash) => histLessons.has(key + '\t' + hash);
// Grow-only: nothing listed on the base branch may disappear.
const baseRef = process.env.CACHE_BASE_REF || 'origin/main';
let baseHist = null;
try { baseHist = execFileSync('git', ['show', baseRef + ':' + REG.HISTORY], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); } catch (e) { /* no base ref or no file there yet */ }
if (baseHist) {
  const b = REG.readHistory(root, baseHist);
  const lost = b.lessons.filter(x => !histLessons.has(x)).concat(b.code.filter(x => !histCode.has(x)));
  check(lost.length === 0, REG.HISTORY + ' is grow-only; lines removed since ' + baseRef + ': ' + lost.slice(0, 5).join(', '));
} else console.log('review-registry: ' + REG.HISTORY + ' not on ' + baseRef + ' yet; grow-only check skipped');
assert.deepEqual(STATE.validateHuman(human, registry, knownHash), [], 'human records are valid');
checks++;

// The validator itself: synthetic records (never written to disk).
const l0 = registry.lessons.find(l => l.key === 'g4-math/U6L2') || registry.lessons[0];
const old = 'sha256:' + '0'.repeat(64);
const good = { id: 'h-2027-01-15-001', lesson: l0.key, contentHash: l0.hash, status: 'human_approved', date: '2027-01-15', recordedBy: 'Owner',
  reviewer: { name: 'Teacher Name', role: 'subject_teacher', specialty: 'رياضيات — الأساسية الدنيا' },
  checklist: { accuracy: true, curriculum: true, language: true, age: true, accessibility: true, answers: true }, evidence: { book: 'ط١ ٢٠٢٠ ص١' } };
check(STATE.validateHuman([good], registry).length === 0, 'a complete approval validates');
const bad = (patch, why) => check(STATE.validateHuman([Object.assign({}, good, patch)], registry).length > 0, 'rejected: ' + why);
bad({ lesson: 'g4-math/NOPE' }, 'unknown lesson');
bad({ contentHash: old }, 'hash the lesson never had');
bad({ status: 'ai_reviewed' }, 'AI status in human records');
bad({ reviewer: { name: '', role: 'subject_teacher', specialty: 'x' } }, 'unnamed reviewer');
bad({ reviewer: { name: 'Claude AI', role: 'subject_teacher', specialty: 'x' } }, 'AI posing as reviewer');
bad({ reviewer: { name: 'Teacher Name', role: 'robot', specialty: 'x' } }, 'unknown role');
bad({ checklist: { accuracy: true } }, 'approval with incomplete checklist');
bad({ evidence: {} }, 'approval without book evidence');
bad({ status: 'human_changes_requested', notes: '' }, 'change request without notes');
bad({ id: 'x1' }, 'malformed id');
check(STATE.validateHuman([good, good], registry).some(e => /duplicate/.test(e)), 'rejected: duplicate id');
check(STATE.validateHuman([Object.assign({}, good, { reviewer: { name: 'Aisha Saleh', role: 'subject_teacher', specialty: 'x' } })], registry).length === 0, 'a real name that starts with "ai" is accepted');

// 5. Stale detection: an approval for an older hash is stale, never counted as approved.
const staleRec = Object.assign({}, good, { id: 'h-2027-01-15-002', contentHash: old });
const rowsStale = STATE.rows({ lessons: [l0] }, [staleRec]);
check(rowsStale[0].stale === true && rowsStale[0].approvedCurrent === false, 'approval with an old hash is stale');
check(STATE.summarise(rowsStale).humanApproved === 0 && STATE.summarise(rowsStale).stale === 1, 'stale approval is not counted as approved');
const rowsOk = STATE.rows({ lessons: [l0] }, [good]);
check(rowsOk[0].approvedCurrent && STATE.summarise(rowsOk).humanApproved === 1, 'approval with the current hash counts');
const later = Object.assign({}, good, { id: 'h-2027-02-01-001', date: '2027-02-01', status: 'human_changes_requested', notes: 'fix' });
check(STATE.rows({ lessons: [l0] }, [later, good])[0].human === 'human_changes_requested', 'the latest record per lesson and role wins');
check(STATE.rows({ lessons: [l0] }, [])[0].human === 'needs_human', 'default human status is needs_human');
const aiOnly = STATE.rows({ lessons: [Object.assign({}, l0, { ai: { status: 'ai_reviewed' } })] }, []);
check(aiOnly[0].human === 'needs_human' && STATE.summarise(aiOnly).humanApproved === 0, 'an AI review never counts as human approval');

// Report real stale human records (informational: they need re-review, not a code fix).
const stale = [];
let current = 0;
for (const role of STATE.ROLES) for (const r of STATE.rows(registry, human, role)) { if (r.stale) stale.push(r); if (r.approvedCurrent) current++; }
console.log('review-registry: human records ' + human.length + ', current approvals ' + current + ', STALE ' + stale.length +
  stale.slice(0, 20).map(r => '\n  stale: ' + r.lesson.key + ' (' + r.record.status + ' by ' + r.record.reviewer.name + ', ' + r.record.reviewer.role + ', ' + r.record.date + ')').join(''));

// 5b. AI flags are tied to the hash they were made against (M4).
const h1 = 'sha256:' + 'a'.repeat(64), h2 = 'sha256:' + 'b'.repeat(64);
const flagOld = [{ ref: 'x#1', status: 'ai_flagged', hash: h1 }];
check(REG.aiState(flagOld, h1).status === 'ai_flagged', 'AI flag on the current hash is a current flag');
check(REG.aiState(flagOld, h2).status === 'ai_outdated' && REG.aiState(flagOld, h2).refs.length === 0 && REG.aiState(flagOld, h2).outdated[0] === 'x#1', 'AI flag on an older hash is ai_outdated, not a current flag');
check(REG.aiState(flagOld.concat([{ ref: 'x#2', status: 'ai_reviewed', hash: h2 }]), h2).status === 'ai_reviewed', 'a current AI review outranks an outdated flag');
for (const l of registry.lessons) if (l.ai.status === 'ai_flagged' && !(l.ai.refs || []).length) assert.fail(l.key + ': ai_flagged without a current record');
checks++;
const outdatedRows = STATE.rows({ lessons: [Object.assign({}, l0, { ai: { status: 'ai_outdated', refs: [], outdated: ['x#1'] } })] }, []);
check(STATE.summarise(outdatedRows).aiOutdated === 1 && STATE.summarise(outdatedRows).aiFlagged === 0, 'outdated AI flags are counted apart from current flags');

// 5c. CSV cells cannot start a spreadsheet formula.
for (const v of ['=HYPERLINK("x")', '+1', '-2+3', '@SUM(A1)', '\tx']) check(/^"?'/.test(CHECKLIST.cell(v)), 'CSV formula guard: ' + JSON.stringify(v));
check(CHECKLIST.cell('sha256:ab') === 'sha256:ab' && CHECKLIST.cell('a,b') === '"a,b"', 'CSV cells otherwise unchanged');
check(!/[A-Z]-(math|arabic|english|science-life)-teacher/.test(Object.keys(CHECKLIST.build(root)).map(f => read(CHECKLIST.DIR + '/' + f)).join('')), 'teacher CSVs do not show internal AI agent names');

// 6. Teacher checklists match the registry.
const lists = CHECKLIST.build(root);
for (const [f, text] of Object.entries(lists)) {
  const p = path.join(root, CHECKLIST.DIR, f);
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) assert.fail(CHECKLIST.DIR + '/' + f + ' is out of date. Run: node tools/review-checklist.cjs');
}
checks++;
check(Object.keys(lists).length === registry.subjects.length, 'one checklist per grade and subject');
const g4 = lists['g4-math.csv'].replace(/^﻿/, '').split('\n');
check(g4[0].split(',').join() === CHECKLIST.COLUMNS.join(), 'checklist header');
check(g4.length - 2 === registry.lessons.filter(l => l.key.startsWith('g4-math/')).length, 'one checklist row per lesson');

// 7. Docs and admin page are wired.
const readme = read('content/review/human/README.md');
for (const s of STATE.HUMAN_STATUSES) check(readme.includes('`' + s + '`'), 'README documents ' + s);
check(/\[\]\s*$/.test(read(humanFile).trim()) || human.length > 0, 'records.json present');
const page = read('admin/reviews.html');
check(/noindex/.test(page) && page.includes('review-state.js') && page.includes('reviews.js'), 'admin/reviews.html loads its scripts and is not indexed');
const sw = read('admin/sw.js');
for (const f of ['reviews.html', 'reviews.js', 'reviews.css', 'review-state.js']) check(sw.includes("'" + f + "'"), 'admin service worker caches ' + f);
check(!/content\/review/.test(sw), 'review data is not precached (always fetched fresh)');
check(/AI|ذكاء اصطناعي/.test(page) && /بشري|معلّم/.test(page), 'page distinguishes AI and human review');

// 8. The admin page itself, run against the real data with a minimal DOM (no browser, no network).
async function runPage(humanOverride) {
  const vm = require('node:vm');
  const els = new Map();
  const el = id => {
    if (!els.has(id)) els.set(id, { id, innerHTML: '', textContent: '', hidden: true, value: '', href: '', listeners: {},
      addEventListener(t, f) { this.listeners[t] = f; }, getAttribute() { return null; }, setAttribute() {}, focus() {}, scrollIntoView() {} });
    return els.get(id);
  };
  const fetched = [];
  const ctx = {
    console, URLSearchParams, Promise, location: { search: '' },
    document: { readyState: 'complete', getElementById: el, addEventListener() {} },
    fetch: url => {
      fetched.push(url);
      const rel = path.relative(root, path.resolve(root, 'admin', url.split('?')[0]));
      if (!rel.startsWith('content/review/')) return Promise.reject(new Error('unexpected fetch ' + url));
      const body = rel === 'content/review/human/records.json' && humanOverride ? humanOverride : JSON.parse(read(rel));
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
    }
  };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read('admin/review-state.js'), ctx, { filename: 'review-state.js' });
  vm.runInContext(read('admin/reviews.js'), ctx, { filename: 'reviews.js' });
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));
  return { el, fetched };
}
const arabicDigits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
(async () => {
  const page1 = await runPage();
  const statsHtml = page1.el('review-stats').innerHTML;
  check(statsHtml.includes(arabicDigits(registry.lessons.length)), 'page shows the lesson total');
  check(/لا توجد أي مراجعة بشرية مسجّلة بعد/.test(page1.el('review-status').innerHTML), 'page says plainly that no human review exists yet');
  check(page1.fetched.every(u => u.startsWith('../content/review/')), 'page fetches only review data');
  check((page1.el('review-matrix').innerHTML.match(/data-subject=/g) || []).length === registry.subjects.length, 'matrix has one row per grade and subject');
  check(!/rv-approved"/.test(page1.el('review-list').innerHTML), 'no lesson is shown as approved while there are no human records');
  const flt = page1.el('review-filters');
  page1.el('f-subject').value = 'g4-math'; page1.el('f-status').value = 'ai_flagged';
  flt.listeners.input({ target: { id: 'f-status' } });
  const flaggedG4 = registry.lessons.filter(l => l.key.startsWith('g4-math/') && l.ai.status === 'ai_flagged').length;
  check(page1.el('list-summary').textContent.startsWith(arabicDigits(flaggedG4) + ' '), 'filter by subject and AI status');
  check(/rv-ai flagged/.test(page1.el('review-list').innerHTML) && !/rv-approved"/.test(page1.el('review-list').innerHTML), 'AI-flagged lessons use AI styling, never approval styling');
  check(page1.el('checklist-link').href.endsWith('checklists/g4-math.csv'), 'checklist download follows the subject filter');
  check(/وكيل ذكاء اصطناعي/.test(page1.el('review-list').innerHTML) && !/[A-Z]-[a-z]+-teacher/.test(page1.el('review-list').innerHTML) && !/>ok</.test(page1.el('review-list').innerHTML), 'AI notes name an AI agent, never an internal agent id or a bare "ok"');

  // With one valid current approval, one stale approval and one invalid record.
  const cur = registry.lessons.find(l => l.key === 'g4-math/U6L2'), other = registry.lessons.find(l => l.key === 'g4-math/U6L1');
  const base = { status: 'human_approved', date: '2027-01-15', recordedBy: 'Owner', reviewer: { name: 'Teacher Name', role: 'subject_teacher', specialty: 'x' },
    checklist: { accuracy: true, curriculum: true, language: true, age: true, accessibility: true, answers: true }, evidence: { book: 'b' } };
  const page2 = await runPage([
    Object.assign({}, base, { id: 'h-2027-01-15-001', lesson: cur.key, contentHash: cur.hash }),
    Object.assign({}, base, { id: 'h-2027-01-15-002', lesson: other.key, contentHash: 'sha256:' + '1'.repeat(64) }),
    Object.assign({}, base, { id: 'h-2027-01-15-003', lesson: other.key, contentHash: other.hash, reviewer: { name: '', role: 'subject_teacher', specialty: 'x' } })
  ]);
  const cards = page2.el('review-stats').innerHTML;
  check(/معتمدة من معلّم<\/h2><p class="stat-value">١</.test(cards) && /قديمة بعد تعديل المحتوى<\/h2><p class="stat-value">١</.test(cards), 'page counts one current approval and one stale');
  check(!page2.el('validation-panel').hidden && /reviewer\.name/.test(page2.el('validation-list').innerHTML), 'invalid human records are listed, not counted');
  page2.el('f-subject').value = 'g4-math'; page2.el('f-status').value = 'human_approved';
  page2.el('review-filters').listeners.input({ target: { id: 'f-status' } });
  check((page2.el('review-list').innerHTML.match(/rv-approved"/g) || []).length === 1 && page2.el('review-list').innerHTML.includes('اعتمده Teacher Name'), 'only the current human approval is shown in approval styling, with the reviewer name');

  console.log('review-registry: ' + checks + ' checks passed (' + registry.lessons.length + ' lessons, ' + autoFiles.length + ' AI import file(s))');
})().catch(e => { console.error(e); process.exitCode = 1; });
