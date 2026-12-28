/* مختبرات ومغامرات أضافها المدير من اللوحة (backend/app/Support/MadeLessons.php)، لكل المواد.
   live-merge.js يضعها في BUSTAN_PLAY ويطلب هذا الملف حين يوجد منها شيء فقط. تُعرض بطاقاتها تحت مختبرات المادة ومغامراتها (#/lab و#/play)،
   ويفتح كل نشاط في نافذة فوق الصفحة، فلا تعرف به ملفات المادة ولا يلمس تقدّم الدروس. أفضل نتيجة تُحفظ على هذا الجهاز لكل طفل.
   إصداره (?v=) هو إصدار live-merge.js: إن تغيّر هذا الملف فغيّر إصدار ذاك في كل الصفحات. */
(function () {
  'use strict';
  const P = window.BUSTAN_PLAY; if (!P || !Array.isArray(P.items) || !P.items.length || window.BUSTAN_PLAY_ON) return; window.BUSTAN_PLAY_ON = true;
  const doc = document, AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* كل نص يوضع نصًّا لا HTML. */
  const el = (tag, more, ...kids) => {
    const e = doc.createElement(tag);
    for (const [k, v] of Object.entries(more || {})) { if (v == null || v === false) continue; if (k === 'on') e.onclick = v; else if (k === 'cls') e.className = v; else e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.flat().filter(x => x != null && x !== '')); return e;
  };
  const say = (tag, text, cls) => el(tag, { cls, dir: 'auto' }, text), ltr = s => /^[^\u0600-\u06ff]*[A-Za-z]/.test(s);
  const picture = (src, alt) => (src ? el('img', { src, alt, cls: 'bxp-pic', decoding: 'async' }) : null);

  // ———— أفضل نتيجة ————
  const BOX = 'bustan_play_best', who = () => { try { const c = window.PROFILES && window.PROFILES.current(); return (c && c.id) || 'guest'; } catch (e) { return 'guest'; } };
  const all = () => { try { const o = JSON.parse(localStorage.getItem(BOX)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  const best = id => { const n = (all()[who()] || {})[P.subject + '/' + id]; return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null; };
  const keep = (id, n) => { try { const o = all(), w = who(), was = best(id); if (was !== null && was >= n) return; (o[w] = o[w] || {})[P.subject + '/' + id] = n; localStorage.setItem(BOX, JSON.stringify(o)); } catch (e) {} };

  const CSS = `.bxp-more{margin:22px 0 8px;clear:both}.bxp-more h2{font-size:1.25em;margin:0 0 10px}.bxp-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:12px}
.bxp-tile{display:grid;gap:4px;text-align:start;padding:16px;min-height:88px;border:2px solid var(--bxp-l);border-radius:18px;background:var(--bxp-c);color:var(--bxp-i);font:inherit;cursor:pointer;align-content:start}.bxp-tile b{font-size:1.08em}.bxp-tile small{color:var(--bxp-m);font-size:.9em}.bxp-tile .bxp-best{color:var(--bxp-g);font-weight:700}
.bxp-more,.bxp{--bxp-c:#fff;--bxp-i:#22301a;--bxp-m:#5b6650;--bxp-l:#d9e2cc;--bxp-g:#3d6410;--bxp-s:#eef5dc;--bxp-b:#4c7a16;--bxp-r:#8a2a24;--bxp-rs:#fbe3e1}
.bxp-more.is-dark,.bxp.is-dark{--bxp-c:#1f2a1b;--bxp-i:#f0f4e8;--bxp-m:#b9c4ab;--bxp-l:#45543b;--bxp-g:#b8dd84;--bxp-s:#2f4022;--bxp-b:#4c7a16;--bxp-r:#ffb8b0;--bxp-rs:#4a2320}
.bxp-tile:focus-visible,.bxp button:focus-visible{outline:3px solid #e0a030;outline-offset:2px}
.bxp{direction:rtl;width:min(680px,100vw);max-width:100vw;max-height:100dvh;box-sizing:border-box;border:0;border-radius:22px;padding:0;background:var(--bxp-c);color:var(--bxp-i);font:500 18px/1.7 inherit;font-family:inherit}.bxp::backdrop{background:rgba(20,30,14,.6)}
@media (max-width:700px){.bxp{width:100vw;height:100dvh;margin:0;border-radius:0}}
.bxp header{position:sticky;top:0;display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 18px;background:var(--bxp-c);border-bottom:1px solid var(--bxp-l);z-index:1}.bxp h2{margin:0;font-size:20px;line-height:1.5;overflow-wrap:anywhere}
.bxp-body{padding:18px;display:grid;gap:14px}.bxp p{margin:0}.bxp-n{color:var(--bxp-m);font-size:16px}.bxp-q{font-size:21px;font-weight:700;overflow-wrap:anywhere;white-space:pre-line}
.bxp button{font:inherit;font-weight:600;min-height:48px;border-radius:14px;border:2px solid var(--bxp-l);background:var(--bxp-c);color:var(--bxp-i);padding:8px 16px;cursor:pointer;overflow-wrap:anywhere}.bxp button.bxp-go{background:var(--bxp-b);border-color:var(--bxp-b);color:#fff}.bxp button:disabled{cursor:default}
.bxp-x{flex:none}.bxp-opts{display:grid;gap:10px}.bxp-opts button{text-align:start}.bxp button.is-on{border-color:var(--bxp-b);background:var(--bxp-s)}.bxp button.is-ok{border-color:var(--bxp-g);background:var(--bxp-s);color:var(--bxp-g)}.bxp button.is-no{border-color:var(--bxp-r);background:var(--bxp-rs);color:var(--bxp-r)}
.bxp-say{min-height:1.7em;overflow-wrap:anywhere}.bxp-say.is-ok{color:var(--bxp-g)}.bxp-say.is-no{color:var(--bxp-r)}.bxp-row{display:flex;flex-wrap:wrap;gap:10px}.bxp-two{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:start}.bxp-two>div{display:grid;gap:10px}
.bxp-line{min-height:56px;padding:6px;border-bottom:2px dashed var(--bxp-l)}.bxp-card{min-height:170px!important;font-size:26px!important;width:100%;text-align:center}.bxp-pic{max-width:100%;max-height:46dvh;border-radius:14px;margin:0 auto;display:block;background:#fff}.bxp-end{text-align:center;display:grid;gap:12px;justify-items:center;padding:14px 0}.bxp-end b{font-size:34px}`;

  /* الوضع الداكن من لون الصفحة نفسها، فلكل مادة طريقتها فيه. */
  function dark() {
    for (const e of [doc.body, doc.documentElement]) { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(getComputedStyle(e).backgroundColor); if (m && m[4] !== '0') return +m[1] * 0.3 + +m[2] * 0.59 + +m[3] * 0.11 < 110; }
    return false;
  }

  // ———— النافذة ————
  let box = null;
  function open(it) {
    if (box) box.close();
    const body = el('div', { cls: 'bxp-body' }), from = doc.activeElement, d = box = el('dialog', { cls: 'bxp' + (dark() ? ' is-dark' : ''), 'aria-label': it.t }, el('header', {}, say('h2', it.t), el('button', { type: 'button', cls: 'bxp-x', on: () => d.close() }, 'إغلاق')), body);
    d.addEventListener('close', () => { d.remove(); if (box === d) box = null; draw(true); const t = from && from.isConnected ? from : doc.querySelector('.bxp-tile[data-id="' + it.id + '"]'); if (t) t.focus(); });
    doc.body.append(d); d.showModal(); start(it, body);
  }
  const put = (body, ...kids) => { body.replaceChildren(...kids.flat().filter(Boolean)); const s = body.closest('dialog'); if (s) s.scrollTop = 0; const f = body.querySelector('[data-focus]') || body.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
  const start = (it, body) => (PLAY[it.play] || (() => {}))(it, body, (n, text) => {
    if (n !== null) keep(it.id, n);
    put(body, el('div', { cls: 'bxp-end', role: 'status' }, el('b', {}, n === null ? 'أحسنت!' : n >= 80 ? 'أحسنت!' : n >= 50 ? 'جيّد!' : 'محاولة جيّدة'), el('p', {}, text)),
      el('div', { cls: 'bxp-row' }, el('button', { type: 'button', cls: 'bxp-go', 'data-focus': '', on: () => start(it, body) }, 'مرّة أخرى'), el('button', { type: 'button', on: () => body.closest('dialog').close() }, 'إغلاق')));
  });
  const count = (i, n) => el('p', { cls: 'bxp-n' }, AR(i + 1) + ' من ' + AR(n)), note = () => el('p', { cls: 'bxp-say', role: 'status', 'aria-live': 'polite' });
  const tell = (e, ok, ...text) => { e.className = 'bxp-say ' + (ok ? 'is-ok' : 'is-no'); e.replaceChildren(ok ? '✔ ' : '✘ ', ...text); };
  const go = (text, on) => el('button', { type: 'button', cls: 'bxp-go', on }, text);
  const share = (ok, n) => Math.round(100 * ok / Math.max(1, n)), score = (ok, n) => 'أجبت ' + AR(ok) + ' إجابات صحيحة من ' + AR(n) + '.';

  const PLAY = {
    quiz(it, body, end) {
      const Q = mix(it.items); let i = 0, ok = 0;
      const show = () => {
        if (i >= Q.length) return end(share(ok, Q.length), score(ok, Q.length));
        const x = Q[i], out = note(), foot = el('div', { cls: 'bxp-row' }), right = x.o[x.a];
        const opts = mix(x.o).map(t => { const b = say('button', t); b.type = 'button'; b.onclick = () => {
          const good = t === right; if (good) ok++;
          opts.forEach(o => { o.disabled = true; if (o.textContent === right) o.classList.add('is-ok'); }); if (!good) b.classList.add('is-no');
          tell(out, good, good ? 'صحيح. ' : 'الجواب: ', good ? '' : el('bdi', {}, right), good || !x.ex ? '' : '. ', el('bdi', {}, x.ex || ''));
          const n = go(i + 1 < Q.length ? 'التالي' : 'النتيجة', () => { i++; show(); }); foot.append(n); n.focus();
        }; return b; });
        put(body, count(i, Q.length), picture(x.img, 'صورة مع السؤال'), say('p', x.q, 'bxp-q'), el('div', { cls: 'bxp-opts' }, opts), out, foot);
      }; show();
    },
    match(it, body, end) {
      /* ستة أزواج في كل جولة على الأكثر، ولا تبقى جولة بزوج واحد. */
      const Q = mix(it.items), rounds = [], size = Math.ceil(Q.length / Math.ceil(Q.length / 6)); while (Q.length) rounds.push(Q.splice(0, size));
      let r = 0, miss = 0; const total = it.items.length;
      const show = () => {
        if (r >= rounds.length) return end(share(total, total + miss), miss ? 'وصلت كل الأزواج، وأخطأت ' + AR(miss) + (miss > 2 && miss < 11 ? ' مرّات.' : ' مرّة.') : 'وصلت كل الأزواج من أول مرّة.');
        const R = rounds[r], out = note(), on = [null, null]; let left = R.length;
        const col = side => mix(R).map(x => { const b = say('button', x[side]); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.onclick = () => {
          if (on[side]) { on[side].b.classList.remove('is-on'); on[side].b.setAttribute('aria-pressed', 'false'); }
          on[side] = { b, x }; b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true'); if (!on[0] || !on[1]) return;
          const good = on[0].x === on[1].x; for (const o of on) { o.b.classList.remove('is-on'); o.b.setAttribute('aria-pressed', 'false'); if (good) { o.b.classList.add('is-ok'); o.b.disabled = true; } }
          if (good) tell(out, true, el('bdi', {}, on[0].x[0]), ' — ', el('bdi', {}, on[0].x[1])); else { miss++; tell(out, false, 'ليسا زوجًا. جرّب مرّة أخرى.'); }
          on[0] = on[1] = null; if (good && !--left) { const n = go(r + 1 < rounds.length ? 'الجولة التالية' : 'النتيجة', () => { r++; show(); }); out.after(n); n.focus(); }
        }; return b; });
        put(body, el('p', { cls: 'bxp-n' }, (rounds.length > 1 ? 'الجولة ' + AR(r + 1) + ' من ' + AR(rounds.length) + '. ' : '') + 'اختر من العمود الأول، ثم ما يناسبه من الثاني.'), el('div', { cls: 'bxp-two' }, el('div', {}, col(0)), el('div', {}, col(1))), out);
      }; show();
    },
    order(it, body, end) {
      const Q = mix(it.items); let i = 0, ok = 0;
      const show = () => {
        if (i >= Q.length) return end(share(ok, Q.length), 'رتّبت ' + AR(ok) + ' من ' + AR(Q.length) + ' من أول مرّة.');
        const s = Q[i], w = s.trim().split(/\s+/), dir = ltr(s) ? 'ltr' : 'rtl', out = note(), line = el('div', { cls: 'bxp-row bxp-line', dir, 'aria-label': 'جملتي', role: 'group' }), bag = el('div', { cls: 'bxp-row', dir }), foot = el('div', { cls: 'bxp-row' }); let pick = [], first = true;
        let at = mix(w.map((_, k) => k)); if (at.map(k => w[k]).join(' ') === w.join(' ')) at = at.reverse();
        const draw1 = to => {
          line.replaceChildren(...pick.map(k => { const b = el('button', { type: 'button', cls: 'is-on', 'data-k': k, 'aria-label': 'أرجع ' + w[k] }, w[k]); b.onclick = () => { pick = pick.filter(x => x !== k); draw1(k); }; return b; }));
          bag.replaceChildren(...at.filter(k => !pick.includes(k)).map(k => el('button', { type: 'button', 'data-k': k, on: () => { pick.push(k); draw1(null); } }, w[k])));
          const f = (to === null ? null : bag.querySelector('[data-k="' + to + '"]')) || bag.querySelector('button') || foot.querySelector('button'); if (f) f.focus();
        };
        const check = go('تحقّق', () => {
          if (pick.length < w.length) return tell(out, false, 'ضع كل الكلمات أولًا.');
          const good = pick.map(k => w[k]).join(' ') === w.join(' ');
          if (good || !first) { if (good && first) ok++; tell(out, good, good ? 'صحيح. ' : 'الجملة: ', el('bdi', {}, w.join(' '))); [...line.children].forEach(b => { b.disabled = true; }); const n = go(i + 1 < Q.length ? 'التالية' : 'النتيجة', () => { i++; show(); }); foot.replaceChildren(n); n.focus(); }
          else { first = false; tell(out, false, 'ليس هذا الترتيب. اضغط كلمة لتعود، ثم جرّب مرّة أخرى.'); }
        });
        foot.append(check); put(body, count(i, Q.length), el('p', {}, 'اضغط الكلمات بترتيبها الصحيح.'), line, bag, out, foot); draw1(null);
      }; show();
    },
    cards(it, body, end) {
      let Q = mix(it.items); const n = Q.length;
      const show = () => {
        if (!Q.length) return end(null, 'عرفت البطاقات كلها.');
        const x = Q[0]; let back = false; const card = el('button', { type: 'button', cls: 'bxp-card', 'data-focus': '', dir: 'auto' }, x[0]), foot = el('div', { cls: 'bxp-row' }), out = note(); out.className = 'bxp-n';
        card.onclick = () => { back = !back; card.textContent = x[back ? 1 : 0]; card.classList.toggle('is-on', back); out.textContent = back ? 'هل تذكّرتها؟' : ''; if (back && !foot.children.length) foot.append(go('عرفتها', () => { Q.shift(); show(); }), el('button', { type: 'button', on: () => { Q.push(Q.shift()); show(); } }, 'أراجعها')); };
        put(body, el('p', { cls: 'bxp-n' }, 'بقي ' + AR(Q.length) + ' من ' + AR(n) + '. تذكّر، ثم اضغط البطاقة لتقلبها.'), card, out, foot);
      }; show();
    },
    steps(it, body, end) {
      const S = it.items, F = mix(it.facts || []); let i = 0, ok = 0;
      const step = () => {
        if (i >= S.length) { i = 0; return F.length ? fact() : end(null, 'أنهيت التجربة.'); }
        const x = S[i]; put(body, el('p', { cls: 'bxp-n' }, 'الخطوة ' + AR(i + 1) + ' من ' + AR(S.length)), x.h ? say('p', x.h, 'bxp-q') : null, picture(x.img, x.h || 'صورة الخطوة'), say('p', x.b),
          el('div', { cls: 'bxp-row' }, go(i + 1 < S.length ? 'الخطوة التالية' : F.length ? 'أتوقّع ثم أتحقّق' : 'أنهيت', () => { i++; step(); }), i ? el('button', { type: 'button', on: () => { i--; step(); } }, 'السابقة') : null));
      };
      const fact = () => {
        if (i >= F.length) return end(share(ok, F.length), 'صدق توقّعك في ' + AR(ok) + ' من ' + AR(F.length) + '.');
        const x = F[i], out = note(), foot = el('div', { cls: 'bxp-row' }), yes = [1, 0].map(v => el('button', { type: 'button', on: e => {
          const good = v === (x[1] ? 1 : 0); if (good) ok++; yes.forEach(b => { b.disabled = true; }); e.currentTarget.classList.add(good ? 'is-ok' : 'is-no');
          tell(out, good, (good ? 'توقّع صحيح. ' : 'ليس كذلك. ') + 'العبارة ' + (x[1] ? 'صحيحة. ' : 'خاطئة. '), el('bdi', {}, x[2] || '')); const n = go(i + 1 < F.length ? 'التالية' : 'النتيجة', () => { i++; fact(); }); foot.append(n); n.focus();
        } }, v ? 'أتوقّع: صحيحة' : 'أتوقّع: خاطئة'));
        put(body, count(i, F.length), say('p', x[0], 'bxp-q'), el('div', { cls: 'bxp-row' }, yes), out, foot);
      }; step();
    }
  };

  // ———— البطاقات في صفحة المختبر أو المغامرات ————
  const here = () => { const m = /^#\/(lab|play)\/?(?:\?|$)/.exec(location.hash); return m ? (m[1] === 'lab' ? 'lab' : 'adv') : ''; };
  function draw(again) {
    const place = here(), old = doc.querySelector('.bxp-more'), app = doc.getElementById('app'), to = app && (app.querySelector('main') || app);
    if (old && (again || !place || old.dataset.place !== place)) old.remove(); else if (old) return;
    const list = P.items.filter(x => place && String(x.id).startsWith(place + '-') && PLAY[x.play]); if (!list.length || !to || !to.children.length) return;
    to.append(el('section', { cls: 'bxp-more' + (dark() ? ' is-dark' : ''), 'data-place': place, dir: 'rtl' }, el('h2', {}, place === 'lab' ? 'تجارب إضافية' : 'مغامرات إضافية'),
      el('div', { cls: 'bxp-tiles' }, list.map(x => { const n = best(x.id); return el('button', { type: 'button', cls: 'bxp-tile', 'data-id': x.id, on: () => open(x) }, say('b', x.t), x.s ? say('small', x.s) : null, n === null ? null : el('small', { cls: 'bxp-best' }, 'أفضل نتيجة: ' + AR(n) + '٪')); }))));
  }
  function run() {
    doc.head.append(el('style', {}, CSS)); draw();
    /* صفحات المادة تكتب نفسها من جديد عند كل انتقال، فتعود البطاقات بعدها. */
    let wait = 0; new MutationObserver(() => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; draw(); }); }).observe(doc.getElementById('app') || doc.body, { childList: true, subtree: true });
    addEventListener('hashchange', () => { if (box) box.close(); draw(); });
    const it = P.open && P.items.find(x => x.id === P.open); if (it) open(it);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', run); else run();
})();
