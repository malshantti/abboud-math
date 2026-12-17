# R6: Independent review of the grade-2 learning loop (`claude/g2-learning-loop`)

The reviewer reviewed the code and did not write it. The review was read-only on the worktree `/home/claude/wt-g2-learning-loop`:
- Diff: `origin/main...HEAD`, 3 commits, 12 files.
- Experiments ran on a copy in `/tmp/r6-scratch`.
- Probe scripts are in `/tmp/r6-work`:
  - `load.cjs` and `h.cjs`: harnesses.
  - `stats.cjs`, `leak.cjs`, `dup.cjs`, `unit*.cjs`, `none.cjs`, `hints.cjs`: content statistics.
  - `p1.cjs` to `p3.cjs`: jsdom flows.

Line numbers below refer to `g2/shared/early.js` on the branch. Most functions are written on one long line, so a line number points to the function.

## What I verified

**Test suite.** `for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f …` → **113/113 pass**.
- The two jsdom tests (`g2-learning-loop.cjs`, `report-log.cjs`) also pass with `NODE_PATH=/tmp/g1ll/node_modules`.
- `g2-learning-loop` reports **3397 checks**.
- It drove math 97, arabic 95, english 160 and life 55 lessons with a miss on every task. I reproduced this run.

**Parity with the g1 branch (round 2).**
- The pure layer matches g1 token for token apart from comments and the g2-specific `NO_TEACH` list: `normalize`, `score`, `stars`, `schedule`, `dueList`, `judge`, `record`, `plan`, `recallPlan`, `daysLabel`.
- `finish()` and `nextStage()` match g1, plus one deliberate, better note: the mastered note at 3 stars now uses `out.entry`.

**The R2 (g1) issues do not reappear in g2:**

| R2 issue | Status in g2 |
|---|---|
| M1 | Replays pass a box only when the review is due (`plan`). |
| M2 | Miss debounce in `record`. |
| M3 | Generic steps are filtered. g2 has no trace, tap-count or basket steps (checked on all 1,424 g2 tasks: every task is a choice task). |
| M4 | Re-asked only with a gap, plus the short-lesson credit. |
| M5 | n/a. |
| M6 | `if(ok)state=next` comes before the session check. |
| L1 | `daysLabel`. |
| L2 | Adventure note. |
| L3 | `drawnAt` guard on Next. |
| L5 | Legacy stars and caption. A weak recommendation requires box 0. |
| L6 | `due` is clamped. |

The R2 test criticisms are also fixed:
- The test drives the real `record()` and `plan()`.
- The malformed-input check is exact.

**Old g2 blobs.** A save of the form `{version:1,completed:{id:{at,attempts}},rounds,last}`:
- loads with 0 writes;
- keeps its check marks;
- counts as 1 star;
- gets no `review` key.

Malformed input still normalizes to exactly `{version:1,completed:{},rounds:0,last:null}`. The input is not mutated.

**The old (cached) engine reading a new blob.** It is a strip, not a wipe. Old `normalize` drops `best`, `plays`, `masteredAt` and `review`. This is accepted, and limited by the `ll2` bump.

**Sync and backend.**
- `ProgressMerge` skips g2 blobs, because they have no `done` array. The result is last-write-wins (LWW), unchanged from before.
- The largest possible new blob is about 32 KB (english, 160 lessons). The server limit is 1 MB.
- `Ar::progress` still counts `completed`.

**Storage.** No new storage key. No backend file changed. No `assets/engine/*` file changed. No g4, g5 or g7 file touched.

**Cache.** All four g2 `index.html` and `sw.js` files moved to `ll2` together, for both `early.js` and `early.css`. No other page loads g2's `early.*`. The root `sw.js` holds no g2 files.

**Audio.** The engine makes no audio calls. English `audio.js` and `en-audio-ui.js` are tap-only and unchanged. They also decorate the new `p.g1-recall-text` paragraphs with tap-to-hear buttons, which works.

**Accessibility.**
- The new animations are covered by the existing `prefers-reduced-motion` rules: `early.css:15` and `comfort.css:11`.
- The lit answer has `aria-describedby` pointing to the method text.
- The star rows are `role=img` with Arabic labels.
- The review card is a labelled region.
- I could not render anything: there is no browser in this environment.

## P0: must fix before merge

No data-loss or corruption path was found:
- `plan()` never mutates `state`;
- a failed save leaves `state` untouched;
- a profile switch is refused by `P.writer`;
- old blobs load;
- new blobs stay well under the size limits.

One child-facing correctness bug must still be fixed before merge:

### P0-1: The borrowed re-teach can teach the wrong operation in math reviews.

- **Where:** `recallPlan`, `early.js:95-97`. It matches by `prompt + answer label`, then by `prompt` alone.
- **Problem:** g2 math review prompts are generic («أوجد الناتج.», «اختر الإشارة الصحيحة.»), so a coincidental answer or the first sibling with the same prompt wins.
- **Cases (`unit2.cjs`):** 7 tasks show addition steps for a subtraction task, or the reverse:
  - `m2-review-2` «١١ + ٣٠» → subtraction-with-borrowing steps from `m2-2-2` («أنظر إلى الآحاد. عند الحاجة أستبدل عشرة واحدة بعشرة آحاد…»).
  - `m2-review-2` «٥٥ − ٤٤» and «٧٩ − ٢٢» → addition steps from `m2-2-1`.
  - `m2-book-review-2-1` «٨٧ − ٣٤» → addition steps.
  - `m2-review-6` «٢١٩ − ١١٦» → addition steps.
  - `m2-book-review-6-1` «٨٧٥ − ٣٤٢» and «٧٢ − ٤٦» → addition steps.
- **Scale:** 47 of the 106 borrowed panels were matched by prompt alone.
- **Fix:**
  1. Require the borrowed source task to share the scene type and, for `symbol`/`operation`/`column-operation`, the operator (`+ − × ÷`).
  2. Drop the prompt-only fallback when the prompt occurs in more than one sibling lesson.
  3. If nothing qualifies, fall back to `explain` (already guarded against writing the answer) or to no panel.
- **Why P0:** after a miss, the child is shown the *wrong method*. That is incorrect instruction, not a style issue.
- Add a content test: no `unit`-kind panel for a task whose operator differs from the source task's.


## P1: should fix

### P1-1: After the first miss, the hint and the «نتذكّر معًا» panel show the same sentence twice. In Arabic, the first-miss text averages 478 characters.

- **Where:** `early.js:267` (hint line) and `:268-269` (panel).
- **Cause:** g2's own hint content is written as "go back to the explanation: <the step text>":
  - life: «ارْجِعْ إِلَى فِكْرَةِ الشَّرْحِ: …»;
  - arabic: «تَذَكَّرِ الْقَاعِدَةَ: …» and «ارْجِعْ إِلَى هَذِهِ الْجُمْلَةِ مِنَ الْقِصَّةِ: …»;
  - english: «ارجع إلى المثال: …».
- Before this change, the hint *was* the re-teach. Now the new panel prints the same step right under it.
- **How often (`dup.cjs`):** the hint repeats a panel step verbatim in:
  - **129 of 129 life tasks**;
  - 124 of 284 Arabic tasks;
  - 191 of 392 English tasks.
- **Length after one miss (feedback plus panel):** Arabic averages 478 characters (max 912, `ar2-p2-14-reading`). Life averages 344.
- **What the child sees (`p1.cjs`, life `l2-1-1`, «مَا اسْمُ هَذَا الْعَلَمِ؟»):**
  - Feedback: «لِنَنْظُرْ مَرَّةً أُخْرَى. تَلْمِيحٌ: ارْجِعْ إِلَى فِكْرَةِ الشَّرْحِ: هَذَا عَلَمُ فِلَسْطِينَ. أَلْوَانُهُ … سَنَعُودُ …»
  - Panel underneath: «نَتَذَكَّرُ مَعًا / هَذَا عَلَمُ فِلَسْطِينَ. أَلْوَانُهُ …».
  - The hint also states the answer outright.
- **Why it matters:** a grade-2 teacher would never repeat a sentence back to back to a 7-year-old who just got something wrong. It doubles the reading load at the exact moment the child is least confident.
- **Fix:**
  1. In `answer()`, compute `re` first.
  2. If the hint (unvoweled, with its lead-in «ارجع… :» / «تذكّر القاعدة:» removed) equals or contains a step of `re.steps`, show only `LOOP_TEXT.retry` (+ `later`) and the panel.
  3. Otherwise, keep the hint and drop the duplicated step from the panel.
- Add a check to the jsdom drive: the feedback text and the panel text share no sentence of more than 15 characters.

### P1-2: A stray tap right after «نكمل» is scored as a first-try answer on the next question.

- **Where:** `answer()` at `:256` and `record()` at `:61`.
- **How it happens:**
  - `drawnAt` guards only the Next button (`:251`).
  - The miss debounce applies only after a previous *miss* (`missAt` is `null` after `drawStage`).
  - On a task stage the sticky bar is hidden (`syncBar`), so whatever content sits at the bottom of the dialog moves under the finger.
- **Repro (`p3.cjs`):**
  1. Answer, then tap «نكمل».
  2. Tap a choice 80 ms later.
  3. Result: `g1-retry`, «لِنَنْظُرْ مَرَّةً أُخْرَى…». It counts as a first-try miss, starts the re-teach and lowers the score.
- **Impact:** Children double-tap constantly, and the sticky bar now puts Next at the same spot every time (it was inline on main). Whether a choice lies under that spot depends on layout, which I could not check without a browser.
- **The W6 report overclaims:** it says taps within 700 ms "of «هَيّا نجرّب»/«نكمل» are ignored". That is true only for the Next button, not for answers.
- **Fix:** at the top of `answer()`:
  ```js
  if(Date.now()-(session.drawnAt||0)<350)return;
  ```
  Alternatively, ignore choice taps until the pointer is released inside the new stage. Add a jsdom check. The same gap exists in g1, so fix both.

### P1-3: The lesson drive does not run in the default suite.

- **Where:** `tests/g2-learning-loop.cjs:148`. Without jsdom resolvable from the repo, sections 11 and 12 (every lesson, save-on-close, debounce, review card, adventure) are skipped. The run prints `ok: 3350 checks`.
- **Effect:** `for f in tests/*.cjs` passes even if the DOM wiring breaks. The brief explicitly asked for the jsdom drive.
- The suite also does not cover P1-1, P1-2 or P1-3.
- **Fix:** do one of the following:
  - Add `jsdom` as a devDependency (an owner decision).
  - Make the test print a loud `SKIPPED` and exit non-zero when `CI` is set.

At minimum, add the three missing checks above to the drive.

## P2: nice to have

### Arabic and pedagogy

- **The finish screen says "we redo it" twice.** At 1 star the heading is «أتممنا الدرس. نعيده لنتقنه.» and the note under it is «نعيده مرة أخرى، فنفهمه أكثر.» (`:244`). For the not-mastered note, use something that does not repeat «نعيده», for example «نحاول مرة أخرى، فنفهمه أكثر.», or drop the note.
- **Some unvoweled words are ambiguous for grade-2 readers.**
  - In-question feedback is fully voweled, but the finish and home lines are not: «نعيده لنتقنه» (نُعِيدُهُ لِنُتْقِنَهُ), «أتقنّا», «نتذكّره», «نجومي».
  - g1's own audio text for `done1` is voweled: «أَتْمَمْنَا الدَّرْسَ. نُعِيدُهُ لِنُتْقِنَهُ.».
  - Suggest voweling at least `done2`, `done1`, `reviewIntro`, the due tag «نَتَذَكَّرُهُ» and «نَتَذَكَّرُ الْآنَ».
- **«أتقنت ٥» in the summary (`:161`) has no object.** Use «أتقنت ٥ دروس», with the correct plural: «درسًا واحدًا», «درسين» and so on, like `waiting()`.
- **The review modal shows «نتذكّر ما تعلّمنا» twice.** The kicker (`:229`) and the title (`LOOP_TEXT.reviewIntro`, `:302`) are the same. Use a different kicker, or the lesson names.
- **The re-teach panel often contains the answer** (`leak.cjs`): 72 math, 81 arabic, 120 english and 27 life tasks.
  - The step text is the worked example.
  - The `explain` fallback is guarded against this; the `steps` path is not.
  - In short lessons this also earns the 0.75 self-fix credit.
  - This is defensible as re-teaching, but it is inconsistent. Consider the same guard, or showing the panel collapsed.
- **No `order()` port.** g1 forces a re-asked task's answer to a new slot. g2 reshuffles randomly, so a re-asked 2-option task (51 math, 6 life, 3 english) keeps its slot half the time, and the 0.5 "recovered" credit can be earned by position memory. Port `order()` or swap slots on `requeue`.

### Audio notes (`g2/shared/AUDIO.md`)

**The audio notes list is incomplete for a future recording session.**
- **What is listed:** the 18 `LOOP_TEXT` keys, and only these keys are checked by the test.
- **What is mentioned but missing:** the finish notes are mentioned at `:40` but their texts are not listed:
  - «أتقنّا الدرس، وسنتذكّره معًا بعد أيام.»;
  - «فهمنا الفكرة وجرّبناها معًا، وأتقنّا الدرس.»;
  - «أتقنّا الدرس.»;
  - «نعيده مرة أخرى، فنفهمه أكثر.»;
  - «نتذكّر ما أخطأنا فيه مرة أخرى غدًا.»;
  - «تذكّرنا ما تعلّمنا.»;
  - «ما أخطأنا فيه يظهر في بطاقة «نتذكّر».»;
  - «نتعلّم ما أخطأنا فيه في دروس رحلتي.»;
  - «أجبنا عن أسئلة المغامرة كلها.».
- **What is absent entirely:** the new button labels and short lines:
  - «نحاول مرة أخرى», «نكمل رحلتنا», «الدرس التالي», «نتذكّر الآن»;
  - the due tag «نتذكّره»;
  - «أفضل نتيجة لنا في هذا الدرس».
- **Fix:** move these strings into `LOOP_TEXT` (or a second `LOOP_NOTES` table) and list them, so the existing equality test covers them.

### Front-end

- **Cancel listeners pile up.** `begin()` adds a new `{once:true}` `cancel` listener per replay on the same `<dialog>` (`:218`). It is harmless today, because the first listener runs and later ones see `session===null`, but it is fragile. Register the listener once in `render()`, or remove the previous one.
- **Screen readers do not announce the re-teach panel.** Feedback is `role=status`, but the panel is inserted outside it, and focus stays on the picked button for 2-option tasks. Either add `aria-describedby` from the picked button or the feedback to the panel's `summary`, or put a short «نَتَذَكَّرُ مَعًا» cue in the status text.
- **The summary row may overflow on wide screens.** Above 740 px, `.g1-summary` is a no-wrap flex row with `flex:none` spans (`early-ui.css:355-371`). The new third item («نجومي: ٢٨٨ · أتقنت ٩٧») may overflow the main column between about 741 and 900 px next to the sidebar. Check on a device, or allow `flex-wrap:wrap`.
- **Text alignment.** `.g1-recall{text-align:right}` (`early.css:61`): prefer `text-align:start`.
- **Empty-star outline contrast.** `#c9cfbf` on white is about 1.6:1. It is the same as g1, so fix both or neither.
- **`early.js` nearly doubles in size:** 31.2 KB → 57.2 KB, and gzip 10.4 KB → 18.9 KB. Much of the growth is Arabic comments. The file is deferred, so this is acceptable, but consider trimming.

### Two devices

- **Two devices still overwrite each other (pre-existing).** g2 blobs remain whole-blob LWW on the server, and the engine never re-reads `state` after a sync pull. The new `review` and `best` fields therefore follow the same LWW as `completed`. A backend `ProgressMerge` case for `version:1`/`completed` blobs would be the real fix (out of scope; documented by W6).

## Not checked

- **Visual and layout checks.** There is no browser here, so none were done: sticky bar and head at 360×640, the recall panel height, the finish actions, and the summary at 741 to 900 px.
- **Backend tests.** `backend/vendor` is absent, so `php artisan test` was not run. No backend file changed.

## Verdict

**Ready after P0 fixes.**
- P0-1 (wrong-operation re-teach) must be fixed.
- The P1 items should follow:
  - P1-1: doubled hint and panel.
  - P1-2: a stray tap after «نكمل» is scored.
  - P1-3: the jsdom drive is skipped in the default suite.

Each fix is small.
