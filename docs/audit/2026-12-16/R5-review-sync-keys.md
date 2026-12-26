# R5 review: claude/sync-merge-keys (4 commits) and claude/ci-tests (1 commit)

Reviewer: independent (did not write this code). Read-only on both worktrees. All experiments ran in isolated clones (`/tmp/r5-scratch` at e245bc9a, `/tmp/r5-ci` at 4ebb9baa, each with `origin/main` = 6210126c). Scripts are in `/tmp/r5-tools`. The only database used was a throwaway sqlite file in `/tmp/r5-tools`.

## What I ran

| Check | Result |
|---|---|
| Node suite, branch, `CACHE_BASE_REF=origin/main` (with the sandbox's global NODE_PATH) | 116 files, 0 failed |
| Node suite, branch, without NODE_PATH (as CI sees it: jsdom and playwright missing, so those parts skip) | 116 files, 0 failed |
| CI node step, run verbatim from tests.yml on the ci-tests clone without NODE_PATH | 112 files, 0 failed |
| `php artisan test` (PHP 8.3.6, sqlite :memory:, vendor copied from the worktree) | **277 passed, 2541 assertions**, 54 warnings (matches the author) |
| `migrate` then `migrate:reset` on a throwaway sqlite file | migrate OK; reset leaves `student_progress_history` behind (empty `down()`) |
| Property checks on `ProgressMerge` for `abboud_math_v1` (`/tmp/r5-tools/prop.php`, 4 seeds × 300 random three-device histories) | idempotent 0 failures; commutative 0; associative 0; mastered skills lost 0; quizzes lost 0; server and two devices converge 0 failures. **Points lost in ~45% of histories. Deleted review items come back** |
| Single-device semantics (`/tmp/r5-tools/single.php`, `en.php`) | see P0-1 and P1-2 |
| End-to-end LESSON_TOTALS: a blob with every lesson id from `tools/lesson-totals.cjs` marked done gives `Ar::lessonsDone == total` for all 32 keys (`/tmp/r5-tools/totals.php`) | 32/32 agree |
| Journal merge, 300 random pairs | idempotent; 33/300 differ only in the order of events with equal `t` (P2-2) |

The merges themselves are well built. They are idempotent, commutative and associative on realistic data, they never drop a mastered skill or a quiz, and they converge. The problems are in what "union and max" means for fields the apps are allowed to shrink, in privacy, and in deployment.

---

## P0: must fix before merge

### P0-1 Completed reviews and corrected mistakes come back on a single device (ui7 math and ui7 English)

- **Where:** `backend/app/Support/ProgressMerge.php:117` (the `review` map goes through `maxDeep`, which takes the union of keys and the max of `box`/`due`) and `ProgressMerge.php:206-220` (`wrong` is unioned by (u,s)).
- **The apps shrink these on purpose:**
  - `g6/math/app.js:60` and `g8/math/app.js:60`: `reviewResult` does `delete S.review[id]` when a review is finished, and on a wrong answer sets `r.box=0; r.due=now`.
  - `g6/english/app.js:145`: a mistake corrected in review mode is `S.wrong.splice(w,1)`.
- **Failure, with one child and one device:**
  1. The child has review item P01 and it is synced.
  2. The child finishes the review. The app deletes the item and shows «أتقنت مراجعة».
  3. On the next sync, the server merges the stored copy (with P01) into the upload (without it). The union keeps P01.
  4. `sync.js` pulls the merged value back, because the key was sent and the server returned a different value.
  5. The item is back, with its old `box` and `due`.
  - Reproduced: `php /tmp/r5-tools/single.php`, lines "after delete" and "after wrong".
- **Effect:**
  - In ui7 math, a wrong review answer never resets the box: `max(3,0)=3`. Spaced repetition is broken for every logged-in child.
  - In ui7 English, «راجع أخطائي» never empties. The `wrong` count on the home page only grows.
  - These are the flagship g6 and g8 courses. Before this branch, with last-writer-wins, one device worked correctly.
- **Fix:** do not union `review` or `wrong`.
  - Option 1: take each whole field from the side with the newer change time (the client already sends a real change time), accepting the two-device edge case.
  - Option 2: give each entry tombstones. For example, the client keeps `reviewDone{id: t}`, and the server drops any review entry whose tombstone is newer than its `due` or `t`.
  - Add a PHPUnit case: one device, sync, delete the review entry, sync, and assert that it stays deleted.

### P0-2 The reading check and exam result now go to the server, but the pages promise they stay on the device; one child's account can get other children's names

- **Where:**
  - `profiles.js:8` (PER) and `backend/app/Support/Ar.php:187` (`SYNC_KEYS`) now include `bk_mostawa_v1` and `g8exam:u1u2:v1:last`.
  - `profiles.js:20,48` (ADOPT).
- **What the pages say:**
  - `mostawa/mostawa.js:42` tells parents under the name field: «يبقى الاسم على هذا الجهاز فقط».
  - `mostawa/mostawa.js:2` and `exam-g8-math/exam.js:1` describe themselves as having no account and no sync.
  - Neither page loads profiles.js. They write the global key, and that key is now stashed into the current owner's slot and uploaded.
- **What the data holds:**
  - The mostawa blob (`mostawa.js:139-141`) keeps up to 10 entries. Each entry has a free-text child `name`, the reading level, profile, weakest skill, WCPM and so on.
  - The page is designed so a parent can test several children on one phone.
  - The exam result (`exam.js:122`) also stores `name`.
- **Failure:**
  1. A parent is logged in on the phone as child A and uses the public reading check for sibling B, or for a neighbour's child.
  2. B's name and reading profile are stashed into A's slot and synced to A's server account.
  3. From there they appear on A's other devices, in server history (P1-4), and to support.
  - This contradicts the text shown to the parent, on a children's platform.
- **ADOPT makes it wider.** On a device with no owner, the first student to log in takes over all device-global values. On a relative's phone or a classroom tablet used by guests, that can be other families' children's results.
- **Fix, choose one:**
  - (a) Keep `bk_mostawa_v1` and the exam result device-local. Remove them from PER, PROGRESS, SYNC_KEYS and ADOPT, and keep only `bustan_journal_v1`. This is the safe option.
  - (b) If the product wants them synced, first change the mostawa and exam wording and `privacy.html`, strip `name` before syncing, and store only entries made while a profile was active.
- **Either way:** drop ADOPT for anything that carries a name, or adopt only when the device has never had a profile list.
- **Note:** the brief asked for these keys to be added. This is a conflict in the brief, not only in the implementation, and the owner should decide.

---

## P1: should fix

### P1-1 The device-count bug in points, time, xp, minutes and per-skill att/cor is unchanged; the brief's "never lose progress" is not met

- **Where:** `ProgressMerge.php:103` (points, time, reviewed), `:157` (att, cor…), `:175` (xp, min).
- **Failure:** device A earns 80 points offline and device B earns 50. The merge keeps 180, not 230.
  - The property run shows loss in about 45% of random two-device histories.
  - `tests/Feature/ProgressMergeTest.php:83` asserts this loss (`180, 'points keep the larger value'`), so the test locks in the bug.
  - The ui7 streak behaves the same way: 2 days on A, then the next day on B, gives a streak of 1, not 3.
- **Why it is this way:** max was chosen for idempotency, which is right for a state-based merge.
- **Fix:** use per-device counters, the same pattern as the journal: `pts{dev:n}`, with the shown total being the sum. Or say plainly in the report and PR that counters are not additive across devices. Do not describe it as "never loses progress".

### P1-2 A parent's «مسح كل التقدّم» no longer works for a logged-in child

- **Where:** `g6/math/app.js:385` and the g8 equivalent replace `S` with `fresh()`.
- **Failure:** under `curr()`, every field takes the max or the union with the server copy. The reset is undone on the next sync, and all mastered skills come back (`single.php`, line "reset").
  - Redoing the placement test (`app.js:301`) can also no longer lower a status: a mastered skill stays mastered even when the new diagnosis says weak.
  - Before this branch, last-writer-wins made both work.
- **Fix:** add an epoch field. A reset bumps `S.epoch` (or `created`), and the server lets the side with the higher epoch replace the whole blob instead of merging. The client change is a single line in `fresh()`.

### P1-3 The history table becomes a hard dependency the moment the code is deployed

- **Where:** `SyncController.php:237,243` call `StudentProgressHistory::snapshot` inside the transaction.
- **Failure:** `backend/DEPLOY-AR.md:140` has the owner upload the files first and then run `migrate`. The report also says the migration needs a separate yes.
  - Until the migration runs, every PUT that changes an existing key throws "table not found".
  - The whole transaction rolls back and returns 500. The client then retries every 20 s.
  - Sync is down for everyone until the migration is run.
- **Fix:** guard `snapshot` with a cached `Schema::hasTable` check, or wrap it in try/catch and log, so history is best-effort. State in the PR that the migration must run before or with the deploy.

### P1-4 History keeps only a few minutes of play, so it cannot do what it is for

- **Where:** `StudentProgressHistory.php` (KEEP=10) and the two snapshot calls.
- **Failure:** a child who is playing changes `abboud_math_v1` (time+5 s), `bustan_last` and the journal on almost every 20-second round. Every change writes a snapshot.
  - Ten versions therefore cover about 3–5 minutes.
  - If a stale device clobbers progress, five more minutes of play push the good copy out, and support finds nothing to restore. That is the purpose stated in the class docblock.
  - Each round also copies up to 1 MB per key while holding the row lock: one INSERT, one SELECT and one DELETE per changed key.
  - `bustan_last` and the settings keys get snapshots too, which has no value.
- **Fix:**
  - Snapshot at most once per student, key and hour (or day). Check the newest history row's `created_at`.
  - Also snapshot always when the merge drops content (for example, the replace path for last-writer-wins keys).
  - Exclude `bustan_last`, `en_*` and `abboud_coach_cfg`.

### P1-5 PER now has 43 keys, but the API takes at most 40 per request

- **Where:** `SyncController.php:201` has `'items' => [..., 'max:40']`. PER is 43, so 42 can be sent once `bustan_grade` is excluded. `sync.js` sends every pending key in one PUT and has no chunking.
- **Failure:** a device whose profile has more than 40 changed keys gets 422 on every round, forever. This can happen through first link or import (all local keys), or for a child who opened most subjects. Nothing ever syncs for that child, and the client re-sends every 20 s.
  - This was impossible before, because PER was exactly 40.
  - `tests/progress-keys.cjs` checks that the three lists agree, but not that they fit the cap.
- **Fix:** raise the cap to `count(Ar::SYNC_KEYS)`, or chunk to 40 in sync.js. Add an assertion to progress-keys.cjs that `PER.length <= cap`.

### P1-6 Deploy order: a new site against the old backend PUTs every 20 seconds

- **Where:** the site is deployed from `main` automatically; the backend is deployed by hand.
- **Failure:** if the site branch merges first, new clients send the three new keys to the old server.
  - The old server silently `continue`s on unknown keys: it does not reject them and does not return them.
  - In `sync.js:313-318` the key is then neither refused nor echoed back, so it stays pending.
  - It is re-sent on every round. Every page then does a PUT every 20 s instead of a GET once a minute.
  - Also, until the backend is deployed, ui7 progress is still last-writer-wins.
- **Fix:** deploy the backend (and the migration) before the site merges, and write this in the PR. Optionally make sync.js treat "sent, not refused, not returned" like a rejection (the hourly back-off).

### P1-7 Keys still dropped silently, which can then overwrite local progress

- **Where:** `SyncController.php:222-224`. P2-11 was only half done:
  - values over 1 MB, values that are not strings, and `updated<=0` are still `continue`d, not rejected;
  - in sync.js such a key counts as `sent`, so the server's older value is pulled over the local one (`sync.js:316-318`, `sent && data[k]!==v.value`).
- **Failure:** a large ui7 math blob (quizzes are unbounded on the client, and the server union never trims them) passes 1 MB. The device then gets the old server copy back and loses everything since then.
  - This is rare, but it is exactly the "pull overwrites unsent progress" class this branch claims to close.
- **Fix:** add these keys to `$rejected`, so the client's pending and back-off logic covers them.

---

## P2: nice to have

1. **`run` takes the max** (`ProgressMerge.php:157`).
   - The app resets `s.run=0` on a wrong answer (`app.js:225`). The merge brings back the stale run, so the next correct answer can promote untested or weak to learning (`run>=5`).
   - Fix: take `run` from the newer side.
2. **Event order in the journal is not deterministic** (`ProgressMerge.php:279`).
   - Ties on `t` sort by input order, so `merge(a,b)` and `merge(b,a)` differ in order. At the 300 cap, a tie can keep different sets.
   - Fix: tie-break on `dev`, then on the dedup key.
3. **The migration's `down()` is empty** (`2026_12_16_100000_create_student_progress_history.php:30`). The brief asked for it to be reversible.
   - `migrate:reset` leaves the table behind. On MySQL its foreign key to `students` will block an earlier migration's `down()` from dropping `students`.
   - Empty `down()`s are an existing pattern here (schools). Still, `Schema::dropIfExists` is safe for a table that only holds backups, and the `hasTable` guard in `up()` hides schema drift.
4. **Homework counts as done after one practice answer** (`Ar.php:314` and `SchoolTasks.php:97`).
   - In ui7 English, `U3` is "done" once `prac.n>0`, even 1 question with 0 correct. A teacher sees homework U3L1 as done.
   - The unit fallback also applies to every subject, not only English.
   - Fix: require a quiz best, or n≥5, and limit the fallback to `EN_KEYS`.
5. **Untested heuristics in `lessonsDone`.**
   - Early-grade foundations are excluded by `str_contains($id,'found')`, and `lesson-totals.cjs` does not assert that all foundation ids contain "found". Today they all do (checked).
   - A `mergedInto` lesson completed under both its old and new ids would count twice; `min()` hides it.
   - The tool checks the ALLSK expression but not the `l.review=/تمارين عامة/` line (`app.js:10`) it copies.
   - Fix: add those asserts.
6. **The report says the wrong thing about hearts** (§1, "hearts take the max"). The code takes `hearts` and `hLost` from the newer side, which is the correct behaviour. Fix the report.
7. **CI (`claude/ci-tests`), safe as written.** It uses `pull_request` (not `_target`), `contents: read`, `persist-credentials: false`, no secrets and no deploy steps. Smaller points:
   - `shivammathur/setup-php@v2` and `actions/*@v4` are floating tags. Pin them to commit SHAs.
   - A branch with an open PR runs twice (push plus pull_request), because the concurrency groups differ (`refs/heads/x` vs `refs/pull/N/merge`). Drop `push`, or key the group on `head_ref || ref`.
   - CI installs no jsdom or playwright, so the DOM part of `report-log.cjs` and the e2e part of `g8-math-exam.cjs` skip silently.
   - There is no `composer audit` and no `node backend/tests/authoring-builders.cjs` (both recommended in H §P1-2).
   - The backend job was not run on 8.2 here (local PHP is 8.3). `Php82CompatibilityTest` and the lock's platform `8.2.0` make a pass likely.
8. **G8 exam card** (`g8/math/zaytoun.js:30`).
   - «24 سؤالًا من 50 علامة» reads as "24 questions out of 50 marks". Suggest «24 سؤالًا، والعلامة الكاملة 50».
   - The heavy tanween («تصحيحٍ فوريٍّ وشرحٍ») does not match the page's light tashkeel.
   - On the Unit 1 page the card offers an exam that includes Unit 2. Showing it only on U2, or saying «بعد إنهاء الوحدتين», would be kinder.
   - The exam is not in the g8 math service-worker scope, so the card is a dead link offline.
   - The spacing of the two stacked cards at 360px was not checked visually.
9. **Mixed versions during the upgrade.** A tab still running the old profiles.js (40-key PER, no ADOPT) can switch profiles without moving the three new keys. The new code then stashes the previous child's journal into the next owner. This only lasts until the SW update and is low risk.
10. **No restore path.** "Support can restore" means hand-written SQL. A small admin view, or an artisan restore command, would make history usable.

---

## What is good

- The merge code handles PHP's `{}`/`[]` ambiguity with `objectPaths`/`asObjects`. That fixes a real latent corruption of empty maps.
- The bag (multiset) union keeps identical quiz entries and is idempotent.
- `later()` and `sameDay()` are sensible.
- The rejected-key back-off in sync.js resends at most once an hour per key. It can resend when the plan changes, but `session.access` changes at most daily because of `days_left`, so it cannot hammer the server.
- Unknown-key rejection does not affect old clients: their PER is a subset of the new `SYNC_KEYS`.
- LESSON_TOTALS is generated from the real data and agrees end to end with `lessonsDone`.
- The ui7 quiz and lesson routes exist (`V.quiz`, `V.lesson`, `#/q/`).
- The tests that exist pass. The suite is 116 node files and 277 PHP tests.

## Verdict
Not ready. P0-1 (review items and corrected mistakes that never go away) and P0-2 (synced names against an explicit on-device promise) must be fixed, and P1-3 and P1-5 can take sync down for some or all users. After the P0 fixes, the P1-3 guard and the P1-5 cap, it is close. The CI branch is ready on its own.
