'use strict';
// The shared engine (?engine=2) runs the old engine's activities as they are, with one progress state:
// lab items (#/l/<id>), adventure games (#/adv/<id>) and the old quiz they start (#/quiz). Before an activity the
// shared engine saves and APP.S is read from storage; after it the engine re-reads storage (engine.reload), so
// neither engine writes stale progress over the other. No explanation card ("ما زالت إضافات المحرك القديم") is left.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const plainOf = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
const eq = (a, b, m) => { assert.deepEqual(plainOf(a), plainOf(b), m); checks++; };
const STALE = /ما زالت إضافات|ما زالت في المحرك|جارٍ تحميل المحرك/;
// 0) one calendar: for core-preset subjects the shared engine counts the child's local day in core.js's format,
//    so an old game and an engine quiz after local midnight (still yesterday in UTC) agree on the streak.
{
  const TZ0 = process.env.TZ; process.env.TZ = 'Asia/Riyadh';
  global.window = undefined;
  const ENGINE = (() => { const w = {}; global.window = w; delete require.cache[require.resolve(path.join(root, 'assets/engine/engine.js'))]; require(path.join(root, 'assets/engine/engine.js')); delete global.window; return w.ENGINE; })();
  const man = JSON.parse(fs.readFileSync(path.join(root, 'g7/math/manifest.json'), 'utf8'));
  const map = new Map([[man.progressKey, JSON.stringify({ xp: 10, streak: 30, last: '2026-1-5', hday: '2026-1-5', hearts: 2, days: { '2026-1-5': 10 }, done: {}, log: [] })]]);
  const storage = { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)) };
  const at = Date.parse('2026-01-05T22:30:00Z'); // 01:30 on 6 Jan in Riyadh, still 5 Jan in UTC
  const eng = ENGINE.createEngine({ manifest: man, profiles: null, storage, now: () => at,
    content: { subject: { grade: 7, id: 'math', title: 'x' }, units: [{ id: 'U1', title: 'u', part: 1, lessons: [{ id: 'U1L1', title: 'l', skills: [] }] }] } });
  const s0 = JSON.parse(map.get(man.progressKey));
  eq([s0.hearts, s0.hday], [5, '2026-1-6'], 'new local day: hearts refilled, hday in core format');
  eng.addXP(5);
  const s = JSON.parse(map.get(man.progressKey));
  eq([s.streak, s.last, s.days['2026-1-6'], s.days['2026-01-06']], [31, '2026-1-6', 5, undefined], 'local day continues the streak; days keyed like core.js');
  if (TZ0 === undefined) delete process.env.TZ; else process.env.TZ = TZ0;
}
let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('engine-bridge: jsdom not installed, skipped'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; const read = p => { try { return fs.readFileSync(path.join(root, decodeURIComponent(p))); } catch (e) { return null; } }; return read(u.pathname) || (/^\/content-live\/.+\.js$/.test(u.pathname) ? read('/live-none.js') : null); }; // كما في .htaccess: لا شيء منشور = ملف فارغ
const resources = () => requestInterceptor
  ? { interceptors: [requestInterceptor(req => { const b = local(req.url), ext = new URL(req.url).pathname.split('.').pop(); return b ? new Response(b, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } }) : new Response('', { status: 404 }); })] }
  : new (class extends ResourceLoader { fetch(url) { const b = local(url); return b ? Promise.resolve(b) : null; } })();
const wait = ms => new Promise(r => setTimeout(r, ms));
const legacyDay = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();

async function open(dir, grade, query, hash, store) {
  const prof = Object.assign({ bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]),
    bustan_session: JSON.stringify({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1', bustan_grade: String(grade),
    ['bustan_warm_g' + grade + '_' + dir.split('/')[1]]: 'skip', bustan_tour_v1: '1', bustan_account: '1' }, store);
  const errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message)); vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(fs.readFileSync(path.join(root, dir, 'index.html'), 'utf8'), { runScripts: 'dangerously', resources: resources(),
    url: 'https://bustankids.com/' + dir + '/index.html' + query + hash, virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) { for (const [k, v] of Object.entries(prof)) w.localStorage.setItem(k, v); w.fetch = () => Promise.reject(new Error('offline test'));
      w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {};
      w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.requestIdleCallback = () => 0; } });
  const w = dom.window;
  const shared = query.includes('engine=2');
  for (let i = 0; i < 80 && !(w.APP && w.APP.S && (!shared || (w.ENGINE_PILOT && w.ENGINE_PILOT.api))); i++) await wait(100);
  await wait(200);
  w.__errors = errors;
  return w;
}
const shut = async w => { await wait(30); w.requestAnimationFrame = () => 0; w.close(); };
const dump = (w, storeKey) => JSON.parse(w.localStorage.getItem(storeKey));
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));


async function oldQuiz(w, wrongFirst) {
  let n = 0;
  for (; n < 30 && w.location.hash === '#/quiz'; n++) {
    const opts = [...w.document.querySelectorAll('.opt')]; if (!opts.length) break;
    click(w, opts[n === 0 && wrongFirst ? 1 : 0]); click(w, w.document.querySelector('#qchk')); await wait(10);
    const nx = w.document.querySelector('#qnext'); if (!nx) break; click(w, nx); await wait(20);
    if (w.document.querySelector('.end')) break;
  }
  return n;
}
const SUBJECTS = ['math', 'arabic', 'english', 'science'].flatMap(s => [['g4/' + s, 4, 'review'], ['g5/' + s, 5, 'tf'], ['g7/' + s, 7, 'tf']]);
(async () => {
  for (const [dir, grade, game] of SUBJECTS) {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, dir, 'manifest.json'), 'utf8'));
    const storeKey = 'bustan_p_pA__' + manifest.progressKey;
    const seed = { xp: 50, streak: 1, hearts: 5, done: {}, seen: {}, ach: [], log: [], qs: 0, ok: 0, labn: { keep: 7 }, std: { keep: 1 } };
    const w = await open(dir, grade, '?engine=2', '#/lab', { [storeKey]: JSON.stringify(seed) });
    const api = w.ENGINE_PILOT.api; ok(api, dir + ': shared engine booted');
    // 1) lab: the list is the old one, and an item opens the old activity (its after_l ran), not an explanation card
    const links = [...w.document.querySelectorAll('#app a[href^="#/l/"]')].map(a => a.getAttribute('href'));
    ok(links.length > 0, dir + ': lab list links to items');
    let opened = 0;
    for (const href of links.slice(0, 6)) {
      w.location.hash = href; await wait(120);
      const html = w.document.querySelector('#app').innerHTML;
      ok(!STALE.test(html), dir + ' ' + href + ': no explanation card');
      ok(html.replace(/<[^>]+>/g, '').trim().length > 40, dir + ' ' + href + ': the activity renders');
      opened++;
    }
    ok(opened > 0, dir + ': opened lab items');
    // an engine route after the lab re-reads storage: what the old lab saved (seen lab:<id>) is in the engine state
    w.location.hash = '#/home'; await wait(120);
    const firstLab = decodeURIComponent(links[0].slice(4));
    { const st = dump(w, storeKey); // some labs save only once something is done; whatever the old lab saved, the engine has
      eq([api.state.seen['lab:' + firstLab], api.state.done['lab:' + firstLab]], [st.seen['lab:' + firstLab], st.done['lab:' + firstLab]], dir + ': engine state matches what the lab saved');
      if (grade !== 4 || dir.endsWith('math')) ok(st.seen['lab:' + firstLab] || st.done['lab:' + firstLab] != null, dir + ': the lab visit is saved'); }
    // the engine writes something only it knows (a seen mark, a log entry); the old game must save over a fresh APP.S
    api.state.seen.PROBE = 1; api.state.log.push({ t: Date.now(), k: 'PROBE', n: 'probe', pc: 50 }); api.save();
    // 2) an adventure game starts the old quiz; its result reaches the shared engine and storage
    const before = dump(w, storeKey), xp0 = before.xp;
    w.location.hash = '#/adv/' + game; await wait(150);
    ok(!STALE.test(w.document.querySelector('#app').innerHTML), dir + ': game opens, no explanation card');
    if (w.location.hash !== '#/quiz') { const start = w.document.querySelector('#app button.btn, #app .btn.big'); if (start) { click(w, start); await wait(150); } }
    eq(w.location.hash, '#/quiz', dir + ': the game runs the old quiz');
    const n = await oldQuiz(w, true);
    ok(n >= 3 && w.document.querySelector('.end'), dir + ': the old quiz ends on its end screen (' + n + ' questions)');
    const afterGame = dump(w, storeKey);
    ok(afterGame.seen.PROBE === 1 && afterGame.log.some(l => l.k === 'PROBE'), dir + ': the old game saved over the engine progress, not a stale copy');
    // the answers are picked blindly (the old quiz keeps its key out of the DOM), so points may stay the same
    ok(afterGame.xp >= xp0 && afterGame.done['adv:' + game] != null && afterGame.log.length > before.log.length, dir + ': the game saved its result');
    w.location.hash = '#/home'; await wait(150);
    eq(api.state.done['adv:' + game], afterGame.done['adv:' + game], dir + ': engine re-read the game result');
    ok(api.state.points >= afterGame.xp, dir + ': engine points include the game points');
    // std.js (grade 4) keeps a reference to S.std: what it saves inside an old route reaches storage
    if (grade === 4) {
      const l1 = w.UNITS[0].les[0].id;
      w.location.hash = '#/sq/' + l1; await wait(150);
      const st = dump(w, storeKey).std || {};
      ok(st.keep === 1 && st.t && st.t[l1], dir + ': std.js progress (sky of skills) reaches storage');
      w.location.hash = '#/home'; await wait(120);
    }
    // 3) an engine save keeps what only the old engine knows (labn, std) and the game's log entry
    api.save(); const s = dump(w, storeKey);
    eq([s.labn && s.labn.keep, s.std && s.std.keep], [7, 1], dir + ': old-engine-only fields survive engine saves');
    ok(s.log.some(l => l.k === 'adv:' + game), dir + ': the game log entry survives');
    eq(s.done['adv:' + game], afterGame.done['adv:' + game], dir + ': no stale overwrite');
    // 4) the lesson page shows the old engine's lesson extras, bound by the old after_u
    const want = { math: '.visual-lesson', arabic: 'section.arx', english: 'section.ent', science: 'a[href^="#/l/"]' }[dir.split('/')[1]];
    const ids = w.UNITS.flatMap(u => u.les.map(l => l.id));
    let shown = 0, bound = 0;
    for (const id of ids) {
      w.location.hash = '#/lesson/' + id; await wait(60);
      const app = w.document.querySelector('#app'), html = app.innerHTML;
      ok(!STALE.test(html), dir + ' lesson ' + id + ': no explanation card');
      ok(!app.querySelector('#go'), dir + ' lesson ' + id + ': the old quiz button is not carried over');
      const x = app.querySelector(want); if (!x) continue; shown++;
      const pr = app.querySelector('a[href^="#/practice/"]');
      ok(pr && (x.compareDocumentPosition(pr) & w.Node.DOCUMENT_POSITION_FOLLOWING), dir + ' lesson ' + id + ': extras come before the practice button');
      const ctl = [...app.querySelectorAll('section.arx button, section.arx .ch, section.ent [data-say], section.ent button, .visual-lesson button')];
      if (want.startsWith('a[') || ctl.some(c => typeof c.onclick === 'function') || (want === '.visual-lesson' && app.querySelector('.visual-lesson svg, .visual-lesson canvas'))) bound++;
      if (shown >= 4) break;
    }
    ok(shown > 0, dir + ': lesson extras shown on the engine lesson page');
    console.log('  ' + dir + ': lesson extras on ' + shown + ' lessons');
    eq(bound, shown, dir + ': every shown extra is bound (' + shown + ')');
    api.save(); const s2 = dump(w, storeKey);
    eq([s2.labn && s2.labn.keep, s2.done['adv:' + game]], [7, afterGame.done['adv:' + game]], dir + ': lesson pages keep progress intact');
    // 5) the parents' report and achievements are the old engine's full pages, with the shared progress
    // the old page sees what the engine saved just before (APP.S is refreshed from storage)
    api.addXP(7); const pts = api.state.points;
    w.location.hash = '#/report'; await wait(120);
    { const app = w.document.querySelector('#app'); ok(app.querySelector('#csv') && !app.querySelector('[data-eng-csv]'), dir + ': the old report page');
      eq(w.APP.S.xp, pts, dir + ': the old page reads the engine points saved before it'); }
    w.location.hash = '#/ach'; await wait(120);
    ok(/rank-\d/.test(w.document.querySelector('#app').innerHTML), dir + ': the old achievements page (rank ladder)');
    // the glossary and unknown ids do not loop or hang
    { let writes = 0; const P = w.Storage.prototype, set = P.setItem;
      P.setItem = function (k, v) { if (k === storeKey) writes++; return set.call(this, k, v); };
      try {
        for (const h of ['#/basics/glossary', '#/b/glossary']) { writes = 0; w.location.hash = h; await wait(300);
          ok(writes < 5, dir + ' ' + h + ': the glossary writes progress at most a few times (' + writes + ')');
          ok(!/جارٍ تحميل المحرك/.test(w.document.querySelector('#app').innerHTML), dir + ' ' + h + ': glossary renders'); }
      } finally { P.setItem = set; } }
    for (const h of ['#/l/nope', '#/lab/nope']) { w.location.hash = h; await wait(150);
      ok(!/جارٍ تحميل المحرك/.test(w.document.querySelector('#app').innerHTML), dir + ' ' + h + ': unknown item does not hang'); }
    w.location.hash = '#/home'; await wait(120);
    { const errs = w.__errors.filter(e => !/getContext|clearRect|fillRect|beginPath|canvas/i.test(e)); // jsdom has no canvas (handwriting labs)
      ok(!errs.length, dir + ': no page errors ' + errs.slice(0, 3).join(' | ')); }
    await shut(w);
  }
  console.log('engine-bridge: ' + checks + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
