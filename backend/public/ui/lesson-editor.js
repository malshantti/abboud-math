/* محرّر الدرس في لوحة الإدارة. الخادم (LessonForm.php) يصف الحقول وقيمها، وهذا الملف يرسمها ويعيد القيم إليه.
   الصور والتسجيلات في lesson-media.js.
   كل عنصر في قائمة يحمل i: رقمه في النسخة المحفوظة، أو null إن كان جديدًا، فيبقى معه ما لا يظهر هنا (رسمه مثلًا) أينما نُقل. */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('le-data').textContent), box = document.getElementById('le-body'), msg = document.getElementById('le-msg'), publish = document.getElementById('le-publish');
  var from = D.version, seen = D.version, draft = D.draft, rev = 0, saved = 0, busy = false, leaving = false, uid = 0, names = document.title;
  var num = String; // الأرقام كما في باقي اللوحة
  var $ = function (id) { return document.getElementById(id); };

  function h(tag, attrs) {
    var e = document.createElement(tag), kids = [].slice.call(arguments, 2);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null || v === false) return;
      if (k === 'class') e.className = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    });
    kids.forEach(function (c) { if (c != null) e.append(c); });
    return e;
  }
  var icon = function (n) { return $('le-ic-' + n).content.firstElementChild.cloneNode(true); };
  var btn = function (ic, label, fn) { return h('button', { type: 'button', class: 'le-ib', 'aria-label': label, title: label, onclick: fn }, icon(ic)); };

  /* حقل لا يُحسب تعديلًا على الدرس. */
  function quiet(o, k, max) { var e = h('input', { type: 'text', maxlength: max, autocomplete: 'off', dir: 'auto' }); e.addEventListener('input', function (x) { x.stopPropagation(); o[k] = e.value; }); return e; }
  var M = window.LE_MEDIA(D, { h: h, icon: icon, touch: touch, words: words, headers: headers, quiet: quiet });

  // ———— الحفظ والحالة ————
  function say(text, action, bad) { msg.textContent = text; msg.classList.toggle('is-bad', !!bad); if (action) msg.append(' ', action); }
  function touch(el) {
    rev++; if (el) { var b = el.closest('.is-bad'); if (b) { b.classList.remove('is-bad'); [].forEach.call(b.children, function (c) { if (c.className === 'le-err') c.remove(); }); } }
    say('عندك تعديل لم يُحفظ بعد.');
  }

  // ———— الحقول ————
  function grow(t) { if (t.tagName === 'TEXTAREA' && t.offsetParent) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; } }
  function words(f, o, k, name) {
    var v = String(o[k] == null ? '' : o[k]), long = f.max > 160 || v.length > 60 || /\n/.test(v);
    var e = h(long ? 'textarea' : 'input', { dir: f.ltr ? 'ltr' : 'auto', maxlength: Math.max(f.max, v.length), 'aria-label': name, rows: long ? 1 : null, type: long ? null : 'text', autocomplete: 'off' });
    e.value = v; e.addEventListener('input', function () { o[k] = e.value; grow(e); touch(e); });
    return e;
  }
  /* الاسم فوق الحقل، إلا إن كان الحقل وحده في عنصر قائمة: رقمه يكفي. */
  function field(f, o, k, name, bare) {
    var make = { text: words, html: rich, page: page, flag: flag, choice: choice, list: list, row: row, image: M.image, scene: M.scene, leaf: leaf, tags: words, heard: heard }[f.type], full = f.label && name ? name + '، ' + f.label : f.label || name;
    var e = make(f, o, k, full), own = f.type === 'text', c = own && f.voice !== 'sentences' ? M.voice(f, o, k, function () { return o[k]; }, function () { return full; }) : null, s = own && f.voice === 'sentences' ? M.lines(f, o, k, full) : null;
    if (c || s) {
      e.addEventListener('input', (c || s).refresh);
      return bare ? h('div', { class: 'le-f' }, h('div', { class: 'le-vr' }, e, c && c.b), c ? c.p : s.el) : h('div', { class: 'le-f' }, h('div', { class: 'le-lv' }, h('span', { class: 'le-l' }, f.label), c && c.b), e, c ? c.p : s.el);
    }
    if (bare || /^(row|scene|heard)$/.test(f.type)) return wrap(e);
    var tag = /^(text|page|tags)$/.test(f.type) ? 'label' : 'div', w = h(tag, { class: 'le-f le-' + f.type }, h('span', { class: 'le-l' }, f.label), e);
    w.child = e.child; return w;
  }
  function wrap(e) { if (/^(INPUT|TEXTAREA)$/.test(e.tagName)) { var w = h('div', { class: 'le-f' }, e); return w; } return e; }

  function page(f, o, k, name) {
    // f.none: may stay empty. f.base: the lesson is in the second book (see part2).
    var base = o[k] >= 1000 || (!o[k] && f.base) ? 1000 : 0, e = h('input', { type: 'number', min: 1, max: 400, inputmode: 'numeric', class: 'le-pg', 'aria-label': name });
    e.value = o[k] ? o[k] - base : ''; e.addEventListener('input', function () { o[k] = e.value === '' ? (f.none ? 0 : null) : +e.value + base; touch(e); });
    return e;
  }
  function flag(f, o, k, name) {
    var n = 'le-r' + (++uid), w = h('div', { class: 'le-seg', role: 'radiogroup', 'aria-label': name });
    [[1, f.yes], [0, f.no]].forEach(function (x) {
      var r = h('input', { type: 'radio', name: n, onchange: function () { o[k] = x[0]; touch(r); } }); r.checked = o[k] === x[0]; w.append(h('label', {}, r, x[1]));
    });
    return w;
  }
  function heard(f, o, k) { return h('p', { class: 'le-scene' }, 'يسمع الطفل هنا: «', h('bdi', {}, o[k]), '».'); }
  function leaf(f, o, k, name) { return M.leaf(f, o, k, name, part2); }

  function row(f, o, k, name) {
    var v = o[k], w = h('div', { class: 'le-row' }), at = {};
    f.fields.forEach(function (x) { if (Object.prototype.hasOwnProperty.call(v, x[0])) w.append(at[x[0]] = field(x[1], v, x[0], name)); });
    /* العنوان والشرح معًا، أو المثال وحلّه: تسجيل واحد. */
    var c = M.voice(f, o, '$', function () { return M.whole(f, v); }, function () { return name; }); if (c) { w.append(h('div', { class: 'le-rv' }, h('div', { class: 'le-lv' }, h('span', { class: 'le-l' }, 'تسجيله'), c.b), c.p)); w.addEventListener('input', c.refresh); }
    w.child = function (s) { return at[s]; };
    return w;
  }

  function choice(f, o, k, name) {
    var v = o[k], n = 'le-r' + (++uid), w = h('div', { class: 'le-ch', role: 'radiogroup', 'aria-label': name }), rows = [];
    function draw(focus) {
      w.textContent = ''; rows = v.o.map(function (x, i) {
        var r = h('input', { type: 'radio', name: n, 'aria-label': 'الجواب الصحيح: الخيار ' + num(i + 1), onchange: function () { v.a = i; paint(); touch(r); } }), e = words({ max: 200 }, x, 'v', name + ' ' + num(i + 1));
        r.checked = v.a === i; if (!x.v && x.scene) e.placeholder = x.scene;
        var c = M.voice(f, x, 'v', function () { return x.v; }, function () { return name + ' ' + num(i + 1); }); if (c) e.addEventListener('input', c.refresh);
        var l = h('div', { class: 'le-op' }, r, e, x.scene && x.v ? h('small', {}, x.scene) : null, c && c.b, v.o.length > f.min ? btn('trash', 'احذف الخيار ' + num(i + 1), function () {
          v.o.splice(i, 1); v.a = v.a === i ? -1 : v.a > i ? v.a - 1 : v.a; draw(); touch(w);
        }) : null, c && c.p);
        w.append(l); return l;
      });
      paint(); w.append(h('div', { class: 'le-add' }, v.o.length < f.max ? h('button', { type: 'button', class: 'le-link', onclick: function () { v.o.push({ i: null, v: '' }); draw(true); touch(w); } }, 'أضف خيارًا') : null, h('small', {}, 'الدائرة بجانب الجواب الصحيح.')));
      if (focus) rows[rows.length - 1].querySelector('input:not([type=radio]),textarea').focus();
      grows(w);
    }
    function paint() { rows.forEach(function (l, i) { l.classList.toggle('is-ok', v.a === i); }); }
    w.child = function (s) { return rows[s]; }; draw(); return w;
  }

  /* عناصر كثيرة الحقول تُطوى تحت سطر واحد، وتُرسم حين تُفتح. */
  var big = function (f) { return f.type === 'row' && f.fields[0][1].type !== 'image' && (f.fields.length > 2 || f.fields.some(function (x) { return /list|choice|html/.test(x[1].type); })); };
  var plain = function (s) { var d = new DOMParser().parseFromString(String(s).replace(/<(\/(p|div|li|tr)|br)>/g, ' '), 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
  function gist(f, v) {
    for (var i = 0; i < f.fields.length; i++) { var x = f.fields[i], t = v[x[0]]; if (/^(text|html)$/.test(x[1].type) && t) return plain(t).slice(0, 110); }
    return '';
  }
  function list(f, o, k, name) {
    var v = o[k], w = h('div', { class: 'le-list' }), ol = h('ol', {}), fold = big(f.of), at = new Map(), can = f.new !== undefined, foot = h('div', { class: 'le-add' });
    var label = function (i) { return f.one + ' ' + num(i + 1); };
    function item(x) {
      var li = h('li', { class: 'le-it' + (fold ? ' is-fold' : '') }), no = h('b', { class: 'le-no' }), body = h('div', { class: 'le-in' }), sum, open, word;
      var full = function () { return (name ? name + '، ' : '') + label(v.indexOf(x)); };
      var fill = function () { if (!body.firstChild) { li.inner = field(f.of, x, 'v', full(), true); body.append(li.inner); grows(body); } };
      li.child = function (s) { return li.inner && li.inner.child ? li.inner.child(s) : null; };
      if (fold) {
        sum = h('span', { class: 'le-sum', dir: 'auto' }, gist(f.of, x.v) || 'جديد'); body.hidden = true;
        open = h('button', { type: 'button', class: 'le-open', 'aria-expanded': 'false', onclick: function () { li.show(body.hidden); } }, no, sum, word = h('span', { class: 'le-tg' }, 'عدّل'));
        li.show = function (on) { if (on) fill(); body.hidden = !on; open.setAttribute('aria-expanded', String(on)); word.textContent = on ? 'أغلق' : 'عدّل'; if (on) grows(body); };
        body.addEventListener('input', function () { sum.textContent = gist(f.of, x.v) || 'جديد'; });
      }
      var tools = can ? h('span', { class: 'le-tools' }, btn('up', 'قدّم', function () { move(x, -1); }), btn('down', 'أخّر', function () { move(x, 1); }), btn('trash', 'احذف', function () { drop(x); })) : null;
      li.append(h('div', { class: 'le-hd' }, open || no, fold ? null : body, tools)); if (fold) li.append(body); else fill();
      li.number = function (i) { no.textContent = num(i + 1); if (tools) [].forEach.call(tools.children, function (b, n) { b.setAttribute('aria-label', ['قدّم ', 'أخّر ', 'احذف '][n] + label(i)); b.disabled = n === 0 ? i === 0 : n === 1 ? i === v.length - 1 : v.length <= f.min; }); };
      return li;
    }
    function order() { v.forEach(function (x, i) { if (!at.has(x)) at.set(x, item(x)); var li = at.get(x); if (ol.children[i] !== li) ol.insertBefore(li, ol.children[i] || null); li.number(i); }); while (ol.children.length > v.length) ol.lastChild.remove(); if (add) add.disabled = v.length >= f.max; }
    function move(x, d) { var i = v.indexOf(x); v.splice(i, 1); v.splice(i + d, 0, x); var b = document.activeElement; order(); if (b && b.disabled) b = b.parentNode.querySelector('button:not(:disabled)'); if (b) b.focus(); touch(ol); }
    function drop(x) {
      var i = v.indexOf(x); v.splice(i, 1); order(); touch(ol); at.get(x).remove();
      say('حُذف: ' + label(i) + '.', h('button', { type: 'button', class: 'le-link', onclick: function () { v.splice(Math.min(i, v.length), 0, x); order(); touch(ol); at.get(x).scrollIntoView({ block: 'center' }); } }, 'تراجع'));
      (ol.children[Math.min(i, v.length - 1)] || w).querySelector('button,input,textarea').focus({ preventScroll: true });
    }
    var add = can ? h('button', { type: 'button', class: 'btn ghost small', onclick: function () {
      var x = { i: null, v: JSON.parse(JSON.stringify(f.new)) }; if (part2) shift(f.of, x); v.push(x); order(); var li = at.get(x); if (li.show) li.show(true); touch(ol);
      var e = li.querySelector('.le-in input:not([type=radio]):not([type=file]),.le-in textarea,.le-in [contenteditable=true]'); if (e) e.focus(); li.scrollIntoView({ block: 'center' });
    } }, 'أضف ' + f.one + (/[ةى]$/.test(f.one) ? '' : /أ$/.test(f.one) ? 'ً' : 'ًا')) : null;
    if (add) foot.append(add);
    w.append(ol, foot); w.child = function (s) { var li = ol.children[s]; if (li && li.show) li.show(true); return li; }; order(); return w;
  }
  /* صفحات كتاب الجزء الثاني محفوظة 1000 فأكثر: سؤال جديد في درس منه يأخذ صفحته من الجزء نفسه. */
  var part2 = D.sections.some(function (s) { return s.field.type === 'page' && (s.value >= 1000 || s.field.base); });
  function shift(f, o) { if (f.type === 'row') f.fields.forEach(function (x) { if (x[1].type === 'page') o.v[x[0]] += 1000; }); }

  // ———— نص فيه تنسيق (الصف الثالث) ————
  /* الرسوم والأزرار قطع ثابتة، ولكل وسم آخر رقم وسمه الأصلي، فيعود كما كان حرفًا بحرف. ما لم يُلمس يُعاد كما وصل. */
  var FIX = /^(svg|button|figure|img|math|video|audio|canvas)$/, VOID = /^(br|img|hr|wbr)$/;
  function rich(f, o, k, name) {
    /* صور الدرس مكتوبة نسبةً إلى صفحة المادة. */
    var shown = function (s) { return s.replace(/(<img\b[^>]*\ssrc=")(?!\/|[a-z]+:)([^"]*)/gi, function (_, a, u) { return a + new URL(u, location.origin + '/' + (f.dir || '')).pathname; }); };
    var src = String(o[k]), parts = [], out = '', re = /<(\/?)([a-z][a-z0-9]*)\b[^>]*>/gi, at = 0, m;
    while ((m = re.exec(src))) {
      out += src.slice(at, m.index); at = re.lastIndex; var tag = m[2].toLowerCase();
      if (m[1]) { out += m[0]; continue; }
      if (FIX.test(tag)) {
        var end = at; if (!VOID.test(tag) && !/\/>$/.test(m[0])) { var deep = 1, r2 = new RegExp('<(/?)' + tag + '\\b[^>]*?(/?)>', 'gi'), y; r2.lastIndex = at; while (deep && (y = r2.exec(src))) { deep += y[1] ? -1 : y[2] ? 0 : 1; end = r2.lastIndex; } }
        out += '<span class="le-fix" contenteditable="false" data-le="' + parts.length + '">' + shown(src.slice(m.index, end)) + '</span>'; parts.push(src.slice(m.index, end)); at = re.lastIndex = end; continue;
      }
      out += m[0].replace(/^<[a-z0-9]+/i, '$& data-le="' + parts.length + '"'); parts.push(m[0]);
    }
    var e = h('div', { class: 'le-rich', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': name, dir: 'auto' });
    e.innerHTML = out + src.slice(at); [].forEach.call(e.querySelectorAll('button,a,input'), function (b) { b.tabIndex = -1; });
    var esc = function (s) { s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); return src.indexOf('\u00a0') < 0 && src.indexOf('&nbsp;') < 0 ? s.replace(/\u00a0/g, ' ') : s; };
    function text(n) {
      if (n.nodeType === 3) return esc(n.data); if (n.nodeType !== 1) return '';
      var t = n.tagName.toLowerCase(), id = n.getAttribute('data-le'); if (n.className === 'le-fix') return parts[id] || '';
      var inner = [].map.call(n.childNodes, text).join(''); if (id !== null && parts[id]) return VOID.test(t) ? parts[id] : parts[id] + inner + '</' + t + '>';
      if (t === 'br') return n.nextSibling || !/^(P|DIV|LI)$/.test(n.parentNode.tagName) || n.parentNode === e ? '<br>' : ''; // السطر الأخير الفارغ الذي يضيفه المتصفّح
      t = { p: 'p', div: 'p', b: 'b', strong: 'b', i: 'i', em: 'i', ul: 'ul', ol: 'ol', li: 'li' }[t]; if (!t) return inner;
      return inner.trim() || /^[bi]$/.test(t) ? '<' + t + '>' + inner + '</' + t + '>' : '';
    }
    e.addEventListener('focus', function () { try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); } catch (x) {} });
    e.addEventListener('input', function () { o[k] = [].map.call(e.childNodes, text).join('').replace(/^(?:<br>)+$/, ''); touch(e); });
    e.addEventListener('paste', function (x) { x.preventDefault(); document.execCommand('insertText', false, (x.clipboardData || window.clipboardData).getData('text/plain')); });
    e.addEventListener('drop', function (x) { x.preventDefault(); });
    e.addEventListener('click', function (x) { if (x.target.closest('.le-fix')) x.preventDefault(); }, true);
    e.addEventListener('keydown', function (x) { if (f.max <= 2000 && x.key === 'Enter' && !x.isComposing) { x.preventDefault(); document.execCommand('insertLineBreak'); } });
    var bold = h('button', { type: 'button', class: 'le-link', onmousedown: function (x) { x.preventDefault(); }, onclick: function () { e.focus(); document.execCommand('bold'); } }, 'عريض');
    /* الصورة سطر وحدها، بعد الفقرة التي فيها المؤشّر أو في آخر النص. */
    var pic = f.dir ? M.insert(function (path, alt) {
      var t = '<img class="g3-pic" src="../../' + path + '" alt="' + alt + '" loading="lazy">', s = h('span', { class: 'le-fix', contenteditable: 'false', 'data-le': parts.length }), g = getSelection(), n = g.rangeCount && e.contains(g.anchorNode) && g.anchorNode !== e ? g.anchorNode : null;
      parts.push(t); s.innerHTML = shown(t); while (n && n.parentNode !== e) n = n.parentNode; if (n) n.after(s); else e.append(s); e.dispatchEvent(new Event('input', { bubbles: true })); s.scrollIntoView({ block: 'nearest' });
    }) : [];
    return h('div', { class: 'le-rw' }, e, h('div', { class: 'le-add' }, bold, pic[0], parts.some(function (p) { return /^<(svg|button|figure|img)/.test(p); }) ? h('small', {}, 'الرسوم والأزرار داخل النص ثابتة، ويمكن حذفها فقط.') : null), pic[1]);
  }

  // ———— الرسم ————
  function grows(el) { requestAnimationFrame(function () { [].forEach.call(el.querySelectorAll('textarea'), grow); }); }
  var card = null; // حقول مفردة متتالية (العنوان، الهدف، الصفحة) في بطاقة واحدة
  D.sections.forEach(function (s) {
    var f = s.field, e = field(f, s, 'value', '');
    if (f.type !== 'list') { card = card || box.appendChild(h('section', { class: 'card le-sec is-one' })); card.append(s.el = e); return; }
    card = null; s.el = h('section', { class: 'card le-sec' }, h('h2', {}, f.label), e.lastChild); s.el.child = e.child; box.append(s.el);
  });
  grows(box); addEventListener('resize', function () { grows(box); });

  // ———— الفرق ————
  function mix(a, b) {
    var x = a.split(/(\s+)/), y = b.split(/(\s+)/), n = x.length, m = y.length, i, j;
    if (n * m > 250000) return [h('del', {}, a), h('ins', {}, b)];
    var t = []; for (i = n; i >= 0; i--) { t[i] = new Uint16Array(m + 1); if (i < n) for (j = m - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]); }
    /* نصّان لا يكاد يجمعهما شيء: القديم كله ثم الجديد كله، أوضح من كلمات متداخلة. */
    var count = function (l) { return l.filter(function (w) { return /\S/.test(w); }).length; };
    if (t[0][0] < (n + m) * 0.3 && count(x) > 1 && count(y) > 1) return [h('del', {}, a), h('br'), h('ins', {}, b)];
    var out = [], last = null, put = function (tag, w) { if (last && last.t === tag) last.e.append(w); else { last = { t: tag, e: h(tag, {}, w) }; out.push(last.e); } };
    for (i = j = 0; i < n || j < m;) if (i < n && j < m && x[i] === y[j]) { put('span', x[i]); i++; j++; } else if (j >= m || (i < n && t[i + 1][j] >= t[i][j + 1])) put('del', x[i++]); else put('ins', y[j++]);
    return out;
  }
  function diff(rows) {
    var ul = h('ul', { class: 'le-diff' });
    rows.forEach(function (r) {
      var body = h('p', { dir: 'auto' });
      if (r.media) body = h('div', {}, r.text ? h('p', { dir: /[\u0600-\u06ff]/.test(r.text) || !/[a-z]/i.test(r.text) ? 'rtl' : 'ltr' }, '«' + r.text + '»') : null, h('div', { class: 'le-dm' }, r.kind === 'added' ? null : h('div', { class: 'is-was' }, h('small', {}, 'قبل'), M.show(r.media, r.before)), r.kind === 'removed' ? null : h('div', {}, h('small', {}, r.kind === 'added' ? 'الجديد' : 'بعد'), M.show(r.media, r.after))));
      else if (r.kind === 'changed') mix(r.before, r.after).forEach(function (e) { body.append(e); }); else body.append(h(r.kind === 'added' ? 'ins' : 'del', {}, r.after || r.before || ''));
      ul.append(h('li', {}, h('b', {}, r.at, ' ', h('small', { class: 'is-' + r.kind }, { changed: 'تغيّر', added: 'جديد', removed: 'حُذف' }[r.kind])), body));
    });
    return ul;
  }
  // A lesson that was added and never published: what it still needs.
  function need(list) {
    var c = $('le-need'); if (!c) return; list = list || [];
    $('le-need-ok').hidden = !!list.length; var box = c.querySelector('div'); box.hidden = !list.length;
    box.querySelector('ul').replaceChildren.apply(box.querySelector('ul'), list.map(function (t) { return h('li', {}, t); }));
  }
  function changes() {
    review(); var c = $('le-changes'), list = D.changes; c.hidden = !draft || !!D.new; $('le-state').hidden = !draft; if (!draft || D.new) return;
    var at = $('le-diff'); at.textContent = ''; at.append(list && list.length ? diff(list) : h('p', { class: 'hint' }, 'لا فرق في النصوص بين المسودة والمنشور.')); $('le-n').textContent = list && list.length ? num(list.length) : '';
  }

  // ———— الحفظ ————
  function reindex(f, v) {
    if (f.type === 'list') v.forEach(function (x, n) { x.i = n; reindex(f.of, x.v); });
    else if (f.type === 'choice') v.o.forEach(function (x, n) { x.i = n; });
    else if (f.type === 'row') f.fields.forEach(function (x) { if (Object.prototype.hasOwnProperty.call(v, x[0])) reindex(x[1], v[x[0]]); });
  }
  function clean() { [].forEach.call(box.querySelectorAll('.le-err'), function (e) { e.remove(); }); [].forEach.call(box.querySelectorAll('.is-bad'), function (e) { e.classList.remove('is-bad'); }); }
  function mark(path, text) {
    var s = D.sections.filter(function (x) { return path === x.path || path.indexOf(x.path + '.') === 0; })[0]; if (!s) return null;
    var el = s.el; (path.length > s.path.length ? path.slice(s.path.length + 1).split('.') : []).forEach(function (seg) { var c = el.child && el.child(seg); if (c) el = c; });
    el.classList.add('is-bad'); el.append(h('p', { class: 'le-err', role: 'alert' }, text)); return el;
  }
  function headers() { var c = /(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie), o = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }; if (c) o['X-XSRF-TOKEN'] = decodeURIComponent(c[1]); else o['X-CSRF-TOKEN'] = D.csrf; return o; }

  /* تعيد وعدًا: true إن صار المكتوب على الشاشة محفوظًا. */
  function save() {
    if (busy) return Promise.resolve(false); if (rev === saved) { say(draft ? 'المسودة محفوظة.' : 'لا تعديل لتحفظه.'); return Promise.resolve(true); }
    if (M.busy()) { say('نرفع ملفًا الآن. احفظ بعد أن ينتهي.', null, true); return Promise.resolve(false); }
    busy = true; clean(); $('le-conflict').hidden = true; say('نحفظ المسودة…'); var mine = rev, data = {};
    D.sections.forEach(function (s) { data[s.path] = s.value; }); var sounds = M.sounds(); if (sounds) data['@sounds'] = sounds;
    return fetch(D.urls.save, { method: 'POST', headers: headers(), credentials: 'same-origin', body: JSON.stringify({ from: from, seen: seen, data: JSON.stringify(data) }) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        busy = false;
        if (r.ok) {
          from = seen = d.version; draft = d.draft; D.changes = d.changes; need(d.missing); saved = mine; D.sections.forEach(function (s) { reindex(s.field, s.value); });
          if (d.title) { $('le-title').textContent = d.title; } changes(); if (rev === saved) say(draft ? 'حُفظت المسودة (النسخة ' + d.no + '). لا يراها الأطفال حتى تنشرها.' : 'رجع الدرس كما هو منشور الآن.'); return rev === saved;
        }
        if (r.status === 409 && d.conflict) { clash(d.conflict); return false; }
        if (d.errors) {
          var first = null; Object.keys(d.errors).forEach(function (p) { var e = mark(p, d.errors[p]); first = first || e; });
          if (first) { first.scrollIntoView({ block: 'center' }); var i = first.matches('input,textarea') ? first : first.querySelector('input:not([type=radio]):not([type=file]),textarea,[contenteditable=true]'); if (i) i.focus({ preventScroll: true }); } else if (d.errors['']) d.message = d.errors[''];
        }
        say(r.status === 419 || r.status === 401 ? 'انتهت جلستك، والتعديل ما زال هنا. سجّل الدخول في تبويب آخر ثم احفظ من جديد.' : r.status < 500 && d.message ? d.message : 'تعذّر الحفظ، والتعديل ما زال هنا. جرّب بعد قليل.', null, true); return false;
      });
    }, function () { busy = false; say('لا اتصال، والتعديل ما زال هنا. جرّب حين يعود الإنترنت.', null, true); return false; });
  }
  function clash(c) {
    var w = $('le-conflict'); w.textContent = ''; w.hidden = false;
    w.append(h('h2', {}, 'حُفظ تعديل آخر على هذا الدرس'), h('p', {}, (c.by ? 'حفظه ' + c.by + ' ' : 'حُفظ ') + 'في ' + c.when + '، بعد أن فتحت هذه الصفحة. تعديلك لم يُحفظ بعد. هذا ما غيّره الحفظ الآخر:'),
      c.changes && c.changes.length ? diff(c.changes) : h('p', { class: 'hint' }, 'لا فرق في النصوص.'),
      h('div', { class: 'le-acts' }, h('button', { type: 'button', class: 'btn small', onclick: function () { seen = c.version; w.hidden = true; save(); } }, 'احفظ تعديلي بدلًا منه'), h('button', { type: 'button', class: 'btn ghost small', onclick: function () { leaving = true; location.reload(); } }, 'خذ الحفظ الآخر واترك تعديلي')),
      h('p', { class: 'hint' }, 'النسختان تبقيان في «نسخ الدرس» بعد الحفظ.'));
    say('لم يُحفظ: يوجد تعديل آخر أحدث.', null, true); w.scrollIntoView({ block: 'start' }); w.tabIndex = -1; w.focus({ preventScroll: true });
  }

  $('le-save').addEventListener('click', save);
  addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 's' || e.key === 'س' || e.code === 'KeyS')) { e.preventDefault(); save(); } });
  $('le-try').addEventListener('click', function () {
    var url = function () { return D.urls.try.replace('/try/0/', '/try/' + from + '/') + D.urls.hash; }; if (rev === saved) { open(url(), '_blank'); return; }
    var w = open('about:blank', '_blank'); save().then(function (ok) { if (!w) return; if (ok) w.location.replace(url()); else w.close(); });
  });
  publish.form.addEventListener('submit', function (e) {
    e.preventDefault(); save().then(function (ok) {
      if (!ok) return; if (!draft) { say('لا تعديل لتنشره.'); return; }
      if (!confirm('نشر هذا الدرس؟ يراه الأطفال عند فتح المادة من جديد.')) return; leaving = true; publish.form.version.value = draft; publish.form.submit();
    });
  });
  // ———— المراجعة ————
  /* ما في الصفحة عن المراجعة هو عن النسخة التي فُتحت بها: بعد حفظ نسخة أخرى لا يصح قول «معتمد». */
  function review() {
    var f = $('le-submit'), at = $('le-sent'); if (!f) return; f.hidden = !draft || draft === D.sent; at.hidden = !draft || draft !== D.sent;
    if (from !== D.version) { var b = $('le-rv-state'); b.className = 'rv-badge'; b.textContent = 'نسخة جديدة لم تُراجع'; }
  }
  $('le-submit').addEventListener('submit', function (e) {
    var f = e.target; e.preventDefault(); save().then(function (ok) { if (!ok) return; if (!draft) { say('لا مسودة لترسلها.'); return; } leaving = true; f.version.value = draft; f.submit(); });
  });
  addEventListener('beforeunload', function (e) { if (rev !== saved && !leaving) { e.preventDefault(); e.returnValue = ''; } });

  // ———— نسخ الدرس ————
  $('le-versions').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cmp]'); if (!b) return; var li = b.closest('li'), old = li.querySelector('.le-cmp'); if (old) { old.remove(); b.setAttribute('aria-expanded', 'false'); return; }
    var w = h('div', { class: 'le-cmp' }, h('p', { class: 'hint' }, 'نقارن…')); li.append(w); b.setAttribute('aria-expanded', 'true');
    fetch(D.urls.compare + '?a=' + b.dataset.cmp + '&b=' + from, { headers: { Accept: 'application/json' }, credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (d) {
      w.textContent = ''; w.append(h('p', { class: 'hint' }, 'ما تغيّر من هذه النسخة إلى النسخة المفتوحة الآن:'), d.changes.length ? diff(d.changes) : h('p', {}, 'لا فرق في النصوص.'));
    }).catch(function () { w.textContent = 'تعذّرت المقارنة. جرّب مرة أخرى.'; });
  });
  document.addEventListener('submit', function (e) { var f = e.target; if (f === publish.form || e.defaultPrevented) return; if (f.seen) f.seen.value = seen; if (rev !== saved && f.dataset.lose !== undefined && !confirm('عندك تعديل لم يُحفظ وسيضيع. تتابع؟')) { e.preventDefault(); return; } leaving = true; });
  changes();
})();
