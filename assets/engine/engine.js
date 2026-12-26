/* المحرك المشترك لمنصة بستان — P3 الخطوة 4 من خطة التوحيد.
   --------------------------------------------------------------------------
   استخراج وتعميم من محرك ui7 (g8/math/app.js — معيار محمد في الصفين
   السادس والثامن) ومحرك core.js (g7/math/core.js + explore.js + les.js)،
   على أساس العقدين والجرد في هذا المجلد:
     - CONTENT-SCHEMA.md   (المحتوى الذي يقرأه المحرك: ناتج المحوّلات)
     - SUBJECT-MANIFEST.md (هوية المادة ومعاملاتها)
     - ENGINE-INVENTORY.md (جدول المعاملة في §4 هو مواصفة هذا الملف)
   لا مادة موصولة بهذا المحرك بعد (العينة في الخطوة 5)؛ تحميله في صفحة
   لا يغيّر شيئًا حتى يُستدعى ENGINE.createEngine(...).mount(...).

   ما يُعامَل ولا يُوحَّد بصمت (لأن تغييره يغيّر تجربة طلاب قائمين):
     - سلّم المستوى: سابع حاجة 100 وتكبر ×1.25 بسقف 99 (core.js:34)،
       ثامن ثابت 200 بلا سقف (app.js:42).
     - القلوب: سابع 5 بتصفير يومي وبلا منع (core.js:30)، ثامن 5 باسترداد
       +1 كل 20 دقيقة ومنع اختبار/تحدٍّ عند الصفر (app.js:51,233-235).
     - مفتاح التقدّم من البيان (progressKey) — لا يُخترع هنا أبدًا؛
       استثناء رياضيات ثامن الإرثي abboud_math_v1 يبقى كما هو في بيانها.
     - ألوان الجزأين (الأول أخضر/الثاني ذهبي) وقدرات المادة (features).
   التقدّم يُقرأ ويُكتب عبر PROFILES.readProgress/writer كما هما
   (profiles.js) مع سقوط إلى localStorage — لا إعادة تنفيذ للحفظ هنا.
   الحقول المجهولة في التقدّم المحفوظ (بيانات إضافات مثل teach/village
   من v4.js) تمرّ كما هي ولا تُحذف.

   إضافات المادة (plugins): وحدات مثل v4.js (teach/detective/village/
   board/sky/coach/friends) وzaytoun.js (طبقة بصرية فوق CURR/LAB) تبقى
   على مستوى المادة لأنها مربوطة بمحتوى وأصول مادة بعينها؛ المحرك يوفّر
   نقطة الحقن نفسها التي وفّرها app.js:399-401 عبر registerRoute/plugin،
   فتُسجَّل مساراتها فوق المسارات القياسية دون تكديس استبدالات صامت.
   الاختبارات: tests/engine-core.cjs (تُشغَّل بيد محمد؛ لا تُشغَّل هنا). */
(function () {
  'use strict';

  /* ---------- أدوات نقية ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DIG = '٠١٢٣٤٥٦٧٨٩';
  const arDigits = n => String(n).replace(/(\d)\.(\d)/g, '$1,$2').replace(/[0-9]/g, d => DIG[d]);

  /* تاريخ ISO مُصفَّر (صيغة app.js) مع قبول صيغة core.js القديمة
     غير المُصفَّرة (2026-12-3) عند القراءة — الجرد §4. */
  function normalizeDate(s) {
    if (!s) return '';
    const m = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return '';
    return m[1] + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[3]).padStart(2, '0');
  }
  const legacyDate = iso => {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? m[1] + '-' + (+m[2]) + '-' + (+m[3]) : (iso || '');
  };
  const isoToday = now => new Date(now == null ? Date.now() : now).toISOString().slice(0, 10);
  /* يوم الطفل المحلّيّ بصيغة ISO: جيل core.js يعدّ الأيّام بالتاريخ المحلّيّ، فلو عدّ هذا
     المحرك بتوقيت UTC لكتب المحركان يومين مختلفين في الجلسة نفسها بعد منتصف الليل. */
  const localToday = now => { const d = new Date(now == null ? Date.now() : now);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dayBefore = iso => new Date(Date.parse(iso + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);

  /* ---------- المعاملات الافتراضية لكل جيل محرك ---------- */
  const PRESETS = {
    /* جيل core.js (سابع وأخواته): القيم حرفيًا من core.js/explore.js. */
    core: {
      xpScale: { type: 'growing', base: 100, growth: 1.25, cap: 99 },
      hearts: { max: 5, refill: 'daily', blockAtZero: false, loseIn: 'all' },
      masteryThreshold: 70,
      digits: 'arabic',
      scoring: { practice: 10, practiceHint: 5, quiz: 10, quizPerfectBonus: 20, review: 10 },
      ranks: ['بذرة', 'برعم', 'شتلة', 'غصن', 'شجيرة', 'شجرة', 'زيتونة', 'بستان'],
      rankEvery: 2
    },
    /* جيل ui7 (سادس/ثامن رياضيات وإنجليزي): القيم حرفيًا من app.js. */
    ui7: {
      xpScale: { type: 'flat', per: 200 },
      hearts: { max: 5, refill: 'timed', refillMinutes: 20, blockAtZero: true, instantEvery: 3 },
      masteryThreshold: 80,
      digits: 'western',
      scoring: { practice: 10, practiceHint: 5, quiz: 15, review: 12, dailyPer: 5, dailyBase: 20 },
      ranks: ['البذرة الصاعدة', 'المستكشف', 'المحارب', 'صانع الأدوات', 'الفارس', 'المهندس', 'العبقري', 'البطل'],
      rankEvery: 1
    }
  };

  function manifestOf(m) {
    if (!m || !m.progressKey) throw new TypeError('ENGINE: manifest.progressKey is required (see SUBJECT-MANIFEST.md)');
    const preset = PRESETS[m.preset] || {};
    const out = Object.assign({}, preset, m);
    out.xpScale = Object.assign({}, preset.xpScale, m.xpScale);
    out.hearts = Object.assign({}, preset.hearts, m.hearts);
    out.scoring = Object.assign({}, preset.scoring, m.scoring);
    out.features = m.features || [];
    out.theme = Object.assign({ part1: 'green', part2: 'gold' }, m.theme);
    return out;
  }

  /* ---------- المستوى: سلّمان، لا توحيد صامت ---------- */
  function levelFor(points, scale) {
    const p = Math.max(0, +points || 0);
    if (scale && scale.type === 'flat') {
      const per = scale.per || 200;
      return { level: 1 + Math.floor(p / per), into: p % per, need: per };
    }
    /* growing: حرفيًا core.js:34 — need تبدأ 100 وتكبر round(need*1.25). */
    let level = 1, need = (scale && scale.base) || 100, x = p;
    const growth = (scale && scale.growth) || 1.25, cap = (scale && scale.cap) || 99;
    while (x >= need && level < cap) { x -= need; level++; need = Math.round(need * growth); }
    return { level, into: x, need };
  }
  function rankName(level, manifest) {
    const ranks = manifest.ranks || PRESETS.core.ranks;
    const every = manifest.rankEvery || 1;
    return ranks[Math.min(ranks.length - 1, Math.floor((level - 1) / every))];
  }

  /* ---------- القلوب: سياستان ---------- */
  /* يعيد القلوب الفعّالة وحقول الحفظ المحدّثة دون تعديل الحالة الممرّرة.
     timed يطابق app.js:51 حرفيًا، بما فيه إعادة ضبط hLost إلى الآن
     (بقية الفترة الجزئية تضيع — سلوك قائم لا يُصلَح بصمت في الاستخراج). */
  function heartsAfter(state, policy, nowMs, todayIso) {
    const max = policy.max == null ? 5 : policy.max;
    let hearts = state.hearts == null ? max : +state.hearts;
    let hday = state.hday || '', hLost = state.hLost || 0, changed = false;
    if (policy.refill === 'daily') {
      if (hday !== todayIso) { hearts = max; hday = todayIso; changed = true; }
    } else if (policy.refill === 'timed') {
      const step = (policy.refillMinutes || 20) * 60e3;
      const k = Math.floor((nowMs - (hLost || 0)) / step);
      if (k > 0 && hearts < max) { hearts = Math.min(max, hearts + k); hLost = nowMs; changed = true; }
    }
    return { hearts: Math.max(0, Math.min(max, hearts)), hday, hLost, changed };
  }
  /* المنع عند الصفر للاختبار/التحدّي فقط، وحيث تفعّله السياسة (ui7). */
  function canPlayHearts(hearts, policy, mode) {
    if (!policy.blockAtZero) return true;
    if (mode !== 'quiz' && mode !== 'daily' && mode !== 'test') return true;
    return hearts > 0;
  }

  /* ---------- التوجيه: جدول واحد يخدم الجيلين ---------- */
  /* أسماء سابع القديمة (u/b/l/test) أسماء بديلة دائمة حتى لا تنكسر
     الروابط المحفوظة؛ map/journey من ui7 بديلان للوحة. مسارات الإضافات
     (sky/coach/friends/teach/...) لا تُعرف هنا: تُسجَّل عبر plugin،
     وما لم يُسجَّل يسقط إلى اللوحة مع بقاء requested للتشخيص. */
  const ALIASES = { u: 'lesson', b: 'basics', l: 'lab', test: 'quiz', map: 'home', journey: 'home' };
  const KNOWN = ['home', 'unit', 'lesson', 'practice', 'quiz', 'basics', 'play', 'adv',
    'lab', 'ach', 'report', 'review', 'daily', 'diag', 'game'];
  const TABS = {
    home: 'home', unit: 'home', lesson: 'home', practice: 'home', quiz: 'home',
    basics: 'basics', play: 'play', adv: 'play', lab: 'lab', game: 'lab',
    ach: 'ach', report: 'report', review: 'home', daily: 'home', diag: 'diag'
  };
  function parseRoute(hash) {
    const raw = String(hash == null ? '' : hash).replace(/^#\/?/, '') || 'home';
    const parts = raw.split('/').filter((x, i) => i === 0 || x !== '');
    const requested = parts[0] || 'home';
    const args = parts.slice(1).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    const name = ALIASES[requested] || requested;
    return { name, requested, args, alias: ALIASES[requested] ? requested : null,
             known: KNOWN.includes(name), tab: TABS[name] || 'home' };
  }

  /* ---------- حالة التقدّم: قراءة الشكلين، كتابة متوافقة مع الاثنين ---------- */
  function blankState() {
    return {
      name: '', created: null, points: 0, xp: 0, streak: 0, last: '', lastDay: '',
      hearts: 5, hday: '', hLost: 0, time: 0,
      done: {}, seen: {}, skills: {}, mis: {}, review: {}, ach: {},
      days: {}, log: [], qs: 0, ok: 0,
      daily: null, goal: 10, diag: null, dch: null,
      quizzes: [], sessions: [], games: {}, labs: {}, reviewed: 0
    };
  }
  /* حقول blankState التي لا يعرفها core.js (ما عدا مرآتي points/lastDay
     المختبرتين في engine-pilot.cjs). */
  const CORE_DROP = ['name', 'created', 'hLost', 'time', 'skills', 'mis', 'review',
    'daily', 'goal', 'diag', 'dch', 'quizzes', 'sessions', 'games', 'labs', 'reviewed'];
  const BLANK_DEFAULTS = blankState();
  function normalizeProgress(raw, manifest) {
    let data = raw;
    if (typeof raw === 'string') { try { data = JSON.parse(raw || '{}'); } catch (e) { data = {}; } }
    if (!data || typeof data !== 'object') data = {};
    /* الحقول المجهولة أولًا حتى لا تضيع بيانات الإضافات عند إعادة الحفظ. */
    const s = Object.assign(blankState(), data);
    /* المرآتان points/xp وlastDay/last يكتبهما هذا المحرك معًا، لكن core.js
       يحدّث xp وlast وحدهما (وui7 يحدّث points وlastDay)، فتبقى المرآة الأخرى
       قديمة بعد جلسة على المحرك القديم. لذا يغلب حقل جيل المادة: xp في core
       وpoints في ui7، وأحدث التاريخين. */
    const coreShape = manifest && manifest.preset === 'core';
    const pts = coreShape ? (data.xp != null ? data.xp : data.points)
                          : (data.points != null ? data.points : data.xp);
    s.points = +pts || 0;
    s.xp = s.points;
    const d1 = normalizeDate(data.lastDay), d2 = normalizeDate(data.last);
    s.lastDay = d1 > d2 ? d1 : d2;
    s.last = legacyDate(s.lastDay);
    s.hearts = data.hearts == null ? 5 : +data.hearts;
    s.done = data.done || {}; s.seen = data.seen || {}; s.skills = data.skills || {};
    s.days = data.days || {}; s.log = data.log || [];
    s.mis = data.mis || {}; s.review = data.review || {};
    s.games = data.games || {}; s.labs = data.labs || {};
    s.quizzes = data.quizzes || []; s.sessions = data.sessions || [];
    /* الإنجازات: مصفوفة معرّفات (core) أو كائن بتاريخ (ui7) — القراءة
       تقبل الاثنين، والكتابة تعيد الشكل الأصلي حتى لا ينكسر محرك قديم
       ما زال يعمل على المفتاح نفسه أثناء العينة. */
    if (Array.isArray(data.ach)) {
      s.ach = {}; data.ach.forEach(id => { s.ach[id] = true; });
      s._achShape = 'array';
    } else {
      s.ach = data.ach || {};
      s._achShape = manifest && manifest.preset === 'core' ? 'array' : 'object';
    }
    /* جيل core: حقول ui7 الفارغة التي أضافها blankState ولم تكن في المحفوظ
       لا تُكتب، فيبقى التقدّم بشكل core.js نفسه (وحجم المزامنة كما هو). */
    if (manifest && manifest.preset === 'core')
      s._coreDrop = CORE_DROP.filter(k => !Object.prototype.hasOwnProperty.call(data, k));
    return s;
  }
  function serializeProgress(state) {
    const out = Object.assign({}, state);
    out.points = +state.points || 0;
    out.xp = out.points; /* مرآة xp حتى يقرأها core.js القديم كما هي */
    out.lastDay = normalizeDate(state.lastDay || state.last);
    out.last = legacyDate(out.lastDay);
    if (state._achShape === 'array') out.ach = Object.keys(state.ach || {});
    (state._coreDrop || []).forEach(k => {
      if (k === 'name' || JSON.stringify(out[k]) === JSON.stringify(BLANK_DEFAULTS[k])) delete out[k];
    });
    delete out._achShape;
    delete out._coreDrop;
    delete out._quiz;
    return out;
  }
  /* السلسلة: منطق واحد (addXP/addPts) بتاريخ ISO وقبول القديم عند القراءة. */
  function updateStreak(state, todayIso) {
    if (state.lastDay >= todayIso) return state.streak; /* يوم مكتوب من جلسة بتوقيت UTC أو ساعة متقدّمة لا يقطع السلسلة */
    state.streak = state.lastDay === dayBefore(todayIso) ? (state.streak || 0) + 1 : 1;
    state.lastDay = todayIso;
    state.last = legacyDate(todayIso);
    return state.streak;
  }
  function csvOf(rows) {
    const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return rows.map(r => r.map(cell).join(',')).join('\r\n');
  }

  /* ---------- إنشاء محرك لمادة واحدة ---------- */
  function createEngine(opts) {
    opts = opts || {};
    const manifest = manifestOf(opts.manifest);
    const content = opts.content;
    if (!content || !Array.isArray(content.units))
      throw new TypeError('ENGINE: content in ContentSchema shape {subject, units[]} is required (adapter output)');
    const hooks = opts.hooks || {};
    const now = opts.now || (() => Date.now());
    const coreDays = manifest.preset === 'core';
    const today = () => coreDays ? localToday(now()) : isoToday(now());
    /* مفاتيح days{} وhday بصيغة جيل المادة: core.js يكتبها غير مُصفَّرة (2026-1-5). */
    const dayKey = iso => coreDays ? legacyDate(iso) : iso;
    const num = n => manifest.digits === 'arabic' ? arDigits(n) : String(n);
    const has = f => manifest.features.includes(f);

    /* فهارس المحتوى */
    const units = content.units, unitById = {}, lessonById = {}, lessonUnit = {};
    units.forEach(u => {
      unitById[u.id] = u;
      (u.lessons || []).forEach(l => { lessonById[l.id] = l; lessonUnit[l.id] = u; });
    });
    const basics = content.basics || [];
    const basicById = {}; basics.forEach(b => { basicById[b.id] = b; });

    /* مخزن التقدّم: PROFILES كما هو، وإلا localStorage، وإلا ذاكرة (اختبار). */
    const profiles = opts.profiles ||
      (typeof window !== 'undefined' ? window.PROFILES : null);
    const storage = opts.storage ||
      (typeof localStorage !== 'undefined' ? localStorage : null);
    const key = manifest.progressKey;
    const readRaw = () => {
      if (profiles && profiles.readProgress) return profiles.readProgress(key);
      return storage ? storage.getItem(key) : null;
    };
    const writeRaw = profiles && profiles.writer
      ? profiles.writer(key)
      : v => { try { if (storage) storage.setItem(key, v); return true; } catch (e) { return false; } };

    const state = normalizeProgress(readRaw(), manifest);
    if (!state.name && profiles && profiles.current) {
      try { const c = profiles.current(); if (c && c.name) state.name = c.name; } catch (e) { /* الاسم تجميلي */ }
    }
    function save() {
      const ok = writeRaw(JSON.stringify(serializeProgress(state)));
      if (hooks.onSave) hooks.onSave(state, ok);
      return ok;
    }
    /* إعادة قراءة التقدّم من المخزن في الكائن نفسه: pilot.js يستدعيها بعد نشاط
       من إضافات المحرك القديم (مختبر، مغامرة) كتب المفتاح نفسه بـAPP.save،
       فلا يكتب المحرك حالته البالية فوق ما حفظه النشاط. */
    function reload() {
      const raw = readRaw();
      if (raw == null) return state;
      /* الحارس يحسب ما زاده المحرك من هذه القيمة (profiles.js writer.base). */
      if (writeRaw.base) writeRaw.base(raw);
      const nm = state.name, fresh = normalizeProgress(raw, manifest);
      Object.keys(state).forEach(k => { delete state[k]; });
      Object.assign(state, fresh);
      if (!state.name && nm) state.name = nm;
      return state;
    }
    /* تصفير/استرداد القلوب عند الإنشاء كما يفعل المحركان عند التحميل. */
    (function applyHearts() {
      const h = heartsAfter(state, manifest.hearts, now(), dayKey(today()));
      state.hearts = h.hearts; state.hday = h.hday; state.hLost = h.hLost;
      if (h.changed) save();
    })();

    const level = () => levelFor(state.points, manifest.xpScale);
    function hearts() {
      const h = heartsAfter(state, manifest.hearts, now(), dayKey(today()));
      if (h.changed) { state.hearts = h.hearts; state.hday = h.hday; state.hLost = h.hLost; save(); }
      return state.hearts;
    }
    function addXP(n) {
      const hook = hooks.xpHook || (typeof window !== 'undefined' ? window.BK_XP : null);
      const amount = hook ? hook(n) : n;
      state.points += amount;
      state.xp = state.points;
      const t = today(), k = dayKey(t);
      state.days[k] = (state.days[k] || 0) + amount;
      updateStreak(state, t);
      save();
      return amount;
    }
    function loseHeart() {
      state.hearts = Math.max(0, hearts() - 1);
      if (manifest.hearts.refill === 'timed') state.hLost = now();
      save();
      return state.hearts;
    }
    function gainHeart(n) {
      state.hearts = Math.min(manifest.hearts.max, hearts() + (n || 1));
      save();
      return state.hearts;
    }
    const canPlay = mode => canPlayHearts(hearts(), manifest.hearts, mode);

    /* الإتقان: نموذجا done% وskills.status يتعايشان خلف واجهة واحدة. */
    /* جيل core يقيس الإتقان بأفضل نسبة done% وحدها (core.js:91 وlearner.js)،
       فحالة skills قديمة كتبتها عيّنة سابقة لا تُخفي درسًا متقنًا. */
    const coreModel = manifest.preset === 'core';
    function statusOf(id) {
      const done = state.done[id];
      if (coreModel && done != null) return done >= manifest.masteryThreshold ? 'mastered' : 'learning';
      const sk = state.skills[id];
      if (sk && sk.status) return sk.status;
      if (done != null) return done >= manifest.masteryThreshold ? 'mastered' : 'learning';
      return 'untested';
    }
    function markDone(id, pct) {
      const value = Math.max(0, Math.min(100, Math.round(pct)));
      state.done[id] = Math.max(state.done[id] || 0, value);
      /* core: done{} وحده كما يكتبه core.js — لا skills{} جديدة في التقدّم. */
      if (coreModel) { save(); return statusOf(id); }
      const sk = state.skills[id] || (state.skills[id] =
        { status: 'untested', att: 0, cor: 0, best: null, time: 0, run: 0 });
      sk.best = Math.max(sk.best || 0, value);
      /* الحالة من أفضل نتيجة: محاولة أضعف لاحقة لا تُسقط درسًا متقنًا. */
      sk.status = sk.best >= manifest.masteryThreshold ? 'mastered' : 'learning';
      sk.lastAt = now();
      save();
      return sk.status;
    }
    function grantAch(id) {
      if (state.ach[id]) return false;
      state.ach[id] = new Date(now()).toISOString();
      save();
      return true;
    }

    /* ---------- العروض (نصوص HTML؛ الربط في mount) ---------- */
    const partName = p => p === 2 ? 'الجزء الثاني' : 'الجزء الأول';
    const partClass = p => 'part-' + (p === 2 ? 2 : 1) + ' theme-' +
      (p === 2 ? manifest.theme.part2 : manifest.theme.part1);
    const lessonPct = l => state.done[l.id] != null ? state.done[l.id]
      : (state.skills[l.id] && state.skills[l.id].best) || 0;
    function unitStats(u) {
      const lessons = u.lessons || [];
      const mastered = lessons.filter(l => statusOf(l.id) === 'mastered').length;
      return { total: lessons.length, mastered,
               percent: lessons.length ? Math.round(mastered / lessons.length * 100) : 0 };
    }
    function nextLesson() {
      for (const u of units)
        for (const l of u.lessons || [])
          if (statusOf(l.id) !== 'mastered') return { unit: u, lesson: l };
      return null;
    }
    function courseCard(u, i) {
      const st = unitStats(u);
      return '<a class="course-card course-' + (i % 4) + ' ' + partClass(u.part) +
        '" href="#/unit/' + esc(u.id) + '" data-search="' + esc(u.title) + '">' +
        '<span class="course-top"><span class="course-number">' + num(i + 1) + '</span></span>' +
        '<b>' + esc(u.title) + '</b>' +
        '<span class="course-progress"><i style="width:' + st.percent + '%"></i></span>' +
        '<span class="course-foot">' + num(st.mastered) + ' / ' + num(st.total) + ' دروس متقنة</span></a>';
    }
    function viewHome(args) {
      const part = manifest.parts ? (+args[0] === 2 ? 2 : 1) : null;
      const shown = part ? units.filter(u => (u.part || 1) === part) : units;
      const next = nextLesson();
      const L = level();
      let h = '<section class="dashboard">';
      h += '<div class="welcome-row"><div><span class="eyebrow">' + esc(manifest.title || '') +
        '</span><h1>أهلًا ' + esc(state.name || 'ضيف') + '، ما الدرس التالي؟</h1></div>' +
        '<div class="pill">المستوى ' + num(L.level) + ' · ' + esc(rankName(L.level, manifest)) +
        ' · ' + num(state.points) + ' نقطة · ♥ ' + num(hearts()) + '</div></div>';
      const hero = manifest.heroImage;
      if (next) h += '<div class="garden-hero">' +
        (hero && hero.src ? '<img class="garden-art" src="' + esc(hero.src) +
          '" alt="' + esc(hero.alt || '') + '" width="' +
          esc(hero.width || 1536) + '" height="' + esc(hero.height || 1024) +
          '" fetchpriority="high">' : '') +
        '<div class="garden-copy">' +
        '<span class="hero-label">' + esc(next.unit.title) + '</span>' +
        '<h2>' + esc(next.lesson.title) + '</h2>' +
        '<a class="garden-cta" href="#/lesson/' + esc(next.lesson.id) + '">ابدأ الدرس</a>' +
        '</div></div>';
      h += '<div class="quick-actions">' +
        (has('basics') ? '<a class="quick-action" href="#/basics"><b>الأساسيات</b></a>' : '') +
        (has('adventures') ? '<a class="quick-action" href="#/play"><b>المغامرات</b></a>' : '') +
        (has('lab') ? '<a class="quick-action" href="#/lab"><b>المختبر</b></a>' : '') +
        '<a class="quick-action" href="#/ach"><b>إنجازاتي</b></a>' +
        '<a class="quick-action" href="#/report"><b>تقرير التعلّم</b></a></div>';
      h += '<section class="courses-section"><div class="section-heading"><h2>وحدات الكتاب</h2></div>';
      if (manifest.parts) h += '<div class="semester-tabs" role="tablist">' +
        [1, 2].map(p => '<a class="' + (p === part ? 'active' : '') + '" href="#/home/' + p +
          '">' + partName(p) + '</a>').join('') + '</div>';
      h += '<label class="course-search"><input type="search" data-eng-search ' +
        'placeholder="ابحث في الوحدات" aria-label="ابحث في الوحدات"></label>';
      h += '<div class="course-grid">' + shown.map(courseCard).join('') + '</div>';
      h += '<p class="course-empty" data-eng-empty hidden>لا وحدات مطابقة لبحثك.</p></section></section>';
      return h;
    }
    function viewUnit(args) {
      const u = unitById[args[0]];
      if (!u) return '<p class="card">لم نجد هذه الوحدة. <a href="#/home">ارجع إلى الدروس</a></p>';
      const st = unitStats(u);
      const next = (u.lessons || []).find(l => statusOf(l.id) !== 'mastered');
      let h = '<section class="unit-hub ' + partClass(u.part) + '">' +
        '<div class="unit-breadcrumb"><a href="#/home">رحلتي</a><span aria-hidden="true">/</span>' +
        (manifest.parts ? '<span>' + partName(u.part || 1) + '</span><span aria-hidden="true">/</span>' : '') +
        '<b>' + esc(u.title) + '</b></div>' +
        '<header class="unit-intro"><div class="unit-intro-copy">' +
        '<span class="unit-kicker">' + num(st.mastered) + ' / ' + num(st.total) + ' دروس متقنة</span>' +
        '<h1>' + esc(u.title) + '</h1>' +
        (next ? '<a class="unit-start" href="#/lesson/' + esc(next.id) + '">أكمل الوحدة</a>'
              : '<a class="unit-start" href="#/quiz/' + esc(u.id) + '">اختبار الوحدة</a>') +
        '</div></header><div class="unit-layout"><section class="unit-lessons">' +
        '<div class="unit-lesson-list">';
      h += (u.lessons || []).map((l, i) => {
        const status = statusOf(l.id);
        return '<a class="unit-lesson-row' + (status === 'mastered' ? ' lesson-mastered' : '') +
          '" href="#/lesson/' + esc(l.id) + '">' +
          '<span class="lesson-step">' + (status === 'mastered' ? '✓' : num(i + 1)) + '</span>' +
          '<span class="lesson-row-copy"><b>' + esc(l.title) + '</b>' +
          (l.pages != null ? '<small>كتاب الطالب ص ' + num(l.pages) +
            (manifest.parts ? ' ج' + num(u.part || 1) : '') + '</small>' : '') +
          '</span><span class="lesson-state state-' + status + '">' + num(lessonPct(l)) + '%</span></a>';
      }).join('');
      h += '</div></section></div>' +
        '<p><a class="btn alt" href="#/quiz/' + esc(u.id) + '">اختبار الوحدة</a> ' +
        '<a class="btn ghost" href="#/practice/' + esc(u.id) + '">تدرّب</a></p></section>';
      return h;
    }
    function payloadList(items, render) {
      if (!Array.isArray(items) || !items.length) return '';
      return '<ul class="pts">' + items.map((x, i) => '<li>' + render(x, i) + '</li>').join('') + '</ul>';
    }
    function viewLesson(args) {
      const l = lessonById[args[0]] || basicById[args[0]];
      if (!l) return '<p class="card">لم نجد هذا الدرس. <a href="#/home">ارجع إلى الدروس</a></p>';
      const u = lessonUnit[l.id];
      state.seen[l.id] = 1;
      let h = '<div class="mut small"><a href="#/home">رحلتي</a>' +
        (u ? ' / <a href="#/unit/' + esc(u.id) + '">' + esc(u.title) + '</a>' : '') +
        '</div><h2>' + esc(l.title) + '</h2>';
      if (u) h += '<nav class="tabsec">' + (u.lessons || []).map(x =>
        '<a href="#/lesson/' + esc(x.id) + '" class="' + (x.id === l.id ? 'on' : '') + '">' +
        esc(x.title) + '</a>').join('') + '</nav>';
      h += '<div class="card"><div class="row" style="justify-content:space-between">' +
        '<b>الأفكار الرّئيسة</b>' +
        (l.pages != null ? '<span class="tag">كتاب الطالب ص ' + num(l.pages) +
          (u && manifest.parts ? ' ج' + num(u.part || 1) : '') + '</span>' : '') + '</div>';
      if (typeof l.content === 'string' && l.content)
        h += '<div class="txt">' + (opts.trustContentHtml ? l.content : esc(l.content)) + '</div>';
      /* formatText: إحالات الصفحات داخل النص («ص ١٠١٢» ← «ص ١٢ ج٢») كما
         يفعل A.bookText في les.js؛ بلا hook يبقى النص كما هو. */
      const fx = s => hooks.formatText ? hooks.formatText(l, s) : s;
      const pg = p => hooks.pageLabel ? hooks.pageLabel(l, p) : num(p);
      /* pointExtra: إضافة بعد كل فكرة (زر الصوت المسجّل لقواعد العربية
         g<grade>ar-<lesson>-gr-<i> في les.js)؛ تعيد HTML من المادة. */
      h += payloadList(l.pts, (p, i) => esc(fx(p)) +
        (hooks.pointExtra ? ' ' + (hooks.pointExtra(l, i, api) || '') : ''));
      h += payloadList(l.terms, t => '<b>' + esc(t[0]) + '</b>: ' + esc(fx(t[1])));
      /* facts عبارات صواب/خطأ لأسئلة الاختبار — بعضها خاطئ عمدًا، فلا تُعرض
         أفكارًا رئيسة (les.js لا يعرضها في صفحة الدرس). */
      if (Array.isArray(l.skillDefs) && l.skillDefs.length)
        h += '<h3>مهارات الدرس</h3>' + payloadList(l.skillDefs, s => esc(s.text || s.id));
      if (has('audio') && content.audio && content.audio.map && content.audio.map[l.id])
        h += '<button class="say" data-eng-say="' + esc(l.id) + '" aria-label="استمع">استمع</button>';
      h += '</div>';
      /* أمثلة محلولة [سؤال، حل] وتمارين الكتاب [سؤال، إجابة، صفحة] كما
         في les.js: الحل خلف «اعرض الحل» حتى يحاول الطفل أولًا. */
      if (Array.isArray(l.ex) && l.ex.length) {
        h += '<h3>أمثلة محلولة</h3>';
        l.ex.forEach((x, i) => {
          const qx = Array.isArray(x) ? x[0] : typeof x === 'string' ? x : (x && (x.q || x.t)) || '';
          const sol = Array.isArray(x) ? x[1] : (x && x.a) || '';
          h += '<div class="card"><b>مثال ' + num(i + 1) + '</b><p>' + esc(fx(qx)) + '</p>' +
            (sol ? '<details><summary>اعرض الحل</summary><p>' + esc(fx(sol)) + '</p></details>' : '') +
            '</div>';
        });
      }
      if (Array.isArray(l.bq) && l.bq.length) {
        h += '<h3>من تمارين كتاب الطالب</h3>';
        l.bq.forEach((x, i) => {
          h += '<div class="card"><div class="row" style="justify-content:space-between"><b>تمرين ' +
            num(i + 1) + '</b>' + (x[2] != null ? '<span class="tag">ص ' + pg(x[2]) + '</span>' : '') +
            '</div><p>' + esc(fx(x[0])) + '</p>' +
            (x[1] ? '<details><summary>اعرض الإجابة</summary><p>' + esc(fx(x[1])) + '</p></details>' : '') +
            '</div>';
        });
      }
      /* صفحات الكتاب وإضافات المادة قبل زرَّي التدريب والاختبار، كترتيب صفحة الدرس القديمة. */
      if (hooks.renderLessonExtra) h += hooks.renderLessonExtra(l, u, api) || '';
      h += '<p><a class="btn" href="#/practice/' + esc(l.id) + '">تدرّب على الدرس</a> ' +
        '<a class="btn alt" href="#/quiz/' + esc(l.id) + '">اختبار الدرس</a></p>';
      return h;
    }
    function viewBasics(args) {
      if (args[0]) return viewLesson(args);
      if (!basics.length)
        return '<div class="card empty"><h2>الأساسيات</h2><p class="mut">لا أساسيات في هذه المادة.</p></div>';
      return '<h2>الأساسيات</h2><div class="eng-grid">' + basics.map(b =>
        '<a class="eng-tile" href="#/basics/' + esc(b.id) + '"><b>' + esc(b.title || b.id) + '</b>' +
        '<span class="mut small">' + num(lessonPct(b)) + '%</span></a>').join('') + '</div>';
    }
    /* المختبر والمغامرات: القوائم من المحتوى، والمحاكاة نفسها إضافة مادة
       (adv.js/lab.js الحاليان) تُحقن عبر hooks — لا تُنسخ هنا.
       بلا معرّف وبلا عناصر في المحتوى تُفوَّض القائمة نفسها إلى الـhook
       (قائمة المحرك القديم في العيّنة) بدل شبكة فارغة تحت العنوان. */
    function viewCollection(kind, args) {
      const items = kind === 'lab' ? (content.labs || []) : (content.adventures || []);
      const title = kind === 'lab' ? 'المختبر' : 'المغامرات';
      const hook = kind === 'lab' ? hooks.renderLab : hooks.renderAdventure;
      if (hook && (args[0] || !items.length)) return hook(args[0], api, args) || '';
      if (!items.length && !hook)
        return '<div class="card empty"><h2>' + title + '</h2>' +
          '<p class="mut">أنشطة ' + title + ' تُوصَل عند ترحيل المادة (إضافة مادة).</p></div>';
      return '<h2>' + title + '</h2><div class="eng-grid">' + items.map((x, i) => {
        const id = x.id || String(i), t = x.title || x.t || id;
        return '<a class="eng-tile" href="#/' + (kind === 'lab' ? 'lab' : 'adv') + '/' + esc(id) +
          '"><b>' + esc(t) + '</b></a>';
      }).join('') + '</div>';
    }
    function viewAch() {
      const L = level();
      const rows = (manifest.achievements || []).map(a =>
        '<li class="badge' + (state.ach[a.id] ? ' on' : '') + '"><b>' + esc(a.title || a.id) +
        '</b>' + (a.desc ? '<span class="mut small">' + esc(a.desc) + '</span>' : '') + '</li>').join('');
      return '<h2>إنجازاتي</h2><div class="card"><p>المستوى ' + num(L.level) + ' · ' +
        esc(rankName(L.level, manifest)) + ' · ' + num(state.points) + ' نقطة · سلسلة ' +
        num(state.streak) + ' يوم</p><div class="xpbar"><div class="track">' +
        '<i style="width:' + Math.round(L.into / L.need * 100) + '%"></i></div>' +
        '<span>' + num(L.into) + ' / ' + num(L.need) + '</span></div></div>' +
        (rows ? '<ul class="ach-list">' + rows + '</ul>' : '');
    }
    function summary() {
      const lessons = units.flatMap(u => u.lessons || []);
      const mastered = lessons.filter(l => statusOf(l.id) === 'mastered').length;
      return {
        name: state.name, points: state.points, level: level().level,
        streak: state.streak, hearts: hearts(),
        lessons: lessons.length, mastered,
        percent: lessons.length ? Math.round(mastered / lessons.length * 100) : 0,
        questions: state.qs || 0, correct: state.ok || 0
      };
    }
    function reportRows() {
      const head = ['الطالب', 'المادة', 'النقاط', 'المستوى', 'دروس متقنة', 'من', 'النسبة', 'السلسلة'];
      const row = (name, st) => {
        const s = normalizeProgress(st, manifest);
        const lessons = units.flatMap(u => u.lessons || []);
        const mastered = lessons.filter(l =>
          (s.skills[l.id] && s.skills[l.id].status === 'mastered') ||
          (s.done[l.id] || 0) >= manifest.masteryThreshold).length;
        return [name, manifest.title || '', s.points, levelFor(s.points, manifest.xpScale).level,
          mastered, lessons.length,
          lessons.length ? Math.round(mastered / lessons.length * 100) + '%' : '0%', s.streak];
      };
      const rows = [head];
      if (profiles && profiles.list && profiles.dataOf) {
        const list = profiles.list() || [];
        if (list.length) list.forEach(p => rows.push(row(p.name, profiles.dataOf(p.id, key) || {})));
        else rows.push(row(state.name, state));
      } else rows.push(row(state.name, state));
      return rows;
    }
    function viewReport() {
      const s = summary();
      return '<h2>تقرير التعلّم</h2><div class="card report-card">' +
        '<p><b>' + esc(s.name || 'الطالب') + '</b> · ' + esc(manifest.title || '') + '</p>' +
        '<div class="eng-grid">' +
        '<div class="eng-tile"><b>' + num(s.points) + '</b><span class="mut small">نقطة</span></div>' +
        '<div class="eng-tile"><b>' + num(s.level) + '</b><span class="mut small">المستوى</span></div>' +
        '<div class="eng-tile"><b>' + num(s.mastered) + ' / ' + num(s.lessons) +
        '</b><span class="mut small">دروس متقنة (' + num(s.percent) + '%)</span></div>' +
        '<div class="eng-tile"><b>' + num(s.streak) + '</b><span class="mut small">أيام متتالية</span></div>' +
        '</div><p><button class="btn alt" data-eng-csv>تنزيل CSV</button></p></div>';
    }

    /* ---------- التدريب والاختبار ----------
       الأسئلة تأتي من hooks.questionsFor(id, mode, api, args) — مولّدات المادة
       الحالية (mgen/genFor/lesQs...) تبقى على مستوى المادة وتُحقن هنا.
       شكل السؤال: {q, o:[...], a:index, ex?, img?, pre?, say?, html?} كما في
       core.js/app.js.
       التدفّق (مطابق لـ core.js:77-88 مع تحسينات وصول): اختيار ← «تحقّق» ←
       تغذية راجعة (صحيح، أو الإجابة الصحيحة مع الشرح) ← «التالي». لا يُرسم
       السؤال التالي فور النقر (تدقيق P0-3)، والنهاية تتبع النتيجة.
       hooks.quizMeta(id, mode, args, api) → {key, title, back, review}:
       مفتاح الإتقان في done{} كما يكتبه المحرك القديم (T:<unit>، b:<id>،
       lab:<id>...)؛ بلا hook يبقى المعرّف نفسه للدروس والوحدات والأساسيات. */
    let quiz = null;
    const PRAISE = ['أحسنت!', 'إجابة صحيحة', 'رائع، تابع'];
    const quizRouteKey = (mode, args) => mode + '|' + (args || []).join('/');
    const qHtml = s => opts.trustContentHtml ? String(s == null ? '' : s) : esc(s);
    /* الخيارات تُهرَّب إلا ما وُسم html (core.js:78: q.html?o.t:esc(o.t)) —
       خيار رياضي مثل «٣ < ٥» لا يكسر الصفحة. */
    const oHtml = (q, o) => opts.trustContentHtml && q && q.html ? String(o) : esc(o);
    const plain = s => String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    function metaFor(id, mode, args) {
      const l = lessonById[id] || basicById[id], u = unitById[id];
      const meta = {
        key: (l || u) ? id : '',
        title: l ? (l.title || id) : u ? u.title : '',
        back: l ? (lessonById[id] ? '#/lesson/' : '#/basics/') + id : u ? '#/unit/' + id : '#/home',
        review: false
      };
      if (hooks.quizMeta) Object.assign(meta, hooks.quizMeta(id, mode, args, api) || {});
      return meta;
    }
    function startQuiz(mode, id, args) {
      args = args || (id ? [id] : []);
      if (!canPlay(mode)) return null;
      const questions = hooks.questionsFor ? hooks.questionsFor(id, mode, api, args) : null;
      if (!Array.isArray(questions) || !questions.length) return null;
      quiz = { mode, id, args, rk: quizRouteKey(mode, args), questions, i: 0, ok: 0,
               wrong: [], correctRun: 0, sel: -1, feedback: null, xp: 0,
               meta: metaFor(id, mode, args), resultHtml: null };
      return quiz;
    }
    /* «أعِد الأخطاء» (core.js:93): الأسئلة الخاطئة نفسها، تدريب لا يغيّر الإتقان. */
    function retryWrong() {
      if (!quiz || !quiz.resultHtml || !quiz.lastWrong || !quiz.lastWrong.length) return null;
      const prev = quiz;
      quiz = { mode: 'retry', id: prev.id, args: prev.args, rk: prev.rk,
               questions: prev.lastWrong.slice(), i: 0, ok: 0, wrong: [], correctRun: 0,
               sel: -1, feedback: null, xp: 0,
               meta: Object.assign({}, prev.meta, { review: true }), resultHtml: null };
      return quiz;
    }
    function quitQuiz() { quiz = null; }
    function selectChoice(i) {
      if (!quiz || quiz.feedback || quiz.i >= quiz.questions.length) return -1;
      const q = quiz.questions[quiz.i];
      if (!(i >= 0 && i < q.o.length)) return -1;
      quiz.sel = i;
      return i;
    }
    function viewQuiz(mode, args) {
      const id = args[0] || '';
      if (!canPlay(mode))
        return '<div class="card empty"><h2>استنفدت محاولات الاختبار مؤقتًا</h2>' +
          '<p class="mut">التدريب متاح دائمًا، والقلوب تُسترد مع الوقت أو بإجابات صحيحة.</p>' +
          '<a class="btn" href="#/practice/' + esc(id) + '">تدرّب الآن</a></div>';
      if (!quiz || quiz.rk !== quizRouteKey(mode, args)) startQuiz(mode, id, args);
      if (!quiz)
        return '<div class="card empty"><h2>' + (mode === 'practice' ? 'التدريب' : 'الاختبار') +
          '</h2><p class="mut">مولّد أسئلة هذه المادة يُوصَل عند ترحيلها (إضافة مادة).</p></div>';
      if (quiz.i >= quiz.questions.length) return finishQuiz();
      const q = quiz.questions[quiz.i], fb = quiz.feedback, total = quiz.questions.length;
      const pc = Math.round((quiz.i + (fb ? 1 : 0)) / total * 100);
      let h = '<div class="qz" data-eng-quiz><div class="qbar">' +
        '<a class="eng-quit" href="' + esc(quiz.meta.back || '#/home') + '" data-eng-quit ' +
        'aria-label="إنهاء الاختبار والعودة">✕</a>' +
        '<div class="track" role="progressbar" aria-label="التقدّم في الاختبار" aria-valuemin="0" ' +
        'aria-valuemax="100" aria-valuenow="' + pc + '"><div class="fill" style="width:' + pc + '%"></div></div>' +
        '<span class="pill" aria-label="القلوب">♥ <b>' + num(hearts()) + '</b></span></div>' +
        '<p class="mut small">السؤال ' + num(quiz.i + 1) + ' من ' + num(total) + '</p>';
      if (q.pre) h += '<div class="mut small">' + qHtml(q.pre) + '</div>';
      h += '<div class="q" id="eng-q" tabindex="-1" data-eng-focus>' + qHtml(q.q) +
        (q.say && hooks.sayHtml ? ' ' + (hooks.sayHtml(q.say, api) || '') : '') + '</div>';
      if (q.img) h += '<figure class="book"><img src="' + esc(q.img) + '" alt="" loading="lazy"></figure>';
      h += '<div class="choices" role="group" aria-labelledby="eng-q">' + q.o.map((o, i) => {
        let cls = 'choice', attr = '', note = '';
        if (fb) {
          attr = ' disabled';
          if (i === q.a) { cls += ' ok'; note = '<span class="sr-only"> — الإجابة الصحيحة</span>'; }
          else if (i === fb.choice) { cls += ' bad'; note = '<span class="sr-only"> — اختيارك</span>'; }
        } else {
          if (i === quiz.sel) cls += ' sel';
          attr = ' aria-pressed="' + (i === quiz.sel) + '"';
        }
        return '<button type="button" class="' + cls + '" data-eng-choice="' + i + '"' + attr + '>' +
          oHtml(q, o) + note + '</button>';
      }).join('') + '</div>';
      if (!fb) {
        h += '<div class="chk"><button type="button" class="btn big" data-eng-check' +
          (quiz.sel < 0 ? ' disabled' : '') + '>تحقّق</button></div>';
      } else {
        const last = quiz.i + 1 >= total;
        const title = fb.ok ? PRAISE[(quiz.ok - 1) % PRAISE.length]
          : 'الإجابة الصحيحة: ' + oHtml(q, q.o[q.a]);
        h += '<div class="eng-fb ' + (fb.ok ? 'ok' : 'bad') + '" role="status" aria-live="polite">' +
          '<p class="eng-fb-title"><span aria-hidden="true">' + (fb.ok ? '✓ ' : '✗ ') + '</span>' +
          '<b>' + title + '</b></p>' +
          (fb.explain ? '<p class="eng-fb-ex">' + esc(fb.explain) + '</p>' : '') +
          '<button type="button" class="btn ' + (fb.ok ? 'ok' : 'bad') + '" data-eng-next>' +
          (last ? 'اعرض النتيجة' : 'التالي') + '</button></div>';
      }
      return h + '</div>';
    }
    /* يسجّل الإجابة ويُظهر التغذية الراجعة؛ لا ينتقل إلى السؤال التالي
       (nextQuestion يفعل). بلا وسيط: الخيار المختار (selectChoice).
       إجابة ثانية على السؤال نفسه لا تُحسب مرتين. */
    function answerQuiz(choice) {
      if (!quiz || quiz.i >= quiz.questions.length) return null;
      const q = quiz.questions[quiz.i];
      if (quiz.feedback) return { ok: quiz.feedback.ok, explain: quiz.feedback.explain,
        done: quiz.i + 1 >= quiz.questions.length, repeated: true };
      if (choice == null) choice = quiz.sel;
      if (!(choice >= 0 && choice < q.o.length)) return null;
      const ok = choice === q.a;
      state.qs = (state.qs || 0) + 1;
      if (ok) {
        state.ok = (state.ok || 0) + 1;
        quiz.ok++; quiz.correctRun++;
        /* اليومي يُحسب عند الإنهاء فقط (score*5+20 في app.js:255). */
        const per = quiz.mode === 'daily' ? 0
          : quiz.mode === 'practice' ? manifest.scoring.practice
          : quiz.mode === 'review' ? manifest.scoring.review : manifest.scoring.quiz;
        if (per) quiz.xp += addXP(per);
        /* استرداد فوري (ui7): كل instantEvery إجابات صحيحة متتالية +1 قلب. */
        const every = manifest.hearts.instantEvery;
        if (every && quiz.correctRun % every === 0 && hearts() < manifest.hearts.max) gainHeart(1);
      } else {
        quiz.correctRun = 0;
        quiz.wrong.push(q);
        /* core.js:84 يُنقص قلبًا عند كل خطأ في أي اختبار (loseIn:'all')؛
           ui7 في الاختبار والتحدّي فقط. */
        const lose = manifest.hearts.loseIn || ['quiz', 'daily'];
        if (lose === 'all' || lose.includes(quiz.mode)) loseHeart();
      }
      quiz.sel = choice;
      quiz.feedback = { choice, ok, explain: q.ex || '' };
      save();
      return { ok, explain: q.ex || '', done: quiz.i + 1 >= quiz.questions.length };
    }
    function nextQuestion() {
      if (!quiz || !quiz.feedback) return null;
      quiz.i++; quiz.feedback = null; quiz.sel = -1;
      return { done: quiz.i >= quiz.questions.length };
    }
    function endCopy(pc) {
      if (pc >= 90) return ['ممتاز!', 'إجاباتك دقيقة. تابع إلى الدرس التالي.'];
      if (pc >= manifest.masteryThreshold)
        return ['عمل جيّد', 'أحسنت. راجع ما أخطأت فيه لتقترب من العلامة الكاملة.'];
      return ['نتعلّم من الخطأ', 'لا بأس، الخطأ جزء من التعلّم. راجع الإجابات الصحيحة ثم حاول مرّة أخرى.'];
    }
    function finishQuiz() {
      if (quiz.resultHtml) return quiz.resultHtml; /* الإنهاء مرة واحدة لا مع كل رسم */
      const total = quiz.questions.length;
      const pc = total ? Math.round(quiz.ok / total * 100) : 0;
      const m = quiz.meta || {};
      /* +20 لعلامة كاملة في كل نشاط إلا التحدّي اليومي (core.js:89). */
      if (quiz.mode !== 'daily' && pc === 100 && manifest.scoring.quizPerfectBonus)
        quiz.xp += addXP(manifest.scoring.quizPerfectBonus);
      if (quiz.mode === 'daily' && manifest.scoring.dailyPer)
        quiz.xp += addXP(quiz.ok * manifest.scoring.dailyPer + (manifest.scoring.dailyBase || 0));
      if (m.key && !m.review) markDone(m.key, pc);
      if (manifest.preset === 'core') {
        /* شكل سجلّ core.js:89 حرفيًا {t,k,n,pc[,review]} بحدّ ٢٠٠ — يقرؤه
           المحرك القديم (آخر نشاط في التقرير) وlearner.js كما هو. */
        const entry = { t: now(), k: m.key || '', n: m.title || '', pc };
        if (m.review) entry.review = true;
        state.log.push(entry);
        if (state.log.length > 200) state.log.shift();
      } else {
        state.quizzes.push({ id: quiz.id, mode: quiz.mode, score: pc, at: new Date(now()).toISOString() });
        state.log.push({ id: quiz.id, score: pc, at: today() });
      }
      const wrong = quiz.wrong.slice();
      quiz.lastWrong = wrong;
      save();
      const copy = endCopy(pc), good = pc >= manifest.masteryThreshold;
      const img = manifest.endImages && (good ? manifest.endImages.good : manifest.endImages.retry);
      const back = m.back || '#/home';
      const lessonLink = '#/lesson/' + quiz.id;
      const reviewLesson = !good && !m.review && !!lessonById[quiz.id];
      quiz.resultHtml = '<div class="card eng-end" data-eng-end>' +
        (img ? '<img src="' + esc(img) + '" alt="" width="150" height="150">' : '') +
        '<h2 tabindex="-1" data-eng-focus>' + copy[0] + '</h2>' +
        '<p>' + copy[1] + '</p>' +
        '<div class="eng-stats"><div><b>' + num(pc) + '٪</b><span>الدقّة</span></div>' +
        '<div><b>' + num(quiz.ok) + ' / ' + num(total) + '</b><span>إجابات صحيحة</span></div>' +
        '<div><b>+' + num(quiz.xp) + '</b><span>نقاط</span></div></div>' +
        (m.review ? '<p class="mut">هذا تدريب لتصحيح الأخطاء، ولا يغيّر نتيجة إتقان الدرس أو النشاط.</p>' : '') +
        (wrong.length ? '<div class="card eng-wrong"><b>راجع هذه:</b><ul>' + wrong.map(q =>
          '<li>' + esc(plain(q.q)) + ' — <b>' + oHtml(q, q.o[q.a]) + '</b>' +
          (q.ex ? '<br><span class="mut small">' + esc(q.ex) + '</span>' : '') + '</li>').join('') +
          '</ul></div>' : '') +
        '<div class="row eng-end-actions">' +
        (wrong.length ? '<button type="button" class="btn acc" data-eng-retry>أعِد الأخطاء</button>' : '') +
        /* دون الإتقان في درس: الطريق التالي مراجعة الدرس نفسه. */
        (reviewLesson && back !== lessonLink
          ? '<a class="btn alt" href="' + esc(lessonLink) + '">راجع الدرس</a>' : '') +
        '<a class="btn" href="' + esc(back) + '">' +
        (reviewLesson && back === lessonLink ? 'راجع الدرس' : 'متابعة') + '</a></div></div>';
      return quiz.resultHtml;
    }

    /* ---------- سجلّ المسارات والإضافات ---------- */
    const routes = {
      home: viewHome,
      unit: viewUnit,
      lesson: viewLesson,
      basics: viewBasics,
      practice: args => viewQuiz('practice', args),
      quiz: args => viewQuiz('quiz', args),
      review: args => viewQuiz('review', args),
      daily: args => viewQuiz('daily', args),
      play: args => viewCollection('adventures', args),
      adv: args => viewCollection('adventures', args),
      lab: args => viewCollection('lab', args),
      ach: viewAch,
      report: viewReport,
      /* diag/game قدرتان خاصتان بمادة (رحلة تحديد مستوى/سباق أعداد في
         ui7) — بلا إضافة مسجّلة يعرضان بطاقة توضيح لا صفحة مكسورة. */
      diag: () => pluginCard('رحلة تحديد المستوى'),
      game: () => pluginCard('سباق الأعداد')
    };
    function pluginCard(title) {
      return '<div class="card empty"><h2>' + esc(title) + '</h2>' +
        '<p class="mut">هذه القدرة خاصة بالمادة وتُوصَل كإضافة عند ترحيلها.</p>' +
        '<a class="btn" href="#/home">العودة إلى رحلتي</a></div>';
    }
    const tabs = Object.assign({}, TABS);
    function registerRoute(name, fn, tab) {
      routes[name] = fn;
      if (tab) tabs[name] = tab;
    }
    /* نقطة حقن الإضافات — مقابل window.V4/ZAYTOUN_UI في app.js:399-401،
       لكن صريحة: الإضافة تستلم واجهة المحرك وتسجّل مساراتها. */
    function plugin(fn) { if (typeof fn === 'function') fn(api); }

    function render(hash) {
      const route = parseRoute(hash == null
        ? (typeof location !== 'undefined' ? location.hash : '#/home') : hash);
      const fn = routes[route.requested] || routes[route.name] || routes.home;
      /* اختبار منتهٍ لا يُعاد عرض نتيجته عند العودة إلى مساره لاحقًا:
         مغادرة المسار تُنهيه، فالزيارة التالية تبدأ اختبارًا جديدًا. */
      if (quiz && quiz.resultHtml && quiz.rk !== quizRouteKey(route.name, route.args)) quiz = null;
      const html = fn(route.args, api);
      return { route, tab: tabs[route.requested] || tabs[route.name] || 'home',
               html: html == null ? '' : String(html) };
    }

    /* الربط بالمتصفح: hashchange + نقرات الاختبار/البحث/الصوت/CSV.
       لا يُستدعى إلا من صفحة المادة عند الترحيل (الخطوة 5). */
    function mount(el) {
      if (typeof document === 'undefined') throw new Error('ENGINE.mount requires a browser document');
      const root = typeof el === 'string' ? document.querySelector(el) : el;
      if (!root) throw new Error('ENGINE.mount: root element not found');
      const paint = () => {
        const out = render();
        root.innerHTML = '<div class="eng page">' + out.html + '</div>';
        document.querySelectorAll('.tabs a[data-t]').forEach(a =>
          a.classList.toggle('on', a.dataset.t === out.tab));
        if (hooks.afterRender) hooks.afterRender(out, api);
      };
      root.addEventListener('click', e => {
        if (handleQuizClick(api, e, paint, root)) return;
        const sayBtn = e.target.closest('[data-eng-say]');
        if (sayBtn && content.audio && content.audio.map) {
          const file = content.audio.map[sayBtn.dataset.engSay];
          if (file) new Audio((content.audio.base || 'audio/') + file).play().catch(() => {});
          return;
        }
        if (e.target.closest('[data-eng-csv]')) {
          const blob = new Blob(['\ufeff' + csvOf(reportRows())], { type: 'text/csv;charset=utf-8' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'report-' + (manifest.ap || manifest.subject || 'subject') + '.csv';
          a.click();
          URL.revokeObjectURL(a.href);
        }
      });
      root.addEventListener('input', e => {
        if (!e.target.matches('[data-eng-search]')) return;
        const q = e.target.value.trim();
        let visible = 0;
        root.querySelectorAll('[data-search]').forEach(card => {
          const show = !q || card.dataset.search.includes(q);
          card.hidden = !show;
          if (show) visible++;
        });
        const empty = root.querySelector('[data-eng-empty]');
        if (empty) empty.hidden = visible > 0;
      });
      window.addEventListener('hashchange', paint);
      paint();
      return api;
    }

    const api = {
      manifest, content, state, units, unitById, lessonById,
      save, reload, writer: writeRaw, addXP, hearts, loseHeart, gainHeart, canPlay, level,
      rankName: () => rankName(level().level, manifest),
      statusOf, markDone, grantAch, summary, reportRows,
      parseRoute, render, mount, registerRoute, plugin,
      startQuiz, answerQuiz, selectChoice, nextQuestion, retryWrong, quitQuiz,
      quizState: () => quiz,
      esc, num
    };
    (opts.plugins || []).forEach(plugin);
    return api;
  }

  /* ---------- نقرات الاختبار (مشتركة بين mount وpilot.js) ----------
     الاختيار يحدّث الأزرار في مكانها دون إعادة رسم (فلا يقفز التركيز)؛
     «تحقّق» يرسم التغذية الراجعة وينقل التركيز إلى «التالي»؛ «التالي»
     يرسم السؤال التالي (أو النتيجة) وينقل التركيز إليه ليقرأه قارئ الشاشة.
     يعيد true إن عالج النقرة. */
  function focusIn(root, sel) {
    const el = root && root.querySelector && root.querySelector(sel);
    if (el && el.focus) try { el.focus({ preventScroll: false }); } catch (e) { el.focus(); }
    return el || null;
  }
  function handleQuizClick(api, e, repaint, root) {
    const t = e && e.target;
    if (!t || !t.closest) return false;
    const choice = t.closest('[data-eng-choice]');
    if (choice) {
      if (choice.disabled) return true;
      const i = api.selectChoice(+choice.dataset.engChoice);
      if (i < 0) return true;
      const box = choice.closest('[data-eng-quiz]') || root;
      box.querySelectorAll('[data-eng-choice]').forEach(b => {
        const on = b === choice;
        b.classList.toggle('sel', on);
        b.setAttribute('aria-pressed', String(on));
      });
      const chk = box.querySelector('[data-eng-check]');
      if (chk) chk.disabled = false;
      return true;
    }
    if (t.closest('[data-eng-check]')) {
      const box = t.closest('[data-eng-quiz]') || root;
      const picked = box.querySelector('[data-eng-choice].sel');
      const qEl = box.querySelector('#eng-q');
      const qz = api.quizState(), cur = qz && qz.questions[qz.i];
      const r = api.answerQuiz();
      /* سجلّ تقرير الأهل (report-log.js) يراقب صنف ok/bad على الزر المضغوط؛
         هنا يُعاد رسم الأزرار، فتُمرَّر الإجابة إليه صراحة قبل إعادة الرسم. */
      const rep = typeof window !== 'undefined' && window.BUSTAN_REPORT;
      if (r && !r.repeated && picked && rep && rep.record) {
        try {
          const tmp = document.createElement('div');
          tmp.innerHTML = cur ? String(cur.o[cur.a]) : '';
          rep.record(picked, r.ok, { q: qEl ? qEl.textContent : '', c: tmp.textContent });
        } catch (err) { /* التقرير تجميلي ولا يوقف الاختبار */ }
      }
      if (r) { repaint(); focusIn(root, '[data-eng-next]'); }
      return true;
    }
    if (t.closest('[data-eng-next]')) {
      if (api.nextQuestion()) { repaint(); focusIn(root, '[data-eng-focus]'); }
      return true;
    }
    if (t.closest('[data-eng-retry]')) {
      if (api.retryWrong()) { repaint(); focusIn(root, '[data-eng-focus]'); }
      return true;
    }
    if (t.closest('[data-eng-quit]')) { api.quitQuiz(); return false; } /* الرابط يكمل التنقّل */
    return false;
  }

  const ENGINE = {
    VERSION: 'p4-feedback-1',
    PRESETS, ALIASES, KNOWN, TABS,
    parseRoute, levelFor, rankName, heartsAfter, canPlayHearts,
    normalizeProgress, serializeProgress, updateStreak, normalizeDate,
    csvOf, esc, arDigits, createEngine, handleQuizClick
  };
  if (typeof window !== 'undefined') window.ENGINE = ENGINE;
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
})();
