# جرد المحركين — ui7 (ثامن) وcore.js (سابع)

> الحالة: **جرد موثّق فقط** (P3، الخطوة 2 من خطة التوحيد). لا كود محرك ولا محوّلات بعد؛ الاستخراج في P3 الخطوة 4 بعد موافقة محمد ودمج #397.
> الأساس: `main` عند `4898996` (2026-12-13). قُرئت الملفات سطرًا سطرًا عبر GitHub؛ أرقام الأسطر أدناه من تلك القراءة. لم يُشغَّل أي كود.

الملفات المجردة:

| المحرك | الملفات | الحجم |
|---|---|---|
| `ui7` (رياضيات/إنجليزي 6 و8) | `g8/math/app.js` | 75,783B — 406 أسطر طويلة |
| `core.js` (16 مادة) | `g7/math/core.js` + `g7/math/explore.js` + `g7/math/les.js` | 27,581B + 24,639B + 13,809B |

تنبيه أول من القراءة: ترويسة `g7/math/core.js:1` تقول «محرّك مشترك لمواد العربية والعلوم (الصفّان السادس والثامن)» وترويسة `explore.js:1` مشابهة — تسميتان قديمتان لا تصفان الاستعمال الحالي (الملف نفسه يعمل في رياضيات سابع). لا تعتمد على الترويسات عند الاستخراج.

## 1. محرك core.js — سابع رياضيات

### 1.1 البنية والتحميل

- الإعداد من `window.CFG` (`{grade, subject, key, ap, title, audio, lesmode}` — `g7/math/index.html:69`)؛ المفتاح `K=CFG.key` (`core.js:4`).
- ترتيب التحميل (`index.html`): `profiles.js` ← `content.js` (`UNITS`) ← `core.js` ← `mgen.js` ← `les.js` ← `lab.js` ← `adv.js` ← `explore.js` أخيرًا. كل ملف لاحق **يستبدل** مسارات سابقة في كائن `R` نفسه: `les.js` يعرّف `R.home/R.u/R.test/R.basics/R.b/R.play/R.adv/R.lab/R.l`، ثم `lab.js` يستبدل `R.lab/R.l`، ثم `adv.js` يستبدل `R.play/R.adv`، ثم `explore.js` يستبدل `R.home/R.play/R.lab/R.basics/R.u` ويضيف `R.unit`. الاستخراج يجب أن يحسم هذا التكديس في مسارات واحدة صريحة.
- الواجهة العامة: `window.APP={$,$$,esc,ar,rnd,pick,shuffle,ic,S,save,addXP,quiz,R,render,say,fig,toast,digits,checkAch,hdr}` (`core.js:138`)، و`les.js` يضيف `A.gen` و`A.bookPage/bookText`، و`explore.js` يضيف `A.scopeUnits`.

### 1.2 الدوال (core.js)

أدوات: `$ $$ esc ar` (أرقام عربية مشرقية) `rnd pick shuffle today ic digits toast fig say` (صوت مسجّل فقط من `AR_AUDIO`، `core.js:38-43`).
الحالة: `blank storedProgress save addXP lvl hdr`.
التوجيه: `render` (`core.js:47-54`) + `offline` (بطاقة الحفظ دون اتصال).
الاختبار: `quiz` (`core.js:75`) و`R.quiz/R.after_quiz` و`finish` (`core.js:89`).
التقدّم: `mastery nextGoal checkAch` و`ACH` و`bkLadder` (سلّم الرتب) و`R.ach`.
التقرير: `R.report` (`core.js:118`) و`stuRows allStudents csvBlob R.after_report` (تقرير أهل + CSV لكل الطلاب عبر `PROFILES.dataOf`).

`explore.js` يضيف: `title items partName unitName scopeSelect banner lvlG7 profileName unitStats nextLesson courseCard coursesHTML` ومسارات اللوحة.
`les.js` يضيف: مولّدات أسئلة الدرس (`termQs factQs genQs bookQs lesQs`) وفكّ ترميز الصفحات (`P2/printedPage/PGL`، `les.js:17-20`).

### 1.3 المسارات الفعلية

الموجّه: `location.hash` يُقسم على `/`، أول جزء اسم المسار، والباقي وسائط (`core.js:47-48`). لا يوجد مسار `#/lesson/...` ولا `#/play` بمعنى الخطة وحده — القائمة الفعلية:

| المسار | المعرِّف | ملاحظة |
|---|---|---|
| `#/home[/<part>]` | `explore.js:39` | اللوحة؛ الوسيط رقم الجزء |
| `#/unit/<id>` | `explore.js:65` | صفحة وحدة (أُضيف في #393) |
| `#/u/<lessonId>[/<section>]` | `les.js:28`، يغلّفه `explore.js:112` | الدرس؛ للعربية الوسيط الثاني قسم `sec` |
| `#/test/<unitId>` | `les.js:39` | اختبار وحدة: 12 سؤالًا، مفتاح تقدّم `T:<unitId>` |
| `#/basics` و`#/b/<id>` | `les.js:42-43`، `explore.js:110` يستبدل القائمة | الأساسيات |
| `#/play[/<scope>]` و`#/adv/<id>[/<scope>]` | `explore.js:106`، `les.js:49-51`، `adv.js:46-49` | المغامرات ونطاق الوحدة |
| `#/lab` و`#/l/<id>` | `lab.js:16-20` | المختبر |
| `#/ach` | `core.js:112` | الإنجازات وسلّم الرتب |
| `#/report` | `core.js:118` | تقرير التعلّم |
| `#/quiz` | `core.js:76` | حالة داخلية أثناء الاختبار، ليست وجهة تنقّل |

خطافات ما بعد العرض: `R.after_quiz/after_u/after_b/after_adv/after_l/after_report/after_unit` يستدعيها الموجّه بنفس الوسائط.

### 1.4 الحالة والتقدّم

```js
blank = {xp:0, streak:0, last:'', hearts:5, hday:'', done:{}, seen:{}, ach:[], days:{}, log:[], qs:0, ok:0}  // core.js:25
```

- القراءة: `PROFILES.readProgress(K)` إن وُجد، وإلا `localStorage.getItem(K)` (`core.js:26`). الكتابة: `PROFILES.writer(K)` أو `localStorage.setItem` (`core.js:28`). الدمج فوق `blank()` بـ`Object.assign` (`core.js:27`).
- `done[lessonId]` نسبة إتقان (العتبة 70 في `explore.js:34-35`)؛ `seen{}` للزيارات (`lab:<id>` للمختبر)؛ `days{}` نقاط كل يوم؛ `log[]` سجل إنهاءات؛ `qs/ok` عدّادا أسئلة/صحيحة.
- مفاتيح أخرى يلمسها: `bustan_session` (قراءة للاسم في التقرير، `core.js:118`) و`abboud_theme` (`core.js:136`).

### 1.5 XP والمستوى والقلوب والسلسلة

- **المستوى** (`core.js:34`، حرفيًا): `need=100` للمستوى الأول، ويكبر `need=Math.round(need*1.25)` كل مستوى، والسقف مستوى 99. أسماء الرتب 8 (`LV`، `core.js:33`: بذرة…بستان)، رتبة لكل مستويين.
  - نسخة مكررة من نفس السلّم في `explore.js:25` (`lvlG7`) لأن `lvl/LV` غير مكشوفين في `window.APP` — تعليق صريح في `explore.js:23`. الاستخراج يلغي التكرار.
- **كسب XP:** إنهاء اختبار: `ok*10 + (pc===100 ? 20 : 0)` (`core.js:89`)؛ وكل منح يمرّ بـ`window.BK_XP` إن وُجد (`core.js:31`).
- **القلوب:** 5، تُصفَّر إلى 5 عند أول تحميل في يوم جديد (`hday`، `core.js:30`)؛ إجابة خاطئة في الاختبار −1 بحدّ أدنى 0 (`core.js:84`). لا منع من اللعب عند صفر قلوب في هذا المحرك.
- **السلسلة:** في `addXP` فقط (`core.js:32`): إن كان آخر يوم نشاط أمس زادت 1، وإلا عادت إلى 1. التاريخ بصيغة محلية غير مُصفَّرة (`2026-12-3` — `today()` في `core.js:10`).

## 2. محرك ui7 — ثامن رياضيات

### 2.1 البنية والتحميل

- المحتوى من `window.CURR` والمفتاح ثابت في الكود: `KEY='abboud_math_v1'` (`app.js:3`) — لا `CFG` هنا؛ المادة مضمّنة في المحرك.
- يعتمد على وحدات خارجية محمّلة قبله (`index.html`): `data.js/content.js/content5.js` (المحتوى)، `gen.js/gen5.js` (مولّدات الأسئلة)، `icons.js` (`ICON`)، `fx.js` (`FX`)، `lab.js/lab5.js` (`LAB`)، `cases.js/hw.js/v4.js/zaytoun.js/basics.js`، ثم `app.js` أخيرًا.
- حقن عكسي: `app.js` يمرّر واجهته إلى `window.V4({...})` و`window.ZAYTOUN_UI({...})` (`app.js:399-401`)، وهما يضيفان مسارات وتبويبات (`sky/coach/friends` في جدول التبويبات `app.js:399`). أي استخراج يجب أن يجرد هذين أيضًا قبل نقل `app.js`.

### 2.2 الدوال والعروض

الحالة: `fresh norm save sk status locked` (`app.js:29-38`). النقاط: `addPts countCorrect progress hearts hdr` (`app.js:45-53`). المراجعة المتباعدة: `noteMis addReview dueReviews reviewResult` (`app.js:55-60`). الإنجازات: `ACH` (20 إنجازًا) و`checkAch` (`app.js:64-89`). عرض الأسئلة: `renderItem` و`quizRun` (`app.js:131,229`) بثلاثة أنماط (تدريب/اختبار/تشخيص). الرحلة: `journeyMap runJourney stationIntro runSkills placementResult` (`app.js:268-308`). التقرير: `summary allStudents csvOf dl bk` (نسخة احتياطية JSON) (`app.js:339-372`).

العروض `V.*` (`app.js:160-346`): `basics home map unit lesson practice quiz review daily lab game diag ach report` — زائد ما يحقنه `V4/ZAYTOUN_UI`.

### 2.3 المسارات الفعلية

الموجّه: `route()` يقسم الـhash ويأخذ **وسيطًا واحدًا فقط** (`app.js:389`)؛ المجهول يسقط إلى `V.home`.

| المسار | ملاحظة |
|---|---|
| `#/home` | اللوحة |
| `#/map` | خريطة الرحلة/المهارات |
| `#/unit/<id>` | وحدة من `CURR` |
| `#/lesson/<id>` | درس أو مهارة تأسيسية (`P01...`) |
| `#/practice/<id>` | تدريب 10 أسئلة |
| `#/quiz/<id>` | اختبار درس أو وحدة (10–16 سؤالًا، نجاح 80%) |
| `#/review` | مراجعة متباعدة مستحقة |
| `#/daily` | تحدّي اليوم (5 أسئلة) |
| `#/diag` | رحلة تحديد المستوى |
| `#/lab[/<k>]` و`#/game` | المختبر وسباق الأعداد |
| `#/basics` | من `basics.js` عبر `BASICS_VIEW` |
| `#/ach` و`#/report` | الإنجازات والتقرير |
| `#/sky` `#/coach` `#/friends` | من `zaytoun.js/v4.js` المحقونين، لا من `app.js` نفسه |

لا يوجد `#/test/:id` ولا `#/play` في هذا المحرك؛ اختبار الوحدة هو `#/quiz/<unitId>`.

### 2.4 الحالة والتقدّم

```js
fresh = {name, created, points:0, streak:0, lastDay:null, time:0, skills:{}, mis:{}, diag:null, quizzes:[], sessions:[]}  // app.js:29
norm() يضيف عند غيابها: hearts:5, hLost:0, ach:{}, daily:{date,n}, goal:10, review:{}, games:{}, dch:null, labs:{}, reviewed:0  // app.js:32
```

- القراءة/الكتابة بنفس نمط سابع: `PROFILES.readProgress(KEY)` / `PROFILES.writer(KEY)` مع سقوط إلى localStorage (`app.js:30-34`). الاسم يُزامَن من `PROFILES.current()` عند التحميل (`app.js:31`).
- `skills[id]={status, att, cor, best, time, run, lastAt?, unlocked?}` (`app.js:35`)؛ الحالات: `mastered/learning/weak/untested/locked` (`app.js:39`).
- مفاتيح أخرى: `bustan_g8_english_v1` (قراءة تقدّم الإنجليزية للتقرير، `app.js:342`)، `abboud_coach_cfg` (`app.js:375-381`)، `abboud_theme` (`app.js:396`).
- تتبّع وقت: كل 5 ثوانٍ أثناء وجود درس مفتوح (`app.js:91`).

### 2.5 XP والمستوى والقلوب والسلسلة

- **المستوى** (`app.js:42`، حرفيًا): `const XPL=200, level=()=>1+Math.floor(S.points/XPL)` — **ثابت 200 لكل مستوى، بلا نمو وبلا سقف، ولا توجد دالة `lvl()` أصلًا** (الخطة افترضت قراءة `lvl()` في المحركين؛ في ثامن اسمها `level`). أسماء الرتب من `FX.lvInfo` (9 مستويات معروضة في السلّم، `app.js:328-329`).
- **كسب النقاط:** تدريب: 10 للصحيحة (5 مع تلميح) (`app.js:225`)؛ اختبار: 15 (`app.js:231`)؛ مراجعة: 12 (`app.js:250`)؛ تحدّي اليوم: `score*5+20` (`app.js:255`)؛ هدف اليوم (10 إجابات صحيحة افتراضيًا): +30 (`app.js:49`). وكل منح يمرّ بـ`BK_XP` إن وُجد (`app.js:45`).
- **القلوب:** حدّ أقصى 5؛ خسارة −1 عند خطأ في الاختبار/التحدّي (`app.js:231`)؛ **استرداد زمني: +1 كل 20 دقيقة** منذ آخر خسارة (`hearts()`، `app.js:51`)؛ واسترداد فوري: كل 3 إجابات صحيحة في التدريب +1 (`app.js:225`) وكل مراجعة صحيحة +1 (`app.js:250`). عند صفر قلوب يُمنع الاختبار/التحدّي (`noHearts`، `app.js:233-235`) — سلوك لا يوجد في سابع.
- **السلسلة:** في `addPts` (`app.js:46`)، بنفس منطق سابع لكن بتاريخ ISO مُصفَّر (`toISOString().slice(0,10)`).

## 3. ما يقرأه المحركان من profiles.js

نفس العقد في الاثنين، ويُعاد استخدامه كما هو في المحرك المشترك:

| الدالة | الاستعمال | الموضع |
|---|---|---|
| `PROFILES.readProgress(key)` | قراءة تقدّم المادة للطالب الحالي (مع معالجة حالة الانتقال بين الملفات) | `profiles.js:112`؛ يُستدعى في `core.js:26` و`app.js:30` |
| `PROFILES.writer(key)` | كاتب محروس ضد تبديل الملف في تبويب آخر | `profiles.js:83`؛ `core.js:28` و`app.js:33` |
| `PROFILES.current()` | اسم الطالب الحالي | `profiles.js:115`؛ `app.js:29,31` |
| `PROFILES.list()` + `PROFILES.dataOf(id,key)` | تقرير كل الطلاب وCSV | `profiles.js:15,135`؛ `core.js:129` و`app.js:343` |

قائمة `PER` (`profiles.js:8`) هي سجلّ مفاتيح التقدّم الـ32 كلها — أي مفتاح جديد في المحرك المشترك يجب أن يُضاف إليها وإلى `SYNC_KEYS` في الخادم وإلا لن يُزامَن.

## 4. مقارنة جنبًا إلى جنب — ما يجب أن يُعامِلَه المحرك المشترك

| البند | core.js (سابع) | ui7 (ثامن) | قرار الاستخراج |
|---|---|---|---|
| مصدر الهوية | `CFG` من `index.html` | مضمّنة في الكود (`CURR` + مفتاح ثابت) | البيان (`SUBJECT-MANIFEST.md`) يغذّي الاثنين |
| شكل المحتوى | `UNITS` (أجزاء) | `CURR.semesters` (فصول + مهارات + متطلبات) | ContentSchema + محوّلان |
| الموجّه | وسائط متعددة + خطافات `after_*` | وسيط واحد، بلا خطافات | موجّه واحد بوسائط متعددة وخطافات اختيارية |
| المسارات | `home unit u test basics b play adv lab l ach report quiz` | `home map unit lesson practice quiz review daily diag lab game basics ach report` (+محقونة) | قائمة موحّدة؛ أسماء سابع القديمة (`u/b/l/test`) تبقى أسماء بديلة حتى لا تنكسر الروابط المحفوظة |
| حقل النقاط | `xp` | `points` | اسم واحد في الشكل الجديد، والقراءة تقبل الاثنين |
| سلّم المستوى | حاجة 100 وتكبر ×1.25، سقف 99 | ثابت 200، بلا سقف | **معامِل لكل مادة** — لا يُوحَّد الرقم؛ تغييره يغيّر مستوى كل طالب قائم |
| القلوب | 5، تصفير يومي، بلا منع | 5، استرداد كل 20 دقيقة + فوري، منع عند الصفر | معامِل: نمط الاسترداد والمنع لكل مادة |
| السلسلة | في `addXP`، تاريخ محلي غير مُصفَّر | في `addPts`، تاريخ ISO | منطق واحد، صيغة تاريخ واحدة (ISO) مع قبول القديمة عند القراءة |
| نموذج الإتقان | `done[id]` نسبة، عتبة 70 | `skills[id].status/best`، نجاح اختبار 80% + تغطية أهداف | نموذجان يتعايشان خلف واجهة واحدة حتى ترحيل كل صف |
| الإنجازات | مصفوفة معرّفات في `S.ach[]` | كائن `S.ach{}` بتاريخ كل إنجاز | القراءة تقبل الشكلين |
| الهدف اليومي/المراجعة/التشخيص | غير موجودة (يوجد `nextGoal` توجيهي فقط) | موجودة (`daily/goal/review/diag/dch`) | قدرات اختيارية تُفعَّل من البيان (`features`) |
| التقرير | أهل + CSV كل الطلاب | أهل + CSV + نسخة احتياطية JSON | توحيد على الأوسع |
| الصوت | `AR_AUDIO` مسجّل، زر استماع | وحدات نطق/سرد منفصلة (`narration*.js`) | قدرة اختيارية؛ لا نطق آلي في الصف الأول |
| التكديس | 4 ملفات تستبدل مسارات `R` تباعًا | حقن `V4/ZAYTOUN_UI` يضيف عروضًا | الاستخراج يحسم الاثنين في سجلّ مسارات صريح واحد |

## 5. اختلافات عن الخطة وُجدت في هذا الجرد

1. **لا `lvl()` في ثامن** — `XPL=200` و`level()` ثابتان (`app.js:42`). رقم 200 نفسه مؤكد، آليته مختلفة عن افتراض الخطة.
2. **قائمة مسارات الخطة ناقصة ومختلفة:** `#/lesson/...` موجود في ثامن فقط وبصيغة `#/lesson/<id>`؛ سابع يستخدم `#/u/<id>` و`#/test/<unitId>` و`#/adv/...` و`#/b/<id>` و`#/l/<id>`؛ وثامن فيه `map/practice/review/daily/diag/game` غير المذكورة في الخطة.
3. **القلوب ليست متماثلة:** تصفير يومي بلا منع (سابع) مقابل استرداد زمني 20 دقيقة مع منع (ثامن) — توحيدها بصمت يغيّر تجربة الطلاب القائمين.
4. **ترويسات ملفات سابع قديمة** (تسمّي العربية/العلوم 6 و8) — لا تصلح دليلًا على الاستعمال.
5. **سلّم مستوى سابع مكرر** في `explore.js:25` لعدم كشف `lvl` — دَين تقني يحسمه الاستخراج.
