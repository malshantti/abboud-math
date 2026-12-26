# H — Backend, security, content operations and human-review system

Scope: `backend/` (Laravel 12), `sync.js`, `profiles.js`, `track.js`, `published.js`, `admin/`, `reviews/`, content files g1–g8. Base: `main` @ `6210126c`. Repo was read only; tests ran on a `git archive` copy in `/home/claude/scratch-be/repo` (vendor installed there only). No production server was contacted.

## 0. Verdict in five lines

1. The backend is better than the owner thinks: real accounts, entitlement checks, per-key progress sync, a two-device merge, revisions with 409 conflicts, 266 passing PHP tests. It is not a toy.
2. The biggest real risk to children's progress is **whole-blob last-write-wins for the g6/g8 math and g6/g8 English apps** (the flagship "عبّود" course). Two devices of one child can silently drop mastered skills.
3. There is **no content review workflow at all**. Any teacher account can publish straight to students, and the 1,561+ core lessons can only be changed through git commits.
4. The `reviews/` folder mixes AI-written "teacher reviews" with no AI marking. Nothing in the repo can show that a real human teacher ever approved a lesson. §4 designs that system.
5. Operations debt: a stale `composer.lock` (85 advisories, 14 high), no CI for ~385 tests, backups kept on the same cPanel host, and a privacy policy that does not mention the visitor-tracking cookie.

---

## 1. Findings

### P0 — fix before scaling

**P0-1 Progress loss: LWW on non-engine blobs (two devices, or a stale device importing).**
- `backend/app/Support/ProgressMerge.php:25` merges only `bustan_g*_v1` blobs that have a `done` map, plus `bustan_report_v1`. The g6/g8 math app state (`g6/math/app.js:29`, `fresh()` = `{skills, mis, quizzes, sessions, points…}`) has no `done`. So `abboud_math_v1`, `bustan_g6_math_v1`, `bustan_g6_english_v1` and `bustan_g8_english_v1` fall through to `SyncController.php:234`, where the newer timestamp replaces the whole blob.
- `sync.js:259-260`: on first link, every local key is imported with `updated: Date.now()`. An old tablet that links late beats newer server progress for these keys.
- `sync.js:311`: a pull calls `P.restore(...)` and replaces the local blob with no client-side merge.
- **Effect:** a child who practises on the parent's phone and on a tablet (two devices are allowed per account, `sync.js:144`) loses `skills[*].status='mastered'`, quiz history and points from one device. Nobody is told.
- **Fix:** add a `ProgressMerge::curr()` strategy for skills (per-skill best status, max of the counters, union of `quizzes` and `sessions` by `t`, max points), and an `en()` strategy for the English blobs. On import, send the key's real last-change time, or 0 if unknown, so the server merges and never replaces. Add a server-side snapshot table (`student_progress_history`, last N versions per key) so support can restore. Today a lost blob cannot be recovered except from the daily DB dump.

**P0-2 Teachers publish to every student with no review.**
- `backend/routes/web.php:39-41` puts publish, unpublish and activate under `can:access-admin`.
- `AppServiceProvider.php:49` defines `access-admin` as `isStaff()`, which includes `role='teacher'` (`User.php:128-130`).
- `PublishController::publish` checks only structure and completeness (`PublishReadiness`). There is no reviewer, no second pair of eyes, and no "approved" state. Any teacher can also edit or trash any other author's draft (shared library, README §"كل مشرف مصرّح له").
- **Fix:** split the gates into `author-content` (teacher) and `publish-content` (admin or approved reviewer). Require a `human_approved` review by someone other than the author, bound to the document revision (§4.6).

### P1 — high

**P1-1 Vulnerable dependencies.** `composer audit` reports 85 advisories in 15 packages, 14 of them high: symfony/http-foundation, symfony/mime, symfony/http-kernel, symfony/yaml, phpseclib/phpseclib, laravel/framework (2). `backend/composer.lock` is stale. Run `composer update` with the tests, then add `composer audit` to CI.

**P1-2 No CI.** `.github/workflows/` does not exist. The repo has 119 node test files in `tests/` and 266 PHP tests, and none of them run automatically. All four node suites I ran passed (below), which shows they are cheap to run. Add one workflow: `php artisan test` + `composer audit` + `node tests/*.cjs` + `node backend/tests/authoring-builders.cjs`.

**P1-3 Backups stay on the same host.** The `db:backup` command (`backend/routes/console.php:225-232`) writes to `storage/app/private/backups/daily` with 14-day retention. If the cPanel account is lost or compromised, the DB and its backups go together. There is no restore drill. Add an off-site copy (encrypted, e.g. S3-compatible or Google Drive), plus a documented monthly test restore.

**P1-4 Privacy policy versus the tracking cookie.**
- `track.js:15-17` sets a `bk_vid` visitor cookie and localStorage id with a 400-day `max-age`.
- `track.js` (the `C=code(ft);ck('bk_src',…)` line) sets the ad-source cookie `bk_src`.
- `FunnelController` links `bk_vid` to `user_id` and `student_id` (`funnel_events` migration).
- `privacy.html:21` says only "necessary session cookies and usual server logs".
- On a children's platform this is a disclosure gap: neither attribution nor funnel tracking is "necessary". Disclose both and give a retention period, or gate them behind consent.

**P1-5 No retention or pruning of logs that hold personal data.**
- `activity_logs` stores IP (`create_management_tables.php:45`) and child names; examples: `ActivityLog::record('student.delete', $student->name)` in `HomeController.php:140` and `ManageController`.
- `funnel_events` has no pruning either.
- The only pruning in the scheduler is the backup prune.
- Add `logs:prune` (IP after 90 days, funnel rows after 13 months) and record student ids, not names.

**P1-6 Hard deletes of a child's progress.**
- `HomeController::destroyStudent` (`:136-143`) and `ManageController::destroyStudent` call `$student->delete()`, which cascades to `student_progress` (`create_management_tables.php:27`).
- Protection is a single checkbox. Recovery means restoring the whole DB.
- Use a soft delete with 30-day purge, like `archived_at`, which already exists for school students.

**P1-7 Core content cannot be edited by teachers.**
- `AuthoringValidator.php:149` and `:215` accept only grades 6 and 8.
- `published.js:8` loads extra content only on g6/g8 pages.
- The 1,561 lessons in g1–g8 live in `g*/*/content*.js` and can only be changed by a developer commit.
- So "teacher edits a lesson" is impossible today. Teachers can only add new "جديد من المعلّم" items beside a lesson. The review system in §4 must therefore work for git-tracked content first: humans review, and devs apply fixes.

**P1-8 AI reviews presented as teacher reviews.**
- `reviews/02-teacher-math.md:1` is titled "مراجعة معلّم الرياضيات". The same pattern holds in `03`–`05` and `25`–`28`.
- These are automated or agent reviews, but nothing labels them as AI.
- Anyone reading the repo would believe a mathematics teacher reviewed the content.
- Add a front-matter header (`reviewer_kind: ai`, model or agent, commit) to every file in `reviews/`, and never use "معلّم" for AI output. §4 makes this machine-enforced.

### P2 — medium / hardening

- **P2-1** Rejected keys are never re-sent. `sync.js:305` sets `base` for keys the server rejected (no entitlement). Progress made offline while a trial lapsed stays only on the device until the value changes again. Worse, a later pull can overwrite it (§1 P0-1, `sync.js:311`). Store rejected keys separately and retry them once entitlement returns.
- **P2-2** Guest progress goes to the wrong child. `sync.js:278`: guest progress is attached to the first server student that has no local profile. In a family with two children the order is arbitrary. Ask the parent which child played as guest.
- **P2-3** Personal data in localStorage on shared devices:
  - children's names, `bustan_account` (parent email and name), per-profile copies of all progress, and legacy PIN hashes (`sha256(salt:pin)` over 10,000 values, reversible instantly), see `profiles.js` header and `hash()`;
  - `kicked()` (`sync.js:144`) clears the account but not profiles or progress.
  - Add "remove this device's data" on the account page, which calls `BUSTAN_SYNC.disable()` and clears the `bustan_p_*` slots.
- **P2-4** Weak PIN storage on the server:
  - `Student::setPin` (`Student.php:27`) uses salted SHA-256 over 10⁴ values, so a DB dump reveals every PIN;
  - school PINs are also stored reversibly in `pin_enc` (`Schools.php:100`), by design for printed cards.
  - Online, the limits are 5 tries per student+IP and 40 per IP per 10 min (`SchoolController.php:74-98`). A distributed attacker using many IPs can still get through, but the damage is limited.
  - Keep the design, but rate-limit per student globally as well (for example 50 per day) and alert on bursts.
- **P2-5** `.env.production.example:26-27,60-61` commits the real cPanel DB name and user prefix and the owner's admin email. These are not secrets, but they are useful recon. Replace them with placeholders. No real secret values were found in tracked files. The scanned patterns were APP_KEY, passwords, VAPID, Google secret, PEM keys and cloud keys; the only matches were the key generator code and an `.env.example` placeholder.
- **P2-6** The setup route stays powerful while `SETUP_TOKEN` exists. `SetupController::migrate` (`:31`) has no `closedWhenInstalled()` and no throttle (`web.php:204`), so a leaked token lets anyone run migrations at any time. Auto-disable it once an admin exists, and throttle it.
- **P2-7** Shared report links (`/report/{token}`, `ReportController.php:35-55`) never expire. Add `report_expires_at` (default 30 days).
- **P2-8** There is no CSP `script-src`. `.htaccess:47` sets only frame-ancestors, base-uri and object-src. `sync.js` also monkey-patches `Element.prototype.setAttribute`, `fetch` and `Audio` globally for the media map. That is fragile, and a future XSS would have the whole origin. Plan a CSP with nonces once inline scripts are reduced.
- **P2-9** Progress storage has no per-student size cap. `SyncController` limits each value to 1 MB × 40 keys per request at 120 requests/min, and there is no total quota. One account can bloat the DB. Cap each student at about 5 MB.
- **P2-10** Trashing a published draft may not unpublish it. `WorkspaceController::changeTrash` (`:98+`) does not touch `content_publications`, so a trashed draft can stay live. Verify, then make trash also unpublish.
- **P2-11** The progress key list is hand-maintained in three places: `Ar::SYNC_KEYS` (`Ar.php:187`), `profiles.js` `PER` and `PROGRESS`. They match today (checked against the 32 active catalog entries). The server silently `continue`s on unknown keys (`SyncController.php:213`) instead of returning them as rejected, so a new subject added without updating PHP would be re-sent every 20 s and never saved. Derive all three lists from `catalog.js` and add a test.
- **P2-12** The static demo admin `admin/` is publicly reachable at `/admin/`. It is noindex and disallowed in robots, and shows demo children named after the owner's family. Block it in `.htaccess` or move it out of the web root.
- **P2-13** PHPUnit doc-comment metadata gives 54 deprecation warnings that will break on PHPUnit 12.

### Test status (actually run)
| Suite | Result |
|---|---|
| `php artisan test` (PHP 8.3.6, SQLite memory) | **266 passed, 2,395 assertions, 18 s**; 54 PHPUnit deprecation warnings |
| `composer audit` | 85 advisories / 15 packages (14 high) |
| `node backend/tests/authoring-builders.cjs` | 467 + 758 checks pass |
| `node tests/progress-sync.cjs`, `progress-save-safety.cjs` (580 checks), `profile-concurrency.cjs`, `admin-dashboard.cjs` (358) | all pass |

Gap: no test covers two devices editing `abboud_math_v1`, which is P0-1. Add one: device A masters S1-1-1, device B masters S1-1-2 offline, both sync, and the server must hold both.

---

## 2. Data model and sync (today)

Client: `profiles.js` keeps per-child slots `bustan_p_{id}__{key}` (crash journal, Web Locks; well tested). Server: `students` → `student_progress(key, value JSON text, client_updated_at)`; children are created only on the account page and linked to devices by `local_id`. `sync.js` runs every 20 s: import, then roster replace (unlinked local profiles are kept), then PUT changed keys and pull. The server merges engine blobs and uses LWW otherwise; entitlement is enforced per subject. The design is sound and never deletes local data. Gaps: P0-1, P2-1, P2-2, and no server history.

## 3. Admin and teacher tooling: what exists

| Capability | Who | State |
|---|---|---|
| Content builder (units/lessons/adventures/labs, images, math) → drafts in MySQL with revisions | admin + teacher | works, g6/g8 only |
| Quiz builder (mcq/tf/short) | admin + teacher | works, g6/g8 only |
| Publish / unpublish / rollback to a version | admin + **teacher** | works, **no review gate** |
| Question bank (samples exported from the generators, `tools/export-questions.cjs`), toggle active | admin | works, g6/g8 math |
| Media library (replace any image or audio site-wide via `site.media` map) | admin | works. This is also a content change with **no review** |
| Edit existing core lessons (1,561 in g1–g8) | developers via git | **no UI** |
| Classes, schools, homework, school quizzes | admin / school staff | works |

The workflow today is edit → save draft → publish (any staff) → live within 60–300 s, because of the cache in `PublishController::forSubject`. There is no review state, no assignment, no reviewer identity, and no comments.

---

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

Inventory found by `/home/claude/scratch-be/enum.cjs`:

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

## 5. Recommended order

P0-1 (merge + two-device test + history), then P1-1/P1-2 (deps, CI), then P0-2 + registry (§4.4–4.5), then P1-3 backups, then P1-4/P1-5 privacy, then review UI (§4.6–4.7), then a teacher "change request" path for core lessons (P1-7).
