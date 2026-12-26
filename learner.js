/* نموذج المتعلّم (قراءة فقط): يحوّل حفظ كل مادة، بأشكاله الخمسة، إلى ملخّص واحد SubjectSummary.
   لا يكتب في مفاتيح المواد أبدًا، ولا يغيّر شكلها. قائمة الدروس وعناوينها من learner-index.js (يولّدها tools/build-learner-index.cjs).
   العائلات:
   - early (g1، g2): {version:1, completed:{id:{at,attempts}}, rounds, last}؛ الرابط #/home?l=<id> يفتح فصل الدرس ثم الدرس نفسه (early.js).
   - g3 (g3/shared/core.js + g3.js) وcore (core.js + les.js، والمحرّك المشترك assets/engine بالمفتاح نفسه): done{id:%} و(في المحرّك) skills{id:{status,best,lastAt}}؛ الإتقان ≥ ٧٠٪؛ المسار #/u/<id> (المحرّك يقبله بديلًا لـ #/lesson/<id>).
   - sec (العربية ٦ و٨ على core.js): الأقسام done{"U:k":%}؛ المسار #/u/U/k.
   - ui7m (رياضيات ٦ و٨): skills{id:{status:'mastered'|…,best,lastAt}}؛ المسار #/lesson/<id>.
   - ui7e (إنجليزية ٦ و٨): units{id:{quiz:{best}}}، الإتقان ≥ ٨٠٪؛ المسار #/u/<id>. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.LEARNER = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const SU = { math: 'الرياضيات', arabic: 'اللغة العربية', english: 'اللغة الإنجليزية', science: 'العلوم والحياة', life: 'التربية الوطنية والحياتية' };
  const MASTERY = { early: 1, g3: 80, core: 70, sec: 70, ui7m: 80, ui7e: 80 };
  const index = idx => (idx || (root && root.BUSTAN_LESSONS && root.BUSTAN_LESSONS.subjects) || {});
  const parse = raw => {
    if (raw == null || raw === '') return {};
    if (typeof raw === 'object') return raw && !Array.isArray(raw) ? raw : {};
    try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
  };
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const num = v => (typeof v === 'number' && isFinite(v)) ? v : (typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : null);
  /* تاريخ بلا ساعة (YYYY-MM-DD، كما تكتبه إنجليزية ٦ و٨) يُقرأ يومًا محليًا، لا منتصف ليل UTC. */
  const DAY = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
  const time = v => { if (typeof v === 'number' && isFinite(v) && v > 0) return v; if (typeof v === 'string') { const d = DAY.exec(v); if (d) return new Date(+d[1], d[2] - 1, +d[3]).getTime(); const t = Date.parse(v); return isFinite(t) ? t : null; } return null; };
  const later = (a, b) => (a == null ? b : b == null ? a : Math.max(a, b));
  /* نجوم الدرس ٠–٣ من نتيجته: ٣ للمتقن بـ ٩٠٪ فأكثر (أو المكتمل في early)، ٢ للمتقن، ١ لمحاولة لم تبلغ الإتقان. */
  const starsOf = (done, score) => done ? (score == null || score >= 90 ? 3 : score >= 70 ? 2 : 1) : (score > 0 ? 1 : 0);

  const HASH = {
    early: id => '#/home?l=' + encodeURIComponent(id),
    g3: id => '#/u/' + encodeURIComponent(id),
    core: id => '#/u/' + encodeURIComponent(id),
    sec: id => '#/u/' + id.split(':').map(encodeURIComponent).join('/'),
    ui7m: id => '#/lesson/' + encodeURIComponent(id),
    ui7e: id => '#/u/' + encodeURIComponent(id)
  };
  function lessonHref(code, id, idx) {
    const d = index(idx)[code]; if (!d) return null;
    return '/' + d.p + (id == null ? '' : HASH[d.f](String(id)));
  }
  /* المسار الحالي → معرّف الدرس، إن كان صفحة درس معروف في هذه المادة. */
  function lessonFromHash(code, hash, idx) {
    const d = index(idx)[code]; if (!d) return null;
    const h = String(hash || ''), dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
    let id = null, m;
    if (d.f === 'sec') { m = h.match(/^#\/u\/([^/]+)\/([^/?#]+)/); if (m) id = dec(m[1]) + ':' + dec(m[2]); }
    else if (d.f === 'early') { m = h.match(/^#\/home\?l=([^&#]+)/); if (m) id = dec(m[1]); }
    else if ((m = h.match(/^#\/(?:u|lesson)\/([^/?#]+)/))) id = dec(m[1]);
    return id && d.l.some(l => l[0] === id) ? id : null;
  }
  function codeFromPath(pathname) {
    const m = String(pathname || '').match(/\/g(\d+)\/([a-z]+)\//);
    return m ? 'g' + m[1] + '-' + m[2] : null;
  }

  /* حالة كل درس: {done, score, t}. لا يرمي أبدًا: أي حقل تالف يُعامل كأنه غير موجود. */
  function lessonStates(code, raw, idx) {
    const d = index(idx)[code]; if (!d) return null;
    const s = parse(raw), out = {}; let last = null, updated = null;
    /* day: حين لا يُعرف من الوقت إلا اليوم (YYYY-MM-DD)، فيحكم الكاشف بحداثته باليوم لا بالدقائق. */
    const put = (id, done, score, t, day) => { out[id] = { done: !!done, score: score == null ? null : Math.max(0, Math.min(100, Math.round(score))), t: t || null }; if (day) out[id].day = day; updated = later(updated, t); };
    if (d.f === 'early') {
      const ok = s.version === 1, rec = ok ? obj(s.completed) : {};
      /* شروط early.js normalize نفسها: تاريخ صالح وعدد محاولات صحيح بين ١ و١٠٠٠٠. */
      const at = id => { const r = rec[id]; return r && typeof r === 'object' && typeof r.at === 'string' && Number.isInteger(r.attempts) && r.attempts > 0 && r.attempts <= 10000 ? time(r.at) : null; };
      for (const [id] of d.l) {
        let t = at(id), done = Object.prototype.hasOwnProperty.call(rec, id) && t != null;
        const best = done && Number.isInteger(rec[id].best) && rec[id].best >= 0 && rec[id].best <= 100 ? rec[id].best : null;
        for (const old of (d.m && d.m[id]) || []) { const o = at(old); if (o != null) { done = true; t = later(t, o); } }
        put(id, done, best, t);
      }
      if (ok && typeof s.last === 'string' && out[s.last]) last = s.last;
    } else if (d.f === 'g3' || d.f === 'core' || d.f === 'sec') {
      const done = obj(s.done), skills = obj(s.skills), times = {};
      const mark = (id, t) => { if (id && t) times[id] = later(times[id], t); };
      (Array.isArray(s.log) ? s.log : []).forEach(e => { if (!e || typeof e !== 'object' || e.review) return; mark(e.k || e.id, time(e.t) || time(e.at)); });
      (Array.isArray(s.quizzes) ? s.quizzes : []).forEach(e => { if (e && typeof e === 'object') mark(e.id, time(e.at)); });
      for (const [id] of d.l) {
        const pc = num(done[id]), sk = obj(skills[id]), best = num(sk.best);
        const score = pc != null ? pc : best;
        /* الثالث: ٨٠٪، ولا يُسحب إتقان قديم (٧٠٪): علامة seen['ms:'+id]، أو بيانات لم تفتحها حلقته بعد (بلا ll) — قاعدة g3/shared/loop.js mastered نفسها. */
        const old = d.f === 'g3' && (!!obj(s.seen)['ms:' + id] || (!(typeof s.ll === 'number' && isFinite(s.ll)) && pc != null && pc >= 70));
        const isDone = (pc != null && pc >= MASTERY[d.f]) || old || sk.status === 'mastered';
        put(id, isDone, score, later(times[id] || null, time(sk.lastAt)));
      }
    } else if (d.f === 'ui7m') {
      const skills = obj(s.skills);
      for (const [id] of d.l) { const sk = obj(skills[id]); put(id, sk.status === 'mastered', num(sk.best), time(sk.lastAt)); }
    } else if (d.f === 'ui7e') {
      const units = obj(s.units), times = {}, days = {};
      (Array.isArray(s.log) ? s.log : []).forEach(e => { if (!e || typeof e !== 'object' || !e.u) return; times[e.u] = later(times[e.u], time(e.d));
        if (typeof e.d === 'string' && DAY.test(e.d) && !(days[e.u] > e.d)) days[e.u] = e.d; });
      for (const [id] of d.l) { const q = obj(obj(units[id]).quiz), best = num(q.best); put(id, best != null && best >= MASTERY.ui7e, best, times[id] || null, days[id]); }
    }
    if (!last) { let bt = null; for (const id in out) if (out[id].t != null && (bt == null || out[id].t > bt)) { bt = out[id].t; last = id; } }
    return { family: d.f, lessons: out, last, updatedAt: updated };
  }

  function summarize(code, raw, idx) {
    const d = index(idx)[code];
    const m = String(code || '').match(/^g(\d+)-([a-z]+)$/);
    const base = { subject: code, grade: m ? +m[1] : null, title: m ? (SU[m[2]] || m[2]) : String(code), done: 0, total: 0, percent: 0, stars: 0, lastLesson: null, nextLesson: null, updatedAt: null };
    if (!d) return base;
    const st = lessonStates(code, raw, idx), L = st.lessons;
    const ref = row => ({ id: row[0], title: row[1], unit: d.u ? d.u[row[2]] || '' : '', href: lessonHref(code, row[0], idx) });
    let done = 0, stars = 0;
    for (const row of d.l) { const x = L[row[0]]; if (x.done) done++; stars += starsOf(x.done, x.score); }
    /* الدرس التالي: أول درس غير مكتمل بترتيب الكتاب؛ early يتخطّى الاختياري أولًا كما يفعل early.js. */
    const open = d.l.filter(r => !L[r[0]].done);
    const next = open.find(r => !r[3]) || open[0] || null;
    const lastRow = st.last ? d.l.find(r => r[0] === st.last) : null;
    return Object.assign(base, {
      done, total: d.l.length, percent: d.l.length ? Math.round(done / d.l.length * 100) : 0, stars,
      lastLesson: lastRow ? ref(lastRow) : null, nextLesson: next ? ref(next) : null, updatedAt: st.updatedAt
    });
  }
  function lessonTitle(code, id, idx) { const d = index(idx)[code]; const r = d && d.l.find(x => x[0] === id); return r ? r[1] : null; }
  function codes(idx) { return Object.keys(index(idx)); }

  /* التخزين لكل طفل: المفاتيح المسجّلة في PROFILES.PER تمرّ عبر readProgress/writer كما تفعل المواد.
     مفتاح غير مسجّل بعد (مثل bustan_journal_v1 قبل أن يضيفه فريق المزامنة) يُحفظ في خانة الطفل نفسها bustan_p_<id>__<key>
     ونُبقي النسخة العاملة مطابقة لها، فيبقى صحيحًا قبل التسجيل وبعده. دون ملف طالب (زائر): المفتاح العادي. */
  const LS = () => { try { return root.localStorage || null; } catch (e) { return null; } };
  const lsGet = k => { const s = LS(); try { return s ? s.getItem(k) : null; } catch (e) { return null; } };
  const lsSet = (k, v) => { const s = LS(); try { if (!s) return false; if (v == null) s.removeItem(k); else s.setItem(k, v); return true; } catch (e) { return false; } };
  const writers = {};
  const store = {
    profile() { const P = root.PROFILES; try { return P && P.current ? P.current() : null; } catch (e) { return null; } },
    registered(key) { const P = root.PROFILES; return !!(P && Array.isArray(P.PER) && P.PER.includes(key)); },
    slot(id, key) { return 'bustan_p_' + id + '__' + key; },
    get(key) {
      const P = root.PROFILES, p = store.profile();
      if (!p) return P && P.readProgress ? P.readProgress(key) : lsGet(key);
      if (store.registered(key)) { const v = P.readProgress(key); return v != null ? v : lsGet(store.slot(p.id, key)); }
      return lsGet(store.slot(p.id, key));
    },
    set(key, value) {
      const P = root.PROFILES, p = store.profile();
      if (!p) return Promise.resolve(lsSet(key, value));
      if (store.registered(key) && P.writer) {
        const w = writers[p.id + '|' + key] || (writers[p.id + '|' + key] = P.writer(key));
        return Promise.resolve(w(value));
      }
      const ok = lsSet(store.slot(p.id, key), value);
      if (ok) lsSet(key, value);
      return Promise.resolve(ok);
    },
    /* خانة الطفل هي المرجع دائمًا: طبقة المتعلّم وحدها تكتب هذا المفتاح، وتكتب الخانة أولًا (مباشرة أو عبر PROFILES.writer).
       فإن خالفتها النسخة العاملة (بقيت من أخ قبل تسجيل المفتاح في PER، أو من تبويب قديم) نعيدها لصاحب الملف الحالي.
       مسجَّلًا: لا نمسّ النسخة العاملة إن كانت الخانة فارغة (قيمة تبنّاها profiles.js من ADOPT ولم تُحفظ في الخانة بعد). */
    align(key) {
      const p = store.profile(); if (!p) return;
      const v = lsGet(store.slot(p.id, key));
      if (store.registered(key) && v == null) return;
      if (lsGet(key) !== v) lsSet(key, v);
    }
  };
  function read(code, idx) { const d = index(idx)[code]; return d ? store.get(d.k) : null; }
  function summary(code, idx) { return summarize(code, read(code, idx), idx); }

  /* ما حقّقه الطفل قبل سجلّ المتعلّم، للعرض فقط (لا يُكتب شيء): أطول سلسلة ما زالت حيّة في مواده
     (S.streak مع آخر يوم نشاط اليوم أو أمس، أو أيام إكمال الدروس في early) ونجوم دروسه من حفظ كل مادة.
     تعرض الشارة الأكبر من هذا ومن السجلّ، فلا تهبط سلسلة طفل أو نجومه إلى صفر يوم يصل السجلّ. */
  const ymd = v => { const m = typeof v === 'string' && DAY.exec(v.slice(0, 10)); return m ? +m[1] * 1e4 + +m[2] * 100 + +m[3] : null; };
  const locDay = t => { const d = new Date(t); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const utcDay = t => { const d = new Date(t); return d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
  function earlyStreak(s, now) {
    const days = new Set(Object.values(obj(s.completed)).map(r => r && typeof r.at === 'string' && time(r.at) != null ? locDay(time(r.at)) : null).filter(Boolean));
    const t = new Date(now); if (!days.has(locDay(t.getTime()))) t.setDate(t.getDate() - 1);
    let n = 0; while (days.has(locDay(t.getTime()))) { n++; t.setDate(t.getDate() - 1); }
    return n;
  }
  function legacy(idx, now) {
    now = now == null ? Date.now() : now;
    const live = [locDay(now), utcDay(now)], alive = [...live, locDay(now - 864e5), utcDay(now - 864e5)];
    let streak = 0, stars = 0, today = false;
    for (const code of codes(idx)) {
      const raw = read(code, idx); if (raw == null || raw === '') continue;
      const s = parse(raw); if (!Object.keys(s).length) continue;
      try { stars += summarize(code, s, idx).stars; } catch (e) {}
      if (index(idx)[code].f === 'early') { const n = earlyStreak(s, now); if (n > streak) streak = n; continue; }
      const n = num(s.streak), last = ymd(s.lastDay) || ymd(s.last);
      if (n > 0 && last && alive.includes(last)) { if (n > streak) streak = Math.floor(n); if (live.includes(last)) today = true; }
    }
    return { streak, stars, today };
  }

  return { SU, MASTERY, parse, summarize, lessonStates, lessonHref, lessonFromHash, lessonTitle, codeFromPath, codes, starsOf, store, read, summary, legacy };

});
