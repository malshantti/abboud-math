/* يضع ما نُشر من لوحة الإدارة فوق دروس الموقع: دروس معدّلة، وترتيب، ودروس مخفية.
   الملف المنشور content-live/<المادة>/current.js يستدعي BUSTAN_LIVE، ويكتبه الخادم (backend/app/Support/LiveContent.php).
   - يُحمَّل بعد content.js وقبل بقية ملفات المادة، فتقرأ كل الملفات الدروس بعد الدمج ولا تعرف به.
   - إن غاب الملف أو كان ناقصًا أو لم تطابق بصمته، بقيت دروس الموقع كما هي. ودرس معدّل ينقصه شيء يبقى أصله.
   - لا يغيّر معرّف أي درس، ولا يلمس تقدّم الطفل المحفوظ: الدرس المخفي لا يُعرض ولا يُعدّ، وتقدّمه يعود معه إن عاد. */
(function (root) {
  'use strict';
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /* كما في LiveContent::hash: مجموعا FNV-1a وطول النص. */
  function hash(s) {
    let a = 0x811c9dc5, b = 0x9dc5811c; const n = s.length;
    for (let i = 0; i < n; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + i), 0x01000193); }
    const hex = x => (x >>> 0).toString(16).padStart(8, '0');
    return hex(a) + hex(b) + '-' + n;
  }
  const read = (sum, text) => { if (typeof text !== 'string' || hash(text) !== sum) return null; const d = JSON.parse(text); return isObj(d) ? d : null; };

  /* كما في LiveContent::slots: ما ذُكر في الترتيب يأخذ أماكنه نفسها بالترتيب الجديد، وما لم يُذكر يبقى في مكانه. */
  function slots(list, order, id) {
    const at = new Map(list.map(x => [String(id(x)), x])), want = [...new Set((Array.isArray(order) ? order : []).map(String))].filter(k => at.has(k)), named = new Set(want);
    let n = 0; return list.map(x => named.has(String(id(x))) ? at.get(want[n++]) : x);
  }

  /* كما في LiveContent::fits: المعرّف نفسه، وكل حقل في الأصل موجود بنوعه، ولا قائمة أُفرغت. */
  const kind = v => v == null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  const fits = (a, b) => isObj(a) && isObj(b) && a.id === b.id && Object.keys(b).every(k => kind(a[k]) === kind(b[k]) && !(Array.isArray(b[k]) && b[k].length && !a[k].length) && !(typeof b[k] === 'string' && b[k].trim() && !a[k].trim()));

  /* يعمل على المتغيّر حين يعرّفه ملفه، قبل أن يقرأه الملف الذي بعده؛ وفورًا إن كان معرّفًا. */
  function when(name, fn) {
    const run = v => { try { fn(v); } catch (e) {} };
    if (root[name] !== undefined) { run(root[name]); return; }
    Object.defineProperty(root, name, { configurable: true, enumerable: true, get: () => undefined,
      set(v) { Object.defineProperty(root, name, { configurable: true, enumerable: true, writable: true, value: v }); run(v); } });
  }

  /* فهرس الدروس (learner-index.js) الذي تحسب منه الصفحة الرئيسية الدرس التالي ونسبة الإنجاز. */
  function patchIndex(d, x) {
    if (!d || !Array.isArray(d.l) || !isObj(x)) return;
    const off = new Set((x.off || []).map(String)), titles = isObj(x.titles) ? x.titles : {}, left = slots(d.l, x.order, r => r[0]).filter(r => !off.has(String(r[0])));
    if (left.length) d.l = left.map(r => own(titles, r[0]) && titles[r[0]] ? [r[0], String(titles[r[0]]), ...r.slice(2)] : r);
  }

  function apply(subject, release, sum, text) {
    const C = root.CFG || {}, U = root.UNITS;
    if (subject !== 'g' + C.grade + '-' + C.subject || !Array.isArray(U) || !U.length || !U.every(u => Array.isArray(u.les))) return;
    const d = read(sum, text); if (!d) return;
    const state = { subject, release, lessons: [], skipped: [], off: [] };
    const lessons = isObj(d.lessons) ? d.lessons : {}, order = isObj(d.order) ? d.order : {}, hidden = isObj(d.hidden) ? d.hidden : {};
    const hideU = new Set((hidden.units || []).map(String)), hideL = new Set((hidden.lessons || []).map(String)), byUnit = isObj(order.lessons) ? order.lessons : {};
    /* نحسب النتيجة كلها أولًا، ثم نضعها دفعة واحدة. */
    const changed = [], bank = {}, titles = {};
    for (const u of U) for (const l of u.les) {
      if (!own(lessons, l.id)) continue;
      const x = lessons[l.id];
      if (!isObj(x) || !fits(x.data, l)) { state.skipped.push(l.id); continue; }
      changed.push([l, x.data]); state.lessons.push(l.id); titles[l.id] = String(x.data.t || '').replace(/\s+/g, ' ').trim();
      if (Array.isArray(x.qbank)) bank[l.id] = x.qbank;
    }
    let plan = slots(U, order.units, u => u.id).map(u => {
      const all = slots(u.les, own(byUnit, u.id) ? byUnit[u.id] : [], l => l.id);
      return { u, all, les: hideU.has(String(u.id)) ? [] : all.filter(l => !hideL.has(String(l.id))) };
    });
    /* جزء كامل بلا دروس صفحة فارغة: نُبقي دروسه (الخادم يرفض نشره أصلًا). */
    const parts = new Set(plan.filter(p => p.les.length).map(p => p.u.part));
    plan = plan.map(p => parts.has(p.u.part) ? p : { u: p.u, all: p.all, les: p.all });
    const off = new Set(plan.flatMap(p => p.all.filter(l => !p.les.includes(l)).map(l => String(l.id))));
    state.off = [...off];

    for (const [l, data] of changed) { for (const k of Object.keys(l)) delete l[k]; Object.assign(l, data); }
    for (const p of plan) p.u.les.splice(0, p.u.les.length, ...p.les);
    U.splice(0, U.length, ...plan.filter(p => p.les.length).map(p => p.u));

    if (Object.keys(bank).length) when('QBANK', q => { if (isObj(q)) Object.assign(q, bank); });
    if (off.size) when('LAB', lab => {
      if (!lab || !Array.isArray(lab.items)) return;
      lab.items = lab.items.filter(it => !Array.isArray(it.les) || !it.les.length || it.les.some(id => !off.has(String(id))));
      lab.items.forEach(it => { if (Array.isArray(it.les)) it.les = it.les.filter(id => !off.has(String(id))); });
    });
    const now = U.flatMap(u => u.les.map(l => l.id));
    when('BUSTAN_LESSONS', b => patchIndex(b && b.subjects && b.subjects[subject], { off: state.off, order: now, titles }));
    root.BUSTAN_LIVE_STATE = state;
  }

  root.BUSTAN_LIVE = (...a) => { try { apply(...a); } catch (e) {} };
  /* الصفحة الرئيسية: content-live/index-current.js */
  root.BUSTAN_LIVE_INDEX = (sum, text) => { try { const d = read(sum, text); if (d) when('BUSTAN_LESSONS', b => { for (const k of Object.keys(d)) patchIndex(b && b.subjects && b.subjects[k], d[k]); }); } catch (e) {} };
  if (typeof module === 'object' && module.exports) module.exports = { hash, slots, fits };
})(typeof window !== 'undefined' ? window : globalThis);
