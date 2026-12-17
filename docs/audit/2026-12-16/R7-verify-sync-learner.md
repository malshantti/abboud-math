# R7 verification: sync safety and learner layer after round 2

Verifier: independent. The worktrees were read only. All experiments ran in clones under `/tmp/r7-scratch`:
- `sync` at `652100d3`;
- `learner` at `dbe99bcc`;
- `prod`, the backend of `origin/main` (`6210126c`), standing in for the current production server.

Both backends use the R5 vendor through a small autoload shim. Laravel and phpunit come from `/tmp/r5-scratch`; `App`, `Database` and `Tests` load from the checkout under test. Scripts and the extra tests are in `/tmp/r7-tools`.

## What I ran

| Check | Result |
|---|---|
| Backend `php artisan test` on sync-merge-keys | **288 passed, 2611 assertions** (54 doc-comment warnings, as before). Backend files on learner-layer are byte-identical, so this covers it too |
| Node suite on learner-layer (`CACHE_BASE_REF=origin/main`, 124 files) | 0 failed with jsdom on NODE_PATH; 0 failed without it. `learner-real-pages`: 12 checks |
| Node suite on sync-merge-keys (118 files) | 0 failed |
| R4 repros (`/tmp/r4-tools/repro.cjs`, `repro2.cjs`) on learner | A (pull mid-activity): `events []`. B (ui7e): `events=1`. Sibling leak: B sees 3 stars and 1 lesson (B's own) |
| R5 `prop.php`, unchanged, on the new merge | idem/comm/assoc/mastered/quizzes all 0. converge fails 203/206/190/204. zombies 7/11/12/19. These match the author's numbers |
| Same harness fed new-format entries (`t` on add and wrong answer, `rgone` on finish): `prop-r5-newformat.php` | **converge 0/0/0/0, zombies 0/0/0/1**. The one zombie comes from the harness's random, non-monotonic `t` jitter, which behaves like clock skew |
| Faithful sync.js + ui7 app simulation (`realsim.php`, see the special question) | Table below |
| Extra PHP feature tests (`R7VerifyTest.php`, 4 tests, 104 assertions) | All pass. They demonstrate the findings below |
| Production SyncController with round-2 client batches (`R7ProdBatchTest.php`, run on `origin/main`) | A 40-key batch is accepted; 41 keys get 422; `bustan_journal_v1` is neither stored, returned nor rejected (handled by the sync.js back-off); import has the same cap |

## Special question: does the R5 script really over-state returning reviews?

The author's claim has two parts.

**"Real sync.js never sends" stale copies: partly wrong.**
- It is true that sync.js uploads a key only when local ≠ base, with `updated` = when this device first saw the value (sync.js:309-313). After a successful round it pulls the merged value and sets base (sync.js:326-330).
- But the ui7 apps load `S` once (g6/g8 `math/app.js:31`, `english/app.js:17`). A pull writes only localStorage (`P.restore`; nothing tells the app). The app's next `save()` therefore writes its in-memory `S` back over the pulled value.
- sync.js then uploads that stale copy, stamped with the current time, so it counts as **newer**. This is the pattern the harness uses.
- Subject pages pull at most once a minute, so this happens whenever a child keeps playing in a tab that was open while another device synced.
- In my simulation this happened about 5.5 times per history.

**The conclusion is right for new-format clients.**
- With `t` stamps and tombstones, `queue()` decides per entry by `t`/`rgone`, not by which side is newer. Stale "newer" uploads therefore cannot bring back a finished review.

**Simulation design** (`/tmp/r7-tools/realsim.php`):
- It uses the real `ProgressMerge` and a port of `SyncController::merge()`.
- The client follows sync.js:301-332: base and chg, the pending rule, the pull rule and the one-minute subject-page pull.
- The in-memory app state is never refreshed by a pull.
- `addReview` and `reviewResult` are ported from the round-2 app.js and from main's app.js (old app).
- Two devices, with offline periods and visits to the entry page.
- The oracle is the last real-time action per review id.
- 300 histories per seed; 3 seeds unless stated.

| Mode | Zombie reviews | Lost reviews | Stale entry | Mastered lost | Quizzes lost | Not converged |
|---|---|---|---|---|---|---|
| new (all devices round 2) | **0** | **0** | 0 | 0 | 0 | 0 |
| legacy start (old-format blob, then new apps) | **0** | **0** | 0 | 0 | 0 | 0 |
| mixed (device 0 runs main's app for half the run, then upgrades) | 6/1/2 (0.3–2% of runs) | 23/35/32 (7–11% of runs) | 9–19 | 0 | 0 | 0 |
| old app only, against the new server | 8–13 | 380–391 | ~140 | 0 | 0 | 0 |
| **production today** (main LWW + main app; `LWW=1 realsim-lww.php`) | 9–10 | 369–380 (72–75% of runs) | ~160 | 5 | **1,737–1,827** | 0 |
| skew (one device's clock +2 h) | 5–7 | 20–34 | ~230 | 0 | 0 | 0 |
| reset (rare parent resets) | 0–1 | 0 (+ about 160 entries lost because they came after the reset; see N1) | ~20 | 3–5 | 279–335 | 0 |

**Verdict:**
- The R5 non-convergence is an artifact of the harness. With the real upload rule, nothing fails to converge, even with old apps.
- With new-format clients there are no returning reviews and no lost reviews.
- The returns that remain need an old app version on one device. During that mixed window the new server is still far better than production's last-writer-wins.
- The author should correct the sentence "real sync.js never sends", because stale in-memory copies are sent as newest. That matters for N1.

## R5 findings (sync-merge-keys)

| R5 | Status | Evidence |
|---|---|---|
| P0-1 reviews and corrected mistakes come back | **Verified fixed** for round-2 clients. The transition limits are as documented | `r7-single-new.php`: a finished review stays gone, also against a stale upload, and a wrong answer resets the box. The simulation shows 0. `ProgressSyncSafetyTest` passes. Old-format single device (R5 `single.php`): delete and wrong both now hold |
| P0-2 reading check and exam synced | **Verified fixed** | Removed from PER, PROGRESS, SYNC_KEYS and `Ar::SYNC_KEYS` (PER = SYNC_KEYS = 41 keys). ADOPT is journal only. The server rejects both keys (test) |
| P1-1 counters max, not sum | **Accepted limitation**, documented | Docblock and test label updated (`ProgressMergeTest.php:74-75`). The simulation still shows the same loss (`pointsLost` ≈ 48% of histories) |
| P1-2 parent reset undone | **Verified fixed** (`r7-single-new.php` reset; `parent reset sticks`). But see **N1**: the same epoch makes backup restore and some imports destructive |
| P1-3 history table as hard dependency | **Verified fixed** | `sync works without the history table` passes. Snapshot runs in a savepoint inside try/catch |
| P1-4 history covers minutes | **Verified fixed** | `R7VerifyTest::test_history_is_hourly_and_capped`: 38 changes in 38 minutes give 1 row; the next row comes after 60 minutes; the cap is 10; `bustan_last` gets none. See N3 for a wording problem |
| P1-5 PER > 40 | **Verified fixed** against the **production** controller | 40 accepted, 41 gives 422. sync.js `SYNC_BATCH=40` for PUT and import. `progress-keys.cjs` asserts batch ≤ cap |
| P1-6 new site + old backend PUTs every 20 s | **Verified fixed** | Production drops the journal silently. sync.js:321 treats a key that was sent, not refused and not returned as rejected (hourly back-off). `sync-batches-and-drops` part 2 |
| P1-7 silent drops overwrite local progress | **Verified fixed** | Server `$rejected` (test). Client never sends values over 1 MB (node test part 3) |
| P2-1 run, P2-2 journal ties, P2-3 `down()`, P2-4 homework, P2-5 asserts, P2-8 card | Fixed as reported; tests pass | — |

## R4 findings (learner-layer)

| R4 | Status | Evidence |
|---|---|---|
| P0-1 pulled completions recorded here | **Verified fixed** | repro A gives `events []`. `profiles.js` `restored()` and `journal.js:196` take a silent snapshot. `recorded(id)` covers other devices. Residual race: see N6 |
| P0-2 ui7e never recorded | **Verified fixed** | repro B gives `events=1`. `learner-real-pages` runs the real g8 English app |
| P0-3 sibling journal leak | **Verified fixed** | repro2 shows B with 3 stars and 1 lesson. `align()` runs on subject pages. It does not run on the hub, but the leak needs a stale working copy from before registration. learner-layer now contains the registration, so the two ship together and no such copy can exist |
| P1-1 🔥٠ at launch | **Fixed. The seed is honest** | `JOURNAL.view()` takes the max of the journal and `LEARNER.legacy()`. Never a sum. Nothing is written. A streak counts only if its `lastDay`/`last` is today or yesterday (`seed.cjs`): 20 for yesterday, 0 for three days ago. Stars are the per-lesson stars from the saved state. Caveats: (a) the badge shows the best single-subject streak, which under-reports a child who alternates subjects. (b) Because the state-derived total is never below the journal's, the stars shown are effectively always the saved-state total. That is honest, but journal stars are never what is shown |
| P1-2 g1/g2 top bar at 360/320 | **Fixed by arithmetic only; still unverified in a browser** | No browser is available here either (playwright is installed but has no browser binaries). The owner needs a real-device check |
| P1-3 early deep link | **Verified fixed** | `learner-real-pages` (term-2 lesson opens). See the openLinked check below |
| P1-4 sheet above overlays | **Fixed for the blocking dialogs** | `z-index:9990`, closes when a dialog appears, Escape stops propagation. See N7 |
| P1-5 guest journal at signup | **Verified fixed** | sync.js:334 regex includes `bustan_journal_v1`. This is the only sync.js difference between the branches |

**openLinked (g1/g2 `early.js`).** It cannot open arbitrary content.
- The id is `decodeURIComponent`'d inside a try.
- It is only looked up in this page's own `curriculum`, by id or merged id. Nothing from the hash is written to the DOM.
- Early grades have no lesson locks, so this bypasses nothing.
- An unknown id just renders home. The hash is replaced with `#/home`.

**XSS in the hub (`entry.js`) and the sheet (`shell.js`).** None found.
- Every title, unit, subject name and `data-code` goes through `esc()`.
- Hrefs are built only from the static `learner-index.js` path plus `encodeURIComponent(id)` (`learner.js:33-42`), then `esc()`'d.
- The synced journal's `last.href` is never used. `last.subject` and `last.lesson` are only used to look up `sums` and the index.
- No `javascript:` or protocol-relative href can be produced: `rel()` strips leading `/`, and the paths come from the catalog.

## New issues

### N1 (P1, sync-merge-keys): the reset epoch also fires on backup restore and on first link, wiping newer progress from every device

**Where:** g6/g8 `math/app.js:386` (`stampEpoch(d)` before `P.restore(d)`), `ProgressMerge::merge()` epoch branch, and the import path.

**Stale backup restore** (`R7VerifyTest::test_stale_backup_restore_wipes_newer_progress_from_all_devices`):
1. The tablet has weeks of math progress on the server: 900 points, P02 and S1-1-1 mastered, quiz U2.
2. On the phone, a parent restores a backup file made earlier, for example when moving to a new phone.
3. `stampEpoch` stamps `epoch=now` on the math blob of **every profile in the file**, siblings included.
4. The server replaces the account copy whole: back to 50 points, P02 gone, U2 gone.
5. The tablet still shows the old progress in memory and keeps playing. Every save it uploads has epoch 0, so the server discards it whole (a quiz taken after the restore was lost in the test). Its open page goes on discarding work until it is reloaded.
6. The restore confirm text («ستُستعاد نسخة فيها N من ملفات الطلاب. متابعة؟») does not say that the family account and other devices are overwritten. The reset text was updated; this one was not.

**First link** (`test_import_from_a_device_with_an_old_local_reset...`):
- A device that once used «مسح» while it was not syncing (an offline phone; common in Gaza) keeps that epoch forever.
- When it is later linked, the import replaces the account copy, which held months of progress from other devices.

**The only safety net is short-lived.**
- The history snapshot with reason `reset` is pruned after 10 later hourly snapshots, which is about 10 hours of play (`test_reset_snapshot_is_pruned_after_ten_hours_of_play`).

**Comparison:**
- Production last-writer-wins also let a restore win, so this is not a regression against main.
- It is a regression against round 1, and it is exactly the accident the brief asked about.

**Fix:**
- Do not stamp an epoch on backup restore. Restore exists to recover progress, so let it merge.
- Keep the epoch for an explicit «مسح» only. Or stamp only the profile the parent chose, after a confirm that names the family account.
- Ignore an epoch older than the server row's `created_at` on import, or compare the epoch with the server's `client_updated_at`.
- Have the ui7 apps reload `S` when `bustan:progress-restored` reports their key with a different epoch, so an open tab stops discarding work.
- Never prune `reason='reset'` rows in the KEEP slice.

### N2 (P2, sync-merge-keys): an open subject page discards all its work after a reset on another device, not just "a second tab"
- **Where:** app.js:31 (S loaded once) together with sync.js:330 (a pull does not notify the app).
- **What happens:** after another device resets, every save from the open page uploads epoch 0. The server returns its own copy, sync pulls it into localStorage, and the app's next save overwrites it again. The child's work disappears on reload.
- **Measured:** reset mode in the simulation, about 160 review entries and about 300 quizzes lost after the reset per 300 histories (each seed).
- **Documented as:** "a second tab", which understates it. It is any device with the subject open.
- **Fix:** the same as N1's last point.

### N3 (P2): wording versus behaviour of history
- `StudentProgressHistory.php:17` says "a reset is always kept". `SyncController.php:250` says "always keep the version from before it".
- The forced row is pruned like any other (see N1). "KEEP versions cover days of play" is true only for a child who plays about one hour a day.

### N4 (P2, sync-merge-keys): clock skew brings back or drops review items
- Entries and tombstones are compared by device-local `Date.now()`.
- With one device two hours fast: zombies in about 2% and lost reviews in about 7–11% of histories (simulation "skew").
- A variant with `t = max(now, t+1)` did not help (`realsim-fix.php`), because concurrent stale copies dominate.
- Production last-writer-wins also used device clocks for `updated`, so this is not new.
- **Fix:** have sync.js estimate the server offset from the `Date` header and correct `t` for it. Or document the limitation.

### N5 (P2, sync-merge-keys): the mixed-window losses are wider than the report says
- The report mentions old-client deletions and re-adds after a tombstone.
- In the simulation, plain old-client additions (no `t`, uploaded with an older change time than the server) are also dropped: 7–11% of mixed histories.
- This is still far better than production (72–75%). Mention it in the deploy notes.

### N6 (P2, learner-layer): a pull can silently absorb a real completion
- `journal.js:187` waits 60 ms after `bustan:progress-saved` before `check()`.
- A `bustan:progress-restored` in that window can come from this tab's in-flight sync response, or through the `storage` event from a hub tab that pulls. It runs `check(true)`, which records nothing.
- The window is about 60 ms per 20-second round, so this is rare.
- **Fix:** in the restore handler, run a pending non-silent check first (flush the timer) before the silent re-snapshot. Or keep restored keys separate from this tab's own saves.

### N7 (P2, learner-layer): the sheet at z-index 9990 sits under non-blocking fixed elements
- These elements sit above it: the school badge «واجباتي» (`sync.js:404`, z 9999, fixed bottom-start), the account badge (9997) and the announcement banner (9998).
- On a school child's phone the homework pill covers the bottom sheet's links and stays clickable behind an `aria-modal` dialog.
- **Fix:** hide `#bSchool`/`#bustan-account` while `.bk-next` is open, or give them `inert` for that time.

### N8 (P2, ci-tests): two things not verifiable here
- The pinned SHAs could not be checked against their tags, because the GitHub API is not reachable from this session.
- `jsdom@31.3.0` exists, with engines `^22.22.2`. setup-node 22 should satisfy that.
- The rest of the workflow is as R5 described it: `pull_request`, `contents: read`, no secrets. The concurrency group now merges push and PR runs; one of the two is shown as cancelled.

## Verdict per branch

- **claude/sync-merge-keys: ready after N1.**
  - Every R5 P0 and P1 is fixed or explicitly accepted (P1-1).
  - The returning-review question is settled in the fix's favour for round-2 clients.
  - N1 must be fixed before merge: do not stamp the epoch on backup restore, and guard against stale epochs on import. It is cheap, and it is the accidental wipe the brief asked about.
  - Deploy order stays: backend and migration first.
- **claude/learner-layer: ready**, with P1-2 still needing a real-device check at 320, 360 and 390px.
  - Every R4 P0 and P1 is fixed; the repros and the full suite pass.
  - The badge seed is honest; openLinked is safe; no XSS.
  - It inherits N1, because it contains sync-merge-keys. Merge it after sync-merge-keys is fixed, or re-merge that fix.
- **claude/ci-tests: ready.** Only the SHA check is left (N8).
