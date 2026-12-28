/* الصور والتسجيلات في محرّر الدرس (lesson-editor.js).
   - الصورة حقل في الدرس نفسه، وقيمتها مكان الملف في الموقع. تُصغَّر في المتصفّح قبل الرفع، والخادم يفحصها (LessonMedia.php).
   - التسجيل محفوظ بجانب الدرس: لكل نص يُقرأ مكبّر صوت يقول إن كان له تسجيل، ويشغّله من فهرس المادة نفسه (LessonSound.php).
     ما يختاره المدير يبقى مع نصّه أينما نُقل، ولا يُرسل إن تغيّرت كلمات النص بعده إلا إن قال إنه ما زال يناسبها. */
window.LE_MEDIA = function (D, X) {
  'use strict';
  var h = X.h, V = D.voice, loading = 0, sound = null;
  var link = function (text, fn) { return h('button', { type: 'button', class: 'le-link', onclick: fn }, text); };
  var isFile = function (s) { return /^[\w./-]+\.(webp|png|jpe?g|gif|mp3|m4a|ogg|wav)$/i.test(s || ''); };

  // ———— الرفع ————
  function shrink(file) {
    if (/gif|svg/.test(file.type) || !window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file).then(function (b) {
      var r = Math.min(1, 1400 / Math.max(b.width, b.height)); if (r === 1 && file.size < 300000 && /webp|jpeg|png/.test(file.type)) return file;
      var c = document.createElement('canvas'), x; c.width = Math.max(1, Math.round(b.width * r)); c.height = Math.max(1, Math.round(b.height * r)); x = c.getContext('2d'); x.drawImage(b, 0, 0, c.width, c.height);
      var to = function (type, q) { return new Promise(function (ok) { c.toBlob(ok, type, q); }); };
      return to('image/webp', 0.86).then(function (o) {
        if (o && o.type === 'image/webp') return o;
        x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return to('image/jpeg', 0.88); // متصفّح لا يكتب WebP
      }).then(function (o) { return o && (r < 1 || o.size < file.size || !/webp|jpeg|png/.test(file.type)) ? o : file; });
    }).catch(function () { return file; });
  }
  function send(kind, file) {
    loading++;
    return (kind === 'image' ? shrink(file) : Promise.resolve(file)).then(function (f) {
      var d = new FormData(), head = X.headers(); delete head['Content-Type']; d.append('kind', kind); d.append('file', f, D.name); // اسم الملف على جهاز المدير لا يصل إلى الموقع
      return fetch(D.urls.media, { method: 'POST', headers: head, credentials: 'same-origin', body: d });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (x) {
        if (r.ok && x.path) return x;
        throw new Error(r.status === 413 ? 'الملف كبير جدًا.' : r.status === 419 || r.status === 401 ? 'انتهت جلستك. سجّل الدخول في تبويب آخر ثم جرّب من جديد.' : r.status === 429 ? 'رفعت ملفات كثيرة متتالية. انتظر دقيقة.' : r.status < 500 && x.message ? x.message : 'تعذّر الرفع. جرّب بعد قليل.');
      });
    }, function () { throw new Error('لا اتصال، فلم يُرفع الملف.'); }).then(function (x) { loading--; return x; }, function (e) { loading--; throw e; });
  }
  /* زر يفتح اختيار الملف. at: سطر الحالة، ودون done لا يتغيّر شيء. */
  function uploader(kind, text, at, done) {
    var i = h('input', { type: 'file', accept: kind === 'image' ? 'image/*' : '.mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a', hidden: true, tabindex: -1 });
    i.addEventListener('change', function (e) {
      e.stopPropagation(); var f = i.files[0]; i.value = ''; if (!f) return; at.textContent = 'نرفع الملف…'; at.classList.remove('is-bad');
      send(kind, f).then(function (x) { at.textContent = ''; done(x.path); }, function (x) { at.textContent = x.message; at.classList.add('is-bad'); });
    });
    i.addEventListener('input', function (e) { e.stopPropagation(); });
    return h('span', {}, link(text, function () { i.click(); }), i);
  }

  // ———— الاختيار من صور الموقع ————
  function library(done, only) {
    var grid = h('div', { class: 'le-grid' }), more = h('button', { type: 'button', class: 'btn ghost small', onclick: function () { load(folder, page + 1); } }, 'صور أخرى'), note = h('p', { class: 'hint', role: 'status' }), folder, page, turn = 0;
    var tabs = [[D.dir + 'bookimg', 'صور كتاب المادة'], ['media/u', 'صور رفعتها من اللوحة']].filter(function (t) { return !only || t[0] === only; }).map(function (t) { var b = h('button', { type: 'button', class: 'btn ghost small', onclick: function () { load(t[0], 1); } }, t[1]); b.at = t[0]; return b; });
    var box = h('dialog', { class: 'le-dlg', 'aria-label': 'اختيار صورة' }, h('div', { class: 'le-dh' }, h('h2', {}, 'اختر صورة'), h('button', { type: 'button', class: 'btn ghost small', onclick: function () { box.close(); } }, 'إغلاق')), only ? null : h('div', { class: 'le-acts' }, tabs[0], tabs[1]), note, grid, more);
    function load(to, n) {
      folder = to; page = n; var mine = ++turn; if (n === 1) grid.textContent = ''; more.hidden = true; note.textContent = 'نحمّل الصور…'; tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.at === to)); });
      fetch(D.urls.library + '?type=image&per=36&page=' + n + '&folder=' + encodeURIComponent(to), { headers: { Accept: 'application/json' }, credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (d) {
        if (mine !== turn) return; note.textContent = d.total ? '' : 'لا صور هنا بعد.'; more.hidden = n * d.per >= d.total;
        d.items.forEach(function (x) { grid.append(h('button', { type: 'button', 'aria-label': 'اختر ' + x.p.split('/').pop(), onclick: function () { box.close(); done(x.p); } }, h('img', { src: '/' + x.p, alt: '', loading: 'lazy' }), h('small', { dir: 'ltr' }, x.p.split('/').pop()))); });
      }).catch(function () { if (mine === turn) note.textContent = 'تعذّر تحميل الصور. جرّب مرة أخرى.'; });
    }
    box.addEventListener('close', function () { box.remove(); }); box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    document.getElementById('le').append(box); box.showModal(); load(only || tabs[0].at, 1);
  }

  // ———— حقول الصور ————
  /* o: {src, alt, none, up, drop, dropped(), done(path)} */
  function frame(o) {
    var at = h('p', { class: 'le-ps', role: 'status' }), img = o.src ? h('img', { src: '/' + o.src, alt: o.alt, loading: 'lazy' }) : null;
    if (img) img.addEventListener('error', function () { img.replaceWith(h('span', {}, 'لم نجد هذه الصورة')); });
    return h('div', { class: 'le-pic' }, img ? h('a', { class: 'le-th', href: '/' + o.src, target: '_blank', rel: 'noopener', 'aria-label': 'افتح الصورة كبيرة' }, img) : o.none ? h('span', { class: 'le-th' }, o.none) : null,
      h('div', { class: 'le-pa' }, o.text ? h('span', { class: 'le-scene' }, o.text) : null, uploader('image', o.up, at, o.done), link('اختر من صور الموقع', function () { library(o.done); }), o.drop ? link(o.drop, o.dropped) : null, at));
  }
  /* يعيد رسم نفسه بعد كل تغيير، ويُبقي التركيز داخله. */
  function live(draw) {
    var w = h('div', { class: 'le-live' });
    w.redraw = function (changed) { var had = w.contains(document.activeElement); w.textContent = ''; w.append(draw(w)); if (changed) { X.touch(w); if (had) { var b = w.querySelector('button'); if (b) b.focus({ preventScroll: true }); } } };
    w.redraw(); return w;
  }
  function image(f, o, k, name) {
    return live(function (w) { return frame({ src: o[k], alt: name, none: f.maybe ? null : 'بلا صورة', up: o[k] ? 'ارفع صورة أخرى' : 'ارفع صورة', drop: f.maybe && o[k] ? 'احذف الصورة' : null, dropped: function () { o[k] = ''; w.redraw(true); }, done: function (p) { o[k] = p; w.redraw(true); } }); });
  }
  function scene(f, o, k, name) {
    var v = o[k];
    return live(function (w) {
      var done = function (p) { v.f = p; w.redraw(true); };
      if (!v.f) return frame({ text: v.d ? 'مع هذا النص ' + v.d + '.' : '', up: v.d ? 'ضع صورة بدلًا منه' : 'أضف صورة', done: done });
      return h('div', { class: 'le-row' }, frame({ src: v.f, alt: v.alt || name, up: 'ارفع صورة أخرى', drop: v.d ? 'أرجع الرسم' : 'احذف الصورة', dropped: function () { v.f = v.alt = ''; w.redraw(true); }, done: done }),
        h('label', { class: 'le-f' }, h('span', { class: 'le-l' }, 'ما في الصورة، بكلمات قليلة (يسمعها طفل لا يرى)'), X.words({ max: 120 }, v, 'alt', name + '، وصف الصورة')));
    });
  }
  /* صفحة من الكتاب: رقمها يكفي، إلا إن وُضعت لها صورة. صفحات الجزء الثاني 1000 فأكثر. */
  function leaf(f, o, k, name, part2) {
    var v = o[k], base = v.p >= 1000 || (!v.p && part2) ? 1000 : 0, src = function () { return v.f || (v.p > base ? f.dir + 'bookimg/p' + v.p + '.webp' : ''); };
    return live(function (w) {
      var e = h('input', { type: 'number', min: 1, max: 400, inputmode: 'numeric', class: 'le-pg', 'aria-label': name + '، رقم الصفحة' }), pic = live(function () { return frame({ src: src(), alt: name, none: 'اكتب رقم الصفحة', up: v.f ? 'ارفع صورة أخرى' : 'ضع صورة أخرى للصفحة', drop: v.f ? 'أرجع صورة الكتاب' : null, dropped: function () { v.f = ''; w.redraw(true); }, done: function (p) { v.f = p; w.redraw(true); } }); });
      e.value = v.p ? v.p - base : ''; e.addEventListener('input', function () { v.p = e.value === '' ? null : +e.value + base; pic.redraw(); X.touch(e); });
      return h('div', { class: 'le-leaf' }, h('label', { class: 'le-f' }, h('span', { class: 'le-l' }, 'الصفحة'), e), pic);
    });
  }
  /* صورة داخل نص منسّق (الصف الثالث). */
  function insert(done) {
    var a = { alt: '' }, at = h('p', { class: 'le-ps', role: 'status' }), box = h('div', { class: 'le-ins', hidden: true }), text = X.quiet(a, 'alt', 120), alt = function () { return clean(a.alt.replace(/["<>&]/g, ' ')); }, put = function (p) { done(p, alt()); box.hidden = true; text.value = a.alt = ''; };
    box.append(h('label', { class: 'le-f' }, h('span', { class: 'le-l' }, 'ما في الصورة، بكلمات قليلة (يسمعها طفل لا يرى)'), text), h('div', { class: 'le-pa' }, uploader('image', 'ارفع الصورة', at, put), link('اختر مما رفعته', function () { library(put, 'media/u'); }), at));
    box.addEventListener('click', function (e) { if (e.target.closest('button') && !alt()) { e.preventDefault(); e.stopPropagation(); at.textContent = 'اكتب أولًا ما في الصورة.'; at.classList.add('is-bad'); text.focus(); } }, true);
    return [link('أضف صورة', function () { box.hidden = !box.hidden; if (!box.hidden) box.querySelector('input').focus(); }), box];
  }

  // ———— التسجيلات ————
  var clean = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); };
  var bare = function (s) { return clean(s.replace(/&[a-z]+;/gi, ' ').normalize('NFC').replace(/[\u0610-\u061a\u0640\u064b-\u065f\u0670]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')); };
  var flat = function (s) { return clean(s.replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-')).toLowerCase(); };
  /* متى يبقى التسجيل صالحًا للنص بعد تعديله: كما تفعل صفحات الموقع (live-merge.js). */
  var same = function (a, b) { var f = V.family === 'en' ? flat : V.family === 'g3' || V.family === 'ar' ? bare : function (s) { return clean(s.replace(/[\u200b-\u200d]/g, '')); }; return f(a) === f(b); };
  var sentences = function (s) { return [].concat.apply([], String(s || '').split(/\n\s*\n/).map(function (p) { return p.split(/(?<=[.!?])\s+(?=[A-Z"'])/); })).map(clean).filter(Boolean); };

  /* كل نص يُقرأ ومكانه، كما في LessonForm::voices. o وkey: أين يُحفظ اختياره، فينتقل معه. */
  function walk(fn) {
    var add = function (at, text, o, key, f) { text = clean(text); if (text && text !== '*') fn(at, text, o, key, f); };
    var go = function (f, o, k, at) {
      var v = o[k];
      if (f.type === 'text' && f.voice === 'sentences') sentences(v).forEach(function (t, n) { fn(at + '.' + n, t, o, 's:' + t, f); });
      else if (f.type === 'text' && f.voice) add(at, v, o, k, f);
      else if (f.type === 'list') v.forEach(function (x, i) { go(f.of, x, 'v', at + '.' + i); });
      else if (f.type === 'row') {
        if (f.voice) add(at, whole(f, v), o, '$', f);
        f.fields.forEach(function (x) { if (!Object.prototype.hasOwnProperty.call(v, x[0])) return; if (x[1].type !== 'choice') go(x[1], v, x[0], at + '.' + x[0]); else if (x[1].voice) v['*'].o.forEach(function (c, n) { add(at + '.*.' + n, c.v, c, 'v', x[1]); }); });
      }
    };
    D.sections.forEach(function (s) { if (s.path[0] !== '@') go(s.field, s, 'value', s.path); });
  }
  var whole = function (f, v) { return f.voice.map(function (k) { return String(v[k]).replace(/<[^>]*>/g, ' '); }).join(' '); };

  /* st: {k: مفتاحه في فهرس المادة، text: نصّه حين فُتحت الصفحة، f: ما اختاره المدير ('' = بلا تسجيل)، said: النص الذي اختير له} */
  var chosen = new WeakMap(), all = [];
  function state(o, key, text) { var m = chosen.get(o); if (!m) chosen.set(o, m = {}); return m[key] || (m[key] = { k: null, text: text, said: text }); }
  if (V) walk(function (at, text, o, key) { var x = V.at[at], st = state(o, key, text); if (x) { st.k = x.k; if (x.f !== undefined) st.f = x.f; } });

  /* ملفات التسجيل في صفحة المادة نفسها، في إطار مخفي: فهرسها يعرف ما يُسمع الآن. */
  var W = null, words2 = null;
  if (V && V.scripts.length) {
    var fr = h('iframe', { hidden: true, title: '', tabindex: -1, 'aria-hidden': 'true' });
    fr.srcdoc = '<!doctype html><meta charset="utf-8"><body>' + V.scripts.map(function (s) { return '<script src="' + s.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"><\/script>'; }).join('');
    fr.addEventListener('load', function () { W = fr.contentWindow; all.forEach(function (c) { c.refresh(); }); }); document.body.append(fr);
  }
  /* التسجيل الذي يُسمع لهذا النص من تسجيلات الموقع نفسه، أو null. */
  function find(text, st, keeps, f) {
    if (!W) return null; var x, k = st.k;
    if (V.family === 'g1') { if (!W.G1_AUDIO) return null; var I = W.G1_AUDIO_INDEX || {}, l = f.say === 'sayExplain' ? 'ar' : undefined; x = keeps && k && k.say && I[W.G1_AUDIO.key(text, l, k.say)] || I[W.G1_AUDIO.key(text, l)]; return x ? 'g1/shared/audio/' + x + '.mp3' : null; }
    if (V.family === 'en') {
      words2 = words2 || ['EN_AUDIO', 'EN_AUDIO_AR'].map(function (n) { var m = new Map(), a = W[n] || {}; Object.keys(a.map || {}).forEach(function (t) { var y = a.map[t], z = typeof y === 'string' ? y : y && (y.f || y.file); if (z && !m.has(flat(t))) m.set(flat(t), D.dir + (a.base || 'audio/') + z); }); return m; });
      var t = flat(text); x = words2[f.lang === 'ar' ? 1 : 0]; return x.get(t) || (f.lang === 'ar' ? null : x.get(t.replace(/[.!?]+$/, ''))) || null;
    }
    if (!keeps || !k) return null;
    if (V.family === 'math') { x = k.split('/'); return W.MATH_NARR && (W.MATH_NARR.L[x[0]] || []).indexOf(x[1]) >= 0 ? D.dir + W.MATH_NARR.base + k + '.mp3' : null; }
    x = (W.AR_AUDIO || {})[k]; return x ? D.dir + 'audio/' + x : null;
  }
  function play(b, src, text) {
    if (sound) { var last = sound; sound = null; last.a.pause(); last.b.textContent = last.t; if (last.b === b) return; }
    var a = new Audio('/' + src), me = sound = { a: a, b: b, t: text }, end = function (e) { if (sound !== me) return; sound = null; b.textContent = e === 1 ? 'تعذّر تشغيله' : text; };
    b.textContent = 'أوقف'; a.onended = end; a.onerror = function () { end(1); }; var p = a.play(); if (p && p.catch) p.catch(function () { end(1); });
  }
  /* مكبّر صوت بجانب النص، وما يمكن فعله بتسجيله تحته. يعيد {b: الزر، p: ما تحته، refresh}. */
  function voice(f, o, key, get, name) {
    if (!V || !f.voice) return null;
    var p = h('div', { class: 'le-vp', hidden: true }), b = h('button', { type: 'button', class: 'le-ib le-vb', 'aria-expanded': 'false', onclick: function () { p.hidden = !p.hidden; c.refresh(); } }, X.icon('volume')), was = '', c = { b: b, p: p };
    c.refresh = function () {
      var text = clean(get()), st = state(o, key, text), keeps = same(text, st.said), base = same(text, st.text), site = find(text, st, base, f), mine = st.f !== undefined;
      var now = mine && keeps ? st.f || null : site, old = keeps || now ? null : mine ? st.f || null : find(st.text, st, true, f);
      var is = !text || text === '*' ? 'none' : old ? 'old' : now ? 'on' : 'off'; b.hidden = is === 'none' || (f.voice === 'known' && is === 'off' && !mine); if (b.hidden) p.hidden = true;
      if (is === 'old' && was && was !== 'old') p.hidden = false; was = is;
      b.className = 'le-ib le-vb is-' + is; b.setAttribute('aria-expanded', String(!p.hidden)); b.title = { on: 'له تسجيل', old: 'تغيّر النص، وتسجيله قديم', off: 'بلا تسجيل', none: '' }[is]; b.setAttribute('aria-label', name() + '، ' + b.title);
      if (p.hidden) { p.textContent = ''; p.sig = null; return; }
      var sig = JSON.stringify([is, now, old, mine && keeps, site]); if (p.sig === sig) return; p.sig = sig; // لا يُعاد رسمه مع كل حرف
      var at = h('p', { class: 'le-ps', role: 'status' }), set = function (x) { var t = clean(get()); if (x === undefined) { delete st.f; st.said = st.text; } else { st.f = x; st.said = t; } c.refresh(); X.touch(p); };
      var hear = function (src, t) { return link(t, function () { play(this, src, t); }); }, up = function (t) { return uploader('audio', t, at, set); };
      p.textContent = ''; p.append.apply(p, (is === 'old' ? [h('span', {}, 'تغيّر النص، فلن يُسمع تسجيله القديم.'), hear(old, 'اسمع القديم'), link('أبقِ القديم', function () { set(old); }), up('ارفع تسجيلًا جديدًا')]
        : is === 'on' ? [hear(now, 'استمع'), up('ارفع تسجيلًا آخر'), link('احذف التسجيل', function () { set(''); })] : [h('span', {}, mine && st.f === '' ? 'حذفت تسجيله، فلن يُسمع.' : 'بلا تسجيل.'), up('ارفع تسجيلًا')])
        .concat(mine && keeps && site && site !== now ? [link('أرجع تسجيل الموقع', function () { set(undefined); })] : [], h('small', {}, V.family === 'en' && f.lang !== 'ar' ? 'MP3 أو M4A. يُسمع مع هذه الكلمات أينما ظهرت في المادة.' : 'MP3 أو M4A.'), at));
    };
    all.push(c); c.refresh(); return c;
  }
  /* نص إنجليزي طويل يُقرأ جملة جملة: لكل جملة تسجيلها. */
  function lines(f, o, k, name) {
    if (!V) return null; var box = h('div', { class: 'le-vl', hidden: true }), sig = '', n = h('small', {}), b = link('تسجيلات الجمل', function () { box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); draw(); }), mine = [];
    b.setAttribute('aria-expanded', 'false');
    var draw = function () {
      var l = sentences(o[k]), has = l.filter(function (t) { var st = state(o, 's:' + t, t); return st.f !== undefined ? st.f : find(t, st, true, f); }).length; n.textContent = W ? has + ' من ' + l.length : '';
      if (box.hidden || sig === l.join('\n')) return; sig = l.join('\n'); box.textContent = ''; all = all.filter(function (c) { return mine.indexOf(c) < 0; }); mine = [];
      l.forEach(function (t, i) { var c = voice({ voice: true, lang: f.lang }, o, 's:' + t, function () { return t; }, function () { return name + '، الجملة ' + (i + 1); }); mine.push(c); box.append(h('div', { class: 'le-vr' }, h('bdi', { dir: 'ltr' }, t), c.b), c.p); });
    };
    all.push({ refresh: draw }); draw(); return { el: h('div', {}, h('div', { class: 'le-add' }, b, n), box), refresh: draw };
  }

  return {
    image: image, scene: scene, leaf: leaf, insert: insert, voice: voice, lines: lines, whole: whole, busy: function () { return loading > 0; },
    /* ما يُرسل مع الدرس: مكان النص => الملف. */
    sounds: function () { if (!V) return null; var out = {}; walk(function (at, text, o, key) { var st = state(o, key, text); if (st.f !== undefined && same(text, st.said)) out[at] = st.f; }); return out; },
    /* صورة أو تسجيل في قائمة الفروق. */
    show: function (kind, x) {
      if (!isFile(x)) return h('span', {}, x || (kind === 'image' ? 'بلا صورة' : x === '' ? 'بلا تسجيل' : 'كما في الموقع'));
      return kind === 'image' ? h('a', { href: '/' + x, target: '_blank', rel: 'noopener' }, h('img', { src: '/' + x, alt: 'الصورة', loading: 'lazy' })) : h('audio', { controls: true, preload: 'none', src: '/' + x });
    }
  };
};
