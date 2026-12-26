# A — Architecture & Cohesion Audit: why بستان التعلّم feels static and disconnected

Scope: read-only review of the repo at `6210126c` (main, 2026-12-16). Counts come from small node scripts in `/home/claude/scratch-arch`. Line numbers refer to that commit. I did not touch the unification plan (خطة التوحيد P1–P5, `assets/engine/*`). The last section says where that plan leaves gaps.

## 0. Diagnosis in one paragraph

The site is not one product. It is **32 separate subject apps built on 5 engine families**, wrapped by a marketing page, a student picker and a Laravel account area. Each app keeps its own progress blob, XP, streak, hearts, achievements, report and placement logic. Nothing at the learner level reads across them. The "glue" (`sync.js`, `report-log.js`, `shell.js`, `tour.js`) is injected into every app and works by **patching and scraping the DOM** after the fact, not through a shared contract. So after a lesson there is no "what next" beyond the current subject. The home page is a grade/subject *picker*, not a learner home. Streaks and stars restart per subject. Placement tests, the G8 exam, school homework and admin-published content each live on their own island. The unification plan (shared engine for g4–g8) fixes *code duplication inside subjects*. It does not create a *learner layer across subjects*, and that layer is what the owner is missing.

### Key numbers

| Measure | Value | Evidence |
|---|---|---|
| Subject apps (each its own `index.html` + `sw.js` + progress key) | 32 | `catalog.js`, `g*/*/` |
| Engine families in production | 5 (early g1–2, g3, core.js, ui7-math, ui7-english), plus the shared engine as a hidden pilot | §P1-3 |
| Variants of `core.js` / `explore.js` / `core.css` | 7 / 9 / 7 (over 18 / 16 / 18 copies) | sha256 clustering |
| Progress keys per child (`PER`) | 40, in **5 incompatible schemas** | `profiles.js:8`, `backend/app/Support/Ar.php:187` |
| Byte-identical redundant files under `g1..g8` | 483 copies, **10.8 MB** | `scratch-arch/dup.js` |
| CSS shipped under `g*/` | 80 files, 1.50 MB; only 28 unique (557 KB) | same |
| Service workers | 34 (root + 32 subjects + admin); `V` strings 1.0–1.2 KB, ~130 tokens each | `sw.js:3`, `tools/bump-sw.py` |
| Streak counters a child can have | 32 per-subject + 1 server + 0 in g1–2 UI | §P0-1 |
| Placement mechanisms | 4 (mostawa, g3 `R.place`, ui7 `diag`, ui7-en `place`), none shared | §P1-4 |
| Root scripts injected into every subject page | 6 (`sync`, `shell`, `tour`, `track`, `report-log`, `published`) via `profiles.js:166-175` | |
| Fixed-position overlays created by `sync.js` alone | 11 (`position:fixed` occurrences) | `sync.js` |
| Tests | 112 `tests/*.cjs` + 53 PHPUnit; **no CI** (no `.github/`); headers say "run by hand" | `tests/`, `assets/engine/pilot.js:58` |

---

## 1. Findings

Sizes: S ≤ 1 day, M = 2–5 days, L = 1–3 weeks.

### P0: breaks the "one product" promise or ships wrong data today

**P0-1. There is no learner model. Progress is siloed per subject, and the home page reads none of it.**
- Evidence: `profiles.js:8` stores 40 keys per child in five shapes. Early g1–2: `{version,completed,rounds,last}` (`g1/shared/early.js:23`). g3/core: `{xp,streak,hearts,done,seen,ach,…}` (`g7/math/core.js:25`). ui7-math: `{points,skills,mis,diag,…}` (`g8/math/app.js:29`). ui7-en: `{v,xp,units,skills,place,…}` (`g6/english/app.js:15`). The new engine writes `points` with an `xp` mirror. The hub (`entry.js`) loads no progress at all. Its only "progress" is `acct.streak` from the server, and only for accounts (`entry.js:76`).
- User impact: a grade-7 child has 4 separate XP totals, 4 streaks, 4 trophy rooms and 4 reports. Nowhere does the child see "my week", "my garden" or "what to do today". This is the core of "static and not connected".
- Fix (M): add a read-only **`learner.js`** at the root, loaded by `profiles.js` like `shell.js`. It normalises the 5 schemas into one `SubjectSummary {done,total,pct,lastLessonId,nextLessonId,points,lastActive}`, porting the server's `Ar::progress` (`Ar.php:198`). It reads via `PROFILES.readProgress` and `dataOf`. It writes nothing and needs no migration.

**P0-2. The hub is a picker that claims a "next lesson" it does not know.**
- Evidence: `entry.js:68-80` builds «درس اليوم … الدرس التالي» from `bustan_last.path`, which is just `g7/math/`, and links to the subject root. Subject tiles show no progress. `index.html:326` still says "من الصف الأول حتى الثاني عشر" and renders 12 grade tiles, 4 of them permanently "قريبًا" (non-account users).
- User impact: the first screen after login looks the same on day 1 and day 100. No reward, no plan, no continuity.
- Fix (M, after P0-1): rebuild `#student-home` as a **Learner Home** with: a continue card that deep-links to the exact lesson; one "today" suggestion per subject; progress rings per subject; a unified streak and stars; pending school homework; placement results. Keep the picker as a secondary "كل المواد" view.

**P0-3. School homework and teacher dashboards are wrong for 6 of the subjects that have banks.**
- Evidence:
  - `backend/app/Support/SchoolStats.php:77` derives completed lessons only from `blob['done']`. ui7 (g6/g8 math, g6/g8 English) stores `skills{}` and early (g1) stores `completed{}`, yet banks exist for `g6-math`, `g6-english` and `g1-arabic/english` (`backend/resources/school/bank/`). So `ids` is always empty, and homework stays "todo/late" even after the child finishes it (`SchoolTasks.php:85-100`).
  - `SchoolTasks.php:69-70` sends unit-test homework to `#/test/U1`. ui7 has no `test` view, and `g6/math/app.js` `route()` silently falls back to `V.home`, so the homework link is a dead end.
  - `Ar::LESSON_TOTALS` knows only 2 keys (`Ar.php:190`), so parent-report `pct` is null for 30 of 32 subjects.
- User impact: teachers see children who did the work as not having done it. Parents see no completion percentage. This damages trust in the school product.
- Fix (S for the stopgap, M for the proper fix): stopgap, map `T:` to `#/quiz/` for ui7 and read `skills[id].status==='mastered'` / `completed[id]` in `SchoolStats`. Proper fix: one **route + schema contract** (§2.3), generated from content at build time and shared by JS and PHP.

### P1: structural causes of fragmentation

**P1-1. Cross-cutting features are DOM monkey-patches, not contracts.**
- Evidence:
  - `sync.js` (423 lines, 58 KB) is a grab-bag: sync, trial gating, guest mode (`:197`), a warm-up modal at max z-index on each subject's first visit (`:353`) that awards a separate currency `bustan_quick_stars` (`:372`), a floating school badge (`:380`), a second copy of `comfort.css` injected inline (`:389`), a "start practice" shortcut found by matching the button text «ابدأ التدريب» (`:403`), and header-pill tooltips (`:418`).
  - `report-log.js`, the *only* cross-subject learning log and the source of the parent and teacher reports, infers right and wrong by watching buttons gain `.ok`/`.bad` (`:58`, `:69`). It infers lesson names by scraping `h1/h2` or the document title (`:24-26`). The backend then has to filter out page titles mistaken for lesson names (`SchoolStats::isLessonName`).
- User impact: up to 7 independent interrupts can stack on a page (warm-up, trial banner, guest note, school badge, tour, gift, install prompt). Any markup change in any of the 5 engines silently breaks reports. This is the reason the site "feels bolted together".
- Fix (M): add an explicit **learning event bus**. Engines dispatch `bustan:learn` CustomEvents (`lesson_open`, `answer`, `lesson_complete`, `quiz_result`) carrying ids and scores. The new engine already exposes `hooks.onSave` (`assets/engine/engine.js:227,262`), and legacy engines need one line each at their `finish()` points (`core.js:89`, ui7 `quizRun`, early completion). `report-log.js` listens to events first and keeps DOM scraping only as a fallback. Move all overlays into a single **notice queue** in `shell.js`: at most one modal per page view, with a priority order.

**P1-2. Gamification is fragmented and inconsistent.**
- Evidence: XP ladders differ (`core.js:34` 100×1.25 capped at 99; `app.js:42` flat 200). Hearts differ (daily reset vs 20-minute refill with a block). The engine explicitly keeps these per subject (`SUBJECT-MANIFEST.md` §2, `preset`). g1–2 have no XP or achievements at all (`early.js` normalize, nav has no «إنجازاتي»). The server keeps yet another streak (`Student::touchStreak`, `SyncController.php:241`). Stars appear in 3 more places (`bustan_quick_stars`, guest stars, early "rounds").
- User impact: "7-day streak" in math and "1" in Arabic on the same day; level 9 in one subject and level 3 in another for the same effort. Motivation does not carry over.
- Fix (M): keep per-subject ladders as they are (the right call; don't re-level existing kids). Add a **learner-level layer** on top: one daily streak ("any learning today"), one star/"ثمار" counter derived from events, and garden-wide badges. Store it in a new `bustan_journal_v1` key (add to `PER` and `SYNC_KEYS`). Show it in the shell header on every subject page.

**P1-3. The unified engine is invisible to users and only covers part of the problem.**
- Evidence: `pilot.js:155` returns immediately unless `?engine=2`. With the flag on, games, labs, lesson extras and Arabic audio show «بطاقة توضيح» placeholders (`pilot.js:31-55`). Scope is g4/g5/g7 (12 subjects). g6/g8 ui7 (4), g6/g8 Arabic and science on core.js (4), g3 (4) and g1–2 early (8) are outside the pilot.
- User impact: no user-visible benefit yet. Turning the flag on today would regress features.
- Fix (strategy, not code): continue P4/P5, but treat the engine as the place to *emit learner events* and *declare routes* (P1-1, §2.3). Otherwise a unified engine will still produce 32 disconnected apps.

**P1-4. Placement, exam and kafala are islands. Placement does not feed learning.**
- Evidence: `mostawa/mostawa.js:7` stores `bk_mostawa_v1`. It is not in `PER`, so it is not per-child, not synced and read by no one. Its recommendations are static links (`items.js`, for example `../g3/arabic/#/u/a1r`). `exam-g8-math/exam.js:5` uses `g8exam:u1u2:v1`, also outside the profile. The only link to it is the root `sw.js` route, and nothing in the hub or in g8 math points there. Three other placement flows exist inside g3, g6/8 math and g6/8 English, all with different shapes.
- User impact: a parent runs the reading check and the result vanishes. Siblings on one device overwrite each other. The exam is undiscoverable from inside the product.
- Fix (S+M): (S) add `bk_mostawa_v1` and `g8exam:*` to per-child keys (`PER` and `SYNC_KEYS`), and link the exam from the g8 math home and the learner home. (M) add one `placement` record in the journal (`{subject, level, at, source}`) that all four flows write, which the learner home turns into "start here" cards.

**P1-5. Route grammar differs per engine, so deep links need special-casing everywhere.**
- Evidence: core uses `#/u/<id>`, `#/test/<unit>`, `#/b/`, `#/l/`. ui7 uses `#/lesson/<id>` and `#/quiz/<id>`, and takes only one argument (`app.js:389`). Early g1–2 only has `home/basics/play/lab/report` (`early.js` `routeNames`), so **no lesson deep link exists** for 8 subjects. The PHP side hard-codes these rules (`SchoolTasks.php:66-79`). `login.js:19` validates `next` with a regex.
- User impact: homework, mostawa, "continue", shares and emails cannot reliably open a lesson. g1–2 links always land on the subject home.
- Fix (M): a per-subject `routes` field in the manifest (`{lesson:"#/u/{id}", test:"#/test/{id}"}`) and one helper, `lessonUrl(grade, subject, id, kind)`, in JS. P5's build generates `assets/routes.json`, which PHP reads too. Add a `#/u/<id>` alias to early and ui7.

**P1-6. Offline and caching work per subject and are invalidated globally.**
- Evidence: 34 SWs, each with its own cache prefix. Shared files (`profiles.js`, `sync.js`, `shell.js`, fonts, Zaytoun images) are cached up to 33 times. `tools/bump-sw.py` appends one token to *every* SW on any change, so `V` has grown to about 130 tokens (`g6/math/sw.js` `V` is 1,234 chars), and each release forces every installed subject to re-download its shell. A subject the child has not opened online is unavailable offline, and the hub cannot tell which subjects are ready offline. Versions are hand-managed `?v=` strings: `profiles.js?v=em1` ×66, plus an outlier `?v=20261029g457ar` in `welcome.js:24`.
- User impact: slow updates on weak Gaza/West Bank connections, wasted storage, and "offline" that works for some subjects only.
- Fix (L, fold into P5): a content-hash build manifest. One root SW owns `/assets/**` and root JS. Subject SWs cache content only. Bump only the subjects whose files changed. The learner home shows an "available offline" badge per subject.

**P1-7. No automated gate.**
- Evidence: 112 node tests and 53 PHPUnit tests, no CI workflow. Engine and pilot headers say tests are "run by Mohammad's hand".
- Impact: cross-subject changes (the kind this plan needs) are risky.
- Fix (S): a GitHub Actions workflow running `node tests/*.cjs` and `phpunit` on pull requests. It deploys nothing.

### P2: polish, consistency, dead ends

**P2-1. Three UI stacks and inconsistent design tokens.**
- Evidence: Laravel Blade (account, report, school) with inline `<style>` blocks (`account/home.blade.php`, 208 lines). Root static pages with their own tokens: `landing.css` `--g:#6f9e23` vs `entry.css` `--g:#6c854c`. Subject CSS: `early.css` has 7 vars and its own `G1Cairo` font family. ui7's base `--pri:#5b3df5` (purple) is overridden by `ui7.css` and then by `comfort.css` with `!important`. `assets/engine/tokens.css` (41 vars) is used only by the pilot.
- Fix (M): make `tokens.css` the single source, linked from hub, shell, account layout and early CSS first (cheap, visible). Delete the inline comfort copy in `sync.js:389`.

**P2-2. Navigation dead ends.**
- `.htaccess` sends `/g7/` to the marketing landing (`/?grade=7#L-curriculum`) even for signed-in students.
- The shell menu has only "تغيير الصف أو المادة", which leads to the full picker (`shell.js` menu). There is no one-tap switch to a sibling subject.
- The `g8/math` report reads `bustan_g8_english_v1` (`app.js:342`) and g6 English links to `../math/#/report`: an ad-hoc grade report only for g6/g8.
- Fix (S): send signed-in students hitting `/gN/` to the learner home. Add a sibling-subject switcher with progress dots to `shell.js`. Replace the ad-hoc g6/g8 report with the learner report.

**P2-3. Admin-published content and the question feed reach only grades 6 and 8.**
- Evidence: `published.js:8` matches `/g(6|8)/`. `qbank.js` fetches `questions/6/math` only. Teacher content appears as a side button ("جديد من المعلّم"), not inside the lesson flow.
- Fix (M): expose published items through the engine's `hooks.questionsFor`, and through the event bus so they count in reports, for every grade.

**P2-4. Contradictory guest paths.**
- Evidence: the seo-guard (`g7/math/index.html:66`) turns every script into `text/plain` for visitors, so guests can never open a real lesson. Yet `sync.js:197` still promises "درسان مجانيان في كل مادة". Device-level keys (`bustan_warm_g*`, `bk_tour1_*`, `bustan_quick_stars`) are shared by siblings.
- Fix (S): decide the trial policy explicitly, then remove the dead path or re-enable it. Move child-specific UI flags into per-child keys.

**P2-5. Identity surfaces.** Parents use `/account/login` (Laravel), children use `/login.html` (local picker), schools use `/s/<slug>`, teachers use `/teacher/login`, and admins use `/admin`. Local profile ids (`p…`) map to server students through `bustan_roster`. This is acceptable, but the learner home should be the single post-login landing for children from every path.

**P2-6. Duplication not covered by P1-B/P5.** P1-B covers fonts. Still duplicated: Zaytoun images ×17 (`img/zaytoun-*.webp`), app icons ×20, `explore.css` ×4, `lab.js` ×5, `mgen.js` ×6. g1 and g2 keep divergent copies of `early.js` (46.8 KB vs 31.2 KB), `art.js` and `early.css`: a fork that will drift. P5's generator should point every subject at `/assets/` for media too, and the early engine needs its own merge task.

---

## 2. Target architecture: the "connected learner experience"

Principle: **additive layers above the subject apps**. Nothing rewrites a subject app, nothing changes a `progressKey` or level ladder, and every step can ship and be rolled back on its own. These layers sit *beside* the unification plan. The plan unifies engines downward. This adds a learner layer upward, and the shared engine is simply its best-behaved client.

```
            ┌──────────── Learner Home (/?hub=1 → /home) ─────────────┐
            │ continue · today plan · streak/ثمار · subjects · homework │
            └───────────────▲──────────────────────────▲──────────────┘
                            │ reads                    │ reads
   learner.js  ── SubjectSummary[] (normalises 5 schemas, read-only)
   journal     ── bustan_journal_v1 {days, streak, stars, events[], placement[]}
                            ▲ writes (only this layer)
   event bus   ── window 'bustan:learn' {type, grade, subject, id, score, ms}
        ▲            ▲              ▲              ▲             ▲
   shared engine  core.js      ui7 app.js     early.js     mostawa/exam
   (hooks.onSave) (finish())   (quiz end)     (complete)   (result)
                            │
   shell.js ── header: global streak, ثمار, sibling-subject switcher, notice queue
   routes.json ── lessonUrl(g,s,id,kind) — shared by JS and PHP (SchoolTasks, emails)
   server ── journal synced like any PER key; Ar::progress/SchoolStats read
             SubjectSummary via the same per-family adapters (PHP port, tested
             against the same fixtures as learner.js)
```

### 2.1 Contracts (the parts that make it one product)
1. **`SubjectSummary`** (pure function per schema family). The fixtures are real blobs from each family and become `tests/learner-model.cjs`. The PHP `Ar::progress` and `SchoolStats` are re-pointed to the same rules. This fixes P0-3 at the root.
2. **`bustan:learn` events**: a small, versioned payload. `report-log.js` becomes a listener, not a scraper.
3. **`bustan_journal_v1`**: one new per-child key, added to `PER` and `SYNC_KEYS`, merged by `ProgressMerge` like the others. It holds daily activity, the global streak, stars, placement records and the last 200 events.
4. **`routes.json`** and the manifest `routes`: one source for deep links, generated in P5 from manifests and `content.js`, together with `lessonTotals` (which replaces `LESSON_TOTALS` and `SchoolStats::TOTALS`).
5. **Notice queue** in `shell.js`: every overlay (trial, warm-up, tour, gift, install, school badge, guest note) registers with a priority. At most one modal and one toast per page.

### 2.2 Shippable sequence (each step behind a flag where it touches UI)

| Step | What ships | Size | Depends on |
|---|---|---|---|
| 0 | Hotfixes: `SchoolTasks` ui7 `#/quiz/`, `SchoolStats` reads `skills`/`completed`, mostawa and exam keys added to `PER`/`SYNC_KEYS`, link the G8 exam from g8 math; CI workflow | S | — |
| 1 | `learner.js` (read-only) plus fixtures. Hub tiles show progress rings and the real "continue" lesson | M | 0 |
| 2 | Event bus: emit from the shared engine (`hooks.onSave`) and add one line per legacy engine. `report-log.js` listens to events first | M | 1 |
| 3 | Journal: global streak and stars in the shell header on all 32 apps. Notice queue replaces the `sync.js` overlays | M | 2 |
| 4 | Learner Home v1: continue, today plan (next lesson per subject, overdue homework first), placement cards, offline badges | M | 1–3 |
| 5 | End-of-lesson "what next" sheet: next lesson here, plus one suggestion in another subject, plus a streak nudge. Rendered by the shell on `lesson_complete` | S | 2, 4 |
| 6 | `routes.json` and `lessonTotals` in the P5 build; PHP reads them; early and ui7 gain lesson aliases | M | P5 |
| 7 | Server: parent and teacher reports read the journal and `SubjectSummary`; weekly parent digest from the same data | M | 3, 6 |
| 8 | Single SW strategy and per-subject bumps (P5) | L | P5 |

### 2.3 Where the unification plan leaves gaps (for the plan's owner)
- **Scope**: P3/P4 cover g4/g5/g7. Nothing yet covers **g1–g3 (12 subjects)** or the g6/g8 Arabic and science core.js apps. The early g1/g2 fork (`early.js` 46.8 KB vs 31.2 KB) needs its own merge track.
- **No learner layer**: the engine keeps per-subject XP, hearts and achievements by design, with no hook for cross-subject state. Ask it to emit `bustan:learn` and to accept a `journal` writer, as above.
- **No route contract**: `SUBJECT-MANIFEST.md` has no `routes` and no `lessonTotals`. Add both, since the backend needs them today.
- **Server side out of scope**: `Ar::progress`, `SchoolStats`, `SchoolTasks` and `Report` each re-implement schema knowledge. Unifying the client without a shared normaliser keeps P0-3 alive.
- **Cross-cutting scripts untouched**: `sync.js`, `report-log.js` and `published.js` keep patching the DOM, and the new engine's markup will break their selectors (for example `sync.js:403` looks for «ابدأ التدريب»). Migrate them to events in the same PRs that move each grade.
- **SW/versioning**: P5 should replace `bump-sw.py` with content hashes and a shared-assets SW, or cache churn will keep growing.

### 2.4 Definition of done for "connected"
A child opens the site, lands on a home that names today's next lesson, finishes it, gets a "what next" sheet, sees one streak and one star count that moved, and can switch to a sibling subject in one tap. The parent sees the same numbers in the report the same day. A teacher's homework turns green when the child finishes, in every subject that has a bank. A placement result changes what the home recommends.
