// Run: node tests/live-media.cjs. A picture or a recording chosen in the admin panel reaches the child where it was put, through
// the page's own players, and nothing else in the subject changes. A recording of an explanation (grades 6 and 8 mathematics)
// moves with its sentence and is not played over other words.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { hash } = require('../live-merge.js');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), J = JSON.stringify, copy = v => JSON.parse(J(v));

/** Everything the page loads up to its recordings and its pictures, in its order, and what is published between them. */
const LOAD = /^(content[\w-]*|illustrations|foundations|book-activities|book-skills|skill-drills|practice|bank|data|audio|audio-ar|audio-en|audio-extra|audio-index|audio-manifest|narration|narration-player|bookimg|bookfig|numerals)\.js$/;
function page(key, lessons) {
  const dir = key.replace('-', '/'), html = read(dir + '/index.html'), w = { console: { log() {}, warn() {}, error() {} }, CFG: { grade: +key[1], subject: key.slice(3) } };
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, removeAttribute() {}, append() {}, appendChild() {}, insertAdjacentHTML() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null });
  const played = [], on = {};
  Object.assign(w, { window: w, played, location: { pathname: '/' + dir + '/index.html', href: 'https://x.test/' + dir + '/index.html' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener() {}, setTimeout, clearTimeout, URL, MutationObserver: class { observe() {} } });
  w.document = { body: el(), documentElement: el(), currentScript: null, hidden: false, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); } };
  w.Audio = class { constructor(src) { if (src) this.src = src; } play() { played.push(this.src); return Promise.resolve(); } pause() {} };
  w.click = b => (on.click || []).forEach(f => f({ target: { closest: q => (q === '#narr' ? b : null) }, preventDefault() {}, stopPropagation() {} }));
  vm.createContext(w);
  for (const [, f] of html.matchAll(/<script\b[^>]*\bsrc="([^"?#]+)/g)) {
    const name = f.split('/').pop();
    if (f.includes('content-live/')) { if (lessons) { const t = J({ lessons, order: {}, hidden: { units: [], lessons: [] } }); vm.runInContext('BUSTAN_LIVE(' + J(key) + ',3,"' + hash(t) + '",' + J(t) + ')', w); assert.deepEqual(copy(w.BUSTAN_LIVE_STATE.skipped), [], key); } continue; }
    if (!LOAD.test(name) && name !== 'live-merge.js') continue;
    w.document.currentScript = { src: 'https://x.test/' + path.posix.normalize(dir + '/' + f) };
    vm.runInContext(read(path.posix.normalize(dir + '/' + f)), w, { filename: f });
  }
  return w;
}
/** Where a page of this subject would fetch the file from. */
const site = (key, src) => new URL(src, 'https://x.test/' + key.replace('-', '/') + '/index.html').pathname.slice(1);
const mp3 = n => 'media/u/new-' + n + '.mp3';
let checks = 0;

// Grade 1: the words are the key, and the same words are in many lessons.
for (const key of ['g1-arabic', 'g1-english', 'g1-life', 'g1-math']) {
  const was = page(key), lessons = w => w.G1_COURSE.units.flatMap(u => u.lessons).concat(w.G1_COURSE.foundations || []), file = (w, o, text, k = 'say', lang) => w.G1_AUDIO.file(text, lang, o[k]);
  const every = w => copy(lessons(w).map(l => [l.steps.map(s => file(w, s, s.text)), l.tasks.map(t => [file(w, t, t.prompt), file(w, t, t.explain, 'sayExplain', 'ar'), (t.choices || []).map(c => file(w, c, c.label))])]));
  const before = every(was), i = lessons(was).findIndex(l => l.steps.length && l.tasks.length > 1 && l.tasks.slice(0, 2).every(t => (t.choices || []).length > 1 && t.choices.every(c => c.label))), l = lessons(was)[i];
  const now = page(key, { [l.id]: { data: copy(l), sounds: [[mp3(1), 'steps.0.text'], [mp3(2), 'tasks.0.prompt'], ['', 'tasks.0.choices.0'], [mp3(3), 'tasks.0.choices.1'], [mp3(4), 'tasks.0.explain'], ['', 'tasks.1.prompt']] } }), after = every(now);
  const mine = after[i], full = n => 'https://x.test/' + mp3(n), real = u => u && new URL(u).href;
  assert.deepEqual([real(mine[0][0]), real(mine[1][0][0]), mine[1][0][2][0], real(mine[1][0][2][1]), real(mine[1][0][1]), mine[1][1][0]], [full(1), full(2), null, full(3), full(4), null], key);
  // all the others play what they played
  mine[0][0] = before[i][0][0]; mine[1][0][0] = before[i][1][0][0]; mine[1][0][1] = before[i][1][0][1]; mine[1][0][2][0] = before[i][1][0][2][0]; mine[1][0][2][1] = before[i][1][0][2][1]; mine[1][1][0] = before[i][1][1][0];
  assert.deepEqual(after, before, key + ': the other texts'); checks += 7;
}
// Grade 3: a step has the name of its recording.
for (const key of ['g3-arabic', 'g3-math', 'g3-science']) {
  const was = page(key), les = w => w.G3.units.flatMap(u => u.les), l = les(was).find(x => x.steps.length > 1 && x.steps.some(s => was.AR_AUDIO[s.say])), all = copy(was.AR_AUDIO);
  const w = page(key, { [l.id]: { data: copy(l), sounds: [[mp3(1), 'steps.0'], ['', 'steps.1']] } }), s = les(w).find(x => x.id === l.id).steps;
  assert.equal(site(key, 'audio/' + w.AR_AUDIO[s[0].say]), mp3(1), key); assert.ok(!s[1].say, key);
  for (const k of Object.keys(all)) assert.equal(w.AR_AUDIO[k], all[k], key); checks += 4;
}
// Arabic from grade 4: the number of the line. A recording that moved with its text gives way to a chosen one.
for (const key of ['g4-arabic', 'g5-arabic', 'g6-arabic', 'g7-arabic', 'g8-arabic']) {
  const was = page(key), all = copy(was.AR_AUDIO), sec = !!was.UNITS[0].sec, ap = key.replace('-arabic', 'ar') + '-';
  const [id, data, field, name] = was.UNITS.flatMap(u => sec ? Object.entries(u.sec).filter(([k]) => k === 'poem').map(([k, s]) => [u.id + ':' + k, { section: s }, (s.verses || []).length ? 'verses' : 'lines', ap + u.id + '-poem-']) : u.les.map(l => [l.id, l, 'pts', ap + l.id + '-gr-']))
    .find(r => { const t = (r[1].section || r[1])[r[2]]; return t && t.length > 3 && !t.includes('*') && all[r[3] + 1] && all[r[3] + 2]; });
  const d = copy(data), o = d.section || d; o[field] = [o[field][2], o[field][1], o[field][0], ...o[field].slice(3)];
  const w = page(key, { [id]: { data: d, sounds: [[mp3(1), 0], ['', 1]] } });
  assert.equal(site(key, 'audio/' + w.AR_AUDIO[name + 0]), mp3(1), key); assert.equal(w.AR_AUDIO[name + 1], undefined, key); assert.equal(w.AR_AUDIO[name + 2], all[name + 0], key);
  for (const k of Object.keys(all)) if (![0, 1, 2].some(n => k === name + n)) assert.equal(w.AR_AUDIO[k], all[k], key); checks += 4;
}
// English: the words themselves, also where a later file of the page has the same words.
for (const key of ['g2-english', 'g4-english', 'g5-english', 'g6-english', 'g7-english', 'g8-english']) {
  const was = page(key), keys = Object.keys(was.EN_AUDIO.map), old = was.EN_AUDIO.map, src = (w, t) => w.AU.has(t) && (() => { const n = w.played.length; w.AU.play(t, {}); return site(key, w.played[n]); })();
  const id = was.ENC ? was.ENC.units[0].id : was.UNITS ? was.UNITS[0].les[0].id : was.G1_COURSE.units[0].lessons[0].id;
  const l = was.ENC ? { unit: was.ENC.units[0], content: was.EN_CONTENT.units[0] } : was.UNITS ? was.UNITS[0].les[0] : was.G1_COURSE.units[0].lessons[0];
  const [a, b, c] = [keys[0], keys[3], keys[keys.length - 1]]; // the last ones come from audio-extra.js in grades 6 and 8
  const w = page(key, { [id]: { data: copy(l), sounds: [[mp3(1), a], ['', b], [mp3(2), c], [mp3(3), 'Quite new words 9']] } });
  assert.deepEqual([src(w, a), w.AU.has(b), src(w, c), src(w, 'Quite new words 9')], [mp3(1), false, mp3(2), mp3(3)], key);
  assert.equal(src(was, keys[5]), site(key, 'audio/' + (old[keys[5]].f))); assert.equal(src(w, keys[5]), src(was, keys[5]), key); assert.equal(was.AU.has('Quite new words 9'), false); checks += 6;
  if (was.EN_AUDIO_AR) { const t = Object.keys(was.EN_AUDIO_AR.map)[0], x = page(key, { [id]: { data: copy(l), sounds: [[mp3(1), t, 'ar']] } }); assert.equal(site(key, 'audio-ar/' + x.EN_AUDIO_AR.map[t]), mp3(1)); assert.equal(Object.keys(x.EN_AUDIO_AR.map).length, Object.keys(was.EN_AUDIO_AR.map).length); checks += 2; }
  if (was.EN_IMG) { const p = copy(was.EN_IMG[id]); p[0] = { ...p[0], was: p[0].f, f: '../../../media/u/x.webp' }; const x = page(key, { [id]: { data: copy(l), pics: p } }); assert.deepEqual(copy(x.EN_IMG), { ...copy(was.EN_IMG), [id]: p }); checks++; }
}
// The explanation of a mathematics lesson, sentence by sentence.
for (const key of ['g6-math', 'g8-math']) {
  const was = page(key), N = copy(was.MATH_NARR), rows = was.CURR.semesters.flatMap(s => s.units.flatMap(u => u.lessons)).filter(l => N.L[l.id] && was.CONTENT[l.id]), l = rows.find(x => (was.CONTENT[x.id].r || []).length > 1 && (was.CONTENT[x.id].ex || []).length > 1), c = was.CONTENT[l.id];
  const run = (f, more = {}) => { const d = copy({ item: l, content: c }); f(d.content, d.item); return page(key, { [l.id]: { data: d, ...more } }).MATH_NARR; }, src = (M, k) => (M.at || {})[l.id + '/' + k] || M.base + l.id + '/' + k + '.mp3';
  assert.deepEqual(copy(run(() => {})), copy(N), key + ': nothing changed');
  let M = run(x => { x.t += ' كلام جديد'; }); assert.deepEqual(copy(M.L[l.id]), N.L[l.id].filter(k => k !== 'idea'), key + ': the changed idea is not read'); assert.deepEqual({ ...copy(M.L), [l.id]: 0 }, { ...copy(N.L), [l.id]: 0 });
  M = run(x => { x.r = [x.r[1], x.r[0], 'قاعدة جديدة']; }); assert.deepEqual([src(M, 'r0'), src(M, 'r1'), M.L[l.id].includes('r2')], ['r1', 'r0'].map(k => N.base + l.id + '/' + k + '.mp3').concat(false), key + ': a rule keeps its recording');
  M = run(x => { x.t += ' جديد'; }, { sounds: [[mp3(1), 'idea'], ['', 'ex0'], [mp3(2), 'ex1']] });
  assert.deepEqual([site(key, src(M, 'idea')), M.L[l.id].includes('ex0'), site(key, src(M, 'ex1'))], [mp3(1), false, mp3(2)], key); assert.deepEqual(copy(M.L[l.id]), N.L[l.id].filter(k => k !== 'ex0'), key + ': in the order of the page');
  M = run((x, i) => { if (i.skills[0]) i.skills[0].text += ' وأكثر'; }); assert.equal(M.L[l.id].includes('goal'), false, key + ': the goal'); checks += 7;
  // the player itself
  const w = page(key, { [l.id]: { data: copy({ item: l, content: c }), sounds: [[mp3(5), 'idea']] } }), first = w.MATH_NARR.L[l.id][0]; w.MATH_NARR.L[l.id] = ['idea']; w.click({ dataset: { id: l.id } }); assert.equal(site(key, w.played[0]), mp3(5), key + ' ' + first);
  const f = was.MATH_FIG, fid = Object.keys(f)[0], item = was.CURR.semesters.flatMap(s => s.units.flatMap(u => u.lessons)).find(x => x.id === fid); if (item) { const x = page(key, { [fid]: { data: copy({ item, content: was.CONTENT[fid] || null }), pics: [] } }); assert.deepEqual(copy(x.MATH_FIG), { ...copy(f), [fid]: [] }); checks++; }
}
// A picture in place of a drawing, grades 1 and 2.
for (const g of ['g1', 'g2']) {
  const w = { document: { addEventListener() {} } }; w.window = w; vm.createContext(w); vm.runInContext(read(g + '/shared/art.js'), w); const h = w.G1_ART.scene({ type: 'photo', src: '../../media/u/x.webp', alt: 'قطة "صغيرة"', w: 640, h: 480, was: { type: 'count', count: 3 } });
  assert.match(h, /^<img class="g1-art-photo" src="\.\.\/\.\.\/media\/u\/x\.webp" alt="قطة &quot;صغيرة&quot;" width="640" height="480"/); checks++;
}
// Without the internet, such a picture is still there once the child has seen it, as the drawing was. Nothing else outside the page's list is kept.
const offline = ['g1', 'g2'].map(async g => {
  const kept = new Map(), on = {}, U = 'https://x.test/'; let net = true;
  const box = { match: async k => kept.get(k), put: async (k, r) => { kept.set(k, r); } }, fetch = async r => { if (!net) throw Error('offline'); return { ok: true, url: r.url, clone() { return this; } }; };
  const w = { F: ['index.html'], V: 'v1', PREFIX: 'p', URL, Set, Promise, Error, fetch, caches: { open: async () => box }, self: { LIVE: () => false, registration: { scope: U + g + '/math/' }, addEventListener(n, f) { on[n] = f; } } };
  vm.createContext(w); vm.runInContext(read(g + '/shared/offline.js'), w);
  const ask = async u => { let r; on.fetch({ request: { method: 'GET', url: u }, respondWith(p) { r = p; } }); return r === undefined ? 'left' : (await r.catch(() => ({ url: 'gone' }))).url; };
  const pic = U + 'media/u/a-0123.webp'; assert.equal(await ask(pic + '?v=1'), pic + '?v=1'); net = false; assert.equal(await ask(pic), pic + '?v=1', g + ': kept');
  assert.equal(await ask(U + 'media/u/b.webp'), 'gone'); for (const u of [U + 'media/u/a.mp3', U + 'other/a.webp', 'https://y.test/media/u/a.webp']) assert.equal(await ask(u), 'left', u); checks += 6;
});
// Every page of grades 4, 5 and 7 draws a book page that was replaced.
for (const g of ['g4', 'g5', 'g7']) for (const s of ['arabic', 'english', 'math', 'science']) { const t = read(g + '/' + s + '/les.js'); assert.ok(t.includes("Array.isArray(p)?p:[p,'bookimg/p'+p+'.webp']") && !/l\.img\.map|l\.img\[/.test(t), g + s); checks++; }
Promise.all(offline).then(() => console.log('live-media: ' + checks + ' checks: pictures and recordings from the admin panel are where they were put'));
