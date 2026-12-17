# C — Pedagogy audit of the learning engines (grades 1–8)

Repo at `6210126c` (read-only). Numbers: shipped content loaded in `node:vm` (`/home/claude/scratch-ped/{early,core,ui7}.cjs`).

**Bottom line.** The site has one well-designed loop: ui7 (`g8/math/app.js`, `g6/math`). It has a misconception message on 93–100% of distractors, hints, an 80% mastery rule with target coverage, and Leitner review. Every engine used by younger children is weaker. The grade-1 engine guarantees success. The grade 4–7 engine measures memory of a fixed answer key. The new shared engine (`assets/engine/engine.js`) has no feedback at all. A child working alone mostly gets praise, the right answer, or a closed door. It rarely gets the method.

---

## 1. Engine map and numbers

| Grade·subject | Engine | Graded items | MC % | 2-option % | Teaching steps/lesson (lessons with ≤1 step) | Explanation after answer | Hints | Audio |
|---|---|---|---|---|---|---|---|---|
| g1 math | early.js | 475 | 89.5 (23 build, 27 line) | 6.7 | 1.2 (67/85) · 4.1 words/step | avg 15 chars, restates answer ("٢ + ٣ = ٥") | 0 | 100% |
| g1 arabic | early.js | 505 | 100 | **67.1** | 1.8 (59/179) · 2.6 words | 15 chars ("سمعت: نَا") | 0 | 100% |
| g1 english | early.js | 378 | 100 | 10.1 | 2.8 (9/161) | 20 chars | 0 | 100% |
| g1 life | early.js | 139 | 100 | 0 | 1.6 (26/45) | 18 chars | 0 | 100% (live lessons) |
| g2 math | g2 early.js fork | 619 | 100 | 8.2 | 1.9 (50/97) | 31 chars | 619 task hints | **none** |
| g2 arabic | g2 fork | 284 | 100 | 0 | 3.0 (0/95) | 58 chars | 120 tasks | **none** |
| g2 english | g2 fork | 392 | 100 | 0.8 | 2.4 | 23 chars | 392 | separate EN audio |
| g2 life | g2 fork | 129 | 100 | 4.7 | 1.3 (45/55) | 53 chars | 55 lesson hints | **none** |
| g3 (4 subjects) | g3 core.js + g3.js | 1,282 static questions + math generators | 100 | 0.8 | 1.0–2.4 | **0 of 1,282 have `ex`** | 0 | some step audio only |
| g4/5/7 (12 subjects) | core.js + les.js | lesson quiz 10–14 items | 100 | 0–6, but **g5 en 38, g7 en 36** | page shows points + ~4 worked examples per lesson | `'الإجابة: X (كتاب الطالب ص N)'` | 0 | partial |
| g6/g8 science | core.js + sc.js | 10 items | 100 | **39–47 (true/false)** | 0 worked examples | `'العبارة صحيحة.'` | 0 | — |
| g6/g8 math | ui7 app.js | generators, 67 skills | 100 | 3 | lesson pages | per-distractor misconception: 93% (g6), 100% (g8) | 47% / 100% of steps | narration |
| shared engine | assets/engine/engine.js (behind `?engine=2` on g4/5/7) | per manifest | 100 | — | — | **none shown** | 0 | button only |

Interaction types already in the code but barely used:
- early.js: `build` and `line` appear only in g1 math (50 of 1,497 graded g1 items, 3.3%).
- `tap-count` and `trace` are never graded.
- g2 lab: word ordering, a place-value builder, and category sort. All are ungraded and not linked to lessons.
- The g2 fork cannot render `kind` tasks.
- core.js lab has 26 widget types (`T.place`, `T.frac`, `T.coord`, and others). They earn `lab:` scores that never count toward mastery.
- adv.js `sentQs` (`g7/math/adv.js:38`) turns a sentence-building item into an MC question that lists shuffled sentences.

In short, about 99% of graded interactions on the site are "tap one of 2–4 buttons".

---

## 2. Findings

### P0 — the learning loop does not measure or produce learning

**P0-1. Grade 1: success is guaranteed and praised, and completion ignores performance.** `g1/shared/early.js:163-166`, `:151-159`, `:89`.
- On a wrong tap, the option is disabled and the child keeps tapping. The final correct tap always says «رائع!» and plays `ENGINE.good`.
- `finish()` writes `completed[id]` whatever happened.
- `attempts` is saved and never read.
- «نجومي» on the home page is `totalDone()`, so stars equal completions.

With 67% two-option tasks in g1 Arabic, one wrong tap reveals the answer. A random tapper finishes every lesson with full praise and full stars, and the parent report says «مكتمل». The youngest learners, who are unsupervised and pre-literate, have no signal that they did not understand.

**P0-2. Grade 1 "feedback" is one generic line, and the explanation restates the answer.** After a miss the child hears `RETRY_TEXT.retry` («لننظر مرة أخرى…»), and after the second miss the prompt again (`:165`). The child never sees the method or the teaching step again. Examples:
- 67 of 85 math lessons teach in ≤1 step averaging 4 words, for example `m-3-3`: «العدد ٥ = ٢ + ٣.», followed by 5 near-identical tasks.
- `task.explain` averages 15 characters and states the result («في السلة ١٠.», «سمعت: نَا»), not how to get there.
- Distractors encode real misconceptions, such as `٥` offered as the missing addend in `٢ + ؟ = ٥` (the child takes the whole for the part). No feedback names them.

**P0-3. The new shared engine discards feedback.** In `assets/engine/engine.js:673-674`, a choice click calls `answerQuiz()` and repaints straight to the next question. `{ok, explain}` from `:595` is thrown away. `finishQuiz()` (`:610`) prints «أحسنت!» at any score. `pilot.js:386` does the same. This sits behind `?engine=2`, so it is not live yet. **Rolling it out as-is would remove the little feedback that grades 4–7 have now.** It must block P4 rollout.

**P0-4. Grades 4/5/7: mastery means memorizing a fixed answer key.**
- `les.js:25` `lesQs()` puts all `bmc` book items first and cuts to `n=max(10,min(bmc,14))`. Term, true/false and generator items never reach the lesson quiz when a lesson has ≥10 book items.
- That is the case in **367 of 412 lessons (89%)**. Every retake is the same 10–14 questions in new order.
- After each wrong answer, `core.js:84-86` shows «الإجابة الصحيحة: X».
- `finish()` (`core.js:89`) keeps `S.done[key]=max(...)`, and `mastery()` counts `≥70`.
- XP `ok*10 (+20 perfect)` is paid on every retake.

So a second attempt can be passed from memory, mastery never decays, and XP rewards repetition. The 19–22 lessons per math grade that have generators (`mgen.js`) only use them in the optional «الورشة».

### P1 — high impact, needed for a credible product

**P1-1. No spaced retrieval outside ui7.**
- g1/g2: none.
- g3/core.js: «أعِد الأخطاء» repeats the wrong items in the same sitting only (`g3/shared/core.js:78-84`).
- core.js «مراجعة ذكيّة» (`les.js` `R.adv` review) pulls only lessons with best <70, with no spacing and no due dates.
- Only ui7 has Leitner (`g8/math/app.js:57-60`, boxes `[0,1,3,7,14]` days).

**P1-2. Grade 3 has zero explanations.** All 1,282 static questions lack `ex`. A wrong answer shows only «الإجابة الصحيحة: X» (`g3/shared/core.js:71-73`). Step check-questions say «حاول مرّة أخرى» with no hint (`g3/shared/g3.js:68`). The lesson quiz is 8 items, all 3-option, and mastery is ≥70% best-ever.

**P1-3. Grades 4–8 explanations restate the answer.**
- Every book item's `ex` is generated as `'الإجابة: '+answer+' (كتاب الطالب ص N)'` (`les.js:24`).
- True/false items explain «العبارة صحيحة/غير صحيحة.» (`les.js:14`, `g6/science/sc.js:16`).
- Each lesson already has ~4 worked examples (`l.ex`, behind «اعرض الحل»), but feedback never links to them.

**P1-4. Hearts are a punishment counter.**
- In core.js `S.hearts--` on every miss (`core.js:84`), shown in red, and it gates nothing.
- In ui7, hearts lock tests (`app.js:235` `noHearts`). The lock routes to practice, which is defensible.
- An unsupervised 9-year-old gets a falling red number with no purpose.

**P1-5. Motivation pays for activity and guessing, not mastery.**
- g1 stars equal completions, and the streak counts completion days (`early.js:65`).
- core.js XP is per correct answer on every retake.
- No engine except ui7 gives more for unaided first-try success. ui7 gives 10 vs 5 with a hint.

**P1-6. Grade-2 pre-readers have no audio.** The g2 fork does not load `g1/shared/audio.js`; `taskSay` is 0 in math, arabic and life. Grade 3 voices some lesson steps (37 of 88 math steps have `say`) but no questions or options.

**P1-7. Thin practice per lesson in the early grades.** Tasks per lesson:

| Subject | Avg | Min |
|---|---|---|
| g1 arabic | 2.8 | 1 |
| g1 english | 2.3 | 1 |
| g1 life | 3.1 | — |
| g2 arabic | 3.0 | — |
| g2 english | 2.5 | — |
| g2 life | 2.3 | — |

Two or three mostly two-option items cannot tell knowing from guessing. With 3 two-option tasks, a guesser scores 100% one time in 8. The unit `bank` (132 items) exists only for g1 math and only feeds adventures.

**P1-8. The two early.js forks have drifted.** `g2/shared/early.js:123-128` already does three things g1 lacks:
- requeues a missed task once at the end;
- shows `task.hint`;
- shows the explanation on the second miss.

But g2 has no audio, no `kind` tasks, and no balanced answer positions (it uses a `Math.random` sort instead of `order()`). g1 has the reverse. Fixes must land in both or, better, in one engine with grade config.

**P1-9. Cross-device progress for grades 1–2 is last-write-wins.** `backend/app/Support/ProgressMerge.php:26` merges only blobs that have `done`. g1/g2 use `completed`, so a child using a tablet and a phone loses completions, and will lose any new score or review data. Add an `engine()`-style merge for `completed` (union, `best` max, review box min, due min).

### P2

- **P2-1.** g5/g7 English lesson quizzes are 36–38% two-option, and g6/g8 science quizzes are 39–47% true/false. Guessing yields ~50% on those items.
- **P2-2.** g1 adventures draw 3 random tasks and add `rounds++` regardless of correctness (`early.js:202`, `:154`). They are not linked to review.
- **P2-3.** The g1/g2 parent report lists only «مكتمل» per lesson (`early.js:115`). It has no score, no struggled items and no "needs review" (`report-log.js` keeps the last 40 errors, but the early report does not use them).
- **P2-4.** The g8 ui7 `item.explain` is present on only 3% of items, and the correct answer's reasoning relies on hints. Add a one-line method to generators.
- **P2-5.** Diagnostic confidence rating exists only in ui7 `diag` mode (`app.js:100`). It is a cheap calibration signal worth reusing in review rounds for grades 4+.

---

## 3. Spec — improved learning loop for `g1/shared/early.js` (port to `g2/shared/early.js` in the same PR or immediately after)

Goals:
- no praise for elimination;
- a 2-step hint ladder that re-teaches;
- a score and stars per lesson;
- a mastery threshold;
- a spaced "needs review" queue.

All of this without breaking saved progress or `tests/*.cjs`.

### 3.1 Hard compatibility rules

1. **Keep `version:1`.** An old cached `early.js` (from a service worker on another device) resets everything when `version!==1` (`normalize`, `early.js:24`). Bumping the version would wipe progress. All new data must be optional additions inside v1.
2. **`normalize()` must still return exactly `{version:1,completed:{},rounds:0,last:null}` for malformed input.** `tests/grade-one.cjs:99` and `grade-two.cjs:197` deep-equal that shape. Emit new top-level keys **only when non-empty**.
3. **Existing record keys keep their meaning.**
   - `completed[id].at` is the first completion time.
   - `completed[id].attempts` is the taps in the first completed session, clamped 1..10000, and still validated as today (`grade-one.cjs:100`).
   - `nextLesson()`, the progress bars, `done()` and `merged` handling stay the same. A lesson counts as "completed" when the child reaches the end, as now. Mastery is a separate, additional status, so no child is blocked.
4. **Keep `window.G1_ORDER` and its balancing.** `tests/g1-audio.cjs` tests it. Add pure helpers to `G1_PROGRESS`, which stays frozen with the extra keys, so they can be tested in `vm` without a DOM.
5. **New spoken phrases must be pre-recorded.** Add them to `G1_AUDIO.ENGINE` in `g1/shared/audio.js` (fully voweled), then run `node g1/shared/voice/build.cjs math arabic english life`. Browser TTS is forbidden by `g1-audio.cjs`. If a clip is missing, `AU.button` returns '' and the text still shows.
6. **Bump `?v=` for `early.js` and `audio.js`.** Do this in the 4 `g1/*/index.html` files, in their `sw.js` `F` lists, and in each `sw.js` `V`, so that `tests/sw-versions.cjs` passes.
7. **Old clients drop the new fields.** An old client's `normalize` drops `best`, `plays` and `review` on its next save. That loss is acceptable (completion is kept) and is mitigated by rule 6 and P1-9.

### 3.2 Storage additions (all optional)

```js
{ version:1, completed:{ [id]:{ at, attempts,
      best?:0..100,     // best lesson score (int)
      plays?:1..10000,  // finished sessions of this lesson
      ms?:ISOString }}, // first time best ≥ MASTERY
  rounds, last,
  review?:{ [id]:{ box:0..4, due:ms-epoch int, n:0..10000 } } }   // only lesson ids in `ids`
```

`normalize` additions:
- Copy `best`, `plays` and `ms` only if valid. `best` must be an integer from 0 to 100, `plays` an integer from 1 to 10000, and `ms` a parseable date.
- Build `review` from entries whose id is in `ids` and whose `box`, `due` and `n` are valid integers. Set `out.review` only if at least one entry survives.
- A legacy record (no `best`) is "completed, unscored". Show it with 1 star and the existing check mark. It does **not** enter the review queue automatically, to avoid flooding.

Constants (export them in `G1_PROGRESS`):
```js
MASTERY=80; STARS=[[90,3],[70,2],[0,1]]; BOX_DAYS=[1,3,7,14,30]; REVIEW_LESSONS=3; REVIEW_PER_LESSON=2;
```

Pure helpers (export them):
- `score(results)`: `round(100*Σcredit/originalTaskCount)`.
- `stars(best)`: returns 1–3; returns 0 when `best` is undefined.
- `schedule(entry|null, outcome, now)`: returns a new entry, or `null` when the lesson graduates. Outcomes:
  - `'weak'`: `box=0`, `due=startOfDay(now)+1d`.
  - `'strong'` on a new entry: `box=1`, `due=+BOX_DAYS[1]` (3 days).
  - review `'pass'`: `box+1`, and graduate (return `null`) when box>4; otherwise `due=startOfDay(now)+BOX_DAYS[box]` days.
  - review `'fail'`: `box=0`, `due=+1d`.
  - In every case `n+1`.
- `dueList(state, now)`: ids whose `due<=now`, oldest first.

### 3.3 Session model

The `begin()` session (`early.js:124`) gains:
```js
items:[{task, idx, requeue:false, from:lessonId}],  // built from lesson.tasks; adventures/review tag `from`
results:[{first:null|true|false, misses:0, level:0, credit:0}], // one per ORIGINAL task idx
mode:'lesson'|'adventure'|'review'
```
`drawStage`, `nextStage` and `currentTask` index into `session.items` instead of `lesson.tasks`. Teaching `steps` are unchanged. Adventures set `from` when they build the pool at `:202`:
```js
unit.lessons.flatMap(l => l.tasks.map(t => ({ t, from: l.id })))
```

### 3.4 Answer state machine (replaces `answer()` at `:163`)

`levels`: L0 is the task itself. **L1 re-teaches. L2 shows the method.**

| Event | Feedback (text + audio) | UI | Credit |
|---|---|---|---|
| Correct, `misses==0`, not requeue | «رائع!» (`ENGINE.good`) + `explain` | lock choices, show Next | `first=true`, credit 1 |
| Correct, `misses==0`, requeue item | «أحسنت، تذكّرتها هذه المرة.» (`ENGINE.recovered`) | same | credit 0.5 on the original idx |
| Wrong, first miss, **≥3 options** | `choice.why` if the content has it; else `task.hint`; else `RETRY_TEXT[kind]` | disable the picked option; open **L1 panel** | `first=false` |
| Wrong, first miss, **2 options** | same text | **do not disable** (disabling would reveal the answer); open L1 panel; reshuffle the two positions with `order()` | `first=false` |
| Wrong again (`misses>=2`), or wrong on a requeue item | «هكذا نفكّر:» + `explain` (`ENGINE.method` + `sayExplain`) | **L2**: mark the correct option with class `g1-reveal` (pulse + `aria-describedby` pointing at the method text); the child must tap it to continue | 0 |
| Correct after L1 | «صحيح، فكّرنا مرة أخرى فوجدناها.» (`ENGINE.goodRetry`) + `explain` | lock, Next | 0 |
| Correct tap after L2 | «الآن عرفنا الطريقة. سنعود إليها بعد قليل.» (`ENGINE.guided`) | lock, Next | 0 |

Rules:
- **«رائع!» is played and shown only in row 1.** No other row may use `ENGINE.good`.
- **L1 panel «نتذكّر معًا».** Render the source lesson's teaching `steps` (from `session.lesson`, or `lessons.find(from)` for adventure and review) inside `<details class="g1-recall" open>` below the choices, reusing the `voiced()` and `scene()` markup. Autoplay step 0 after the retry phrase (`AU.play([phrase,{text:step.text,say:step.say}])`). If the lesson has no steps, replay the prompt instead (current behaviour).
- **Requeue.** Any original task that is not first-try correct is pushed once to the end of `session.items` as `{...item, requeue:true}`, as in the g2 fork. Only the first wrong answer triggers the push, and only once per idx. The progress bar total grows by one so the child sees the extra step.
- **`kind:'line'` and `kind:'build'`.** `answer(-1)` (no matching choice, `:199`) is a normal miss. At L2:
  - for `line`, add `g1-reveal` to the tick whose value equals the answer label;
  - for `build`, show «نضع N في السلة» and keep the basket interactive.
- `logAnswer()` stays as is, so the parent error log keeps working.

### 3.5 Finish (replaces `finish()` at `:151`)

Lesson mode:
- `s = score(results)`.
- Set `rec = next.completed[id] || {at:now, attempts}`, then `rec.best = max(rec.best ?? 0, s)` and `rec.plays = (rec.plays || 0) + 1`.
- If `rec.best >= MASTERY` and `ms` is not yet set, set `rec.ms = now`.
- Review entry:
  - if `s < MASTERY`: `review[id] = schedule(review[id], 'weak', now)`;
  - else, if no entry exists: `schedule(null, 'strong', now)`, which gives every lesson one spaced retrieval;
  - else leave it.
- Save once, using the existing `save()` and the existing retry-save path.

Finish screen (stars from this session, best shown underneath):

| Stars | Heading | Audio | Buttons |
|---|---|---|---|
| 3 | «رائع! أتقنّا الدرس.» | `ENGINE.done3` | Back |
| 2 | «أحسنّا! سنتذكّره معًا بعد أيام.» | `ENGINE.done2` | Back · «نعيد الدرس» |
| 1 | «أتممنا الدرس. نعود إليه غدًا لنتقنه.» | `ENGINE.done1` | **«نعيد الدرس الآن»** (primary) · Back |

Use `av-celebrate.webp` only for 3 stars and `av-encourage.webp` otherwise. Never write «رائع» below 70.

Adventure mode:
- `rounds++` as now.
- For each item with `from` that was missed: if it has an entry, `review[from] = schedule(entry, 'fail', now)`; otherwise create one with `schedule(null, 'weak', now)`.
- Show the same three-tier heading, using the round's score.

### 3.6 Review round «نتذكّر» (new mode, no new route needed)

- **Home.** If `dueList()` is non-empty, render a card above «وحدات رحلتي»:
  - text «نتذكّر ما تعلّمنا» with a count;
  - button `data-action="review"`;
  - spoken line `ENGINE.reviewIntro`.
  - If 3 or more lessons are due, the hero subtitle reads «نبدأ بالتذكّر، ثم نكمل رحلتنا». The «continue» button still opens `nextLesson()`, so the child keeps the choice.
- **Build.** Take up to `REVIEW_LESSONS` due lessons and `REVIEW_PER_LESSON` random tasks each (for math, mix in items from `unit.bank` whose generator lesson matches). That gives at most 6 items. Shuffle them so the round is interleaved. There are no teaching steps up front, because retrieval comes first; L1 still re-teaches on a miss.
- **Outcome per lesson.** All of the lesson's items first-try correct gives `'pass'`, otherwise `'fail'`. Apply `schedule`, save, and show stars for the round.
- The review round **does not** change `completed`, `best` or `ms`. Mastery shown on a lesson node is `best ≥ 80 && !(review[id] && review[id].box===0)`, so a failed review visibly re-opens the lesson.

### 3.7 Display changes (no layout redesign needed)

| Where | Change |
|---|---|
| Lesson node (`lessonButton`, `:72`) | scored lesson: 1–3 small stars in `.g1-node`, with `aria-label` «… — نجمتان من ثلاث»; due for review: a leaf badge and «يحتاج تذكّرًا»; legacy: check as now |
| Summary (`:89`) | «نجومي» = Σ stars (legacy completions count 1); add «أتقنت N» |
| Report (`:115`) | table columns: «أفضل نتيجة», «النجوم», «موعد التذكّر»; a parent recommendation that names the first due or weak lesson before the next new one; text «لا يُعدّ الدرس متقنًا إلا بنتيجة ٨٠٪ فأكثر من المحاولة الأولى» |

### 3.8 New audio phrases (`G1_AUDIO.ENGINE`)

`goodRetry`, `recovered`, `method` («هَكَذَا نُفَكِّرُ»), `guided`, `recall` («نَتَذَكَّرُ مَعًا»), `done1`, `done2`, `done3`, `reviewIntro`.

All of them must avoid gendered address. The existing comment at `audio.js` asks for wording that suits girls and boys.

### 3.9 Content fields (optional; the engine works without them)

- `choice.why` / `choice.sayWhy`: misconception feedback per distractor, the ui7 `m` pattern. Example for `٢ + ؟ = ٥` with option `٥`: «٥ هو العدد كلّه؛ نبحث عن الجزء الذي نضيفه إلى ٢».
- `task.hint` / `task.sayHint`: already used by the g2 fork.
- Authoring targets for g1/g2:
  - ≥4 graded tasks per lesson;
  - ≥3 options wherever the skill allows (for example, add a third syllable to listen-and-pick);
  - `explain` states the method, not only the result;
  - ≥1 `build`, `line` or new interactive item per math unit and per Arabic unit.

### 3.10 Tests to add (`tests/early-learning-loop.cjs`; run on `g1` and `g2` early.js)

1. Legacy blob → `normalize` keeps `completed`/`rounds`/`last` and adds no `review` key. Re-run the malformed-input assertions.
2. Invalid `best` (-1, 101, 1.5), invalid `review` entries (unknown id, box 7, NaN due) are dropped. Valid ones survive. The input is not mutated.
3. `score`/`stars`:
   - first-try correct on all items → 100, 3 stars;
   - elimination on every item → 0, 1 star;
   - requeue recovery → 0.5 credit each.
4. `schedule`:
   - weak → box 0, due tomorrow;
   - pass ×5 → graduates (`null`);
   - fail resets to box 0.
5. Source guard: in `answer()`, `ENGINE.good` is referenced only on the first-try branch. Use a regex on the function body, in the same style as `tests/g1-math-review.cjs:26`.
6. A DOM-less simulation of the state machine (extract `answer` logic into a pure `step(state, choiceIdx)` exported in `G1_PROGRESS`). With 2 options, the first miss does not disable the other option. Credit stays 0 after the L2 reveal.

### 3.11 Effort and order

| Step | Size |
|---|---|
| 1. Pure helpers + `normalize` + tests | 0.5 day |
| 2. Session/state machine + L1/L2 UI + requeue | 1.5 days |
| 3. Finish tiers + stars on nodes + report | 1 day |
| 4. Review round + home card | 1 day |
| 5. Audio phrases build | 0.5 day |
| 6. Port to the g2 fork (or merge the forks: g2 gains audio and `kind`, g1 gains hints) | 1–2 days |
| 7. ProgressMerge for `completed`/`review` (backend PR) | 0.5 day |

---

## 4. Recommendations for the other engines (short)

1. **engine.js (before any P4 rollout).**
   - After `answerQuiz`, render a feedback sheet with ok/bad state, the correct answer, `q.ex`, and the distractor's `m` when present, then a «متابعة» button. Port the v7 checkbar flow from `g8/math/app.js:131-150`.
   - Make the finish message depend on the score.
   - Adopt ui7's `S.review` Leitner as the engine-wide review store. The `review:{}` slot already exists in `blankState()`.
   - Make the ui7 rules engine defaults: per-distractor `m`, hint on retry, 80% mastery with target coverage.
2. **core.js / les.js (grades 4–7).**
   - Lesson quiz = 6 book items (random subset) + 4 generator/term items (`lesQs`).
   - Mastery = ≥80 on **two different sittings at least a day apart**, or a ≥80 quiz followed by a passed review.
   - Pay XP once per item per day.
   - Link wrong-answer feedback to the lesson's worked example: «شاهد المثال المحلول ٢».
   - Hearts: remove them, or make them unlock something meaningful. Never show a falling counter that has no function.
3. **g3.** Generate `ex` for all 1,282 questions, with a teacher review queue.
   - Step checks: on a miss, show a hint and re-show the step.
   - Raise the quiz to 10 items, with generators for every math lesson that can have one.
4. **Mixed (interleaved) review across units** for every grade, driven by due dates. This is the single highest-yield learning-science addition once feedback exists.
5. **Interactions.** Turn the existing ungraded widgets into graded task kinds:
   - early: `order` (reuse the g2 `wordLab` code) for syllable→word and word→sentence in Arabic and English;
   - early: `sort` (reuse g2 `lifeLab`) for life and science;
   - make `tap-count` graded;
   - core: let lab widgets post a score into the lesson's review entry.
