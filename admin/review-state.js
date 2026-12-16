/* حالة المراجعة لكل درس: مساران منفصلان — آلي (ذكاء اصطناعي) وبشري.
   منطق خالص بلا DOM؛ تستعمله صفحة admin/reviews.html واختبار tests/review-registry.cjs.
   القواعد (content/review/human/README.md):
   - المسار الآلي لا يُنتج حالة بشرية أبدًا، ولا يُعرض بلون «معتمد».
   - الاعتماد البشري مربوط ببصمة المحتوى؛ إن تغيّر المحتوى صار «قديمًا» (stale) ويحتاج مراجعة جديدة.
   - آخر سجل بشري لكل (درس، دور المراجع) هو الحالي؛ السجلّ لا يُعدَّل بل يُضاف إليه. */
(function (root) {
  'use strict';
  var AI_STATUSES = ['ai_reviewed', 'ai_flagged'];
  var REGISTRY_AI = ['not_reviewed', 'ai_reviewed', 'ai_flagged', 'ai_outdated']; // ai_outdated: AI records only on older versions
  var HUMAN_STATUSES = ['needs_human', 'human_in_review', 'human_changes_requested', 'human_approved'];
  var ROLES = ['subject_teacher', 'curriculum_specialist', 'language_editor', 'child_ux'];
  var CHECKLIST = ['accuracy', 'curriculum', 'language', 'age', 'accessibility', 'answers'];
  var HASH = /^sha256:[0-9a-f]{64}$/;
  var DATE = /^\d{4}-\d{2}-\d{2}$/;
  var LABELS = {
    not_reviewed: 'لم يُراجَع آليًا',
    ai_reviewed: 'مراجعة آلية (ذكاء اصطناعي)',
    ai_flagged: 'ملاحظات آلية (ذكاء اصطناعي)',
    ai_outdated: 'ملاحظة آلية — تغيّر المحتوى بعدها، أعد التحقق',
    needs_human: 'تحتاج مراجعة بشرية',
    human_in_review: 'قيد المراجعة لدى معلّم',
    human_changes_requested: 'طلب المعلّم تعديلات',
    human_approved: 'اعتمده معلّم',
    stale: 'تغيّر المحتوى بعد المراجعة البشرية'
  };
  var ROLE_LABELS = { subject_teacher: 'معلّم المادة', curriculum_specialist: 'مختص المنهاج الفلسطيني', language_editor: 'مدقّق لغوي', child_ux: 'اختبار مع أطفال' };

  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function nonEmpty(s) { return typeof s === 'string' && s.trim().length > 0; }

  /* Problems in human records (empty array = valid). `registry` is registry.json;
     `knownHash(key, hash)` may confirm an older hash (e.g. from git history). */
  function validateHuman(records, registry, knownHash) {
    var errors = [];
    if (!Array.isArray(records)) return ['records.json must be a JSON array'];
    var lessons = {};
    (registry.lessons || []).forEach(function (l) { lessons[l.key] = l; });
    var ids = {};
    records.forEach(function (r, i) {
      var at = 'record ' + i + (r && r.id ? ' (' + r.id + ')' : '');
      if (!isObj(r)) { errors.push(at + ': not an object'); return; }
      if (!/^h-\d{4}-\d{2}-\d{2}-\d{3}$/.test(r.id || '')) errors.push(at + ': id must look like h-YYYY-MM-DD-NNN');
      else if (ids[r.id]) errors.push(at + ': duplicate id'); else ids[r.id] = true;
      var l = lessons[r.lesson];
      if (!l) errors.push(at + ': lesson "' + r.lesson + '" is not in the registry');
      if (HUMAN_STATUSES.indexOf(r.status) < 0) errors.push(at + ': status must be one of ' + HUMAN_STATUSES.join(', '));
      if (!HASH.test(r.contentHash || '')) errors.push(at + ': contentHash must be sha256:<64 hex>');
      else if (l && r.contentHash !== l.hash && !(knownHash && knownHash(r.lesson, r.contentHash))) errors.push(at + ': contentHash was never a hash of ' + r.lesson);
      var who = r.reviewer;
      if (!isObj(who) || !nonEmpty(who.name)) errors.push(at + ': reviewer.name (a real, named person) is required');
      else {
        if (/\b(ai|bot|claude|gpt|chatgpt|gemini|llm|agent|automated|model)\b/i.test(who.name) || who.kind === 'ai' || who.kind === 'tool') errors.push(at + ': reviewer must be a human, not an AI/tool');
        if (ROLES.indexOf(who.role) < 0) errors.push(at + ': reviewer.role must be one of ' + ROLES.join(', '));
        if (!nonEmpty(who.specialty)) errors.push(at + ': reviewer.specialty is required (subject and stage)');
      }
      if (!DATE.test(r.date || '')) errors.push(at + ': date must be YYYY-MM-DD');
      if (!nonEmpty(r.recordedBy)) errors.push(at + ': recordedBy (who entered the record) is required');
      if (r.status === 'human_changes_requested' && !nonEmpty(r.notes)) errors.push(at + ': changes requested needs notes');
      if (r.status === 'human_approved') {
        var c = r.checklist;
        var missing = CHECKLIST.filter(function (k) { return !isObj(c) || c[k] !== true; });
        if (missing.length) errors.push(at + ': approval needs every checklist item true (missing: ' + missing.join(', ') + ')');
        if (!isObj(r.evidence) || !nonEmpty(r.evidence.book)) errors.push(at + ': approval needs evidence.book (edition and pages checked)');
      }
    });
    return errors;
  }

  /* Latest human record per (lesson, role); records are in date order, ties by file order. */
  function latestHuman(records) {
    var by = {};
    (records || []).map(function (r, i) { return { r: r, i: i }; })
      .sort(function (a, b) { return a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : a.i - b.i; })
      .forEach(function (x) {
        var role = (x.r.reviewer && x.r.reviewer.role) || 'subject_teacher';
        by[x.r.lesson] = by[x.r.lesson] || {};
        by[x.r.lesson][role] = x.r;
      });
    return by;
  }

  /* Human state of one lesson for one role: status + stale flag + the record behind it. */
  function humanState(lesson, latest, role) {
    var r = latest[lesson.key] && latest[lesson.key][role || 'subject_teacher'];
    if (!r) return { status: 'needs_human', stale: false, record: null };
    var stale = (r.status === 'human_approved' || r.status === 'human_changes_requested') && r.contentHash !== lesson.hash;
    return { status: r.status, stale: stale, record: r };
  }

  /* One row per lesson with both tracks, never mixed. */
  function rows(registry, humanRecords, role) {
    var latest = latestHuman(humanRecords);
    return (registry.lessons || []).map(function (l) {
      var h = humanState(l, latest, role);
      return { lesson: l, ai: (l.ai && l.ai.status) || 'not_reviewed', human: h.status, stale: h.stale, record: h.record,
        approvedCurrent: h.status === 'human_approved' && !h.stale };
    });
  }

  function summarise(list) {
    var s = { lessons: 0, aiFlagged: 0, aiReviewed: 0, aiOutdated: 0, notReviewed: 0, humanApproved: 0, humanChanges: 0, humanInReview: 0, needsHuman: 0, stale: 0 };
    list.forEach(function (x) {
      s.lessons++;
      if (x.ai === 'ai_flagged') s.aiFlagged++; else if (x.ai === 'ai_reviewed') s.aiReviewed++; else if (x.ai === 'ai_outdated') s.aiOutdated++; else s.notReviewed++;
      if (x.stale) s.stale++;
      else if (x.human === 'human_approved') s.humanApproved++;
      else if (x.human === 'human_changes_requested') s.humanChanges++;
      else if (x.human === 'human_in_review') s.humanInReview++;
      else s.needsHuman++;
    });
    return s;
  }

  var API = { AI_STATUSES: AI_STATUSES, REGISTRY_AI: REGISTRY_AI, HUMAN_STATUSES: HUMAN_STATUSES, ROLES: ROLES, CHECKLIST: CHECKLIST, LABELS: LABELS, ROLE_LABELS: ROLE_LABELS,
    validateHuman: validateHuman, latestHuman: latestHuman, humanState: humanState, rows: rows, summarise: summarise };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.REVIEW_STATE = API;
})(typeof window !== 'undefined' ? window : this);
