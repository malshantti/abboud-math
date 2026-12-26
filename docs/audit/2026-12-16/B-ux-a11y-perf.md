# B — UX/UI, accessibility and performance audit: بستان التعلّم

**Scope:** the read-only clone at `/home/claude/abboud-math` (HEAD `6210126c`). Line numbers are for that tree. For minified one-line files, the number points at the line that holds the rule.

**Method: static analysis only.** I tried `npx playwright install chromium` and the download failed. There is no Chrome on the machine, so I took **no screenshots** and `/home/claude/audit/shots/` is empty. Layout findings at 1440×813 and 360px are worked out from the CSS and JS. Each one is marked *(computed)* and should be checked once a browser is available. I used scripts to measure:
- page weight (raw and gzip)
- every image (4,376 files)
- service-worker precache sizes
- contrast ratios (WCAG formula)
- font-size and touch-target values
- duplicated files and fonts
- colour sprawl

Scratch scripts are in `/home/claude/scratch-ux/`.

---

## 0. Root cause in one paragraph

The site feels "static and disconnected" because **one product is shipped as about 4 different front ends, and every copy has drifted from the others.** The families are:
- **early:** `g1/shared` and `g2/shared`, which are forks of each other
- **core:** `g3/shared`, plus g4, g5 and g7, plus g6 and g8 Arabic and science. There are 15 copies of `core.css` with 6 different hashes.
- **ui7/zaytoun:** g6 and g8 math and English
- **stand-alone pages:** landing, mostawa and kafala, each with its own palette

Each family has its own:
- token names (`--accent`, `--pri`, `--g`, `--ink`, …)
- fonts and base size
- navigation
- gamification rules
- PWA scope

A grade-8 child who moves from Math to Arabic changes app, font, green, XP curve and hearts rules. Most findings below are symptoms of this. The fix is the token and component unification already started in `assets/engine/tokens.css`. Today only **4 of 37** pages load it (g6 and g8 math and English).

---

## P0 — breaks the learning experience for real children

### P0-1. Grade 1 basket steps: «نكمل» ends up below the fold, and the child gets no cue. *(computed)* — **S**
- **Evidence:**
  - The next button is shown by `query('[data-action="next"]').hidden=false` and then `.focus({preventScroll:true})`, so it is never scrolled into view (`g1/shared/early.js:168`).
  - The button sits at the very end of `.g1-stage`, after the scene, the build area and the feedback (`early.js:146`).
  - The stage stacks: header (~110px) + progress (43) + caption (30) + prompt (26px at line-height 1.8, ~94) + scene (`min-height:210` + 36 margin) + build area (source 64 + basket `min-height:150` + bar with a 48px counter, ~300) + feedback (~78) + button (60), plus gaps of 22px. That comes to **about 1,100px**.
  - The dialog is limited to `max-height:calc(100dvh - 36px)` and starts at `3dvh`, which gives about 777px at 813px height (`early.css:11`, `:77`).
  - So after a correct answer the button appears about 300px below the visible area. A non-reader cannot tell that anything happened.
- **Fix:**
  1. Make the dialog footer a **sticky action bar** (`position:sticky; bottom:0`) that holds Check and Next, the same pattern as the sticky `.g1-modal-head`.
  2. When Next is shown, call `scrollIntoView({block:'nearest'})`.
  3. Play the engine phrase «نكمل» with a pulse animation (reduced-motion safe).
  4. On `.g1-build` tasks, shrink or drop `.g1-scene`, because the basket is the scene.
- Build this once as a component (see §4). Every grade's quiz needs it.

### P0-2. The Arabic zero «٠» in the basket counter looks like a stray dot. — **S**
- **Evidence:**
  - The counter starts as `<output class="g1-counter">'+ar(0)+'</output>` (`early.js:135`). `ar()` maps `0` to `٠` (`early.js:4`).
  - It is set at 48px in G1Baloo (`early.css:11` `.g1-counter`). The ٠ glyph is a small dot.
  - The same thing happens anywhere a lone `٠` is shown: `.g1-tap-total` (`early.css:65`) and scores such as «٠ من …».
- **Impact:** grade-1 children read an empty basket as a mistake or a glitch. This is exactly the moment the lesson is meant to teach "zero".
- **Fix:** add a helper `arNum(n)` that renders 0 as `<span class="ar-zero" aria-label="صفر">٠</span>`. The span is a visible lozenge, about 0.32em, with a border and a 45° rotation, matching the shape in the textbook. When the counter is 0, show the word «صفر» under the digit. Put a fixed label «في السلة:» before the counter. Use the helper across early, core and ui7.

### P0-3. Grade 2 Math, Arabic and Life have no narration at all, and the g2 engine is a stale fork of g1. — **M–L**
- **Evidence:**
  - `g2/README.md:18`: «لا توجد تسجيلات صوتية جديدة…».
  - `g2/math/index.html` and `g2/arabic/index.html` load no `audio.js`. Only g2 English has audio.
  - `g2/shared/early.js` is 31 KB against g1's 47 KB.
  - `g2/shared/early.css` differs from g1's in 159 rule lines. g2 misses the rv1 and rv2 upgrades: drag and tap into the basket, tap-counting, in-step tracing, the adult fold, and the audio toggle.
- **Impact:** 7-year-olds are still emergent readers, and they cannot do Grade 2 Arabic or Math alone. Any fix to g1 has to be made twice.
- **Fix:**
  1. Merge into **one** `assets/early/early.js` and `early.css`, configured per grade through `data-grade`.
  2. Run the existing voice pipeline (`g1/shared/voice/build.cjs`) on the g2 courses.
  3. Until audio exists, show the «اطلب من شخص كبير أن يقرأ» banner prominently.

### P0-4. Inside one grade, subjects are different apps. — **L (strategic)**
- **Evidence (grade 6 and grade 8):**
  - Math and English load `tokens.css`, `style.css`, `ui7.css`, `zaytoun.css`, `components.css` and 5 more stylesheets. Arabic and Science load `core.css` and `explore.css`.
  - Sidebars differ: 196px (`tokens.css` `--sidebar`) against 250px (`core.css` `body{padding:0 250px…}`).
  - Body fonts differ: Baloo forced with `!important` (`g8/math/typography.css`) against Cairo 17px (`core.css`).
  - Primary greens differ: `#6c854c` against `#647b43`.
- **Gamification differs too** (`assets/engine/ENGINE-INVENTORY.md` §1.5 and §2.5):
  - **ui7:** a flat 200 XP per level with no cap. Hearts **block quizzes and challenges at 0** (`app.js:233-235`) and refill +1 every 20 minutes.
  - **core:** a 100×1.25 curve capped at 99. Hearts reset daily and never block.
  - So one child shows a different level and different hearts rules in each subject.
- **Fix:** follow the P3 engine extraction, but put the **shell and gamification contract first**:
  1. One top bar and one subject switcher (shell.js already exists, see P1-6).
  2. One XP/level/streak model, held in `profiles.js` and shared across all subjects.
  3. Hearts that never block a quiz (pedagogy).
  4. One body font.
- This is the change that will make the product feel connected.

---

## P1 — serious quality, accessibility or performance problems

### P1-1. Text far too small in the shared engine, patched with `!important`. — **M**
- **Evidence:**
  - `g8/math/zaytoun.css` has 64 `font-size` declarations at 8–10px (17×8px, 20×9px, 27×10px).
  - The **shared** `assets/engine/components.css` has 45 declarations at 8–10px and 26 at 11px.
  - `g8/math/typography.css` raises them again with **74 `!important`** rules.
  - `comfort.css` adds another `max(14px,1em)` patch.
- **Impact:** Arabic below 12px is unreadable for children. Any element the patch list misses ships at 9px. New engine components inherit the problem.
- **Fix:** add `--fs-*` tokens with a 13px floor for meta text and 16px for body. Rewrite the components.css values. Delete the typography.css patch list. Add a CI lint that fails on `font-size` below 12px.

### P1-2. Colour contrast failures (WCAG AA 4.5:1 for normal text). — **S**

| Pair | Where | Ratio |
|---|---|---|
| white on `--o` #dca349 | `.btn.gold` in `g8/math/ui7.css` | **2.24** |
| white on `--y` #e2b657 | `.pn.done .disc` in ui7.css | **1.90** |
| white on `--r` #df8274 | `.nbadge`, `.bl-st.bad` in `g8/math/style.css` | **2.77** |
| white on #f59e0b | `.tag` (11px) in style.css | **2.15** |
| white on `--b` #6b96ac | ui7 tiles | **3.19** |
| white on `--acc` #e8a33d | `.btn.acc` in `g3/shared/core.css` (fixed in g4 with `color:var(--tx)`, a sign of fork drift) | **2.16** |
| `--hint` #7d8976 (after override) on #f8f9f5 | ui7 (6×) and zaytoun (4×) hint text | **3.48** |
| white on `--g` #6c854c | ui7 primary buttons at 16–17px | **4.12** |

What passes:
- core `--pri` #647b43 with white text: 4.71
- early primary, dark #133d08 on #58bc2c: 5.09
- early muted #586a61: 5.47

**Fix:** define `--on-*` foreground tokens per fill: dark ink on gold, yellow and coral; white only on fills darker than 4.5:1. Darken `--g` to about #5f7742.

### P1-3. The PWA is split into 33 apps. — **M**
- **Evidence:**
  - Each of the 32 subject pages links its own `manifest.webmanifest` with `scope:"./"`, and there are 32 subject `sw.js` files.
  - App names use 4 schemes: «زيتون» (g6 and g8 math), «English الرابع», «بستان التعلّم», «العربيّة السّادس».
  - g6 and g8 math use the deprecated `"purpose":"any maskable"`. The subject manifests have no `id`.
  - `<meta name="theme-color">` is **#58cc02** on all g1 and g2 pages (a Duolingo green that is not the brand), #647b43 elsewhere, and #6f9e23 on mostawa and the g8 exam.
- **Impact:** installing from a lesson page installs a single-subject app. Links to other subjects leave the app window, which breaks the "connected platform" promise, and the home screen fills with lookalike icons.
- **Fix:**
  1. Every page links the **root** manifest (`id:"/"`, `scope:"/"`).
  2. Subject service workers become cache partitions of the root worker, or keep their files but stop linking their own manifests.
  3. Use a single theme colour token.
  4. `app-install.js` offers install only from the dashboard.

### P1-4. Caching wastes bandwidth on mobile data. — **S–M**
- **Fonts are copied per subject:**
  - 89 `.woff2` files (3.1 MB) where 9 are unique.
  - g4 to g8 subjects each load `fonts/baloo-arabic.woff2` and the Cairo pair from their own folder. The CSS uses `url(fonts/…)`.
  - So every subject re-downloads about 150 KB of the same fonts and caches it under a new URL.
- **Service-worker version strings:**
  - Versions are 0.5–1.2 KB chains of every global bump (for example `sw.js:3`, `g8/math/sw.js:2`).
  - Any global change renames **all 33 caches**, so a returning child re-downloads the full precache.
  - Precaches range from 0.64 to 1.74 MB each, about 40 MB in total. g3 Math alone also precaches 3.75 MB of mp3.
- **Version mismatch:** `profiles.js` injects `shell.js?v=em1` (it copies its own query string), but `sw.js` precaches `shell.js?v=nav2`. Offline it only works through the `ignoreSearch` fallback.
- **Fix:**
  1. All CSS points at `/assets/fonts/`, and the duplicates are deleted.
  2. Version each file by a short content hash in the URL, with `Cache-Control: immutable, max-age=31536000` for hashed assets (`.htaccess` currently gives JS and CSS 1h).
  3. Use one short cache name per deploy, plus a cache per subject keyed by that subject's own manifest hash.

### P1-5. Too much JavaScript per page, and a whole year of content parsed up front. — **M**

| Page | Scripts | JS raw | JS gzip | CSS files and size |
|---|---|---|---|---|
| g8/english | 22 | 735 KB | 214 KB | 9 files, 163 KB |
| g6/math | 26 | 577 KB | — | 10 files, 161 KB |
| g8/math | 23 | 475 KB | 161 KB | — |
| g4/math | 13 | 433 KB | 137 KB | — |
| g1/math | 8 | 267 KB | 94 KB | — |
| landing | 7 | 148 KB | 53 KB | — |

- The largest single files are full-year content: `g8/english/audio-manifest.js` 195 KB and `g8/arabic/content.js` 193 KB.
- None of the JS is minified (gzip is on in `.htaccess`).
- On top of that, `profiles.js` injects `sync.js`, `shell.js`, `tour.js` and `track.js` at runtime (`profiles.js`, around split-line 426–445). Setting `defer=true` on a script created by JS has no effect: those scripts run **async**, so the sidebar shell paints after the page and causes a layout shift and flash.
- **Fix:**
  1. Load each unit's content on demand (`content/<unit>.json`).
  2. Minify at deploy.
  3. Put `<script defer src="/shell.js">` and `shell.css` statically in each page's HTML.
  4. Budget: 120 KB gzip of JS on a subject page.

### P1-6. Guests see a brochure, not the product. — **M (product)**
- **Evidence:** an inline script on all 32 subject pages sets `html[data-guest]` when there is no `bustan_session`. It hides `body>*` except `.seo-intro` and turns every later `<script>` into `type="text/plain"` (for example `g4/math/index.html`).
- **Impact:** a parent arriving from search cannot try a single lesson. The only interactivity is the 4 landing-page demo questions. This feeds the "static site" impression.
- **Fix:** add a «جرّب درسًا» sample mode. Run one unit of one lesson per subject for guests on a temporary local profile, with a soft sign-up wall after the lesson ends.

### P1-7. Focus visibility and custom controls. — **S**
- **Evidence:**
  - The global focus ring in `comfort.css` covers only `a`, `button`, `summary` and `[role=tab]`.
  - The g8 number-line slider (`g8/math/lab.js:10`, `<g class="nl-marker" tabindex="0" role="slider">`) has `outline:none` (`style.css:209`), **no `aria-valuenow`, `aria-valuemin` or `aria-valuemax`**, and its label is only «المؤشر».
  - `#app:focus{outline:0}` in zaytoun.css.
- **Fix:** add a global `:focus-visible` ring using `--focus-ring` for `[tabindex]` and `[role]` elements. Add slider value attributes and `aria-valuetext`. Make sure arrow keys move the slider.

### P1-8. Touch targets are below 44px on key controls in grades 3–8. — **S**
- **Evidence:**
  - The quiz exit button `.qbar .x` is **32×32** in every core copy (`g4/math/core.css:103`). It is destructive and placed beside the progress bar.
  - `.ltop .x` is 36×36 (`ui7.css`), `.ib` is 38×38 (`style.css`), and `.lab-categories button` is 34–38px tall in the shared `components.css`.
- **Fix:** add a `--target-min` token (44px; 64px for early grades). Ask for confirmation before leaving a quiz mid-way.

### P1-9. Hearts gate learning (ui7). — **S**
At zero hearts, ui7 blocks quizzes and the daily challenge (`g8/math/app.js:233`). For children aged 11–14 this punishes exactly the learners who need practice, and the rule differs from the core engine. **Fix:** hearts become optional, decorative feedback. Never block a quiz. Unify with P0-4.

---

## P2 — polish and consistency debt

1. **Typography contradicts its own decision.**
   - `tokens.css` note 8 says the early layer uses a "22px baseline". `early.css:5` sets `22px G1Cairo`, but `early-ui.css:51` overrides it to **20px Baloo**, and primary buttons go down to 54px and 19px (`early-ui.css:316`).
   - Upper grades use Baloo, a display face, for long Arabic body text in g6/g8 math and English, but Cairo elsewhere. Naskh appears only in Arabic.
   - **Fix:** Cairo (or IBM Plex Arabic, already in `assets/fonts`) for body text, Baloo for headings and numerals only. **S–M**
2. **Colour sprawl.**
   - 790 unique hex values across the sampled stylesheets: early-ui 130, zaytoun 114, style 94, components 89.
   - Six different primary greens: #647b43, #6c854c, #6f9e23, #58bc2c, #487d46, #58cc02.
   - **Token-name collision:** `--r` is red in `tokens.css` and ui7, but an **18px radius** in `core.css:5`.
   - **Fix:** see §4. **M**
3. **RTL uses physical properties.**
   - `components.css` has 36 physical left/right declarations and 0 logical ones. `zaytoun.css` has 21/0 and `core.css` 15/0.
   - g4 English JS has only 5 `lang="en"` markers, against 56 in g8 English. English islands may be read with an Arabic voice, and their punctuation and alignment may flip.
   - **Fix:** use logical properties in shared components, and wrap every English string with `lang="en" dir="ltr"` through one helper. Check this at runtime. **M**
4. **Per-choice speaker buttons overlap the answer buttons (g1).**
   - `.g1-say-choice` is absolutely positioned, 44px, over the corner of the choice (`early.css` around :44). In 3-choice layouts it is 38px and centred at the top.
   - A 6-year-old's tap often triggers the wrong one.
   - **Fix:** put a separate 56px speaker row under each choice, or use long-press to listen. **S**
5. **Dark mode is partial.**
   - The early layer (g1–2), the landing page and mostawa have no dark rules. g4 `explore.css` has only 5 dark rules against 73 colours.
   - The theme key `abboud_theme` is shared, so a child who switches to dark mode in g4 sees white pages in g1 and patches of light cards.
   - **Fix:** either take dark mode out of child pages or drive it fully from tokens. **M**
6. **Brand naming.** «زيتون» (the mascot) appears as the app name in g6 and g8. mostawa shows the text logo «🌱 بستان التعلّم» instead of the brand logo. Storage keys use `abboud_*` and `bustan_*`. **S**
7. **Voice.** Narration uses `ar-SA-HamedNeural`. For Palestinian children, review a Levantine-neutral MSA voice, or human recordings (`g1/shared/voice/human.json` exists). **M**
8. **Offline policy is inconsistent.** g3 Math precaches its audio and no other subject does. Pick one policy, such as "download this unit for offline", with visible storage size. **S**
9. **Redundant guest gate.** It stacks two kinds of hiding (`display:none` plus disabling scripts) on top of the visible SEO block. Search engines see the same page as guests, so this is fine. Revisit if P1-6 adds a sample mode.

---

## What is already good (keep)

- **Images are well optimised.**
  - 4,258 of 4,376 images are WebP, and **no image is over 200 KB**. The largest are `visitor-hero-v1.webp` at 184 KB and `visitor-discover-v1.webp` at 142 KB.
  - The landing page uses `srcset` and `<picture>`, sets `width` and `height` on every `<img>`, and gives the hero image `fetchpriority=high`.
- **Reduced motion** is handled in early.css, comfort.css, landing.css, login.css, mostawa and kafala.
- **Skip links** exist on every page.
- **g1 dialog:** focus moves to the step heading, the counter uses `aria-live`, and the close button has a label.
- **Grade-1 targets** are generous: choices 68px or more, the speaker toggle 54px, nav 58–69px. Audio plays only from recorded clips.
- **Server:** `.htaccess` turns on deflate, cache headers, HSTS and `nosniff`.
- No `user-scalable=no` anywhere, and no render-blocking scripts in any `<head>` (all are deferred or at the end of `<body>`).

---

## 4. Design-system recommendation (extends `assets/engine/tokens.css`)

Keep `tokens.css` as the single entry point and grow it into **three layers plus two scoping attributes**. Load it **first on all 37 pages**.

1. **Primitives** (new `--olive-50…900`, `--gold-*`, `--sky-*`, `--plum-*`, `--clay-*`, `--sand-*`).
   - Build the olive ramp from #647b43, which is today's theme colour, manifest colour and core `--pri`.
   - Delete the other five greens.
2. **Semantic tokens** (used by rules):
   - colours: `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-primary` and `--on-primary`, `--color-success`, `--color-danger`, `--color-info`
   - foreground pairs: `--on-gold`, `--on-coral`, and so on, so no fill ships with a failing foreground (P1-2)
   - `--focus-ring`
   - type scale `--fs-xs: 13px` … `--fs-2xl`, with a hard 13px floor
   - spacing scale `--sp-1…8` on 4px steps (tokens.css note 5 says spacing tokens are still missing)
   - `--radius-sm/md/lg`, `--target-min`
   - Rename the overloaded `--r` to `--color-danger` and keep `--r` as a deprecated alias, so the old files keep working.
3. **Legacy alias layer** (`tokens-legacy.css`). It maps each family's names onto the semantic tokens so every family can switch to `tokens.css` with no rewrite:
   - early: `--ink`, `--muted`, `--accent`, `--light`, `--edge`
   - core: `--tx`, `--mut`, `--pri`, `--acc`, `--blue`
   - ui7: `--g`, `--o`, `--b`, `--y`
   - Remove the aliases one file at a time.
4. **`[data-band="early|middle|upper"]`** on `<html>` sets base font size, target size, body font and motion intensity:

| Band | Grades | Base | Targets | Fonts | Hearts and timers |
|---|---|---|---|---|---|
| early | 1–2 | 22px | 64px | Baloo headings, Cairo body | none |
| middle | 3–5 | 18px | 48px | — | — |
| upper | 6–8 | 17px | 44px | Plex or Cairo body | — |

   This replaces the separate early.css, core.css and ui7 bases and keeps the pedagogical decision for grades 1–2 as configuration rather than a fork.
5. **`[data-subject]`** sets **one** subject hue per subject: math olive, Arabic plum, English sky, science teal, life clay. Each hue has a pre-validated `--subject-ink` (≥4.5:1 on white) and `--subject-tint`. This unifies the four parallel subject maps (early.css:6-8, early-ui.css:61-72, ui7, landing).
6. **`assets/fonts/fonts.css`**: one `@font-face` file with absolute `/assets/fonts/` URLs. Delete the 80 duplicate font files.
7. **Component layer** (`components.css`). Build these first because they fix the P0 and P1 items:
   - button (primary, secondary, ghost, danger) with `--on-*` text colours
   - choice tile with a built-in, non-overlapping speaker slot
   - **dialog with sticky action bar** (P0-1)
   - top bar and subject switcher (from shell.js), one per product
   - progress, counter (with the zero rendering from P0-2) and badge
   - lesson card and bottom nav
8. **Guard-rails in `tests/`**: a lint that fails a PR on
   - new hex literals outside `tokens.css`
   - `font-size` below 13px
   - more `!important` than the current baseline (zaytoun 36, ui7 64, typography 74)
   - physical left/right properties in `assets/engine/`
   - a contrast check over every `--color-*`/`--on-*` pair

**Suggested order:**
1. The fonts.css and root-manifest consolidation: low risk, immediate bandwidth and PWA gain.
2. The sticky action bar and zero rendering in early (P0-1, P0-2).
3. tokens.css plus the alias layer on all pages (no visual change).
4. Contrast and type-floor fixes through tokens.
5. The shared shell and gamification contract (P0-4).
6. Merge the g1 and g2 engines and add g2 audio (P0-3).
