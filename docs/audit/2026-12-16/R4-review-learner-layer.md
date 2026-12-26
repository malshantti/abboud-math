# R4 review: learner layer (branch `claude/learner-layer`)

Reviewer: independent (front-end architecture, UX for children, accessibility). Read-only on `/home/claude/wt-learner-layer`. Experiments ran in `/tmp/r4-scratch`, `/tmp/r4-dbg` and a trial merge in `/tmp/r4-merge`. Repro scripts: `/tmp/r4-tools/*.cjs`.

## What I checked and how

- Full suite, both ways: `for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f …` on 123 test files, once without jsdom and once with `NODE_PATH=/home/claude/scratch-ln/node_modules`. **All pass in both runs.**
- I read every new and changed file: `learner.js`, `journal.js`, `learner-index.js`, the builder, the `shell.js`/`shell.css` diff, the `entry.js`/`entry.css`/`index.html`/`welcome.js` diff, the `profiles.js` diff, and the seven engine emit lines.
- **Lesson ids.** I ran each subject app in jsdom (real `index.html` and real scripts) and compared its own `CFG.sections()` keys with `learner-index.js`.
  - Exact match, same order: g4-math, g4-arabic, g5-arabic, g6-arabic, g8-arabic, g6-science, g7-english, g7-arabic.
  - g3 differs; see P2-1.
- **Real-data spot check, one subject per family.** I rendered each subject's own home in jsdom with a partial blob, then compared it with `LEARNER.summarize`:

  | Family | Subject | Learner done / total, next | What the app shows | Verdict |
  |---|---|---|---|---|
  | core | g7-math | 2/31, next U1L3 | «أكمل الدرس» → `#/u/U1L3` | match |
  | ui7m | g6-math | 1/37, next S1-1-2 | «أكمل الدرس» → `#/lesson/S1-1-2` | match |
  | ui7e | g6-english | 1/18, next U2 | U2 «أكمل ما بدأته» | match |
  | sec | g6-arabic | 2/**112**, next P1U1:grammar | «خطوتك التالية» → `#/u/P1U1/grammar`, but «٢ من **٥٦**» | next matches; total differs (P2-1) |
  | g3 | g3-math | 1/**42**, next m2 | «أكمل التعلّم» → `#/u/m2`, «١ من **٥٢**» | next matches; total differs (P2-1) |
  | early | g1-math | 2/79, next m-1-3 | «٢ من ٧٩» | count matches; the link cannot land on the lesson (P1-3) |

- **Deep-link routes.** I checked each engine's router against the hrefs the learner layer builds:
  - core `#/u/<id>`: `R.u` in les.js.
  - sec `#/u/U/k`: `R.u(id,k)` in ar.js.
  - g3 `#/u/<id>`.
  - ui7m `#/lesson/<id>`.
  - ui7e `#/u/<id>`.
  - assets/engine aliases `u` to `lesson`.
  - early has no lesson route.
- **End to end in real pages (jsdom).** The child acts, then the engine's own `PROFILES.writer` saves a newly mastered lesson. Then I checked the journal, the badge and the sheet:
  - g7-math (core): recorded once, badge moved to 🔥١⭐٢, sheet shown, next link `#/u/U1L3`, sibling suggestion present.
  - g6-math (ui7m): recorded once, badge 🔥١⭐٣, sheet shown, next link `#/lesson/S1-1-3`.
  - g8-english (ui7e): **nothing recorded, no sheet** (P0-2).
- **Trial merge with `claude/sync-merge-keys`** (diffed both branches against main). Details in the "Cross-branch" section.

---

## P0: must fix before merge

### P0-1. Progress pulled by sync is recorded as a lesson done on this device: a false «ماذا بعد» sheet, and double stars and lessons once the journal syncs
- **Where:** `journal.js:139-149` (the detector compares against the snapshot; the guards are "acted in the last 5 min" and "lesson timestamp less than 30 min old").
- **Scenario:**
  1. A child finishes U1L1 on the phone at 10:00.
  2. At 10:10 they open the same subject on the tablet. The detector takes its snapshot at load (`PROFILES.ready`, which is before `sync.js` `run()` returns).
  3. `sync.js` then pulls through `P.restore(…, {sync:true})`. That path dispatches no event, so the snapshot is not refreshed.
  4. The child taps anything, a hashchange or the engine's next save runs `check()`, and U1L1 is "fresh": done, the child acted, and its log `t` is 10 minutes old.
  5. Result: a `lesson_complete` is recorded with `dev` = tablet, and the sheet says «أحسنتَ! أتممتَ الدرس» for a lesson done on the other device.
  6. Once `bustan_journal_v1` syncs (team B), the server keeps both per-device day entries, so `lessons` and `stars` are counted twice. Contract dedupe cannot catch it, because `dev` differs.
- **Repro:** `/tmp/r4-tools/repro.cjs` scenario A. Output: `A sync-pull: events= [ 'lesson_complete:U1L1' ] lessons today= [ 1 ]`.
- The existing test (`tests/learner-journal.cjs` case 5) only covers a pull with **no** interaction and a one-hour-old timestamp, so it misses the realistic case. Sync on subject pages runs every 20 s, and pulls happen at most once a minute.
- **Fix (any of these; the first two together are robust):**
  - (a) Have `PROFILES.restore` dispatch `bustan:progress-restored` (profiles.js is already touched for the writer event). On that event, the detector re-snapshots **without recording**.
  - (b) Count a lesson only if this tab opened it in this session. Keep a sessionStorage set fed by `lessonFromHash` and by the `quiz_result`/`lesson_complete` emits.
  - (c) Add a test where a pull happens after interaction, with a fresh timestamp.

### P0-2. g6 and g8 English (ui7e) completions are never recorded
- **Where:** `learner.js:87` and `journal.js:145`.
- **Why:**
  - The ui7e app logs `{d: new Date().toISOString().slice(0,10), u, …}`, a UTC **date** (g6/english/app.js, `S.log.push({d:today(),…})`).
  - `time(e.d)` turns that into UTC midnight. In Gaza that is between 2 and 26 hours before "now", so `now - t < FRESH (30 min)` is false for the whole day.
  - The only exception is the first 30 minutes after UTC midnight (02:00–02:30 local).
  - Neither ui7 engine has an explicit emit, so nothing else records it.
- **Scenario:** a g6/g8 child passes a unit quiz with 90%. The streak and stars do not move and no sheet appears.
  - This breaks the definition of done for two subjects.
  - `tests/learner-journal.cjs` has no ui7e case. The model test uses the real `d` format but never runs the detector.
- **Repro:** `/tmp/r4-tools/repro.cjs` scenario B. Output: `events= 0`, `lesson t age min= 777`.
  - Real-page jsdom run on g8-english: `events null`, badge unchanged.
- **Fix:**
  - For date-only timestamps (`/^\d{4}-\d{2}-\d{2}$/`), treat the time as unknown (`t=null`) when the date is today or yesterday in UTC, or skip the freshness test for date-precision sources.
  - Or emit `quiz_result` from the ui7 English `app.js` (allowed: it is not assets/engine or g4/g5/g7 core.js).
  - Add a detector test with the real ui7e blob shape.

### P0-3 (cross-branch). After `sync-merge-keys` registers the key, a child can read and then overwrite a sibling's journal
- **Where:** `learner.js:144-146` (`align` returns early for registered keys), `entry.js:157` (the hub never calls `align`), and `profiles.js` `switchProfile` (pre-registration, it does not swap the journal working key).
- **Scenario:**
  1. With this branch live, sibling A completes lessons. The working `bustan_journal_v1` mirrors A's slot.
  2. The family switches to B on login.html. The key is not in `PER` yet, so the working copy stays A's.
  3. B only opens the hub, which never calls `align`.
  4. `sync-merge-keys` deploys, adding the key to `PER` and `PROGRESS`.
  5. B opens a subject. `store.get` → `readProgress` → `profileValue` returns the **working** copy, which is A's journal, and `align` is skipped because the key is now registered.
  6. B sees A's streak and stars. B's first completion writes A's journal and B's event through `PROFILES.writer` into **B's slot**, and sync then uploads it to B's server record.
- **Repro:** `/tmp/r4-tools/repro2.cjs`, run with the merged `profiles.js`:
  - merged: `B sees (registered): 30 stars 10 lessons [B own slot has 3 stars; A has 30]`;
  - this branch alone: `3 stars`.
- **Fix (in this branch, before or with team B):**
  - Only learner.js writes the journal, and it always writes the slot first. So the slot is always the truth, for registered and unregistered alike.
  - Make `align(KEY)` run regardless of registration: `if (working !== slot && slot != null) working = slot`.
  - Call it on the hub (`entry.js` after `loadLearner`) and on login.html after a switch.
  - Alternatively, store the owner's profile id inside the journal (`pid`) and ignore or realign on mismatch.

---

## P1: should fix

### P1-1. At launch, every child's header streak and points drop to 🔥٠ ⭐٠
- **Where:** `shell.js:79` hides `#hstreak` and `#hpts` (the subject's own streak and points pills). `shell.js:69-72` paints journal totals, which start empty (by design: no migration).
- **Scenario:** a child with a 20-day streak in g7 math opens the app after deploy. The flame pill now says ٠, greyed out, and their points pill is gone from the header. For children this reads as "I lost my streak".
  - The brief's goal is a streak that "moved", not one that resets.
- **Fix:**
  - Seed the displayed streak read-only from the engines' existing per-day activity. Most blobs carry `days{}`/`log[]` dates, and `learner.js` already parses the logs. For example, show max(journal streak, derived streak) until the journal has 7 days.
  - Or keep the subject pills visible until the journal has any lesson.

### P1-2. The g1/g2 top bar very likely overflows at 360px (and 320px)
- **Where:** `shell.js:75-77` prepends the badge into `.g1-actions`. `shell.css:142,145` sizes it.
- **Why:**
  - At ≤740px, `shell.css:107` sets `.g1-topbar{flex-wrap:nowrap}`.
  - The row already holds the crumb (30px logo + «بستان التعلّم» at 20px, about 150px; min-content about 103px) and three 46px round buttons with 10px gaps, plus 28px padding. That is about 349px, so it fits today.
  - Unlike g3–g8, where two pills give way, here the badge is pure addition: about 85px plus a 10px gap at ≤420px. That gives about 394px at minimum, so it overflows by about 34px at 360px.
  - When offline, `.g1-connection` («نتعلّم دون إنترنت») is also visible (shell.js:61 hides it only online), which makes it worse.
  - No browser was available to the author or to me. This is computed from the CSS, not seen, but the arithmetic is not close.
- **Fix:**
  - In the early grades at ≤420px, show only 🔥n inside a 46px circle, or move the badge into the crumb row, or allow wrap.
  - Verify in a real browser at 320, 360 and 390px before merge.

### P1-3. Early grades: the «أكمل» card and the sheet name a specific lesson but land on the subject home, which may show a different "next" lesson
- **Where:** `learner.js:31` (`early: () => '#/home'`) and `learner.js:105`.
- **Why:**
  - `early.js` has no lesson route.
  - Its own `nextLesson()` (g1/shared/early.js:61) filters by the **term selector** (`term`, UI state, default 1) and falls back to `selected[0]`.
  - The learner layer ignores terms.
- **Scenario:** term 1 is finished. The hub says «أكمل الدرس: <first term-2 lesson>». The tap lands on `#/home`, which shows term 1, all done, with its big button on term 1's first lesson. The child (6 years old) cannot find the promised lesson.
- **Fix:**
  - Add a minimal `#/home?l=<id>` (or `#/l/<id>`) handler to early.js that sets the term and opens the lesson. That is one small line, and early.js is already touched.
  - Or word the early-grade card generically («تابع في الرياضيات») without a lesson title.

### P1-4. The «ماذا بعد» sheet stacks above sync.js and profiles.js blocking overlays and traps focus away from them
- **Where:** `shell.css:148` (`z-index:10010`) and `shell.js:133-137` (capture-phase keydown trap).
- `busy()` (`shell.js:105`) only prevents **opening** the sheet over another overlay. It does nothing when an overlay opens **after** the sheet. These would then sit **under** the sheet:
  - sync.js `bustan-kicked` (10003), `bustan-locked`, `bustan-signin` and the guest wall (10000–10002);
  - the maintenance wall `bustan-maint` (10001);
  - the profiles.js writer alert «تغيّر ملف الطالب في تبويب آخر» (9999).
  The sheet's Tab trap then keeps focus in the sheet, so a keyboard or screen-reader user cannot reach the wall.
  - Its «الدرس التالي» link stays usable while the account is locked behind it.
- **Fix:**
  - Use a z-index below 9999.
  - Close the sheet (or pause its trap) when a `[role=dialog|alertdialog]`/`[aria-modal]` element that is not the sheet is added. A MutationObserver already runs in shell.js (`tick`).

### P1-5 (cross-branch). A guest who signs up loses their streak and stars
- **Where:** `sync.js:315` `guestProgress` regex (`bustan_g\d+_…|abboud_math_v1|bustan_report_v1`). This is unchanged on `sync-merge-keys`.
- **Why:**
  - Guests are the `pguest` profile (login.js:159).
  - On signup, only matching keys are copied into the new `ps<id>` profile, so the journal stays orphaned in `bustan_p_pguest__bustan_journal_v1`.
  - `ADOPT` on `sync-merge-keys` covers only `m.from==null`, not pguest.
- **Fix (team B's file):** add `bustan_journal_v1` to that regex, and give the copied journal to the new profile. Device entries stay valid.

---

## P2: nice to have

1. **Totals that differ from what the app shows** (`tools/build-learner-index.cjs:61` and the sec branch):
   - g3 counts 42 lessons, but the app's `C.sections()` also counts unit tests `T:u*`, so it shows «١ من ٥٢».
   - g6 and g8 Arabic count the whole year (112 and 99), but the app shows the current part («٢ من ٥٦»).
   - The rings and the app therefore disagree. "Next" ignores semester or part, and early term (see P1-3).
   - Decide once and document it. Showing the app's own unit (part or term) is less confusing.
2. **ui7m "next"** is the first non-mastered lesson in book order. The app's `nextStep()` (g6/math/app.js:161) prefers weak or learning skills and skips `locked` lessons, so the learner layer can suggest a locked lesson.
3. **ui7m unit tests can master several lessons at once** (app.js `if(unit)gens.forEach(…'mastered')`).
   - The detector records at most 3 (`journal.js:145` `.slice(0,3)`) and also drops lessons whose `lastAt` is more than 30 minutes old.
   - The rest are never counted, because the snapshot absorbs them.
4. **Arabic for children:**
   - The ring label (`entry.js:97,146`) says «أتممتَ درس واحد / درسان / لا دروس بعد من ٣٠». The object of أتممتَ is accusative: «درسًا واحدًا», «درسين», and «لم تُتمّ أي درس بعد».
   - The sheet, hub and nudge use explicitly masculine forms: «أحسنتَ! أتممتَ», «بدأتَ», «تعلّمتَ» (`shell.js:122,126`, entry.js).
   - The rest of the site writes unvocalized «أحسنت!», which reads as neutral for girls. Drop the fatha to match.
   - Subject names differ between `shell.js` `SU` («العلوم», «مهارات الحياة») and `learner.js` `SU` («العلوم والحياة», «التربية الوطنية والحياتية»).
5. **A 0% ring still draws a coloured dot**, because `stroke-linecap:round` with a dash of length 0 (`entry.css:84`, `entry.js:147`). Omit `.pr` when `pc===0`.
6. **`setLast`** (`journal.js:120`) does not refresh `t` when the lesson is unchanged. With the server's "larger t wins" rule, re-opening lesson X after another device set Y leaves Y as `last`. Refresh `t`, throttled to about 1 minute.
7. **The 10-minute dedupe also applies to `quiz_result`** (`journal.js:60`), so a real retake within 10 minutes is dropped. The contract dedupes only exact `(t,dev,type,subject,lesson)` tuples. Limit the fuzzy window to `lesson_complete`.
8. **The sheet appears 400 ms after the quiz ends, covering the score and celebration screen** (`.qz.end`, the ui7 `.done-screen`). Wait until the child leaves the result screen, or about 2.5 s.
9. **Small accessibility gaps in the sheet:**
   - Escape is not `stopPropagation`'d (`shell.js:133`), so underlying app handlers also see it.
   - The background is not made `inert` despite `aria-modal`.
   - `aria-label` on a plain `<span>` of ⭐ (`shell.js:126`) is ignored by many screen readers, which then read "star star star".
   - The hub's «أكمل الدرس» button text lacks the lesson name. Add `aria-describedby` to the title.
10. **`journal.js:90` `!root.localStorage`** can throw a SecurityError when storage is blocked, before any try. Wrap it.
11. **Early-grade "foundations" lessons** are not in the index, but `early.js` emits `lesson_complete` for them. The sheet then shows an empty lesson line, and the stars count lessons that have no total.
12. **The learner hrefs drop `?engine=2`**, so pilot users are sent back to the legacy engine.
13. **Size and maintenance of `learner-index.js`:**
    - It is 120,268 bytes raw (the report says "about 86 KB") and 24.8 KB gzip. It is parsed on every subject page and precached in 33 service workers.
    - Any lesson edit in any subject requires a regenerate (the `--check` test enforces this). It also needs an `LN` bump in `shell.js:21` and `entry.js:93`, and an `F` update in 32 service workers. Nothing enforces the bump; the JS stale-while-revalidate heals it after one extra load.
    - Consider per-grade index files, and a test that fails if `learner-index.js` changed while `LN` did not.
    - Measured eval cost is about 1 ms on desktop node. That is acceptable.
14. **Before team B lands:**
    - `PROFILES.remove` leaves `bustan_p_<id>__bustan_journal_v1` behind (residual child data).
    - `backup()` omits the journal (documented).
    - `update()` serializes only within one tab, so two tabs can overwrite each other's read-modify-write.
15. **Test gaps:**
    - There is no ui7e or ui7m detector test.
    - There is no "pull during activity" test.
    - There is no registered-key transition test from a stale working copy.
    - The layout claims (360px) are regex checks only.
    - Three of the four DOM tests skip silently without jsdom, which the repo does not install. Most of the new behaviour is not exercised in CI.

---

## Cross-branch: `claude/learner-layer` + `claude/sync-merge-keys`

- **Trial merge** (`/tmp/r4-merge`): `profiles.js` auto-merges cleanly. Team B's `PER`/`PROGRESS`/`ADOPT` edits sit next to this branch's writer event. There are **66 textual conflicts**, all cache tokens:
  - every subject's `index.html` (`profiles.js?v=ln1` vs `em1sk1`);
  - every subject's `sw.js` `V`/`F`;
  - root `sw.js`;
  - `login.html`.
- After resolving them: `shell.js` takes its `?v` from the `profiles.js` URL. So every subject's `F` must list `shell.js` and `shell.css` with the merged token. Re-run `sw-versions`, `sw-index-versions`, `cache-updates` and `engine-pilot`. g4/g5/g7 also carry the pinned pilot suffix order.
- **Semantics:**
  - Team B adds the key to `PROGRESS` as well, as this branch's report asked. Good.
  - The registered path through `PROFILES.writer` works; this branch's test 7 covers it.
  - The backend `ProgressMerge::journal` matches the contract.
  - Three real interactions:
    - P0-3: a stale working copy leaks between siblings.
    - P0-1: per-device duplication becomes visible double counting after sync.
    - P1-5: the guest journal is lost at signup.
  - After a pull, the badge does not repaint in the same tab, because `restore` emits nothing. It catches up on the next journal event or page load. Fixing P0-1(a) fixes this too.

## Things that are right

- Engine-agnostic summaries are correct for core, sec, ui7m and ui7e on real pages, and ids are taken from the apps' own scripts.
- Explicit and detector events do not double count (verified).
- Replaying a mastered lesson records nothing.
- A profile switch resets the snapshot.
- The hub reads nothing it should not, and degrades to the old picker.
- Titles are escaped everywhere.
- No `assets/engine` or g4/g5/g7 `core.js` edits.
- Service worker `F` lists and `?v` tokens are consistent; the tests pass.

**Verdict: ready after P0 fixes.** P1-1 to P1-4 are strongly recommended in the same pass, and P1-2 must be checked in a real browser at 360px before release.
