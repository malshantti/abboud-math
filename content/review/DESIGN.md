# Human review tracking — design (v2 target)

> Copied from section 4 of the backend and review-ops audit of 2026-12-16 (an AI-written design, not yet implemented on the server; references such as "P0-2" point to that audit). Version 1, the files in this folder, implements §4.1, §4.2, §4.4 and §4.5 without the backend; see [human/README.md](human/README.md). Where v1 differs: AI records live in one dated file per import (`auto/2026-12-16-ai-audit.json`) rather than one per subject; human records are entered by the owner from returned teacher checklists (`human/records.json`) until the Laravel tables exist; the inventory below is the first estimate, and the generated `registry.json` is authoritative (1,939 entries on 2026-12-16).

## 4. Human review tracking system (design to implement)

### 4.1 Principles
1. **Two separate tracks per lesson: `auto` and `human`.**
   - Automated or AI results can never produce or overwrite a human status.
   - Human statuses can be written only by an authenticated, verified human reviewer through the Laravel UI. There is no API token, no artisan command and no import path for them.
2. **An approval is bound to a content hash.**
   - If the lesson's content changes after approval, the approval becomes `stale`, which means it needs re-review.
   - The approval is still shown in history; it is never silently kept.
3. **Several reviewer types per lesson.** Each type has its own status.
4. **Append-only events.** The current state is derived and the history is never edited.

### 4.2 Lesson id scheme (fits existing ids; verified by enumerating all subjects)

Key: `g{grade}-{subject}/{localId}`, for example `g7-math/U1L3`, `g6-arabic/P1U1:read`, `g1-math/m-1-2`, `g3-science/s5`, `g8-math/S1-1-1`, `g6-math/P01` (basics).

- The `g{n}-{subject}` prefix is already the subject code used in `SyncController::subjectOf`, `catalog.js`, the funnel and the access plans.
- The local id is the existing lesson id, kept verbatim. Progress (`S.done[lessonId]`) depends on these ids, and `CONTENT-SCHEMA.md §1` forbids renaming them.
- `/` is the separator because ids already contain `:` (g6/g8 Arabic sections) and `-`.
- The unit is **not** part of the key; it is stored as a field. Lesson ids are unique within a subject (0 duplicates found in all 29 enumerable subjects), and moving a lesson between units must not reset its review.
- `kind` is one of `lesson | basic | adventure | lab | unit | section | published`.
- g6/g8 English have no lesson ids (the `ENC` units hold texts, grammar and dialogues). Review them at unit level, for example `g6-english/U3` with `kind:'unit'` and a `sections` list. Do not invent ids.
- Teacher-published items: `g6-math/pub:q12` for a quiz (from `document_id`) and `g6-math/pub:c12:{itemId}` for a content item.

First inventory (before `tools/review-registry.cjs` loaded files in script order):

| Grade | Subject | Shape | Lessons |
|---|---|---|---|
| g1 | arabic | G1_COURSE | 174 |
| g1 | english | G1_COURSE | 157 |
| g1 | math | G1_COURSE | 79 |
| g1 | life | G1_COURSE | 21 |
| g2 | english | G1_COURSE | 156 |
| g2 | math | G1_COURSE | 91 |
| g2 | arabic | G1_COURSE | 30 |
| g2 | life | G1_COURSE | 22 |
| g3 | arabic, math, science, english | G3 | 45 / 17 / 8 / ~36 |
| g4–g5, g7 | all subjects | UNITS | `U{n}L{m}` ids |
| g6/g8 | math | CURR | `S1-1-1`, plus basics `P01…` |
| g6/g8 | arabic | UNITS-sec | `P1U1:read` |
| g6/g8 | english | ENC | 18 / 14 units |

That gives about 1,600 lesson-level entries in total.

Caveats:
- The g3 science count (8) only covers part 1, because a generic loader runs `content-p2.js` before `content.js`.
- So the generator **must load files in each subject's `index.html` `<script>` order**.

### 4.3 Status model
```
auto.status:   not_run | ai_reviewed | ai_flagged            (+ findings[], tool, model, commit, at)
human[type].status:
   needs_human            default for every lesson (nothing human yet)
   human_in_review        a named reviewer claimed it
   human_changes_requested  reviewer found problems (notes required, ≥1 finding)
   human_approved         reviewer signed off for this content_hash
   (derived) stale        approved/changes_requested hash ≠ current hash
reviewer types: subject_teacher (معلّم المادة) | curriculum_specialist (مختص المنهاج الفلسطيني)
                | language_editor (مدقق لغوي) | child_ux (اختبار مع أطفال)
overall "release" = human[subject_teacher]=human_approved && no open ai_flagged P0
```
Arabic UI labels:
- مراجعة آلية/ذكاء اصطناعي ✓
- تحتاج مراجعة بشرية
- قيد المراجعة لدى {name}
- طُلبت تعديلات
- معتمد من {name، الدور، التاريخ}
- تغيّر المحتوى بعد الاعتماد

**The UI must never show an AI status in green "approved" styling.**

### 4.4 Files in the repo
```
content/review/
  registry.json        GENERATED. All lessons: key, grade, subject, unit{id,title,part},
                       id, kind, title, pages[], sourceFiles[], contentHash, schemaShape.
                       No statuses. Sorted, stable, committed.
  auto/<g>-<subject>.json   AI/automated results only:
                       {key, status:'ai_reviewed'|'ai_flagged', findings:[{sev,msg,file,line}],
                        reviewer:{kind:'ai', agent:'D-math-teacher', model, run_id}, commit, contentHash, at}
  human-snapshot.json  OPTIONAL, exported by the server (read-only mirror for devs/CI),
                       signed: {generated_at, items:[...], sig (Ed25519)}. Never hand-edited.
  SCHEMA.md            this contract.
tools/review-registry.cjs   generator (+ --check for CI)
tests/review-registry.cjs   guards (below)
```
Each existing `reviews/NN-*.md` gets front matter (`reviewer_kind: ai|human`, `agent/model` or `name/role`, `commit`). Findings that map to lessons go into `auto/*.json`.

### 4.5 Generator outline: `tools/review-registry.cjs`
```
1. read catalog.js → active entries (grade, subject, path)
2. for each subject dir: parse index.html <script src> order; load data files only
   (content*.js, data.js, illustrations.js, *-data.js) in that order in a vm sandbox
   (reuse the stub globals of tools/seo-pages.cjs:loadContent).
3. detect shape: G1_COURSE | G3 | CURR (+window.CONTENT, prerequisites→basic) | ENC/EN_CONTENT
   | UNITS (incl. sec form). Use assets/engine/adapters.js fromUNITS/fromCURR; add small
   fromG1/fromG3/fromENC adapters (CONTENT-SCHEMA.md §3 already specifies them).
4. per lesson: payload = adapter lesson object + attached explanation/generator ids;
   contentHash = 'sha256:' + sha256(canonicalJSON(payload)) (sorted keys, NFC, digits as-is).
   Generators (gen.js) are code: hash the generator function source for gen ids listed.
5. assert: unique keys, non-empty title, every catalog subject yields ≥1 entry.
6. write registry.json (pretty, sorted by grade, subject, unit order, lesson order);
   print counts; with --check exit 1 if file differs (CI) and list added/removed/changed keys.
```
`tests/review-registry.cjs` fails if any of these is true:
- the registry is out of date;
- any `auto/*.json` contains a `human_*` status or `reviewer.kind !== 'ai'|'tool'`;
- an `auto` key is missing from the registry;
- `human-snapshot.json` fails its Ed25519 signature check (public key committed under `content/review/`, private key only in the server `.env`).

### 4.6 Laravel side (source of truth for human statuses)
Migration `2027_01_xx_create_lesson_reviews.php`:

```
review_lessons      key (pk, string 120), grade, subject, unit_id, kind, title,
                    content_hash, source, first_seen_at, removed_at
review_events       id, lesson_key (fk), track enum('auto','human'), reviewer_type,
                    status, content_hash, commit, actor_user_id (nullable ONLY for auto),
                    actor_name, actor_role, actor_org (snapshots), tool, model,
                    notes TEXT, checklist JSON, findings JSON,
                    evidence JSON (book page checked, screenshot ids), ip, user_agent,
                    created_at     — append-only (no update/delete routes; DB user may lack UPDATE in prod)
users + columns     reviewer_type, review_scope JSON (['g4-math','g5-math']),
                    reviewer_verified_at, reviewer_verified_by
```
Rules:
- **Human events are written only** by `ReviewController@store`, behind `auth`, CSRF, `can:review-lesson,{key}`, verified reviewer (`reviewer_verified_at` set by an admin who checked identity), `!isTest()`, and session login only. Do not enable Sanctum or personal tokens for this route.
- `actor_*` comes from `$request->user()` and is never taken from input.
- `human_approved` also requires:
  - the checklist completed: accuracy, curriculum match with book and page, language, age fit, accessibility, answer-key correctness;
  - for teacher-authored publications, actor ≠ author.
- `php artisan reviews:sync-registry content/review/registry.json [--auto content/review/auto]`:
  - upserts lessons and marks removed ones;
  - inserts **only** `track='auto'` events;
  - hard-fails if any input row has `track:'human'` or a `human_*` status.
- There is no artisan command that writes human events, and a test asserts this by scanning `routes/console.php` and `app/Console`.
- `php artisan reviews:export`:
  - writes a signed `human-snapshot.json` for devs and CI;
  - it is read-only;
  - only an admin runs it.
- The derived state is a SQL view, or a cached service `ReviewState::for($key)`:
  - latest human event per (key, reviewer_type);
  - `stale` if its `content_hash` ≠ the current lesson hash.
- Publish gate:
  - `PublishController::publish` requires `human_approved` (subject_teacher) on `pub:*` keys for the current revision hash;
  - admins can override with a mandatory reason, logged as a separate event type `override`, never shown as approval.

### 4.7 Admin pages (Blade, under `/admin/manage/reviews`)
1. **Overview.**
   - A grade × subject matrix. Each cell shows counts: needs human, in review, changes requested, approved, stale, AI flagged.
   - A progress bar showing "% of lessons human-approved", **shown separately from "% AI-reviewed"**.
   - Filters: reviewer type, unit, status.
2. **Queue / my queue.** Shows the lessons in the reviewer's scope, oldest first, prioritised: AI-flagged P0 first, then stale.
   - A reviewer can claim a lesson, which records `human_in_review` with their name.
   - A claim auto-expires after 14 days.
3. **Lesson page.**
   - Left side: the lesson preview in an iframe via its deep link, for example `/g7/math/#/u/U1L3` or `#/l/S1-1-1`, with a staff preview session. Show the book reference (part and page), the AI findings with file and line, and the change diff since the last human approval (the registry can store the previous payload via git).
   - Right side: the form with status, checklist, notes, a finding list (severity, location, suggested fix), and the book page checked.
   - Submit shows "سيُسجَّل باسمك: {name} — {role}".
4. **History.** The full timeline of events, with the AI/tool rows visually distinct (grey robot badge) from human rows (name, role, organisation).
5. **Reviewers (admin).**
   - Invite a teacher: name, school, subject scope, type, verification note.
   - Verify or revoke.
   - Per-reviewer throughput and agreement statistics.
6. **Fix loop.**
   - `human_changes_requested` creates a dev task in an export (CSV/JSON), grouped by file.
   - After the dev fixes it, the hash changes, the status becomes `stale`, and the lesson goes back to the queue for the same reviewer.

### 4.8 Rollout
1. Generator + registry + tests. AI-label `reviews/*.md`. Import the existing agent audits (D–G) as `auto` findings.
2. Migration, controller, overview, lesson page, reviewer invites (1–2 weeks).
3. Gate publishing (P0-2) on human approval. Show a parent-facing "راجعه معلّم" badge **only** for `human_approved` and not-stale lessons.
4. Recruit 1–2 real teachers per subject and stage, and start with the lessons the AI flagged.

