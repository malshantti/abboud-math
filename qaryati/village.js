/* قريتي: قواعد القرية ودفتر البناء (bustan_village_v1). دوالّ نقيّة بلا DOM، تُختبر في node (tests/qaryati-village.cjs).
   - الموارد مشتقّة ولا تُخزَّن: «المكسوب» يُحسب من حفظ رياضيات الثالث نفسه (bustan_g3_math_v1)، بقواعد village-rules.json.
     الخادم يحسبه بالقواعد نفسها (backend/app/Support/Village.php، ونسخة القواعد backend/resources/village-rules.json)، فالغشّ بالجهاز لا يفيد.
   - الدفتر يحفظ «المصروف» فقط: {version:1, ops:[{id,t,kind:'build',b,lv}], seen:{earned}}. مستوى كل مبنى يُشتقّ من الدفتر.
     العملية تُقبل إن كانت المستوى التالي للمبنى، وفتحتها دروس وحدته، وغطّاها الرصيد بالترتيب (t ثم id). غير ذلك يُهمل ولا يُحذف من الحفظ.
   - حالة المبنى (نظيف، غبار، متشقّق، خربان) من مواعيد «نراجع» المتأخّرة لدروس وحدته (S.rv)، ولا تُخزَّن.
   لا يكتب في أي مفتاح مادة، ولا يغيّر شكل حفظ أي محرّك. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.VILLAGE = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  /* RULES:BEGIN (نسخة من qaryati/village-rules.json، ويتحقّق الاختبار من تطابقهما) */
  const RULES = {
    "version": 1,
    "subject": "g3-math",
    "key": "bustan_g3_math_v1",
    "ledger": "bustan_village_v1",
    "earn": {
      "lesson": 30,
      "unitReview": 20,
      "review": 15
    },
    "mastery": {
      "now": 80,
      "legacy": 70
    },
    "decay": {
      "dust": 3,
      "cracked": 7,
      "ruin": 21
    },
    "cost": [
      30,
      60,
      90
    ],
    "unlock": [
      0.01,
      0.5,
      1
    ],
    "maxOps": 400,
    "buildings": {
      "taboon": {
        "unit": 0
      },
      "shop": {
        "unit": 1
      },
      "post_office": {
        "unit": 2,
        "market": true
      },
      "school": {
        "unit": 3
      },
      "observatory": {
        "unit": 4
      },
      "library": {
        "unit": 5
      },
      "olive_press": {
        "unit": 6
      },
      "well": {
        "unit": 7
      },
      "canal": {
        "unit": 8
      },
      "guesthouse": {
        "unit": null,
        "start": 1,
        "total": [
          0,
          10,
          25
        ]
      }
    },
    "units": [
      {
        "title": "الأعداد ضمن ٩٩٩٩",
        "lessons": [
          "m1",
          "m2",
          "m3",
          "m4"
        ],
        "reviews": [
          "mr1"
        ]
      },
      {
        "title": "جمع الأعداد ضمن ٩٩٩٩ وطرحها",
        "lessons": [
          "m5",
          "m6",
          "m7",
          "m8"
        ],
        "reviews": [
          "mr2"
        ]
      },
      {
        "title": "الأعداد ضمن ٩٩٩٩٩",
        "lessons": [
          "m9",
          "m10",
          "m11"
        ],
        "reviews": [
          "mr3"
        ]
      },
      {
        "title": "الهندسة والقياس",
        "lessons": [
          "m12",
          "m13",
          "m14",
          "m15",
          "m37",
          "m38",
          "m39",
          "m40",
          "m41",
          "m42"
        ],
        "reviews": [
          "mr4",
          "mr10"
        ]
      },
      {
        "title": "البيانات",
        "lessons": [
          "m16",
          "m17"
        ],
        "reviews": [
          "mr5"
        ]
      },
      {
        "title": "جمع الأعداد ضمن ٩٩٩٩٩ وطرحها",
        "lessons": [
          "m18",
          "m19",
          "m20"
        ],
        "reviews": [
          "mr6"
        ]
      },
      {
        "title": "حقائق الضرب",
        "lessons": [
          "m21",
          "m22",
          "m23",
          "m24",
          "m25",
          "m26",
          "m27",
          "m28",
          "m29",
          "m30"
        ],
        "reviews": [
          "mr7"
        ]
      },
      {
        "title": "القسمة",
        "lessons": [
          "m31",
          "m32",
          "m33"
        ],
        "reviews": [
          "mr8"
        ]
      },
      {
        "title": "الكسور",
        "lessons": [
          "m34",
          "m35",
          "m36"
        ],
        "reviews": [
          "mr9"
        ]
      }
    ]
  };
  /* RULES:END */
  const DAY = 864e5, KEY = RULES.ledger, ID = /^[\w-]{4,40}$/;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  const num = v => typeof v === 'number' && isFinite(v);
  const parse = raw => { if (raw == null || raw === '') return {}; if (typeof raw === 'object') return obj(raw) || {}; try { return obj(JSON.parse(raw)) || {}; } catch (e) { return {}; } };
  const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

  /* متقن: قاعدة g3/shared/loop.js mastered نفسها (٨٠٪، أو علامة إتقان قديم، أو بيانات لم تفتحها الحلقة بعد ونتيجتها ٧٠٪). */
  function mastered(S, k) {
    const d = obj(S.done) || {}, v = d[k];
    if (num(v) && v >= RULES.mastery.now) return true;
    if (obj(S.seen) && S.seen['ms:' + k]) return true;
    return !num(S.ll) && num(v) && v >= RULES.mastery.legacy;
  }
  const starsOf = (done, score) => done ? (score == null || score >= 90 ? 3 : score >= 70 ? 2 : 1) : (score > 0 ? 1 : 0);

  /* ما حقّقه الطفل في رياضيات الثالث، وحدة وحدة. now لحساب التأخّر فقط. */
  function progress(raw, now) {
    now = num(now) ? now : Date.now();
    const S = parse(raw), rv = obj(S.rv) || {}, gone = obj(S.rgone) || {}, done = obj(S.done) || {};
    let earned = 0, total = 0, market = false;
    const units = RULES.units.map(u => {
      const m = u.lessons.filter(k => mastered(S, k)).length;
      const rDone = u.reviews.filter(k => mastered(S, k));
      const stars = Math.max(0, ...u.reviews.map(k => starsOf(mastered(S, k), num(done[k]) ? done[k] : null)));
      const all = u.lessons.concat(u.reviews);
      const reviewed = all.filter(k => Object.prototype.hasOwnProperty.call(gone, k) && num(gone[k]) && gone[k] > 0).length;
      let overdue = 0; const due = [];
      for (const k of all) { const e = obj(rv[k]); if (e && num(e.due) && e.due <= now) { due.push(k); overdue = Math.max(overdue, Math.floor((dayStart(now) - dayStart(e.due)) / DAY)); } }
      earned += m * RULES.earn.lesson + rDone.length * RULES.earn.unitReview + reviewed * RULES.earn.review;
      total += m; if (rDone.length) market = true;
      const next = u.lessons.find(k => !mastered(S, k)) || u.reviews.find(k => !mastered(S, k)) || null;
      return { title: u.title, n: u.lessons.length, m, reviews: rDone.length, stars, reviewed, overdue, due, next };
    });
    return { earned, mastered: total, market, units };
  }

  function unlocked(b, lv, prog) {
    const r = RULES.buildings[b]; if (!r || lv < 1 || lv > RULES.cost.length) return false;
    if (r.market && !prog.market) return false;
    if (Array.isArray(r.total)) return prog.mastered >= (r.total[lv - 1] || 0);
    const u = prog.units[r.unit]; if (!u) return false;
    return u.m >= Math.max(1, Math.ceil(RULES.unlock[lv - 1] * u.n));
  }

  /* قراءة متسامحة للدفتر: عملية تالفة تُسقط وحدها، والحقول الإضافية تبقى. */
  function normalize(raw) {
    const j = parse(raw), out = Object.assign({}, j, { version: 1, ops: [], seen: { earned: 0 } });
    const seen = new Set();
    for (const o of Array.isArray(j.ops) ? j.ops : []) {
      if (!obj(o) || typeof o.id !== 'string' || !ID.test(o.id) || seen.has(o.id) || o.kind !== 'build' || !Number.isInteger(o.t) || o.t <= 0
        || !Object.prototype.hasOwnProperty.call(RULES.buildings, o.b) || !Number.isInteger(o.lv) || o.lv < 1 || o.lv > RULES.cost.length) continue;
      seen.add(o.id); out.ops.push({ id: o.id, t: o.t, kind: 'build', b: o.b, lv: o.lv });
    }
    out.ops.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (out.ops.length > RULES.maxOps) out.ops = out.ops.slice(0, RULES.maxOps);
    const s = obj(j.seen); if (s && Number.isInteger(s.earned) && s.earned > 0) out.seen.earned = s.earned;
    return out;
  }

  /* يطبّق الدفتر على المكسوب: المستويات، والمصروف، والعمليات المقبولة. */
  function apply(ledger, prog) {
    const L = ledger && Array.isArray(ledger.ops) ? ledger : normalize(ledger);
    const levels = {}; for (const b of Object.keys(RULES.buildings)) levels[b] = RULES.buildings[b].start || 0;
    let spent = 0; const accepted = [];
    for (const o of L.ops) {
      if (o.lv !== levels[o.b] + 1 || !unlocked(o.b, o.lv, prog)) continue;
      const c = RULES.cost[o.lv - 1]; if (spent + c > prog.earned) continue;
      spent += c; levels[o.b] = o.lv; accepted.push(o.id);
    }
    return { levels, spent, balance: prog.earned - spent, accepted };
  }

  /* دمج نسختين من جهازين: اتحاد العمليات بالمعرّف، وأكبر «مكسوب شوهد». */
  function merge(a, b) {
    const A = normalize(a), B = normalize(b), out = Object.assign({}, B, A, { version: 1 });
    const ids = new Set(A.ops.map(o => o.id)); out.ops = A.ops.concat(B.ops.filter(o => !ids.has(o.id)));
    out.seen = { earned: Math.max(A.seen.earned, B.seen.earned) };
    return normalize(out);
  }

  /* الحالة الكاملة للعرض. */
  function state(progressRaw, ledgerRaw, now) {
    now = num(now) ? now : Date.now();
    const prog = progress(progressRaw, now), L = normalize(ledgerRaw), st = apply(L, prog), D = RULES.decay, b = {};
    for (const k of Object.keys(RULES.buildings)) {
      const r = RULES.buildings[k], u = r.unit == null ? null : prog.units[r.unit], lv = st.levels[k];
      const od = u ? u.overdue : 0, cond = !lv || !u ? 0 : od >= D.ruin ? 3 : od >= D.cracked ? 2 : od >= D.dust ? 1 : 0;
      const nextLv = lv + 1, canNext = nextLv <= RULES.cost.length;
      b[k] = { lv, cond, overdue: od, stars: u ? u.stars : 0, unit: r.unit, locked: !!r.market && !prog.market,
        next: u ? u.next : null, due: u ? u.due : [], cost: canNext ? RULES.cost[nextLv - 1] : null, open: canNext && unlocked(k, nextLv, prog) };
    }
    return { earned: prog.earned, spent: st.spent, balance: st.balance, seen: L.seen.earned, mastered: prog.mastered, market: prog.market, buildings: b, units: prog.units };
  }

  /* عملية بناء جديدة إن جازت، وإلا سبب الرفض (max، locked، cost). */
  function build(progressRaw, ledgerRaw, b, now, dev) {
    now = num(now) ? Math.floor(now) : Date.now();
    const prog = progress(progressRaw, now), L = normalize(ledgerRaw), st = apply(L, prog), lv = (st.levels[b] || 0) + 1;
    if (!RULES.buildings[b]) return { error: 'unknown' };
    if (lv > RULES.cost.length) return { error: 'max' };
    if (!unlocked(b, lv, prog)) return { error: 'locked' };
    if (st.balance < RULES.cost[lv - 1]) return { error: 'cost' };
    const id = String(dev || 'd').replace(/[^\w-]/g, '').slice(0, 16) + '-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    const op = { id, t: Math.max(now, L.ops.length ? L.ops[L.ops.length - 1].t + 1 : now), kind: 'build', b, lv };
    return { op, ledger: Object.assign({}, L, { ops: L.ops.concat([op]) }) };
  }
  const seenEarned = (ledgerRaw, earned) => Object.assign({}, normalize(ledgerRaw), { seen: { earned: Math.max(0, Math.floor(earned)) } });

  return { RULES, KEY, mastered, starsOf, progress, unlocked, normalize, apply, merge, state, build, seenEarned };
});
