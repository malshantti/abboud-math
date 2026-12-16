# عقد المحتوى الموحّد — ContentSchema

> الحالة: **عقد موثّق فقط** (P3، الخطوة 1 من خطة التوحيد §2.3). لا محوّلات ولا كود محرك بعد؛ تُكتب المحوّلات في P3 الخطوة 3 وتُختبر قبل أي استخدام.
> الأساس الذي قُرئت منه هذه الوثيقة: `main` عند `4898996` (2026-12-13). كل ادّعاء عن الشكل الحالي مربوط بملف قُرئ فعلًا.

## 1. المخطط الموحّد

المحرك المشترك (P3 الخطوة 4) يقرأ شكلًا واحدًا فقط. كل شكل حالي يصل إليه عبر محوّل صغير خاص به (§3).

| الحقل | النوع | المعنى |
|---|---|---|
| `subject` | `{grade, id, title}` | هوية المادة: الصف (1–8)، المعرّف (`math`/`arabic`/`english`/`science`/`life`)، العنوان كما يظهر للطالب |
| `units[]` | `{id, title, part, semester?, lessons[]}` | الوحدات بترتيب الكتاب. `part` قيمته 1 أو 2 (الأخضر/الذهبي) حيث يوجد جزءان. `semester` رقم الفصل الدراسي حيث يختلف عن الجزء (انظر §4.3) |
| `units[].lessons[]` | `{id, title, pages?, skills[]}` | الدروس؛ `pages` أرقام صفحات الكتاب المطبوعة حيث توجد، و`skills` معرّفات المهارات التي يدرّبها الدرس (فارغة حيث لا توجد مهارات معرّفة) |
| `basics[]` | اختياري | الأساسيات/التأسيس حيث توجد في المادة |
| `adventures[]` | اختياري | المغامرات حيث توجد |
| `labs[]` | اختياري | أنشطة المختبر حيث توجد |
| `audio` | `{map?, base?}` اختياري | خريطة الصوت المسجّل حيث توجد (تسجيلات فقط؛ بلا نطق آلي في الصف الأول) |

قواعد العقد:

- **المعرّفات لا تتغيّر.** `units[].id` و`lessons[].id` هي نفسها معرّفات الشكل الحالي حرفيًا (مثل `U1` و`U1L1` في سابع)، لأن مفاتيح التقدّم المحفوظة عند الطلاب مبنية عليها (`S.done[lessonId]`). أي إعادة تسمية تكسر تقدّمًا قائمًا.
- **المحتوى نفسه ليس هدف التوحيد — شكله هو الهدف.** أجسام الدروس (النقاط، المصطلحات، الأسئلة، النصوص) تمرّ كما هي داخل الدرس؛ العقد يوحّد الغلاف (وحدة/درس/جزء/صفحات/مهارات) لا الحمولة.
- **`part` و`semester` حقلان منفصلان.** الجزء (1/2) هو تقسيم الكتاب الأخضر/الذهبي؛ الفصل الدراسي تقسيم زمني. في `CURR` هما متطابقان عدديًا اليوم لكنهما ليسا الشيء نفسه (§4.3).
- **الصفحات أرقام مطبوعة لا مرمّزة.** في شكل `UNITS` تُرمّز صفحات الجزء الثاني بإضافة 1000 (`pg:1005` = صفحة 5 من الجزء الثاني؛ فكّ الترميز في `g7/math/les.js:17-20`). في المخطط الموحّد `pages` هو الرقم المطبوع، والجزء يأتي من `units[].part`.

## 2. الأشكال الخمسة كما وُجدت فعلًا

أثبت مولّد SEO أن المحتوى يأتي في خمسة أشكال، لأن دالة `units()` فيه تتعامل مع كل شكل على حدة (`tools/seo-pages.cjs:28-36`). تم التحقق من كل شكل في ملف مادة فعلي:

| # | الشكل | أين وُجد (متحقَّق منه) | البنية الفعلية |
|---|---|---|---|
| 1 | `G1_COURSE` | `g1/math/content.js:24` (`window.G1_COURSE = {id, title, key, books[], foundations[], units[]}`) | `units[]` تُبنى بدالة `unit(id, title, part, page, lessons[])` (`g1/math/content.js:35` وما بعدها)؛ الدروس بدوال `lesson()/numberLesson()/arithmetic()` وتحمل `id, title, book, page, steps[], tasks[]` |
| 2 | `G3` | `g3/math/content.js:21` (`window.G3={sub, name, term, intro, source, units[]}`) | `units[].{id, t, les[]}`؛ الدرس `{id, t, pg, lab?, gen?, goals[], steps[]}`. الصوت منفصل: `window.AR_AUDIO` في أول الملف نفسه |
| 3 | `CURR.semesters` | `g8/math/data.js:1` (`window.CURR={title, notes, sources, semesters[], prerequisites[], diagnostic_order[]}`) | فصلان (`S1`/`S2`)، في كلٍّ 4 وحدات؛ الوحدة `{id, title, lessons[], misconceptions[]}`؛ الدرس `{id, number, title, page, skills[{id, text, verified}], prerequisites[]}` |
| 4 | `EN_CONTENT` ← `ENC` | الخام: `g6/english/content.js:2` (`window.EN_CONTENT={source, meta, units[18]}`)؛ المُطبَّع: `g6/english/data.js:23` (`window.ENC={source, sample, units, found, byId}`) | الخام: الوحدة `{number, semester, title, page, pages[], revision, vocabulary[], sentences[], dialogues[], texts[], grammar[], grammar_en[], pronunciation[], functions[], writing[], task, seeds[], verified, notes}`. المُطبَّع (`data.js:9-21`): `{id:'U'+n, n, sem, title, titleAr, page, revision, vocab, dialogues, texts, grammar, pron, sentences, functions, everyday, writing, seeds}` |
| 5 | `UNITS` | `g7/math/content.js:2` (`window.UNITS=[...]`) | مصفوفة وحدات `{id, part, t, les[]}`؛ الدرس `{id, t, pg, gen[], pts[], terms[], facts[], ex[], img, bmc[]}`. صيغة ثانية للعربية: `{sec:{read:{t,...}, poem, grammar, ...}}` كما يقرأها `g7/math/explore.js:14-16` |

ملاحظات من القراءة الفعلية (الملف يغلب الخطة):

- **`ENC` ليس شكلًا خامًا بل نموذج مُطبَّع جاهز.** `data.js` في إنجليزي 6 و8 يحوّل `EN_CONTENT` الخام إلى `ENC` أصلًا — أي أن محوّل الإنجليزية موجود جزئيًا اليوم، والمحوّل المطلوب في P3 يبدأ من `ENC` لا من الخام. و`found` فيه (`EN_FOUND`: أساسيات الحروف والأصوات) يقابل `basics[]` في العقد.
- **رقم الوحدة في الإنجليزية `number` لا `n`** في الخام (`g6/english/content.js`، الوحدة الأولى `number:1, semester:1, title:"My summer holiday", page:4`)؛ `n` يظهر فقط بعد التطبيع في `ENC`. مولّد SEO يقبل الاثنين (`x.n || x.number`).
- **`CURR` أغنى من وصف الخطة:** فيه أيضًا `prerequisites[]` (22 مهارة تأسيسية بمعرّفات `P01...` وحقول `depends_on/needed_by_lessons`) و`diagnostic_order[]` — هذان يقابلان `basics[]` وترتيب التشخيص في العقد، ولا يجوز أن يضيعا في المحوّل.
- **درس `CURR` يحمل مهاراته صراحة** (`skills[{id:'S1-1-1-k1', text, verified}]`)، بينما درس `UNITS` لا يحمل مهارات — مولّداته في `gen[]` (مثل `g7int`). لذلك `skills[]` في العقد قد تكون فارغة، و`gen[]` حمولة تمرّ كما هي.
- **حجم المحتوى متفاوت جدًا** ولا يغيّر العقد: `g7/math/content.js` ‏102,632B، `g6/english/content.js` ‏163,570B، `g8/math/data.js` ‏33,710B + `content.js` ‏14,562B + `content5.js` ‏33,466B (شرح الدروس في `window.CONTENT` منفصل عن هيكل `CURR`).

## 3. المحوّلات (تُكتب في P3 الخطوة 3 — لا تُكتب هنا)

| الشكل الحالي | التحويل إلى ContentSchema |
|---|---|
| `G1_COURSE` | `units[].{id,title,part,lessons[]}` مباشر؛ `foundations[]` ← `basics[]`؛ `books[]` تبقى مرجع صفحات |
| `G3` | إعادة تسمية: `t→title`، `les→lessons`، `pg→pages`؛ `term` ← `semester`؛ `AR_AUDIO` ← `audio.map` |
| `CURR.semesters` | تسطيح الفصول إلى وحدات: `part` و`semester` كلاهما من رقم الفصل اليوم، لكن يُحفظان حقلين منفصلين؛ `prerequisites[]` ← `basics[]`؛ `diagnostic_order` يمرّ كما هو؛ شرح `window.CONTENT` يلتحق بالدرس بمعرّفه |
| `ENC` (لا الخام) | الوحدة ← وحدة؛ `texts[]` و`grammar[]` و`dialogues[]` أقسام داخل حمولة الوحدة لا دروس مستقلة (لا معرّفات دروس لها اليوم، واختراع معرّفات يكسر التقدّم)؛ `found` ← `basics[]`؛ `sem` ← `semester` و`part` |
| `UNITS` | `t→title`، `les→lessons`، `pg→pages` مع فكّ ترميز +1000؛ صيغة `sec` العربية: العنوان من `sec.read.t` والأقسام (`read/poem/grammar/balagha/imla/khatt/taabir` — `g7/math/explore.js:13`) دروس بمفتاح `unitId:section` كما هو اليوم (`explore.js:16`) |

## 4. أمثلة من بيانات الصف السابع الفعلية

من `g7/math/content.js` كما هي (6 وحدات: 4 في الجزء الأول، 2 في الثاني؛ 31 درسًا). وحدتان كاملتان بصيغة العقد:

```json
{
  "subject": {"grade": 7, "id": "math", "title": "الرّياضيّات — الصّفّ السّابع"},
  "units": [
    {
      "id": "U1", "title": "الأعداد الصحيحة", "part": 1,
      "lessons": [
        {"id": "U1L1", "title": "الأعداد الصحيحة", "pages": 4, "skills": []},
        {"id": "U1L2", "title": "المقارنة والترتيب", "pages": 9, "skills": []},
        {"id": "U1L3", "title": "القيمة المطلقة للعدد الصحيح", "pages": 13, "skills": []},
        {"id": "U1L4", "title": "جمع الأعداد الصحيحة وطرحها", "pages": 16, "skills": []}
      ]
    },
    {
      "id": "U5", "title": "الوحدة الخامسة: المجموعات — الجزء الثاني", "part": 2,
      "lessons": [
        {"id": "U5L1", "title": "المجموعات", "pages": 5, "skills": []},
        {"id": "U5L2", "title": "الانتماء والاحتواء", "pages": 11, "skills": []},
        {"id": "U5L3", "title": "المجموعة الكلية والمجموعة الجزئية", "pages": 18, "skills": []},
        {"id": "U5L4", "title": "المجموعة المتممة", "pages": 22, "skills": []}
      ]
    }
  ]
}
```

ملاحظتان على المثال نفسه:

- صفحات `U5` في الملف هي `1005, 1011, 1018, 1022` (ترميز +1000 للجزء الثاني)؛ في العقد تصبح `5, 11, 18, 22` مع `part:2` على الوحدة.
- عنوان المادة مأخوذ من `window.CFG` في `g7/math/index.html:69` (`title:'الرّياضيّات — الصّفّ السّابع'` — بالتشكيل كما هو)، لا من ملف المحتوى الذي لا يحمل عنوان مادة.
- الدروس المعروضة هي الأربعة الأولى من كل وحدة؛ `U1` فيها 6 دروس و`U5` فيها 7 في الملف. حمولة كل درس (`pts/terms/facts/ex/gen/bmc/img`) تمرّ كما هي ولا تظهر في المثال اختصارًا.
