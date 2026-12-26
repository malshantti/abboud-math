/* سجلّ المتعلّم (bustan_journal_v1) وكاشف إكمال الدروس.
   العقد المشترك مع فريق المزامنة:
   {version:1, days:{"YYYY-MM-DD":{"<جهاز>":{stars,lessons,answers,subjects:[]}}}, events:[{t,dev,type,subject,lesson,score,stars}], last:{subject,lesson,href,t}}
   - كل جهاز يكتب خانته فقط days[اليوم][جهازه]. المجاميع = جمع كل الأجهزة. events: أحدث ٣٠٠ حسب t.
   - السلسلة: أيام محلية متتالية تنتهي اليوم أو أمس، مجموع دروسها عبر الأجهزة > ٠.
   - معرّف الجهاز bustan_device_v1 في localStorage (ليس لكل طفل ولا يُزامَن).
   الكاشف لا يعتمد على المحرّك: يقارن ملخّص المادة الحالية (learner.js) بآخر لقطة في sessionStorage عند التحميل،
   وhashchange، وvisibilitychange، وبعد كل حفظ عبر PROFILES.writer (الحدث bustan:progress-saved). وتستطيع المحرّكات إطلاق
   الحدث الصريح bustan:learn {type,subject,lesson,score,stars}. لا يُحسب الإكمال مرتين: إكمال للمادة والدرس نفسيهما من هذا الجهاز خلال
   عشر دقائق يُتجاهل، والكاشف لا يسجّل درسًا سجّل السجلّ إكماله من أي جهاز.
   ما تكتبه PROFILES.restore (سحب المزامنة، استعادة نسخة) أو تبويب آخر ليس عملًا في هذا التبويب: يُؤخذ لقطةً دون تسجيل. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.JOURNAL = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const KEY = 'bustan_journal_v1', DEVICE = 'bustan_device_v1', CAP = 300, DEDUPE_MS = 10 * 60e3;
  const TYPES = ['lesson_complete', 'quiz_result', 'lesson_open'];
  const pad = n => (n < 10 ? '0' : '') + n;
  const dayOf = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const prevDay = s => { const [y, m, d] = s.split('-').map(Number); return dayOf(new Date(y, m - 1, d - 1, 12).getTime()); };
  const int = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  const blank = () => ({ version: 1, days: {}, events: [], last: null });

  /* قراءة متسامحة: أي حقل تالف يُسقط وحده، وتبقى الحقول الإضافية كما هي (للتوافق مع إصدار لاحق). */
  function normalize(raw) {
    let j = raw;
    if (typeof raw === 'string') { try { j = JSON.parse(raw); } catch (e) { j = null; } }
    j = obj(j);
    if (!j) return blank();
    const out = Object.assign({}, j, { version: 1, days: {}, events: [], last: null });
    const days = obj(j.days) || {};
    for (const date of Object.keys(days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !obj(days[date])) continue;
      for (const dev of Object.keys(days[date])) {
        const c = obj(days[date][dev]); if (!c) continue;
        (out.days[date] = out.days[date] || {})[dev] = { stars: int(c.stars), lessons: int(c.lessons), answers: int(c.answers),
          subjects: Array.isArray(c.subjects) ? [...new Set(c.subjects.filter(s => typeof s === 'string'))] : [] };
      }
    }
    out.events = (Array.isArray(j.events) ? j.events : []).filter(e => obj(e) && Number.isFinite(+e.t) && typeof e.type === 'string')
      .map(e => ({ t: +e.t, dev: String(e.dev || ''), type: e.type, subject: String(e.subject || ''), lesson: e.lesson == null ? null : String(e.lesson),
        score: e.score == null || !Number.isFinite(+e.score) ? null : Math.max(0, Math.min(100, Math.round(+e.score))),
        stars: e.stars == null || !Number.isFinite(+e.stars) ? null : Math.max(0, Math.min(3, Math.round(+e.stars))) }))
      .sort((a, b) => a.t - b.t).slice(-CAP);
    const l = obj(j.last);
    if (l && typeof l.subject === 'string' && Number.isFinite(+l.t)) out.last = { subject: l.subject, lesson: l.lesson == null ? null : String(l.lesson), href: typeof l.href === 'string' ? l.href : '', t: +l.t };
    return out;
  }
  function counter(j, date, dev) {
    const day = j.days[date] || (j.days[date] = {});
    return day[dev] || (day[dev] = { stars: 0, lessons: 0, answers: 0, subjects: [] });
  }
  /* يضيف حدثًا. يعيد true إن أُضيف، وfalse إن كان مكرّرًا أو غير صالح. */
  function add(j, ev, dev, now) {
    if (!ev || !TYPES.includes(ev.type) || !ev.subject) return false;
    const t = Number.isFinite(+ev.t) ? +ev.t : now;
    const lesson = ev.lesson == null || ev.lesson === '' ? null : String(ev.lesson);
    /* النافذة التقريبية (عشر دقائق) للإكمال وحده؛ نتيجة اختبار أُعيد بعد دقائق حدث جديد، ولا يتكرّر إلا الحدث نفسه (t,dev,type,subject,lesson). */
    const near = ev.type === 'lesson_complete' ? e => Math.abs(e.t - t) < DEDUPE_MS : e => e.t === t;
    if (j.events.some(e => e.dev === dev && e.type === ev.type && e.subject === ev.subject && e.lesson === lesson && near(e))) return false;
    const score = ev.score == null || !Number.isFinite(+ev.score) ? null : Math.max(0, Math.min(100, Math.round(+ev.score)));
    const stars = ev.stars == null || !Number.isFinite(+ev.stars) ? null : Math.max(0, Math.min(3, Math.round(+ev.stars)));
    j.events.push({ t, dev, type: ev.type, subject: String(ev.subject), lesson, score, stars });
    j.events.sort((a, b) => a.t - b.t);
    if (j.events.length > CAP) j.events.splice(0, j.events.length - CAP);
    const c = counter(j, dayOf(t), dev);
    if (ev.type === 'lesson_complete') { c.lessons++; c.stars += stars || 0; }
    if (!c.subjects.includes(ev.subject)) c.subjects.push(ev.subject);
    return true;
  }
  function addAnswers(j, subject, n, dev, now) {
    const c = counter(j, dayOf(now), dev); c.answers += int(n);
    if (subject && !c.subjects.includes(subject)) c.subjects.push(subject);
  }
  const sumDay = d => Object.values(d || {}).reduce((a, c) => ({ stars: a.stars + c.stars, lessons: a.lessons + c.lessons, answers: a.answers + c.answers }), { stars: 0, lessons: 0, answers: 0 });
  function totals(j) {
    return Object.values(j.days).reduce((a, d) => { const s = sumDay(d); return { stars: a.stars + s.stars, lessons: a.lessons + s.lessons, answers: a.answers + s.answers }; }, { stars: 0, lessons: 0, answers: 0 });
  }
  function streak(j, today) {
    const has = date => sumDay(j.days[date]).lessons > 0;
    let d = has(today) ? today : prevDay(today), n = 0;
    while (has(d)) { n++; d = prevDay(d); }
    return n;
  }
  function stats(j, now) {
    const today = dayOf(now == null ? Date.now() : now), t = totals(j), td = sumDay(j.days[today]);
    return { streak: streak(j, today), stars: t.stars, lessons: t.lessons, answers: t.answers, today: td, activeToday: td.lessons > 0 };
  }
  const pure = { KEY, DEVICE, CAP, DEDUPE_MS, dayOf, prevDay, blank, normalize, add, addAnswers, totals, streak, stats };
  /* قد يرمي localStorage نفسه (SecurityError حين يمنع المتصفح التخزين). */
  const hasLS = (() => { try { return !!root.localStorage; } catch (e) { return false; } })();
  if (typeof document === 'undefined' || !hasLS) return pure;

  /* ———————— في المتصفح ———————— */
  const L = () => root.LEARNER;
  function deviceId() {
    try {
      let id = root.localStorage.getItem(DEVICE);
      if (!/^[a-z0-9]{8}$/.test(id || '')) {
        const a = new Uint8Array(8); (root.crypto && root.crypto.getRandomValues ? root.crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256 | 0; }));
        id = [...a].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
        root.localStorage.setItem(DEVICE, id);
      }
      return id;
    } catch (e) { return 'nostore0'; }
  }
  const store = () => L() && L().store;
  function read() { const s = store(); return normalize(s ? s.get(KEY) : null); }
  let chain = Promise.resolve();
  /* قراءة ثم تعديل ثم كتابة في دور واحد، حتى لا يكتب حدثان متزامنان فوق بعضهما؛ وبين التبويبات بقفل Web Locks حيث يوجد. */
  function update(fn) {
    const run = () => { const j = read(), r = fn(j); if (!r) return false; return Promise.resolve(store().set(KEY, JSON.stringify(j))).then(ok => ok !== false && r); };
    const job = chain.then(() => { const n = root.navigator; return n && n.locks && n.locks.request ? n.locks.request('bustan-journal', run) : run(); });
    chain = job.catch(() => {});
    return job;
  }
  const emit = detail => { try { root.dispatchEvent(new root.CustomEvent('bustan:journal', { detail })); } catch (e) {} };
  function record(ev) {
    const dev = deviceId(), now = Date.now();
    return update(j => add(j, ev, dev, now) ? Object.assign({}, ev, { t: Number.isFinite(+ev.t) ? +ev.t : now }) : false)
      .then(added => { if (added) emit({ event: added, stats: stats(read()) }); return !!added; });
  }
  /* الدرس نفسه يُحدَّث وقته مرة في الدقيقة على الأكثر، فيبقى «آخر درس» صحيحًا بقاعدة الخادم (الأحدث t يغلب). */
  function setLast(last) {
    return update(j => { if (j.last && j.last.subject === last.subject && j.last.lesson === last.lesson && last.t - j.last.t < 60e3) return false; j.last = last; return true; });
  }
  /* للعرض (الشارة، صفحتي، لوحة «ماذا بعد»): السجلّ، ولا يقلّ عمّا حقّقه الطفل في مواده قبله (LEARNER.legacy). */
  function view(now) {
    const s = stats(read(), now);
    let seed = null; try { seed = L() && L().legacy ? L().legacy(undefined, now) : null; } catch (e) {}
    if (seed) {
      if (seed.streak > s.streak) { s.streak = seed.streak; s.seeded = true; }
      if (seed.stars > s.stars) { s.stars = seed.stars; s.seeded = true; }
      if (seed.today && s.streak === seed.streak) s.activeToday = true;
    }
    return s;
  }
  const api = Object.assign({}, pure, { deviceId, read, record, setLast, summary: () => stats(read()), view });

  /* ———————— الكاشف (صفحات المواد فقط) ———————— */
  const code = L() ? L().codeFromPath(root.location.pathname) : null;
  const SS = (() => { try { return root.sessionStorage; } catch (e) { return null; } })();
  const ssGet = k => { try { return SS ? JSON.parse(SS.getItem(k) || 'null') : null; } catch (e) { return null; } };
  const ssSet = (k, v) => { try { if (SS) SS.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const SNAP = 'bustan_ln_snap', ACT = 'bustan_ln_act', RESTORED = 'bustan_restored_at', RECENT = 5 * 60e3, FRESH = 30 * 60e3;
  const restoredAt = () => { try { return +root.localStorage.getItem(RESTORED) || 0; } catch (e) { return 0; } };
  const utcOf = t => new Date(t).toISOString().slice(0, 10);
  /* حديث: وقت الدرس مجهول، أو أحدث من نصف ساعة؛ وإن لم يُعرف إلا يومه فاليوم نفسه (UTC أو محليًا) أو قبل نصف ساعة. */
  const isFresh = (x, now) => x.t == null || (x.day ? [utcOf(now), utcOf(now - FRESH), dayOf(now), dayOf(now - FRESH)].includes(x.day) : now - x.t < FRESH);
  const recorded = id => read().events.some(e => e.type === 'lesson_complete' && e.subject === code && e.lesson === id);
  /* تفاعل الطفل في هذا التبويب: يمنع احتساب تقدّم وصل بالمزامنة من جهاز آخر على أنه درس أُنجز هنا. */
  let actAt = 0;
  const touch = () => { const n = Date.now(); if (n - actAt > 5000) { actAt = n; ssSet(ACT, n); } };
  ['pointerdown', 'keydown', 'touchstart'].forEach(t => root.addEventListener(t, touch, { capture: true, passive: true }));
  const profileId = () => { const p = store() && store().profile(); return p ? p.id : 'guest'; };
  /* silent: لقطة جديدة دون تسجيل (بعد استعادة أو كتابة من تبويب آخر). */
  function check(silent) {
    if (!code || !L() || !L().lessonStates) return Promise.resolve(false);
    const states = L().lessonStates(code, L().read(code)); if (!states) return Promise.resolve(false);
    const doneIds = Object.keys(states.lessons).filter(id => states.lessons[id].done), pid = profileId(), now = Date.now();
    const snap = ssGet(SNAP), jobs = [];
    /* استعادةٌ كُتبت بعد اللقطة (في هذا التبويب على صفحة أخرى، أو في تبويب آخر): الفرق ليس عملًا هنا. */
    if (!silent && snap && snap.code === code && snap.pid === pid && Array.isArray(snap.ids) && restoredAt() <= (+snap.t || 0)) {
      const before = new Set(snap.ids), fresh = doneIds.filter(id => !before.has(id));
      const acted = Math.max(actAt, +ssGet(ACT) || 0);
      if (fresh.length && now - acted < RECENT) {
        fresh.filter(id => isFresh(states.lessons[id], now) && !recorded(id)).slice(0, 3).forEach(id => {
          const x = states.lessons[id];
          jobs.push(record({ type: 'lesson_complete', subject: code, lesson: id, score: x.score, stars: L().starsOf(true, x.score), source: 'detector' }));
        });
      }
    }
    ssSet(SNAP, { code, pid, ids: doneIds, t: now });
    if (silent) return Promise.resolve(false);
    const open = L().lessonFromHash(code, root.location.hash);
    if (open) jobs.push(setLast({ subject: code, lesson: open, href: L().lessonHref(code, open), t: now }));
    return Promise.all(jobs).then(r => r.some(Boolean));
  }
  api.check = check;
  /* النسخة العاملة لصاحب الملف الحالي في كل صفحة تحمّل السجلّ (المواد وصفحتي). */
  try { if (store()) store().align(KEY); } catch (e) {}
  if (code) {
    let timer = 0;
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => check(), 60); };
    const ready = root.PROFILES && root.PROFILES.ready ? root.PROFILES.ready : Promise.resolve(true);
    ready.then(() => {
      check();
      root.addEventListener('hashchange', soon);
      root.addEventListener('bustan:progress-saved', e => { if (!(e && e.detail && e.detail.key === KEY)) soon(); });
      document.addEventListener('visibilitychange', soon);
    });
    /* سحب المزامنة أو استعادة نسخة في هذا التبويب (profiles.js يطلق الحدث بعد الكتابة مباشرة): لقطة جديدة دون تسجيل. */
    root.addEventListener('bustan:progress-restored', () => { clearTimeout(timer); try { check(true); } catch (e) {} emit({ restored: true }); });
    /* ما يكتبه تبويب آخر (تقدّم المادة، أو استعادة) يسجّله ذلك التبويب إن كان عملًا فيه. */
    const subjKey = (L().codes && root.BUSTAN_LESSONS && root.BUSTAN_LESSONS.subjects[code] || {}).k;
    root.addEventListener('storage', e => {
      if (!e.key || e.key === RESTORED || (subjKey && (e.key === subjKey || e.key.endsWith('__' + subjKey)))) { clearTimeout(timer); try { check(true); } catch (x) {} }
    });
  }
  /* الحدث الصريح من المحرّكات: {type, subject, lesson, score, stars}؛ ونوع answer يزيد عدّاد الإجابات فقط. */
  root.addEventListener('bustan:learn', e => {
    const d = e && e.detail; if (!d || typeof d !== 'object') return;
    const subject = d.subject || code; if (!subject) return;
    if (d.type === 'answer') { const dev = deviceId(); update(j => { addAnswers(j, subject, d.n || 1, dev, Date.now()); return true; }); return; }
    if (d.type === 'lesson_complete' && d.lesson == null) return;
    record({ type: d.type, subject, lesson: d.lesson, score: d.score, stars: d.stars == null && d.type === 'lesson_complete' && L() ? L().starsOf(true, d.score) : d.stars });
    if (d.type === 'lesson_open' && d.lesson && L()) setLast({ subject, lesson: String(d.lesson), href: L().lessonHref(subject, d.lesson) || '', t: Date.now() });
    /* نتيجة اختبار: الكاشف يقرّر إن صار الدرس متقنًا الآن (انتقال في الحفظ، لا إعادة اختبار درس متقن). */
    if (d.type === 'quiz_result' && subject === code) setTimeout(() => check(), 60);
  });
  /* الشارة في رأس الصفحة تُرسم حين يجهز السجلّ: بعد أن يصير root.JOURNAL معرَّفًا (السطر الذي يستدعي هذه الدالة)، وإلا رُسمت أصفارًا. */
  Promise.resolve().then(() => emit({ ready: true }));
  return api;
});
