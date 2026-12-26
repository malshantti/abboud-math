/* حالة المراجعة لكل درس: مساران منفصلان — آلي (ذكاء اصطناعي) وبشري.
   منطق خالص بلا DOM؛ تستعمله صفحة admin/reviews.html واختبار tests/review-registry.cjs.
   القواعد (content/review/human/README.md):
   - المسار الآلي لا يُنتج حالة بشرية أبدًا، ولا يُعرض بلون «معتمد».
   - الاعتماد البشري مربوط ببصمة المحتوى؛ إن تغيّر المحتوى صار «قديمًا» (stale) ويحتاج مراجعة جديدة.
   - آخر سجل بشري لكل (درس، دور المراجع) هو الحالي؛ السجلّ لا يُعدَّل بل يُضاف إليه.
   - السجلّ غير الصالح (حقل ناقص، معرّف أو تاريخ غير صحيح، تاريخ في المستقبل، بصمة لم تكن
     يومًا للدرس، بلا موافقة على النشر، اسم يدلّ على أداة) لا يُعرض ولا يُحسب أبدًا:
     checkHuman() تعيد أرقام السجلّات الصالحة، والصفحة تستبعد بالرقم لا بمطابقة النص.
   - إن تغيّر معرّف الدرس بلاحقة نسخة (-vN) أو باسم مستعار في content/review/aliases.json
     صار السجلّ «قديمًا» للدرس الجديد؛ وإن اختفى الدرس صار «سجلًّا تاريخيًا» (orphaned). */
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
    stale: 'تغيّر المحتوى بعد المراجعة البشرية',
    stale_code: 'تغيّر محرّك التمارين بعد المراجعة البشرية'
  };
  var ROLE_LABELS = { subject_teacher: 'معلّم المادة', curriculum_specialist: 'مختص المنهاج الفلسطيني', language_editor: 'مدقّق لغوي', child_ux: 'اختبار مع أطفال' };

  var RECORD_KEYS = ['id', 'lesson', 'contentHash', 'codeHash', 'status', 'reviewer', 'date', 'notes', 'checklist', 'evidence', 'findings', 'recordedBy', 'recordedAt'];
  var REVIEWER_KEYS = ['displayName', 'role', 'specialty', 'organization', 'years', 'consent'];
  var CONSENT_KEYS = ['publish', 'date', 'method'];
  var EVIDENCE_KEYS = ['book', 'checklistFile', 'checklistSha256', 'commit'];
  var VERDICTS = ['human_approved', 'human_changes_requested'];
  // Names that say the "reviewer" is an AI, a bot or a tool (English and Arabic, any case).
  // A bare "Ai" is a real given name, so only "AI" alone or with agent/assistant/model is refused.
  var AI_NAME = /(claude|anthropic|openai|chat\s*gpt|\bgpt\b|\bgpt-?\d|gemini|copilot|\bllm\b|\bbots?\b|\[bot\]|\brobot|\bagent\b|automated|language model|artificial intelligence|\ba\.i\.|^\s*ai\s*$|\bai[\s_-]*(agent|assistant|model|bot|tool|reviewer)|ذكاء\s*(ال)?اصطناع|(^|\s)(ال)?(بوت|روبوت)($|\s)|نموذج\s*لغوي|كلود|أنثروبيك|جيميناي|جيميني)/i;

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function nonEmpty(s) { return typeof s === 'string' && s.trim().length > 0; }
  function extraKeys(o, allowed) { return Object.keys(o).filter(function (k) { return allowed.indexOf(k) < 0; }); }
  function todayUTC() { return new Date().toISOString().slice(0, 10); }
  function addDays(ymd, n) { var p = ymd.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10); }
  /* '' when the date is a real calendar date no later than tomorrow (UTC), else the problem. */
  function dateProblem(d, today) {
    if (!DATE.test(d || '')) return 'must be YYYY-MM-DD';
    var p = d.split('-'), t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    if (t.getUTCFullYear() !== +p[0] || t.getUTCMonth() !== +p[1] - 1 || t.getUTCDate() !== +p[2]) return 'is not a real date';
    if (d > addDays(today || todayUTC(), 1)) return 'is in the future';
    return '';
  }

  /* Map a record's lesson key to a key in the registry: itself, a hand-written alias
     (content/review/aliases.json, followed in a chain), or the only registry key that
     differs from it by a -vN version suffix. null = orphaned (the lesson is gone). */
  function keyResolver(registry, aliases) {
    var lessons = {}, versions = {};
    (registry.lessons || []).forEach(function (l) {
      lessons[l.key] = l;
      var base = l.key.replace(/-v\d+$/, '');
      (versions[base] = versions[base] || []).push(l.key);
    });
    aliases = isObj(aliases) ? aliases : {};
    return function (key) {
      if (typeof key !== 'string') return null;
      var k = key, seen = {};
      for (var n = 0; n < 50 && !lessons[k] && Object.prototype.hasOwnProperty.call(aliases, k) && !seen[k]; n++) { seen[k] = true; k = aliases[k]; }
      if (lessons[k]) return k;
      var c = versions[key.replace(/-v\d+$/, '')] || [];
      return c.length === 1 ? c[0] : null;
    };
  }

  /* Check every human record on its own. Returns
       { errors, warnings, invalid: [index], orphaned: [index], valid: [{ index, record }] }
     where each valid record is a copy with `lessonKey` (the registry key it now counts
     for). Only `valid` may ever be shown or counted; callers exclude by index, never by
     matching text. opts: { knownHash(key, hash), knownCode(subjectKey, hash), aliases, today }. */
  function checkHuman(records, registry, opts) {
    if (typeof opts === 'function') opts = { knownHash: opts };
    opts = opts || {};
    var out = { errors: [], warnings: [], invalid: [], orphaned: [], valid: [] };
    if (!Array.isArray(records)) { out.errors.push('records.json must be a JSON array'); return out; }
    var lessons = {}, code = {};
    (registry.lessons || []).forEach(function (l) { lessons[l.key] = l; });
    (registry.subjects || []).forEach(function (s) { code[s.key] = s.codeHash; });
    var resolve = keyResolver(registry, opts.aliases), today = opts.today || todayUTC();
    var knownHash = opts.knownHash || function () { return false; }, knownCode = opts.knownCode || function () { return false; };
    var ids = {};
    records.forEach(function (r, i) {
      var errs = [], at = 'record ' + i + (r && typeof r.id === 'string' ? ' (' + r.id + ')' : '');
      var err = function (m) { errs.push(at + ': ' + m); };
      if (!isObj(r)) { out.errors.push(at + ': not an object'); out.invalid.push(i); return; }
      var extra = extraKeys(r, RECORD_KEYS);
      if (extra.length) err('unknown field(s): ' + extra.join(', '));
      var dp = dateProblem(r.date, today);
      if (dp) err('date ' + dp);
      if (!/^h-\d{4}-\d{2}-\d{2}-\d{3}$/.test(typeof r.id === 'string' ? r.id : '')) err('id must look like h-YYYY-MM-DD-NNN');
      else {
        if (r.id.slice(2, 12) !== r.date) err('the date in the id must be the record date');
        if (ids[r.id]) err('duplicate id'); else ids[r.id] = true;
      }
      if (HUMAN_STATUSES.indexOf(r.status) < 0) err('status must be one of ' + HUMAN_STATUSES.join(', '));
      var key = typeof r.lesson === 'string' && /^g\d+-[a-z]+\/\S+$/.test(r.lesson) ? r.lesson : null;
      if (!key) err('lesson must be a registry key like g4-math/U6L2');
      var lessonKey = key ? resolve(key) : null, l = lessonKey ? lessons[lessonKey] : null;
      if (!HASH.test(typeof r.contentHash === 'string' ? r.contentHash : '')) err('contentHash must be sha256:<64 hex>');
      else if (key && !(l && r.contentHash === l.hash) && !knownHash(key, r.contentHash) && !(lessonKey && knownHash(lessonKey, r.contentHash)))
        err('contentHash was never a hash of ' + key + ' (content/review/hash-history.json)');
      var verdict = VERDICTS.indexOf(r.status) >= 0;
      if (r.codeHash !== undefined || verdict) {
        var sub = (lessonKey || key || '').split('/')[0];
        if (!HASH.test(typeof r.codeHash === 'string' ? r.codeHash : '')) err('codeHash (the checklist row\'s code_hash) must be sha256:<64 hex>' + (verdict ? '; it is required for a verdict' : ''));
        else if (sub && r.codeHash !== code[sub] && !knownCode(sub, r.codeHash)) err('codeHash was never a code hash of ' + sub);
      }
      var who = r.reviewer;
      if (!isObj(who)) err('reviewer is required');
      else {
        var rx = extraKeys(who, REVIEWER_KEYS);
        if (rx.length) err('reviewer has unknown field(s): ' + rx.join(', ') + ' (store only displayName; keep full names and contact details in your private copy)');
        if (!nonEmpty(who.displayName) || who.displayName.trim().length > 80) err('reviewer.displayName is required (initials are fine, at most 80 characters)');
        else {
          if (AI_NAME.test(who.displayName)) err('reviewer must be a human, not an AI/tool');
          if (/@|[0-9٠-٩]{6,}/.test(who.displayName)) err('reviewer.displayName may not contain an email address or a phone number');
        }
        if (ROLES.indexOf(who.role) < 0) err('reviewer.role must be one of ' + ROLES.join(', '));
        if (!nonEmpty(who.specialty)) err('reviewer.specialty is required (subject and stage)');
        if (who.years !== undefined && !(typeof who.years === 'number' && who.years >= 0 && Math.floor(who.years) === who.years)) err('reviewer.years must be a whole number');
        if (who.organization !== undefined && typeof who.organization !== 'string') err('reviewer.organization must be text');
        var c = who.consent;
        if (!isObj(c) || c.publish !== true) err('reviewer.consent.publish must be true: the reviewer agreed to publish this display name and verdict');
        else {
          var cx = extraKeys(c, CONSENT_KEYS);
          if (cx.length) err('reviewer.consent has unknown field(s): ' + cx.join(', '));
          var cd = dateProblem(c.date, today);
          if (cd) err('reviewer.consent.date ' + cd);
        }
      }
      if (!nonEmpty(r.recordedBy)) err('recordedBy (who entered the record) is required');
      else if (AI_NAME.test(r.recordedBy)) err('recordedBy must be a person, not an AI/tool');
      if (r.recordedAt !== undefined) {
        var ra = dateProblem(r.recordedAt, today);
        if (ra) err('recordedAt ' + ra); else if (DATE.test(r.date || '') && r.recordedAt < r.date) err('recordedAt is before date');
      }
      if (r.notes !== undefined && typeof r.notes !== 'string') err('notes must be text');
      if (r.status === 'human_changes_requested' && !nonEmpty(r.notes)) err('changes requested needs notes');
      if (r.checklist !== undefined && (!isObj(r.checklist) || extraKeys(r.checklist, CHECKLIST).length)) err('checklist may hold only ' + CHECKLIST.join(', '));
      if (r.evidence !== undefined && (!isObj(r.evidence) || extraKeys(r.evidence, EVIDENCE_KEYS).length)) err('evidence may hold only ' + EVIDENCE_KEYS.join(', '));
      if (r.findings !== undefined && (!Array.isArray(r.findings) || r.findings.some(function (f) { return !isObj(f) || ['P0', 'P1', 'P2'].indexOf(f.severity) < 0 || !nonEmpty(f.message); })))
        err('findings must be a list of { severity: P0|P1|P2, message }');
      if (verdict && !(isObj(r.evidence) && /^[0-9a-f]{64}$/.test(r.evidence.checklistSha256 || '')))
        err('a verdict needs evidence.checklistSha256 (sha256 of the returned checklist file, kept privately by the owner)');
      if (r.status === 'human_approved') {
        var missing = CHECKLIST.filter(function (k) { return !isObj(r.checklist) || r.checklist[k] !== true; });
        if (missing.length) err('approval needs every checklist item true (missing: ' + missing.join(', ') + ')');
        if (!isObj(r.evidence) || !nonEmpty(r.evidence.book)) err('approval needs evidence.book (edition and pages checked)');
      }
      if (errs.length) { out.errors = out.errors.concat(errs); out.invalid.push(i); return; }
      if (!lessonKey) { out.warnings.push(at + ': lesson "' + key + '" is no longer in the registry; kept as history (orphaned)'); out.orphaned.push(i); return; }
      var copy = {}; Object.keys(r).forEach(function (k) { copy[k] = r[k]; });
      copy.lessonKey = lessonKey;
      out.valid.push({ index: i, record: copy });
    });
    return out;
  }

  /* Problems only (empty array = every record is valid). Orphaned records are warnings. */
  function validateHuman(records, registry, opts) { return checkHuman(records, registry, opts).errors; }

  /* Latest human record per (lesson, role); records are in date order, ties by file order. */
  function latestHuman(records) {
    var by = {};
    (records || []).map(function (r, i) { return { r: r, i: i }; })
      .sort(function (a, b) { return a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : a.i - b.i; })
      .forEach(function (x) {
        var role = (x.r.reviewer && x.r.reviewer.role) || 'subject_teacher', k = x.r.lessonKey || x.r.lesson;
        by[k] = by[k] || {};
        by[k][role] = x.r;
      });
    return by;
  }

  /* Human state of one lesson for one role: status + stale flag (+ why) + the record behind it.
     A verdict is stale when the lesson's content hash or its subject's code hash changed. */
  function humanState(lesson, latest, role, codeHash) {
    var r = latest[lesson.key] && latest[lesson.key][role || 'subject_teacher'];
    if (!r) return { status: 'needs_human', stale: false, staleWhy: null, record: null };
    var verdict = VERDICTS.indexOf(r.status) >= 0;
    var content = verdict && r.contentHash !== lesson.hash, code = verdict && !!codeHash && r.codeHash !== codeHash;
    return { status: r.status, stale: content || code, staleWhy: content && code ? 'both' : content ? 'content' : code ? 'code' : null, record: r };
  }

  /* One row per lesson with both tracks, never mixed. Pass only records that
     checkHuman() returned as valid. */
  function rows(registry, humanRecords, role) {
    var latest = latestHuman(humanRecords), code = {};
    (registry.subjects || []).forEach(function (s) { code[s.key] = s.codeHash; });
    return (registry.lessons || []).map(function (l) {
      var h = humanState(l, latest, role, code[l.key.split('/')[0]]);
      return { lesson: l, ai: (l.ai && l.ai.status) || 'not_reviewed', human: h.status, stale: h.stale, staleWhy: h.staleWhy, record: h.record,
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
    validateHuman: validateHuman, checkHuman: checkHuman, keyResolver: keyResolver, dateProblem: dateProblem, AI_NAME: AI_NAME, latestHuman: latestHuman, humanState: humanState, rows: rows, summarise: summarise };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.REVIEW_STATE = API;
})(typeof window !== 'undefined' ? window : this);
