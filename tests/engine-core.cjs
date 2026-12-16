'use strict';
/* اختبارات نواة المحرك المشترك (P3 الخطوة 4): التوجيه بجدولي الجيلين،
   سلّما المستوى، سياستا القلوب، وقراءة/كتابة التقدّم بالشكلين.
   القيم المتوقعة من الكود الفعلي: core.js:30,34 وapp.js:42,51,233-235
   وجرد ENGINE-INVENTORY.md. التشغيل: node tests/engine-core.cjs */
const assert = require('node:assert/strict');
const ENGINE = require('../assets/engine/engine.js');
const { parseRoute, levelFor, heartsAfter, canPlayHearts,
        normalizeProgress, serializeProgress, PRESETS } = ENGINE;

/* ---------- التوجيه: جدولا سابع وثامن والأسماء البديلة ---------- */
assert.equal(parseRoute('#/home').name, 'home');
assert.deepEqual(parseRoute('#/home/2').args, ['2']);            // سابع: الجزء
assert.equal(parseRoute('#/unit/U1').name, 'unit');
assert.deepEqual(parseRoute('#/u/U1L1').name, 'lesson');         // بديل سابع
assert.deepEqual(parseRoute('#/u/U1L1/read').args, ['U1L1', 'read']); // قسم العربية
assert.equal(parseRoute('#/lesson/S1-1-1').name, 'lesson');      // ثامن
assert.equal(parseRoute('#/test/U1').name, 'quiz');              // اختبار وحدة سابع
assert.equal(parseRoute('#/quiz/U1').name, 'quiz');              // اختبار ثامن
assert.equal(parseRoute('#/practice/P01').name, 'practice');
assert.equal(parseRoute('#/b/P01').name, 'basics');
assert.deepEqual(parseRoute('#/play/U1').args, ['U1']);          // نطاق مغامرات
assert.equal(parseRoute('#/adv/race').name, 'adv');
assert.equal(parseRoute('#/l/lab1').name, 'lab');
assert.equal(parseRoute('#/lab').name, 'lab');
assert.equal(parseRoute('#/map').name, 'home');
assert.equal(parseRoute('#/journey').name, 'home');
for (const r of ['basics', 'ach', 'report', 'review', 'daily', 'diag', 'game'])
  assert.equal(parseRoute('#/' + r).name, r, r);
/* مسار إضافة غير مسجّلة: يُعرف طلبه ويسقط معروفًا=false (لا ينكسر) */
const pluginRoute = parseRoute('#/sky');
assert.equal(pluginRoute.requested, 'sky');
assert.equal(pluginRoute.known, false);
assert.equal(parseRoute('').name, 'home');
assert.equal(parseRoute('#/unit/%D8%A7').args[0], 'ا');

/* ---------- المستوى: سلّم سابع النامي (core.js:34) ---------- */
const growing = PRESETS.core.xpScale;
assert.deepEqual(levelFor(0, growing), { level: 1, into: 0, need: 100 });
assert.deepEqual(levelFor(99, growing), { level: 1, into: 99, need: 100 });
assert.deepEqual(levelFor(100, growing), { level: 2, into: 0, need: 125 });
assert.deepEqual(levelFor(225, growing), { level: 3, into: 0, need: 156 }); // round(125*1.25)
assert.equal(levelFor(10000000, growing).level, 46); // كما يعطي core.js:34 حرفيًا
assert.equal(levelFor(1e13, growing).level, 99); // السقف (الوصول إليه يحتاج نحو 1.26e12 نقطة)

/* ---------- المستوى: ثامن الثابت 200 (app.js:42) ---------- */
const flat = PRESETS.ui7.xpScale;
assert.deepEqual(levelFor(0, flat), { level: 1, into: 0, need: 200 });
assert.deepEqual(levelFor(199, flat), { level: 1, into: 199, need: 200 });
assert.deepEqual(levelFor(200, flat), { level: 2, into: 0, need: 200 });
assert.deepEqual(levelFor(450, flat), { level: 3, into: 50, need: 200 });

/* ---------- القلوب: تصفير سابع اليومي (core.js:30) ---------- */
const daily = PRESETS.core.hearts;
let h = heartsAfter({ hearts: 2, hday: '2026-12-15' }, daily, 0, '2026-12-16');
assert.equal(h.hearts, 5);
assert.equal(h.hday, '2026-12-16');
h = heartsAfter({ hearts: 2, hday: '2026-12-16' }, daily, 0, '2026-12-16');
assert.equal(h.hearts, 2); // اليوم نفسه: لا تصفير
assert.equal(canPlayHearts(0, daily, 'quiz'), true); // لا منع في سابع

/* ---------- القلوب: استرداد ثامن الزمني والمنع (app.js:51,233) ---------- */
const timed = PRESETS.ui7.hearts;
const t0 = 1000000000000, MIN = 60e3;
assert.equal(heartsAfter({ hearts: 2, hLost: t0 }, timed, t0 + 19 * MIN, '').hearts, 2);
h = heartsAfter({ hearts: 2, hLost: t0 }, timed, t0 + 20 * MIN, '');
assert.equal(h.hearts, 3);
assert.equal(h.hLost, t0 + 20 * MIN); // إعادة ضبط كما في app.js حرفيًا
assert.equal(heartsAfter({ hearts: 2, hLost: t0 }, timed, t0 + 65 * MIN, '').hearts, 5); // سقف 5
assert.equal(canPlayHearts(0, timed, 'quiz'), false);
assert.equal(canPlayHearts(0, timed, 'daily'), false);
assert.equal(canPlayHearts(0, timed, 'practice'), true); // التدريب متاح دائمًا
assert.equal(canPlayHearts(1, timed, 'quiz'), true);

/* ---------- التقدّم: قراءة الشكلين وكتابة متوافقة ---------- */
const g7Manifest = { grade: 7, subject: 'math', progressKey: 'bustan_g7_math_v1', preset: 'core' };
let s = normalizeProgress({ xp: 250, last: '2026-12-3', ach: ['first'], done: { U1L1: 80 } }, g7Manifest);
assert.equal(s.points, 250);            // xp القديمة تُقرأ نقاطًا
assert.equal(s.lastDay, '2026-12-03');  // التاريخ غير المُصفَّر يُطبَّع
assert.equal(s.ach.first, true);        // مصفوفة الإنجازات تُقرأ كائنًا
let out = serializeProgress(s);
assert.equal(out.xp, 250);              // مرآة xp للمحرك القديم
assert.equal(out.points, 250);
assert.equal(out.last, '2026-12-3');    // الصيغة القديمة تعود كما هي
assert.deepEqual(out.ach, ['first']);   // شكل المصفوفة يعود كما كان

const g8Manifest = { grade: 8, subject: 'math', progressKey: 'abboud_math_v1', preset: 'ui7' };
s = normalizeProgress({ points: 450, lastDay: '2026-12-16', ach: { first: '2026-12-01' },
                        teach: { n: 3 }, village: { done: { a: 1 } } }, g8Manifest);
out = serializeProgress(s);
assert.equal(out.ach.first, '2026-12-01'); // كائن الإنجازات يبقى كائنًا
assert.equal(out.teach.n, 3);              // بيانات الإضافات لا تضيع
assert.equal(out.village.done.a, 1);

/* ---------- محرك كامل بتخزين وهمي (بلا DOM) ---------- */
const store = new Map();
const storage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, v)
};
const content = {
  subject: { grade: 7, id: 'math', title: 'الرياضيات' },
  units: [{ id: 'U1', title: 'الأعداد <الصحيحة>', part: 1, lessons: [
    { id: 'U1L1', title: 'الأعداد الصحيحة', pages: 4, skills: [], pts: ['فكرة'] },
    { id: 'U1L2', title: 'المقارنة', pages: 9, skills: [] }
  ] }],
  basics: [{ id: 'P01', title: 'أساس', skills: [] }]
};
const eng = ENGINE.createEngine({
  manifest: Object.assign({ title: 'الرياضيات — الصف السابع', parts: true,
    features: ['basics', 'lab', 'adventures'] }, g7Manifest),
  content, storage,
  now: () => Date.parse('2026-12-16T10:00:00Z'),
  hooks: { questionsFor: () => [{ q: '1+1؟', o: ['2', '3'], a: 0, ex: 'اثنان' }] }
});
assert.ok(eng.render('#/home').html.includes('الأعداد &lt;الصحيحة&gt;')); // هروب HTML
assert.ok(eng.render('#/unit/U1').html.includes('#/lesson/U1L1')); // روابط الدروس بالمعرّفات نفسها
assert.ok(eng.render('#/lesson/U1L1').html.includes('فكرة'));
assert.equal(eng.render('#/u/U1L1').route.name, 'lesson');
eng.addXP(100);
assert.equal(eng.level().level, 2);
assert.equal(eng.state.streak, 1);
assert.equal(JSON.parse(store.get('bustan_g7_math_v1')).xp, 100); // حُفظ بالمفتاح الصحيح
eng.markDone('U1L1', 80);
assert.equal(eng.statusOf('U1L1'), 'mastered'); // عتبة سابع 70
eng.registerRoute('sky', () => '<p>سماء</p>', 'ach');
assert.equal(eng.render('#/sky').html, '<p>سماء</p>'); // إضافة تسجّل مسارها
const quizHtml = eng.render('#/quiz/U1').html;
assert.ok(quizHtml.includes('1+1'));
assert.equal(eng.answerQuiz(0).ok, true);
assert.equal(eng.reportRows()[1][2], 110); // 100 + 10 اختبار
assert.ok(ENGINE.csvOf(eng.reportRows()).includes('الطالب'));

console.log('engine-core: all assertions passed');
