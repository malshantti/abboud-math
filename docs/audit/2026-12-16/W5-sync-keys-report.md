# W5 (Team B): sync merge, progress keys, step 0 hotfixes, CI

Branch `claude/sync-merge-keys` (worktree `/home/claude/wt-sync-merge-keys`), 4 commits on top of origin/main 6210126c:

- c8697445 Sync: merge ui7, English, journal, mostawa and exam progress; keep history; reject unknown keys
- 2bfd4153 Step 0 hotfixes (ui7 quiz links, ui7/early progress in school stats, lesson totals, new per-student keys, G8 exam link)
- 8ce464ca sync.js: rejected keys stay pending and are retried; pulls never overwrite unsent progress (P2-1)
- e245bc9a tests: progress-keys.cjs

CI is on a separate branch, `claude/ci-tests` (worktree `/home/claude/wt-ci-tests`), with 1 commit (4ebb9baa) on origin/main.

Nothing was pushed, no PR was opened, and main was not touched. No migration or command was run against a real database or server; the backend tests use sqlite `:memory:` only. The backend `vendor/` was copied from the existing scratch checkout (same composer.lock), and `backend/.env` was generated locally. Both are gitignored and not committed. Nothing was installed over the network. Nothing here has had human review.

## 1. P0-1: server merges, history, unknown keys (c8697445)

**Why.** The sync API used last-writer-wins for ui7 math, ui7 English, mostawa and the exam. Two devices editing offline therefore lost one device's progress. Unknown keys were dropped silently.

**ProgressMerge.php**
- `curr()` merges `abboud_math_v1` and `bustan_g6_math_v1`.
  - Skills take the best status (mastered > learning > weak > untested).
  - These take the max: att, cor, best, time, run, lastAt, points, hearts and the other counters.
  - `unlocked` is OR-ed.
  - The newer `lastDay` wins for the streak; on the same day the larger streak wins.
  - These are unioned: quizzes, ach, review, labs and games maps.
  - mis and daily are merged field by field.
- `en()` merges the two ui7 English keys.
  - units: per-field max of prac, quiz and speak. `quiz.last` comes from the side with more attempts.
  - skills: max of n/ok.
  - wrong: deduplicated by (u,s), newest kept, 40 at most.
  - log: multiset union, 300 at most.
  - xp, min and the streak are merged the same way as in `curr()`.
- `journal()` follows the shared contract exactly.
  - days: union, with a max per (date, device) field and a union of the subject sets.
  - events: union, deduplicated by (t,dev,type,subject,lesson), newest 300 kept.
  - last: the one with the larger t.
  - The whole blob is never last-writer-wins.
- mostawa: history is unioned and deduplicated, last 10 kept.
- exam result (`g8exam:u1u2:v1:last`): the later `date` wins.
- Empty JSON objects stay `{}`. They are not turned into `[]`.

**SyncController.php**
- Keys outside `Ar::SYNC_KEYS` are rejected and listed in `rejected` (P2-11). This joins the existing rejections of `bustan_grade` and of keys the student is not entitled to.
- Before any merged update, or any replace that changes the value, the old row is copied to `student_progress_history`.

**History table**
- New model `StudentProgressHistory`. It keeps the last 10 rows per student and key, and rows are deleted with the student (cascade).
- New migration `2026_12_16_100000_create_student_progress_history.php`. It has a `hasTable` guard. **Running it in production needs the owner's go-ahead (`php artisan migrate`); it has not been run anywhere real.**

**Keys.** `Ar::SYNC_KEYS` gains `bk_mostawa_v1`, `g8exam:u1u2:v1:last` and `bustan_journal_v1`.

**Tests.** New `ProgressMergeTest` with 7 tests:
- two devices edit `abboud_math_v1` and g6 math offline;
- `{}` survives;
- English merge;
- journal contract, including the 300-event cap;
- mostawa and exam;
- unknown keys are rejected;
- history keeps 10 rows, writes a merge snapshot, and is deleted with the student.

`SyncApiTest` was changed in one place: it now expects `['bustan_grade','evil_key']` in `rejected`. This is the intended P2-11 change.

## 2. Step 0 hotfixes (2bfd4153)

**SchoolTasks: ui7 routes**
- A unit-test item `T:Ux` now opens `#/quiz/Ux` in g6/g8 math and `#/q/Ux` in g6/g8 English. Before, it opened `#/test/`, which does not exist in ui7 apps.
- g8 math lessons open `#/lesson/<id>`.
- English homework items such as `U3L1` fall back to the unit's progress (`U3`).

**SchoolStats and Ar: reading each engine family's progress**
- New `Ar::lessonsDone()` and `Ar::doneItems()` read:
  - ui7 math `skills{}` (mastered; a unit's `best` counts as `T:Ux`);
  - ui7 English `units{}` (quiz best ≥ 80, or practice accuracy for a lesson item);
  - early g1/g2 `completed{}` (foundation lessons excluded);
  - engine/Arabic `done{}` (with `T:`, `lab:`, `adv:`, `b:` and `std:` excluded from lesson counts).
- `SchoolStats` uses these, plus `SchoolStats::total(code)`. The old partial `TOTALS` constant is gone.
- Before this change, g6/g8 math and English homework never showed as done.

**LESSON_TOTALS**
- `Ar::LESSON_TOTALS` now covers all 32 active subjects.
- The counts come from the real subject data via the new `tools/lesson-totals.cjs` (`node tools/lesson-totals.cjs` prints the PHP line).
- The new `tests/lesson-totals.cjs` fails if Ar.php drifts from those counts. The existing `tests/admin-lesson-totals.cjs` still passes; g6 and g8 math are 59 each, unchanged.

**New per-student keys (profiles.js)**
- `bk_mostawa_v1`, `g8exam:u1u2:v1:last` and `bustan_journal_v1` are added to `PER` and `PROGRESS`.
- `PER` is the list `sync.js` syncs, so they now also sync.
- The in-progress exam key `g8exam:u1u2:v1` and the device id `bustan_device_v1` stay device-local on purpose. The exam page removes the in-progress key when an exam ends, and syncing it would bring it back.
- To avoid losing data that already sits on devices, profiles.js adds a small `ADOPT` rule. When nobody is logged in and a student logs in, the student takes over a value already on the device for these three keys, but only if the student's own copy is empty. When a profile is already logged in, the existing stash moves the value into that profile.
- `tests/progress-save-safety.cjs` has the new expected PER list. New `tests/profile-new-keys.cjs` (17 checks) covers the swap, the adoption, and the keys that stay device-local.

**G8 exam link.** Units 1 and 2 of g8 math (`g8/math/zaytoun.js`, the unit page) get a second card under the unit test that opens `../../exam-g8-math/`. Its text is Arabic: «امتحان الوحدتين الأولى والثانية», 24 questions out of 50 marks. The exam covers exactly those two units, which is why the card is there. Before this, the exam was not linked from anywhere in the app.

**Cache (token sk1)**
- profiles.js is loaded by all 32 subjects, and sync.js is loaded through it with the same `?v`.
- In every subject, the `../../profiles.js?v=` reference is now `em1sk1` in both `index.html` and the `sw.js` `F` list, and `-sk1` is appended to every subject's `V`.
- g8/math also has `zaytoun.js?v=39p1ux1sk1`.
- Root: `login.html` (`profiles.js?v=em1sk1`), `index.html` (`sync.js?v=em1sk1`), root `sw.js` (`F`: `profiles.js?v=em1sk1` and `sync.js?v=em1sk1`; `V += -sk1`).
- `login.js` (the `freshSync` fetch of `sync.js?v=em1`, with `no-store`) and `welcome.js` (`profiles.js?v=20261029g457ar`) were left alone. The root service worker serves `.js` network-first, so they still get the current file.
- `tests/sw-versions.cjs` and `tests/cache-updates.cjs` pass.
- `tests/engine-pilot.cjs` (another team's) checked that `V` *ends* with the pilot token. That breaks as soon as any later token is appended under the cache convention. Its three regexes now accept trailing `-token`s. Nothing else in it changed.

## 3. P2-1 in sync.js (8ce464ca)

**Why.** Before, a key the server rejected was marked as synced (its base hash was set). So it was never sent again when the plan came back, and a later pull could overwrite unsent local progress with an older server value.

**What changed**
- A rejected key is recorded in `st.rej[local][key] = [hash, plan signature, time]` and left pending. Its base is not set.
- It is not re-sent every 20 seconds. It is sent again when:
  - the plan (`session.access`) changes;
  - the value changes;
  - or an hour has passed.
- A pull replaces a local key only in two cases:
  - the key was sent and accepted in this round (the server returned its merged value);
  - the key has no unsent local change, and the server copy is newer.
- `st.rej` is cleaned up when a student is unlinked.

**Tests**
- New `tests/sync-rejected-retry.cjs` covers:
  - the key is pending and not re-sent in a loop;
  - a newer server value from another device does not overwrite the unsent local value;
  - a changed value is tried again;
  - the key is re-sent when the plan returns and is then cleared;
  - it is retried after an hour.
- The test fails on the old sync.js.
- The existing `tests/progress-sync.cjs` ("rejected key not re-sent") still passes.

## 4. Key-list agreement test (e245bc9a)

New `tests/progress-keys.cjs`, 175 checks. It works out:
- the progress key of every active subject in `catalog.js`;
- `PER` (from the evaluated profiles.js) and `PROGRESS`;
- `Ar::SYNC_KEYS`.

It fails unless all of these hold:
- SYNC_KEYS equals PER as a set;
- PROGRESS is a subset of PER;
- every catalog key is in PER, PROGRESS, SYNC_KEYS and LESSON_TOTALS;
- the three new keys are in all three lists;
- the device id and the in-progress exam are not in PER.

Removing a key from Ar.php by hand made it fail as expected.

## 5. CI (branch `claude/ci-tests`, 4ebb9baa)

`.github/workflows/tests.yml`:
- **When it runs:** on `pull_request`, and on `push` to every branch except `main`.
- **Access:** `permissions: contents: read`, checkout with `persist-credentials: false`. No secrets and no deploy steps.
- **Node job:**
  - checkout with `fetch-depth: 0`, Node 22;
  - runs every `tests/*.cjs` with `CACHE_BASE_REF=origin/<PR base>`, or `origin/main` on a branch push;
  - the base ref is passed through an env var, not put inline in the script;
  - prints each failing file's output and fails if any file fails.
- **Backend job:**
  - PHP 8.2 (production's version) with pdo_sqlite;
  - `composer install` from the lockfile;
  - `cp .env.example .env`, `key:generate`, then `php artisan test`. phpunit.xml already forces sqlite `:memory:`.

**Checks run**
- The YAML parses with PyYAML (keys: on/pull_request/push, permissions, jobs node/backend).
- actionlint is not installed, so the workflow was not linted.
- The node job's script was run locally on origin/main: 112 files, 0 failed.
- The backend job was not run in GitHub Actions; that needs a push, which was not allowed.

## 6. Test results

- **Backend (`php artisan test`):**
  - before: 266 passed (2395 assertions), 54 warnings;
  - after step 1: 273 passed (2483);
  - final: **277 passed (2541 assertions)**, 54 warnings (the same warnings as at baseline).
- **Node (`for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f ...`):**
  - before: 112 files, all pass;
  - final: **116 files, 0 failed**.
  - New files: lesson-totals, profile-new-keys, sync-rejected-retry, progress-keys.

## 7. Not done, open points

- **Production migration.** The `student_progress_history` migration must be run on deploy (`php artisan migrate`). That needs the owner's yes and was not done.
- **Keys wrongly marked as synced before this change.** Devices running the old sync.js may already have a rejected key marked as synced. Those keys are sent again only when they next change locally. A one-time forced resend was not added: it would stamp old local values with "now" and could beat newer server values for last-writer-wins keys.
- **g6 Arabic homework ids.** The question bank uses lesson ids like `P1U1L1`, while the app records sections like `P1U1:read`. Homework on g6/g8 Arabic lessons still can't show as done. This needs a mapping decision (lesson to sections) and was left out.
- **Import timestamps.** The first-import path (`students/{id}/import`) still stamps every item with "now". For last-writer-wins keys, an old device importing late can therefore beat newer data. This is unchanged and noted only.
- **In-progress exam is shared.** The in-progress exam (`g8exam:u1u2:v1`) is still device-wide, so a second child on the same device could resume someone else's unfinished exam. Making it per student means changing exam-g8-math, which was out of scope.
- **ui7 math lesson items.** In `SchoolStats`, a ui7 math lesson counts as done for homework only when mastered (status `mastered`). `learning` shows as not yet done.

## 8. Risks

- **First login with no owner.** The `ADOPT` rule means the first student to log in, on a device with nobody logged in, takes the device's existing placement result, exam result and journal. On a shared device that may be the wrong child. Before this change those values were shared by every profile on the device.
- **Whole-site cache bump.** profiles.js and sync.js changed, so every subject cache is renewed: one full re-download per device.
- **Merges vs. future fields.** The server merges assume the current blob shapes. A new field nobody knows about is merged by `maxDeep`: numbers take the max, booleans are OR-ed, other values keep the newer side. A future field that must be able to decrease (for example "hearts left" type counters) would need its own rule.
- **Pilot test edited.** `tests/engine-pilot.cjs` belongs to the team migrating g4/g5/g7. Its version regex was loosened as described in section 2, and that team should know.

## 9. g4/g5/g7 files touched (cache bumps only; will need a rebase)

The only change in each is `profiles.js?v=em1` → `em1sk1`, plus `V += '-sk1'` in sw.js:

- g4/arabic/index.html, g4/arabic/sw.js
- g4/english/index.html, g4/english/sw.js
- g4/math/index.html, g4/math/sw.js
- g4/science/index.html, g4/science/sw.js
- g5/arabic/index.html, g5/arabic/sw.js
- g5/english/index.html, g5/english/sw.js
- g5/math/index.html, g5/math/sw.js
- g5/science/index.html, g5/science/sw.js
- g7/arabic/index.html, g7/arabic/sw.js
- g7/english/index.html, g7/english/sw.js
- g7/math/index.html, g7/math/sw.js
- g7/science/index.html, g7/science/sw.js

Also `tests/engine-pilot.cjs` (regex only). Nothing in `assets/engine/*` was edited.

## 10. All files changed on claude/sync-merge-keys

- **Backend:**
  - app/Http/Controllers/Api/SyncController.php
  - app/Models/Student.php
  - app/Models/StudentProgressHistory.php (new)
  - app/Support/Ar.php
  - app/Support/ProgressMerge.php
  - app/Support/SchoolStats.php
  - app/Support/SchoolTasks.php
  - database/migrations/2026_12_16_100000_create_student_progress_history.php (new)
  - tests/Feature/ProgressMergeTest.php (new)
  - tests/Feature/SchoolProgressFamiliesTest.php (new)
  - tests/Feature/SyncApiTest.php
  - tests/Unit/SchoolTasksLinkTest.php
- **Site:**
  - profiles.js, sync.js
  - g8/math/zaytoun.js
  - index.html, login.html, sw.js
  - 32 × `g*/*/index.html` and `g*/*/sw.js` (cache only)
- **Tools and tests:**
  - tools/lesson-totals.cjs (new)
  - tests/lesson-totals.cjs (new)
  - tests/profile-new-keys.cjs (new)
  - tests/sync-rejected-retry.cjs (new)
  - tests/progress-keys.cjs (new)
  - tests/progress-save-safety.cjs
  - tests/engine-pilot.cjs

On claude/ci-tests: `.github/workflows/tests.yml` (new).

---

# Round 2 (fixes for R5-review-sync-keys.md)

Commits on `claude/sync-merge-keys` (local only, not pushed): `da98102e` (backend), `60af2c3c` (ui7 apps and cache), `2d415839` (sync.js, profiles.js, node tests), `652100d3` (lesson-totals asserts). On `claude/ci-tests`: `b3d5d18b`.

## Findings

**P0-1 (completed reviews and corrected mistakes come back).** Fixed.
- ui7 math: every review entry now carries a change time `t` (set by `addReview` and `reviewResult`). When a review is finished, the app also writes `rgone{id: ms}` (a tombstone).
- ui7 English: when a mistake is corrected in review mode, the app writes `wfix{"unit|skill": ms}`.
- `ProgressMerge::queue()` merges per entry:
  - When an id is on both sides, the larger `t` wins; an entry without `t` falls back to the newer side.
  - When an id is on one side only, it is kept if it has `t` or comes from the newer side.
  - Any entry with a tombstone `>= t` is dropped.
  - Tombstones merge by max.
  - English `wrong` stays capped at the last 40, sorted by `t`.
- Mastered skills, quizzes and placement are still union/max, so old clients never lose mastered progress.
- Tests:
  - `tests/Feature/ProgressSyncSafetyTest.php`: one device finishes a review and it stays finished, including against a stale device; a wrong answer resets the box; two devices adding and finishing both survive; a corrected English mistake stays corrected.
  - `tests/Unit/ProgressMergePropertyTest.php`: a port of the reviewer's random-history harness, 4 seeds × 150 three-device histories. New-format data: idempotent, commutative, associative, mastered lost, quizzes lost, zombie reviews, lost reviews and convergence are all 0 failures.
  - `tests/ui7-merge-markers.cjs` (18 checks) runs the real `addReview`, `reviewResult` and `stampEpoch` code.
- Reviewer's `prop.php`, run unchanged against the new merge:
  - idempotent, commutative, associative, mastered lost and quizzes lost: all 0.
  - Zombie review counts are unchanged (7/11/12/19), because that harness writes old-format entries with no `t` and no tombstones. Without a marker the server cannot tell a deletion from an entry it has not seen yet.
  - Convergence: 190–206 of 300 runs fail to converge, against 0 before. The harness re-uploads an unchanged stale copy as "newer" every round, and old-format entries are decided by the newer side. The real sync.js uploads a key only when it changed, and with that upload rule the old-format part of the PHPUnit port converges (0 failures).
- **Transition limits (documented, not fixable on the server):**
  - An entry deleted by an *old* app version (no `t`, no tombstone) can still come back from another device until both devices run the new app.
  - An old client re-adding an item after a newer tombstone is dropped. It is re-added the next time the child gets it wrong on a new client.

**P0-2 (reading check and exam result synced against the on-device promise).** Fixed as the lead decided.
- `bk_mostawa_v1` and `g8exam:u1u2:v1:last` were removed from `PER`, `PROGRESS`, `SYNC_KEYS`, `Ar::SYNC_KEYS` and `ADOPT`, and their merge code was deleted. They stay device-wide as before.
- `ADOPT` is now only `bustan_journal_v1`.
- The server now rejects both keys; `test_reading_check_and_exam_result_stay_on_the_device` covers this, and `tests/profile-new-keys.cjs` and `tests/progress-keys.cjs` assert it.
- **Owner decision:** syncing these two keys needs the owner's yes, for these privacy reasons:
  - the reading check stores free-text child names;
  - the pages promise «يبقى الاسم على هذا الجهاز فقط», and `privacy.html` says the same;
  - on a shared phone, one child's account would receive siblings' or neighbours' names and results.
  - If the owner wants them synced, first change the wording and `privacy.html`, strip `name` before syncing, and store only entries made while a profile was active.

**P1-1 (additive counters keep the max, not the sum).** Not fixed; documented as a known limitation.
- A per-device scheme such as `pts{dev:n}` is not backward compatible here. Old app versions read and write a plain number, and every app screen reads `S.points`, `S.time` and so on directly. It would need a migration of every ui7 blob plus changes to all display code, which is outside this round's limits.
- The ProgressMerge docblock now says counters (points, time, xp, minutes, att/cor, streak) take the max across devices and are not additive.
- The test assertion (`180`) is now labelled as a known limitation, not as correct behaviour.
- No progress *state* (mastery, quizzes, units) is lost; only totals undercount when two devices play offline.

**P1-2 (parent's «مسح كل التقدّم» undone by sync).** Fixed.
- Reset and backup restore stamp `S.epoch = Date.now()`. `fresh()` does not stamp it, so a new blank profile cannot wipe server data.
- When the two sides of a ui7 math blob have different epochs, the larger epoch replaces the other side whole. A missing epoch counts as 0, so old blobs still merge normally.
- The server takes a forced history snapshot (reason `reset`) before replacing.
- Test `parent reset sticks` covers this: after a reset, a stale device's mastered skills do not return, and later progress merges normally.
- The reset warning now says it clears the family account too: «يحذف تقدّم «…» وحده في هذه المادة، على هذا الجهاز وفي حساب العائلة إن كان متزامنًا، ولا يمكن التراجع. احفظ نسخة احتياطية أولًا.»
- Redoing the placement test still cannot lower a mastered status. This is deliberate: "never lose mastered progress" was the lead's rule, and quiz mastery sets no `att` or `lastAt` that could order it.
- Remaining risk: a second tab still open with the old in-memory state can re-save after a reset; its epoch is older, so that session's progress since the reset loses.

**P1-3 (history table as a hard dependency).** Fixed.
- `StudentProgressHistory::available()` caches `Schema::hasTable`, remembering only a positive answer (Cache key `progress_history_table` for 600 s, plus a static memo).
- `snapshot()` runs inside a savepoint (nested `DB::transaction`) and catches `Throwable` with `Log::warning`, so history can never fail a save.
- Test `sync works without the history table` drops the table and syncs. On the old code it fails with a 500 "no such table".
- The migration's docblock says to run it before or with the deploy.

**P1-4 (history covers only minutes).** Fixed.
- At most one snapshot per student+key per hour (`EVERY_MINUTES=60`), plus a forced one before a reset, keeping the last 10 (`KEEP`).
- `bustan_last`, `en_rate`, `en_sfx`, `en_zay`, `abboud_coach_cfg` and `bustan_student_name` are skipped.
- Test `test_history_keeps_the_last_ten_versions_at_most_hourly` uses `travel()`.
- The LWW `replace` path is throttled like the rest. A forced snapshot is taken only for resets, as the brief specified.

**P1-5 (PER bigger than the 40-item cap).** Fixed both ways.
- PER is back to 41 keys after P0-2.
- `SyncController::MAX_ITEMS = 40` is a documented public constant used by the validator, unchanged from production, so the new client works against the current production server.
- sync.js sends in batches of `SYNC_BATCH = 40`, for both the import and the regular PUT, and aggregates rejected keys across batches.
- Tests:
  - `MAX_ITEMS is 40`: 41 items get 422, 40 are accepted.
  - `tests/progress-keys.cjs` asserts `SYNC_BATCH <= MAX_ITEMS`.
  - `tests/sync-batches-and-drops.cjs` patches the batch size to 7 and checks the batching.

**P1-6 (new site against old backend PUTs every 20 s).** Fixed on the client, and the deploy order is documented.
- sync.js now treats a key that was sent, not refused and not returned like a rejection, with the existing hourly back-off.
- Test: an old server that drops the journal gets it once, then not again within the hour.
- **Owner/deploy note:** deploy the backend and run the migration before the site merges. Until then ui7 progress stays last-writer-wins, as today.

**P1-7 (silently dropped keys let the server copy overwrite local progress).** Fixed.
- The server now adds these to `$rejected`: non-array items, non-string values, values over `MAX_VALUE` (1,000,000 bytes) and `updated <= 0`. The stored copy is unchanged.
- sync.js checks the byte size (TextEncoder) before sending. An oversize value is marked rejected locally and never sent, so the older server copy is never pulled over it.
- Tests: the PHP `oversize, non-string, updated=0` test; and the node test where a 16,000-quiz value over 1 MB is not sent and not overwritten.

## P2

| Finding | What was done |
|---|---|
| 1. `run` takes the max | Fixed. `run` comes from the side with the larger `(att, run)` pair. In the app every run reset comes with `att++`, so the side that saw the wrong answer wins. Tested in `a wrong answer resets the box`. |
| 2. Journal tie order | Fixed. `ksort` by the dedup key before a stable sort by `t`. Tested (`journal tie order`). |
| 3. Empty `down()` | Fixed: `Schema::dropIfExists('student_progress_history')`. |
| 4. Homework done after one practice answer | Fixed. The EN practice fallback needs `n >= 5`, and the SchoolTasks unit fallback applies only to `g6-english` and `g8-english`. Asserts added in `SchoolProgressFamiliesTest`. |
| 5. Untested heuristics in lessonsDone | Partly fixed (`652100d3`). The test asserts every early-grade foundation id contains "found" and no curriculum id does. The tool now throws if the `l.review=/تمارين عامة/` rule changes (checked: it throws on a modified copy). Not done: the double count for a `mergedInto` lesson done under both ids. That needs app-side data to detect and is capped by `min()`. |
| 6. Report wrong about hearts | Correction to §1: `hearts` and `hLost` are taken from the **newer side**, not the max. That is the intended behaviour. |
| 7. CI | Fixed on `claude/ci-tests`; see below. |
| 8. G8 exam card | Text fixed: «امتحان تجريبي» / «بعد إنهاء الوحدتين: 24 سؤالًا، والعلامة الكاملة 50، مع تصحيح فوري وشرح لكل سؤال.», with light tashkeel. The card now shows only on the U2 page. Not done: offline scope (the exam has its own page and service worker, and adding it to the g8 math SW scope is an engine/cache change outside this round) and a visual check at 360px (no browser check was run). |
| 9. Mixed versions during upgrade | Not changed. It lasts only until the SW update. After P0-2 the only moved key is the journal, which is per student and harmless to re-attribute for one session. |
| 10. No restore path | Not done in this round (new admin UI). History rows hold the full value, reason and time, so a restore is one SQL update. Suggest an artisan command as a follow-up. |

## CI branch (`claude/ci-tests`, `b3d5d18b`)
- Actions pinned to commit SHAs:
  - `actions/checkout@11d5960a326750d5838078e36cf38b85af677262` (v4.4.0)
  - `actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020` (v4.4.0)
  - `shivammathur/setup-php@eb7c497e18156a6bbabfef1d3a82760b9eda3962` (2.40.0, the v2 line)
- Triggers stay `pull_request` plus `push` to non-main. The concurrency group `${{ github.workflow }}-${{ github.head_ref || github.ref_name }}` is shared by both events for the same branch. With `cancel-in-progress`, only one run finishes, and the other shows as cancelled.
- `npm i --no-save --no-audit --no-fund --ignore-scripts jsdom@31.3.0` runs inside the workflow. The repo has no package.json. jsdom 31.3.0 needs node ≥ 22.22.2, which setup-node `22` resolves to. With it, the DOM part of `report-log.cjs` runs (40 checks pass locally). Playwright is still not installed, so the e2e part of `g8-math-exam.cjs` still skips.
- Added a `node backend/tests/authoring-builders.cjs` step.
- Added `composer audit --locked --no-interaction` with `continue-on-error: true`. Locally it reports 85 advisories in 15 packages:
  - High: laravel/framework 2, phpseclib 3, symfony/http-foundation 3, symfony/http-kernel 2, symfony/mime 3, symfony/yaml 1.
  - The rest are medium or low, in guzzle, psr7, commonmark, carbon, pint, phpdotenv and other symfony packages.
  - Upgrading the dependencies is an owner decision and was not done here.
- Simulated in `/tmp/r5-ci`: the node step gave 112 files and 0 failures; report-log with jsdom passed; authoring-builders passed. The YAML parses.

## Tests (round 2)
- **Backend** (`php artisan test`): 288 passed, 2611 assertions, before 277. The 54 warnings are the existing doc-comment data-provider deprecations in `AnswerNormalizerTest`.
- **Node** (`for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f ...`): 118 files, 0 failed, with jsdom on NODE_PATH. `cache-updates` and `sw-versions` pass.
- **Fail-before checks:**
  - With the new tests on the old backend code, 14 tests fail, including the 500 in the missing-table test.
  - The new node tests fail on the old sync.js, profiles.js and app.js copies: `sync-batches-and-drops` (all 3 parts), `progress-keys`, `profile-new-keys` and `ui7-merge-markers`.

## Cache
- No new tokens.
- g6/g8 math and english `index.html` and `sw.js`: `app.js?v=cnt2` became `cnt2sk1`. The `V` of those subjects already ends in `-sk1`.
- `zaytoun.js` is already `?v=39p1ux1sk1` in both `index.html` and `F`.
- `profiles.js` and `sync.js` keep `em1sk1`; sync.js is loaded through profiles.js with the same `?v`.
- **g4/g5/g7 files touched in round 2: none.** The round-1 list in §9 still applies.

## Files changed in round 2
- **Backend:**
  - app/Support/ProgressMerge.php, Ar.php, SchoolTasks.php
  - app/Http/Controllers/Api/SyncController.php
  - app/Models/StudentProgressHistory.php
  - the history migration
  - tests: Feature/ProgressMergeTest.php, Feature/SchoolProgressFamiliesTest.php, Feature/ProgressSyncSafetyTest.php (new), Unit/ProgressMergePropertyTest.php (new)
- **Site:**
  - profiles.js, sync.js
  - g6/math, g8/math, g6/english, g8/english: app.js, index.html, sw.js
  - g8/math/zaytoun.js
- **Tools and tests:**
  - tools/lesson-totals.cjs
  - tests/lesson-totals.cjs, progress-keys.cjs, profile-new-keys.cjs, progress-save-safety.cjs
  - tests/sync-batches-and-drops.cjs (new), tests/ui7-merge-markers.cjs (new)
- **CI:** .github/workflows/tests.yml

## Needs the owner's yes
1. Whether to sync the reading check and exam result at all (P0-2; the privacy reasons are above).
2. Deploy order: backend and the `student_progress_history` migration first, then the site. History is best-effort, but the merge fixes are server-side.
3. The reset text now says it also clears the family account copy, which is a behaviour change parents will see.
4. Dependency upgrades for the `composer audit` advisories.

## Known limitations left
- Counters are max, not sum (P1-1).
- Old-format review entries can still come back during the transition (P0-1 transition limits).
- A stale open tab can lose its session's progress after a reset.
- The exam page is offline only through its own SW.
- There is no restore command.

## Round 3 (R7 N1, plus N3 and the pruned reset rows) — commit `46ce4143`

### Correction to round 2
The round-2 report said "real sync.js never sends" stale copies. That is wrong, as R7 showed. A ui7 app loads `S` once, and a pull only writes localStorage. The app's next `save()` writes its in-memory copy back, and sync.js uploads it stamped with the current time, so it counts as newer. This matters for resets: an open page on another device keeps sending its pre-reset copy (see "Known limitations").

### What N1 was
- A backup restore stamped `epoch = now` on every profile in the file. The server then replaced the account copy whole, which wiped newer progress from other devices. Until it was reloaded, each other device's open page had all its later work discarded.
- A first link (import) of a device that had used «مسح» while unlinked also replaced the account copy.
- The only safety net, the `reason=reset` history row, was pruned after 10 hourly versions.

### Design chosen
Rule: an accident must never wipe newer progress; a deliberate «مسح» still sticks.

1. **Only «مسح» writes a new epoch** (g6/g8 `math/app.js`).
   - `stampEpoch` is replaced by `carryEpoch(d,P)`. A restored blob keeps the larger of the file's own epoch and the epoch this device already holds for that profile and key. It never gets `Date.now()`. With neither, it has no epoch. The server therefore merges a restore with the account copy.
   - Restoring after a mistaken «مسح» still works: the device already holds that reset's epoch, so the restore merges with the reset copy and brings the old progress back.
   - The old single-student file path does the same. The reset (`#rst`) is now the only `epoch=Date.now()` in each file (the test checks this).
2. **Server: a newer epoch replaces the stored copy whole only while fresh, and never on import** (`ProgressMerge::merge/resets`, new `RESET_GRACE_MS = 600_000`).
   - On PUT, the reset wins if `epoch + 10 min >= client_updated_at` of the stored row.
   - Otherwise, and always on `/import`, the two blobs are merged as usual and the **stored** epoch is kept. A stale epoch therefore never reaches the server copy, and other devices' uploads keep merging.
   - An upload with a **smaller** epoch than the stored one is still discarded whole, so a deliberate reset cannot be undone by a device that has not seen it. This is unchanged.
   - Why 10 minutes: it covers the 20-second rounds, short offline gaps and small clock differences. In the usual race, the tablet syncs a few seconds before the phone's reset arrives; the reset still sticks (tested).
   - A reset that arrives later than that, after another device has played, is merged. The parent sees the progress again and can repeat «مسح» while online, and then it sticks (tested). A declined reset is recoverable; wiped progress is not.
3. **sync.js import** now takes the server's merged copy at once, through `P.restore(..., {sync:true})`, and sets `base`.
   - Before this, the local copy stayed pending and was re-sent by PUT in the same round. With a fresh local epoch, that PUT could replace the account copy.
   - Refused keys and `bustan_grade` are not pulled.
4. **History** (`StudentProgressHistory::snapshot`):
   - `reason=reset` rows are no longer pruned by ordinary versions. They have their own cap, `KEEP_RESETS = 10` per student and key. Each reset needs the child's name typed; the cap only bounds abuse.
   - Ordinary versions keep `KEEP = 10`, at most one an hour.
5. **Wording (N3).** These now say what the code does:
   - the docblocks of `StudentProgressHistory` ("KEEP hours of active play; days only for a child who plays about an hour a day"), `SyncController` and `ProgressMerge`;
   - the migration comment, and the reason column note, which now includes `reset`.

### Files (round 3)
- backend/app/Support/ProgressMerge.php
- backend/app/Http/Controllers/Api/SyncController.php
- backend/app/Models/StudentProgressHistory.php
- backend/database/migrations/2026_12_16_100000_create_student_progress_history.php (comments only)
- backend/tests/Feature/ProgressResetSafetyTest.php (new)
- sync.js
- g6/math/app.js, g8/math/app.js
- tests/ui7-merge-markers.cjs
- tests/sync-import-merged.cjs (new)

### Cache
- No new tokens.
- g6/g8 math `app.js` stays `?v=cnt2sk1`. `V` already ends in `-sk1`, so `index.html`, `V` and `F` are unchanged and consistent.
- `sync.js` and `profiles.js` stay `em1sk1`.
- `cache-updates` and `sw-versions` pass.
- **g4/g5/g7 files touched: none.**

### Tests
- **Backend.** Run in `/tmp/r5-scratch` with the worktree's backend copied in: **296 passed, 2793 assertions**. Before: 288 passed. The 54 warnings are the same doc-comment ones as before.
  - New `ProgressResetSafetyTest`, 8 tests, ported from R7VerifyTest with real millisecond times:
    - a restored backup merges, and the tablet's later quiz is kept;
    - a backup carrying an old epoch is merged, and the stale epoch is not stored;
    - an import never resets the account copy, even for a reset made one minute earlier;
    - a late reset is merged, and a repeated online reset sticks;
    - a fresh reset sticks when the tablet synced 30 s before it, and the tablet's next upload is discarded;
    - the pre-reset copy survives 30 hours of play;
    - reset copies are capped separately;
    - history is hourly and capped (R7 scenario, unchanged behaviour).
  - With the old `ProgressMerge`, `SyncController` and `StudentProgressHistory`: 6 of the 8 fail. The first restore test and the hourly-history test pass both before and after; they guard against regressions.
  - Run unchanged on the new code, the original `R7VerifyTest.php` gives 2 passed and 2 failed:
    - The import test and the pruned-reset test now fail, as intended.
    - The stale-restore test still passes. It uploads the epoch the old client stamped (`epoch=6000`, one second after the row's change time), and the client no longer writes that epoch.
- **Node.** `for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f ...`: **119 files, 0 failed**.
  - `sync-import-merged.cjs` (6 checks) fails on the previous sync.js: it sees one PUT carrying the fresh local epoch after the import, and that PUT wipes the account copy on a replace-on-PUT server.
  - `ui7-merge-markers.cjs` (30 checks) fails on the previous app.js, which has no `carryEpoch`.

### Known limitations left
- **N2 is not fixed.** After a fresh reset on another device, an open ui7 page keeps its pre-reset `S`. Its uploads are discarded until it is reloaded, so the child's work in that tab since the reset is lost. The fix would be to reload `S` on `bustan:progress-restored` with a different epoch. That is not done here, because reloading mid-activity needs app-side care.
- **Accepted trade-off.** A reset that arrives within 10 minutes still wipes whatever another device did in those minutes.
- **Clock skew.** A device whose clock is more than about 10 minutes slow may see its resets merged while another device is active. The parent must repeat the reset. Related to N4.
- **First link of a profile whose server copy holds a newer reset.** The server copy still wins whole, so local progress from before that reset, not yet sent, is dropped. This is unchanged and rare: import runs only for the device that created the profile, or after a different account signed in on it.
- **Restore text.** The confirm text («ستُستعاد نسخة فيها N من ملفات الطلاب. متابعة؟») is unchanged. A restore no longer overwrites the account copy, so the text is no longer misleading.
- **Reset text.** It still says «وفي حساب العائلة إن كان متزامنًا». A reset that reaches the server more than 10 minutes late, after other play, does not clear the account copy.
- **Not done** (outside this brief):
  - a server-side clamp of a future `epoch` from a device whose clock is fast;
  - N4 to N8.

### Scratch
- `/tmp/r5-scratch` was restored to its clean checkout after the run.
- `/tmp/r4-scratch`, `/tmp/r6-scratch` and `/tmp/r8-scratch` were deleted, as allowed. No other files were created in /tmp.
