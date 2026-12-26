# Grade 2 audio notes (`g2/shared/early.js`)

## What exists today
- Grade 2 has **no recorded Arabic engine audio**. The engine (`early.js`) plays no sound at all: no prompts, no feedback, no finish phrase. Everything is on screen, to be read with an adult (`g2/README.md`).
- English (`g2/english/`) has recorded English clips (`audio/`, Kokoro `bf_emma`, `audio-en.js` index). `en-audio-ui.js` adds tap-to-hear speaker buttons (normal / slow) next to English words in prompts, steps and feedback. They play **only when tapped**; nothing in the engine starts them.
- No speech is generated at runtime (no browser TTS, no synthesized clips). `tests/g2-learning-loop.cjs` checks that `early.js` makes no audio calls.

## Sound toggle
Grade 1 has a «الصوت متوقف» toggle for automatic speech. Grade 2 has no automatic speech, so there is nothing for a toggle to switch off, and none is shown. If engine clips are recorded later, play every automatic one (after an answer, on the finish screen) through an autoplay path that honours a toggle, as `g1/shared/early.js` does with `AU.autoplay`; keep speaker buttons tap-only.

## Learning-loop lines (ll2)
The learning loop ported from grade 1 shows these lines. Every fixed line is a key of `LOOP_TEXT` in `early.js`, and this table holds its exact text. None is recorded and none was generated; the engine shows the text and stays silent. Do not add generated audio: record them with the approved voice when grade 2 gets Arabic engine audio.

| Key | Shown when | Text |
|---|---|---|
| retry | first miss, before the hint | لِنَنْظُرْ مَرَّةً أُخْرَى. |
| hintLead | first miss, before the part of the hint that the panel does not repeat | تَلْمِيحٌ: |
| tryOther | first miss with no hint and no panel | جَرِّبِ اخْتِيَارًا آخَرَ. |
| later | first miss, only when the task really comes back | سَنَعُودُ إِلَى هَذَا السُّؤَالِ فِي آخِرِ النَّشَاطِ. |
| recall | title of the re-teach panel | نَتَذَكَّرُ مَعًا |
| method | second miss, before `task.explain` | لَا بَأْسَ، نَتَعَلَّمُ مَعًا: |
| tapIt | second miss, under the method | نَخْتَارُ الْجَوَابَ الْمُضِيءَ لِنُكْمِلَ. |
| goodRetry | right after the re-teach | صَحِيحٌ، فَكَّرْنَا مَرَّةً أُخْرَى فَوَجَدْنَاهُ. |
| recovered | returned task right first time | صَحِيحٌ، تَذَكَّرْنَاهُ هَذِهِ الْمَرَّةَ. |
| answerIs | tap on the lit answer | هَذَا هُوَ الْجَوَابُ. |
| guided | tap on the lit answer, task comes back | هَذَا هُوَ الْجَوَابُ. سَنَعُودُ إِلَيْهِ بَعْدَ قَلِيلٍ. |
| again | caption on a returned task | نَعُودُ إِلَى سُؤَالٍ أَخْطَأْنَا فِيهِ. |
| done3 | finish, 3 stars (existing g2 line, left unvoweled so it does not pick أَتْمَمْتَ or أَتْمَمْتِ) | أحسنت، أتممت الخطوة! |
| done2 | finish heading, lesson, 2 stars | أَحْسَنَّا! أَتْمَمْنَا الدَّرْسَ. |
| done1 | finish heading, lesson, 1 star | أَتْمَمْنَا الدَّرْسَ. نُعِيدُهُ لِنُتْقِنَهُ. |
| roundDone2 | finish heading, adventure or review round, 2 stars | أَحْسَنَّا! أَتْمَمْنَا الْجَوْلَةَ. |
| roundDone1 | finish heading, adventure or review round, 1 star | أَتْمَمْنَا الْجَوْلَةَ. |
| noteMasteredLater | finish note, lesson mastered, comes back in «نتذكّر» | أَتْقَنَّا الدَّرْسَ، وَسَنَتَذَكَّرُهُ مَعًا بَعْدَ أَيَّامٍ. |
| noteMasteredFull | finish note, lesson mastered with 3 stars, nothing to review | فَهِمْنَا الْفِكْرَةَ وَجَرَّبْنَاهَا مَعًا، وَأَتْقَنَّا الدَّرْسَ. |
| noteMastered | finish note, lesson mastered (2 stars), nothing to review | أَتْقَنَّا الدَّرْسَ. |
| noteAgain | finish note, lesson not mastered (under `done1`/`done2`; no second «نعيده») | مَعَ كُلِّ مُحَاوَلَةٍ نَفْهَمُ أَكْثَرَ. |
| noteReviewMiss | finish note, review round with a miss | نَتَذَكَّرُ مَا أَخْطَأْنَا فِيهِ مَرَّةً أُخْرَى غَدًا. |
| noteReviewDone | finish note, review round all right | تَذَكَّرْنَا مَا تَعَلَّمْنَا. |
| noteQueued | finish note, adventure, a missed lesson goes to «نتذكّر» | مَا أَخْطَأْنَا فِيهِ يَظْهَرُ فِي بِطَاقَةِ «نَتَذَكَّرُ». |
| noteAdventureMiss | finish note, adventure, missed tasks from lessons not done yet | نَتَعَلَّمُ مَا أَخْطَأْنَا فِيهِ فِي دُرُوسِ رِحْلَتِي. |
| noteAdventureDone | finish note, adventure all right | أَجَبْنَا عَنْ أَسْئِلَةِ الْمُغَامَرَةِ كُلِّهَا. |
| tryAgain | finish button, lesson not mastered | نُحَاوِلُ مَرَّةً أُخْرَى |
| goOnJourney | finish button, back to «رحلتي» | نُكْمِلُ رِحْلَتَنَا |
| nextLesson | finish button, mastered with a next lesson | الدَّرْسُ التَّالِي |
| backHome | finish button, nothing next | الْعَوْدَةُ إِلَى رِحْلَتِي |
| best | finish, when an earlier play scored more | أَفْضَلُ نَتِيجَةٍ لَنَا فِي هَذَا الدَّرْسِ: |
| reviewIntro | home review card title and review round title | نَتَذَكَّرُ مَا تَعَلَّمْنَا |
| reviewKicker | small line above the review round title | أَسْئِلَةٌ مِنْ دُرُوسٍ سَابِقَةٍ |
| reviewNow | home review card button | نَتَذَكَّرُ الْآنَ |
| dueTag | tag on a lesson that is due | نَتَذَكَّرُهُ |
| myStars | home summary, before the star count | نُجُومِي: |
| mastered | home summary, before the mastered count (unvoweled like «أتممت»: أَتْقَنْتَ or أَتْقَنْتِ) | أتقنت |

«أحسنت!» (first-try correct, existing g2 praise) and `done3` are the only praise lines; neither is used after a miss.

After the first miss the hint keeps only what the «نتذكّر معًا» panel does not already show, and the panel keeps only the steps the hint pointed to (`recallFeedback` in `early.js`). So the child hears each sentence once; lesson step texts are content, not engine lines, and are not listed here.

Not recorded (checked by `tests/g2-learning-loop.cjs` against `LOOP_TEXT`):
`retry`, `hintLead`, `tryOther`, `later`, `recall`, `method`, `tapIt`, `goodRetry`, `recovered`, `answerIs`, `guided`, `again`, `done3`, `done2`, `done1`, `roundDone2`, `roundDone1`, `noteMasteredLater`, `noteMasteredFull`, `noteMastered`, `noteAgain`, `noteReviewMiss`, `noteReviewDone`, `noteQueued`, `noteAdventureMiss`, `noteAdventureDone`, `tryAgain`, `goOnJourney`, `nextLesson`, `backHome`, `best`, `reviewIntro`, `reviewKicker`, `reviewNow`, `dueTag`, `myStars`, `mastered`

### Counted lines (built from a number; not recorded)
These are made by `lessonsLabel()` and `waiting()` in `early.js` and checked by the test. A recording would need the number read with the right form of the noun.
- After `mastered` on the home summary: «أتقنت درسًا واحدًا»، «أتقنت درسين»، «أتقنت ٣ دروس» (٣–١٠)، «أتقنت ١١ درسًا» (١١ فأكثر).
- Review card count: «درس واحد ينتظر التذكّر»، «درسان ينتظران التذكّر»، «٣ دروس تنتظر التذكّر» (٣–١٠)، «١١ درسًا ينتظر التذكّر» (١١ فأكثر).
- Exact strings: `درسًا واحدًا`، `درسين`، `٣ دروس`، `١١ درسًا`؛ `درس واحد ينتظر التذكّر`، `درسان ينتظران التذكّر`، `٣ دروس تنتظر التذكّر`، `١١ درسًا ينتظر التذكّر`.

### Also shown without audio
The star labels read by screen readers («نجمة واحدة من ثلاث»…), the review dates in the parent report («غدًا»، «بعد ٣ أيام»…) and the rest of the parent report are adult or screen-reader text, not lines for the child to hear.
