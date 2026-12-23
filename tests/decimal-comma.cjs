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
// 5) مطابقة الإجابات المكتوبة: الفاصلة كسر عشري، و«٬» فاصل آلاف يُحذف، والزوج المرتّب لا يصير عددًا.
{ const vm = require('vm'), w = {}; w.window = w; vm.runInNewContext(read('answer-match.js'), w); const M = w.BUSTAN_ANS;
  for (const [a, b] of [['2.5 سم', '٢,٥ سم'], ['2٫5 سم', '٢,٥ سم'], ['١٬٥٠٠', '1500'], ['0,125', '1/8'], ['(3،5)', '(٣، ٥)']]) ok(M.match(a, b), a + ' = ' + b);
  for (const [a, b] of [['(3.5)', '(٣، ٥)'], ['3 سم', '٢,٥ سم'], ['1,500', '1500']]) ok(!M.match(a, b), a + ' ≠ ' + b); }
// 6) لا أعداد بفاصل آلاف «200,000» في نصوص العلوم العربية للرابع.
for (const f of ['g4/science/content.js', 'g4/science/qbank-ai.js']) ok(!/\d,\d{3}(?!\d)/.test(read(f).replace(/\],?\s*\d+,\s*\d+/g, '')), f + ': no comma thousands');
// 7) مدخلات المختبر: «،» أو المسافة تفصل القيم، والفاصلة داخل العدد كسر عشري.
for (const g of ['g4', 'g5', 'g7']) { const m = read(g + '/math/lab.js').match(/const NUMS=v=>\{[^\n]*?\};/); ok(m, g + ': lab NUMS'); const N = new Function(m[0] + 'return NUMS;')();
  ok(JSON.stringify(N('2,5، 3 4')) === '[2.5,3,4]' && JSON.stringify(N('4,7,3')) === '[4,7,3]' && JSON.stringify(N('٤، ٧')) === '[4,7]', g + ': lab parses ٢,٥ and lists'); }
console.log('decimal-comma: ' + n + ' checks passed');
