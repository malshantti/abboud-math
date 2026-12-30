#!/usr/bin/env node
/* يولّد home/subjects.js: وحدات كل مادة لصفحة المادة الجديدة (home/#g4-math).
   learner-index.js يجمع الوحدات بعناوينها، فوحدتان باسم «مراجعة» تصيران واحدة؛ هنا كل وحدة كما في المحتوى:
   [معرّف الوحدة، الجزء أو الفصل (1 أو 2)، عدد دروسها في learner-index.js]، بترتيب الدروس نفسه.
   الاستعمال:  node tools/build-home-subjects.cjs          (يكتب الملف)
              node tools/build-home-subjects.cjs --check  (يفشل إن كان قديمًا؛ يستعمله tests/garden-home.cjs) */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { loadSubject, describe } = require('./build-learner-index.cjs');
const root = path.resolve(__dirname, '..'), file = path.join(root, 'home/subjects.js');

function units(entry) {
  const x = loadSubject(entry.path), [code, d] = describe(entry); let list;
  if (x.G1_COURSE) list = x.G1_COURSE.units.map(u => [u.id, u.term, u.lessons.map(l => l.id)]);
  else if (x.G3) { let part = 0; list = x.G3.units.map(u => { if (u.part) part = 2; return [u.id, part || 1, u.les.map(l => l.id)]; }); }
  else if (x.CURR) list = x.CURR.semesters.flatMap((s, i) => s.units.map(u => [u.id, i + 1, u.lessons.map(l => l.id)]));
  else if (x.ENC) list = x.ENC.units.map(u => [u.id, u.sem, [u.id]]);
  else list = x.UNITS.map(u => [u.id, u.part, d.f === 'sec' ? d.l.filter(l => l[0].startsWith(u.id + ':')).map(l => l[0]) : u.les.map(l => l.id)]);
  const ids = d.l.map(l => l[0]), known = new Set(ids);
  list = list.map(([id, part, les]) => [id, part, les.filter(l => known.has(l))]).filter(u => u[2].length);
  if (JSON.stringify(list.flatMap(u => u[2])) !== JSON.stringify(ids)) throw new Error('Units do not match learner-index.js: ' + code);
  if (!list.every(u => u[1] === 1 || u[1] === 2)) throw new Error('Unknown part: ' + code);
  return [code, list.map(([id, part, les]) => [id, part, les.length])];
}
function build() {
  const w = {}; vm.runInNewContext(fs.readFileSync(path.join(root, 'catalog.js'), 'utf8'), { window: w });
  const all = Object.fromEntries(w.CATALOG.entries.filter(e => e.status === 'active').map(units));
  return '/* مولَّد بـ tools/build-home-subjects.cjs من محتوى المواد؛ لا تحرّره يدويًا. */\nwindow.BUSTAN_UNITS=' + JSON.stringify(all) + ';\n';
}
module.exports = { build };
if (require.main === module) {
  const text = build();
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== text) { console.error('home/subjects.js is stale: run node tools/build-home-subjects.cjs'); process.exit(1); }
    console.log('home/subjects.js is current');
  } else { fs.writeFileSync(file, text); console.log('wrote home/subjects.js', text.length, 'bytes'); }
}
