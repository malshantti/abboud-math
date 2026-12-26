# W2 — Grade-1 learning loop (`g1/shared/early.js`)

Branch `claude/g1-learning-loop` in the worktree `/home/claude/wt-g1-learning-loop`. It is based on `origin/main` at `6210126c`. Nothing has been pushed and no PR is open.

Commits:
- `ab415d4f` g1 audio: learning-loop phrases in `G1_AUDIO.ENGINE`, plus `AUDIO.md`.
- `74b62328` g1 early: the learning loop, the sticky action bar, the clear zero, and `tests/early-learning-loop.cjs`.
- `53d97f02` g1: cache version `ll1`, covering the 4 `index.html` files and the 4 `sw.js` files.

Spec followed: C-pedagogy-engines.md §3, with B-ux-a11y-perf P0-1 and P0-2. All five requested parts are implemented, the review queue included. Deviations from the spec are listed at the end.

## Behaviour: before → after

| Moment | Before | After |
|---|---|---|
| Correct on the first tap | «رائع!» plus the explanation | Unchanged: «رائع!» plus the explanation, full credit. This is the **only** place «رائع» is shown or played. |
| First wrong tap | A generic «لننظر مرة أخرى…». The wrong option was **disabled, even with only 2 options**, which gave the answer away. | Hint text (content `choice.why` → `task.hint` → the existing retry line), and the **«نتذكّر معًا»** panel opens under the task. The panel re-shows the lesson's teaching steps: text, speaker and picture. Audio plays the retry phrase, then «نتذكّر معًا», then step 1. The wrong option is disabled only when there are 3 or more options; with 2, both stay enabled and the wrong one gets a small shake. The task is queued to come back at the end, and the progress bar and «الخطوة x من y» grow by one. |
| Correct after the re-teach | «رائع!» | «صحيح، فكّرنا مرة أخرى فوجدناه.» plus the explanation, with no credit. |
| Second wrong tap | The prompt was replayed. | **«هكذا نفكّر:»** plus `task.explain` (the method), and the correct option **lights up**. The light is a pulsing blue ring (`g1-reveal`, `aria-describedby` pointing to the method text). The line «نلمس الجواب المضيء لنكمل.» follows; for basket tasks it is «نضع هذا العدد في السلة، ثم نتحقّق.». On the number line, the right tick lights up. A further wrong tap repeats the method; nothing is disabled. |
| Tap on the lit answer | — | A neutral line: «هذا هو الجواب. سنعود إليه بعد قليل.», or «هذا هو الجواب.» on a returned task. No praise, no credit. |
| Returned task (end of the lesson) | Did not exist | Right on the first tap: «أحسنّا، تذكّرناه هذه المرة.», half credit. Wrong: straight to the method, and it never returns a second time. |
| End of the lesson | Always «رائع! أتممنا الخطوة.» with the celebrate picture | Score = first-try credit. **Stars**: 3 at 90 or above, 2 at 70 or above, otherwise 1. 3 stars: «رائع! أتممنا الخطوة.» (existing clip) + «أتقنّا الدرس.» + celebrate picture. 2 stars: «أحسنّا! أتممنا الدرس.». 1 star: «أتممنا الدرس. نعيده لنتقنه.». Below 3 stars the encourage picture is used. **Not mastered** (below 80): «نحاول مرة أخرى» (primary) and «نكمل رحلتنا». Mastered: «الدرس التالي» and «نكمل رحلتنا». If an earlier best is higher, it is shown under the result. |
| Adventure / review round | «رائع!» always | The same score and stars. The headings are «أحسنّا! أتممنا الجولة.» and «أتممنا الجولة.». |
| Home «نجومي» | The number of completed lessons | The sum of real stars, plus «· أتقنت N». A legacy record without a score counts as 1 star. |
| Lesson node | Check mark when done | The check mark, plus a 1–3 small-star row when the lesson is scored, plus a «نتذكّره» leaf badge when a review is due. The aria-label adds «نجمتان من ثلاث» and «يحتاج تذكّرًا». |
| «نتذكّر» review | Did not exist | A home card «نتذكّر ما تعلّمنا» shows when anything is due, with a count («درس واحد / درسان / N دروس ينتظر…») and the button «نتذكّر الآن». The round takes up to 3 due lessons × 2 random tasks, shuffled, with no teaching steps first. A miss still re-teaches that task's own lesson. Per lesson: all first-try correct → pass, otherwise fail. The round never changes `completed` or `best`. |
| Parent report | Table: lesson / «مكتمل» | Columns «أفضل نتيجة» (`N٪ · متقن`, or «مكتمل» for legacy), «النجوم», «موعد التذكّر» («اليوم / غدًا / بعد N أيام»). The recommendation first names a due lesson, then a weak one (best below 80), then the next new one. A note explains the 80% mastery rule and the 1/3/7-day rhythm. |
| «نكمل» / «أتحقق» position (P0-1) | At the end of a stage about 1,100 px tall; focused with `preventScroll`, so off-screen at 1440×813 | Both sit in a **sticky action bar** at the bottom of the dialog (`.g1-actionbar`, `position:sticky;bottom:0`; the bar hides itself when empty). The basket «أتحقق» moved there too. Next is focused without `preventScroll` and pulses twice (reduced-motion safe). The feedback is scrolled into view (`scroll-padding-bottom` keeps it clear of the bar). |
| Lone zero (P0-2) | «٠» at 48 px looks like a dot | A visible rotated lozenge with the word «صفر» under it, in the basket counter and in the lab apple counter. The basket counter also has the label «في السلة:». |

Mastery shown on a node = best ≥ 80, unless a review entry has reset the lesson to box 0 (a failed review visibly re-opens it, as in the spec).

## Review schedule (`BOX_DAYS=[1,3,7]`)

| Event | Result |
|---|---|
| Lesson below 80 | `weak`: box 0, due tomorrow (start of day, local time). |
| Lesson ≥80 with a miss, no entry yet | `strong`: box 1, due in 3 days. |
| Lesson ≥80 and an entry exists | `pass`. |
| Lesson at 100 with no entry | No entry. |
| Review round, lesson passed | `pass`: the next box (3 days, then 7). Passing from the last box graduates the lesson (entry removed). |
| Review round, lesson failed | `fail`: box 0, due tomorrow. |
| Adventure miss | Schedules only lessons the child has **already completed**: `fail` if an entry exists, `weak` otherwise. Unstarted lessons are not queued. |

## Storage format: additions only, still `version:1`

```js
{ version:1,
  completed:{ [id]:{ at, attempts,          // unchanged meaning (first completion, taps in that session)
                     best?:   0..100 int,    // best lesson score
                     plays?:  1..10000 int,  // finished sessions of this lesson
                     masteredAt?: ISO string // first time best ≥ 80
  }},
  rounds, last,
  review?:{ [id]:{ box:0..2, due:ms-epoch int, n:0..10000 } } }  // written only when non-empty
```

How `normalize()` treats the data:
- Each new field is copied only when valid. Malformed input still returns exactly `{version:1,completed:{},rounds:0,last:null}`.
- Legacy saves load unchanged, with no `review` key.
- The input is never mutated.
- Normalization is idempotent.

Compatibility caveats:
- An old cached `early.js` on another device drops `best`, `plays`, `masteredAt` and `review` on its next save. Completion is kept. The `ll1` cache bump limits this.
- `backend/app/Support/ProgressMerge.php` does not merge g1 blobs, because they have no `done` key. g1 stays last-write-wins across devices, as it was before. Merging `completed` and `review` there is a separate backend follow-up.

## New exports (`window.G1_PROGRESS`, still frozen)

- Functions, all pure and testable in `vm` without a DOM: `normalize`, `score`, `stars`, `schedule`, `dueList`, `judge`.
- Constants: `MASTERY`, `BOX_DAYS`, `REVIEW_LESSONS`, `REVIEW_PER_LESSON`.
- `judge(state, correct, {requeue, options})` is the answer state machine. The DOM `answer()` follows it.

## Needs recording

Microsoft neural voice `ar-SA-HamedNeural`, built with `node g1/shared/voice/build.cjs math arabic english life`.

Recording was not possible here:
- `edge_tts` is not installed.
- In a temporary venv, `speech.platform.bing.com` is refused by this session's egress proxy (HTTP 403).

All 13 phrases are in `G1_AUDIO.ENGINE`, so the next build records them. A dry run reports exactly 13 new clips per subject (the same 13 shared clips). Until then the UI shows the text and skips the missing clip silently.

| Key | Spoken (voweled) |
|---|---|
| goodRetry | صَحِيحٌ، فَكَّرْنَا مَرَّةً أُخْرَى فَوَجَدْنَاهُ. |
| recovered | أَحْسَنَّا، تَذَكَّرْنَاهُ هَذِهِ الْمَرَّةَ. |
| recall | نَتَذَكَّرُ مَعًا. |
| method | هَكَذَا نُفَكِّرُ. |
| tapIt | نَلْمِسُ الْجَوَابَ الْمُضِيءَ لِنُكْمِلَ. |
| buildIt | نَضَعُ هَذَا الْعَدَدَ فِي السَّلَّةِ، ثُمَّ نَتَحَقَّقُ. |
| answerIs | هَذَا هُوَ الْجَوَابُ. |
| guided | هَذَا هُوَ الْجَوَابُ. سَنَعُودُ إِلَيْهِ بَعْدَ قَلِيلٍ. |
| done2 | أَحْسَنَّا! أَتْمَمْنَا الدَّرْسَ. |
| done1 | أَتْمَمْنَا الدَّرْسَ. نُعِيدُهُ لِنُتْقِنَهُ. |
| roundDone2 | أَحْسَنَّا! أَتْمَمْنَا الْجَوْلَةَ. |
| roundDone1 | أَتْمَمْنَا الْجَوْلَةَ. |
| reviewIntro | نَتَذَكَّرُ مَا تَعَلَّمْنَا. |

Already recorded and reused:
- `good` («رَائِعٌ!», first try only).
- `done` (3 stars).
- `retry`, `retryBuild`, `retryLine` (first-miss hint).
- All `step.text` clips (the re-teach).
- All `task.explain` clips (the method).

Because of this reuse, the core loop already has audio for the re-teach and the method today. Only the short framing lines are silent until the build runs.

Optional follow-up: record the static strings «في السلة:», «صفر», the finish notes and the report text. A child does not need them: the counter shows the lozenge and the finish screen shows the stars.

## Files changed

- `g1/shared/early.js`
  - Pure helpers and the `normalize` extension.
  - Session model: `steps` + `items` + `results` + `mode`.
  - `judge`-driven `answer()`, the re-teach panel, method and reveal, requeue.
  - `finish()` with scoring, stars, mastery and scheduling.
  - Review mode and home card; stars on nodes, summary and report.
  - Sticky action bar and zero rendering.
  - After a saved finish, pressing Esc re-renders home so the stars are current.
- `g1/shared/early.css`: one appended block (`ll1`). It covers the action bar, the method/neutral feedback, `g1-reveal` and `g1-shake`, the recall panel, the zero lozenge, stars, the due tag and the review card. All animations fall under the existing reduced-motion rule. Selectors are prefixed with `.g1-page` so they beat `assets/early/early-ui.css`, which is **not** modified because g2 shares it.
- `g1/shared/audio.js`: 13 `ENGINE` phrases.
- `g1/shared/AUDIO.md`: documents the loop phrases.
- `g1/{math,arabic,english,life}/index.html`: `early.js`, `early.css` and `audio.js` now load with `?v=ll1`.
- `g1/{math,arabic,english,life}/sw.js`: the same `F` entries, and `V` suffixed with `-ll1`.
- `tests/early-learning-loop.cjs`: new, 163 checks, plain `node` + `vm`. It covers:
  - legacy and malformed loads, and validation of the new fields;
  - score and stars, and the schedule chain through to graduation;
  - `judge`: no praise after a miss, no disabling with 2 options, reveal at level 2, requeue rules;
  - a simulated lesson (92);
  - source guards: `ENGINE.good` and «رائع» appear only on the first-try branch, disabling only through `verdict.disable`, `next.focus()` without `preventScroll`, the sticky bar and the zero;
  - every played engine key exists, is voweled and is not gendered.

## Tests

- `for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f …` → **all 113 pass**, the new file included. It also passed before the change.
- **Extra DOM smoke runs**, not committed. They ran in a throwaway jsdom harness in `/tmp/g1ll` against the real `index.html` script lists of all 4 subjects. Verified:
  - miss → re-teach panel plus audio queue;
  - second miss → method plus lit option or tick;
  - 2-option tasks never disabled, and no «رائع» after any miss;
  - requeue grows the step count;
  - finish at 92 → 3 stars, at 75 → 2 stars with «نحاول مرة أخرى», at 0 → 1 star;
  - replay → best 100 and `masteredAt` set;
  - review card → review round → schedule updated with `completed` untouched;
  - adventure → rounds+1 and no queue for unstarted lessons;
  - report rows;
  - basket and lab counters show «صفر» at zero.

## Known limits and next steps

1. **No real-browser visual check.** No Chromium or Playwright is available here, and the remote browser cannot open localhost. The sticky bar, the lozenge and the recall-panel sizes are written to the B-audit measurements but were not screenshotted. Check them at 1440×813, 390×844 and 360×640 before merging, especially:
   - the recall panel with large symbol scenes;
   - the bar over the basket on small phones.
2. **Short lessons score coarsely.** Many Arabic and English lessons have 1–2 graded tasks; 339 of the 505 Arabic tasks have only 2 options. In a 2-task lesson, one miss that is recovered later gives 75: 2 stars, not mastered, review tomorrow. That is pedagogically defensible but strict. The content follow-up (spec §3.9) is ≥4 tasks per lesson and ≥3 options where possible.
3. **No content uses `choice.why` or `task.hint` in g1 yet** (count: 0). The engine supports them, and they are the biggest remaining quality gain: misconception-specific feedback. Each needs a voweled `sayWhy` / `sayHint` and a build run.
4. The review round does not mix in `unit.bank` items for math. The spec's "if 3 or more lessons are due, change the hero subtitle" is not done; the review card alone is the cue.
5. `mostawa/index.html` loads `g1/shared/audio.js?v=most1`. It was not bumped on purpose: mostawa uses none of the new phrases, and a stale copy is harmless.
6. Returning home after the finish screen by Esc now re-renders. Closing a dialog in the middle of a lesson saves nothing, as before.
7. **Port to g2** (`g2/shared/early.js` is a drifted fork). It has `task.hint`, its own `requeued` Set, `G1_PROGRESS={normalize}` and no audio or `kind`. A port needs:
   - the pure helpers and `normalize` additions, copied verbatim; `grade-two.cjs:195-197` already checks the same malformed shapes;
   - `judge()`-driven answers that reuse its hint text as the level-1 line;
   - its own requeue replaced by `items`/`results`;
   - finish, stars, review card and report;
   - the CSS block;
   - the test pointed at g2 (`tests/early-learning-loop.cjs` reads the g1 file path; make it loop over `g1` and `g2`).

   A better route is to merge the two forks into one engine first (B-audit P0-3).
8. Spec deviations:
   - The field is named `masteredAt`, not `ms`, as the brief asked.
   - `BOX_DAYS=[1,3,7]` instead of `[1,3,7,14,30]`, as the brief asked.
   - The two positions on a 2-option task are not reshuffled after a miss: moving buttons under a 6-year-old's finger was judged worse.
   - The 3-star finish reuses the recorded «رائع! أتممنا الخطوة.» so that the most common end screen keeps its audio today.

## Round 2 — fixes after the independent review (R2-review-g1-loop.md)

Commit `34a5c58f` on `claude/g1-learning-loop`. Nothing pushed.

| Review item | Fix |
|---|---|
| M1 replay advances review boxes | New pure `G1_PROGRESS.plan()` holds every end-of-session decision; `finish()` only renders. In a lesson: below 80 → weak (tomorrow); ≥80 with an entry → `pass` **only if due**; not due and box 0 → `strong` (3 days); otherwise unchanged. Tested: replays the same day never move or graduate a lesson. |
| M2 double tap on a wrong answer | New pure `record()` drives `answer()`: a wrong tap within `TAP_GAP=700 ms` of the previous miss is ignored (not counted). A quick right tap is never ignored. |
| L3 double tap on «هَيّا نجرّب» | `nextStage()` ignores taps within 700 ms of drawing the step. |
| M3 empty or non-responsive re-teach | New pure `recallPlan()`: drops trace steps, «ألمس كل شيء…», generic lines («أجيب عن أسئلة الوحدة.», «أراجع.», «أقرأ.», «أسمع، ثم أرتّب.», «أعدّ، ثم أختار.») and `recall:false`. Unit-review lessons borrow the teaching of the unit lesson with the same task (prompt + answer, then prompt). Otherwise the task's `explain`, **unless it writes the answer** (e.g. «في السلة ٣.», dictation «الترتيب: رَ ا»); then no panel, the hint and the prompt replay. |
| M4 1–2-task lessons | Re-ask only if at least one other task comes between. **Short-lesson rule** (fewer than 3 original tasks): a missed task the child then gets right without the reveal (right after the re-teach when there is no re-ask, or on the re-ask) earns 0.75. One slip in a 1-task lesson = 75 = 2 stars, not mastered, back tomorrow. 2-task with one slip = 88 (2 stars, mastered, 3-day check). Lessons with ≥3 tasks keep 0.5. The lit answer always earns 0. Documented in code and in the parent report caption. |
| M5 basket stuck after the method | The basket is filled with the right count, the task concludes (no credit), «نكمل» opens; audio = method, «في السلة N.» (recorded explain), «نُكْمِلُ مَعًا.». |
| M6 close during save | `if(ok)state=next` before the session check; if the dialog was closed, home re-renders with the new state. jsdom: Esc during a 200 ms save keeps L0 after the next lesson. |
| L1 plurals | Pure `daysLabel()`: اليوم / غدًا / بعد يومين / بعد ٣ أيام / بعد ١١ يومًا. (`ar-count.js` is not loaded by g1 pages, so the same rule is inlined.) |
| L2 false promises | Adventure: «نتعلّم ما أخطأنا فيه في دروس رحلتي.» (unstarted lessons, bank items). «وسنتذكّره معًا بعد أيام» only when a review entry exists. «هذا هو الجواب. سنعود إليه بعد قليل.» only when the task really has a copy coming back; otherwise «هذا هو الجواب.». |
| L4 sound-off toggle | All automatic feedback (answers, method, re-teach, finish) uses `autoplay`; speaker buttons always play. |
| L5 report | Legacy lessons show 1 star (as home); caption explains full / half / three-quarter credit; the "redo" advice only names a weak lesson still at box 0. |
| L6 clock skew | `normalize(raw, ids, now)` clamps `due` to at most 8 days ahead. |
| CSS | Safe-area padding removed from the floating dialog's action bar. |
| H1 audio | Still no network for edge-tts (13 phrases remain unrecorded). Reduced dependence: two existing clips (`/mostawa/`, same voice) added as `ENGINE.goOn` «نُكْمِلُ مَعًا.» and `ENGINE.partDone` «أَنْهَيْنَا جُزْءًا، هَيَّا نُكْمِلُ.», indexed offline for the 4 subjects (build run with TTS stubbed: exactly +2 entries per index, `audio-index.js?v=ll1`). Fallbacks: lit answer → `goOn`; non-3-star finishes → `partDone`; review card → `goOn`. The finish screen and review card now always have a speaker that replays that phrase, and icon buttons (↻ retry, house = رحلتي, arrow = next lesson; ↻ on «نتذكّر الآن»; leaves count the due lessons; a finger icon on «نلمس الجواب المضيء»). |

Still unrecorded (exact list kept in `AUDIO.md` and checked by the test against the four indexes): `goodRetry`, `recovered`, `recall`, `method`, `tapIt`, `buildIt`, `answerIs`, `guided`, `done2`, `done1`, `reviewIntro`, `roundDone2`, `roundDone1`. Record with `node g1/shared/voice/build.cjs math arabic english life` from a machine with egress; the fallbacks then step aside automatically.

Tests: `tests/early-learning-loop.cjs` now calls the real `record()`, `plan()`, `recallPlan()`, `daysLabel()` and `normalize(…, now)` (267 checks: double tap, re-ask gap, short-lesson credit, replay not due / due, weak redo, adventure completed vs unstarted vs bank, review pass/fail, clamp, recall filtering and fallbacks). jsdom is not resolvable from the repo, so no DOM test is committed. All 113 `tests/*.cjs` pass with `CACHE_BASE_REF=origin/main`.

jsdom checks were run outside the repo (`/home/claude/scratch-w2r2/`, reusing the reviewer's harness with a mock clock):
- All 452 lessons with a miss on every task: 0 errors, all finish, 0 «رائع» after a miss.
- Plus the A–H scenarios: 1-task lesson = 75 / 2 stars; fast double tap stays at «نتذكّر معًا»; double «هَيّا نجرّب» advances one step; three replays leave box 1 untouched; basket auto-fill; Esc during save; recall for `m-book-review` shows unit teaching; trace never in the panel; report dates; adventure note; no-audio run.

Not done: L7 (record a weak entry on quitting after misses). A real-device visual pass is still required: 360×640, 390×844, 1440×813, the new icon buttons and the review card.

## Round 3: the same bugs as R6 (g2 review), fixed in grade 1

Commit `aa4893ca` on `claude/g1-learning-loop`. It is added on top of `34a5c58f`, and history was not rewritten. Not pushed.

Cache token: unchanged, `ll1`. The changed loaded files are `g1/shared/early.js` and `g1/shared/early.css`. Both were already `?v=ll1` in the four pages and the four `sw.js` files, so no page or worker changed.

Files: `g1/shared/early.js`, `g1/shared/early.css`, `tests/early-learning-loop.cjs`.

| R6 finding | In g1? | What I did |
|---|---|---|
| **P0-1**: `recallPlan` borrows by prompt + answer, then by prompt alone | Yes, same code. On g1 math, 3 borrowed panels had another scene type: `m-book-review-8-1` and `-8-2` ten-bridge tasks took the «doubles» lesson (symbol tasks); `m-book-review-9-1` «١٥ − ٨» took the pictured «الرجوع إلى عشرة» method. One more matched only by a coincidental answer: «٤ + ٣» took the zero lesson, whose «٧ + ٠» also answers ٧. | Same rule as g2. Borrow only from a sibling that has a task with the same prompt **and** the same `teachKey`: scene type, operation, crossing ten or borrowing, and zero. The source order is: identical scene first, then the same answer, then a single candidate. If several candidates remain, use the task's own `explain` (it must not write the answer). Otherwise use the first same-signature lesson. Math still has 103 borrowed panels, now with 0 signature mismatches. The sources that changed: «٤ + ٣» → `m-3-2`; «٦ − ٠» → `m-4-zero-column`; the ten-bridge tasks → `m-8-ten-transfer`; «١٥ − ٨» → `m-9-1`; the `m-book-review-9-2` operation task → `m-9-2`. The new tests fail on the round-2 engine: the first failure is «٤ + ٣» taking the zero lesson. |
| **P1-1**: hint and panel repeat a sentence | No. g1 tasks have no `hint` or `choice.why`. I checked all 1,444 g1 tasks: 0 have a hint or `why`. The first-miss feedback is the generic `RETRY_TEXT`, so nothing is duplicated. | No change. |
| **P1-2**: a stray tap right after «نكمل» is scored | Yes, same gap. | `ANSWER_GAP = 350` and `settled()`. `record()` ignores any tap within 350 ms of `core.drawnAt`, and `answer()` checks the same. The number-line tick and «أتحقق» handler returns before lighting a tick. All are pure-tested (the tap is ignored and changes nothing), with source guards on `answer()` and on tick/build-check. A jsdom smoke run (a scratch script outside the repo) on all four subjects added a tap 80 ms after each question. With the new engine, 38 such taps were ignored (math 6, arabic 2, english 10, life 20), with no script errors and the saved progress unchanged in shape. The old engine ignored none of them. The smoke driver finished lessons in arabic, english and life only, not math; the math panels are covered by the content test instead. |
| P2: re-asked task keeps its answer slot | Yes. `order()` only avoided the previous question's slot. The re-asked copy comes at the end of the session, so it could land on its first slot. | `order(task, current, avoid)`. `drawStage` stores `item.slot`, and the re-asked copy avoids it. Tested for 2, 3 and 4 options. |
| P2: cancel listeners pile up | Yes, the same `{once:true}` listener was added in every `begin()`. | One listener per drawn dialog, in `render()`. Tested. |
| P2: empty-star outline 1.6:1 | Yes, same colour. | `#87907b`, 3.33:1 on white. |

**Arabic P2s from R6 (finish note «نعيده» twice, «أتقنت N» with no noun, review kicker = title): not changed in g1.** Each exists in g1 too. g1's display lines are paired with recorded or to-be-recorded `AU.ENGINE` phrases, and changing them touches the audio index. They are a g1 follow-up for the owner. The same fixes are in g2 (see W6, Round 2).

**Tests**
- `tests/early-learning-loop.cjs`: **395 checks**, up from 267. They cover the signature cases, real g1 math content (every borrowed lesson has a same-prompt, same-signature task), the tap window, `order()` avoid, and the listener and tap-guard source checks.
- Full suite `CACHE_BASE_REF=origin/main`: **113/113 pass**.
- `report-log.cjs` with jsdom: 40 checks pass.

**g4/g5/g7 files touched:** none.
