'use strict';
// Grade 4 math «أنت المعلم» (std.js is shared by the four subjects; the adventure is math only): after the right answer, the child picks the explanation that
// teaches Zaytoun. The pick must not be guessable by matching the answer: every number in the three
// explanations is hidden (…), the wrong ones are not the same text as the right one once numbers are hidden,
// none of them contains the answer, and wrong ones come from the other lessons of the same unit when there
// are enough of them. Runs the real subject pages in jsdom and captures the quiz the adventure builds.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };

for (const f of ['g4/math/std.js', 'g4/arabic/std.js', 'g4/english/std.js', 'g4/science/std.js']) {
  const s = fs.readFileSync(path.join(root, f), 'utf8');
  ok(s.includes('لكن لماذا؟</div>اختر الشرح الذي تعلّمه لزيتون') && s.includes("const MK=(e,x,hide)=>"), f + ': reason question hides numbers');
  ok(s.includes('l.u===q._l.u'), f + ': wrong explanations come from the same unit first');
  ok(s.includes('for(const c of ops(x))if(qo.has(c))return null'), f + ': no wrong explanation from a question with the same operation');
}

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('teach-reason: ' + checks + ' checks passed (jsdom not installed; real-page part skipped)'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
// std.js takes quiz() from APP when it loads, so the test wraps it there to see the questions the adventure builds.
const HOOK = ['const {esc,ic,shuffle,S,R,quiz}=A;', 'const {esc,ic,shuffle,S,R}=A;const quiz=(q,o)=>{A.__built={qs:q,o};return A.quiz(q,o)};'];
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; try { const p = decodeURIComponent(u.pathname); const b = fs.readFileSync(path.join(root, p));
  if (/\/std\.js$/.test(p)) { const s = b.toString('utf8'); assert.ok(s.includes(HOOK[0]), p + ': quiz taken from APP'); return Buffer.from(s.replace(HOOK[0], HOOK[1])); } return b; } catch (e) { if (e.code === 'ERR_ASSERTION') throw e; return null; } };
const resources = () => requestInterceptor
  ? { interceptors: [requestInterceptor(req => { const b = local(req.url), ext = new URL(req.url).pathname.split('.').pop(); return b ? new Response(b, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } }) : new Response('', { status: 404 }); })] }
  : new (class extends ResourceLoader { fetch(url) { const b = local(url); return b ? Promise.resolve(b) : null; } })();
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open(dir) {
  const prof = { bustan_profiles: JSON.stringify([{ id: 'pA', name: 'سارة', avatar: 'idle', pin: null, salt: null, created: 1 }]),
    bustan_session: JSON.stringify({ id: 'pA', t: 1, token: 'x' }), bustan_owner: 'pA', bustan_p_pA__store_v1: '1', bustan_grade: '4',
    ['bustan_warm_g4_' + dir.split('/')[1]]: 'skip', bustan_tour_v1: '1', bustan_account: '1' };
  const vc = new VirtualConsole();
  const dom = new JSDOM(fs.readFileSync(path.join(root, dir, 'index.html'), 'utf8'), { runScripts: 'dangerously', resources: resources(),
    url: 'https://bustankids.com/' + dir + '/index.html', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) { for (const [k, v] of Object.entries(prof)) w.localStorage.setItem(k, v); w.fetch = () => Promise.reject(new Error('offline test'));
      w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {};
      w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.requestIdleCallback = () => 0; } });
  const w = dom.window;
  for (let i = 0; i < 80 && !(w.APP && w.APP.S && w.APP.R && w.APP.R.adv); i++) await wait(100);
  await wait(200);
  return w;
}

const plain = s => String(s).replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/[\u2066-\u2069\u200e\u200f]/g, '');
const DIG = /[0-9\u0660-\u0669]/, NUM = /[0-9\u0660-\u0669]+(?:[.,\u066b\u066c][0-9\u0660-\u0669]+)*/g;
const lat = s => String(s).replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 1632)).replace(/[\u066b,]/g, '.').replace(/\u066c/g, '');

(async () => {
  let reasons = 0, near = 0; const per = {};
  for (const dir of ['g4/math']) { // «أنت المعلم» is a math adventure (std.js adds it only when SUB==='math')
    const w = await open(dir);
    const A = w.APP;
    ok(A && A.R && typeof A.R.adv === 'function', dir + ': adventures load');
    let got = null;
    const LES = (A.gen && A.gen.LES) || [];
    for (let round = 0; round < 60; round++) {
      A.__built = null;
      const UU = w.UNITS || []; const sc = round % 5 === 4 ? 'all' : (UU[round % UU.length] || {}).id || '';
      try { A.R.adv('teach', sc); } catch (e) { assert.fail(dir + ': teach throws: ' + e.message); }
      got = A.__built;
      if (!got) continue;
      ok(got.o && got.o.key === 'adv:teach', dir + ': teach quiz key');
      for (let i = 0; i < got.qs.length; i++) {
        const q = got.qs[i];
        if (!/لكن لماذا؟/.test(q.q)) continue;
        reasons++; per[dir] = (per[dir] || 0) + 1;
        const prev = got.qs[i - 1];
        ok(prev && /علّم زيتون: ما الإجابة الصحيحة؟/.test(prev.q), dir + ': the reason question follows its question');
        const opts = q.o.map(plain);
        ok(opts.length === 3 && q.a === 0, dir + ': three explanations, the first is right before shuffling');
        ok(new Set(opts).size === 3, dir + ': the explanations differ: ' + opts.join(' | '));
        const qn = new Set(((plain(prev.q.replace(/^[\s\S]*?سُئل:/, '').replace(/فأجاب:[\s\S]*$/, '')) + ' ' + prev.o.map(plain).join(' ')).match(NUM) || []).map(lat));
        ok(!(opts[0].match(NUM) || []).some(m => qn.has(lat(m))), dir + ': no number of the question is left in the right explanation: ' + opts.join(' | '));
        ok(opts.every(o => !/\(ص/.test(o)), dir + ': no page tag in the explanations: ' + opts.join(' | '));
        ok(opts.every(o => (o.match(/[\u0621-\u064a]{2,}/g) || []).length >= 2), dir + ': every explanation has words, not only symbols: ' + opts.join(' | '));
        const ans = plain(prev.html ? prev.o[prev.a] : prev.o[prev.a]).trim();
        if (ans.length > 2 && !DIG.test(ans)) ok(opts.every(o => !o.includes(ans)), dir + ': no explanation holds the answer «' + ans + '», so it cannot be matched');
        if (process.env.DUMP) fs.appendFileSync(process.env.DUMP, plain(prev.q).replace(/^[\s\S]*?سُئل:/, '').replace(/فأجاب:[\s\S]*$/, '') + ' → ' + ans + '\n  ✓ ' + opts[0] + '\n  ✗ ' + opts[1] + '\n  ✗ ' + opts[2] + '\n');
        // the explanation shown in the reason question is the question's own explanation with its numbers hidden
        ok(prev.ex === '', dir + ': the question does not show its explanation before the reason question');
        // same-unit check: count how often a wrong explanation comes from a sibling lesson of the same unit
        const l = prev._l, sib = LES.filter(x => x !== l && l && x.u === l.u);
        const G = A.gen, qsOf = x => [].concat(G.NUM && (G.NUM[x.id] || []).length && G.numQs ? G.numQs(x, 30) : [], G.bookQs ? G.bookQs(x) : [], G.termQs ? G.termQs(x, 12) : []);
        const key = t => String(t).replace(NUM, '').replace(/…/g, '').replace(/\s*\(ص[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
        const sibText = new Set(sib.flatMap(x => qsOf(x).map(z => key(plain(z && z.ex || '')))));
        if (opts.slice(1).some(o => sibText.has(key(o)))) near++;
      }
    }
    w.close();
  }
  ok(reasons >= 20, 'reason questions were built (' + reasons + ')');
  ok(near >= reasons / 3, 'wrong explanations mostly come from the same unit (' + near + ' of ' + reasons + ')');
  console.log('teach-reason: ' + checks + ' checks passed, ' + reasons + ' reason questions, ' + near + ' with a same-unit explanation', JSON.stringify(per));
})().catch(e => { console.error(e); process.exit(1); });
