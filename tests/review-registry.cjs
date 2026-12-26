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
const knownCode = (key, hash) => histCode.has(key + '\t' + hash);
const aliasFile = JSON.parse(read('content/review/aliases.json'));
const aliases = aliasFile.aliases || {};
for (const [from, to] of Object.entries(aliases)) {
  check(!keys.has(from), 'alias source is no longer a registry key: ' + from);
  check(STATE.keyResolver(registry, aliases)(from) !== null, 'alias resolves to a registry key: ' + from + ' → ' + to);
}
const humanOpts = { knownHash, knownCode, aliases };
const humanCheck = STATE.checkHuman(human, registry, humanOpts);
assert.deepEqual(humanCheck.errors, [], 'human records are valid');
checks++;
// A record for a lesson that is gone is history (orphaned), never a failure and never an approval.
for (const w of humanCheck.warnings) console.log('review-registry: ' + w);

// 4a. Provenance: no commit by an AI agent, a bot or a tool may touch the human records.
// Author name and email and every Co-Authored-By trailer are checked (English and Arabic,
// any case). The only exception is a commit that leaves the file as the empty scaffold
// "[]" when it was absent or empty before (the commit that created it).
const AI_AUTHOR = /(claude|anthropic|openai|chat\s*gpt|\bgpt\b|\bgpt-?\d|copilot|gemini|codex|devin|dependabot|renovate|\bllm\b|\bbots?\b|\[bot\]|-bot\b|\bagent\b|\bai[\s_-]*(agent|assistant|model|bot|tool)|^\s*ai\s*(<|$)|artificial intelligence|language model|ذكاء\s*(ال)?اصطناع|(^|\s)(ال)?(بوت|روبوت)($|\s)|نموذج\s*لغوي|كلود|أنثروبيك|جيميني)/i;
for (const t of ['Claude <noreply@anthropic.com>', 'Claude Opus 5.5 <noreply@anthropic.com>', 'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>',
  'dependabot <x@y>', 'AI <x@y>', 'مساعد الذكاء الاصطناعي <x@y>', 'Some AI agent <x@y>', 'ChatGPT <x@openai.com>', 'كلود'])
  check(AI_AUTHOR.test(t), 'provenance pattern catches ' + t);
for (const t of ['Mohammed alshantti <mohammedalshantti2000@gmail.com>', 'Ai Nakamura <ai@school.ps>', 'Abbott <a@b.c>', 'سارة الوكيل <s@x.ps>'])
  check(!AI_AUTHOR.test(t), 'provenance pattern spares ' + t);
(function provenance() {
  const gitq = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 });
  let log;
  try { log = gitq(['log', '--format=%H%x00%an <%ae>%x00%B%x1e', '--', humanFile]); }
  catch (e) { console.log('review-registry: provenance check SKIPPED — no git history here (' + humanFile + ' authors not verified)'); return; }
  let shallow = new Set();
  try { shallow = new Set(fs.readFileSync(path.resolve(root, gitq(['rev-parse', '--git-path', 'shallow']).trim()), 'utf8').split('\n').filter(Boolean)); } catch (e) { /* not shallow */ }
  const fileAt = rev => { try { return JSON.parse(gitq(['show', rev + ':' + humanFile])); } catch (e) { return undefined; } };
  const commits = log.split('\x1e').map(x => x.trim()).filter(Boolean).map(x => { const [h, author, body] = x.split('\x00'); return { h, author, body: body || '' }; });
  let seen = 0, boundary = 0;
  for (const c of commits) {
    if (shallow.has(c.h)) { boundary++; continue; } // a shallow boundary seems to touch every file; its real diff is unknown
    seen++;
    const who = [c.author].concat([...c.body.matchAll(/^co-authored-by:\s*(.+)$/gim)].map(m => m[1].trim()));
    const ai = who.filter(w => AI_AUTHOR.test(w));
    if (!ai.length) continue;
    const now = fileAt(c.h), before = fileAt(c.h + '^');
    const scaffold = Array.isArray(now) && now.length === 0 && (before === undefined || (Array.isArray(before) && before.length === 0));
    if (!scaffold) assert.fail(humanFile + ' was changed by commit ' + c.h.slice(0, 10) + ' whose author or co-author is an AI/bot (' + ai.join('; ') + '). Only the owner records human reviews, by hand.');
  }
  checks++;
  if (!seen) console.log('review-registry: provenance check SKIPPED — history unavailable (shallow clone' + (boundary ? ', ' + boundary + ' boundary commit(s) ignored' : '') + '); fetch full history (fetch-depth: 0) to verify ' + humanFile + ' authors');
  else if (shallow.size) console.log('review-registry: provenance checked ' + seen + ' commit(s); shallow clone, older history not verified');
})();

// The validator itself: synthetic records (never written to disk). Validation is
// pinned to a fixed "today" so these checks do not depend on the clock.
const T = { knownHash, knownCode, aliases, today: '2027-06-01' };
const l0 = registry.lessons.find(l => l.key === 'g4-math/U6L2') || registry.lessons[0];
const code0 = registry.subjects.find(s => s.key === l0.key.split('/')[0]).codeHash;
const old = 'sha256:' + '0'.repeat(64), sha = 'c'.repeat(64);
const consent = { publish: true, date: '2027-01-10', method: 'written' };
const good = { id: 'h-2027-01-15-001', lesson: l0.key, contentHash: l0.hash, codeHash: code0, status: 'human_approved', date: '2027-01-15', recordedBy: 'Owner',
  reviewer: { displayName: 'أ. س.', role: 'subject_teacher', specialty: 'رياضيات — الأساسية الدنيا', consent },
  checklist: { accuracy: true, curriculum: true, language: true, age: true, accessibility: true, answers: true }, evidence: { book: 'ط١ ٢٠٢٠ ص١', checklistSha256: sha } };
const errsOf = recs => STATE.checkHuman(recs, registry, T);
check(errsOf([good]).errors.length === 0 && errsOf([good]).valid.length === 1, 'a complete approval validates: ' + errsOf([good]).errors.join('; '));
const bad = (patch, why) => {
  const res = errsOf([Object.assign({}, good, patch)]);
  check(res.errors.length > 0 && res.invalid[0] === 0 && res.valid.length === 0, 'rejected: ' + why);
};
const rev = patch => Object.assign({}, good.reviewer, patch);
bad({ contentHash: old }, 'hash the lesson never had');
bad({ status: 'ai_reviewed' }, 'AI status in human records');
bad({ reviewer: rev({ displayName: '' }) }, 'no display name');
bad({ reviewer: rev({ displayName: 'Claude AI' }) }, 'AI posing as reviewer');
bad({ reviewer: rev({ displayName: 'مساعد الذكاء الاصطناعي' }) }, 'AI posing as reviewer (Arabic)');
bad({ reviewer: rev({ displayName: 'GPT bot' }) }, 'bot posing as reviewer');
bad({ reviewer: rev({ displayName: 'AI' }) }, 'bare "AI" as reviewer');
bad({ reviewer: rev({ kind: 'AI' }) }, 'reviewer.kind is not a field (any case)');
bad({ reviewer: rev({ name: 'Full Name' }) }, 'full name stored in the public file');
bad({ reviewer: rev({ displayName: 't@example.com' }) }, 'email in display name');
bad({ reviewer: rev({ displayName: 'أ. س. ٠٥٩٩١٢٣٤٥٦' }) }, 'phone number in display name');
bad({ reviewer: rev({ role: 'robot' }) }, 'unknown role');
bad({ reviewer: rev({ consent: undefined }) }, 'no consent');
bad({ reviewer: rev({ consent: { publish: false, date: '2027-01-10' } }) }, 'consent to publish refused');
bad({ reviewer: rev({ consent: { publish: true, date: '2099-01-01' } }) }, 'consent dated in the future');
bad({ recordedBy: 'Claude' }, 'record entered by an AI');
bad({ checklist: { accuracy: true } }, 'approval with incomplete checklist');
bad({ evidence: { checklistSha256: sha } }, 'approval without book evidence');
bad({ evidence: { book: 'b' } }, 'verdict without checklistSha256');
bad({ codeHash: undefined }, 'verdict without codeHash');
bad({ codeHash: old }, 'code hash the subject never had');
bad({ status: 'human_changes_requested', notes: '' }, 'change request without notes');
bad({ id: 'x1' }, 'malformed id');
bad({ id: undefined }, 'missing id');
bad({ id: 'h-2027-01-14-001' }, 'id date differs from the record date');
bad({ date: '2027-13-45', id: 'h-2027-13-45-001' }, 'impossible date');
bad({ date: '2099-01-01', id: 'h-2099-01-01-001' }, 'future date');
bad({ recordedAt: '2027-01-01' }, 'recorded before the review date');
bad({ lesson: undefined }, 'missing lesson');
bad({ extra: 1 }, 'unknown top-level field');
check(errsOf([good, good]).errors.some(e => /duplicate/.test(e)) && errsOf([good, good]).valid.length === 1, 'rejected: duplicate id (the second one only)');
check(errsOf([Object.assign({}, good, { reviewer: rev({ displayName: 'Ai Nakamura' }) })]).errors.length === 0, 'the real given name "Ai" is accepted');
check(errsOf([Object.assign({}, good, { reviewer: rev({ displayName: 'Aisha Saleh' }) })]).errors.length === 0, 'a real name that starts with "ai" is accepted');
// The reviewer's probe records: no id, or a malformed id, with an AI name. Invalid by index.
const probe = errsOf([{ reviewer: { name: 'Claude' }, id: undefined }, { id: 'x1', reviewer: { name: 'GPT bot' } }, good]);
check(probe.invalid.join() === '0,1' && probe.valid.length === 1 && probe.valid[0].index === 2, 'records without a usable id are excluded by index');

// Stable ids (M1): a version bump or an alias makes the record stale, an unknown key makes it history.
const vl = registry.lessons.find(l => /-v\d+$/.test(l.key));
const vOld = vl.key.replace(/-v(\d+)$/, (m, n) => '-v' + (Number(n) + 7));
const vSub = registry.subjects.find(s => s.key === vl.key.split('/')[0]).codeHash;
const vRec = Object.assign({}, good, { lesson: vOld, contentHash: old, codeHash: vSub });
const vOpts = Object.assign({}, T, { knownHash: (k, h) => (k === vOld && h === old) || knownHash(k, h) });
const vRes = STATE.checkHuman([vRec], registry, vOpts);
check(vRes.errors.length === 0 && vRes.valid[0].record.lessonKey === vl.key, 'a -vN version bump resolves to the current key: ' + vRes.errors.join('; '));
check(STATE.rows(registry, vRes.valid.map(v => v.record)).find(r => r.lesson.key === vl.key).stale === true, 'after a version bump the approval is stale, not invalid');
const aRes = STATE.checkHuman([Object.assign({}, vRec, { lesson: 'g4-math/OLD-NAME', codeHash: code0 })], registry,
  Object.assign({}, T, { aliases: { 'g4-math/OLD-NAME': l0.key }, knownHash: (k, h) => (k === 'g4-math/OLD-NAME' && h === old) }));
check(aRes.errors.length === 0 && aRes.valid[0].record.lessonKey === l0.key, 'an alias maps a renamed key to the current one');
const oRes = STATE.checkHuman([Object.assign({}, good, { lesson: 'g4-math/GONE', contentHash: old })], registry, Object.assign({}, T, { knownHash: (k, h) => k === 'g4-math/GONE' && h === old }));
check(oRes.errors.length === 0 && oRes.orphaned.join() === '0' && oRes.valid.length === 0 && oRes.warnings.length === 1, 'a record for a lesson that is gone is orphaned history, not an error');
check(STATE.checkHuman([Object.assign({}, good, { lesson: 'g4-math/NOPE' })], registry, T).invalid.join() === '0', 'unknown key with a hash it never had is invalid');

// 5. Stale detection: an approval for an older hash is stale, never counted as approved.
const staleRec = Object.assign({}, good, { id: 'h-2027-01-15-002', contentHash: old });
const rowsStale = STATE.rows({ lessons: [l0] }, [staleRec]);
check(rowsStale[0].stale === true && rowsStale[0].approvedCurrent === false, 'approval with an old hash is stale');
check(STATE.summarise(rowsStale).humanApproved === 0 && STATE.summarise(rowsStale).stale === 1, 'stale approval is not counted as approved');
const rowsOk = STATE.rows({ lessons: [l0] }, [good]);
check(rowsOk[0].approvedCurrent && STATE.summarise(rowsOk).humanApproved === 1, 'approval with the current hash counts');
const sub0 = registry.subjects.find(s => s.key === l0.key.split('/')[0]);
const rowsCode = STATE.rows({ lessons: [l0], subjects: [Object.assign({}, sub0, { codeHash: old })] }, [good]);
check(rowsCode[0].stale && rowsCode[0].staleWhy === 'code' && !rowsCode[0].approvedCurrent, 'approval goes stale when the subject code hash changes');
const later = Object.assign({}, good, { id: 'h-2027-02-01-001', date: '2027-02-01', status: 'human_changes_requested', notes: 'fix' });
check(STATE.rows({ lessons: [l0] }, [later, good])[0].human === 'human_changes_requested', 'the latest record per lesson and role wins');
check(STATE.rows({ lessons: [l0] }, [])[0].human === 'needs_human', 'default human status is needs_human');
const aiOnly = STATE.rows({ lessons: [Object.assign({}, l0, { ai: { status: 'ai_reviewed' } })] }, []);
check(aiOnly[0].human === 'needs_human' && STATE.summarise(aiOnly).humanApproved === 0, 'an AI review never counts as human approval');

// Report real stale human records (informational: they need re-review, not a code fix).
const stale = [];
let current = 0;
const validHuman = humanCheck.valid.map(v => v.record);
for (const role of STATE.ROLES) for (const r of STATE.rows(registry, validHuman, role)) { if (r.stale) stale.push(r); if (r.approvedCurrent) current++; }
console.log('review-registry: human records ' + human.length + ', current approvals ' + current + ', STALE ' + stale.length +
  stale.slice(0, 20).map(r => '\n  stale (' + r.staleWhy + '): ' + r.lesson.key + ' (' + r.record.status + ' by ' + r.record.reviewer.displayName + ', ' + r.record.reviewer.role + ', ' + r.record.date + ')').join(''));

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
check(/^\/content\/review\/human\/\s+@malshantti\s*$/m.test(read('.github/CODEOWNERS')), 'CODEOWNERS: the owner owns content/review/human/');
check(/never edit this folder/i.test(read('content/review/human/README.md')), 'human README tells agents never to edit the folder');
const robots = read('robots.txt');
for (const d of ['/admin/', '/content/review/', '/reviews/']) check(new RegExp('^Disallow: ' + d.replace(/\//g, '\\/') + '$', 'm').test(robots), 'robots.txt disallows ' + d);
check(!/content\/review|\/reviews\//.test(read('sitemap.xml')), 'sitemap does not list review data');
const schema = JSON.parse(read('content/review/human/record.schema.json'));
check(schema.properties.reviewer.required.includes('consent') && schema.properties.reviewer.required.includes('displayName') && !schema.properties.reviewer.properties.name, 'schema: display name and consent, no full name');
check(JSON.stringify(Object.keys(schema.properties.reviewer.properties).sort()) === JSON.stringify(['consent', 'displayName', 'organization', 'role', 'specialty', 'years']), 'schema reviewer fields match the validator');

// 8. The admin page itself, run against the real data with a minimal DOM (no browser, no network).
async function runPage(humanOverride, historyExtra) {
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
      const rel = path.relative(root, path.resolve(root, 'admin', url.split('?')[0])).split(path.sep).join('/');
      if (!rel.startsWith('content/review/')) return Promise.reject(new Error('unexpected fetch ' + url));
      let body = rel === 'content/review/human/records.json' && humanOverride ? humanOverride : JSON.parse(read(rel));
      if (rel === REG.HISTORY && historyExtra) body = { lessons: body.lessons.concat(historyExtra.lessons || []), code: body.code.concat(historyExtra.code || []) };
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
  if (!human.length) check(/لا توجد أي مراجعة بشرية مسجّلة بعد/.test(page1.el('review-status').innerHTML), 'page says plainly that no human review exists yet');
  else check(page1.el('review-status').innerHTML.includes('سجلّات بشرية صالحة: ' + arabicDigits(humanCheck.valid.length)), 'page counts the valid human records');
  check(page1.fetched.every(u => u.startsWith('../content/review/')), 'page fetches only review data');
  check((page1.el('review-matrix').innerHTML.match(/data-subject=/g) || []).length === registry.subjects.length, 'matrix has one row per grade and subject');
  if (!human.length) check(!/rv-approved"/.test(page1.el('review-list').innerHTML), 'no lesson is shown as approved while there are no human records');
  const flt = page1.el('review-filters');
  // A subject that has a current AI flag today: a flag turns into ai_outdated as soon as its lesson changes.
  const flagSubject = (registry.lessons.find(l => l.ai.status === 'ai_flagged') || { key: 'g4-math/' }).key.split('/')[0];
  page1.el('f-subject').value = flagSubject; page1.el('f-status').value = 'ai_flagged';
  flt.listeners.input({ target: { id: 'f-status' } });
  const flaggedCount = registry.lessons.filter(l => l.key.startsWith(flagSubject + '/') && l.ai.status === 'ai_flagged').length;
  check(page1.el('list-summary').textContent.startsWith(arabicDigits(flaggedCount) + ' '), 'filter by subject and AI status');
  check(/rv-ai flagged/.test(page1.el('review-list').innerHTML) && (human.length || !/rv-approved"/.test(page1.el('review-list').innerHTML)), 'AI-flagged lessons use AI styling, never approval styling');
  check(page1.el('checklist-link').href.endsWith('checklists/' + flagSubject + '.csv'), 'checklist download follows the subject filter');
  check(/وكيل ذكاء اصطناعي/.test(page1.el('review-list').innerHTML) && !/[A-Z]-[a-z]+-teacher/.test(page1.el('review-list').innerHTML) && !/>ok</.test(page1.el('review-list').innerHTML), 'AI notes name an AI agent, never an internal agent id or a bare "ok"');

  // With one valid current approval, one stale approval and invalid records of every kind.
  // Dates are in the past so the page's own clock accepts them.
  const cur = registry.lessons.find(l => l.key === 'g4-math/U6L2'), other = registry.lessons.find(l => l.key === 'g4-math/U6L1');
  const g4code = registry.subjects.find(s => s.key === 'g4-math').codeHash;
  const base = { status: 'human_approved', date: '2026-11-15', recordedBy: 'Owner', codeHash: g4code,
    reviewer: { displayName: 'Teacher Name', role: 'subject_teacher', specialty: 'x', consent: { publish: true, date: '2026-11-10' } },
    checklist: { accuracy: true, curriculum: true, language: true, age: true, accessibility: true, answers: true }, evidence: { book: 'b', checklistSha256: 'c'.repeat(64) } };
  const fake = 'sha256:' + '1'.repeat(64);
  const page2 = await runPage([
    Object.assign({}, base, { id: 'h-2026-11-15-001', lesson: cur.key, contentHash: cur.hash }),
    Object.assign({}, base, { id: 'h-2026-11-15-002', lesson: other.key, contentHash: other.hash, codeHash: fake }), // code changed since → stale only if known
    Object.assign({}, base, { id: 'h-2026-11-15-003', lesson: other.key, contentHash: other.hash, reviewer: Object.assign({}, base.reviewer, { displayName: '' }) })
  ], { code: [['g4-math', fake]] });
  const cards = page2.el('review-stats').innerHTML;
  check(/معتمدة من معلّم<\/h2><p class="stat-value">١</.test(cards) && /قديمة بعد تعديل المحتوى<\/h2><p class="stat-value">١</.test(cards), 'page counts one current approval and one stale');
  check(!page2.el('validation-panel').hidden && /displayName/.test(page2.el('validation-list').innerHTML), 'invalid human records are listed, not counted');
  page2.el('f-subject').value = 'g4-math'; page2.el('f-status').value = 'human_approved';
  page2.el('review-filters').listeners.input({ target: { id: 'f-status' } });
  check((page2.el('review-list').innerHTML.match(/rv-approved"/g) || []).length === 1 && page2.el('review-list').innerHTML.includes('اعتمده Teacher Name'), 'only the current human approval is shown in approval styling, with the display name');
  page2.el('f-status').value = 'stale';
  page2.el('review-filters').listeners.input({ target: { id: 'f-status' } });
  check(page2.el('review-list').innerHTML.includes('تغيّر محرّك التمارين بعد المراجعة البشرية'), 'a code-hash change shows as "practice engine changed"');

  // H1: records that are invalid for any reason never show as an approval, whatever their error text says.
  const okFor = (patch) => Object.assign({}, base, { lesson: cur.key, contentHash: cur.hash }, patch);
  const invalids = [
    { reviewer: { name: 'Claude' }, id: undefined },                                  // reviewer's probe 1
    { id: 'x1', reviewer: { name: 'GPT bot' } },                                       // reviewer's probe 2
    okFor({ id: undefined }),                                                         // no id, otherwise complete
    okFor({ id: 'h-2026-11-15-009', lesson: 'g4-math/NOPE' }),                        // unknown lesson, never-seen hash
    okFor({ id: 'h-2026-11-15-010', contentHash: 'sha256:' + '2'.repeat(64) }),       // non-current, never-seen hash
    okFor({ id: 'h-2099-01-01-001', date: '2099-01-01' }),                            // future date
    okFor({ id: 'h-2026-11-15-011', reviewer: Object.assign({}, base.reviewer, { consent: undefined }) }), // no consent
    okFor({ id: 'h-2026-11-15-012', codeHash: undefined }),                           // missing required field
    okFor({ id: 'h-2026-11-15-013', reviewer: Object.assign({}, base.reviewer, { displayName: 'مساعد الذكاء الاصطناعي' }) })
  ];
  const page3 = await runPage(invalids);
  check(/معتمدة من معلّم<\/h2><p class="stat-value">٠</.test(page3.el('review-stats').innerHTML), 'no invalid record is counted as an approval');
  check(!/rv-approved"/.test(page3.el('review-list').innerHTML) && /لا توجد مراجعة بشرية صالحة/.test(page3.el('review-status').innerHTML), 'no invalid record is shown as an approval, and the page says none is valid');
  check(!page3.el('validation-panel').hidden && (page3.el('validation-list').innerHTML.match(/<li>/g) || []).length >= invalids.length, 'every invalid record is listed as a problem');
  // A valid record for a lesson that is gone is shown as history only.
  const page4 = await runPage([okFor({ id: 'h-2026-11-15-020', lesson: 'g4-math/GONE', contentHash: 'sha256:' + '3'.repeat(64) })], { lessons: [['g4-math/GONE', 'sha256:' + '3'.repeat(64)]] });
  check(!page4.el('history-panel').hidden && page4.el('history-list').innerHTML.includes('g4-math/GONE') && /stat-value">٠</.test(page4.el('review-stats').innerHTML.split('معتمدة من معلّم')[1]), 'orphaned records are shown as history, never counted');
  check(!page4.el('history-list').innerHTML.includes('Claude') && page2.el('review-list').innerHTML.indexOf('Full Name') < 0, 'page shows display names only');

  console.log('review-registry: ' + checks + ' checks passed (' + registry.lessons.length + ' lessons, ' + autoFiles.length + ' AI import file(s))');
})().catch(e => { console.error(e); process.exitCode = 1; });
