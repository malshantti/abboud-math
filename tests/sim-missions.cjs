'use strict';
// Science simulation missions (g4, g5, g7): every simulation the lab offers has 2–4 missions (simmis-data.js) that need
// the lesson's idea, not only moving a control, or is listed as null on purpose (a sorting or ordering game, or a two-state switch). For each mission, on the real subject page in jsdom: the mission is not
// already done when the simulation opens, its solve steps (set a slider, tick a box, press a chip) make it done, and the
// mission card then says «أحسنت». The three grades share simmis.js and simmis-data.js, and the pages load them.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
const GR = ['g4', 'g5', 'g7'];

// ---------- static ----------
for (const f of ['simmis.js', 'simmis-data.js']) {
  const a = read('g4/science/' + f);
  for (const g of GR.slice(1)) ok(read(g + '/science/' + f) === a, g + '/science/' + f + ' is the same file as in g4');
}
for (const g of GR) {
  const h = read(g + '/science/index.html'), sw = read(g + '/science/sw.js');
  ok(h.indexOf('sims.js?v=') < h.indexOf('simmis.js?v=') && h.indexOf('simmis.js?v=') < h.indexOf('simmis-data.js?v='), g + ': page loads simmis.js and its data after sims.js');
  for (const f of ['simmis.js', 'simmis-data.js']) { const t = h.match(new RegExp(f.replace('.', '\\.') + '\\?v=[^"]+'))[0]; ok(sw.includes('"' + t + '"'), g + ': ' + t + ' precached with the same token'); }
}
const ctx = { window: {} }; ctx.window.window = ctx.window;
new Function('window', read('g4/science/simmis-data.js') + '\n' + (process.env.SIMMIS_EXTRA || '').split(',').filter(Boolean).map(f => fs.readFileSync(f, 'utf8')).join('\n'))(ctx.window);
const DEF = ctx.window.SIMMIS_DEF || {};
for (const [sim, L] of Object.entries(DEF)) {
  if (L === null) continue; // no missions on purpose: a sorting or ordering game that checks each answer itself, or a two-state switch
  ok(Array.isArray(L) && L.length >= 2 && L.length <= 4, sim + ': 2 to 4 missions');
  ok(new Set(L.map(m => m.t)).size === L.length, sim + ': missions differ');
  for (const m of L) {
    ok(typeof m.t === 'string' && /[\u0621-\u064a]/.test(m.t) && !/[0-9]/.test(m.t) && m.t.length <= 140, sim + ': mission text is Arabic, Arabic-Indic digits, short: ' + m.t);
    ok(typeof m.ok === 'function' && Array.isArray(m.solve) && m.solve.length >= 1, sim + ': mission has ok() and solve steps: ' + m.t);
  }
}

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('sim-missions: ' + checks + ' checks passed (jsdom not installed; real-page part skipped)'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
// SIMMIS_EXTRA=/path/a.js,/path/b.js adds definitions after simmis-data.js (to try new missions before they are merged into it)
const EXTRA = (process.env.SIMMIS_EXTRA || '').split(',').filter(Boolean).map(f => fs.readFileSync(f, 'utf8')).join('\n');
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; try { const p = decodeURIComponent(u.pathname); const b = fs.readFileSync(path.join(root, p));
  return EXTRA && /\/simmis-data\.js$/.test(p) ? Buffer.from(b.toString('utf8') + '\n' + EXTRA) : b; } catch (e) { return /^\/content-live\//.test(u.pathname) ? fs.readFileSync(path.join(root, 'live-none.js')) : null; } }; // كما في .htaccess: لا شيء منشور = ملف فارغ
const resources = () => requestInterceptor
  ? { interceptors: [requestInterceptor(req => { const b = local(req.url), ext = new URL(req.url).pathname.split('.').pop(); return b ? new Response(b, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } }) : new Response('', { status: 404 }); })] }
  : new (class extends ResourceLoader { fetch(url) { const b = local(url); return b ? Promise.resolve(b) : null; } })();
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open(dir, grade) {
  const prof = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]),
    bustan_session: JSON.stringify({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1', bustan_grade: String(grade),
    ['bustan_warm_g' + grade + '_science']: 'skip', bustan_tour_v1: '1', bustan_account: '1' };
  const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(e.message));
  const dom = new JSDOM(fs.readFileSync(path.join(root, dir, 'index.html'), 'utf8'), { runScripts: 'dangerously', resources: resources(),
    url: 'https://bustankids.com/' + dir + '/index.html', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) { for (const [k, v] of Object.entries(prof)) w.localStorage.setItem(k, v); w.fetch = () => Promise.reject(new Error('offline test'));
      w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {};
      w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.requestIdleCallback = () => 0;
      w.HTMLCanvasElement.prototype.getContext = () => null; } });
  const w = dom.window;
  for (let i = 0; i < 80 && !(w.APP && w.APP.S && w.LAB && w.SIMMIS && w.SIMS); i++) await wait(100);
  await wait(200); w.__errors = errors;
  return w;
}
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true }));
function act(w, r, step) {
  const [k, sel, v] = step, el = r.querySelector(sel);
  assert.ok(el, 'solve step finds ' + sel);
  if (k === 'set') { el.value = String(v); fire(w, el, 'input'); fire(w, el, 'change'); }
  else if (k === 'check') { if (el.checked !== !!v) el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); }
  else if (k === 'click') el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  else throw new Error('unknown step ' + k);
}
const only = process.env.SIM ? new Set(process.env.SIM.split(',')) : null;
(async () => {
  const missing = [];
  let ran = 0, nulls = 0;
  for (const g of GR) {
    if (process.env.GRADE && process.env.GRADE !== g) continue;
    const w = await open(g + '/science', +g.slice(1));
    const items = w.LAB.items.filter(i => i.k === 'sim' && w.SIMS[i.sim]);
    ok(items.length >= 10, g + ': simulations in the lab (' + items.length + ')');
    const seen = new Set();
    for (const it of items) {
      if (seen.has(it.sim)) continue; seen.add(it.sim);
      if (only && !only.has(it.sim)) continue;
      const L = DEF[it.sim]; if (L === null) { nulls++; w.location.hash = '#/lab'; await wait(40); w.location.hash = '#/l/' + it.id; await wait(160); ok(w.document.querySelector('#sim') && !w.document.querySelector('#mis'), g + ' ' + it.sim + ': no mission card on a simulation without missions'); continue; } if (!L) { missing.push(g + ':' + it.sim); continue; }
      for (let i = 0; i < L.length; i++) {
        w.location.hash = '#/lab'; await wait(40); w.location.hash = '#/l/' + it.id; await wait(160);
        const r = w.document.querySelector('#sim');
        ok(r && w.document.querySelector('#mis'), g + ' ' + it.sim + ': the mission card is above the simulation');
        const m = L[i]; let v0; try { v0 = !!m.ok(r); } catch (e) { assert.fail(g + ' ' + it.sim + ' #' + i + ' ok() throws: ' + e.message); }
        ok(!v0, g + ' ' + it.sim + ': not already done when the simulation opens: ' + m.t);
        if (i === 0) ok(w.document.querySelector('#mist').textContent.length > 5, g + ' ' + it.sim + ': the first mission is shown');
        for (const s of m.solve) { act(w, r, s); await wait(30); }
        await wait(120);
        ok(!!m.ok(r), g + ' ' + it.sim + ': the solve steps finish the mission: ' + m.t);
        if (i === 0) {
          const card = () => w.document.querySelector('#misr').textContent;
          if (m.pick) { ok(!/أحسنت/.test(card()), g + ' ' + it.sim + ': a choice is not credited before «تحقّق»'); w.document.querySelector('#misc').click(); await wait(20); }
          ok(/أحسنت/.test(card()), g + ' ' + it.sim + ': the card says «أحسنت» once it is done');
        }
        ran++;
      }
      // the missions in the order the card shows them, in one visit: each starts from the simulation's first state
      // (so «now» and «without changing» mean what the child sees), each is credited once, and the card ends on «أنجزت كلّ المهامّ هنا»
      w.APP.S.misd = {}; w.APP.S.mis = {};
      w.location.hash = '#/lab'; await wait(40); w.location.hash = '#/l/' + it.id; await wait(160);
      const r2 = w.document.querySelector('#sim'), cur = () => w.SIMMIS._cur();
      let credited = 0;
      for (let k = 0; k < L.length; k++) {
        const st = cur(); ok(st && st.m, g + ' ' + it.sim + ': a mission is shown (' + (k + 1) + ' of ' + L.length + ')');
        if (st.m.pick && k === 0) { w.document.querySelector('#misc').click(); await wait(20); ok(/ليس بعد/.test(w.document.querySelector('#misr').textContent), g + ' ' + it.sim + ': a wrong first «تحقّق» says «ليس بعد»'); }
        for (const step of st.m.solve) { act(w, r2, step); await wait(30); }
        await wait(120);
        if (st.m.pick) { w.document.querySelector('#misc').click(); await wait(20); }
        if (!(st.m.pick && k === 0)) credited++; const want = credited;
        ok(((w.APP.S.misd['sim:' + it.sim] || []).length) === want, g + ' ' + it.sim + ': credited once, in order (' + want + ' after mission ' + (k + 1) + '): ' + st.m.t);
        for (const step of st.m.solve) { act(w, r2, step); await wait(10); } await wait(80);
        ok(((w.APP.S.misd['sim:' + it.sim] || []).length) === want, g + ' ' + it.sim + ': doing it again does not count again');
        w.document.querySelector('#misn').click(); await wait(60);
      }
      const firstPick = L[0] && L[0].pick;
      if (!firstPick) ok(/أنجزت كلّ المهامّ هنا/.test(w.document.querySelector('#mist').textContent), g + ' ' + it.sim + ': the card says every mission is done');
    }
    const errs = (w.__errors || []).filter(e => !/Not implemented|offline test|getContext/.test(e));
    ok(errs.length === 0, g + ': no script errors: ' + errs.slice(0, 3).join(' | '));
    w.close();
  }
  if (process.env.ALLOW_MISSING) console.log('without missions: ' + missing.join(' '));
  else ok(missing.length === 0, 'every simulation has missions; missing: ' + missing.join(' '));
  console.log('sim-missions: ' + checks + ' checks passed, ' + ran + ' missions solved, ' + nulls + ' simulations without missions on purpose (sorting or ordering games, two-state switches)');
})().catch(e => { console.error(e); process.exit(1); });
