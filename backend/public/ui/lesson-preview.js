/* معاينة درس من لوحة الإدارة (LessonPreview.php): يعمل قبل كل ملفات الصفحة.
   يعطي الصفحة ذاكرة خاصة بها تُنسى عند إغلاقها، فلا تقرأ تقدّم أي طفل على هذا الجهاز ولا تغيّره، ويمنعها من مراسلة الخادم. */
(function () {
  'use strict';
  var me = document.currentScript, grade = +me.dataset.grade || 1, title = me.dataset.title || '';
  var here = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, ''), server = '/admin-api/', own = here.replace(/(\/try\/\d+\/).*$/, '$1');

  /* ملف طالب تجريبي مشترك في صفّه، حتى لا تطلب الصفحة الدخول. */
  var kid = { id: 'preview', name: 'تجربة', grade: grade, avatar: 'idle', created: 1 }, family = 'preview@preview.invalid';
  var seed = {
    bustan_profiles: JSON.stringify([kid]), bustan_owner: kid.id, bustan_grade: String(grade), bustan_student_name: kid.name,
    bustan_session: JSON.stringify({ id: kid.id, t: Date.now(), token: 'previewpreviewpr' }), bustan_account: JSON.stringify({ email: family, name: 'معاينة' }),
    bustan_roster: JSON.stringify({ email: family, students: [{ sid: 1, local: kid.id, name: kid.name, grade: grade }] }),
    bustan_sync_access: JSON.stringify({ allowed: true, kind: 'free', ends_at: null, subjects: null })
  };
  /* شرح الموقع (tour.js) شوهد، فلا يغطي الدرس في كل معاينة. */
  for (var n = 5381, i = 0; i < family.length; i++) n = ((n << 5) + n + family.charCodeAt(i)) >>> 0;
  seed['bk_tour1_' + n.toString(36)] = JSON.stringify({ seen: {}, off: 1 });
  ['math', 'arabic', 'english', 'science', 'life'].forEach(function (s) { seed['bustan_warm_g' + grade + '_' + s] = '1'; });

  function memory(first) {
    var m = new Map(Object.entries(first)), api = {
      getItem: function (k) { k = String(k); return m.has(k) ? m.get(k) : null; }, setItem: function (k, v) { m.set(String(k), String(v)); },
      removeItem: function (k) { m.delete(String(k)); }, clear: function () { m.clear(); }, key: function (n) { return Array.from(m.keys())[n] || null; }
    };
    return new Proxy({}, {
      get: function (t, k) { return k === 'length' ? m.size : Object.prototype.hasOwnProperty.call(api, k) ? api[k] : typeof k === 'string' && m.has(k) ? m.get(k) : undefined; },
      set: function (t, k, v) { m.set(String(k), String(v)); return true; }, has: function (t, k) { return k in api || m.has(k); }, deleteProperty: function (t, k) { m.delete(k); return true; },
      ownKeys: function () { return Array.from(m.keys()); },
      getOwnPropertyDescriptor: function (t, k) { return m.has(k) ? { value: m.get(k), writable: true, enumerable: true, configurable: true } : undefined; }
    });
  }
  var safe = true;
  try {
    Object.defineProperty(window, 'localStorage', { value: memory(seed), configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: memory({}), configurable: true });
    safe = localStorage.getItem('bustan_owner') === kid.id;
  } catch (e) { safe = false; }
  /* متصفّح لا يقبل ذلك: لا نفتح الصفحة، حتى لا تكتب في ذاكرة الجهاز. */
  if (!safe) { document.write('<p dir="rtl" style="font:18px/1.8 sans-serif;padding:24px">هذا المتصفّح لا يدعم المعاينة. جرّب آخر إصدار من Chrome أو Safari.</p><plaintext hidden>'); return; }
  addEventListener('storage', function (e) { e.stopImmediatePropagation(); }, true);

  function closed(u) { try { u = new URL(typeof u === 'string' ? u : (u && u.url) || String(u), location.href); return u.pathname.indexOf(server) === 0 && u.href.indexOf(own) !== 0; } catch (e) { return false; } }
  var no = function () { return Promise.reject(new TypeError('preview')); }, get = window.fetch, open = XMLHttpRequest.prototype.open;
  if (get) window.fetch = function (u) { return closed(u) ? no() : get.apply(window, arguments); };
  XMLHttpRequest.prototype.open = function (how, u) { var a = [].slice.call(arguments); if (closed(u)) a[1] = 'data:,'; return open.apply(this, a); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return true; };
  var never = function () { return new Promise(function () {}); };
  if (window.ServiceWorkerContainer) ServiceWorkerContainer.prototype.register = never;
  if (window.CacheStorage) CacheStorage.prototype.open = never;

  /* رابط يخرج من المادة لا يُفتح، وإلا خرج المدير من المعاينة دون أن ينتبه. */
  var bar;
  addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    if (a.href.replace(/[?#].*$/, '').indexOf(here) === 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (bar) { bar.lastChild.textContent = 'هذا الرابط يخرج من المادة، فلا يعمل في المعاينة.'; scrollTo(0, 0); }
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    bar = document.createElement('div'); bar.dir = 'rtl'; bar.id = 'lesson-preview'; bar.setAttribute('role', 'note');
    bar.style.cssText = 'background:#2b2140;color:#fff;font:600 15px/1.6 Cairo,sans-serif;padding:8px 16px;text-align:center';
    bar.appendChild(document.createElement('b')).textContent = 'معاينة' + (title ? ': ' + title : '') + '. ';
    bar.appendChild(document.createElement('span')).textContent = 'لا يراها الأطفال، ولا يُحفظ فيها تقدّم.';
    document.documentElement.insertBefore(bar, document.body);
  });
})();
