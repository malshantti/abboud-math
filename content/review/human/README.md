# المراجعة البشرية للمحتوى — Human review

This folder holds **only** reviews made by real, named people: teachers and curriculum
experts. An AI or a script never writes here. Automated and AI reviews live in
[`../auto/`](../auto/) and stay labelled as AI everywhere, including on the admin page.

## The two tracks

| Track | Where | Statuses | Who writes it |
|---|---|---|---|
| Automated (AI) | `content/review/auto/*.json` | `not_reviewed` (default), `ai_reviewed`, `ai_flagged` | AI agents and tools, through a dated import |
| Human | `content/review/human/records.json` | `needs_human` (default), `human_in_review`, `human_changes_requested`, `human_approved` | The owner, copying a verdict that a real, named teacher gave |

The rules:

- An AI result never becomes a human status. `tests/review-registry.cjs` fails if any
  file in `auto/` contains a `human_*` status or a reviewer that is not `ai` or `tool`.
- An AI review is never shown in green "approved" styling. Only `human_approved` is.
- Every human record names its reviewer: full name, role and subject or stage
  specialty. A record with no name is rejected.
- **An approval is bound to the content hash it reviewed.** If the lesson changes, its hash
  in [`../registry.json`](../registry.json) changes and the approval becomes **stale**:
  "تغيّر المحتوى بعد الاعتماد". The lesson then needs a new review. The old record stays in
  the file as history.
- The file is append-only. Never edit or delete a record. To change a verdict, add a new
  record with a later date. For each lesson and reviewer role, the latest record wins.

## Statuses

| Status | Arabic label | Meaning |
|---|---|---|
| `needs_human` | تحتاج مراجعة بشرية | The default for every lesson. No person has reviewed it yet. |
| `human_in_review` | قيد المراجعة لدى {الاسم} | A named reviewer has taken the lesson. |
| `human_changes_requested` | طُلبت تعديلات | The reviewer found problems. `notes` is required. |
| `human_approved` | معتمد من {الاسم، الدور، التاريخ} | The reviewer approved this exact version (`contentHash`). All six checklist items must be true, and `evidence.book` must name the edition and pages. |
| *(derived)* `stale` | تغيّر المحتوى بعد الاعتماد | The approval or change request was for an older hash. |

Reviewer roles:

- `subject_teacher` (معلّم المادة)
- `curriculum_specialist` (مختص المنهاج الفلسطيني)
- `language_editor` (مدقّق لغوي)
- `child_ux` (اختبار مع أطفال)

The approval checklist has six items: `accuracy`, `curriculum` (book title, order and page),
`language`, `age`, `accessibility`, and `answers` (every key is right and only one answer is right).

## Record format

[`record.schema.json`](record.schema.json) is the JSON Schema for one record.
`admin/review-state.js` (`validateHuman`) enforces the same rules in the test and on the
admin page. Example (**illustrative only, not a real review**):

```json
{
  "id": "h-2027-01-15-001",
  "lesson": "g4-math/U6L2",
  "contentHash": "sha256:<the hash printed on the teacher's checklist row>",
  "status": "human_changes_requested",
  "reviewer": { "name": "<full name>", "role": "subject_teacher", "specialty": "رياضيات — المرحلة الأساسية الدنيا", "organization": "<school>" },
  "date": "2027-01-15",
  "notes": "<what the teacher wrote>",
  "findings": [{ "severity": "P0", "message": "<…>", "where": "bmc[3]" }],
  "evidence": { "book": "<edition, pages>", "checklistFile": "g4-math.csv" },
  "recordedBy": "<owner name>",
  "recordedAt": "2027-01-16"
}
```

`records.json` currently ships as `[]`. **No human has reviewed any lesson yet.**

## Version 1 workflow (now: no backend)

1. **Export.** Run `node tools/review-checklist.cjs`. It writes one CSV per grade and subject
   to [`../checklists/`](../checklists/), for example `g4-math.csv`. Each row has the lesson
   key, title, unit, book page, the exact `content_hash`, the AI status and AI notes (marked
   as AI), what to check, and empty columns for the teacher. The files are UTF-8 with a BOM,
   so Excel and LibreOffice open the Arabic correctly.
2. **Send** the CSV for the teacher's own subject and stage to a real teacher. Lessons the AI
   flagged (`priority` P0, then P1) come first.
3. **The teacher fills in** `verdict` (`approved` or `changes_requested`), `notes`,
   `book_edition_pages`, the six checklist columns (`yes`/`no`), and their name, role and
   date. Then they send the file back.
4. **The owner records it.** For each row with a verdict, the owner appends one record to
   `records.json`: the row's `content_hash`, the teacher's verdict mapped to
   `human_approved` or `human_changes_requested`, the teacher's name and role, and
   `recordedBy` with the owner's own name. Then the owner runs the tests:
   `node tests/review-registry.cjs`.
5. **Fix loop.** Developers fix the `human_changes_requested` lessons. A fix changes the hash,
   so the record shows as stale and the lesson goes back to the same teacher.

Before you record a name, ask the reviewer whether they agree to have it stored. This
file and `admin/reviews.html` are served with the static site, and the repository may be
public. Record only their name, role, specialty and, if they agree, their school. Do not
record a phone number or an email address.

Only verdicts that a person actually gave may be recorded. Do not record an approval
because an AI audit found no problem. Do not fill in a teacher's name for them.

## Version 2 (planned: Laravel)

The source of truth for human statuses moves to the server. The full design is in
[`../DESIGN.md`](../DESIGN.md) (§4.6 and §4.7). A summary:

- **Table** `review_events`. It is append-only: the server has no update or delete route.
  Each row holds the lesson key, `track` (`auto` or `human`), reviewer type, status,
  content hash and notes, plus checklist, findings and evidence as JSON. It also holds
  `actor_user_id` and snapshots of the actor's name, role and organisation. Table
  `review_lessons` mirrors `registry.json`.
- **Writing.** Human events are written only by an authenticated, admin-verified reviewer,
  through a session login with CSRF protection. The name always comes from the logged-in
  user and never from the request. No artisan command or API token can write a human event.
  `reviews:sync-registry` imports the registry and `auto/` records only, and it refuses any
  `human_*` status.
- **Admin pages** under `/admin/manage/reviews`:
  - an overview matrix;
  - "my queue", where a reviewer claims a lesson (`human_in_review`) and the claim expires after 14 days;
  - a lesson page with a preview, the book reference, the AI findings and the review form;
  - the history, with AI rows visually distinct from human rows;
  - reviewer invites and verification.
- **Migration.** The v1 `records.json` entries are imported once, as human events attributed
  to the named reviewers, with `recordedBy` kept. After that, the file becomes a read-only
  export.
- **Publish gate.** A parent-facing "راجعه معلّم" badge appears only for `human_approved`
  lessons that are not stale.
