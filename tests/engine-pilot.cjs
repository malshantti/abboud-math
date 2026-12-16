'use strict';
/* اختبارات عيّنة الصف السابع على المحرك المشترك (P3 الخطوة 5):
   - بيان كل مادة (manifest.json) يطابق CFG في index.html وبادئة sw.js.
   - مسار الإقلاع: محتوى المادة الحقيقي ← المحوّل ← createEngine بالبيان
     ← رسم الرئيسية/الوحدة/الدرس/الاختبار دون خطأ، للمواد الأربع.
   - سلامة التقدّم: تقدّم بالشكل القديم يُقرأ ويُكتب بالشكل نفسه
     (ach مصفوفة + مرآة xp) فلا يضيع شيء عند إطفاء ?engine=2.
   - توصيل العيّنة ثابتًا: وسم pilot.js بعد explore.js، وأصول المحرك
     والبيان في قائمة F، وإصدار عامل الخدمة مرفوع، وعلامتا SEO باقيتان.
   - صورة زيتون في بطاقة الترحيب: heroImage في البيان يطابق صورة
     garden-art في explore.js القديم، وتظهر في HTML الرئيسية.
   القيم المثبّتة من الملفات الفعلية؛ إن تغيّر المحتوى قصدًا حدّثها
   في الالتزام نفسه. التشغيل: node tests/engine-pilot.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const ADAPTERS = require(path.join(root, 'assets/engine/adapters.js'));
const ENGINE = require(path.join(root, 'assets/engine/engine.js'));
const PILOT = require(path.join(root, 'assets/engine/pilot.js'));

let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; };
const equal = (value, expected, message) => {
  assert.deepEqual(structuredClone(value), structuredClone(expected), message); checks++;
};

function loadWindow(files) {
  const window = {};
  for (const file of files)
    vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'),
      { window }, { filename: file });
  return window;
}
function fakeStorage(seed) {
  const map = new Map(Object.entries(seed || {}));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    map
  };
}

const SUBJECTS = [
  { id: 'math', units: 6, lessons: 31, firstUnit: 'الأعداد الصحيحة',
    features: ['lab', 'adventures', 'basics'] },
  { id: 'arabic', units: 20, lessons: 55, firstUnit: 'الوحدة الأولى',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { id: 'english', units: 18, lessons: 25, firstUnit: 'Unit 1: Oh, hello!',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { id: 'science', units: 8, lessons: 30, firstUnit: 'الوحدة الأولى: خصائص الكائنات الحية',
    features: ['lab', 'adventures', 'basics'] }
];

for (const s of SUBJECTS) {
  const dir = path.join(root, 'g7', s.id);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');

  /* --- البيان يطابق الملفات القائمة (لا يُخترع) --- */
  const cfg = html.match(/window\.CFG=\{([^}]*)\}/)[1];
  const cfgVal = k => (cfg.match(new RegExp(k + ":'([^']*)'")) || [])[1];
  equal(manifest.grade, 7, s.id + ': manifest grade');
  equal(manifest.subject, s.id, s.id + ': manifest subject');
  equal(manifest.title, cfgVal('title'), s.id + ': manifest title = CFG.title');
  equal(manifest.progressKey, cfgVal('key'), s.id + ': manifest progressKey = CFG.key');
  equal(manifest.ap, cfgVal('ap'), s.id + ': manifest ap = CFG.ap');
  const pre = sw.match(/PRE='([^']+)'/)[1];
  equal(manifest.swPrefix, pre, s.id + ': manifest swPrefix = sw.js PRE');
  equal(manifest.parts, true, s.id + ': manifest parts');
  equal(manifest.theme, { part1: 'green', part2: 'gold' }, s.id + ': manifest theme');
  equal(manifest.preset, 'core', s.id + ': manifest preset core (XP/hearts of G7)');
  equal(manifest.features, s.features, s.id + ': manifest features');
  const oldExplore = fs.readFileSync(path.join(dir, 'explore.js'), 'utf8');
  const oldHero = oldExplore.match(
    /class="garden-art" src="([^"]+)" alt="([^"]*)" width="(\d+)" height="(\d+)"/);
  check(oldHero, s.id + ': old dashboard garden-art image found');
  const expectedHero = {
    src: oldHero[1], alt: oldHero[2],
    width: Number(oldHero[3]), height: Number(oldHero[4])
  };
  equal(manifest.heroImage, expectedHero,
    s.id + ': manifest heroImage = old dashboard garden-art');

  /* --- توصيل العيّنة في index.html وsw.js --- */
  const exploreAt = html.indexOf('src="explore.js?v=');
  const pilotAt = html.indexOf('src="../../assets/engine/pilot.js?v=pilot3"');
  check(exploreAt >= 0 && pilotAt > exploreAt,
    s.id + ': pilot.js loads after explore.js');
  check(html.includes('<!-- seo-guard:start -->') &&
        html.includes('<!-- seo-guard:end -->') &&
        html.includes('<!-- seo-intro:start -->') &&
        html.includes('<!-- seo-intro:end -->'),
    s.id + ': seo guard/intro markers intact');
  const F = JSON.parse(sw.slice(sw.indexOf('F=[') + 2,
    sw.indexOf(']', sw.indexOf('F=[')) + 1));
  for (const asset of ['../../assets/engine/pilot.js?v=pilot3',
                       '../../assets/engine/tokens.css?v=engine1',
                       '../../assets/engine/components.css?v=engine1',
                       '../../assets/engine/engine.css?v=engine3',
                       '../../assets/engine/adapters.js?v=engine1',
                       '../../assets/engine/engine.js?v=engine2',
                       'manifest.json'])
    check(F.includes(asset), s.id + ': sw.js precaches ' + asset);
  check(/const V='[^']*-20261216pilot2-20261216pilot3'/.test(sw),
    s.id + ': sw.js version bumped for the pilot');

  /* --- مسار الإقلاع بالمحتوى الحقيقي --- */
  const { UNITS } = loadWindow(['g7/' + s.id + '/content.js']);
  const content = ADAPTERS.fromUNITS(UNITS,
    { grade: manifest.grade, id: manifest.subject, title: manifest.title });
  content.basics = PILOT.buildBasics(UNITS);
  equal(content.units.length, s.units, s.id + ': unit count');
  equal(content.units.flatMap(u => u.lessons).length, s.lessons,
    s.id + ': lesson count');
  equal(content.units[0].title, s.firstUnit, s.id + ': first unit title');
  check(content.units.some(u => u.part === 1) &&
        content.units.some(u => u.part === 2),
    s.id + ': both parts present (green/gold)');
  check(content.basics[0].terms.length > 0, s.id + ': glossary terms built');

  const storage = fakeStorage();
  const api = ENGINE.createEngine({
    manifest: Object.assign({}, manifest, { achievements: PILOT.ACH }),
    content,
    storage,
    profiles: null,
    trustContentHtml: true,
    hooks: {
      questionsFor: () => [{ q: 'سؤال؟', o: ['أ', 'ب'], a: 0, ex: '' }]
    }
  });
  const home = api.render('#/home');
  check(home.html.includes('وحدات الكتاب'), s.id + ': home renders unit grid');
  check(home.html.includes(s.firstUnit), s.id + ': home shows first unit');
  check(home.html.includes('<img class="garden-art" src="' +
        manifest.heroImage.src + '" alt="' + manifest.heroImage.alt + '"'),
    s.id + ': home renders manifest heroImage (Zaytoon welcome card)');
  const home2 = api.render('#/home/2');
  check(home2.html.includes('الجزء الثاني'), s.id + ': part 2 tab renders');
  const unit = api.render('#/unit/' + content.units[0].id);
  check(unit.html.includes(content.units[0].lessons[0].title),
    s.id + ': unit page lists first lesson');
  const lesson = api.render('#/lesson/' + content.units[0].lessons[0].id);
  check(lesson.html.includes(content.units[0].lessons[0].title),
    s.id + ': lesson page renders');
  const quiz = api.render('#/quiz/' + content.units[0].id);
  check(quiz.html.includes('سؤال؟'), s.id + ': unit quiz starts');
  const basics = api.render('#/basics');
  check(basics.html.includes('معجم المفاهيم'), s.id + ': basics renders');
}

/* --- سلامة التقدّم: الشكل القديم يُقرأ ويُكتب كما هو --- */
{
  const manifest = JSON.parse(fs.readFileSync(
    path.join(root, 'g7/math/manifest.json'), 'utf8'));
  const { UNITS } = loadWindow(['g7/math/content.js']);
  const content = ADAPTERS.fromUNITS(UNITS,
    { grade: 7, id: 'math', title: manifest.title });
  const oldShape = {
    xp: 250, streak: 3, last: '2026-12-15', hearts: 4, hday: '2999-01-01',
    done: { U1L1: 90 }, seen: {}, ach: ['first'], days: {}, log: [],
    qs: 10, ok: 8
  };
  const storage = fakeStorage({
    [manifest.progressKey]: JSON.stringify(oldShape)
  });
  const api = ENGINE.createEngine({
    manifest, content, storage, profiles: null, hooks: {}
  });
  equal(api.state.points, 250, 'progress: old xp read as points');
  check(api.state.ach.first, 'progress: old ach array read');
  equal(api.state.done.U1L1, 90, 'progress: old done preserved');
  api.addXP(10);
  const saved = JSON.parse(storage.map.get(manifest.progressKey));
  equal(saved.xp, 260, 'progress: xp mirror written for the old engine');
  equal(saved.points, 260, 'progress: points written');
  check(Array.isArray(saved.ach) && saved.ach.includes('first'),
    'progress: ach written back as the original array shape');
  equal(saved.done.U1L1, 90, 'progress: done survives the write');
}

/* --- أدوات pilot النقية --- */
{
  const qs = [{ q: 'q', o: ['right', 'wrong'], a: 0, ex: '' },
              { q: 'tf', o: ['صواب', 'خطأ'], a: 1, keep: 1 }];
  const reversed = a => a.slice().reverse();
  const out = PILOT.shuffleOpts(qs, reversed);
  equal(out[0].o[out[0].a], 'right', 'shuffleOpts keeps the correct answer');
  equal(out[1], qs[1], 'shuffleOpts leaves keep questions untouched');

  const fb = PILOT.fallbackManifest(
    { grade: 7, subject: 'arabic', title: 't', key: 'bustan_g7_arabic_v1',
      ap: 'g7ar', audio: true });
  equal(fb.progressKey, 'bustan_g7_arabic_v1', 'fallbackManifest key from CFG');
  equal(fb.swPrefix, 'g7ar-', 'fallbackManifest swPrefix from CFG.ap');
  check(fb.features.includes('audio'), 'fallbackManifest audio from CFG.audio');
  const arabicManifest = JSON.parse(fs.readFileSync(
    path.join(root, 'g7/arabic/manifest.json'), 'utf8'));
  equal(fb.heroImage, arabicManifest.heroImage,
    'fallbackManifest heroImage = manifest heroImage');
  equal(PILOT.ACH.length, 10, 'achievements list mirrors core.js');
}

console.log('engine-pilot ok', checks, 'checks');
