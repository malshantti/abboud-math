# Grade 2 audio notes (`g2/shared/early.js`)

## What exists today
- Grade 2 has **no recorded Arabic engine audio**. The engine (`early.js`) plays no sound at all: no prompts, no feedback, no finish phrase. Everything is on screen, to be read with an adult (`g2/README.md`).
- English (`g2/english/`) has recorded English clips (`audio/`, Kokoro `bf_emma`, `audio-en.js` index). `en-audio-ui.js` adds tap-to-hear speaker buttons (normal / slow) next to English words in prompts, steps and feedback. They play **only when tapped**; nothing in the engine starts them.
- No speech is generated at runtime (no browser TTS, no synthesized clips). `tests/g2-learning-loop.cjs` checks that `early.js` makes no audio calls.

## Sound toggle
Grade 1 has a «الصوت متوقف» toggle for automatic speech. Grade 2 has no automatic speech, so there is nothing for a toggle to switch off, and none is shown. If engine clips are recorded later, play every automatic one (after an answer, on the finish screen) through an autoplay path that honours a toggle, as `g1/shared/early.js` does with `AU.autoplay`; keep speaker buttons tap-only.

## Learning-loop lines (ll2)
The learning loop ported from grade 1 shows these lines (keys of `LOOP_TEXT` in `early.js`). None is recorded and none was generated; the engine shows the text and stays silent. Do not add generated audio: record them with the approved voice when grade 2 gets Arabic engine audio.

| Key | Shown when | Text |
|---|---|---|
| retry | first miss, before the hint | لِنَنْظُرْ مَرَّةً أُخْرَى. |
| hintLead | first miss, before `choice.why` / `task.hint` / lesson `hint` | تَلْمِيحٌ: |
| tryOther | first miss with no hint | جَرِّبِ اخْتِيَارًا آخَرَ. |
| later | first miss, only when the task really comes back | سَنَعُودُ إِلَى هَذَا السُّؤَالِ فِي آخِرِ النَّشَاطِ. |
| recall | title of the re-teach panel | نَتَذَكَّرُ مَعًا |
| method | second miss, before `task.explain` | لَا بَأْسَ، نَتَعَلَّمُ مَعًا: |
| tapIt | second miss, under the method | نَخْتَارُ الْجَوَابَ الْمُضِيءَ لِنُكْمِلَ. |
| goodRetry | right after the re-teach | صَحِيحٌ، فَكَّرْنَا مَرَّةً أُخْرَى فَوَجَدْنَاهُ. |
| recovered | returned task right first time | صَحِيحٌ، تَذَكَّرْنَاهُ هَذِهِ الْمَرَّةَ. |
| answerIs | tap on the lit answer | هَذَا هُوَ الْجَوَابُ. |
| guided | tap on the lit answer, task comes back | هَذَا هُوَ الْجَوَابُ. سَنَعُودُ إِلَيْهِ بَعْدَ قَلِيلٍ. |
| again | caption on a returned task | نَعُودُ إِلَى سُؤَالٍ أَخْطَأْنَا فِيهِ. |
| done3 | finish, 3 stars (existing g2 line) | أحسنت، أتممت الخطوة! |
| done2 | finish, 2 stars | أحسنّا! أتممنا الدرس. |
| done1 | finish, 1 star | أتممنا الدرس. نعيده لنتقنه. |
| roundDone2 | adventure / review round, 2 stars | أحسنّا! أتممنا الجولة. |
| roundDone1 | adventure / review round, 1 star | أتممنا الجولة. |
| reviewIntro | home review card and review round title | نتذكّر ما تعلّمنا |

«أحسنت!» (first-try correct, existing g2 praise) and `done3` are the only praise lines; neither is used after a miss.

Not recorded (checked by `tests/g2-learning-loop.cjs` against `LOOP_TEXT`):
`retry`, `hintLead`, `tryOther`, `later`, `recall`, `method`, `tapIt`, `goodRetry`, `recovered`, `answerIs`, `guided`, `again`, `done3`, `done2`, `done1`, `roundDone2`, `roundDone1`, `reviewIntro`

Also shown without audio: the finish notes, «نجومي», «أتقنت», the review-card count («درس واحد ينتظر التذكّر»…), the star labels, and the parent report.
