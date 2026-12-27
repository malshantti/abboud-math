'use strict';
// Grade 4 math «أنت المعلم» (std.js is shared by the four subjects; the adventure is math only): after the right answer, the child picks the explanation that
// teaches Zaytoun. The three reasons are a plain rule and two common mistakes for that kind of question, said the
// same way (std.js MIS), so the pick cannot be guessed: no number of the question or answer is only in the right one,
// no option holds a word of the answer, the right one is not usually the longest nor the only one with «…». Runs the real subject pages in jsdom and captures the quiz the adventure builds.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };

for (const f of ['g4/math/std.js', 'g4/arabic/std.js', 'g4/english/std.js', 'g4/science/std.js']) {
  const s = fs.readFileSync(path.join(root, f), 'utf8');
  ok(s.includes('لكن لماذا؟</div>اختر الشرح الذي تعلّمه لزيتون') && true, f + ': reason question hides numbers');
  ok(s.includes('const MIS=[') && s.includes('const misFor=(e,q)=>'), f + ': the reasons are a plain rule and two common mistakes for the kind of question');
}

// the rules are tried in order and the first one that matches the explanation wins, so a broad rule must not come before a
// narrower one that its words also match (the comparison of whole numbers once got the rule on hundredths, since «الرقمان» matched «رقمان»)
{
  const s = fs.readFileSync(path.join(root, 'g4/math/std.js'), 'utf8'); const i = s.indexOf("if(id==='teach'){") + 17, j = s.indexOf('const qs=[]', i);
  const { misFor } = new Function(s.slice(i, j) + ';return {misFor};')();
  // sample the real generators (mgen.js, mgen2.js) so a reworded explanation is still checked
  const vm = require('node:vm'); const ctx = { Math, String, Array, Object, Set, JSON, Number, RegExp }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['g4/math/mgen.js', 'g4/math/mgen2.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  const own = [['g4cmp', /أول منزلة يختلف/, /^نقارن الأرقام من المنزلة الكبرى/], ['g4decnum', /^ننظر إلى رقم الأجزاء من مئة/, /^ننظر إلى رقم الأجزاء من مئة: إذا كان ٥ أو أكثر نزيد/]];
  for (const [g, exRe, re] of own) { let seen = 0; ok(typeof ctx.MG[g] === 'function', 'generator ' + g);
    for (let k = 0; k < 400; k++) { const q = ctx.MG[g](); if (!q || !exRe.test(String(q.ex).replace(/[\u2066-\u2069]/g, ''))) continue; seen++; const M = misFor(q.ex, q);
      ok(M && re.test(M.r), g + ': the reason for «' + q.ex + '» is its own: ' + (M && M.r)); }
    ok(seen > 0, g + ': its explanation was sampled'); }
}

let jsdom; try { jsdom = require('jsdom'); } catch (e) { console.log('teach-reason: ' + checks + ' checks passed (jsdom not installed; real-page part skipped)'); process.exit(0); }
const { JSDOM, VirtualConsole, ResourceLoader, requestInterceptor } = jsdom;
const MIME = { js: 'application/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
// std.js takes quiz() from APP when it loads, so the test wraps it there to see the questions the adventure builds.
const HOOK = ['const {esc,ic,shuffle,S,R,quiz}=A;', 'const {esc,ic,shuffle,S,R}=A;const quiz=(q,o)=>{A.__built={qs:q,o};return A.quiz(q,o)};'];
const local = url => { const u = new URL(url); if (u.host !== 'bustankids.com') return null; try { const p = decodeURIComponent(u.pathname); const b = fs.readFileSync(path.join(root, p));
  if (/\/std\.js$/.test(p)) { const s = b.toString('utf8'); assert.ok(s.includes(HOOK[0]), p + ': quiz taken from APP'); return Buffer.from(s.replace(HOOK[0], HOOK[1])); } return b; } catch (e) { if (e.code === 'ERR_ASSERTION') throw e; return /^\/content-live\//.test(u.pathname) ? fs.readFileSync(path.join(root, 'live-none.js')) : null; } }; // كما في .htaccess: لا شيء منشور = ملف فارغ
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
  let reasons = 0, topic = 0, longest = 0, dotsOnly = 0; const per = {}, offTopic = [];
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
        const wn = new Set(opts.slice(1).flatMap(o => (o.match(NUM) || []).map(lat))); qn.add(lat(plain(prev.o[prev.a])));
        ok(!(opts[0].match(NUM) || []).some(m => qn.has(lat(m)) && !wn.has(lat(m))), dir + ': no number of the question or answer is only in the right reason: ' + opts.join(' | '));
        ok(opts.every(o => !/\(ص/.test(o)), dir + ': no page tag in the explanations: ' + opts.join(' | '));
        ok(opts.every(o => (o.match(/[\u0621-\u064a]{2,}/g) || []).length >= 2), dir + ': every explanation has words, not only symbols: ' + opts.join(' | '));
        const ans = plain(prev.html ? prev.o[prev.a] : prev.o[prev.a]).trim();
        // the answer's words (harakat, «ال» and a final ة ignored) that are not in the question appear in no explanation
        const nw = w => w.replace(/[\u064b-\u0652\u0670]/g, '').replace(/[^\u0621-\u064a]/g, '').replace(/^ال/, '').replace(/[ةه]$/, '');
        const qw = new Set(plain(prev.q).split(/\s+/).map(nw).filter(Boolean)), aw = ans.split(/\s+/).map(nw).filter(w => w.length >= 3 && !qw.has(w));
        ok(opts.every(o => !o.split(/\s+/).some(w => aw.includes(nw(w)))), dir + ': no explanation holds a word of the answer «' + ans + '»: ' + opts.join(' | '));
        ok(!(ans === '=' && /أكبر|أصغر/.test(opts[0]) && !/تساو/.test(opts[0])), dir + ': no «bigger» reason for an equal pair');
        // at least one wrong reason is about the same topic as the right one (shares a word of four letters or more)
        const cw = t => new Set(t.replace(/[\u064b-\u0652\u0670]/g, '').replace(/[^\u0621-\u064a\s]/g, ' ').split(/\s+/).filter(w => w.length >= 4));
        // no look gives the right one away: it is not usually the longest, nor the only one with «…», and all digits are Arabic-Indic
        if (opts[0].length > Math.max(opts[1].length, opts[2].length)) longest++;
        if (opts[0].includes('…') && !opts[1].includes('…') && !opts[2].includes('…')) dotsOnly++;
        ok(opts.every(o => !/[0-9]/.test(o)), dir + ': the reasons use Arabic-Indic digits only: ' + opts.join(' | '));
        const r0 = cw(opts[0]); if (opts.slice(1).some(o => [...cw(o)].some(w => r0.has(w)))) topic++;
        // the right reason is about the question and its own explanation: it shares a word with them (harakat, «ال» and a final ة ignored)
        const STOP = new Set(['على', 'بعد', 'ثم', 'إذا', 'اذا', 'كان', 'عدد', 'كل', 'أو', 'من', 'في', 'هو', 'هي']);
        const sw = w => { const v = nw(w); return v.length > 4 ? v.replace(/^[فوبل]/, '') : v; };
        const ew = new Set((plain(q.ex).replace(/^زيتون: شكرًا، الآن فهمت السبب!/, '') + ' ' + plain(prev.q).replace(/^[\s\S]*?سُئل:/, '').replace(/فأجاب:[\s\S]*$/, '')).split(/\s+/).map(sw).filter(w => w.length >= 3 && !STOP.has(w)));
        if (![...new Set(opts[0].split(/\s+/).map(sw))].some(w => ew.has(w))) offTopic.push(plain(prev.q).replace(/^[\s\S]*?سُئل:/, '').replace(/فأجاب:[\s\S]*$/, '').trim() + ' → ' + opts[0] + ' ⟸ ' + plain(q.ex));
        if (process.env.DUMP) fs.appendFileSync(process.env.DUMP, plain(prev.q).replace(/^[\s\S]*?سُئل:/, '').replace(/فأجاب:[\s\S]*$/, '') + ' → ' + ans + '\n  ✓ ' + opts[0] + '\n  ✗ ' + opts[1] + '\n  ✗ ' + opts[2] + '\n');
        // the explanation shown in the reason question is the question's own explanation with its numbers hidden
        ok(prev.ex === '', dir + ': the question does not show its explanation before the reason question');
      }
    }
    w.close();
  }
  ok(offTopic.length === 0, 'every right reason is about its question\'s own explanation:\n' + [...new Set(offTopic)].join('\n'));
  ok(reasons >= 20, 'reason questions were built (' + reasons + ')');
  ok(longest <= reasons * 0.5, 'the right reason is the longest in at most half the questions (' + longest + ' of ' + reasons + ')');
  ok(dotsOnly <= reasons * 0.02, 'the right reason is almost never the only one with «…» (' + dotsOnly + ')');
  ok(topic >= reasons * 0.9, 'a wrong reason is on the same topic as the right one in most questions (' + topic + ' of ' + reasons + ')');
  console.log('teach-reason: ' + checks + ' checks passed, ' + reasons + ' reason questions, ' + topic + ' with a wrong reason on the same topic', JSON.stringify(per));
})().catch(e => { console.error(e); process.exit(1); });
