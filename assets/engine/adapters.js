/* محوّلا المحتوى إلى ContentSchema — P3 الخطوة 3 من خطة التوحيد (§2.3).
   العقد: assets/engine/CONTENT-SCHEMA.md. التحويل يوحّد الغلاف فقط
   (وحدة/درس/جزء/صفحات/مهارات)؛ حمولة الدرس تمرّ كما هي وبمرجعها نفسه،
   والمعرّفات لا تتغيّر حرفيًا لأن مفاتيح التقدّم مبنية عليها.
   لا يُعدَّل أي كائن مصدر. يُحمَّل في المتصفح (window.ADAPTERS)
   وفي اختبارات Node (module.exports) — بلا أي اعتماد على DOM.
   الاختبارات: tests/engine-adapters.cjs */
(function () {
  'use strict';

  /* أقسام العربية بترتيبها القانوني وأسمائها المعروضة (g7/math/explore.js:14). */
  const SECTIONS = [
    ['read', 'القِراءَة'], ['poem', 'النَّصُّ الشِّعْرِيّ'], ['grammar', 'القَواعِد'],
    ['balagha', 'البَلاغَة'], ['imla', 'الإِمْلاء'], ['khatt', 'الخَطّ'], ['taabir', 'التَّعْبير']
  ];

  /* رقم الصفحة المطبوع: صفحات الجزء الثاني في UNITS مرمّزة +1000
     (pg:1005 = صفحة 5 من الجزء الثاني؛ فكّ الترميز في g7/math/les.js:17-20).
     يقبل رقمًا أو نصًّا رقميًا (أرقام غربية أو عربية مشرقية)؛ أي قيمة أخرى
     (مثل مدى «4–8») تمرّ كما هي، وغياب الصفحة يعيد undefined. */
  function printedPage(pg) {
    if (pg == null) return undefined;
    let n = pg;
    if (typeof pg === 'string') {
      const digits = pg.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      if (!/^\d+$/.test(digits)) return pg;
      n = +digits;
    }
    if (typeof n !== 'number' || !isFinite(n)) return pg;
    return n >= 1000 ? n - 1000 : n;
  }

  /* نسخة سطحية من الحمولة دون الحقول المستبدَلة بالغلاف. */
  function payload(obj, skip) {
    const out = {};
    for (const k of Object.keys(obj)) if (!skip.includes(k)) out[k] = obj[k];
    return out;
  }

  function checkSubject(subject, who) {
    if (!subject || subject.grade == null || !subject.id)
      throw new TypeError(who + ': subject {grade, id, title} is required (from CFG/manifest)');
    return { grade: subject.grade, id: subject.id, title: subject.title };
  }

  /* درس بصيغة les[] (رياضيات/علوم/عربي سابع): t→title، pg→pages مفكوكة الترميز.
     لا مهارات معرّفة في هذا الشكل — مولّدات الأسئلة في gen[] حمولة تمرّ كما هي.
     تنبيه: img[] (صور صفحات الكتاب) تبقى مرمّزة +1000 في الجزء الثاني كما هي
     في المصدر؛ المحرك يفكّها بجزء الوحدة كما يفعل les.js اليوم (PGL). */
  function unitsLesson(l) {
    const out = { id: l.id, title: l.t };
    const pages = printedPage(l.pg);
    if (pages !== undefined) out.pages = pages;
    out.skills = [];
    return Object.assign(out, payload(l, ['id', 't', 'pg', 'title', 'pages', 'skills']));
  }

  /* درس قسم عربي (sec{} في عربي 6 و8): المعرّف unitId:section كما هو مفتاح
     التقدّم اليوم (explore.js:16)، والعنوان اسم القسم المعروض؛ عنوان النص نفسه
     يبقى في الحمولة (t)، وحقل section يصرّح بالقسم دون تحليل المعرّف. */
  function sectionLesson(unitId, key, name, sec) {
    const out = { id: unitId + ':' + key, title: name, section: key };
    const pages = printedPage(sec.pg);
    if (pages !== undefined) out.pages = pages;
    out.skills = [];
    return Object.assign(out, payload(sec, ['id', 'pg', 'title', 'pages', 'skills', 'section']));
  }

  function unitsUnit(u) {
    let title, lessons;
    if (Array.isArray(u.les)) {
      title = u.t;
      lessons = u.les.map(unitsLesson);
    } else if (u.sec) {
      /* عنوان الوحدة من نص القراءة كما في explore.js:15. */
      const first = u.sec.read || Object.values(u.sec)[0];
      title = (first && first.t) || u.t || '';
      lessons = SECTIONS.filter(([k]) => u.sec[k])
        .map(([k, name]) => sectionLesson(u.id, k, name, u.sec[k]));
    } else {
      title = u.t || '';
      lessons = [];
    }
    const out = { id: u.id, title, part: u.part, lessons };
    /* حقول وحدة إضافية (n، listen في العربية) حمولة تمرّ كما هي. */
    return Object.assign(out, payload(u, ['id', 't', 'part', 'les', 'sec', 'title', 'lessons']));
  }

  /* UNITS (بيانات سابع وأخواتها) ← ContentSchema.
     subject من CFG/البيان لأن UNITS لا تحمل هوية المادة. */
  function fromUNITS(units, subject) {
    if (!Array.isArray(units)) throw new TypeError('fromUNITS: units array (window.UNITS) is required');
    return { subject: checkSubject(subject, 'fromUNITS'), units: units.map(unitsUnit) };
  }

  function currLesson(l, content) {
    const skills = Array.isArray(l.skills) ? l.skills : null;
    const out = { id: l.id, title: l.title };
    if (l.page != null) out.pages = l.page; /* صفحات CURR مطبوعة أصلًا، لا ترميز */
    out.skills = skills ? skills.map(s => s.id) : [];
    /* نصوص المهارات وحالة توثيقها لا تضيع: تبقى كاملة في skillDefs. */
    if (skills) out.skillDefs = skills;
    Object.assign(out, payload(l, ['id', 'title', 'page', 'skills', 'pages', 'skillDefs', 'content']));
    if (content && content[l.id]) out.content = content[l.id];
    return out;
  }

  /* CURR.semesters (بيانات ثامن) ← ContentSchema.
     الفصول تُسطَّح إلى وحدات: part وsemester كلاهما من رقم الفصل اليوم،
     لكنهما حقلان منفصلان في العقد (الجزء تقسيم كتاب، والفصل تقسيم زمني).
     prerequisites ← basics، وdiagnostic_order يمرّ كما هو، وnotes/sources
     لا بيت لهما في العقد بعد فيُحفظان كما هما بدل أن يضيعا بصمت.
     content اختياري: خريطة window.CONTENT فيلتحق الشرح بالدرس/الأساس بمعرّفه. */
  function fromCURR(curr, subject, content) {
    if (!curr || !Array.isArray(curr.semesters))
      throw new TypeError('fromCURR: curr with semesters[] (window.CURR) is required');
    const subj = checkSubject(subject, 'fromCURR');
    if (!subj.title) subj.title = curr.title;
    const units = [];
    curr.semesters.forEach((sem, i) => {
      const n = parseInt(String(sem.id || '').replace(/\D/g, ''), 10) || i + 1;
      for (const u of sem.units || []) {
        const out = {
          id: u.id, title: u.title, part: n, semester: n,
          lessons: (u.lessons || []).map(l => currLesson(l, content))
        };
        /* misconceptions وunit_objectives_verified حمولة وحدة تمرّ كما هي. */
        units.push(Object.assign(out, payload(u, ['id', 'title', 'lessons', 'part', 'semester'])));
      }
    });
    const out = { subject: subj, units };
    if (Array.isArray(curr.prerequisites)) {
      out.basics = curr.prerequisites.map(p => {
        const copy = Object.assign({}, p);
        if (content && content[p.id]) copy.content = content[p.id];
        return copy;
      });
    }
    if (curr.diagnostic_order) out.diagnostic_order = curr.diagnostic_order;
    if (curr.notes) out.notes = curr.notes;
    if (curr.sources) out.sources = curr.sources;
    return out;
  }

  const ADAPTERS = { fromUNITS, fromCURR, printedPage, SECTIONS };
  if (typeof window !== 'undefined') window.ADAPTERS = ADAPTERS;
  if (typeof module !== 'undefined' && module.exports) module.exports = ADAPTERS;
})();
