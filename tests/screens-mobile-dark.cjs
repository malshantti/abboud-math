// المرحلة 3: شاشات الجوال والوضع الداكن. يحمي الأسباب التي وجدها فحص الشاشات من الرجوع.
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const subjects = (gs, ss) => gs.flatMap(g => ss.map(s => `g${g}/${s}`)).filter(d => fs.existsSync(path.join(ROOT, d)));
const core = subjects([4, 5, 6, 7, 8], ['math', 'arabic', 'english', 'science']);

// كل مجموعات المختبر والمغامرات تصل إلى الصفحة
let n = 0;
for (const d of core) {
  const f = d + '/explore.js'; if (!fs.existsSync(path.join(ROOT, f))) continue; n++;
  const s = read(f);
  assert(s.includes("querySelectorAll('.grid')") && !s.includes("t.content.querySelector('.grid')"), f + ': تعرض مجموعة واحدة فقط');
  assert(s.includes('activity-group'), f + ': عناوين المجموعات');
}
assert.strictEqual(n, 16);

// صناديق المختبر والمهام تتبع ألوان الوضع
for (const d of subjects([4, 5, 7], ['math', 'arabic', 'english', 'science'])) {
  const s = read(d + '/lab.js'), chip = /\.chip\{padding[^}]*\}/.exec(s)[0], on = /\.chip\.on\{[^}]*\}/.exec(s)[0];
  assert(/background:var\(--card/.test(chip) && /color:var\(--tx/.test(chip), d + ' .chip');
  assert(/background:var\(--pri-l/.test(on) && /color:var\(--tx/.test(on), d + ' .chip.on');
}
for (const g of [4, 5, 7]) for (const [f, sel] of [[`g${g}/arabic/arx.js`, '.arx .arx-b'], [`g${g}/english/entask.js`, '.ent .b']]) {
  const s = read(f), box = s.slice(s.indexOf(sel + '{')).split('}')[0];
  assert(box.includes('background:var(--card'), f + ' صندوق المهمة');
  assert(!/button\.ch\{[^}]*background:#fff/.test(s), f + ' زر المهمة');
}
assert(/background:var\(--blue-bg/.test(read('sync.js').split("box.id='bustan-early'")[1].slice(0, 400)), 'صندوق «ابدأ بسؤال»');
for (const g of [4, 5, 7]) assert(read(`g${g}/math/lesson-visuals.css`).includes('[data-theme=dark] .visual-lesson{'), 'شرح الرياضيات في الوضع الداكن');
assert(read('g3/shared/core.css').includes('[data-theme=dark] a.btn{color:#fff}'), 'أزرار الصف الثالث');
const shell = read('shell.css');
for (const c of ['.g1-modal-head', '.g1-modal .g1-actionbar', '.g1-trace-label select', '.g2-place-controls>div']) assert(shell.split('كل صندوق كان أبيض ثابتًا')[1].includes(c), c);

// الجوال: لا يتسع المحتوى عن الشاشة، وزر الشرح لا يغطي شريط التنقل
for (const d of ['g6/math', 'g8/math', 'g6/english', 'g8/english']) {
  const s = read(d + '/style.css');
  assert(s.includes('grid-template-columns:30px minmax(0,1fr)') && s.includes('.casefile{overflow-x:clip}'), d);
}
assert(/@media\(max-width:420px\)\{\.g3-step td/.test(read('g3/shared/g3.css')), 'جدول المنازل');
assert(/addEventListener\('resize',lift\)/.test(read('tour.js')), 'زر شرح الموقع');
assert(/input\[type=range\]\{accent-color:var\(--pri/.test(read('assets/comfort.css')), 'لون شريط الاختيار');

// روابط الأساسيات المباشرة تجد الدرس في الأساسيات أيضًا، ولا متغيّر غير معرّف
for (const g of ['g1', 'g2']) {
  const s = read(g + '/shared/early.js'), link = s.slice(s.indexOf('function openLinked'), s.indexOf("addEventListener('hashchange'"));
  assert(link.includes('lessonById.get(id)'), g + ' رابط الأساسيات');
  if (/merged\[/.test(link)) assert(/const [^;]*\bmerged\b/.test(s), g + ': merged غير معرّف');
  assert(s.includes("لم تبدأ بعد"), g + ' الصفر كلمة');
}

// نجوم الصفين الأول والثاني من أفضل نتيجة، كما في صفحة المادة
const L = require('../learner.js');
if (L && L.starsOf) { assert.deepStrictEqual([95, 80, 50, null].map(x => L.starsOf(true, x)), [3, 2, 1, 3]); assert.strictEqual(L.starsOf(false, 0), 0); }

// بطء الاتصال ليس «لم يُضف الأهل طلابًا»
const login = read('login.js');
assert(login.indexOf('الاتصال بطيء ولم تصل') > 0 && login.indexOf('الاتصال بطيء ولم تصل') < login.indexOf('لم يُضف الأهل طلابًا'), 'شاشة الاتصال البطيء');
// منع المتصفح للتشغيل التلقائي ليس ملف صوت ناقصًا
for (const g of ['g6', 'g8']) assert(read(g + '/english/audio.js').includes("e.name==='NotAllowedError'"), g + ' الصوت');
assert(read('g6/english/sections.js').includes('#/adv/olives') && !read('g6/english/sections.js').includes('#/adv/wedding'), 'قصة الصف السادس');
console.log('screens-mobile-dark: ok');

// الصفر العربي «٠» وحده يظهر كنقطة: عدّادات الطالب تكتبه كلمة
const grab = (d, f) => read(d + '/' + f);
for (const d of core.concat(['g3/shared'])) {
  const f = ['core.js', 'app.js'].find(f => fs.existsSync(path.join(ROOT, d, f))), s = grab(d, f);
  const h = s.slice(s.indexOf('function hdr()'), s.indexOf('function hdr()') + 900);
  assert(/صفر|zr\(/.test(h) && !/textContent=ar\(S\.(xp|streak|hearts)\)/.test(h), d + ' عدّادات الترويسة');
  assert(!/<b>'\+ar\(S\.(xp|streak|qs)\)/.test(s), d + ' صفحة إنجازاتي');
}
for (const g of ['g6', 'g8']) for (const f of ['math/app.js', 'english/sections.js']) assert(read(g + '/' + f).includes("String(n)==='0'?'صفر'"), g + '/' + f);
console.log('zero wording: ok');
