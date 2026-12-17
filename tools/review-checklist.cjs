#!/usr/bin/env node
'use strict';
/* قوائم مراجعة للمعلّمين: ملف CSV لكل صف ومادة في content/review/checklists/.
   Run: node tools/review-checklist.cjs           → writes the CSV files from content/review/registry.json
        node tools/review-checklist.cjs --check   → exit 1 if a committed file is out of date
   The teacher fills the empty columns and sends the file back; the owner records each
   verdict in content/review/human/records.json (see content/review/human/README.md).
   UTF-8 with BOM so spreadsheet programs open the Arabic text correctly; no timestamps. */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DIR = 'content/review/checklists';

const SUBJECT_CHECK = {
  math: 'صحة المفهوم والأمثلة المحلولة؛ مفتاح كل سؤال وأنه لا يوجد جواب صحيح ثانٍ؛ الرموز (الفاصلة العشرية، الأرقام، الوحدات)؛ أن الأسئلة لا تشترط مهارة لم تُدرَّس بعد',
  arabic: 'صحة النص المقروء وتشكيله حرفًا حرفًا مقابل الكتاب؛ صحة القواعد والأمثلة النحوية والإملائية؛ مفتاح كل سؤال؛ معاني المفردات',
  english: 'صحة الإنجليزية والنطق في التسجيلات؛ مفتاح كل سؤال وأنه لا يوجد جواب صحيح ثانٍ؛ الترجمة العربية؛ مطابقة مفردات الوحدة وتراكيبها للكتاب',
  science: 'الصحة العلمية لكل معلومة؛ السلامة في الأنشطة المنزلية (إشراف شخص كبير)؛ مفتاح كل سؤال؛ أن الصور تعرض ما يذكره السؤال',
  life: 'صحة المعلومة ومناسبتها لعمر الطفل؛ السلامة؛ مطابقة أنشطة الكتاب؛ مستوى اللغة والتشكيل'
};
const KIND_CHECK = {
  lesson: 'مطابقة عنوان الدرس وترتيبه ورقم صفحته لطبعة الكتاب الحالية',
  section: 'مطابقة القسم لصفحته في الكتاب',
  unit: 'مطابقة الوحدة (النصوص والقواعد والمفردات) لصفحات الكتاب',
  foundation: 'درس تأسيسي مساند (ليس من الكتاب): هل يناسب المرحلة ويمهّد للدروس؟',
  basic: 'مراجعة متطلبات سابقة (ليست من الكتاب): هل هي صحيحة ومناسبة؟'
};
const COLUMNS = ['priority', 'lesson_key', 'grade', 'subject', 'unit', 'title', 'kind', 'book_page', 'content_hash', 'code_hash', 'ai_status', 'ai_notes',
  'what_to_check', 'verdict', 'notes', 'book_edition_pages',
  'ok_accuracy', 'ok_curriculum', 'ok_language', 'ok_age', 'ok_accessibility', 'ok_answers', 'reviewer_name', 'reviewer_display_name', 'consent_publish', 'reviewer_role', 'reviewer_specialty', 'review_date'];
const AI_LABEL = { not_reviewed: 'لم يُراجَع آليًا', ai_reviewed: 'مراجعة آلية (ذكاء اصطناعي) — ليست مراجعة معلّم', ai_flagged: 'ملاحظات آلية (ذكاء اصطناعي) — تحتاج تحقق معلّم',
  ai_outdated: 'ملاحظة آلية على نسخة سابقة — تغيّر المحتوى بعدها، أعد التحقق' };

// Spreadsheet formula injection: a cell that starts with = + - @ (or a tab/CR) is
// evaluated by Excel/Sheets even when quoted, so prefix it with an apostrophe.
const cell = v => {
  let s = v == null ? '' : String(v).replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
// Teachers see "ملاحظة آلية" and the finding's number, not the internal agent name.
const aiRef = r => String(r.report || '').replace(/^[A-Z]-[a-z][\w-]*\s*/, '').trim();
const SEV = { P0: 0, P1: 1, P2: 2, check: 3 };

function autoRecords(root) {
  const dir = path.join(root, 'content/review/auto');
  const by = new Map();
  if (!fs.existsSync(dir)) return by;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort())
    for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).records || []) {
      if (!by.has(r.key)) by.set(r.key, []);
      by.get(r.key).push(r);
    }
  return by;
}

function build(root = ROOT) {
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'content/review/registry.json'), 'utf8'));
  const auto = autoRecords(root);
  const files = {};
  for (const s of registry.subjects) {
    const rows = registry.lessons.filter(l => l.key.startsWith(s.key + '/')).map(l => {
      const recs = auto.get(l.key) || [];
      const cur = recs.filter(r => r.contentHash === l.hash), old = recs.filter(r => r.contentHash !== l.hash);
      const flagged = cur.filter(r => r.status === 'ai_flagged');
      const worst = flagged.map(r => r.severity).filter(x => x in SEV).sort((a, b) => SEV[a] - SEV[b])[0];
      // AI flags on an older version rank below every current flag (P3).
      const priority = worst ? (worst === 'check' ? 'P2' : worst) : old.some(r => r.status === 'ai_flagged') ? 'P3' : '—';
      const notes = cur.map(r => '[ملاحظة آلية ' + aiRef(r) + '] ' + r.note)
        .concat(old.map(r => '[ملاحظة آلية ' + aiRef(r) + ' على نسخة سابقة — تغيّر المحتوى بعدها، أعد التحقق] ' + r.note)).join(' | ');
      const check = [KIND_CHECK[l.kind] || '', SUBJECT_CHECK[s.subject] || ''].filter(Boolean).join('؛ ') +
        (flagged.length ? '؛ ابدأ بالتحقق من الملاحظات الآلية في عمود ai_notes' : '');
      return [priority, l.key, l.grade, l.subject, l.unit ? (l.unit.id + ' ' + l.unit.title).trim() : '', l.title, l.kind, l.page == null ? '' : l.page, l.hash, s.codeHash,
        AI_LABEL[l.ai.status] || l.ai.status, notes, check, '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''];
    });
    const header = COLUMNS.join(',');
    files[s.key + '.csv'] = '\ufeff' + header + '\n' + rows.map(r => r.map(cell).join(',')).join('\n') + '\n';
  }
  return files;
}

module.exports = { build, cell, COLUMNS, DIR };

if (require.main === module) {
  const files = build(ROOT);
  const dir = path.join(ROOT, DIR);
  if (process.argv.includes('--check')) {
    const stale = Object.keys(files).filter(f => !fs.existsSync(path.join(dir, f)) || fs.readFileSync(path.join(dir, f), 'utf8') !== files[f]);
    const extra = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.csv') && !files[f]) : [];
    if (stale.length || extra.length) { console.error('review-checklist: out of date: ' + [...stale, ...extra].join(', ') + ' — run node tools/review-checklist.cjs'); process.exit(1); }
    console.log('review-checklist: ' + Object.keys(files).length + ' files up to date'); process.exit(0);
  }
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.csv') && !files[f])) fs.unlinkSync(path.join(dir, f));
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  console.log('review-checklist: wrote ' + Object.keys(files).length + ' files to ' + DIR);
}
