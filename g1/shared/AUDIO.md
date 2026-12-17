# صوت الصف الأول (G1 audio API)

All G1 narration is **pre-recorded** (edge-tts, Arabic `ar-SA-HamedNeural`, English `en-GB-SoniaNeural`, rate −5%, mono 48 kbps). No music, no instruments, no browser speech synthesis.

## Files
- `g1/shared/audio.js` — player + `window.G1_AUDIO` (loaded by every G1 `index.html`, before `early.js`).
- `g1/shared/audio/<hash>.mp3` — clips. File name = `cyrb53(voice + "|" + spokenText)`, so editing a text makes a new file. Clips are shared by all subjects (deduplicated).
- `g1/<subject>/audio-index.js` — **generated**; maps `G1_AUDIO.key(displayText, lang)` → clip hash. Only clips that exist are listed, so a button never appears without a recording.
- `g1/<subject>/voice/say.json` — optional `{ "display text": "نَصٌّ مُشَكَّلٌ تَشْكِيلًا تَامًّا" }`. The spoken text must be **fully voweled** Arabic so pronunciation is correct. `voice/unvoweled.txt` is regenerated with every Arabic text that still has no harakat — keep it empty.
- `g1/shared/voice/build.cjs` + `tts.py` — collector and generator.

## Build
```
node g1/shared/voice/build.cjs arabic english   # generate missing clips + rewrite audio-index.js
node g1/shared/voice/build.cjs --dry arabic     # counts only
```
Commit the new `g1/shared/audio/*.mp3` and `g1/<subject>/audio-index.js`. Delete orphan clips only if no subject index references them (`node tests/g1-audio.cjs` checks references).

## What gets voiced automatically (engine `early.js`)
Collected from `G1_COURSE` (units + foundations): `step.text`, `task.prompt`, `task.explain`, every `choice.label`, plus fixed engine phrases (`G1_AUDIO.ENGINE`).

**Spoken (voweled) text inline** — what is recorded is, in order: inline field → `voice/say.json` → display text. Lookup key: `G1_AUDIO.key(display, lang)` without an inline field, `G1_AUDIO.key(display, lang, say)` with one (so the same short prompt such as «كم بقي؟» can have a different full spoken sentence in each task). The engine passes the inline field automatically; in your own code use `G1_AUDIO.button(text,{say})` / `play([{text,say}])`.
- `step.say` (for `step.text`), `task.say` (for `task.prompt`), `task.sayExplain` (for `task.explain`), `choice.say` (for `choice.label`, e.g. label `٥` → say `خَمْسَة`), `{text, say, lang}` inside `speak` arrays.
- Without inline fields, one display string = one recording per subject (`say.json`). Language is detected (Arabic letters → `ar`, Latin only → `en`); force with `lang:'en'|'ar'` on a step/task/choice or `{text,lang}`.
The engine renders a big speaker button beside the prompt/step text and on every choice, **autoplays** the prompt/step when it opens, and shows a stop toggle (`الصَّوْتُ يَعْمَلُ / مُتَوَقِّفٌ`) remembered in `localStorage['g1_audio_auto']`.

### Learning-loop phrases (`G1_AUDIO.ENGINE`, early.js)
- First-try correct: `good` («رَائِعٌ!») + `task.explain`. **`good` is never played after a miss.**
- First miss: the hint (`choice.why`/`choice.sayWhy`, else `task.hint`/`task.sayHint`, else `retry`/`retryBuild`/`retryLine`), then `recall` and the lesson's first `step.text` (the «نتذكّر معًا» panel re-shows all steps).
- Second miss (or a miss on a task that came back at the end): `method` + `task.explain` + `tapIt` (or `buildIt` for basket tasks); the right option lights up.
- After a miss: `goodRetry` (found it after the re-teach), `guided` / `answerIs` (tapped the lit answer), `recovered` (a returned task right first time).
- End of lesson: `done` (3 stars, reused clip), `done2`, `done1`; end of an adventure/review round: `roundDone2`, `roundDone1`; home review card: `reviewIntro`.
New `ENGINE` phrases are recorded by the next `node g1/shared/voice/build.cjs math arabic english life`; until then the engine shows the text and skips the missing clip silently.
- Recorded fallbacks (`goOn` «نُكْمِلُ مَعًا.», `partDone` «أَنْهَيْنَا جُزْءًا، هَيَّا نُكْمِلُ.»): clips that already exist in `g1/shared/audio/` (recorded for `/mostawa/`, same voice), indexed for the four subjects. Where the exact phrase is not recorded yet, the engine plays the fallback instead: `guided`/`answerIs` → `goOn`; `done2`/`done1`/`roundDone2`/`roundDone1` → `partDone`; home review card speaker → `reviewIntro` → `goOn`. The finish screen and the review card have a speaker button that replays that main phrase, and icon buttons (↻ نحاول مرة أخرى، البيت = رحلتي، السهم = الدرس التالي).
- All automatic feedback (after an answer, end of lesson) goes through `autoplay`, so it respects «الصوت متوقف»; speaker buttons always play.
- Not yet recorded (checked by `tests/early-learning-loop.cjs` against the four `audio-index.js`): none.

## ElevenLabs clips (`human.json`)
Some clips are recorded with ElevenLabs (model `eleven_v4`, one take each) instead of edge-tts, then processed with the same ffmpeg chain as `tts.py` (loudnorm I=-19, mono, 24 kHz, 48 kbps). File name = `cyrb53("elevenlabs:" + voiceId + "|" + spokenText)`. They are listed in `g1/shared/voice/human.json` (`{subject:{key:file}}`), which overrides edge-tts; `build.cjs` does not generate an edge-tts clip for a key that already has one there.
- Arabic voice `AaPQgKx5hTECmrEMhiZn` (Mahmoud, Arabic teacher): the 13 learning-loop `ENGINE` phrases above, in all four subjects.
- English voice `Xb7hH8MSUJpSbSDYk0k2` (Alice, British): the 14 unit chants and the three «This is a …» sentences in `english`, which edge-tts had read with the Arabic voice.
- Still read by the Arabic voice: the 26 letter-sound rows (`apple: a /a/` …). An isolated phoneme needs a human recording; text-to-speech mispronounces it.
- These clips have not been checked by a human listener yet.

## Letters, syllables, words in your own scenes
Add the strings to a `speak` array anywhere in the lesson/task/scene object so the builder records them:
```js
{ type:'letters', value:'بَ', speak:['بَ', {text:'cat', lang:'en'}] }
```
Then render the button in your art/scene code:
```js
G1_AUDIO.button('بَ')                       // '' if not recorded yet
G1_AUDIO.button('cat', { lang:'en', size:'lg', label:'Listen' })
G1_AUDIO.play('بَ'); G1_AUDIO.play([{text:'cat',lang:'en'}, 'قِطَّةٌ']); G1_AUDIO.stop();
G1_AUDIO.autoplay('…')                      // respects the remembered stop toggle
G1_AUDIO.has(text, lang)
```
Buttons are `<button class="g1-say" data-say="…">` with an SVG icon (no emoji); clicks are handled globally. Never put a `g1-say` button inside another button — place it beside (see `.g1-choice-wrap`).
For a letter **name** vs letter **sound**, use different display strings or `choice.say`.

## Caching
Clips are not precached; the service worker caches each clip on first play (`g1audio-clips`), names are content hashes so they never go stale. Bump `?v=` and the subject `sw.js` `V` when `audio-index.js` changes.

## فحص زيتون للقراءة (`/mostawa/`)
`node g1/shared/voice/build.cjs mostawa` يجمع كل حقول `say` من `mostawa/items.js` (مشكّلة تشكيلًا تامًّا) بالصوت نفسه، ويكتب `mostawa/audio-index.js`. المقاطع في `g1/shared/audio/` نفسها، والصفحة تستعمل `g1/shared/audio.js`. `node tests/mostawa.cjs` يتحقق أن لكل نص مسموع مقطعًا.
