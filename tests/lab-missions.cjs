// Run: node tests/lab-missions.cjs. Every math lab mission in g4/g5/g7 can be done with the lab's own controls.
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// Slider ranges, read from each lab's own markup below (rng(id,label,min,max,...)).
const RANGES = { dec: { n: [0, 100] }, mult: { a: [11, 99], b: [2, 99] }, angle: { t: [0, 180] }, tri: { p: [10, 160], q: [10, 160] },
  rect: { w: [1, 15], h: [1, 12] }, box: { x: [1, 8], y: [1, 6], z: [1, 6] }, intl: { a: [-10, 10], b: [-10, 10] }, coord: { x: [-6, 6], y: [-6, 6] },
  frac: { a: [1, 12], b: [1, 12], c: [1, 12], d: [1, 12] }, fmul: { a: [1, 9], b: [1, 9], c: [1, 9], d: [1, 9] } };
function* grid(r) { const ks = Object.keys(r); const rec = function* (i, cur) { if (i === ks.length) { yield cur; return; } const [lo, hi] = r[ks[i]]; for (let x = lo; x <= hi; x++) yield* rec(i + 1, Object.assign({}, cur, { [ks[i]]: x })); }; yield* rec(0, {}); }
for (const g of ['g4', 'g5', 'g7']) {
  const src = fs.readFileSync(path.join(root, g, 'math/lab.js'), 'utf8');
  const a = src.indexOf('/* مهمّة المختبر'), b = src.indexOf('let MK=null');
  ok(a > 0 && b > a, g + ': mission block present');
  // The ranges above must match the lab markup.
  for (const [k, r] of Object.entries(RANGES)) for (const [id, [lo, hi]] of Object.entries(r)) {
    const m = src.match(new RegExp('^T\\.' + k + '=\\{html:.*?rng\\(\'' + id + '\',\'[^\']*\',(-?\\d+),(-?\\d+)', 'm'));
    if (m) ok(+m[1] === lo && +m[2] === hi, g + ' ' + k + '.' + id + ': range ' + lo + '–' + hi);
  }
  let vals = {}; const v = id => vals[id];
  const AR = x => String(x), ic = () => '', S = {}, A = {}, $ = () => null;
  const MIS = new Function('v', 'AR', 'ic', 'S', 'A', '$', 'MOP', src.slice(a, b) + 'return MIS;')(v, AR, ic, S, A, $, '+');
  ok(/\+\(f&&MIS\[it\.k\]\?MISBOX:''\)/.test(src) && /misHook\(it,A\.\$\('#app'\)\)/.test(src), g + ': mission box and hook are wired');
  for (const [k, gen] of Object.entries(MIS)) {
    for (let t = 0; t < 40; t++) {
      const m = gen(); ok(typeof m.s === 'string' && m.s.length > 8 && !/NaN|undefined/.test(m.s), g + ' ' + k + ': mission text');
      if (k === 'place') { const digits = m.s.match(/من (\d) منازل، رقم (\S+(?: \S+)?) فيه (\d)/); const len = +digits[1], d = digits[3], p = ['الآحاد', 'العشرات', 'المئات', 'الألوف', 'عشرات الألوف'].indexOf(digits[2]);
        const x = ('1' + '0'.repeat(len - 1)).split(''); x[len - 1 - p] = d; vals = { pn: +x.join('') }; ok(m.ok(), g + ' place: solvable ' + m.s); continue; }
      let found = false; for (const c of grid(RANGES[k])) { if ((k === 'frac' || k === 'fmul') && (c.a > c.b || c.c > c.d)) continue; /* the lab clamps each fraction to at most 1 */ vals = c; if (m.ok()) { found = true; break; } }
      ok(found, g + ' ' + k + ': solvable with the sliders: ' + m.s);
    }
  }
}
// g4: std.js replaces R.l/R.after_l for math labs, so it must wire the mission too.
{ const s = fs.readFileSync(path.join(root, 'g4/math/std.js'), 'utf8'), l = fs.readFileSync(path.join(root, 'g4/math/lab.js'), 'utf8');
  ok(/window\.LABMIS\?window\.LABMIS\.box\(it\)/.test(s) && /window\.LABMIS\.hook\(it,root\)/.test(s) && /window\.LABMIS=\{box:/.test(l), 'g4: std.js shows and checks the lab mission');
  const h = fs.readFileSync(path.join(root, 'g4/math/index.html'), 'utf8'); ok(h.indexOf('lab.js?v=') < h.indexOf('std.js?v='), 'g4: lab.js loads before std.js'); }
// «أنت المعلم» asks for the reason too.
for (const f of ['g4/math/std.js', 'g4/science/std.js']) { const s = fs.readFileSync(path.join(root, f), 'utf8'); ok(/لكن لماذا؟<\/div>اختر الشرح الذي تعلّمه لزيتون/.test(s) && /\/\^الإجابة\\s\*:\/\.test\(e\)/.test(s), f + ': teach adds a reason question from real explanations'); }
console.log('lab-missions: ' + n + ' checks passed');
