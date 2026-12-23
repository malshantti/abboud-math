// الكسر العشري يُكتب بالفاصلة (٠,٥) في كل الصفوف، كما في الكتب الفلسطينية (قرار المستخدم 2026-12-23).
const fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const files = cp.execFileSync('git', ['ls-files', '*.js'], { cwd: root, encoding: 'utf8' }).split('\n').filter(f => f && !/^(tests|tools|backend|admin|assets\/pub)\//.test(f));
// 1) لا دالة عرض تحوّل النقطة إلى «٫».
for (const f of files) ok(!read(f).includes("'$1٫$2'"), f + ': renders decimals with a comma');
// 2) دالة العرض في core.js تكتب ٠,٥ ولا تغيّر الأعداد الصحيحة.
for (const f of files.filter(f => /(^|\/)core\.js$/.test(f))) {
  const m = read(f).match(/const DIG='[^']+';const ar=n=>[^;]+;/); if (!m) continue;
  const ar = new Function(m[0] + 'return ar;')();
  ok(ar('0.5') === '٠,٥' && ar('12.75 + 3') === '١٢,٧٥ + ٣' && ar('1500') === '١٥٠٠', f + ': ar() → ٠,٥');
}
{ const s = read('assets/engine/engine.js'); ok(/replace\(\/\(\\d\)\\\.\(\\d\)\/g, '\$1,\$2'\)/.test(s), 'shared engine renders ٠,٥'); }
// 3) نصوص المحتوى المعروضة للطفل خالية من «٫».
for (const f of files.filter(f => /^g[1-8]\/[a-z]+\/(content[\w-]*|qbank[\w-]*|mgen2?|sc)\.js$/.test(f))) ok(!read(f).includes('٫'), f + ': no ٫ in shown text');
// 4) المولّدات لا تضع فاصل آلاف يُقرأ كسرًا عشريًا.
for (const g of ['g4', 'g5', 'g7']) ok(/const sep=n=>String\(n\);/.test(read(g + '/math/mgen.js')), g + ': sep adds no thousands comma');
console.log('decimal-comma: ' + n + ' checks passed');
