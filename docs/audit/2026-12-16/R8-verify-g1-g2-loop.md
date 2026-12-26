# R8: Verification of the g1 and g2 learning loop after the fixes

Independent verifier. The worktrees were read-only:
- `wt-g1-learning-loop` at `aa4893ca`;
- `wt-g2-learning-loop` at `82265017`.

All experiments ran on copies in `/tmp/r8-scratch/{g1,g2}`. The probe scripts are in `/tmp/r8-work`:
- `kinds.cjs`: recallPlan kinds, old engine against new.
- `unitg.cjs` and `regr.cjs`: operation, scene-type and regrouping checks of borrowed panels.
- `expl.cjs` and `leak2.cjs`: explain fallbacks.
- `fb.cjs`: hint/panel duplication over every wrong choice.
- `order.cjs`: fuzz of `order()`.
- `ptap.cjs` and `ptap1.cjs`: jsdom tap window and re-ask, g2 and g1.
- `pclock.cjs`: jsdom check of a clock review task.

The R6 probes in `/tmp/r6-work` were rerun with `ROOT=/tmp/r8-scratch/g2`.

## Test suites

| Branch | Suite (`CACHE_BASE_REF=origin/main`, jsdom on `NODE_PATH`) | Without jsdom | Key test |
|---|---|---|---|
| g1 | **113/113 pass** | 113/113 | `early-learning-loop` ok: 395 checks |
| g2 | **113/113 pass** | 113/113 | `g2-learning-loop` ok: 9300 checks with jsdom; ok: 9253 checks plus a printed `SKIPPED (extra)` without it. `report-log` 40 checks on both branches. |

I also ran each new test against its round-1 or round-2 engine (`HEAD~1`), swapped in place and then restored. Both fail: g1 with an `AssertionError`, g2 with a crash. So the tests do catch the regressions.

## R6 P0/P1 in g2, and their g1 counterparts

| Finding | g2 | g1 |
|---|---|---|
| **P0-1**: re-teach borrowed the wrong method | **Verified fixed.** R6 `unit2.cjs`: wrong operation 7 → **0** (95 borrowed panels). Independent check (`unitg.cjs`): 0 operation mismatches and 0 scene-type mismatches, down from 7 and 1. Regrouping is correct: «٣٨ + ٢٨», «١٩ + ٢٨» and «٥٧٩ + ٢٠٢» go to «جمع عددين مع الحمل»; «٧٢ − ٤٦» goes to «طرح عددين مع الاستلاف»; the no-regroup cases go to the «دون» lessons. Three-addend tasks borrow only from the three-addend lesson. | **Verified fixed.** Scene-type mismatches 3 → **0** (the ten-bridge tasks that used the doubles lesson, and «١٥ − ٨»). 103 borrowed panels, 0 operation mismatches. 7 sources changed, all sensible. |
| **P1-1**: hint and panel print the same sentence | **Verified fixed.** R6 `p1.cjs`: life `l2-1-1` 344 → 192 characters, and `ar2-p2-14-reading` panel is now one story sentence plus «لِنَنْظُرْ مَرَّةً أُخْرَى». Across all 2,788 wrong choices, whole-sentence duplicates go to 0. Residual issues are listed under P2 below. | **n/a, confirmed.** g1 tasks have no `hint` or `why`. |
| **P1-2**: stray tap after «نكمل» | **Verified fixed.** R6 `p3.cjs`: the tap at 80 ms leaves the feedback empty, where it gave `g1-retry` before. | **Verified fixed.** It also covers the number-line tick and «أتحقق». |
| **P1-3**: lesson drive not in the default suite | **Verified.** Recall matching, duplication, length, the tap window, `order()` and the counted labels all run as pure checks without jsdom. The jsdom drive is an extra and prints SKIPPED. | n/a |

### The 350 ms tap window: fairness and keyboard

- **What starts the window.** `drawnAt` is set only in `drawStage()`. Its callers are `begin` and `nextStage`, so nothing else resets it.
  - Taps after a miss are not affected, because the stage is not redrawn. That includes a correct tap after «نتذكّر معًا» and a tap on the lit answer after the method.
  - The wrong-tap debounce (700 ms) is unchanged.
- **jsdom results, both branches:**
  - A correct tap at 360 ms counts.
  - On the re-asked question, a tap at 300 ms is silently ignored: no score, no feedback, no state change. The same tap at 400 ms gives «تذكّرناه هذه المرة» with the normal credit.
  - The final stars equal a run with no ignored tap.
- **Audio.** g1 autoplays the prompt on draw. Any tap after the audio ends is far beyond 350 ms after the draw, so the window cannot swallow it.
- **Speed of a real child.** A 6–8-year-old's real choice time, even on a re-asked question, is well above 350 ms. The window can only discard a tap, never score one as wrong.
- **Clock skew.** If the clock goes backwards (`now < drawnAt`), the tap is accepted.
- **Keyboard.** Focus goes to the question heading on draw, so a held or repeated Enter from «نكمل» lands on a non-button. A keyboard user has to Tab to a choice. Nothing is blocked: an activation inside 350 ms is ignored and the next one works.
- **Verdict: fair.**

### The answer moves on re-ask

- `order(task, current, avoid)` was fuzzed 60,000 times per branch with 2–4 options. Results:
  - every result is a permutation of the choices;
  - **the answer never stays in the avoided slot**;
  - for 3 or more options, it never repeats the last slot.
- jsdom: a 2-option re-ask moved the answer (slot 0 → 1 in g2, 1 → 0 in g1), and all choices were rendered.
- `score`, `stars`, `judge` and `plan` have **no diff**.
- `record()` changed only by the added `settled` guard. The stars and score logic is unchanged.

### recallPlan fallback

**Tasks that lost their re-teach panel entirely: 0 in g2 and 0 in g1** (`kinds.cjs`, every task including the foundations lessons).
- g2 math: 11 tasks moved from a borrowed lesson to the task's own `explain`. Arabic, English and life are unchanged.
- g1: unchanged counts.
- Tasks with no panel at all are all pre-existing and unchanged:
  - g2 math: 41. Every one has a hint, and the second miss gives the method and lights the answer, which is acceptable for this age.
  - g1: 18 math and 84 Arabic. These show only the generic retry, which is out of scope for this round.

The fallback still has two weaknesses, listed below as N1 and N2.

## New and residual issues (no P0, no P1)

- **N1 (P2, g2, new).** The `explain` fallback gives away the answer at the first miss, and then repeats it at the second miss.
  - **Where:** `recallPlan` in `g2/shared/early.js`.
  - **Why:** the clock lessons share the signature `clock|||`, so `m2-review-10` and `m2-book-review-10-1` have more than one candidate source lesson. That ambiguity makes the code use `explain`.
  - **Why the guard misses it:** the guard only looks for the answer string as one contiguous run. It misses:
    - a paraphrase: «القصير يدل على الساعة السادسة، والطويل على الدقائق: وعشرون دقيقة» for «السادسة وعشرون دقيقة»;
    - a number written as a word: «…تساوي ستًا» for ٦.
  - **Scale:** 7 tasks (6 clock tasks and 1 data table).
  - **jsdom (`pclock.cjs`):** the first-miss panel states the time. At the second miss the method line repeats the same sentence while the panel is still on screen. The repeat also affects the 27 explain-kind tasks from before this round.
  - **Fix:**
    - Add the minute and hour kind to `teachKey` for clocks, so the minutes lesson wins.
    - Or fall back to `cand[0]` before `explain` when `explain` contains every word of the answer.
    - On the second miss, collapse or clear `[data-recall]` when its text equals `task.explain`.
- **N2 (P2, g2).** `recallFeedback` leaves fragments in 3 English hints, and clause-level repeats remain.
  - Fragments:
    - `en2-u6-safe-actions`: «ارجع إلى المثال: Clap. تعني: صفق. Jump.» (the last word is left dangling);
    - `en2-u2-likes`: «…نضيف s إلى الفعل: ومع I…» (the example sentence is removed from the middle);
    - `en2-u15-height-talk`: «ارجع إلى المثال: هو طويل.» (the English example is gone).
  - Clause-level repeats (sentences split only at `.`):
    - `ar2-p1-13-book-skills`: «الْمُثَنَّى يَدُلُّ عَلَى اثْنَيْنِ» appears in both the hint and the panel;
    - `en2-u11-this-these`: the whole hint is two panel sentences joined with «،».
  - **Fix:** drop the hint when what remains is less than one complete clause, and also split at «،» and «؛».
- **N3 (P2, both branches).** The window is 350 ms for answers but 700 ms for Next.
  - A slow young double-tap of 350–500 ms can still score.
  - Consider 500 ms. That is still far below a real answer time.
- **P2 carried over:**
  - **g1 Arabic P2s:** «نعيده» appears twice, «أتقنت N» has no noun, and the kicker repeats the title. The author deferred these because they are tied to the audio index, so they are still open.
  - **g2 counted lines** in `waiting()` / `lessonsLabel()` are unvoweled, and they mix «دروس تنتظر» with «درسًا ينتظر» (both are acceptable).
  - **g2 headings:** `done3` «أحسنت، أتممت الخطوة!» (existing) says «أنت / الخطوة» while `done2` says «أحسنّا / الدرس». A teacher would make the best result the most specific one.
  - **Reported earlier, not changed:** the panel containing the answer, and the size of `early.js`.

## Arabic of the new lines (Palestinian grade 1–2 teacher)

- **`noteAgain`** «مَعَ كُلِّ مُحَاوَلَةٍ نَفْهَمُ أَكْثَرَ.»: warm and correct. It removes the double «نعيده».
- **`reviewKicker`** «أَسْئِلَةٌ مِنْ دُرُوسٍ سَابِقَةٍ»: correct, and it fixes kicker = title.
- **`lessonsLabel`:** درسًا واحدًا / درسين / ٣–١٠ دروس / ١١ درسًا / ١٠٠ درس are all correct.
- **Tashkeel** checked line by line on all 37 `LOOP_TEXT` lines: no errors. Examples: «جَرِّبِ اخْتِيَارًا آخَرَ», «تَذَكَّرْنَاهُ هَذِهِ الْمَرَّةَ», «وَسَنَتَذَكَّرُهُ», «الْمُضِيءَ».
- **AUDIO.md:** all 37 rows match `LOOP_TEXT` exactly (checked by script).

## Other R6 P2s in g2

All of these were verified:
- one `cancel` listener (also in g1);
- `aria-live` on the panel;
- `text-align:start`;
- the summary wraps;
- the star outline `#87907b` (also in g1).

Cache tokens: `ll1` and `ll2` are not on `origin/main` (main uses `early.js?v=p1ux2`), so reusing them is safe.

## Not checked
- No real browser: layout and timing on a device were not checked.
- Backend: not run, because no backend file changed.
- R2's H1 (recorded g1 audio): not rechecked, out of scope.

## Verdict
- **g1 (`aa4893ca`): ready.** Every R6 counterpart is verified, and only P2s remain.
- **g2 (`82265017`): ready.** P0-1, P1-1, P1-2 and P1-3 are verified. N1 is a small follow-up worth doing: 7 clock and data tasks show the answer in the first-miss panel.
