'use strict';
/* اختبارات عيّنة الصفوف الرابع والخامس والسابع على المحرك المشترك
   (P3 الخطوة 5 وP4-1 ترحيل خامس وP4-2 ترحيل رابع):
   - بيان كل مادة (manifest.json) يطابق CFG في index.html وبادئة sw.js.
   - مسار الإقلاع: محتوى المادة الحقيقي ← المحوّل ← createEngine بالبيان
     ← رسم الرئيسية/الوحدة/الدرس/الاختبار دون خطأ، للمواد الأربع.
   - سلامة التقدّم: تقدّم بالشكل القديم يُقرأ ويُكتب بالشكل نفسه
     (ach مصفوفة + مرآة xp) فلا يضيع شيء عند إطفاء ?engine=2.
   - توصيل العيّنة ثابتًا: وسم pilot.js بعد explore.js، وأصول المحرك
     والبيان في قائمة F، وإصدار عامل الخدمة مرفوع، وعلامتا SEO باقيتان.
   - صورة زيتون في بطاقة الترحيب: heroImage في البيان يطابق صورة
     بطل explore.js القديم (garden-art في خامس وسابع؛ لوحة رابع
     بلا حديقة وبطلها zaytoun-discovery-v2)، وتظهر في HTML الرئيسية.
   - صفحتا قائمة المختبر والمغامرات (#/lab و#/play بلا معرّف):
     المحتوى بلا labs/adventures فيفوّض المحرك القائمة إلى hook
     المادة (قائمة المحرك القديم) بدل شبكة فارغة — عطل عاش من
     #403 لأن الفحوص فتحت صفحات التفاصيل لا القوائم. أسماء
     عناصر المختبر وعددها مستخرجة آليًا من labdata.js الفعلي.
   قيم رابع وخامس (وحدات/دروس/أوّل وحدة) مستخرجة آليًا من content.js
   الفعلي؛ والقيم المثبّتة عمومًا من الملفات الفعلية؛ إن تغيّر المحتوى قصدًا حدّثها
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
  { grade: 7, id: 'math', units: 6, lessons: 31, firstUnit: 'الأعداد الصحيحة',
    features: ['lab', 'adventures', 'basics'] },
  { grade: 7, id: 'arabic', units: 20, lessons: 55, firstUnit: 'الوحدة الأولى',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { grade: 7, id: 'english', units: 18, lessons: 25, firstUnit: 'Unit 1: Oh, hello!',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { grade: 7, id: 'science', units: 8, lessons: 30, firstUnit: 'الوحدة الأولى: خصائص الكائنات الحية',
    features: ['lab', 'adventures', 'basics'] },
  { grade: 5, id: 'math', units: 9, lessons: 43, firstUnit: 'نظرية الأعداد',
    features: ['lab', 'adventures', 'basics'] },
  { grade: 5, id: 'arabic', units: 20, lessons: 50, firstUnit: 'الوحدة الأولى: عظمة الخالق',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { grade: 5, id: 'english', units: 18, lessons: 25, firstUnit: 'Unit 1: New friends',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { grade: 5, id: 'science', units: 6, lessons: 17, firstUnit: 'الوحدة الأولى: الخلية',
    features: ['lab', 'adventures', 'basics'] },
  { grade: 4, id: 'math', units: 11, lessons: 52, firstUnit: 'الأعداد الكبيرة',
    features: ['lab', 'adventures', 'basics'] },
  { grade: 4, id: 'arabic', units: 10, lessons: 30,
    firstUnit: 'الدّروس ١–٣: الفضل لمعلّمتي، السّمكة والحرّيّة، يا رمز العطاء والصّمود',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { grade: 4, id: 'english', units: 18, lessons: 25, firstUnit: 'Unit 1: A new friend',
    features: ['lab', 'adventures', 'basics', 'audio'] },
  { grade: 4, id: 'science', units: 6, lessons: 29,
    firstUnit: 'الوحدة الأولى: أجهزة جسم الإنسان',
    features: ['lab', 'adventures', 'basics'] }
];

for (const s of SUBJECTS) {
  const dir = path.join(root, 'g' + s.grade, s.id);
  const tag = 'g' + s.grade + '/' + s.id;
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');

  /* --- البيان يطابق الملفات القائمة (لا يُخترع) --- */
  const cfg = html.match(/window\.CFG=\{([^}]*)\}/)[1];
  const cfgVal = k => (cfg.match(new RegExp(k + ":'([^']*)'")) || [])[1];
  equal(manifest.grade, s.grade, tag + ': manifest grade');
  equal(manifest.subject, s.id, tag + ': manifest subject');
  equal(manifest.title, cfgVal('title'), tag + ': manifest title = CFG.title');
  equal(manifest.progressKey, cfgVal('key'), tag + ': manifest progressKey = CFG.key');
  equal(manifest.ap, cfgVal('ap'), tag + ': manifest ap = CFG.ap');
  const pre = sw.match(/PRE='([^']+)'/)[1];
  equal(manifest.swPrefix, pre, tag + ': manifest swPrefix = sw.js PRE');
  equal(manifest.parts, true, tag + ': manifest parts');
  equal(manifest.theme, { part1: 'green', part2: 'gold' }, tag + ': manifest theme');
  equal(manifest.preset, 'core', tag + ': manifest preset core (XP/hearts of core generation)');
  equal(manifest.features, s.features, tag + ': manifest features');
  const oldExplore = fs.readFileSync(path.join(dir, 'explore.js'), 'utf8');
  let expectedHero;
  if (s.grade === 4) {
    /* لوحة رابع بلا garden-art: بطلها banner بصورة اكتشاف زيتون
       (lesmode يجعل science صدقًا في المواد الأربع) بأبعاد ثابتة
       في دالة banner نفسها — تُستخرج آليًا من explore.js. */
    check(!oldExplore.includes('garden-art'),
      tag + ': old dashboard has no garden-art (G4 banner hero)');
    const bannerFn = oldExplore.match(
      /<img src="img\/'\+image\+'\.webp" alt="([^"]*)" width="(\d+)" height="(\d+)">/);
    const homeBanner = oldExplore.match(
      /science\?'(zaytoun-[a-z0-9-]+)':'zaytoun-read'/);
    check(bannerFn && homeBanner, tag + ': old dashboard banner hero found');
    expectedHero = {
      src: 'img/' + homeBanner[1] + '.webp', alt: bannerFn[1],
      width: Number(bannerFn[2]), height: Number(bannerFn[3])
    };
  } else {
    const oldHero = oldExplore.match(
      /class="garden-art" src="([^"]+)" alt="([^"]*)" width="(\d+)" height="(\d+)"/);
    check(oldHero, tag + ': old dashboard garden-art image found');
    expectedHero = {
      src: oldHero[1], alt: oldHero[2],
      width: Number(oldHero[3]), height: Number(oldHero[4])
    };
  }
  equal(manifest.heroImage, expectedHero,
    tag + ': manifest heroImage = old dashboard hero image');

  /* --- توصيل العيّنة في index.html وsw.js --- */
  const exploreAt = html.indexOf('src="explore.js?v=');
  const pilotTag = s.grade === 5
    ? '<script defer src="../../assets/engine/pilot.js?v=eu1dc1br1hb1pg2">'
    : '<script src="../../assets/engine/pilot.js?v=eu1dc1br1hb1pg2">';
  const pilotAt = html.indexOf(pilotTag);
  check(exploreAt >= 0 && pilotAt > exploreAt,
    tag + ': pilot.js?v=eu1 loads after explore.js' +
    (s.grade === 5 ? ' with defer (G5 scripts are deferred)' : ''));
  check(html.includes('<!-- seo-guard:start -->') &&
        html.includes('<!-- seo-guard:end -->') &&
        html.includes('<!-- seo-intro:start -->') &&
        html.includes('<!-- seo-intro:end -->'),
    tag + ': seo guard/intro markers intact');
  const F = JSON.parse(sw.slice(sw.indexOf('F=[') + 2,
    sw.indexOf(']', sw.indexOf('F=[')) + 1));
  for (const asset of ['../../assets/engine/pilot.js?v=eu1dc1br1hb1pg2',
                       '../../assets/engine/tokens.css?v=engine1',
                       '../../assets/engine/components.css?v=engine1',
                       '../../assets/engine/engine.css?v=eu1hb1',
                       '../../assets/engine/adapters.js?v=engine1',
                       '../../assets/engine/engine.js?v=eu1dc1br1hb1pg2',
                       'manifest.json'])
    check(F.includes(asset), tag + ': sw.js precaches ' + asset);
  const vSuffix = s.grade === 4
    ? /const V='[^']*-20261216own1-20261216pilot1(?:-[A-Za-z0-9]+)*-20261216pilot6(?:-[A-Za-z0-9]+)*'/
    : s.grade === 5
      ? /const V='[^']*-20261216pilot1-20261216pilot5(?:-[A-Za-z0-9]+)*-20261216pilot6(?:-[A-Za-z0-9]+)*'/
      : /const V='[^']*-20261216pilot4-20261216pilot5(?:-[A-Za-z0-9]+)*-20261216pilot6(?:-[A-Za-z0-9]+)*'/;
  // later cache tokens may follow the pilot's (the cache convention appends them)
  check(vSuffix.test(sw), tag + ': sw.js version bumped for the pilot');

  /* --- مسار الإقلاع بالمحتوى الحقيقي --- */
  const { UNITS } = loadWindow(['g' + s.grade + '/' + s.id + '/content.js']);
  const content = ADAPTERS.fromUNITS(UNITS,
    { grade: manifest.grade, id: manifest.subject, title: manifest.title });
  content.basics = PILOT.buildBasics(UNITS);
  equal(content.units.length, s.units, tag + ': unit count');
  equal(content.units.flatMap(u => u.lessons).length, s.lessons,
    tag + ': lesson count');
  equal(content.units[0].title, s.firstUnit, tag + ': first unit title');
  check(content.units.some(u => u.part === 1) &&
        content.units.some(u => u.part === 2),
    tag + ': both parts present (green/gold)');
  check(content.basics[0].terms.length > 0, tag + ': glossary terms built');

  const storage = fakeStorage();
  /* hooks المختبر/المغامرات كما في pilot.js: بلا معرّف قائمة المحرك
     القديم، وبمعرّف بطاقة التفاصيل. هنا علامات تسجّل الاستدعاء
     لتثبيت أن المحرك يفوّض القائمة ولا يرسم شبكة فارغة. */
  const hookCalls = [];
  const api = ENGINE.createEngine({
    manifest: Object.assign({}, manifest, { achievements: PILOT.ACH }),
    content,
    storage,
    profiles: null,
    trustContentHtml: true,
    hooks: {
      questionsFor: () => [{ q: 'سؤال؟', o: ['أ', 'ب'], a: 0, ex: '' }],
      renderLab: id => {
        hookCalls.push(['lab', id]);
        return id ? '<div data-detail="lab:' + id + '"></div>'
                  : '<div data-list="lab"></div>';
      },
      renderAdventure: id => {
        hookCalls.push(['adv', id]);
        return id ? '<div data-detail="adv:' + id + '"></div>'
                  : '<div data-list="adv"></div>';
      }
    }
  });
  const home = api.render('#/home');
  check(home.html.includes('وحدات الكتاب'), tag + ': home renders unit grid');
  check(home.html.includes(s.firstUnit), tag + ': home shows first unit');
  check(home.html.includes('<img class="garden-art" src="' +
        manifest.heroImage.src + '" alt="' + manifest.heroImage.alt + '"'),
    tag + ': home renders manifest heroImage (Zaytoon welcome card)');
  const home2 = api.render('#/home/2');
  check(home2.html.includes('الجزء الثاني'), tag + ': part 2 tab renders');
  const unit = api.render('#/unit/' + content.units[0].id);
  check(unit.html.includes(content.units[0].lessons[0].title),
    tag + ': unit page lists first lesson');
  const lesson = api.render('#/lesson/' + content.units[0].lessons[0].id);
  check(lesson.html.includes(content.units[0].lessons[0].title),
    tag + ': lesson page renders');
  const quiz = api.render('#/quiz/' + content.units[0].id);
  check(quiz.html.includes('سؤال؟'), tag + ': unit quiz starts');
  const basics = api.render('#/basics');
  check(basics.html.includes('معجم المفاهيم'), tag + ': basics renders');
  /* صفحتا القائمة بلا معرّف: المحتوى بلا labs/adventures، فالقائمة
     تُفوَّض إلى hook المادة — لا عنوان فوق شبكة فارغة. */
  const labList = api.render('#/lab');
  check(labList.html.includes('data-list="lab"'),
    tag + ': #/lab list delegates to renderLab hook');
  check(!labList.html.includes('<div class="eng-grid"></div>'),
    tag + ': #/lab list is not an empty grid');
  const playList = api.render('#/play');
  check(playList.html.includes('data-list="adv"'),
    tag + ': #/play list delegates to renderAdventure hook');
  check(!playList.html.includes('<div class="eng-grid"></div>'),
    tag + ': #/play list is not an empty grid');
  const labDetail = api.render('#/lab/x-item');
  check(labDetail.html.includes('data-detail="lab:x-item"'),
    tag + ': #/lab/<id> detail still delegates with the id');
  const advDetail = api.render('#/adv/sky');
  check(advDetail.html.includes('data-detail="adv:sky"'),
    tag + ': #/adv/<id> detail still delegates with the id');
  equal(hookCalls,
    [['lab', undefined], ['adv', undefined], ['lab', 'x-item'], ['adv', 'sky']],
    tag + ': list hooks called without id, detail hooks with id');
}

/* --- قائمتا المختبر والمغامرات بمحتوى حقيقي (مادة من كل صف مرحّل) --- */
for (const grade of [7, 5, 4]) {
  const manifest = JSON.parse(fs.readFileSync(
    path.join(root, 'g' + grade + '/math/manifest.json'), 'utf8'));
  const { UNITS, LAB } = loadWindow([
    'g' + grade + '/math/content.js', 'g' + grade + '/math/labdata.js']);
  const content = ADAPTERS.fromUNITS(UNITS,
    { grade, id: 'math', title: manifest.title });
  const labItems = (LAB && LAB.items) || [];
  check(labItems.length > 0,
    'g' + grade + '/math: real lab items exist in labdata.js');
  /* الـhook في pilot.js يرجع قائمة المحرك القديم؛ هنا تُبنى القائمتان
     من عناصر labdata.js الفعلية وعناوين وحدات content.js الفعلية،
     فيُثبَّت أن المحرك يعرضهما كما هما لا شبكة فارغة تحت العنوان. */
  const api = ENGINE.createEngine({
    manifest, content, storage: fakeStorage(), profiles: null,
    hooks: {
      renderLab: id => id ? '' : '<div class="grid">' + labItems.map(it =>
        '<a class="tile" href="#/lab/' + it.id + '"><b>' + it.t + '</b></a>'
      ).join('') + '</div>',
      renderAdventure: id => id ? '' : '<div class="grid">' +
        content.units.map(u =>
          '<a class="tile" href="#/adv/' + u.id + '"><b>' + u.title +
          '</b></a>').join('') + '</div>'
    }
  });
  const labList = api.render('#/lab');
  check(labList.html.includes(labItems[0].t),
    'g' + grade + '/math: #/lab list shows first real lab item');
  equal((labList.html.match(/<a class="tile"/g) || []).length, labItems.length,
    'g' + grade + '/math: #/lab list shows every real lab item');
  const playList = api.render('#/play');
  check(playList.html.includes(content.units[0].title),
    'g' + grade + '/math: #/play list shows first real unit mission');
  equal((playList.html.match(/<a class="tile"/g) || []).length,
    content.units.length,
    'g' + grade + '/math: #/play list shows every unit mission');
}

/* --- سلوك محفوظ: عناصر في المحتوى، أو غياب الـhook أصلًا --- */
{
  const manifest = JSON.parse(fs.readFileSync(
    path.join(root, 'g7/math/manifest.json'), 'utf8'));
  const { UNITS, LAB } = loadWindow(
    ['g7/math/content.js', 'g7/math/labdata.js']);
  const base = ADAPTERS.fromUNITS(UNITS,
    { grade: 7, id: 'math', title: manifest.title });
  /* محتوى فيه عناصر: شبكة المحرك هي القائمة والـhook للتفاصيل فقط */
  const withItems = Object.assign({}, base, {
    labs: LAB.items.map(it => ({ id: it.id, title: it.t })),
    adventures: base.units.map(u => ({ id: u.id, title: u.title }))
  });
  let listHookCalls = 0;
  const apiItems = ENGINE.createEngine({
    manifest, content: withItems, storage: fakeStorage(), profiles: null,
    hooks: {
      renderLab: () => { listHookCalls++; return '<div data-hook></div>'; },
      renderAdventure: () => { listHookCalls++; return '<div data-hook></div>'; }
    }
  });
  const labGrid = apiItems.render('#/lab');
  check(labGrid.html.includes(LAB.items[0].t) &&
        !labGrid.html.includes('data-hook'),
    'collection: content labs render as engine grid, hook not called for list');
  const playGrid = apiItems.render('#/play');
  check(playGrid.html.includes(base.units[0].title) &&
        !playGrid.html.includes('data-hook'),
    'collection: content adventures render as engine grid, hook not called');
  equal(listHookCalls, 0, 'collection: list hooks untouched when items exist');
  /* بلا hook وبلا عناصر: بطاقة التوضيح القائمة، لا شبكة فارغة */
  const apiBare = ENGINE.createEngine({
    manifest, content: base, storage: fakeStorage(), profiles: null,
    hooks: {}
  });
  for (const [route, title] of [['#/lab', 'المختبر'], ['#/play', 'المغامرات']]) {
    const out = apiBare.render(route);
    check(out.html.includes(title) &&
          out.html.includes('تُوصَل عند ترحيل المادة') &&
          !out.html.includes('<div class="eng-grid"></div>'),
      'collection: ' + route + ' without hook/items shows explanatory card');
  }
  /* pilot.js يحمّل نسخة المحرك المثبّتة في قوائم F نفسها */
  const pilotSrc = fs.readFileSync(
    path.join(root, 'assets/engine/pilot.js'), 'utf8');
  // tokens bumped to eu1 with the feedback flow (engine unification step 1)
  check(pilotSrc.includes('engine.js?v=eu1') &&
        !pilotSrc.includes('engine.js?v=engine3') &&
        pilotSrc.includes("['engine.css', 'eu1hb1']"),
    'pilot.js loads engine.js/engine.css ?v=eu1… (matches sw.js precache)');
}

/* --- سلامة التقدّم: الشكل القديم يُقرأ ويُكتب كما هو --- */
for (const grade of [7, 5, 4]) {
  const manifest = JSON.parse(fs.readFileSync(
    path.join(root, 'g' + grade + '/math/manifest.json'), 'utf8'));
  const { UNITS } = loadWindow(['g' + grade + '/math/content.js']);
  const content = ADAPTERS.fromUNITS(UNITS,
    { grade, id: 'math', title: manifest.title });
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
  const fbEn = PILOT.fallbackManifest(
    { grade: 5, subject: 'english', title: 't', key: 'bustan_g5_english_v1',
      ap: 'g5en', audio: false }, true);
  equal(fbEn.swPrefix, 'g5en-', 'fallbackManifest G5 swPrefix from CFG.ap');
  const fbG4 = PILOT.fallbackManifest(
    { grade: 4, subject: 'math', title: 't', key: 'bustan_g4_math_v1',
      ap: 'g4math', audio: false });
  equal(fbG4.swPrefix, 'g4math-', 'fallbackManifest G4 swPrefix from CFG.ap');
  check(!fbG4.features.includes('audio'),
    'fallbackManifest G4 math has no audio feature');
  const g4Manifest = JSON.parse(fs.readFileSync(
    path.join(root, 'g4/math/manifest.json'), 'utf8'));
  equal(fbG4.heroImage, g4Manifest.heroImage,
    'fallbackManifest G4 heroImage = G4 manifest heroImage (discovery banner)');
  check(fbEn.features.includes('audio'),
    'fallbackManifest audio from existing pronunciation files (CFG.audio false)');
  equal(PILOT.lessonExtraNames(
    { lessonVisualsTypes: { U1L1: 'prime' } }, 'U1L1', []),
    ['مشاهد «جرّب بنفسك» التفاعلية'], 'lessonExtraNames: math visuals named');
  equal(PILOT.lessonExtraNames({ arx: {} }, 'U1L1', []),
    ['تدريبات الدرس التفاعلية'], 'lessonExtraNames: arabic exercises named');
  equal(PILOT.lessonExtraNames({ enTasks: {} }, 'U1L1', []),
    ['مهام الاستماع والكتابة'], 'lessonExtraNames: english tasks named');
  equal(PILOT.lessonExtraNames({}, 'U1L1',
    [{ k: 'sim', les: ['U1L1'] }]),
    ['محاكاة المختبر المرتبطة بالدرس'], 'lessonExtraNames: science sim named');
  equal(PILOT.lessonExtraNames({}, 'U1L1', []), [],
    'lessonExtraNames: none when no special module');
  equal(PILOT.ACH.length, 10, 'achievements list mirrors core.js');
}

console.log('engine-pilot ok', checks, 'checks');
