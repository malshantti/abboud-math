/* يضع ما نُشر من لوحة الإدارة فوق دروس الموقع: دروس معدّلة، وترتيب، ودروس مخفية.
   الملف المنشور content-live/<المادة>/current.js يستدعي BUSTAN_LIVE، ويكتبه الخادم (backend/app/Support/LiveContent.php).
   - يُحمَّل بعد آخر ملف محتوى في المادة وقبل بقية ملفاتها، فتقرأ كل الملفات الدروس بعد الدمج ولا تعرف به.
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

  /* كما في LiveContent::fits: المعرّف نفسه، وكل حقل في الأصل موجود بنوعه، ولا قائمة أُفرغت. ودرس من جزأين (بلا معرّف في أعلاه) يُفحص كل جزء منه كذلك. */
  const kind = v => v == null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  const whole = (a, b) => isObj(a) && isObj(b) && a.id === b.id && Object.keys(b).every(k => kind(a[k]) === kind(b[k]) && !(Array.isArray(b[k]) && b[k].length && !a[k].length) && !(typeof b[k] === 'string' && b[k].trim() && !a[k].trim()));
  const fits = (a, b) => whole(a, b) && (own(b, 'id') || Object.keys(b).every(k => !isObj(b[k]) || whole(a[k], b[k])));

  /* المادة المفتوحة الآن: من CFG، وإلا من عنوان الصفحة. */
  function here() {
    const C = root.CFG; if (C && C.grade && C.subject) return 'g' + C.grade + '-' + C.subject;
    const m = /\/g(\d+)\/([a-z]+)\//.exec((root.location && root.location.pathname) || ''); return m ? 'g' + m[1] + '-' + m[2] : '';
  }

  /* للمواد خمسة أشكال، وshape() يصفها كلها وصفًا واحدًا:
     units: الوحدات، ولكل وحدة جزؤها ودروسها. والدرس: now محتواه بالشكل المحفوظ في قاعدة البيانات، وput يضع المعدّل في مكانه نفسه.
     free: درس لا يُعدّ ولا يُدار من اللوحة (درس مدموج في غيره، أو «تمارين عامة»)، فيبقى ما بقي في وحدته درس غيره.
     extra: الأساسيات: قد تُعدَّل ولا تُخفى. keep: يضع الترتيب الجديد وما بقي من الدروس في كائنات المادة. */
  const put = (o, d) => { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, d); };
  const fill = (list, x) => { list.splice(0, list.length, ...x); };
  const row = (l, free) => ({ id: l.id, ref: l, free: !!free, now: l, name: () => l.t || l.title, put: d => put(l, d) });
  const pair = (id, now, name, free) => ({ id, ref: now.item || now.unit, free: !!free, now, name, put: d => { for (const k of Object.keys(now)) if (isObj(now[k])) put(now[k], d[k]); } });
  function shape() {
    const G1 = root.G1_COURSE, G3 = root.G3, C = root.CURR, E = root.ENC, U = root.UNITS;
    if (G1 && G1.units) return {
      units: G1.units.map(u => ({ u, id: u.id, part: u.book || u.term, rows: u.lessons.map(l => row(l, l.mergedInto)) })), extra: (G1.foundations || []).map(l => row(l)),
      keep(plan) { for (const p of plan) fill(p.u.lessons, p.left.map(r => r.ref)); fill(G1.units, plan.map(p => p.u)); }
    };
    if (G3 && G3.units) {
      /* الجزء هنا عنوان مكتوب على أول وحدة فيه فقط. */
      let part = null; const units = G3.units.map(u => ({ u, id: u.id, part: part = u.part || part, rows: u.les.map(l => row(l)) }));
      return { units, extra: (G3.basics || []).map(l => row(l)),
        keep(plan) {
          for (const p of plan) fill(p.u.les, p.left.map(r => r.ref));
          plan.forEach((p, i) => { const title = i && plan[i - 1].part === p.part ? null : p.part; if (title) p.u.part = title; else if (p.u.part) delete p.u.part; });
          fill(G3.units, plan.map(p => p.u));
        } };
    }
    if (C && C.semesters) {
      const K = root.CONTENT || {}, two = (l, free) => pair(l.id, { item: l, content: K[l.id] || null }, () => l.title, free);
      return { units: C.semesters.flatMap(s => s.units.map(u => ({ u, id: u.id, part: s.id, rows: u.lessons.map(l => two(l, /تمارين عامة/.test(l.title))) }))), extra: (C.prerequisites || []).map(l => two(l)),
        keep(plan, off) {
          for (const p of plan) fill(p.u.lessons, p.left.map(r => r.ref));
          for (const s of C.semesters) fill(s.units, plan.filter(p => p.part === s.id).map(p => p.u));
          /* درس باقٍ لا يشترط درسًا مخفيًا ولا يحيل إليه. */
          const seen = o => { for (const k of ['prerequisites', 'needed_by_lessons']) if (Array.isArray(o[k]) && o[k].some(id => off.has(String(id)))) o[k] = o[k].filter(id => !off.has(String(id))); };
          if (off.size) [...(C.prerequisites || []), ...plan.flatMap(p => p.u.lessons)].forEach(seen);
        } };
    }
    if (E && E.units) {
      const twin = n => ((root.EN_CONTENT || {}).units || []).find(x => (x.number || x.n) === n) || null;
      return { units: E.units.map(u => ({ u, id: u.id, part: u.sem, rows: [pair(u.id, { unit: u, content: twin(u.n) }, () => u.title)] })), extra: (E.found || []).map(l => row(l)),
        keep(plan, off) { fill(E.units, plan.map(p => p.u)); for (const id of off) delete E.byId[id]; } };
    }
    if (!Array.isArray(U) || !U.length) return null;
    /* أقسام الوحدة في عربية السادس والثامن: ترتيبها ثابت في الصفحة، واسم الوحدة اسم درس القراءة، فيبقى لها إن أُخفي. */
    if (U.every(u => isObj(u.sec))) return {
      fixed: true, extra: [],
      units: U.map(u => ({ u, id: u.id, part: u.part, rows: Object.keys(u.sec).map(k => {
        const s = u.sec[k], listen = k === 'read' && u.listen !== undefined;
        return { id: u.id + ':' + k, ref: k, now: listen ? { section: s, listen: u.listen } : { section: s }, name: () => s.t, put: d => { put(s, d.section); if (listen) u.listen = d.listen; } };
      }) })),
      keep(plan) {
        for (const p of plan) for (const r of p.all) if (!p.left.includes(r)) { if (r.ref === 'read') p.u.name = p.u.sec.read.t; delete p.u.sec[r.ref]; }
        fill(U, plan.map(p => p.u));
      }
    };
    return U.every(u => Array.isArray(u.les)) ? {
      units: U.map(u => ({ u, id: u.id, part: u.part, rows: u.les.map(l => row(l)) })), extra: [],
      keep(plan) { for (const p of plan) fill(p.u.les, p.left.map(r => r.ref)); fill(U, plan.map(p => p.u)); }
    } : null;
  }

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
    const S = subject === here() ? shape() : null; if (!S) return;
    const d = read(sum, text); if (!d) return;
    /* names: عنوان كل درس أو وحدة خرجت من القوائم، لصفحات تحتاجه (حفظ تقدّم الدرس في الأول والثاني، واسمه في سجلّ قديم). */
    const state = { subject, release, lessons: [], skipped: [], off: [], names: {} };
    const lessons = isObj(d.lessons) ? d.lessons : {}, order = isObj(d.order) ? d.order : {}, hidden = isObj(d.hidden) ? d.hidden : {};
    const hideU = new Set((hidden.units || []).map(String)), hideL = new Set((hidden.lessons || []).map(String)), byUnit = isObj(order.lessons) ? order.lessons : {};
    /* نحسب النتيجة كلها أولًا، ثم نضعها دفعة واحدة. */
    const changed = [], bank = {}, titles = {}, title = r => String(r.name() || '').replace(/\s+/g, ' ').trim();
    for (const r of [...S.units.flatMap(p => p.rows), ...S.extra]) {
      if (!own(lessons, r.id)) continue;
      const x = lessons[r.id];
      if (!isObj(x) || !fits(x.data, r.now)) { state.skipped.push(r.id); continue; }
      changed.push([r, x.data]); state.lessons.push(r.id);
      if (Array.isArray(x.qbank)) bank[r.id] = x.qbank;
    }
    let plan = slots(S.units, order.units, p => p.id).map(p => {
      const all = S.fixed ? p.rows : slots(p.rows, own(byUnit, p.id) ? byUnit[p.id] : [], r => r.id);
      const left = hideU.has(String(p.id)) ? [] : all.filter(r => r.free || !hideL.has(String(r.id)));
      return { ...p, all, left: left.some(r => !r.free) ? left : [] };
    });
    /* جزء كامل بلا دروس صفحة فارغة: نُبقي دروسه (الخادم يرفض نشره أصلًا). */
    const parts = new Set(plan.filter(p => p.left.length).map(p => p.part));
    plan = plan.map(p => parts.has(p.part) ? p : { ...p, left: p.all });
    const gone = plan.flatMap(p => p.all.filter(r => !p.left.includes(r))), off = new Set(gone.filter(r => !r.free).map(r => String(r.id)));
    state.off = [...off]; for (const r of gone) state.names[r.id] = title(r);
    for (const p of plan) if (!p.left.length && !own(state.names, p.id)) state.names[p.id] = title({ name: () => p.u.t || p.u.title || p.u.name });
    root.BUSTAN_LIVE_STATE = state;

    for (const [r, data] of changed) { r.put(data); if (!S.fixed) titles[r.id] = title(r); }
    S.keep(plan.filter(p => p.left.length), off);

    if (Object.keys(bank).length) when('QBANK', q => { if (isObj(q)) Object.assign(q, bank); });
    if (off.size) when('LAB', lab => {
      if (!lab || !Array.isArray(lab.items)) return;
      lab.items = lab.items.filter(it => !Array.isArray(it.les) || !it.les.length || it.les.some(id => !off.has(String(id))));
      lab.items.forEach(it => { if (Array.isArray(it.les)) it.les = it.les.filter(id => !off.has(String(id))); });
    });
    const now = plan.flatMap(p => p.left.map(r => r.id));
    when('BUSTAN_LESSONS', b => patchIndex(b && b.subjects && b.subjects[subject], { off: state.off, order: now, titles }));
  }

  root.BUSTAN_LIVE = (...a) => { try { apply(...a); } catch (e) {} };
  /* الصفحة الرئيسية: content-live/index-current.js */
  root.BUSTAN_LIVE_INDEX = (sum, text) => { try { const d = read(sum, text); if (d) when('BUSTAN_LESSONS', b => { for (const k of Object.keys(d)) patchIndex(b && b.subjects && b.subjects[k], d[k]); }); } catch (e) {} };
  if (typeof module === 'object' && module.exports) module.exports = { hash, slots, fits };
})(typeof window !== 'undefined' ? window : globalThis);
