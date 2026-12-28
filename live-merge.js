/* يضع ما نُشر من لوحة الإدارة فوق دروس الموقع: دروس معدّلة، ودروس ووحدات مضافة، وترتيب، ودروس مخفية.
   الملف المنشور content-live/<المادة>/current.js يستدعي BUSTAN_LIVE، ويكتبه الخادم (backend/app/Support/LiveContent.php).
   - يُحمَّل بعد آخر ملف محتوى في المادة وقبل بقية ملفاتها، فتقرأ كل الملفات الدروس بعد الدمج ولا تعرف به.
   - إن غاب الملف أو كان ناقصًا أو لم تطابق بصمته، بقيت دروس الموقع كما هي. ودرس معدّل ينقصه شيء يبقى أصله.
   - لا يغيّر معرّف أي درس، ولا يلمس تقدّم الطفل المحفوظ: الدرس المخفي لا يُعرض ولا يُعدّ، وتقدّمه يعود معه إن عاد. */
(function (root) {
  'use strict';
  const SELF = root.document && document.currentScript ? document.currentScript.src : '';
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
     extra: الأساسيات: قد تُعدَّل ولا تُخفى. keep: يضع الترتيب الجديد وما بقي من الدروس في كائنات المادة.
     fits: هل يصلح المكان لدرس مضاف، حيث للوحدة شكل ثابت. unit وlesson: يصنعان وحدة أو درسًا أُضيف من اللوحة بشكل المادة نفسه (MadeLessons.php). u.made: وحدة بلا رقم في الكتاب. */
  const put = (o, d) => { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, d); };
  const fill = (list, x) => { list.splice(0, list.length, ...x); };
  const row = (l, free) => ({ id: l.id, ref: l, free: !!free, now: l, name: () => l.t || l.title, put: d => put(l, d) });
  const pair = (id, now, name, free) => ({ id, ref: now.item || now.unit, free: !!free, now, name, put: d => { for (const k of Object.keys(now)) if (isObj(now[k])) put(now[k], d[k]); } });
  function shape() {
    const G1 = root.G1_COURSE, G3 = root.G3, C = root.CURR, E = root.ENC, U = root.UNITS;
    if (G1 && G1.units) return {
      units: G1.units.map(u => ({ u, id: u.id, part: u.book || u.term, rows: u.lessons.map(l => row(l, l.mergedInto)) })), extra: (G1.foundations || []).map(l => row(l)),
      keep(plan) { for (const p of plan) fill(p.u.lessons, p.left.map(r => r.ref)); fill(G1.units, plan.map(p => p.u)); },
      unit: (x, by) => ({ id: x.id, title: x.title, term: by.u.term, book: by.u.book, made: true, lessons: [] }), lesson: (p, id, d) => row(d)
    };
    if (G3 && G3.units) {
      /* الجزء هنا عنوان مكتوب على أول وحدة فيه فقط. */
      let part = null; const units = G3.units.map(u => ({ u, id: u.id, part: part = u.part || part, rows: u.les.map(l => row(l)) }));
      return { units, extra: (G3.basics || []).map(l => row(l)), unit: x => ({ id: x.id, t: x.title, made: true, les: [] }), lesson: (p, id, d) => row(d),
        keep(plan) {
          for (const p of plan) fill(p.u.les, p.left.map(r => r.ref));
          plan.forEach((p, i) => { const title = i && plan[i - 1].part === p.part ? null : p.part; if (title) p.u.part = title; else if (p.u.part) delete p.u.part; });
          fill(G3.units, plan.map(p => p.u));
        } };
    }
    if (C && C.semesters) {
      const K = root.CONTENT || {}, two = (l, free) => pair(l.id, { item: l, content: K[l.id] || null }, () => l.title, free);
      return { unit: x => ({ id: x.id, title: x.title, unit_objectives_verified: [], misconceptions: [], made: true, lessons: [] }), lesson: (p, id, d) => { K[id] = d.content; return two(d.item); },
        units: C.semesters.flatMap(s => s.units.map(u => ({ u, id: u.id, part: s.id, rows: u.lessons.map(l => two(l, /تمارين عامة/.test(l.title))) }))), extra: (C.prerequisites || []).map(l => two(l)),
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
      return { fits: (p, id) => p.made && p.id === id, unit: x => ({ id: x.id }), lesson: (p, id, d) => { Object.assign(p.u, d.unit); E.byId[id] = p.u; root.EN_CONTENT.units.push(d.content); return pair(id, { unit: p.u, content: d.content }, () => p.u.title); },
        units: E.units.map(u => ({ u, id: u.id, part: u.sem, rows: [pair(u.id, { unit: u, content: twin(u.n) }, () => u.title)] })), extra: (E.found || []).map(l => row(l)),
        keep(plan, off) { fill(E.units, plan.map(p => p.u)); for (const id of off) delete E.byId[id]; } };
    }
    if (!Array.isArray(U) || !U.length) return null;
    /* أقسام الوحدة في عربية السادس والثامن: ترتيبها ثابت في الصفحة، واسم الوحدة اسم درس القراءة، فيبقى لها إن أُخفي. */
    const PARTS = { read: 'القراءة', poem: 'النص الشعري', grammar: 'القواعد', balagha: 'البلاغة', imla: 'الإملاء', khatt: 'الخط', taabir: 'التعبير' }; // كما في learner-index.js
    if (U.every(u => isObj(u.sec))) return {
      fixed: true, extra: [], fits: (p, id) => { const [u, k] = id.split(':'); return u === p.id && own(PARTS, k) && !own(p.u.sec, k); }, unit: (x, by) => ({ id: x.id, part: by.part, n: 0, name: x.title, made: true, sec: {} }),
      lesson: (p, id, d) => { const k = id.split(':')[1]; p.u.sec[k] = d.section; return { id, ref: k, now: d, home: PARTS[k], name: () => d.section.t }; },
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
      units: U.map(u => ({ u, id: u.id, part: u.part, rows: u.les.map(l => row(l)) })), extra: [], unit: (x, by) => ({ id: x.id, part: by.part, t: x.title, made: true, les: [] }), lesson: (p, id, d) => row(d),
      keep(plan) { for (const p of plan) fill(p.u.les, p.left.map(r => r.ref)); fill(U, plan.map(p => p.u)); }
    } : null;
  }

  /* الوحدة المضافة بعد آخر وحدة في جزئها، والدرس المضاف بعد آخر درس في وحدته (وقبل «تمارين عامة»)، كما في LiveContent::tree. */
  function extend(S, added, lessons) {
    const out = [], same = p => String(p.id);
    for (const x of Array.isArray(added.units) ? added.units : []) {
      const n = S.units.map(p => String(p.part == null ? '' : p.part)).lastIndexOf(String(x.part == null ? '' : x.part)); if (n < 0 || S.units.some(p => same(p) === x.id)) continue;
      S.units.splice(n + 1, 0, { u: S.unit(x, S.units[n]), id: x.id, part: S.units[n].part, rows: [], made: true });
    }
    for (const [id, unit] of Object.entries(isObj(added.lessons) ? added.lessons : {})) {
      const p = S.units.find(p => same(p) === String(unit)), x = own(lessons, id) ? lessons[id] : null, d = x && x.data;
      if (!p || !isObj(d) || (own(d, 'id') ? d.id !== id : !Object.values(d).some(isObj)) || p.rows.some(r => String(r.id) === id) || (S.fits && !S.fits(p, id))) continue;
      const r = Object.assign(S.lesson(p, id, d), { made: true }); p.rows.splice(p.rows.map(r => r.free).lastIndexOf(false) + 1, 0, r); out.push(r);
    }
    S.units = S.units.filter(p => !p.made || p.rows.length);
    return out;
  }
  /* رياضيات السادس والثامن تصنع أسئلتها بمولّد لكل درس. الدرس المضاف: أسئلته المكتوبة، ولا يعود سؤال حتى تمرّ كلها. */
  const generator = list => {
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let bag = [];
    return () => { if (!bag.length) bag = mix(list.slice()); const x = bag.pop(); return { steps: [{ q: x.q, a: x.o[x.a], choices: mix(x.o.map((t, i) => (i === x.a ? { t, ok: true } : { t, m: x.ex || '' }))), hint: '' }], explain: x.ex || '' }; };
  };

  /* يعمل على المتغيّر حين يعرّفه ملفه، قبل أن يقرأه الملف الذي بعده؛ وفورًا إن كان معرّفًا. ومن ينتظر المتغيّر نفسه يعمل بترتيب طلبه.
     until: ما يُقرأ إن لم يعرّفه أي ملف في هذه المادة. */
  const waiting = {};
  function when(name, fn, until) {
    const run = v => { try { fn(v); } catch (e) {} };
    if (own(waiting, name)) { waiting[name].push(run); return; }
    if (root[name] !== undefined) { run(root[name]); return; }
    waiting[name] = [run];
    Object.defineProperty(root, name, { configurable: true, enumerable: true, get: () => until,
      set(v) { Object.defineProperty(root, name, { configurable: true, enumerable: true, writable: true, value: v }); const all = waiting[name]; delete waiting[name]; all.forEach(f => f(v)); } });
  }

  /* التسجيلات الصوتية: نص غُيّرت كلماته لا يُقرأ عليه تسجيله القديم. تغيير التشكيل أو علامات الترقيم أو التنسيق لا يضرّ. */
  const words = t => String(Array.isArray(t) ? t.join(' ') : t == null ? '' : t).replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/gi, ' ').normalize('NFC').replace(/[\u0610-\u061a\u0640\u064b-\u065f\u0670]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  /* الأول إلى الثالث: say في النص نفسه (ما يُقرأ، أو معرّف التسجيل)، ولا يبقى إلا مع نصّه في درس الموقع. في سؤال الاستماع (listen) هو السؤال نفسه فيبقى.
     في الأول والثاني قد يكون التشكيل هو الدرس (بَ، بُ)، فتغييره تغيير. يعمل على نسخة، فالدرس المنشور كما هو. */
  const line = o => 'b' in o ? words([o.h, o.b]) : String(o.text || o.prompt || o.label || '').replace(/[\u200b-\u200d]/g, '').replace(/\s+/g, ' ').trim();
  function hush(now, d) {
    const was = new Set(), each = (v, f) => { if (Array.isArray(v)) return v.map(x => each(x, f)); if (!isObj(v)) return v; const o = f(v); return { ...o, ...(Array.isArray(o.choices) ? { choices: each(o.choices, f) } : {}) }; };
    const all = (l, f) => { const o = {}; for (const k of ['steps', 'tasks', 'guidedPractice', 'homeActivity']) if (l[k]) o[k] = each(l[k], f); return o; };
    all(now, o => { if (o.say) was.add(o.say + '\n' + line(o)); return o; });
    return { ...d, ...all(d, o => { if (!o.say || o.listen === true || was.has(o.say + '\n' + line(o))) return o; const t = { ...o }; delete t.say; return t; }) };
  }
  /* العربية من الرابع: معرّف التسجيل من رقم السطر، فينتقل التسجيل مع نصّه إن تغيّر رقمه. */
  function voices(subject, id, now, d) {
    const [unit, sec] = String(id).split(':'), a = now.section || now, b = d.section || d;
    const [field, tag] = sec === undefined ? ['pts', 'gr'] : sec === 'read' ? ['paras', 'read'] : sec === 'grammar' ? ['pts', 'gr'] : sec === 'poem' ? [(a.verses || []).length ? 'verses' : 'lines', 'poem'] : [];
    if (!field || !Array.isArray(a[field]) || !Array.isArray(b[field])) return null;
    const lines = x => x.filter(t => t !== '*').map(t => String(t)), from = lines(a[field]), to = lines(b[field]), name = subject.replace('-arabic', 'ar') + '-' + unit + '-' + tag + '-';
    return from.map(words).join('\n') === to.map(words).join('\n') ? null : all => {
      const same = new Map(), near = new Map(); // بيتان بالكلمات نفسها وتشكيل مختلف: لكل منهما تسجيله
      from.forEach((t, i) => { const f = own(all, name + i) ? all[name + i] : null; delete all[name + i]; if (f) { same.set(t, f); near.set(words(t), f); } });
      to.forEach((t, i) => { const f = same.get(t) || near.get(words(t)); if (f) all[name + i] = f; });
    };
  }

  /* رياضيات السادس والثامن: لكل جملة في الشرح مقطع باسم مكانها (idea، r0، ex2، …)، فينتقل معها إن تغيّر رقمها، ولا يُقرأ على كلام غيره. */
  const ORDER = ['goal', 'idea', 'r', 'act', 'ex', 'err'], place = k => ORDER.indexOf(k.replace(/\d+$/, '')) * 1000 + +(/\d+$/.exec(k) || [0])[0];
  function parts(d) {
    const c = d.content || {}, i = d.item || {}, out = new Map(), one = t => String(Array.isArray(t) ? t.join(' ') : t == null ? '' : t).replace(/\s+/g, ' ').trim(), add = (k, t) => { if (one(t)) out.set(k, one(t)); };
    add('goal', c.goal || (Array.isArray(i.skills) ? i.skills.map(s => s.text) : '')); add('idea', c.t); add('act', c.act);
    for (const k of ['r', 'ex', 'err']) (Array.isArray(c[k]) ? c[k] : []).forEach((t, n) => add(k + n, t));
    return out;
  }
  function narration(id, now, d) {
    const a = parts(now), b = parts(d);
    return a.size === b.size && [...a].every(([k, t]) => b.get(k) === t) ? null : N => {
      if (!Array.isArray(N.L[id])) return;
      const had = new Map(N.L[id].map(k => [a.get(k), k])), list = []; N.at = N.at || {};
      for (const [k, t] of b) { const old = N.L[id].includes(k) && a.get(k) === t ? k : had.get(t); if (!old) continue; list.push(k); if (old !== k) N.at[id + '/' + k] = N.base + id + '/' + old + '.mp3'; }
      N.L[id] = list.sort((x, y) => place(x) - place(y)); if (!list.length) delete N.L[id];
    };
  }

  /* تسجيلات اختارها المدير لنصوص الدرس: [الملف، أين] (LessonSound.php). ملف فارغ: لا يُقرأ هذا النص.
     تُضاف إلى فهرس المادة نفسه، فتشغّلها صفحاتها كما تشغّل تسجيلاتها. */
  const up = (base, f) => '../'.repeat(String(base || 'audio/').split('/').filter(Boolean).length + 2) + f;
  const at = (o, path) => String(path).split('.').reduce((x, k) => (x == null ? x : x[k]), o);
  const flat = t => String(t || '').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
  function sounds(subject, id, list, d) {
    if (!Array.isArray(list)) return;
    const ok = f => f === '' || /^[\w./-]+\.(mp3|m4a)$/.test(f); list = list.filter(x => Array.isArray(x) && ok(x[0])); if (!list.length) return;
    const g = +subject.slice(1).split('-')[0], s = subject.split('-')[1];
    if (g === 1) {
      /* البصمة من النص وما يُنطق (say)، وقد يتكرّر النص في دروس أخرى: علامة في say تجعل التسجيل لهذا المكان وحده. */
      const mine = [];
      list.forEach(([f, path], n) => {
        const v = at(d, path), last = String(path).split('.').pop(), o = isObj(v) ? v : at(d, String(path).split('.').slice(0, -1).join('.')) || (String(path).includes('.') ? null : d); if (!isObj(o)) return;
        const text = isObj(v) ? v.label : v, k = last === 'explain' ? 'sayExplain' : 'say'; o[k] = (o[k] ? o[k] + ' ' : '') + '#' + id + '.' + n; mine.push([f, text, o[k]]);
      });
      when('G1_AUDIO', A => { const I = root.G1_AUDIO_INDEX = root.G1_AUDIO_INDEX || {}; for (const [f, text, say] of mine) if (f) for (const l of ['ar', 'en']) I[A.key(text, l, say)] = '../../../' + f; });
    } else if (g === 3) {
      list.forEach(([f, path], n) => { const o = at(d, path); if (!isObj(o)) return; delete o.say; if (!f) return; o.say = 'up-' + id + '-' + n; when('AR_AUDIO', A => { A[o.say] = up('audio/', f); }); });
    } else if (s === 'english') {
      const set = (map, base, text, f, value) => {
        for (const k of Object.keys(map)) if (flat(k) === flat(text)) delete map[k];
        /* ملف التسجيلات الإضافية (audio-extra.js) يُحمَّل بعد هذا، فلا يكتب فوقه. */
        Object.defineProperty(map, text, { configurable: true, enumerable: !!f, get: () => (f ? value(up(base, f)) : undefined), set() {} });
      };
      const [en, ar] = [list.filter(x => x[2] !== 'ar'), list.filter(x => x[2] === 'ar')];
      if (en.length) when('EN_AUDIO', A => en.forEach(([f, t]) => set(A.map, A.base, t, f, x => ({ f: x }))));
      if (ar.length) when('EN_AUDIO_AR', A => ar.forEach(([f, t]) => set(A.map, A.base, t, f, x => x)));
    } else if (s === 'math') when('MATH_NARR', N => {
      N.at = N.at || {}; let L = N.L[id] || [];
      for (const [f, k] of list) { L = L.filter(x => x !== k); delete N.at[id + '/' + k]; if (f) { L.push(k); N.at[id + '/' + k] = '../../' + f; } }
      if (L.length) N.L[id] = L.sort((x, y) => place(x) - place(y)); else delete N.L[id];
    });
    else if (s === 'arabic') {
      const [unit, sec] = String(id).split(':'), name = subject.replace('-arabic', 'ar') + '-' + unit + '-' + ({ read: 'read', poem: 'poem' }[sec] || 'gr') + '-';
      when('AR_AUDIO', A => { for (const [f, n] of list) if (f) A[name + n] = up('audio/', f); else delete A[name + n]; });
    }
  }

  /* فهرس الدروس (learner-index.js) الذي تحسب منه الصفحة الرئيسية الدرس التالي ونسبة الإنجاز. */
  function patchIndex(d, x) {
    if (!d || !Array.isArray(d.l) || !isObj(x)) return;
    /* المضاف: [المعرّف، العنوان، الدرس قبله، درس من الموقع في وحدته أو null، اسم الوحدة]. */
    const all = d.l.slice(), names = Array.isArray(d.u) ? d.u.slice() : [], fresh = {}, find = id => all.findIndex(r => String(r[0]) === String(id));
    for (const [id, title, before, near, unit] of Array.isArray(x.add) ? x.add : []) {
      if (find(id) >= 0) continue;
      const by = near == null ? -1 : find(near), at = before == null ? 0 : find(before) + 1 || all.length;
      all.splice(at, 0, [id, String(title), by >= 0 ? all[by][2] : own(fresh, unit) ? fresh[unit] : (fresh[unit] = names.push(String(unit)) - 1)]);
    }
    const off = new Set((x.off || []).map(String)), titles = isObj(x.titles) ? x.titles : {}, left = slots(all, x.order, r => r[0]).filter(r => !off.has(String(r[0])));
    if (left.length && names.length) d.u = names;
    if (left.length) d.l = left.map(r => own(titles, r[0]) && titles[r[0]] ? [r[0], String(titles[r[0]]), ...r.slice(2)] : r);
  }

  function apply(subject, release, sum, text) {
    const S = subject === here() ? shape() : null; if (!S) return;
    const d = read(sum, text); if (!d) return;
    /* added: ما أُضيف من اللوحة. names: عنوان كل درس أو وحدة خرجت من القوائم، لصفحات تحتاجه (حفظ تقدّم الدرس في الأول والثاني، واسمه في سجلّ قديم). */
    const state = { subject, release, lessons: [], added: [], skipped: [], off: [], names: {} };
    const lessons = isObj(d.lessons) ? d.lessons : {}, order = isObj(d.order) ? d.order : {}, hidden = isObj(d.hidden) ? d.hidden : {};
    const hideU = new Set((hidden.units || []).map(String)), hideL = new Set((hidden.lessons || []).map(String)), byUnit = isObj(order.lessons) ? order.lessons : {};
    /* نحسب النتيجة كلها أولًا، ثم نضعها دفعة واحدة. */
    const made = extend(S, isObj(d.added) ? d.added : {}, lessons);
    const changed = [], bank = {}, asked = {}, pics = {}, titles = {}, spoken = [], told = [], title = r => String(r.name() || '').replace(/\s+/g, ' ').trim();
    for (const r of [...S.units.flatMap(p => p.rows), ...S.extra]) {
      if (!own(lessons, r.id)) continue;
      const x = lessons[r.id];
      if (r.made) state.added.push(r.id);
      else if (!isObj(x) || !fits(x.data, r.now)) { state.skipped.push(r.id); continue; }
      else changed.push([r, x.data]);
      state.lessons.push(r.id);
      if (Array.isArray(x.qbank)) (root.CURR ? asked : bank)[r.id] = x.qbank;
      if (Array.isArray(x.pics)) pics[r.id] = x.pics;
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
    root.BUSTAN_LIVE_STATE = state; plays(subject, d, lessons);

    for (const [r, data] of changed) {
      const v = /^g[4-8]-arabic$/.test(subject) ? voices(subject, r.id, r.now, data) : null, n = root.CURR ? narration(r.id, r.now, data) : null; if (v) spoken.push(v); if (n) told.push(n);
      const d1 = root.G3 || root.G1_COURSE ? hush(r.now, data) : data; r.put(d1); if (!S.fixed) titles[r.id] = title(r);
    }
    S.keep(plan.filter(p => p.left.length), off);

    if (spoken.length) when('AR_AUDIO', a => { if (isObj(a)) spoken.forEach(f => f(a)); });
    if (told.length) when('MATH_NARR', N => { if (isObj(N) && isObj(N.L)) told.forEach(f => f(N)); });
    /* بعد نقل التسجيلات القديمة مع نصوصها: ما اختاره المدير هو الأخير. */
    for (const r of [...changed.map(c => c[0]), ...made]) sounds(subject, r.id, lessons[r.id].sounds, r.ref && isObj(r.ref) ? r.ref : r.now);
    if (Object.keys(pics).length) for (const k of ['EN_IMG', 'MATH_FIG']) if (k === (root.ENC ? 'EN_IMG' : root.CURR ? 'MATH_FIG' : '')) when(k, m => { if (isObj(m)) Object.assign(m, pics); });
    if (Object.keys(bank).length) when('QBANK', q => { if (isObj(q)) Object.assign(q, bank); }, { ...bank });
    for (const id of Object.keys(asked)) if (asked[id].length) when('GEN', G => { G[id] = generator(asked[id]); });
    if (off.size) when('LAB', lab => {
      if (!lab || !Array.isArray(lab.items)) return;
      lab.items = lab.items.filter(it => !Array.isArray(it.les) || !it.les.length || it.les.some(id => !off.has(String(id))));
      lab.items.forEach(it => { if (Array.isArray(it.les)) it.les = it.les.filter(id => !off.has(String(id))); });
    });
    const now = plan.flatMap(p => p.left.map(r => r.id)), add = []; let before = null;
    for (const p of made.length ? plan : []) {
      const own1 = p.all.find(r => !r.made && !r.free);
      for (const r of p.all) if (!r.free) { if (r.made) add.push([r.id, r.home || title(r), before, own1 ? own1.id : null, title({ name: () => p.u.t || p.u.title || p.u.name })]); before = r.id; }
    }
    when('BUSTAN_LESSONS', b => patchIndex(b && b.subjects && b.subjects[subject], { off: state.off, order: now, titles, add }));
  }

  /* مختبرات ومغامرات أُضيفت من اللوحة: ليست دروسًا ولا تُعدّ. يعرضها live-play.js، ولا يُحمَّل إلا إن وُجدت. */
  function plays(subject, d, lessons) {
    const items = (Array.isArray(d.play) ? d.play : []).map(id => (own(lessons, id) && isObj(lessons[id]) ? lessons[id].data : null)).filter((x, i) => isObj(x) && x.id === d.play[i] && Array.isArray(x.items) && x.items.length); if (!items.length) return;
    root.BUSTAN_PLAY = { subject, items, open: d.open || null }; if (!SELF || !document.head) return;
    const s = document.createElement('script'), u = new URL('live-play.js', SELF); u.search = new URL(SELF).search; s.src = u.href; document.head.appendChild(s);
  }

  root.BUSTAN_LIVE = (...a) => { try { apply(...a); } catch (e) {} };
  /* الصفحة الرئيسية: content-live/index-current.js */
  root.BUSTAN_LIVE_INDEX = (sum, text) => { try { const d = read(sum, text); if (d) when('BUSTAN_LESSONS', b => { for (const k of Object.keys(d)) patchIndex(b && b.subjects && b.subjects[k], d[k]); }); } catch (e) {} };
  if (typeof module === 'object' && module.exports) module.exports = { hash, slots, fits };
})(typeof window !== 'undefined' ? window : globalThis);
