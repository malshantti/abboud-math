// The grade-8 math exam works offline: its page registers the site's service worker, and every
// file it needs (its scripts and styles with their exact ?v= tokens, the font, the pictures it
// draws) is in the root service worker's precache list, so a first online visit is enough.
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'exam-g8-math', 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const F = JSON.parse(sw.match(/F=(\[[^\]]*\])/)[1]);
const has = f => F.includes(f);

assert(/navigator\.serviceWorker\.register\('\.\.\/sw\.js'\)/.test(html), 'the exam page registers the root service worker');
assert(sw.includes("exam-g8-math)(\\/|$)") || /mostawa\|kafala\|exam-g8-math/.test(sw), 'navigation to the exam falls back to its own page');
assert(has('exam-g8-math/index.html'), 'exam page precached');

let n = 0;
for (const m of html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)) {
  const ref = m[1];
  if (/^(https?:|#|data:)/.test(ref)) continue;
  const rel = path.posix.normalize(path.posix.join('exam-g8-math', ref));
  if (/\.(js|css|woff2)(\?|$)/.test(rel)) { assert(has(rel), 'precached: ' + rel); n++; }
  assert(fs.existsSync(path.join(root, rel.split('?')[0])), 'exists: ' + rel);
}
for (const f of fs.readdirSync(path.join(root, 'exam-g8-math')).filter(f => f.endsWith('.js'))) {
  const s = fs.readFileSync(path.join(root, 'exam-g8-math', f), 'utf8');
  for (const m of s.matchAll(/(?:src|href)="(\.\.\/assets\/[^"?]+\.(?:webp|png|svg))"/g)) {
    const rel = path.posix.normalize(path.posix.join('exam-g8-math', m[1]));
    assert(has(rel), 'precached picture: ' + rel); n++;
  }
}
for (const m of fs.readFileSync(path.join(root, 'exam-g8-math', 'exam.css'), 'utf8').matchAll(/url\((\.\.\/[^)]+)\)/g)) {
  const rel = path.posix.normalize(path.posix.join('exam-g8-math', m[1]));
  assert(has(rel), 'precached font: ' + rel); n++;
}
assert(n >= 5, 'checked the exam files (' + n + ')');
console.log('exam-offline: ok,', n, 'files precached');
