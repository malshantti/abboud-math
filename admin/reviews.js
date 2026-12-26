/* صفحة مراجعة المحتوى (للقراءة فقط): تقرأ content/review/registry.json وسجلّات auto/ وhuman/
   وتعرض المسارين منفصلين. لا تكتب شيئًا ولا تقرأ بيانات الطلاب. المنطق في review-state.js. */
(function () {
  'use strict';
  var RS = window.REVIEW_STATE;
  var BASE = '../content/review/';
  var SUBJECTS = { math: 'الرياضيات', arabic: 'اللغة العربية', english: 'اللغة الإنجليزية', science: 'العلوم والحياة', life: 'التنشئة الوطنية والحياتية' };
  var PAGE = 150;
  var state = { registry: null, auto: {}, human: [], orphaned: [], history: { lessons: [], code: [] }, aliases: {}, rows: [], shown: PAGE };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function pct(a, b) { return b ? Math.round(1000 * a / b) / 10 : 0; }
  function getJSON(url) {
    return fetch(url, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(url + ' → ' + r.status);
      return r.json();
    });
  }
  function subjectName(key) { var m = /^g(\d+)-(\w+)$/.exec(key); return m ? 'الصف ' + num(m[1]) + ' · ' + (SUBJECTS[m[2]] || m[2]) : key; }

  // Internal AI agent ids are never shown as if they were people or titles.
  var AGENT_LABELS = { 'D-math-teacher': 'الرياضيات', 'E-arabic-teacher': 'العربية', 'F-english-teacher': 'الإنجليزية', 'G-science-life-teacher': 'العلوم والتنشئة' };
  function agentLabel(rev) { var a = (rev && rev.agent) || ''; return 'وكيل ذكاء اصطناعي' + (AGENT_LABELS[a] ? ' (' + AGENT_LABELS[a] + ')' : ''); }
  function aiRef(n) { return String(n.report || '').replace(/^[A-Z]-[a-z][\w-]*\s*/, ''); }
  function aiBadge(status) {
    var cls = status === 'ai_flagged' ? 'rv-ai flagged' : status === 'ai_outdated' ? 'rv-ai outdated' : status === 'ai_reviewed' ? 'rv-ai' : 'rv-none';
    return '<span class="rv-badge ' + cls + '"><span class="rv-tag">آلي</span>' + esc(RS.LABELS[status] || status) + '</span>';
  }
  function humanBadge(row) {
    var r = row.record, label, cls;
    var who = r ? r.reviewer.displayName : '';
    if (row.stale) { cls = 'rv-stale'; label = row.staleWhy === 'code' ? RS.LABELS.stale_code : RS.LABELS.stale; }
    else if (row.human === 'human_approved') { cls = 'rv-approved'; label = 'اعتمده ' + who; }
    else if (row.human === 'human_changes_requested') { cls = 'rv-changes'; label = 'طلب ' + who + ' تعديلات'; }
    else if (row.human === 'human_in_review') { cls = 'rv-review'; label = 'قيد المراجعة لدى ' + who; }
    else { cls = 'rv-none'; label = RS.LABELS.needs_human; }
    var title = r ? ' title="' + esc((RS.ROLE_LABELS[r.reviewer.role] || r.reviewer.role) + ' · ' + r.reviewer.specialty + ' · ' + r.date) + '"' : '';
    return '<span class="rv-badge ' + cls + '"' + title + '><span class="rv-tag">بشري</span>' + esc(label) + '</span>';
  }

  function renderStats(s) {
    var cards = [
      ['الدروس في السجلّ', s.lessons, 'كل درس أو قسم أو وحدة قابلة للمراجعة'],
      ['معتمدة من معلّم', s.humanApproved, 'مراجعة بشرية للنسخة الحالية', 'rv-approved-card'],
      ['تحتاج مراجعة بشرية', s.needsHuman, 'لم يسجّل معلّم رأيه بعد'],
      ['قديمة بعد تعديل المحتوى', s.stale, 'اعتماد أو طلب تعديل على نسخة سابقة'],
      ['ملاحظات آلية (ذكاء اصطناعي)', s.aiFlagged, 'تنبيهات تحتاج تحقق معلّم', 'rv-ai-card'],
      ['مراجعة آلية بلا ملاحظات', s.aiReviewed, 'ليست اعتمادًا', 'rv-ai-card'],
      ['ملاحظات آلية على نسخ سابقة', s.aiOutdated, 'تغيّر المحتوى بعدها: أعد التحقق', 'rv-ai-card']
    ];
    $('review-stats').innerHTML = cards.map(function (c) {
      return '<article class="stat-card ' + (c[3] || '') + '"><h2>' + esc(c[0]) + '</h2><p class="stat-value">' + num(c[1]) + '</p><p class="stat-note">' + esc(c[2]) + '</p></article>';
    }).join('');
    $('review-stats').hidden = false;
    var bars = [['معتمد بشريًا (النسخة الحالية)', s.humanApproved, 'rv-bar-human'], ['مراجَع آليًا بالذكاء الاصطناعي، النسخة الحالية (ليس اعتمادًا)', s.aiFlagged + s.aiReviewed, 'rv-bar-ai']];
    $('review-bars').innerHTML = bars.map(function (b) {
      var p = pct(b[1], s.lessons);
      return '<div class="rv-bar"><div class="rv-bar-label"><span>' + esc(b[0]) + '</span><b>' + num(p) + '٪</b></div>' +
        '<div class="rv-bar-track" role="progressbar" aria-label="' + esc(b[0]) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><i class="' + b[2] + '" style="width:' + p + '%"></i></div></div>';
    }).join('');
    $('review-progress').hidden = false;
  }

  function renderMatrix() {
    var groups = {};
    state.rows.forEach(function (r) { var k = r.lesson.key.split('/')[0]; (groups[k] = groups[k] || []).push(r); });
    var head = '<thead><tr><th scope="col">الصف والمادة</th><th scope="col">الدروس</th><th scope="col" class="rv-col-ai">ملاحظات آلية</th><th scope="col" class="rv-col-ai">مراجعة آلية</th>' +
      '<th scope="col" class="rv-col-human">معتمدة بشريًا</th><th scope="col" class="rv-col-human">طُلبت تعديلات</th><th scope="col" class="rv-col-human">قديمة</th><th scope="col" class="rv-col-human">تحتاج مراجعة بشرية</th></tr></thead>';
    var body = state.registry.subjects.map(function (sub) {
      var s = RS.summarise(groups[sub.key] || []);
      return '<tr><th scope="row"><button type="button" class="rv-link" data-subject="' + esc(sub.key) + '">' + esc(subjectName(sub.key)) + '</button></th><td>' + num(s.lessons) + '</td>' +
        '<td class="rv-col-ai">' + num(s.aiFlagged) + '</td><td class="rv-col-ai">' + num(s.aiReviewed) + '</td><td class="rv-col-human">' + num(s.humanApproved) + '</td>' +
        '<td class="rv-col-human">' + num(s.humanChanges) + '</td><td class="rv-col-human">' + num(s.stale) + '</td><td class="rv-col-human">' + num(s.needsHuman + s.humanInReview) + '</td></tr>';
    }).join('');
    $('review-matrix').innerHTML = '<caption class="sr-only">أعداد المراجعة لكل صف ومادة</caption>' + head + '<tbody>' + body + '</tbody>';
    $('matrix-panel').hidden = false;
  }

  function aiNotes(key) {
    var out = [];
    Object.keys(state.auto).sort().forEach(function (file) {
      (state.auto[file].records || []).forEach(function (r) { if (r.key === key) out.push(r); });
    });
    return out;
  }

  function filtered() {
    var subject = $('f-subject').value, status = $('f-status').value, text = $('f-text').value.trim().toLowerCase();
    return state.rows.filter(function (r) {
      if (subject && r.lesson.key.indexOf(subject + '/') !== 0) return false;
      if (status) {
        if (status === 'stale') { if (!r.stale) return false; }
        else if (status === 'human_approved') { if (!r.approvedCurrent) return false; }
        else if (/^(ai_|not_reviewed)/.test(status)) { if (r.ai !== status) return false; }
        else if (r.stale || r.human !== status) return false;
      }
      if (text && (r.lesson.key + ' ' + r.lesson.title + ' ' + (r.lesson.unit ? r.lesson.unit.title : '')).toLowerCase().indexOf(text) < 0) return false;
      return true;
    });
  }

  function renderList() {
    var list = filtered(), subject = $('f-subject').value;
    $('list-summary').textContent = num(list.length) + ' من ' + num(state.rows.length) + ' درسًا';
    $('checklist-link').href = subject ? BASE + 'checklists/' + subject + '.csv' : BASE + 'checklists/README.md';
    $('checklist-link').textContent = subject ? 'تنزيل قائمة المعلّم: ' + subject + '.csv' : 'قوائم المعلّمين (CSV)';
    var head = '<thead><tr><th scope="col">الدرس</th><th scope="col">الوحدة والصفحة</th><th scope="col">المراجعة الآلية</th><th scope="col">المراجعة البشرية</th></tr></thead>';
    var body = list.slice(0, state.shown).map(function (r) {
      var l = r.lesson, notes = r.ai === 'not_reviewed' ? [] : aiNotes(l.key);
      // Current notes first; notes made on an older version of the lesson last, marked for re-checking.
      notes.sort(function (a, b) { return (a.contentHash !== l.hash) - (b.contentHash !== l.hash); });
      var detail = notes.length ? '<details class="rv-notes"><summary>' + num(notes.length) + ' ملاحظة آلية</summary><ul>' + notes.map(function (n) {
        var old = n.contentHash !== l.hash;
        return '<li' + (old ? ' class="rv-old"' : '') + '>' + (old ? '<span class="rv-sev rv-sev-old">ملاحظة آلية — تغيّر المحتوى بعدها، أعد التحقق</span> ' : '') +
          '<span class="rv-sev">' + esc(n.severity || 'بلا ملاحظة') + '</span> ' + esc(n.note) + ' <small>(' + esc(agentLabel(n.reviewer)) + ' · ' + esc(aiRef(n)) + (n.at ? ' · ' + esc(n.at) : '') + ')</small></li>';
      }).join('') + '</ul></details>' : '';
      return '<tr><td><b>' + esc(l.title) + '</b><br><code>' + esc(l.key) + '</code></td><td>' + esc(l.unit ? l.unit.title : '—') + (l.page != null ? '<br><small>ص ' + esc(num(l.page)) + '</small>' : '') + '</td>' +
        '<td>' + aiBadge(r.ai) + detail + '</td><td>' + humanBadge(r) + '</td></tr>';
    }).join('');
    $('review-list').innerHTML = '<caption class="sr-only">قائمة الدروس وحالتها</caption>' + head + '<tbody>' + body + '</tbody>';
    $('show-more').hidden = list.length <= state.shown;
    $('list-panel').hidden = false;
  }

  function recompute() {
    state.rows = RS.rows(state.registry, state.human, $('f-role').value || 'subject_teacher');
    renderStats(RS.summarise(state.rows));
    renderMatrix();
    renderList();
  }

  function init() {
    if (!RS || !window.fetch) { $('review-status').textContent = 'تعذّر تشغيل الصفحة في هذا المتصفح.'; return; }
    $('f-role').innerHTML = RS.ROLES.map(function (r) { return '<option value="' + r + '">' + esc(RS.ROLE_LABELS[r]) + '</option>'; }).join('');
    getJSON(BASE + 'registry.json').then(function (reg) {
      state.registry = reg;
      var files = {};
      reg.lessons.forEach(function (l) { (l.ai.refs || []).forEach(function (ref) { files[ref.split('#')[0]] = true; }); });
      return Promise.all([
        Promise.all(Object.keys(files).map(function (f) { return getJSON(BASE + 'auto/' + f + '.json').then(function (d) { state.auto[f] = d; }); })),
        getJSON(BASE + 'human/records.json').then(function (h) { state.human = h; }),
        // Optional: without them an older hash counts as unknown (record invalid, never an approval).
        getJSON(BASE + 'hash-history.json').then(function (h) { state.history = h || state.history; }, function () {}),
        getJSON(BASE + 'aliases.json').then(function (a) { state.aliases = (a && a.aliases) || {}; }, function () {})
      ]);
    }).then(function () {
      var hist = {}, code = {};
      (state.history.lessons || []).forEach(function (p) { hist[p[0] + '\t' + p[1]] = true; });
      (state.history.code || []).forEach(function (p) { code[p[0] + '\t' + p[1]] = true; });
      var raw = state.human;
      var res = RS.checkHuman(raw, state.registry, {
        knownHash: function (k, h) { return !!hist[k + '\t' + h]; }, knownCode: function (k, h) { return !!code[k + '\t' + h]; }, aliases: state.aliases });
      // Only records that passed validation are shown or counted. Excluded by index, never by matching text.
      state.human = res.valid.map(function (v) { return v.record; });
      state.orphaned = res.orphaned.map(function (i) { return raw[i]; });
      if (res.errors.length) {
        $('validation-list').innerHTML = res.errors.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
        $('validation-panel').hidden = false;
      }
      if (state.orphaned.length) {
        $('history-list').innerHTML = state.orphaned.map(function (r) {
          return '<li><code>' + esc(r.lesson) + '</code> — ' + esc(RS.LABELS[r.status] || r.status) + ' · ' + esc(r.reviewer.displayName) + ' · ' + esc(r.date) + '</li>';
        }).join('');
        $('history-panel').hidden = false;
      }
      $('f-subject').innerHTML = '<option value="">الكل</option>' + state.registry.subjects.map(function (s) { return '<option value="' + esc(s.key) + '">' + esc(subjectName(s.key)) + '</option>'; }).join('');
      var aiFiles = Object.keys(state.auto);
      $('review-status').innerHTML = state.human.length
        ? 'سجلّات بشرية صالحة: ' + num(state.human.length) + (res.invalid.length ? '، ومستبعدة لأنها غير صالحة: ' + num(res.invalid.length) : '') + '. استيرادات آلية: ' + esc(aiFiles.join('، ') || 'لا شيء') + '.'
        : (res.invalid.length ? '<b>لا توجد مراجعة بشرية صالحة.</b> استُبعد ' + num(res.invalid.length) + ' سجلّ غير صالح (انظر أسفل الصفحة). ' : '<b>لا توجد أي مراجعة بشرية مسجّلة بعد.</b>') + ' كل ما يظهر أدناه من نوع «آلي» هو تدقيق بالذكاء الاصطناعي (' + esc(aiFiles.join('، ') || 'لا شيء') + ') ويحتاج تحقق معلّم.';
      recompute();
      var params = new URLSearchParams(location.search);
      if (params.get('subject')) { $('f-subject').value = params.get('subject'); renderList(); }
    }).catch(function (e) {
      $('review-status').textContent = 'تعذّر تحميل سجلّ المراجعة: ' + e.message;
    });
    $('review-filters').addEventListener('input', function (e) { state.shown = PAGE; if (e.target.id === 'f-role') recompute(); else renderList(); });
    $('review-filters').addEventListener('submit', function (e) { e.preventDefault(); });
    $('show-more').addEventListener('click', function () { state.shown += PAGE; renderList(); });
    $('review-matrix').addEventListener('click', function (e) {
      var b = e.target.closest('[data-subject]'); if (!b) return;
      $('f-subject').value = b.getAttribute('data-subject'); state.shown = PAGE; renderList();
      $('list-panel').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('f-subject').focus();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
