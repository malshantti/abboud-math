# W6 — Grade 2 learning loop (Team G2)

Worktree: `/home/claude/wt-g2-learning-loop`, branch `claude/g2-learning-loop` (3 local commits on top of `origin/main` 6210126c; not pushed, no PR).
Cache token: `ll2`.

## Commits
- `72915da4` g2: port the grade-1 learning loop to the grade-2 engine (`g2/shared/early.js`, `early.css`, new `AUDIO.md`)
- `4b15279c` g2: bump math, arabic, english and life caches for ll2
- `ba8cbd54` tests: g2 learning loop, with a jsdom drive of every g2 lesson

## Files changed (12 files, +530 / −44)
| File | Change |
|---|---|
| `g2/shared/early.js` | Learning loop ported (behaviour, not g1 text). ~+190/−30. |
| `g2/shared/early.css` | Appended an `ll2` block: sticky action bar, method/neutral feedback, lit answer, shake, re-teach panel, stars, «نتذكّر» card, due tags, finish actions. Uses g2's own variables; no safe-area padding. |
| `g2/shared/AUDIO.md` | New. Audio notes in the style of `g1/shared/AUDIO.md`: g2 has no Arabic engine audio; lists every new `LOOP_TEXT` line as not recorded. |
| `g2/{math,arabic,english,life}/index.html` | `early.js?v=` and `early.css?v=` → `ll2`. |
| `g2/{math,arabic,english,life}/sw.js` | `V` suffixed `-ll2`; same `?v=` in `F`. |
| `tests/g2-learning-loop.cjs` | New test (static + jsdom drive). |

`art.js` was not changed: no new icons were needed beyond those g2 already has (`finger`, `arrow`, `close`, …). `assets/engine/*` not touched. `tools/bump-sw.py` not run.

## What the engine now does (all four g2 subjects share `g2/shared/early.js`)
- **Praise only on first-try correct.** «أحسنت!» + explanation only when the verdict is `good`. A right answer after a miss gets a neutral line («صَحِيحٌ، فَكَّرْنَا مَرَّةً أُخْرَى فَوَجَدْنَاهُ.», «هَذَا هُوَ الْجَوَابُ.» …). Finish heading uses «أحسنت» only at three stars.
- **First miss:** shake, «لِنَنْظُرْ مَرَّةً أُخْرَى.» + hint (`choice.why` → `task.hint` → lesson `hint`, else «جَرِّبِ اخْتِيَارًا آخَرَ.») + «سَنَعُودُ…» only when the task is really re-queued, and a «نَتَذَكَّرُ مَعًا» re-teach panel built by `recallPlan()` from the lesson's own teaching steps (generic g2 steps such as «أقرأ السؤال…», «أجيب عن أسئلة الوحدة», «أراجع» are filtered, voweled or not), borrowing a unit sibling's steps, or falling back to `task.explain` unless it writes the answer.
- **Second miss:** «لَا بَأْسَ، نَتَعَلَّمُ مَعًا:» + `task.explain` + «نَخْتَارُ الْجَوَابَ الْمُضِيءَ لِنُكْمِلَ.»; correct option lit (`g1-reveal`, `aria-describedby` to the feedback).
- **Two-option tasks never disable an option**; 3+ option tasks disable (and cross) only the wrong pick.
- **Missed questions re-asked later** in the session (only if at least one other item sits between), shown with «نَعُودُ إِلَى سُؤَالٍ أَخْطَأْنَا فِيهِ.».
- **Scoring:** first-try only; stars 3/2/1 at ≥90/≥70/else; mastery 80; lessons with fewer than 3 tasks give 0.75 credit for a self-fix; a re-asked task answered right gives 0.5. Best score, plays and masteredAt kept.
- **Review queue:** missed (non-mastered) lessons go into boxes due after 1/3/7 days; mastered first time leaves the queue. Subject home shows stars, «أتقنت N», due tags on lesson buttons and a «نتذكّر ما تعلّمنا» card with «نتذكّر الآن», which runs a short mixed review round (does not touch `completed`).
- **Pure functions** exported on `window.G1_PROGRESS`: `normalize, score, stars, schedule, dueList, judge, record, plan, recallPlan, daysLabel` + constants. `plan()` decides lesson / adventure / review outcomes.
- **Debounce:** ~~taps within 700 ms (`TAP_GAP`) of the previous answer or of «هَيّا نجرّب»/«نكمل» are ignored.~~ [Correction, round 2: in round 1 this held only for the Next button (a second tap on «هَيّا نجرّب»/«نكمل» within 700 ms of drawing the step) and for a second *wrong* tap within 700 ms of a miss. A tap on an answer right after «نكمل» was scored (R6 P1-2). Since round 2, answer taps within 350 ms (`ANSWER_GAP`) of a question appearing are ignored too.]
- **Save-on-close fix:** state only updates after `writer()` resolves true; closing the dialog (Esc/cancel) while a save is pending re-renders when the save lands; a following lesson no longer overwrites it.
- **Sticky action bar** (`.g1-actionbar`, `position:sticky;bottom:0`), Next gets focus after an answer.
- **Adventure** («رحلتي») keeps each task's source lesson; it counts a round and does not mark lessons complete.
- **Parent report:** columns «أفضل نتيجة», «النجوم», «موعد التذكّر»; recommendation names a due lesson, then a weak one, then the next new one.
- Kept from g2: its own content and voice, random choice order, the reference panel in lesson mode, `BUSTAN_REPORT` logging, «لَا بَأْسَ» lead.

## Audio / sound toggle
g2 has no Arabic engine audio and no sound toggle; English clips are tap-only. So "feedback audio respects the sound toggle" has nothing to apply to: the engine plays no sound (test asserts no `AU.`, `speechSynthesis`, `new Audio`, `.play(`, `autoplay` in `early.js`). No audio was generated or recorded. All 18 new lines are listed in `g2/shared/AUDIO.md` as not recorded (test checks the list equals `LOOP_TEXT` keys).

## Storage
Blob stays `version:1`. New fields are optional: `completed[id].best/plays/masteredAt`, top-level `review:{id:{box,due,n}}`. Old blobs (`{at,attempts}` only) load unchanged; malformed input still normalises to exactly `{version:1,completed:{},rounds:0,last:null}` (checked by `grade-two.cjs` and the new test). No migration is written.

## Tests
- Full suite `for f in tests/*.cjs; do CACHE_BASE_REF=origin/main node $f …; done`: **113 files, no FAIL** (112 baseline + new).
- `tests/g2-learning-loop.cjs` default run (jsdom not resolvable from the repo): `ok: 3350 checks (jsdom not installed; lesson drive skipped)`.
- With jsdom (`NODE_PATH=/tmp/g1ll/node_modules node tests/g2-learning-loop.cjs`, ~75 s): **ok: 3397 checks**. Drove every g2 lesson (units of both terms + foundations) with a miss on every task, and a second miss on every third task and every re-asked task:
  - math 97 lessons / 1237 task screens; arabic 95 / 568; english 160 / 774; life 55 / 258.
  - No script errors, no praise after any miss, only 3+ option tasks disable, second miss always lights the right answer, every lesson saved below mastery and queued for «نتذكّر», save round-trips through `normalize`.
  - Finish headings: «أتممنا الدرس. نعيده لنتقنه.» for most; «أحسنّا! أتممنا الدرس.» (2 stars) for 1 math and 10 english short lessons, from the 0.75 self-fix credit — as specified.
  - Scenarios: legacy save loads without a write; perfect lesson = 3 stars; review card + review round; adventure; Esc during a 200 ms save; double tap within 700 ms; double tap on «هَيّا نجرّب».
- `grade-two.cjs` pass, `sw-versions.cjs` ok (501 refs), `cache-updates.cjs` pass (note: it only inspects g6/g8, so g2 cache bumps are covered by `sw-versions.cjs`, `grade-two.cjs` and the new test).
- Backend: `backend/vendor` does not exist, so `php artisan test` was not run. No backend file was changed.

## Not done / limits
- No real-browser visual check (layout, sticky bar on a phone, RTL) — only jsdom.
- No audio recorded or generated (by rule); lines listed in `AUDIO.md`.
- g2 content has no `choice.why`, so hints come from `task.hint` / lesson `hint`; 26 math review lessons and some Arabic drills have only generic teaching steps, so their re-teach panel borrows unit steps or uses `task.explain`.
- Not ported: "quit while weak" handling beyond the save-on-close fix; no zero lozenge (not in the brief).
- jsdom is not a repo dependency, so the lesson drive is skipped in the default suite run. Adding it would be a dev-dependency decision for the owner.

## Risks
- A device still running the old cached `early.js` (before the `ll2` service-worker update lands) normalises a blob down to `{at,attempts}` on its next save, dropping `best/plays/masteredAt/review`. No crash; the data is just lost for those lessons. Mitigated by the `ll2` bump.
- Backend progress merge does not merge g2 blobs field by field (last write wins, as before; not changed here). New fields travel inside the same blob, so two devices can still overwrite each other's review queue.
- `early.js` diff is moderate (~220 lines) in one file shared by four subjects; g1 and g2 engines remain separate.

## g4/g5/g7 files touched
None.

## Round 2: fixes after the independent review (R6-review-g2-loop.md)

Commit `82265017` on `claude/g2-learning-loop`, on top of the three round-1 commits. Not pushed, no PR. Cache token unchanged: `ll2`. Only `g2/shared/early.js` and `g2/shared/early.css` changed among the loaded files, and both are already `?v=ll2` in the four pages and the four `sw.js` `F` lists with `V` ending `-ll2`. No new token, no `index.html` or `sw.js` edit.

Files: `g2/shared/early.js`, `g2/shared/early.css`, `g2/shared/AUDIO.md`, `tests/g2-learning-loop.cjs`.

| Finding | What I did |
|---|---|
| **P0-1**: borrowed re-teach shows the wrong operation | `recallPlan()` borrows a unit sibling's steps only if that lesson has a task with the **same prompt and the same signature**. The signature comes from the new pure `teachKey(task)`. It covers: the scene type; the operation (`+ − × ÷`, from `scene.value`, `operator` or `op`); carrying or borrowing, computed column by column when the task asks for a result; and a zero operand (or `a − a`). The source is picked in this order: an identical task (same scene) first, then the same answer, then a single candidate lesson. If several lessons match and none is preferred, the task's own `explain` is used (still guarded against writing the answer). Only if there is no such explanation is the first same-signature lesson used. A task with no matching signature never borrows. **Math effect:** unit-borrowed panels went from 106 (7 with the wrong operation, 8 counting a scene-type mismatch) to 95 (0 mismatches). `explain` went from 27 to 38, and `none` stayed at 41. All 7 R6 cases now borrow from a subtraction lesson for subtraction, or an addition lesson for addition. Carrying and borrowing tasks now go to the «مع الحمل» / «مع الاستلاف» lessons, not «دون». |
| **P1-1**: hint and panel print the same sentence | New pure `recallFeedback(hint, steps)` (exported). **Hint:** every sentence of 8 or more unvoweled letters that the panel shows is removed. The lead-in («ارجع إلى…:», «تذكّر القاعدة:») stays only if something is left after it. **Panel:** narrowed to the steps that the hint quoted. In a reading lesson, for example, the panel shows the one story sentence the hint pointed to, not the whole story under a hint that repeats one of its sentences. **Feedback:** if nothing of the hint remains, it shows only «لِنَنْظُرْ مَرَّةً أُخْرَى.» (+ «سَنَعُودُ…» when the task is re-asked), and «جَرِّبِ اخْتِيَارًا آخَرَ.» only when there is no panel. The table below has the length figures. |
| **P1-2**: a stray tap right after «نكمل» is scored | New pure `settled(drawnAt, now)` and `ANSWER_GAP = 350`. `record()` returns `null` (ignored, nothing changes) when `core.drawnAt` is less than 350 ms ago. `answer()` checks the same at its top. Sessions without `drawnAt` and a clock that went backwards are not blocked. Reviewer repro `p3.cjs`: before, `g1-retry` «لِنَنْظُرْ…»; after, the feedback stays empty. The W6 claim is corrected above. |
| **P1-3**: the lesson drive is not in the default suite | No new repo dependency. The checks that matter run as pure functions in the default run: recall matching on real math content (every borrowed lesson has a same-prompt, same-signature task; the R6 cases by name; regrouping); hint/panel duplication over every task and every wrong choice of all four subjects; text length after one miss; the tap window; `order()`; the counted labels. The jsdom drive is still there as an extra. When jsdom is missing it prints `SKIPPED (extra): jsdom lesson drive …` with the command to run it. Inside the drive I added two checks per task: a tap 80 ms after the question is ignored, and the feedback and panel share no sentence. |
| Arabic P2: «نعيده» twice | The 1-star heading stays «أَتْمَمْنَا الدَّرْسَ. نُعِيدُهُ لِنُتْقِنَهُ.». The note under it is now «مَعَ كُلِّ مُحَاوَلَةٍ نَفْهَمُ أَكْثَرَ.». I did not use «نحاول مرة أخرى» because the retry button right below says it. Tested. |
| Arabic P2: ambiguous unvoweled words | The new loop lines are all voweled: `done2`, `done1`, `roundDone*`, `reviewIntro`, finish notes, buttons, «نَتَذَكَّرُ الْآنَ», «نَتَذَكَّرُهُ», «نُجُومِي:», «أَفْضَلُ نَتِيجَةٍ…». Two lines are deliberately unvoweled and tested as such: `done3` «أحسنت، أتممت الخطوة!» (an existing g2 line) and «أتقنت». Vowels would force أَتْمَمْتَ/أَتْمَمْتِ, and they match the existing unvoweled «أتممت ٣ من … تدريبًا». |
| Arabic P2: «أتقنت ٥» without a noun | New pure `lessonsLabel(n)`: «درسًا واحدًا», «درسين», «٣–١٠ دروس», «١١ درسًا», «١٠٠ درس». The review-card `waiting()` moved to the pure layer with the same rule for 100 and above. Both are tested. |
| Arabic P2: kicker = title in the review modal | The kicker is now `reviewKicker` «أَسْئِلَةٌ مِنْ دُرُوسٍ سَابِقَةٍ» and the title stays «نَتَذَكَّرُ مَا تَعَلَّمْنَا». Tested. |
| AUDIO.md incomplete | Every fixed loop line is now a `LOOP_TEXT` key: 37 keys, including the 9 finish notes, the button labels, «نَتَذَكَّرُ الْآنَ», «نَتَذَكَّرُهُ», «نُجُومِي:», «أَفْضَلُ نَتِيجَةٍ…» and the kicker. `AUDIO.md` lists each one with its exact text. The test checks the key list, each row's text equal to `LOOP_TEXT`, and the counted lines for 1, 2, 3 and 11. It also checks that no old hard-coded copy remains in `early.js`. Nothing was recorded or generated. |
| P2: re-asked 2-option task keeps its slot | Ported g1's `order()` (spreads the correct slot and never repeats it on consecutive questions). Added `avoid`: `drawStage` stores `item.slot`, and the re-asked copy carries it, so the answer always moves. Tested for 2, 3 and 4 options. Note: g1 did **not** do this either. Its `order()` only avoided the previous question's slot. It is fixed there too (see W2, Round 3). |
| P2: cancel listeners pile up | `render()` registers one `cancel` listener on each newly drawn dialog, and `begin()` adds none. Tested (exactly one `addEventListener('cancel'` in the engine, inside `render()`). |
| P2: panel not announced | `<div data-recall aria-live="polite">`. |
| P2: `text-align:right` | `.g1-recall{text-align:start}`. |
| P2: summary may overflow at 741–900 px | `.g1-page .g1-summary{flex-wrap:wrap}` (g2 `early.css`). Not checked in a browser. |
| P2: empty-star contrast 1.6:1 | Stroke `#87907b`, 3.33:1 on white. Done in g1 too ("both or neither"). |
| P2: the panel often contains the answer | Not changed. The step text is the lesson's worked example. After P1-1 the panel often *is* the sentence that the hint used to quote, which is the content authors' own design. If wanted, a collapsed panel is a small follow-up. |
| P2: `early.js` size | Not trimmed. It is now 65.7 KB (21.9 KB gzip), deferred. |
| P2: two devices, LWW | Pre-existing. Backend is out of scope (no backend change). |

**Text after one miss (feedback + panel title + panel).** Script `/tmp/g2fix/len.cjs`, first wrong choice per task:

| Subject | avg before → after | max before → after | hint repeats a panel step |
|---|---|---|---|
| math | 224 → 223 | 412 → 412 | 0 → 0 |
| arabic | 513 → 204 | 947 → 401 | 124 → 0 |
| english | 220 → 153 | 398 → 350 | 189 → 0 |
| life | 379 → 177 | 524 → 256 | 129 → 0 |

The test computes the same figures over *every* wrong choice and asserts avg ≤ 230 and max ≤ 420 per subject. R6's `dup.cjs` still reports 124/191/129, because it compares the raw content hint with the unfitted steps. It does not model what is shown.

**Before/after for each P0/P1 test.** `/tmp/g2fix/before-after.cjs`, run on the round-1 engine (`git show HEAD~1:g2/shared/early.js`) and on the new one:
- A subtraction task borrows an addition lesson: YES → no.
- A tap 80 ms after the question counts: YES → no.
- The hint repeats the panel step: YES → no.

The new `tests/g2-learning-loop.cjs` fails on the round-1 engine.

**Tests**
- Full suite `CACHE_BASE_REF=origin/main`: **113/113 pass**.
- `tests/g2-learning-loop.cjs`:
  - Default run: `ok: 9253 checks` plus the SKIPPED notice.
  - With `NODE_PATH=/tmp/g1ll/node_modules`: `ok: 9300 checks`. Every lesson in the 4 subjects was played with a stray tap and a miss on every task; no errors.
- `report-log.cjs` with jsdom: 40 checks pass.
- Backend: `backend/vendor` is absent, so it was not run. No backend file changed.

**Not done or limits**
- No real-browser check of the narrowed panel, the summary wrap or the star outline.
- The stricter matching gives the reviewed math tasks fewer borrowed panels (106 → 95). Tasks that no longer borrow get their own explanation where it exists.
- g4/g5/g7 files touched: none.
