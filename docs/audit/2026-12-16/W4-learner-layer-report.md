# W4: Connected learner layer (client), Team L report

Worktree: `/home/claude/wt-learner-layer`, branch `claude/learner-layer`, 5 commits on top of `origin/main`. Nothing pushed, no PR opened, no other branch touched. Cache token: `ln1`.

| Commit | Step |
|---|---|
| 7530d648 | 1. Learner model: `learner.js` and a lesson index for all 32 active subjects |
| b0667358 | 2. Journal (`bustan_journal_v1`) and a completion detector that works with any engine, plus cache bumps |
| d0a7cb6a | 3. Shell header: one streak and one star count |
| b1885e67 | 4. Learner Home v1 on the hub (`#student-home`) |
| 9b50dd4c | 5. «ماذا بعد» sheet after a lesson completion |

## What changed and why

### New files
- `learner-index.js`: generated, about 86 KB raw and 25 KB gzip. For every active catalog subject it holds the real lesson list and titles, the unit titles, the storage key, the engine family and the route grammar. The builder runs each subject's own scripts in a vm sandbox, so ids and titles are the ones the apps really use. Optional lessons in the early grades are flagged, and merged lessons in the early life subject are mapped.
- `tools/build-learner-index.cjs`: the builder. `--check` fails when the index is stale, and `tests/learner-model.cjs` runs that check.
- `learner.js` (`window.LEARNER`): read-only and pure.
  - `summarize(code, raw)` returns `{subject, grade, title, done, total, percent, stars, lastLesson, nextLesson, updatedAt}` for the five families: early (g1/g2), g3, core (g4/g5/g7, g6/g8 science, and the shared `assets/engine` blob), sec (g6/g8 Arabic), and ui7 math/English (g6/g8).
  - Mastery thresholds follow each engine: early completed, g3/core/sec ≥70, ui7 math mastered, ui7 English best ≥80.
  - It also has the route grammar (`lessonHref`, `lessonFromHash`, `codeFromPath`) and the per-profile `store` helper.
- `journal.js` (`window.JOURNAL`): the journal contract.
  - Data shape: `{version:1, days:{date:{deviceId:{stars,lessons,answers,subjects}}}, events (newest 300), last}`.
  - Dates are local. Each device writes only its own entry, and totals sum all devices.
  - Streak counts consecutive days ending today or yesterday on which any device had lessons > 0.
  - The device id is `bustan_device_v1`: 8 characters, not per profile, not synced.
  - It emits a `bustan:journal` event. The detector is in this file too (see below).
- Tests: `tests/learner-model.cjs`, `tests/learner-journal.cjs`, `tests/learner-home.cjs`, `tests/learner-shell.cjs`.

### Changed files (outside g4/g5/g7)
- `profiles.js`: one added line. After a successful `PROFILES.writer` write it dispatches `bustan:progress-saved` with `{key}`. `PER` and `SYNC_KEYS` are untouched.
- Explicit `bustan:learn` emit lines, one per file:
  - `g3/shared/core.js`, `g6/arabic/core.js`, `g6/science/core.js`, `g8/arabic/core.js`, `g8/science/core.js` emit `quiz_result` with the score. The detector then decides whether the lesson has just become mastered.
  - `g1/shared/early.js` and `g2/shared/early.js` emit `lesson_complete`, only the first time a lesson is completed.
  - The g6/g8 ui7 `app.js` files, the g4/g5/g7 `core.js` files and `assets/engine/*` are not modified. The detector covers them.
- `shell.js` and `shell.css`:
  - `shell.js` loads the three learner files in order with `?v=ln1`.
  - Badge: 🔥 days and ⭐ stars, shown in `.top .stats` on g3–g8 and in `.g1-actions` on g1/g2. It has an Arabic `aria-label` and links to `/?hub=1`. The subject's own streak and points pills are hidden in the header only; level and XP stay. There is a compact rule at ≤420px.
  - The «ماذا بعد» sheet.
- `entry.js`, `entry.css`, `index.html` (`#student-home`), `welcome.js`: Learner Home v1.
- `sw.js` (root) and `login.html`: cache tokens.

### Detector (step 2)
- It runs on load, on hashchange, on visibilitychange and on `bustan:progress-saved` (the wrapper around the per-profile write path), and on an explicit `quiz_result`.
- It compares the subject's mastered-lesson set with a sessionStorage snapshot.
- A newly mastered lesson becomes a `lesson_complete` event only when both of these hold:
  - the child interacted in this tab within the last 5 minutes;
  - the lesson's own timestamp is missing or less than 30 minutes old.
  This stops progress pulled by sync from counting as lessons done on this device.
- No double count: when an explicit event and the detector report the same device, type, subject and lesson within 10 minutes, the journal keeps one.
- The lesson route the child opens updates `last`.

### Learner Home v1 (step 4)
- `entry.js` loads the learner files itself. The `welcome.js` script list is unchanged, so `tests/visitor-homepage.cjs` still pins it. It then renders `#learn` above the picker:
  - **«أكمل من حيث توقفت»**: links to the exact lesson. That is `journal.last` if it is unfinished, otherwise the next lesson in book order. Without `last` it uses the most recently updated started subject. A new child sees «ابدأ رحلتك» with the first lesson of their grade.
  - **«اليوم»**: one suggestion for each other started subject (at most 6).
  - **One progress ring per subject of the child's grade.** These are active subjects that the supervisor has not hidden (`bustan_rules`) and that are entitled (`PROFILES.entitlement` for account students). Each ring is a link with an Arabic accessible name, for example «الرياضيات: ٢٥٪، أتممتَ …».
  - **One streak and one star count** from the journal.
- The existing picker stays below under the «كل المواد» heading, and a «كل المواد» link jumps to it.
- If nothing can be shown (no grade, nothing started), `#learn` stays hidden and the picker stays primary.
- If the learner files fail to load, the old «درس اليوم» card and the picker render as before.
- RTL throughout. Headings are h2/h3, lists are ul, links are at least 44px tall, and focus-visible outlines are set. Two-column rings at ≤560px.

### «ماذا بعد» sheet (step 5)
- **Trigger:** a `bustan:journal` `lesson_complete` for the current subject.
- **Contents:**
  - the next lesson in this subject, as a same-page hash link, so one tap;
  - one next lesson from another subject of the same grade, preferring the most recently used and skipping hidden or locked subjects;
  - a streak nudge;
  - the stars earned, written in words for screen readers.
- **Once per completion:** a sessionStorage list.
- **When it waits:**
  - while a question is active: `.qz` not ended, ui7 `body.focus` without `.done-screen`, ui7 English routes p/q/s without `.done-en`, or an open `dialog` / `.g1-modal`;
  - while any other visible dialog or overlay is shown: `[role=dialog]`, `[role=alertdialog]`, `[aria-modal=true]`, `#bWarm`, tour `.bt-ov`, gift `.gm-back`, install `.bk-sheet`, `#bk-pub`;
  - while the profiles.js sign-in gate is `checking`.
- **When it is dropped:** if the child opens another lesson first, or after 3 minutes.
- **Accessibility:** it is a modal dialog. Focus moves to the primary action, Tab stays inside, and Escape, ×, «لاحقًا» or the backdrop closes it. Focus then returns to where it was. There is no animation under `prefers-reduced-motion`.

## Test results
- **Full suite:** `for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f …` with 116 files (the 112 baseline plus 4 new). All pass with jsdom absent (as in the repo) and with jsdom present (`NODE_PATH=/home/claude/scratch-ln/node_modules`).
- **New tests:**

  | Test | With jsdom | Without jsdom |
  |---|---|---|
  | learner-model | 807 checks | 807 checks |
  | learner-journal | 54 checks | 40 checks |
  | learner-home | 33 checks | 7 checks |
  | learner-shell | 28 checks | 3 checks |

  - learner-model covers fixtures (empty, partial, complete, corrupted) for every family, and every active catalog subject summarizes without throwing.
  - learner-journal covers streak across days, years and two devices, the 300-event cap, no double count, and detector scenarios in jsdom (pulled progress not counted, guest plain key, registered key through the writer).
- **Cache checks:**
  - `sw-versions`: 501 refs OK.
  - `cache-updates`: 8 changed subjects have new versions.
  - `sw-index-versions`: 471 precached files match.
  - `engine-pilot`: 462 checks.
  - `visitor-homepage`: 100 checks.
  - `grade-two`: passed.
- **Backend:** not run. `backend/vendor` does not exist. php and composer are installed, but `composer install` would be a broad network install, which the rules do not cover. No backend file was changed.
- jsdom 22 is installed only in `/home/claude/scratch-ln/node_modules`, not in the repo or package.json. Without it, the DOM parts of the new tests skip with a note.

## What could not be done, and limits (stated honestly)
- **No real browser was available,** so there are no screenshots and the 360px layout was not seen. Layout was checked only by CSS reasoning (wrapping rules and compact media queries).
- **Which engines were verified:**
  - Completion was verified only by simulation in jsdom: the core blob shape saved through `PROFILES.writer`, plus fixtures for each family's saved shape.
  - The real engines (early, g3, core, sec, ui7, and the `assets/engine` pilot in g4/g5/g7) were not run end to end.
  - ui7 (g6/g8 math and English) and the g4/g5/g7 core and pilot engines rely only on the detector, with no explicit emit.
- **Early grades (g1/g2) have no lesson deep-link route,** because early.js routes only home, basics, play, lab and report. Their «أكمل»/«الدرس التالي» links open `#/home` of the subject, which shows the next step. The lesson title shown is still the exact lesson.
- **Stars and streak are journal-based, so they start at zero when this ships.** Existing progress is not converted into journal stars, so nothing is migrated and old blobs stay untouched. The progress rings do use the real existing progress.
- **`bustan_journal_v1` is not yet in `PER`/`SYNC_KEYS` (team B adds it).** Until then:
  - the per-profile layer routes only registered keys, so `learner.js` stores the journal in the child's slot `bustan_p_<id>__bustan_journal_v1` and mirrors the working key;
  - switching profiles does not swap it, so `store.align` re-syncs it on each subject page load;
  - `PROFILES.backup()` does not include it.
  The helper works before and after registration; both are tested.
  - **Recommendation for team B:** also add the key to `PROGRESS`. Otherwise `stash()` copies the working key into the slot for keys that are not in `PROGRESS`, and a null working copy after a switch could overwrite a child's journal slot.
- **Not built:** server merge (backend team), a journal backup/restore UI, and «answers» counting. The `answer` event type is supported, but no engine emits it yet.

## Risks
- **Pinned pilot suffixes:** for g4/g5/g7, `-ln1` was inserted before the last two pilot tokens in `sw.js` `V`, because `tests/engine-pilot.cjs` pins those suffixes. The team migrating to `assets/engine` will rebase over these lines.
- **Overlay coverage:** the sheet's overlay detection is selector-based. A future overlay that uses none of those roles or selectors could stack with it.
- **Missed completion:** the detector's interaction and freshness guard is a heuristic. A lesson completed more than 30 minutes after its saved timestamp would not be recorded. Counting by mistake was judged worse than missing a completion.
- **Download size:** `learner-index.js` adds about 25 KB gzip to each subject page and to the hub. It is precached in every subject's `sw.js` and in the root `sw.js`.

## g4/g5/g7 files touched (cache-version bumps only; these need a rebase)
For each of these, the only changes are `profiles.js?v=em1` → `ln1` in index.html, and in `sw.js` the `V` token, the `F` entries for profiles, shell and shell.css, and the three learner files:

- g4/math/index.html, g4/math/sw.js
- g4/arabic/index.html, g4/arabic/sw.js
- g4/english/index.html, g4/english/sw.js
- g4/science/index.html, g4/science/sw.js
- g5/math/index.html, g5/math/sw.js
- g5/arabic/index.html, g5/arabic/sw.js
- g5/english/index.html, g5/english/sw.js
- g5/science/index.html, g5/science/sw.js
- g7/math/index.html, g7/math/sw.js
- g7/arabic/index.html, g7/arabic/sw.js
- g7/english/index.html, g7/english/sw.js
- g7/science/index.html, g7/science/sw.js

`assets/engine/*` and the g4/g5/g7 `core.js` files are untouched. The other subjects (g1, g2, g3, g6, g8) got the same `index.html`/`sw.js` bumps. Their changed engine files also got `?v=ln1`.

## Needs the owner
Each of these is left for the owner:
- **Push/PR:** merging `claude/learner-layer`.
- **Team B:**
  - registering `bustan_journal_v1` in `PER`, `SYNC_KEYS` and `Ar::SYNC_KEYS` (and, as recommended, `PROGRESS`);
  - the server-side merge.
- **Deploy:** bumped `V` in all 32 subject service workers and the root service worker.

No human has reviewed this work yet.

---

## Round 2 (fixes for the R4 review)

Branch `claude/learner-layer`, worktree `/home/claude/wt-learner-layer`. Nothing pushed, no PR. Commits on top of the round-1 work:

- `ed806c26`: merge of `claude/sync-merge-keys` at `e245bc9a` (66 cache-token conflicts resolved).
- `7b17616d`: learner journal round 2 (P0-1, P0-2, P0-3, P1-3, P1-5, P2s).
- `c3eee694`: learner UI round 2 (P1-1, P1-2, P1-4, Arabic, P2s).
- `dbe99bcc`: second merge of `claude/sync-merge-keys`, at its newer tip `652100d3`. Team B pushed more commits while I worked: deletions and resets in the sync merge, batches of 40 in `sync.js`, ui7 change-time stamps, lesson totals. This merge had only 4 conflicts (g6/g8 math+english `sw.js`). I kept team B's `V` (with their new `p2v1` token) plus `-ln1`, and their `app.js?v=cnt2sk1`.

I did not edit team B's worktree.

### Merge and cache tokens

- Every conflicted `V` became the base `V` + `-sk1-ln1`.
- `profiles.js`, `sync.js`, `shell.js` and `shell.css` use `?v=em1sk1ln1` everywhere: every `index.html`, `login.html`, `welcome.js`, the root and subject `sw.js` `F`. `shell.js` takes its `?v` from the `profiles.js` URL, so the subject `F` entries for `shell.js`/`shell.css`/`sync.js` match it.
- The learner files keep `?v=ln1`. All other `F` entries are a three-way merge.
- My first resolver dropped team B's non-conflicting `zaytoun.js?v=39p1ux1sk1` in `g8/math/index.html`. `sw-index-versions` caught it and I fixed it by hand.
- I added no new cache tokens. Files changed in round 2 reuse the tokens already on the branch, `em1sk1ln1` and `ln1`.
- After each merge these all pass: `sw-versions`, `sw-index-versions`, `cache-updates`, `engine-pilot`, `progress-keys`, `profile-new-keys` and `visitor-homepage`.
- Only `bustan_journal_v1` is registered by team B in `PER`, `PROGRESS`, `SYNC_KEYS` and `Ar::SYNC_KEYS`, and it is still there after `652100d3`. Mostawa and exam keys are not in this branch's scope.

### Findings, one by one

Every P0 and P1 has a test that fails on the merge commit before the fix and passes after. I checked this in a temporary worktree at `ed806c26`, since removed. The exceptions are P0-3 (b) and (c), which already passed with the merged `profiles.js`.

**P0-1 (pulled completions recorded as done here): fixed.**
- `profiles.js` `restore()` now calls a new `restored(keys, opt)` after a successful write. It writes `bustan_restored_at` (a timestamp) and dispatches `bustan:progress-restored` with `{keys, sync}`. `sync.js` already pulls through `P.restore(..., {sync:true})`, so every pull, and every backup restore, is announced through `profiles.js`. `sync.js` itself needed no change for this.
- `journal.js` listens for that event, and for `storage` events on `bustan_restored_at` or on a subject key or slot from another tab. It then re-snapshots silently: it absorbs the new state without recording `lesson_complete`.
- The timer check also skips recording when `bustan_restored_at` is newer than the snapshot.
- A completion is not recorded again if any device's `lesson_complete` for that lesson is already in the journal (`recorded(id)`).
- Freshness compares day-level dates (local and UTC, today and yesterday) and now handles date-only logs.
- Tests: `learner-journal.cjs` P0-1 (a) to (d). These cover the event, a pull mid-activity, a cross-tab `storage` event, and an already-recorded lesson on another device.
- The reviewer's `/tmp/r4-tools/repro.cjs` case A now gives `events []`.

**P0-2 (ui7e English never recorded): fixed.**
- `learner.js` `time()` now reads a date-only `YYYY-MM-DD` as a local date, not UTC midnight. ui7e logs keep a `day` field, and freshness uses it.
- Tests: `learner-journal.cjs` P0-2 (unit), and a new `tests/learner-real-pages.cjs`. That test loads the real `g8/english/index.html` in jsdom with the real `app.js`, answers three multiple-choice questions through `EN_APP.ses()`, and checks the journal event, the badge and the sheet.
- Repro case B (ui7e) now gives `events=1`.

**P0-3 (sibling journal leak): fixed and tested with the merged `profiles.js`.**
- `learner.js` `align()` now re-aligns every registered key whose profile slot exists. When the slot is null (the `ADOPT` first-profile case) it leaves the working copy alone.
- Journal writes go through `PROFILES.writer`.
- Tests: `learner-journal.cjs` P0-3 (a) to (c). (a) Child A builds a journal, switching to sibling B shows B's own empty journal and B's lesson does not touch A's slot. (b) and (c) cover a stale working copy and switching back. (a) failed before the fix.
- `repro2` now shows B with 3 stars and 1 lesson (B's own), not A's.

**P1-1 (🔥٠ ⭐٠ at launch): fixed with a read-only seed.**
- Three options were considered: show nothing until the journal has data; migrate old progress into the journal; or show the larger of the journal value and a value read from existing progress. I chose the third.
- New `LEARNER.legacy()`, merged in `JOURNAL.view()`:
  - Streak is the larger of the journal streak and the live subject streak. The live streak comes from `S.streak` with `last`/`lastDay` today or yesterday, and from the early grades' `completed[].at`.
  - Stars are the larger of the journal stars and the stars in saved lessons, summed over subjects.
  - Today uses the same max.
- Why this option:
  - Nothing is written, so old data is untouched and no migration events can double count across devices once the journal syncs.
  - "Max" never adds the two sources, so it cannot inflate.
  - A child with existing progress sees their real numbers from day one.
  - Cost: the badge streak is "best known" rather than strictly the journal's, until the journal catches up.
- Tests: `learner-home.cjs` P1-1 and `learner-shell.cjs` (badge shows 🔥٢٠ ⭐٣ for a child with old progress and an empty journal). `learner-model.cjs` tests the legacy seed.

**P1-2 (g1/g2 top bar at 360/320px): fixed; measured from CSS, not checked in a browser.**
- New `shell.css` rules:
  - At ≤420px: `.g1-topbar .g1-actions` uses a 6px gap and may wrap. The badge is compact (`min-width:46px`, `padding:4px 6px`) and hides the stars count and the separator.
  - At ≤360px: the crumb's home label is hidden.
- New `tests/learner-topbar.cjs` adds up the widths from the actual CSS values (paddings, gaps, font sizes, min-widths) for streaks of 1 to 3 digits at 390, 375, 361, 360 and 320px. The worst case is 352.8px at 361px, which fits. It failed before the fix.
- This is arithmetic, not layout. A real-device check at 320/360/390 is still needed (owner item).

**P1-3 (early «أكمل» lands on the wrong lesson): fixed, terms respected.**
- Early hrefs are now `#/home?l=<lesson id>`.
- `g1/shared/early.js` and `g2/shared/early.js` gain `openLinked()`, called after the first `render()` and on `hashchange`. It:
  - finds the lesson in the curriculum, including merged lessons;
  - switches to that lesson's term;
  - renders;
  - opens the lesson with the app's own `begin()`;
  - replaces the hash with `#/home`, so Back and reload do not reopen it.
- An unknown id just shows home.
- Tests: `learner-model.cjs` (hrefs and hash parsing, static), and `learner-real-pages.cjs`. That test loads real `g1/math` with `#/home?l=<a term-2 lesson>` and asserts the lesson dialog opens, term 2 is selected and the hash becomes `#/home`.
- These are edits in `g1/shared` and `g2/shared`. They are not `assets/engine`.

**P1-4 (sheet above sync/profiles overlays, focus trap): fixed.**
- `.bk-next` now has `z-index:9990`, below the blocking overlays.
- `shell.js` detects open blocking overlays: sync.js and profiles.js dialogs and `aside[role=alert]`. It does not open the sheet while one is up. If one appears while the sheet is open, the sheet closes and releases its focus trap without stealing focus back.
- Escape now uses `stopPropagation`.
- Tests: `learner-shell.cjs`, three overlay kinds plus Escape.

**P1-5 (guest loses journal at signup): fixed with a minimal edit in my branch.**
- `sync.js` `guestProgress` now includes `bustan_journal_v1` (one regex change plus a comment), so the guest journal goes up with the rest at signup.
- Test: `learner-journal.cjs` P1-5 evaluates the real `guestProgress` from `sync.js`.
- Team B's later `sync.js` changes (batches, drop back-off) auto-merged around this line, and the line is intact after `dbe99bcc`.

**Arabic case and gender (P2-4): fixed.**
- Accusative forms: «درسًا واحدًا», «درسين», «٣ دروس», «١١ درسًا».
- Ring label: «أتممت … من N», or «لم يكتمل أي درس بعد من N» when none.
- Neutral unvocalized forms: «أحسنت! أتممت الدرس», «بدأت», «تعلّمت», «أتممت دروس المادة كلّها».
- The subject names in `shell.js` now come from `learner.js` `SU`, so the two match.

**Cheap P2s.**
- Fixed:
  - P2-5: no `.pr` arc when the ring is at 0%.
  - P2-6: `setLast` refreshes `t` for the same lesson after 60 s or more.
  - P2-7: the fuzzy 10-minute dedupe applies only to `lesson_complete`; other events dedupe on the exact tuple.
  - P2-8: the sheet waits 2.5 s, configurable through `BUSTAN_NEXT_DELAY` for tests.
  - P2-9: Escape stops propagation, the stars `<span>` has `role="img"`, and the hub button has `aria-describedby` pointing at the lesson title.
  - P2-10: the `localStorage` check is wrapped in try/catch.
  - P2-11: no sheet for lessons not in the index, such as early foundations; the journal still credits the lesson.
  - P2-14: `remove`/`backup` are covered now that the key is registered, and `update()` takes a `navigator.locks` lock (`bustan-journal`) where available, so two tabs do not overwrite each other's read-modify-write.
- Not fixed, and why:
  - P2-1 (totals): kept whole-book or whole-year totals and documented it. The ring measures the year and "next" ignores term or part on purpose. Matching each app's own unit (term, part, unit tests) needs per-family rules.
  - P2-2 (ui7m locked or weak preference): the prerequisite and weakness logic is internal to `app.js`; copying it would drift.
  - P2-3 (unit-test multi-mastery cap of 3): kept. It protects against bulk imports being counted as today's lessons.
  - P2-9 `inert`: not added. `profiles.js` already toggles `inert` on `#app` for its own lock, and a second writer would fight it.
  - P2-12 (`?engine=2`): not fixed. Same-page hash links keep it; hub links drop it, because the pilot flag lives only in the URL.
  - P2-13 (index size and stale-`LN` test): not split. `learner-shell.cjs` now checks that `LN` is the same in `shell.js`, `entry.js` and every `sw.js`, but there is still no test that fails when `learner-index.js` changes without an `LN` bump.
  - P2-15 test gaps: ui7e, pull-during-activity, registered-key transition and real early pages are now covered; the 360px check is arithmetic, not a browser; jsdom is still not in the repo, so DOM tests skip in CI.

### Corrections to the round-1 numbers above

- `learner-index.js` is **120,268 bytes raw** (not "about 86 KB"), 24,449 bytes with `gzip -9` (24.8 KB in the review's measurement).
- "`PER` and `SYNC_KEYS` are untouched" is no longer true on this branch. After the merge, `bustan_journal_v1` is registered in `PER`, `PROGRESS`, `SYNC_KEYS` and `Ar::SYNC_KEYS` (team B's change).
- The `profiles.js` change is now two parts: the `bustan:progress-saved` event, and the new `restored()` announcement.
- The test count is now **124 files**: the 116 from round 1, plus 2 new (`learner-real-pages.cjs`, `learner-topbar.cjs`), plus 6 that came in with team B's branch.
- The detector description above is out of date. It now skips restored state (event, timestamp or cross-tab) and lessons already recorded by any device.

### Test results (after `dbe99bcc`)

- Full suite (`for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f …`): 124 files, all pass without jsdom and with jsdom (`NODE_PATH=/home/claude/scratch-ln/node_modules`). `learner-real-pages`: 12 checks pass.
- Backend: `backend/vendor` is absent, so `php artisan test` and `phpunit` were not run. I changed no backend files; the backend changes on this branch come from team B's merge.

### g4/g5/g7 files touched (cache bumps only, through merge resolution; need rebase by the engine team)

`index.html` and `sw.js` of g4, g5 and g7 × math, arabic, english, science (24 files). `V` ends `-sk1-ln1`, `profiles.js?v=em1sk1ln1`, `F` updated accordingly. The pinned pilot suffix order still passes `engine-pilot`. No `core.js` or `assets/engine/*` edits.

### Risks and owner items

- **Push/PR:** owner decision.
- **Browser check:** real devices at 320, 360 and 390px for the g1/g2 top bar (P1-2), and a look at the sheet over a sync dialog (P1-4).
- **Team B overlap:** team B's branch was still moving. Anything they push after `652100d3` needs another merge here.
- **Badge seed:** the P1-1 seed shows "best known" values. A child whose live subject streak is higher than the journal's sees the subject streak.

No human has reviewed round 2 yet.
