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
    "version": 2,
    "ledger": "bustan_village_v1",
    "log": "bustan_village_log_v1",
    "earn": {
      "lesson": 30,
      "unitReview": 20,
      "review": 15,
      "practice": {
        "first": 10,
        "later": 5,
        "daily": 150,
        "step": 5
      }
    },
    "mastery": {
      "g3": 80,
      "legacy": 70,
      "core": 70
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
    "maxLog": 1500,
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
    "grades": {
      "3": {
        "subject": "g3-math",
        "key": "bustan_g3_math_v1",
        "family": "g3",
        "groups": [
          [
            0
          ],
          [
            1
          ],
          [
            2
          ],
          [
            3
          ],
          [
            4
          ],
          [
            5
          ],
          [
            6
          ],
          [
            7
          ],
          [
            8
          ]
        ],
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
      },
      "4": {
        "subject": "g4-math",
        "key": "bustan_g4_math_v1",
        "family": "core",
        "groups": [
          [
            0
          ],
          [
            1
          ],
          [
            2,
            7
          ],
          [
            3
          ],
          [
            4,
            9
          ],
          [
            5
          ],
          [
            6
          ],
          [
            8
          ],
          [
            10
          ]
        ],
        "units": [
          {
            "title": "الأعداد الكبيرة",
            "lessons": [
              "U1L1",
              "U1L2",
              "U1L3",
              "U1L4"
            ],
            "reviews": []
          },
          {
            "title": "جمع الأعداد وطرحها ضمن الملايين",
            "lessons": [
              "U2L1",
              "U2L2",
              "U2L3",
              "U2L4",
              "U2L5"
            ],
            "reviews": []
          },
          {
            "title": "الضرب والقسمة (١)، الضرب والقسمة (٢)",
            "lessons": [
              "U3L1",
              "U3L2",
              "U3L3",
              "U3L4",
              "U8L1",
              "U8L2",
              "U8L3",
              "U8L4",
              "U8L5"
            ],
            "reviews": []
          },
          {
            "title": "الكسور العادية والأعداد الكسرية",
            "lessons": [
              "U4L1",
              "U4L2",
              "U4L3",
              "U4L4",
              "U4L5"
            ],
            "reviews": []
          },
          {
            "title": "الهندسة والقياس (١)، الهندسة والقياس (٢)",
            "lessons": [
              "U5L1",
              "U5L2",
              "U5L3",
              "U10L1",
              "U10L2",
              "U10L3",
              "U10L4",
              "U10L5",
              "U10L6",
              "U10L7"
            ],
            "reviews": []
          },
          {
            "title": "البيانات",
            "lessons": [
              "U6L1",
              "U6L2"
            ],
            "reviews": []
          },
          {
            "title": "نظرية الأعداد",
            "lessons": [
              "U7L1",
              "U7L2",
              "U7L3",
              "U7L4",
              "U7L5",
              "U7L6"
            ],
            "reviews": []
          },
          {
            "title": "الكسور العشرية والأعداد العشرية",
            "lessons": [
              "U9L1",
              "U9L2",
              "U9L3",
              "U9L4",
              "U9L5",
              "U9L6",
              "U9L7",
              "U9L8"
            ],
            "reviews": []
          },
          {
            "title": "الاحتمال",
            "lessons": [
              "U11L1",
              "U11L2",
              "U11L3"
            ],
            "reviews": []
          }
        ]
      }
    },
    "skills": {
      "g3_pv4": {
        "n": "القيمة المنزلية حتى ٩٩٩٩",
        "s": "رياضيات",
        "g": 3,
        "u": 0
      },
      "g3_addsub4": {
        "n": "الجمع والطرح ضمن ٩٩٩٩",
        "s": "رياضيات",
        "g": 3,
        "u": 1
      },
      "g3_pv5": {
        "n": "الأعداد حتى ٩٩٩٩٩",
        "s": "رياضيات",
        "g": 3,
        "u": 2
      },
      "g3_geo": {
        "n": "المحيط والمساحة والوقت",
        "s": "رياضيات",
        "g": 3,
        "u": 3
      },
      "g3_data": {
        "n": "قراءة الجداول",
        "s": "رياضيات",
        "g": 3,
        "u": 4
      },
      "g3_addsub5": {
        "n": "الجمع والطرح ضمن ٩٩٩٩٩",
        "s": "رياضيات",
        "g": 3,
        "u": 5
      },
      "g3_mul": {
        "n": "حقائق الضرب",
        "s": "رياضيات",
        "g": 3,
        "u": 6
      },
      "g3_div": {
        "n": "القسمة",
        "s": "رياضيات",
        "g": 3,
        "u": 7
      },
      "g3_frac": {
        "n": "الكسور",
        "s": "رياضيات",
        "g": 3,
        "u": 8
      },
      "g4_big": {
        "n": "الأعداد الكبيرة",
        "s": "رياضيات",
        "g": 4,
        "u": 0
      },
      "g4_addsub": {
        "n": "الجمع والطرح ضمن الملايين",
        "s": "رياضيات",
        "g": 4,
        "u": 1
      },
      "g4_muldiv": {
        "n": "الضرب والقسمة",
        "s": "رياضيات",
        "g": 4,
        "u": 2
      },
      "g4_frac": {
        "n": "الكسور المتكافئة",
        "s": "رياضيات",
        "g": 4,
        "u": 3
      },
      "g4_geo": {
        "n": "المحيط والمساحة",
        "s": "رياضيات",
        "g": 4,
        "u": 4
      },
      "g4_data": {
        "n": "البيانات",
        "s": "رياضيات",
        "g": 4,
        "u": 5
      },
      "g4_nt": {
        "n": "العوامل والمضاعفات",
        "s": "رياضيات",
        "g": 4,
        "u": 6
      },
      "g4_dec": {
        "n": "الكسور العشرية",
        "s": "رياضيات",
        "g": 4,
        "u": 7
      },
      "g4_prob": {
        "n": "الاحتمال",
        "s": "رياضيات",
        "g": 4,
        "u": 8
      }
    }
  };
  /* RULES:END */
  const DAY = 864e5, KEY = RULES.ledger, LOG = RULES.log, ID = /^[\w-]{4,40}$/, SK = /^[a-z0-9_]{1,24}$/;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  const num = v => typeof v === 'number' && isFinite(v);
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const parse = raw => { if (raw == null || raw === '') return {}; if (typeof raw === 'object') return obj(raw) || {}; try { return obj(JSON.parse(raw)) || {}; } catch (e) { return {}; } };
  const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const utcDay = t => Math.floor(t / DAY);
  const G = grade => RULES.grades[String(grade)] || RULES.grades['3'];
  const sortT = (a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  /* متقن، بقاعدة محرّك المادة نفسها: الثالث (g3/shared/loop.js mastered) ٨٠٪ أو علامة إتقان قديم أو ٧٠٪ قبل الحلقة؛
     الرابع (core) ٧٠٪ أو مهارة «mastered». */
  function mastered(S, k, family) {
    const d = obj(S.done) || {}, v = d[k];
    if ((family || 'g3') === 'core') return (num(v) && v >= RULES.mastery.core) || (obj((obj(S.skills) || {})[k]) || {}).status === 'mastered';
    if (num(v) && v >= RULES.mastery.g3) return true;
    if (obj(S.seen) && S.seen['ms:' + k]) return true;
    return !num(S.ll) && num(v) && v >= RULES.mastery.legacy;
  }
  const starsOf = (done, score) => done ? (score == null || score >= 90 ? 3 : score >= 70 ? 2 : 1) : (score > 0 ? 1 : 0);

  /* سجل أسئلة اللعبة: {version, q:[{id,t,g,u,sk,n,ms}]}. n = محاولات غلط قبل الصح. قراءة متسامحة، والأحدث بيبقى. */
  function logNormalize(raw) {
    const j = parse(raw), out = [], seen = new Set();
    for (const e of Array.isArray(j.q) ? j.q : []) {
      if (!obj(e) || typeof e.id !== 'string' || !ID.test(e.id) || seen.has(e.id) || !int(e.t, 1, 1e14) || !int(e.g, 1, 8) || !int(e.u, 0, 30)
        || typeof e.sk !== 'string' || !SK.test(e.sk) || !int(e.n, 0, 9) || !int(e.ms, 0, 600000)) continue;
      seen.add(e.id); out.push({ id: e.id, t: e.t, g: e.g, u: e.u, sk: e.sk, n: e.n, ms: e.ms });
    }
    out.sort(sortT);
    return { version: 1, q: out.length > RULES.maxLog ? out.slice(out.length - RULES.maxLog) : out };
  }
  const logMerge = (a, b) => { const A = logNormalize(a), B = logNormalize(b), ids = new Set(A.q.map(e => e.id)); return logNormalize({ q: A.q.concat(B.q.filter(e => !ids.has(e.id))) }); };
  function logAdd(raw, e, dev) {
    const L = logNormalize(raw), t = num(e.t) ? Math.floor(e.t) : Date.now();
    const id = String(dev || 'd').replace(/[^\w-]/g, '').slice(0, 12) + '-' + t.toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    return logNormalize({ q: L.q.concat([{ id, t, g: e.g | 0, u: e.u | 0, sk: String(e.sk), n: Math.min(9, Math.max(0, e.n | 0)), ms: Math.min(600000, Math.max(0, Math.round(e.ms || 0))) }]) });
  }
  /* حجار التمرين: ١٠ للصح من أول مرة، ٥ بعد محاولة، وسقف باليوم (بتوقيت غرينتش، عشان الجهاز والخادم يحسبوا نفس الشي). */
  function practice(logRaw, grade) {
    const P = RULES.earn.practice, g = Number(grade) || 3, per = {}, first = {}, days = {};
    let points = 0;
    for (const e of logNormalize(logRaw).q) {
      if (e.g !== g) continue;
      const d = utcDay(e.t), add = Math.min(e.n === 0 ? P.first : P.later, P.daily - (days[d] || 0));
      if (add > 0) { days[d] = (days[d] || 0) + add; points += add; }
      per[e.u] = (per[e.u] || 0) + 1; if (e.n === 0) first[e.u] = (first[e.u] || 0) + 1;
    }
    return { points, per, first, days };
  }
  const todayPoints = (logRaw, grade, now) => practice(logRaw, grade).days[utcDay(num(now) ? now : Date.now())] || 0;

  /* ما حقّقه الطفل في رياضيات صفّه، مجموعة مجموعة: دروس بستان المتقنة، ومراجعاتها، وتمرين اللعبة. now لحساب التأخّر فقط. */
  function progress(raw, now, grade, logRaw) {
    now = num(now) ? now : Date.now();
    const R = G(grade), fam = R.family, S = parse(raw), rv = obj(S.rv) || {}, gone = obj(S.rgone) || {}, done = obj(S.done) || {}, P = practice(logRaw, grade);
    let earned = P.points, total = 0, market = false;
    const units = R.units.map((u, i) => {
      const lm = u.lessons.filter(k => mastered(S, k, fam)).length, steps = Math.floor((P.first[i] || 0) / RULES.earn.practice.step);
      const m = Math.min(u.lessons.length, lm + steps);
      const rDone = u.reviews.filter(k => mastered(S, k, fam));
      const stars = Math.max(0, ...u.reviews.map(k => starsOf(mastered(S, k, fam), num(done[k]) ? done[k] : null)));
      const all = u.lessons.concat(u.reviews);
      const reviewed = all.filter(k => Object.prototype.hasOwnProperty.call(gone, k) && num(gone[k]) && gone[k] > 0).length;
      let overdue = 0; const due = [];
      for (const k of all) { const e = obj(rv[k]); if (e && num(e.due) && e.due <= now) { due.push(k); overdue = Math.max(overdue, Math.floor((dayStart(now) - dayStart(e.due)) / DAY)); } }
      earned += lm * RULES.earn.lesson + rDone.length * RULES.earn.unitReview + reviewed * RULES.earn.review;
      total += m; if (rDone.length || (steps >= u.lessons.length && u.lessons.length)) market = true;
      const next = u.lessons.find(k => !mastered(S, k, fam)) || u.reviews.find(k => !mastered(S, k, fam)) || null;
      return { title: u.title, n: u.lessons.length, m, lessons: lm, practiced: P.per[i] || 0, steps, reviews: rDone.length, stars, reviewed, overdue, due, next };
    });
    return { earned, practice: P.points, mastered: total, market, units };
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
    out.ops.sort(sortT);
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
  function state(progressRaw, ledgerRaw, now, grade, logRaw) {
    now = num(now) ? now : Date.now();
    const prog = progress(progressRaw, now, grade, logRaw), L = normalize(ledgerRaw), st = apply(L, prog), D = RULES.decay, b = {};
    for (const k of Object.keys(RULES.buildings)) {
      const r = RULES.buildings[k], u = r.unit == null ? null : prog.units[r.unit], lv = st.levels[k];
      const od = u ? u.overdue : 0, cond = !lv || !u ? 0 : od >= D.ruin ? 3 : od >= D.cracked ? 2 : od >= D.dust ? 1 : 0;
      const nextLv = lv + 1, canNext = nextLv <= RULES.cost.length;
      b[k] = { lv, cond, overdue: od, stars: u ? u.stars : 0, unit: r.unit, locked: !!r.market && !prog.market,
        next: u ? u.next : null, due: u ? u.due : [], cost: canNext ? RULES.cost[nextLv - 1] : null, open: canNext && unlocked(k, nextLv, prog) };
    }
    return { grade: Number(grade) || 3, earned: prog.earned, practice: prog.practice, today: todayPoints(logRaw, grade, now), spent: st.spent, balance: st.balance, seen: L.seen.earned,
      mastered: prog.mastered, market: prog.market, buildings: b, units: prog.units };
  }

  /* عملية بناء جديدة إن جازت، وإلا سبب الرفض (unknown، max، locked، cost). */
  function build(progressRaw, ledgerRaw, b, now, dev, grade, logRaw) {
    now = num(now) ? Math.floor(now) : Date.now();
    const prog = progress(progressRaw, now, grade, logRaw), L = normalize(ledgerRaw), st = apply(L, prog), lv = (st.levels[b] || 0) + 1;
    if (!RULES.buildings[b]) return { error: 'unknown' };
    if (lv > RULES.cost.length) return { error: 'max' };
    if (!unlocked(b, lv, prog)) return { error: 'locked' };
    if (st.balance < RULES.cost[lv - 1]) return { error: 'cost' };
    const id = String(dev || 'd').replace(/[^\w-]/g, '').slice(0, 16) + '-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    const op = { id, t: Math.max(now, L.ops.length ? L.ops[L.ops.length - 1].t + 1 : now), kind: 'build', b, lv };
    return { op, ledger: Object.assign({}, L, { ops: L.ops.concat([op]) }) };
  }
  const seenEarned = (ledgerRaw, earned) => Object.assign({}, normalize(ledgerRaw), { seen: { earned: Math.max(0, Math.floor(earned)) } });

  /* تقرير الأهل من سجل الأسئلة بس: الأسبوع الأخير، والمهارات، والتحسّن. Village.php report() بيحسب نفس الأرقام. */
  const pct = a => a.length ? Math.round(100 * a.filter(e => e.n === 0).length / a.length) : 0;
  function report(logRaw, now, grade) {
    now = num(now) ? now : Date.now();
    const g = Number(grade) || 3, all = logNormalize(logRaw).q.filter(e => e.g === g), week = all.filter(e => e.t > now - 7 * DAY);
    const by = {}, order = [];
    for (const e of all) { if (!RULES.skills[e.sk]) continue; if (!by[e.sk]) { by[e.sk] = []; order.push(e.sk); } by[e.sk].push(e); }
    const skills = order.map(k => { const a = by[k], h = Math.floor(a.length / 2), old = pct(a.slice(0, h)), neu = pct(a.slice(h));
      return { sk: k, name: RULES.skills[k].n, subject: RULES.skills[k].s, n: a.length, week: a.filter(e => e.t > now - 7 * DAY).length, p: pct(a), old, neu,
        trend: a.length >= 6 ? (neu - old >= 15 ? 1 : old - neu >= 15 ? -1 : 0) : 0 }; })
      .sort((x, y) => y.n - x.n || (x.sk < y.sk ? -1 : 1));
    const enough = skills.filter(r => r.n >= 4);
    const pick = (list, f) => list.reduce((b, r) => b == null || f(r, b) ? r : b, null);
    const best = pick(enough.filter(r => r.p >= 65), (r, b) => r.p > b.p), weak = pick(enough.filter(r => r.p < 65), (r, b) => r.p < b.p), up = pick(enough.filter(r => r.trend > 0), (r, b) => r.neu - r.old > b.neu - b.old);
    return { grade: g, days: new Set(week.map(e => utcDay(e.t))).size, questions: week.length, first: pct(week), minutes: Math.round(week.reduce((a, e) => a + e.ms, 0) / 60000),
      total: all.length, skills, best: best && best.sk, weak: weak && weak.sk, up: up && up.sk, enough: all.length >= 8 };
  }

  return { RULES, KEY, LOG, G, mastered, starsOf, progress, practice, todayPoints, unlocked, normalize, apply, merge, state, build, seenEarned, logNormalize, logMerge, logAdd, report };
});
