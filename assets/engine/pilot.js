/* عيّنة الصفوف الرابع والخامس والسابع على المحرك المشترك — P3 الخطوة 5 وP4-1 وP4-2.
   --------------------------------------------------------------------------
   يُحمَّل بعد explore.js في مواد الرابع والخامس والسابع (وسم واحد في index.html،
   خارج علامتي seo-guard/seo-intro فلا يمسّه مولّد tools/seo-pages.cjs).
   بلا علامة ?engine=2 يعود فورًا: سلوك الصفحة كما هو حرفيًا.
   للزائر بلا جلسة لا يعمل أصلًا: حارس SEO يحوّل وسمه إلى text/plain
   ككل سكربتات التطبيق، فلا تتسرّب العيّنة إلى صفحة التعريف.

   مع العلامة (طالب مسجّل فقط):
     1) يستولي فورًا على جدول مسارات المحرك القديم (APP.R) بصفحة انتظار،
        حتى لا يرسم core.js اللوحة القديمة عند DOMContentLoaded أو
        hashchange أثناء تحميل أصول المحرك.
     2) يحمّل tokens.css ثم components.css ثم engine.css (الترتيب الموثّق
        في engine.css)، ثم adapters.js ثم engine.js، ويجلب manifest.json
        الخاص بالمادة (مخزَّن في قائمة F لعامل الخدمة، فيعمل دون اتصال).
     3) يحوّل window.UNITS عبر ADAPTERS.fromUNITS، وينشئ المحرك ببيان
        المادة (preset: core — سلّم XP جيل core ‏100×1.25 وقلوب التصفير
        اليومي كما هما)، ثم يوجّه كل مسار قديم إلى engine.render،
        فيبقى هيكل الصفحة (الترويسة/التنقّل/بطاقة الحفظ دون اتصال التي
        يضيفها core.js في الرئيسية) كما هو، والمحتوى من المحرك الجديد.

   سلامة التقدّم: مفتاح التقدّم نفسه (manifest.progressKey = CFG.key،
   يُتحقَّق منه قبل الإقلاع وإلا يُبنى بيان احتياطي من CFG). المحرك يقرأ
   الشكلين ويكتب الشكل الأصلي مع مرآة xp=points (engine.js الخطوة 4)،
   فإطفاء العلامة يعيد المحرك القديم إلى تقدّم سليم كما كان. لا يستدعي
   هذا الملف APP.save؛ أنشطة المحرك القديم تستدعيه بعد أن تُقرأ APP.S من
   المخزن (toLegacy)، ثمّ يعيد المحرك المشترك قراءة المخزن قبل مساره
   التالي (toEngine)، فلا يكتب أحدهما حالة بالية فوق الآخر.

   أنشطة المحرك القديم (المختبر، المغامرات، مسارات std.js، التقرير، الإنجازات،
   وإضافات صفحة الدرس) تعمل كما هي فوق المحرك المشترك بحالة واحدة (LEGACY و
   legacyExtras أدناه، assets/engine/PARITY-G457.md §3).
     - مفاتيح التقدّم كمفاتيح المحرك القديم حرفيًا (quizMeta أدناه):
       الدرس بمعرّفه، T:<unit>، b:<id>، lab:<id>، adv:review، وسجلّ
       log{t,k,n,pc} بحدّ ٢٠٠ (engine.js، جيل core).
     - الاختبار: اختيار ← «تحقّق» ← تغذية راجعة (الإجابة الصحيحة والشرح)
       ← «التالي»، ونهاية بحسب النتيجة مع «أعِد الأخطاء» (engine.js).
   الاختبارات: tests/engine-pilot.cjs، tests/engine-unify-g457.cjs، tests/engine-bridge.cjs. */
(function () {
  'use strict';

  /* ---------- أدوات نقية (تُختبر في Node) ---------- */
  const strip = s => String(s).replace(/[\u064B-\u0652\u0640]/g, '').trim();

  /* إنجازات جيل core.js حرفيًا (core.js:102) — تُحقن في بيان المحرك
     وقت الإنشاء؛ شروط منحها في checkAchievements أدناه. */
  const ACH = [
    { id: 'first', title: 'أوّل خطوة', desc: 'أنهِ أوّل تمرين' },
    { id: 'x100', title: 'مئة نقطة', desc: 'اجمع ١٠٠ نقطة' },
    { id: 'x1000', title: 'ألف نقطة', desc: 'اجمع ١٠٠٠ نقطة' },
    { id: 'st3', title: 'ثلاثة أيّام', desc: 'واظب ٣ أيّام' },
    { id: 'st7', title: 'أسبوع كامل', desc: 'واظب ٧ أيّام' },
    { id: 'p100', title: 'علامة كاملة', desc: 'أنهِ تمرينًا دون خطأ' },
    { id: 'u5', title: 'خمس محطّات', desc: 'أتقن ٥ أقسام' },
    { id: 'u20', title: 'عشرون محطّة', desc: 'أتقن ٢٠ قسمًا' },
    { id: 'lab', title: 'مجرّب', desc: 'جرّب ٣ أنشطة في المختبر' },
    { id: 'q200', title: 'مثابر', desc: 'أجب عن ٢٠٠ سؤال' }
  ];

  /* خلط خيارات الأسئلة كما يفعل quiz() في core.js: الإجابة الصحيحة
     تأتي أولًا في مولّدات les.js/mgen.js (a=0) ما لم تحمل keep. */
  function shuffleOpts(qs, shuffle) {
    return (qs || []).map(q => {
      if (!q || q.keep || !Array.isArray(q.o)) return q;
      const opts = shuffle(q.o.map((t, i) => ({ t, ok: i === q.a })));
      return Object.assign({}, q, {
        o: opts.map(x => x.t),
        a: opts.findIndex(x => x.ok)
      });
    });
  }

  /* الأساسيّات كما في les.js (معجم المفاهيم + خلاصة الفصل)، مبنية من
     UNITS الخام: المعجم مصطلحات فريدة، والخلاصة تُرسم مجمّعة عبر
     renderLessonExtra فلا تحمل pts مسطّحة هنا. */
  function buildBasics(units) {
    const seen = {}, terms = [];
    (units || []).forEach(u => (u.les || []).forEach(l =>
      (l.terms || []).forEach(t => {
        const k = strip(t[0]);
        if (!seen[k]) { seen[k] = 1; terms.push(t); }
      })));
    return [
      { id: 'glossary', title: 'معجم المفاهيم', skills: [], terms },
      { id: 'ideas', title: 'خلاصة الفصل', skills: [], pts: [] }
    ];
  }

  /* إضافات درس خاصة بالمادة ما زالت إضافات محرك قديم (P4-1):
     تُسمّى في بطاقة توضيح بدل أن تضيع بصمت عند الترحيل. */
  function lessonExtraNames(env, lessonId, labItems) {
    const names = [];
    if (env.lessonVisualsTypes && env.lessonVisualsTypes[lessonId])
      names.push('مشاهد «جرّب بنفسك» التفاعلية');
    if (env.arx) names.push('تدريبات الدرس التفاعلية');
    if (env.enTasks) names.push('مهام الاستماع والكتابة');
    if ((labItems || []).some(it => it.k === 'sim' &&
        (it.les || []).includes(lessonId)))
      names.push('محاكاة المختبر المرتبطة بالدرس');
    return names;
  }

  /* بيان احتياطي من CFG إن تعذّر جلب manifest.json أو خالف CFG:
     مفتاح التقدّم من CFG دائمًا (هو السلطة)، وبادئة الكاش ap+'-'
     كما هي في مواد رابع وخامس وسابع (g4math-/g5math-/g7math-
     وأخواتها). hasAudio: ملفات صوت موجودة فعلًا ولو CFG.audio
     خطأ (نطق إنجليزي رابع وخامس وسابع) — features تصف ما هو
     موجود. heroImage: لوحة رابع القديمة بلا صورة حديقة؛ بطلها
     صورة زيتون الاكتشاف (img/zaytoun-discovery-v2.webp بأبعاد
     148×148 كما في explore.js) فالاحتياطي يطابق بيان رابع،
     وخامس وسابع يبقيان على صورة الحديقة. */
  function fallbackManifest(cfg, hasAudio) {
    const features = ['lab', 'adventures', 'basics'];
    if (cfg.audio || hasAudio) features.push('audio');
    return {
      grade: cfg.grade, subject: cfg.subject, title: cfg.title,
      progressKey: cfg.key, swPrefix: (cfg.ap || '') + '-',
      parts: true, features,
      theme: { part1: 'green', part2: 'gold' },
      heroImage: cfg.grade === 4 ? {
        src: 'img/zaytoun-discovery-v2.webp', alt: '',
        width: 148, height: 148
      } : {
        src: '../../g8/math/img/zaytoun-garden-v2.webp',
        alt: 'زيتون في قرية بين أشجار الزيتون ومسارات الاكتشاف',
        width: 1536, height: 1024
      },
      preset: 'core', ap: cfg.ap
    };
  }

  /* أيّ محرك يرسم المادة: ?engine=1 المحرك القديم (core.js)، ?engine=2
     المحرك المشترك، وبلا علامة DEFAULT_ENGINE. الافتراضي ما زال ١ لأن
     تكافؤ الميزات لم يكتمل (assets/engine/PARITY-G457.md)؛ قلبه إلى ٢
     سطر واحد هنا، و?engine=1 يبقى مخرج طوارئ لإصدار واحد بعده. */
  const DEFAULT_ENGINE = 1;
  function engineChoice(search, def) {
    const v = new URLSearchParams(search || '').get('engine');
    if (v === '1') return 1;
    if (v === '2') return 2;
    return def === 2 ? 2 : 1;
  }

  const PILOT = { ACH, DEFAULT_ENGINE, engineChoice, shuffleOpts, buildBasics,
    fallbackManifest, lessonExtraNames };
  if (typeof module !== 'undefined' && module.exports) module.exports = PILOT;
  if (typeof window !== 'undefined') window.ENGINE_PILOT = PILOT;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (engineChoice(location.search, DEFAULT_ENGINE) !== 2) return;

  const A = window.APP, C = window.CFG, U = window.UNITS;
  /* بلا APP/CFG/UNITS لا إقلاع: إما زائر نُزعت سكربتاته، أو صفحة ليست
     مادة عيّنة — في الحالين لا نلمس شيئًا. */
  if (!A || !C || !Array.isArray(U) || !A.R) return;

  const R = A.R;
  const oldRoutes = Object.assign({}, R);
  const ROUTES = ['home', 'unit', 'u', 'lesson', 'practice', 'quiz', 'test',
    'basics', 'b', 'play', 'adv', 'lab', 'l', 'ach', 'report',
    'review', 'daily', 'diag', 'game',
    /* مسارات std.js الفرعية في رابع (إملاء/قرية/سماء): بلا استيلاء
       عليها يكتب اختبارها القديم فوق تقدّم المحرك برابط مباشر. */ 
    'imla', 'vq', 'sq'];
  const loading = () => '<p class="mut">جارٍ تحميل المحرك الجديد…</p>';
  /* الاستيلاء الفوري: لا لوحة قديمة تومض. تُحفظ دوالّ after_* القديمة في oldAfter
     ولا تعمل إلّا بعد رسم مسارها القديم (after_report مثلًا يربط #csv). */
  const oldAfter = {};
  Object.keys(R).forEach(k => { if (k.indexOf('after_') === 0) { oldAfter[k.slice(6)] = R[k]; delete R[k]; } });
  /* مسارات أنشطة المحرك القديم التي تعمل كما هي فوق المحرك المشترك بحالة واحدة:
     عنصر المختبر (l)، ألعاب المغامرات (adv)، مسارات std.js في رابع (imla/vq/sq)،
     واختبار المحرك القديم نفسه (#/quiz بلا معرّف؛ اختبار المحرك المشترك #/quiz/<id>).
     قبل النشاط يحفظ المحرك المشترك حالته ويقرأ APP.S من المخزن، وبعده يعيد
     المحرك قراءة المخزن (engine.reload) قبل أن يرسم أو يحفظ. */
  /* تقرير الأهل (report) والإنجازات (ach) كذلك: تقرير المحرك القديم أكمل (التوصية، نشاط
     سبعة أيّام، ما يحتاج مراجعة، جدول كلّ درس، الطباعة والمشاركة). */
  const LEGACY = ['l', 'adv', 'imla', 'vq', 'sq', 'report', 'ach'];
  ROUTES.forEach(r => { R[r] = loading; });

  const ENGINE_BASE = '../../assets/engine/';
  [['tokens.css', 'engine1'], ['components.css', 'engine1'], ['engine.css', 'eu1hb1']].forEach(([f, v]) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = ENGINE_BASE + f + '?v=' + v;
    document.head.appendChild(l);
  });
  const loadScript = src => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(src));
    document.head.appendChild(s);
  });
  const hasAudio = !!(window.AR_AUDIO || window.EN_AUDIO);
  const manifestP = fetch('manifest.json')
    .then(r => { if (!r.ok) throw new Error('manifest.json ' + r.status); return r.json(); })
    .then(m => (m && m.progressKey === C.key && m.grade === C.grade &&
      m.subject === C.subject) ? m : fallbackManifest(C, hasAudio))
    .catch(() => fallbackManifest(C, hasAudio));

  loadScript(ENGINE_BASE + 'adapters.js?v=engine1')
    .then(() => loadScript(ENGINE_BASE + 'engine.js?v=eu1dc1br1hb1pg2'))
    .then(() => manifestP)
    .then(boot)
    .catch(fail);

  function fail() {
    const off = location.pathname + '?engine=1' + location.hash;
    const card = () => '<div class="card empty"><h2>تعذّر تحميل المحرك الجديد</h2>' +
      '<p class="mut">تحقّق من الاتصال ثم أعد المحاولة، أو ارجع إلى المحرك الحالي.</p>' +
      '<p><a class="btn" href="' + off + '">المحرك الحالي</a></p></div>';
    ROUTES.forEach(r => { R[r] = card; });
    if (A.render) A.render();
  }

  function boot(manifest) {
    const content = window.ADAPTERS.fromUNITS(U,
      { grade: C.grade, id: C.subject, title: C.title });
    content.basics = buildBasics(U);
    const rawLesson = {}, rawUnit = {};
    U.forEach(u => {
      rawUnit[u.id] = u;
      (u.les || []).forEach(l => { rawLesson[l.id] = l; });
    });
    const lessonIds = Object.keys(rawLesson);
    const gen = A.gen || {};
    const shuffle = A.shuffle || (a => a.slice());

    function unitPool(u) {
      let q = [];
      (u.les || []).forEach(l => { q = q.concat(gen.lesQs(l).slice(0, 4)); });
      return shuffle(q).slice(0, 12); /* كما R.test في les.js */
    }
    function reviewPool(api) {
      const done = api.state.done || {};
      const weak = lessonIds.filter(id => (done[id] || 0) < 70);
      let q = [];
      if (weak.length) weak.forEach(id => { q = q.concat(gen.lesQs(rawLesson[id]).slice(0, 3)); });
      else lessonIds.forEach(id => { q = q.concat(gen.lesQs(rawLesson[id]).slice(0, 2)); });
      return shuffle(q).slice(0, 10); /* كما مراجعة المغامرات في les.js */
    }
    function questionsFor(id, mode, api) {
      if (!gen.lesQs) return null;
      let qs = null;
      if (id === 'glossary') {
        const terms = content.basics[0].terms;
        qs = shuffle(terms.slice()).slice(0, 10).map(t => ({
          q: 'أيّ مفهوم يدلّ عليه التّعريف الآتي؟<br>' + A.esc(t[1]),
          o: [t[0]].concat(shuffle(terms.map(x => x[0])
            .filter(x => strip(x) !== strip(t[0]))).slice(0, 3)),
          a: 0
        })).filter(q => q.o.length >= 3);
      } else if (id === 'ideas') {
        qs = shuffle(lessonIds.flatMap(lid => gen.factQs(rawLesson[lid], 1))).slice(0, 10);
      } else if (rawLesson[id]) {
        const l = rawLesson[id];
        /* الورشة (les.js R.l): مسائل مولّدة جديدة إن كان للدرس مولّدات،
           وإلا أسئلة الدرس. اختبار الدرس lesQs(l, 1) كما R.after_u: mark
           يقدّم في المحاولة التالية من الجلسة أسئلة كتاب لم تظهر. */
        if (mode === 'practice')
          qs = shuffle(gen.numQs && gen.NUM && (gen.NUM[id] || []).length
            ? gen.numQs(l, 10) : gen.lesQs(l));
        else qs = gen.lesQs(l, mode === 'quiz' ? 1 : 0);
      } else if (rawUnit[id]) {
        qs = unitPool(rawUnit[id]);
      } else if (mode === 'review' || mode === 'daily' || !id) {
        qs = reviewPool(api);
      }
      return qs && qs.length ? shuffleOpts(qs, shuffle) : null;
    }

    /* مفاتيح done{} كما يكتبها المحرك القديم، فيقرأ المحركان التقدّم نفسه:
       الدرس بمعرّفه، اختبار الوحدة T:<unit> (les.js R.test)، الأساسيات
       b:<id> (R.after_b)، الورشة lab:<id> مع seen['lab:<id>'] (R.l)،
       والمراجعة adv:review (R.adv). تدريب وحدة لا يغيّر إتقانًا. */
    function quizMeta(id, mode, args, eng) {
      const l = rawLesson[id], u = rawUnit[id];
      if (l && mode === 'practice') {
        eng.state.seen['lab:' + id] = 1;
        return { key: 'lab:' + id, title: 'الورشة: ' + l.t, back: '#/lab' };
      }
      if (l) return { key: id, title: l.t, back: '#/lesson/' + id };
      if (u && mode === 'practice') return { key: '', title: 'تدريب: ' + u.t, back: '#/unit/' + id };
      if (u) return { key: 'T:' + id, title: 'اختبار الوحدة: ' + u.t, back: '#/home/' + (u.part || 1) };
      if (id === 'glossary' || id === 'ideas')
        return { key: 'b:' + id, title: 'الأساسيّات', back: '#/basics/' + id };
      return { key: 'adv:review', title: 'مراجعة ذكيّة', back: '#/play' };
    }
    /* صفحات الدرس المصوّرة من الكتاب (les.js R.u) — مسارات bookimg خاصة بالمادة. */
    function bookPagesHtml(raw) {
      if (!raw || !(raw.img || []).length || !A.bookPage) return '';
      const pg = p => A.bookPage(raw, p);
      return '<div class="card"><div class="row" style="justify-content:space-between">' +
        '<b>صفحات الدرس من كتاب الطالب</b><span class="tag">ص ' +
        pg(raw.img[0] + '–' + raw.img[raw.img.length - 1]) + '</span></div>' +
        '<p class="mut small">اضغط على الصفحة لتكبيرها.</p><div class="bookrow">' +
        raw.img.map(p => '<figure class="book"><a href="bookimg/p' + A.esc(p) +
          '.webp" target="_blank" rel="noopener"><img src="bookimg/p' + A.esc(p) +
          '.webp" alt="صفحة ' + pg(p) + ' من كتاب الطالب" loading="lazy" decoding="async"></a>' +
          '<figcaption>كتاب الطالب ص ' + pg(p) + '</figcaption></figure>').join('') +
        '</div></div>';
    }

    let api = null, granting = false;
    /* حارس core.js يحسب الزيادة ممّا في A.S: حين تأتي حالته من المحرك المشترك أو من المخزن نخبره، فلا تُحسب النقاط مرّتين. */
    const rebaseShell = raw => {
      if (window.PROFILES && window.PROFILES.rebase) window.PROFILES.rebase(C.key, raw, api && api.writer);
    };
    function syncShell() {
      if (!api) return;
      A.S.xp = api.state.points;
      A.S.done = api.state.done;
      A.S.hearts = api.state.hearts;
      A.S.streak = api.state.streak;
      A.S.qs = api.state.qs;
      A.S.ok = api.state.ok;
      A.S.ach = Object.keys(api.state.ach || {});
      rebaseShell(JSON.stringify(A.S));
      if (A.hdr) A.hdr();
    }
    function checkAchievements() {
      if (!api || granting) return;
      const s = api.state;
      const mastered = lessonIds.filter(id => (s.done[id] || 0) >= 70).length;
      const tests = {
        first: s.log.length > 0,
        x100: s.points >= 100,
        x1000: s.points >= 1000,
        st3: s.streak >= 3,
        st7: s.streak >= 7,
        p100: s.log.some(l => l.pc === 100),
        u5: mastered >= 5,
        u20: mastered >= 20,
        lab: Object.keys(s.seen || {}).filter(k => k.indexOf('lab:') === 0).length >= 3,
        q200: s.qs >= 200
      };
      granting = true;
      try {
        ACH.forEach(a => {
          if (tests[a.id] && api.grantAch(a.id) && A.toast)
            A.toast('إنجاز جديد: ' + a.title);
        });
      } finally { granting = false; }
    }

    api = window.ENGINE.createEngine({
      manifest: Object.assign({}, manifest, { achievements: ACH,
        endImages: { good: 'img/zaytoun-celebrate.webp', retry: 'img/zaytoun-encourage.webp' } }),
      content,
      /* أسئلة les.js تحمل HTML موثوقًا من بيانات المنهاج نفسها
         (كما يعرضها quiz() في core.js) — بلا هذا تُهرَّب مرتين. */
      trustContentHtml: true,
      hooks: {
        questionsFor,
        quizMeta,
        formatText: (l, s) => A.bookText && rawLesson[l.id] ? A.bookText(rawLesson[l.id], s) : s,
        pageLabel: (l, p) => A.bookPage && rawLesson[l.id] ? A.bookPage(rawLesson[l.id], p) : p,
        sayHtml: id => A.say ? A.say(id) : '',
        /* صوت قواعد العربية المسجّل لكل فكرة، بمفاتيح les.js نفسها. */
        pointExtra: (l, i) => C.subject === 'arabic' && A.say
          ? A.say('g' + C.grade + 'ar-' + l.id + '-gr-' + i) : '',
        renderLab(id) {
          if (!id) return oldRoutes.lab ? oldRoutes.lab() : '';
          const l = rawLesson[id];
          if (!l) {
            /* عنصر مختبر: يفتح بمسار المحرك القديم #/l/<id> بحالة مشتركة. */
            queueMicrotask(() => location.replace('#/l/' + encodeURIComponent(id)));
            return loading();
          }
          return '<div class="card empty"><h2>الورشة: ' +
            A.esc(l ? l.t : id) + '</h2>' +
            '<p class="mut">تدريب متجدّد على هذا الدرس بمشغّل المحرك الجديد.</p>' +
            '<p><a class="btn" href="#/practice/' + A.esc(id) + '">ابدأ التدريب</a> ' +
            '<a class="btn alt" href="#/lab">الورشة</a></p></div>';
        },
        renderAdventure(id) {
          if (!id || id === 'all' || rawUnit[id])
            return oldRoutes.play ? oldRoutes.play(id) : '';
          /* لعبة: تفتح بمسار المحرك القديم #/adv/<id> بحالة مشتركة. */
          queueMicrotask(() => location.replace('#/adv/' + encodeURIComponent(id)));
          return loading();
        },
        renderLessonExtra(l) {
          if (!l) return '';
          if (l.id !== 'ideas') {
            return bookPagesHtml(rawLesson[l.id]) + legacyExtras(l.id);
          }
          return U.map(u => '<div class="card"><b>' + A.esc(u.t) + '</b>' +
            (u.les || []).map(x => '<p style="margin:.6em 0 .2em">' +
              '<a href="#/lesson/' + A.esc(x.id) + '">' + A.esc(x.t) + '</a></p>' +
              '<ul class="pts">' + (x.pts || []).map(p =>
                '<li>' + A.esc(p) + '</li>').join('') + '</ul>').join('') +
            '</div>').join('');
        },
        onSave() { syncShell(); checkAchievements(); }
      }
    });

    /* كل مسار قديم يرسم عبر المحرك؛ core.js يبقى موزّعًا وهيكلًا
       (ترويسة/تبويبات/بطاقة حفظ دون اتصال/هدف تالٍ) كما هو. */
    const LABELS = {
      home: 'رحلتي', unit: 'دروس الوحدة', lesson: 'الدرس',
      practice: 'تدريب', quiz: 'اختبار', basics: 'الأساسيّات',
      play: 'المغامرات', adv: 'المغامرات', lab: 'المختبر',
      ach: 'إنجازاتي', report: 'تقرير التعلّم',
      review: 'مراجعة', daily: 'تحدّي اليوم'
    };
    let legacyOn = false, lastLegacy = '', extraLesson = null, inOld = 0;
    const readStore = () => window.PROFILES && window.PROFILES.readProgress
      ? window.PROFILES.readProgress(C.key) : localStorage.getItem(C.key);
    function toLegacy() {
      if (legacyOn) return true;
      api.save();
      let fresh = null;
      try { fresh = JSON.parse(readStore() || 'null'); } catch (e) { fresh = null; }
      if (!fresh || typeof fresh !== 'object') return false;
      /* الكائنات الفرعيّة تُملأ في مكانها: إضافات مثل std.js تحفظ مرجعًا ثابتًا
         (const ST=S.std)، فاستبدالها يقطع كتاباتها عن المخزن. ما يشاركه syncShell
         مع حالة المحرك (done) يُستبدل ولا يُعدَّل، حتى لا تتغيّر حالة المحرك من هنا. */
      const plain = v => v && typeof v === 'object' && !Array.isArray(v);
      Object.keys(fresh).forEach(k => {
        if (plain(A.S[k]) && plain(fresh[k]) && A.S[k] !== api.state[k]) {
          Object.keys(A.S[k]).forEach(x => { delete A.S[k][x]; });
          Object.assign(A.S[k], fresh[k]);
        } else A.S[k] = fresh[k];
      });
      rebaseShell(JSON.stringify(A.S));
      legacyOn = true;
      return true;
    }
    function toEngine() {
      if (!legacyOn) return;
      legacyOn = false;
      api.reload();
      syncShell();
      checkAchievements();
    }
    /* إضافات صفحة الدرس (مشاهد «جرّب بنفسك»، تدريبات arx، مهام entask، روابط
       المختبر من std.js) تُدرج كلّها قبل زرّ #go في صفحة الدرس القديمة: نرسم تلك
       الصفحة بحالة مشتركة ونأخذ ما بين آخر محتوى الدرس (.split أو صفحات الكتاب)
       وزرّ #go، ثمّ يربطها after_u القديم بعد الرسم. */
    function legacyExtras(id) {
      if (!oldRoutes.u || typeof document === 'undefined' || !rawLesson[id] || !toLegacy()) return '';
      let h = '';
      inOld++;
      try { h = String(oldRoutes.u(id) || ''); } catch (e) { return ''; } finally { inOld--; }
      const t = document.createElement('template');
      t.innerHTML = h;
      const go = t.content.querySelector('#go');
      if (!go) return '';
      const out = [];
      for (let n = go.previousElementSibling; n &&
        !n.classList.contains('split') && !n.querySelector('.bookrow'); n = n.previousElementSibling)
        out.unshift(n.outerHTML);
      if (out.length) extraLesson = id;
      return out.join('');
    }
    ROUTES.forEach(r => {
      /* بعد رسم مسار قديم يعمل after_<r> القديم نفسه (ربط المحاكاة واللعبة
         والاختبار)، ولا يعمل بعد رسم المحرك المشترك. */
      R['after_' + r] = function (...a) {
        if (extraLesson && !lastLegacy) {
          const id = extraLesson; extraLesson = null;
          if (oldAfter.u) oldAfter.u(id);
        }
        if (lastLegacy === r && oldAfter[r]) return oldAfter[r](...a);
      };
      R[r] = function (...a) {
        /* مسار قديم يستدعي مسارًا آخر (R.l يعود إلى R.lab، وR.u إلى R.home): يبقى
           في المحرك القديم، فلا يعود المحرك المشترك إلى الرسم من داخله. */
        if (inOld && oldRoutes[r]) return oldRoutes[r](...a);
        /* إن تعذّرت قراءة المخزن لا يعمل المسار القديم على نسخة بالية: يرسم المحرك المشترك. */
        if (oldRoutes[r] && (LEGACY.includes(r) || (r === 'quiz' && !a.length)) && toLegacy()) {
          lastLegacy = r;
          inOld++;
          try { return oldRoutes[r](...a); } finally { inOld--; }
        }
        lastLegacy = '';
        toEngine();
        const out = api.render(location.hash);
        /* core.js يضبط العنوان والتبويب بعد عودة الدالة بخريطة قديمة
           لا تعرف مسارات المحرك — نصحّح بعده مباشرة. */
        queueMicrotask(() => {
          const lbl = document.querySelector('#page-label');
          if (lbl && LABELS[out.route.name]) lbl.textContent = LABELS[out.route.name];
          document.querySelectorAll('.tabs a[data-t]').forEach(a =>
            a.classList.toggle('on', a.dataset.t === out.tab));
        });
        /* أنماط المحرك المشترك محصورة في .eng، فلا تمسّ رأس الصفحة وقائمتها ولا صفحات المحرك القديم. */
        return '<div class="eng">' + out.html + '</div>';
      };
    });

    /* ربط نقرات/بحث المحرك (نظير mount في engine.js، لكن إعادة الرسم
       عبر APP.render حتى يبقى موزّع core.js هو الطريق الوحيد). */
    document.addEventListener('click', e => {
      /* اختيار ← تحقّق ← تغذية راجعة ← التالي (engine.js handleQuizClick)؛
         إعادة الرسم عبر A.render حتى يبقى موزّع core.js الطريق الوحيد. */
      if (window.ENGINE.handleQuizClick(api, e, () => A.render(),
        document.querySelector('#app') || document)) return;
      if (e.target.closest('[data-eng-csv]')) {
        const blob = new Blob(['\ufeff' + window.ENGINE.csvOf(api.reportRows())],
          { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'report-' + (manifest.ap || C.ap || 'subject') + '.csv';
        a.click();
        URL.revokeObjectURL(a.href);
      }
    });
    document.addEventListener('input', e => {
      if (!e.target.matches || !e.target.matches('[data-eng-search]')) return;
      const q = e.target.value.trim();
      let visible = 0;
      document.querySelectorAll('#app [data-search]').forEach(card => {
        const show = !q || card.dataset.search.includes(q);
        card.hidden = !show;
        if (show) visible++;
      });
      const empty = document.querySelector('#app [data-eng-empty]');
      if (empty) empty.hidden = visible > 0;
    });

    /* مقبض للاختبارات والتشخيص فقط (tests/engine-unify-g457.cjs). */
    PILOT.api = api;
    syncShell();
    A.render();
  }
})();
