#!/usr/bin/env node
'use strict';
/**
 * check-shared-assets.cjs — P1 verification for the bustankids unification plan.
 *
 * What it checks (read-only; it never modifies anything):
 *   A. Every file in every subject fonts/ folder is byte-identical (SHA-256)
 *      to the same-named file in assets/fonts/.
 *   B. assets/fonts/naskh.woff2 exists and matches the copies in
 *      g6/arabic/fonts/ and g3/shared/fonts/ (it is the one font missing
 *      from assets/fonts/ today).
 *   C. The five per-subject icon files are identical across all g4-g8
 *      subjects, and none of them matches any file in assets/ or
 *      assets/brand/ (so consolidation needs a decision — see the inventory).
 *   D. Every manifest.webmanifest: where its icons point (local vs
 *      ../../assets/), and its background/theme colours.
 *   E. Which files still reference local fonts/ (index.html preload,
 *      @font-face in CSS, sw.js precache list) — expected until the P1-B
 *      re-pointing PR; this section is informational, not a failure.
 *
 * Usage (from the repository root):
 *   node tools/check-shared-assets.cjs
 * Exit code 0 = all hard checks pass; 1 = any hard check fails.
 * No dependencies, no repo code is imported or executed — only fs/crypto.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SHARED_FONTS = path.join(ROOT, 'assets', 'fonts');
const SHARED_BRAND = path.join(ROOT, 'assets', 'brand');
const SHARED_ROOT = path.join(ROOT, 'assets');

const SUBJECTS = [];
for (const g of [1, 2]) for (const s of ['math', 'arabic', 'english', 'life']) SUBJECTS.push(`g${g}/${s}`);
for (const g of [3, 4, 5, 6, 7, 8]) for (const s of ['math', 'arabic', 'english', 'science']) SUBJECTS.push(`g${g}/${s}`);
const SHARED_DIRS = ['g1/shared', 'g2/shared', 'g3/shared'];
const ICON_FILES = ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png', 'favicon.svg'];

const failures = [];
const notes = [];
let okCount = 0;

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function exists(p) { try { return fs.existsSync(p); } catch { return false; } }
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }
function listFiles(dir) {
  try { return fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile()).sort(); }
  catch { return null; }
}
function readText(p) {
  try { return fs.readFileSync(p, 'utf8'); } catch { return null; }
}
function fail(msg) { failures.push(msg); console.log('  FAIL: ' + msg); }
function ok(msg) { okCount++; console.log('  ok: ' + msg); }
function note(msg) { notes.push(msg); console.log('  note: ' + msg); }

// --- A. Shared fonts inventory -------------------------------------------
console.log('\n[A] assets/fonts/ (canonical set)');
const sharedFiles = listFiles(SHARED_FONTS);
if (!sharedFiles) { fail('assets/fonts/ is missing'); }
const sharedSha = {};
if (sharedFiles) {
  for (const f of sharedFiles) {
    sharedSha[f] = sha256(path.join(SHARED_FONTS, f));
    console.log(`  - ${f} (${fs.statSync(path.join(SHARED_FONTS, f)).size} B, sha256 ${sharedSha[f].slice(0, 12)})`);
  }
}

// --- B. Per-folder fonts comparison ---------------------------------------
console.log('\n[B] fonts/ folders vs assets/fonts/');
let foldersChecked = 0;
let fontFilesChecked = 0;
let fontBytesDuplicated = 0;
for (const dir of [...SUBJECTS, ...SHARED_DIRS]) {
  const fontsDir = path.join(ROOT, dir, 'fonts');
  if (!isDir(fontsDir)) continue; // g1/g2 subjects and g1/g2/shared have none (by design)
  foldersChecked++;
  const files = listFiles(fontsDir) || [];
  for (const f of files) {
    fontFilesChecked++;
    const p = path.join(fontsDir, f);
    fontBytesDuplicated += fs.statSync(p).size;
    if (!(f in sharedSha)) {
      fail(`${dir}/fonts/${f} is NOT in assets/fonts/ (copy it there first)`);
    } else if (sha256(p) !== sharedSha[f]) {
      fail(`${dir}/fonts/${f} differs from assets/fonts/${f} (same name, different bytes)`);
    }
  }
}
ok(`${foldersChecked} fonts/ folders, ${fontFilesChecked} files compared by SHA-256`);
console.log(`  duplicated font bytes in subject/shared copies: ${fontBytesDuplicated}`);

// --- C. naskh (the one font missing from the shared set) ------------------
console.log('\n[C] naskh.woff2');
const naskhShared = path.join(SHARED_FONTS, 'naskh.woff2');
const naskhCopies = ['g6/arabic/fonts/naskh.woff2', 'g3/shared/fonts/naskh.woff2']
  .map((rel) => path.join(ROOT, rel)).filter((p) => exists(p));
if (!exists(naskhShared)) {
  fail('assets/fonts/naskh.woff2 is MISSING — copy it from g6/arabic/fonts/naskh.woff2 (79,172 B) before P1-B');
} else {
  const s = sha256(naskhShared);
  const bad = naskhCopies.filter((p) => sha256(p) !== s);
  if (bad.length) fail(`assets/fonts/naskh.woff2 differs from: ${bad.map((p) => path.relative(ROOT, p)).join(', ')}`);
  else ok(`assets/fonts/naskh.woff2 matches all ${naskhCopies.length} existing copies`);
}

// --- D. Icons --------------------------------------------------------------
console.log('\n[D] per-subject icons (g4-g8) vs shared candidates');
const iconSha = {}; // name -> Map(sha -> [subjects])
for (const subj of SUBJECTS) {
  for (const icon of ICON_FILES) {
    const p = path.join(ROOT, subj, icon);
    if (!exists(p)) continue;
    const h = sha256(p);
    iconSha[icon] = iconSha[icon] || {};
    iconSha[icon][h] = iconSha[icon][h] || [];
    iconSha[icon][h].push(subj);
  }
}
for (const icon of ICON_FILES) {
  const variants = iconSha[icon] || {};
  const hashes = Object.keys(variants);
  if (!hashes.length) { note(`${icon}: no subject copy found`); continue; }
  const totalSubjects = hashes.reduce((n, h) => n + variants[h].length, 0);
  if (hashes.length === 1) ok(`${icon}: identical in all ${totalSubjects} subjects (sha256 ${hashes[0].slice(0, 12)})`);
  else fail(`${icon}: ${hashes.length} DIFFERENT versions across subjects: ${hashes.map((h) => `${h.slice(0, 12)} (${variants[h].length})`).join(', ')}`);
  // Compare against every shared candidate of the same name/purpose.
  const candidates = [
    path.join(SHARED_ROOT, icon),
    path.join(SHARED_BRAND, icon),
    ...(icon === 'icon-192.png' ? [path.join(SHARED_BRAND, 'icon-maskable-192.png')] : []),
    ...(icon === 'icon-512.png' ? [path.join(SHARED_BRAND, 'icon-maskable-512.png')] : []),
  ];
  for (const c of candidates) {
    if (exists(c) && sha256(c) === hashes[0]) {
      note(`${icon}: MATCHES shared file ${path.relative(ROOT, c)} — re-pointing is mechanical`);
    }
  }
  if (!candidates.some((c) => exists(c) && hashes.length === 1 && sha256(c) === hashes[0])) {
    note(`${icon}: matches NO shared file — consolidation needs a decision (see inventory §3)`);
  }
}

// --- E. Manifests ----------------------------------------------------------
console.log('\n[E] manifest.webmanifest icon targets');
const bgColors = {};
const themeColors = {};
let manifestLocal = 0;
let manifestShared = 0;
for (const subj of SUBJECTS) {
  const p = path.join(ROOT, subj, 'manifest.webmanifest');
  const text = readText(p);
  if (text === null) { fail(`${subj}/manifest.webmanifest is missing or unreadable`); continue; }
  let m;
  try { m = JSON.parse(text); } catch { fail(`${subj}/manifest.webmanifest is not valid JSON`); continue; }
  const srcs = (m.icons || []).map((i) => i.src);
  if (srcs.some((s) => s.startsWith('../../assets/'))) manifestShared++;
  else if (srcs.length) manifestLocal++;
  bgColors[m.background_color] = (bgColors[m.background_color] || 0) + 1;
  themeColors[m.theme_color] = (themeColors[m.theme_color] || 0) + 1;
  if (!m.name || !m.short_name) note(`${subj}/manifest.webmanifest is missing name/short_name`);
}
console.log(`  manifests pointing at ../../assets/ icons: ${manifestShared}`);
console.log(`  manifests pointing at local icons: ${manifestLocal}`);
console.log(`  background_color values: ${JSON.stringify(bgColors)}`);
console.log(`  theme_color values: ${JSON.stringify(themeColors)}`);

// --- F. Reference scan (informational until P1-B) -------------------------
console.log('\n[F] files still referencing local fonts/ (informational — P1-B re-points them)');
const REF_FILES = ['index.html', 'sw.js'];
let refHits = 0;
for (const dir of [...SUBJECTS, ...SHARED_DIRS]) {
  const base = path.join(ROOT, dir);
  if (!isDir(base)) continue;
  const names = fs.readdirSync(base).filter((f) => {
    const full = path.join(base, f);
    return fs.statSync(full).isFile() && (REF_FILES.includes(f) || f.endsWith('.css'));
  });
  for (const f of names) {
    const text = readText(path.join(base, f));
    if (text === null) continue;
    // "local" = fonts/ NOT preceded by assets/ (so ../../assets/fonts/ is not counted as local).
    const localFonts = (text.match(/(?<!assets\/)fonts\//g) || []).length;
    const sharedFonts = (text.match(/assets\/fonts/g) || []).length;
    if (localFonts) {
      refHits++;
      console.log(`  - ${dir}/${f}: ${localFonts} local fonts/ reference(s), ${sharedFonts} assets/fonts reference(s)`);
    }
  }
}
if (!refHits) console.log('  none — no file references local fonts/ any more');

// --- Summary ---------------------------------------------------------------
console.log('\n================ SUMMARY ================');
console.log(`ok checks: ${okCount}`);
console.log(`failures: ${failures.length}`);
for (const f of failures) console.log('  - ' + f);
console.log(failures.length ? '\nRESULT: FAIL' : '\nRESULT: PASS');
process.exit(failures.length ? 1 : 0);
