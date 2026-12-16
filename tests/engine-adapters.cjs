'use strict';
// Run: node tests/engine-adapters.cjs
// P3 step 3: the UNITS and CURR.semesters adapters convert the real Grade 7 /
// Grade 8 data to ContentSchema (assets/engine/CONTENT-SCHEMA.md) without
// changing ids, titles, parts or printed pages, and without dropping payload.
// Expected values below are read from the data files themselves; if content
// changes on purpose, update the pins in the same commit.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const ADAPTERS = require(path.join(root, 'assets/engine/adapters.js'));

let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; };
// Data loaded through vm lives in another realm (different Array/Object prototypes);
// compare plain values so strict deepEqual checks content, not realm.
const plain = v => (v && typeof v === 'object') ? structuredClone(v) : v;
const equal = (value, expected, message) => { assert.deepEqual(plain(value), plain(expected), message); checks++; };

// Load a browser data file (window.X = ...) the way the subject page does.
function loadWindow(files) {
  const window = {};
  for (const file of files)
    vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), { window }, { filename: file });
  return window;
}

// The same file must also attach to window in the browser (no bundler).
{
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/engine/adapters.js'), 'utf8'),
    { window }, { filename: 'assets/engine/adapters.js' });
  check(window.ADAPTERS && typeof window.ADAPTERS.fromUNITS === 'function'
    && typeof window.ADAPTERS.fromCURR === 'function', 'adapters.js attaches window.ADAPTERS in the browser');
}

// printedPage: part-2 pages are encoded +1000 in UNITS (g7/math/les.js:17-20).
equal(ADAPTERS.printedPage(1005), 5, 'printedPage decodes +1000');
equal(ADAPTERS.printedPage(5), 5, 'printedPage leaves printed pages alone');
equal(ADAPTERS.printedPage('1005'), 5, 'printedPage decodes numeric strings');
equal(ADAPTERS.printedPage('١٠٠٥'), 5, 'printedPage decodes Arabic-Indic digits');
equal(ADAPTERS.printedPage('4–8'), '4–8', 'printedPage passes ranges through');
equal(ADAPTERS.printedPage(undefined), undefined, 'printedPage keeps absence absent');

// --- UNITS: Grade 7 maths, the plan's exit test (6 units, lessons as they are) ---
{
  const { UNITS } = loadWindow(['g7/math/content.js']);
  const subject = { grade: 7, id: 'math', title: 'الرّياضيّات — الصّفّ السّابع' };
  const out = ADAPTERS.fromUNITS(UNITS, subject);
  equal(out.subject, subject, 'g7 math: subject identity passes through');
  equal(out.units.map(u => u.id), ['U1', 'U2', 'U3', 'U4', 'U5', 'U6'], 'g7 math: 6 units, ids unchanged');
  equal(out.units.map(u => u.part), [1, 1, 1, 1, 2, 2], 'g7 math: parts preserved');
  equal(out.units.map(u => u.title), [
    'الأعداد الصحيحة', 'الهندسة والقياس', 'التناسب', 'الإحصاء',
    'الوحدة الخامسة: المجموعات — الجزء الثاني', 'الوحدة السادسة: الجبر — الجزء الثاني'
  ], 'g7 math: unit titles unchanged');
  equal(out.units.map(u => u.lessons.length), [6, 6, 4, 3, 7, 5], 'g7 math: lesson counts per unit');
  const lessons = out.units.flatMap(u => u.lessons);
  equal(lessons.length, 31, 'g7 math: 31 lessons');
  equal(lessons.map(l => l.id), [
    'U1L1', 'U1L2', 'U1L3', 'U1L4', 'U1L5', 'U1L6',
    'U2L1', 'U2L2', 'U2L3', 'U2L4', 'U2L5', 'U2L6',
    'U3L1', 'U3L2', 'U3L3', 'U3L4',
    'U4L1', 'U4L2', 'U4L3',
    'U5L1', 'U5L2', 'U5L3', 'U5L4', 'U5L5', 'U5L6', 'U5L7',
    'U6L1', 'U6L2', 'U6L3', 'U6L4', 'U6L5'
  ], 'g7 math: lesson ids unchanged (progress keys depend on them)');
  equal(out.units.map(u => u.lessons.map(l => l.pages)), [
    [4, 9, 13, 16, 22, 26], [36, 40, 46, 49, 53, 56], [64, 69, 73, 77], [84, 89, 93],
    [5, 11, 18, 22, 25, 32, 36], [41, 44, 51, 56, 60]
  ], 'g7 math: printed pages, part 2 decoded from +1000');
  equal(out.units[0].lessons.map(l => l.title), [
    'الأعداد الصحيحة', 'المقارنة والترتيب', 'القيمة المطلقة للعدد الصحيح',
    'جمع الأعداد الصحيحة وطرحها', 'ضرب الأعداد الصحيحة وقسمتها', 'خواص العمليات على الأعداد الصحيحة'
  ], 'g7 math: U1 lesson titles unchanged');
  equal(out.units[4].lessons[0].title, 'المجموعات', 'g7 math: U5L1 title');
  equal(out.units[5].lessons[4].title, 'تمارين عامة', 'g7 math: U6L5 title');
  check(lessons.every(l => Array.isArray(l.skills) && l.skills.length === 0),
    'g7 math: UNITS lessons define no skills, so skills is empty');
  // Payload passes through by reference; only the wrapper is unified.
  equal(out.units[0].lessons[0].gen, ['g7int'], 'g7 math: gen payload preserved');
  check(out.units[0].lessons[0].pts === UNITS[0].les[0].pts, 'g7 math: lesson payload is the same array, not a copy');
  equal(out.units[4].lessons[0].img, [1005, 1006, 1007, 1008, 1009, 1010],
    'g7 math: img page-images stay +1000-encoded in payload (engine decodes via part)');
  equal(out.units[4].lessons[0].p2, 1, 'g7 math: p2 flag carried as payload');
  check(!('t' in out.units[0].lessons[0]) && !('pg' in out.units[0].lessons[0]),
    'g7 math: renamed source fields do not linger next to title/pages');
  // The source data is never mutated (les.js mutates lessons; the adapter must not).
  equal(UNITS[4].les[0].pg, 1005, 'g7 math: source pg still encoded after conversion');
  check(!('title' in UNITS[0].les[0]) && !('pages' in UNITS[0].les[0]),
    'g7 math: source lessons gain no wrapper fields');
}

// --- UNITS sec{} variant: Grade 6 Arabic (sections are the lessons) ---
{
  const { UNITS } = loadWindow(['g6/arabic/content.js']);
  const out = ADAPTERS.fromUNITS(UNITS, { grade: 6, id: 'arabic', title: 'اللغة العربية — الصف السادس' });
  equal(out.units.length, 20, 'g6 arabic: 20 units');
  equal(out.units.reduce((n, u) => n + u.lessons.length, 0), 112, 'g6 arabic: 112 section-lessons (20 units x 5 sections + 12 poems)');
  const first = out.units[0];
  equal([first.id, first.part, first.n], ['P1U1', 1, 1], 'g6 arabic: first unit id/part/n');
  equal(first.title, 'حَديثُ ضَيْفِ إِبْراهيمَ', 'g6 arabic: unit title comes from sec.read.t');
  equal(first.listen, 'أكْرَمُ مِنْ حاتِمٍ', 'g6 arabic: listen payload carried on the unit');
  equal(first.lessons.map(l => l.id),
    ['P1U1:read', 'P1U1:poem', 'P1U1:grammar', 'P1U1:imla', 'P1U1:khatt', 'P1U1:taabir'],
    'g6 arabic: section lesson ids keep the unitId:section progress keys');
  equal(first.lessons.map(l => l.title),
    ['القِراءَة', 'النَّصُّ الشِّعْرِيّ', 'القَواعِد', 'الإِمْلاء', 'الخَطّ', 'التَّعْبير'],
    'g6 arabic: section display names as explore.js shows them');
  equal(first.lessons.map(l => l.pages), [5, 8, 10, 12, 15, 15], 'g6 arabic: section pages');
  equal(first.lessons.map(l => l.section), ['read', 'poem', 'grammar', 'imla', 'khatt', 'taabir'],
    'g6 arabic: section field is explicit');
  equal(first.lessons[0].t, 'حَديثُ ضَيْفِ إِبْراهيمَ', 'g6 arabic: reading-text title stays in payload');
  const part2 = out.units[10];
  equal([part2.id, part2.part], ['P2U1', 2], 'g6 arabic: part 2 starts at P2U1');
  equal(part2.lessons.map(l => l.pages), [5, 9, 12, 14, 15],
    'g6 arabic: part-2 section pages are already printed (no +1000 in this shape)');
}

// --- CURR.semesters: Grade 8 maths ---
{
  const { CURR, CONTENT } = loadWindow(['g8/math/data.js', 'g8/math/content.js', 'g8/math/content5.js']);
  const out = ADAPTERS.fromCURR(CURR, { grade: 8, id: 'math' }, CONTENT);
  equal(out.subject, { grade: 8, id: 'math', title: 'الرياضيات للصف الثامن الأساسي - المنهاج الفلسطيني' },
    'g8 math: subject title falls back to CURR.title');
  equal(out.units.map(u => u.id), ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'],
    'g8 math: semesters flatten to 8 units, ids unchanged');
  equal(out.units.map(u => u.part), [1, 1, 1, 1, 2, 2, 2, 2], 'g8 math: part from semester number');
  equal(out.units.map(u => u.semester), [1, 1, 1, 1, 2, 2, 2, 2],
    'g8 math: semester kept as its own field, not merged into part');
  equal(out.units.map(u => u.lessons.length), [8, 7, 6, 3, 7, 6, 4, 4], 'g8 math: lesson counts per unit');
  equal(out.units.reduce((n, u) => n + u.lessons.length, 0), 45, 'g8 math: 45 lessons');
  equal(out.units[0].title, 'الوحدة الأولى: الأعداد النسبية وغير النسبية', 'g8 math: U1 title');
  equal(out.units[4].title, 'الوحدة الخامسة: الجبر', 'g8 math: U5 title');
  equal(out.units[0].misconceptions.length, 8, 'g8 math: misconceptions payload carried on the unit');
  check(Array.isArray(out.units[0].unit_objectives_verified), 'g8 math: unit objectives payload carried');

  const first = out.units[0].lessons[0];
  equal([first.id, first.title, first.pages, first.number], ['S1-1-1', 'العدد النسبي', 4, '1-1'],
    'g8 math: first lesson wrapper');
  equal(first.skills, ['S1-1-1-k1', 'S1-1-1-k2', 'S1-1-1-k3'], 'g8 math: skills are skill ids');
  equal(first.skillDefs.map(s => s.verified), [true, true, false],
    'g8 math: skill texts/verification preserved in skillDefs');
  equal(first.skillDefs[0].text, 'تعريف العدد النسبي أ/ب (ب≠0)', 'g8 math: skill text preserved');
  equal(first.prerequisites, ['P03', 'P05', 'P01'], 'g8 math: lesson prerequisites carried');
  equal(first.content && [first.content.b, first.content.pg], [1, '4–8'],
    'g8 math: window.CONTENT explanation attaches to the lesson by id');

  const sem2 = out.units[4].lessons[0];
  equal([sem2.id, sem2.title, sem2.pages], ['S2-5-1', 'حل المعادلة التربيعية بالتحليل', 4],
    'g8 math: semester 2 pages restart printed, no decoding');
  equal(sem2.prerequisites, ['S1-2-3', 'S1-2-4', 'S1-2-5', 'P11'],
    'g8 math: prerequisites may reference earlier lessons, carried as-is');

  equal(out.basics.length, 22, 'g8 math: prerequisites become basics');
  equal(out.basics.map(b => b.id), Array.from({ length: 22 }, (_, i) => 'P' + String(i + 1).padStart(2, '0')),
    'g8 math: basics ids P01..P22');
  equal(out.basics[0].title, 'العمليات الأربع على الأعداد الصحيحة (الموجبة والسالبة) وقواعد الإشارات',
    'g8 math: P01 title');
  check(out.basics[0].content && out.basics[0].content.t.startsWith('الأعداد الصحيحة هي'),
    'g8 math: CONTENT explanation attaches to basics by id too');
  equal(out.diagnostic_order,
    ['P01', 'P02', 'P08', 'P03', 'P04', 'P05', 'P06', 'P07', 'P22', 'P09', 'P10',
     'P11', 'P12', 'P13', 'P14', 'P15', 'P16', 'P17', 'P18', 'P19', 'P21', 'P20'],
    'g8 math: diagnostic_order passes through unchanged');
  equal(Object.keys(out.notes).sort(), ['edition_caveat', 'numbering', 'verification'],
    'g8 math: notes preserved (no schema home yet, not dropped)');
  check(out.sources && out.sources.S1PDF && out.sources.S2PDF, 'g8 math: sources preserved');

  // Without the content map nothing is attached and nothing breaks.
  const bare = ADAPTERS.fromCURR(CURR, { grade: 8, id: 'math', title: 'x' });
  check(!('content' in bare.units[0].lessons[0]) && !('content' in bare.basics[0]),
    'g8 math: content attachment is optional');
  equal(bare.subject.title, 'x', 'g8 math: explicit subject title wins over CURR.title');
}

// --- Shape validation: fail loudly instead of converting the wrong thing ---
assert.throws(() => ADAPTERS.fromUNITS(null, { grade: 7, id: 'math' }), TypeError, 'fromUNITS rejects non-array');
assert.throws(() => ADAPTERS.fromUNITS([], null), TypeError, 'fromUNITS requires subject identity');
assert.throws(() => ADAPTERS.fromCURR(null, { grade: 8, id: 'math' }), TypeError, 'fromCURR rejects null');
assert.throws(() => ADAPTERS.fromCURR({}, { grade: 8, id: 'math' }), TypeError, 'fromCURR requires semesters[]');
checks += 4;

console.log('engine-adapters: ' + checks + ' checks OK');
