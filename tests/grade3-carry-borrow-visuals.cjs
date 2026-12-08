'use strict';
// G3 math units 2 and 6: addition and subtraction laid out in place-value columns, with carries and borrows
// written small above their place and the borrowed-from digit struck through, matching each step's text.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const c={window:{}};c.window.window=c.window;vm.createContext(c);
vm.runInContext(read('g3/math/content.js'),c);vm.runInContext(read('g3/math/content-p2.js'),c);
const lesson=id=>c.window.G3.units.flatMap(u=>u.les).find(l=>l.id===id);
const AR=s=>String(s).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
// Read one drawing back as rows of cells, thousands first; struck digits are marked ~.
function read2(html){const m=html.match(/<div class="g3-col" dir="ltr" role="img" aria-label="([^"]+)">(.*?)<\/div>/);assert.ok(m,'column drawing present');
 const rows={};for(const [,k,cells]of m[2].matchAll(/<tr class="(\w+)">(.*?)<\/tr>/g))rows[k]=[...cells.matchAll(/<t[dh][^>]*>(.*?)<\/t[dh]>/g)].map(x=>x[1].replace(/<s>(.*?)<\/s>/,'~$1')).slice(1);
 rows.label=m[1];rows.hl=[...new Set([...m[2].matchAll(/<td class="p(\d) hl/g)].map(x=>+x[1]))];return rows}
const S=t=>t.split(' ').map(x=>x==='.'?'':AR(x).replace(/^٠~$/,'~٠'));
const D=html=>read2(html);
// m6: 1458 + 2375, the ones first (carry 1 to the tens), then all of it
let r=D(lesson('m6').steps[0].b);
assert.deepEqual(r.pl,['آلاف','مئات','عشرات','آحاد']);
assert.deepEqual(r.up,S('. . 1 .'));assert.deepEqual(r.a,S('1 4 5 8'));assert.deepEqual(r.b,S('2 3 7 5'));assert.deepEqual(r.r,S('. . . 3'));
assert.deepEqual(r.hl,[0],'the ones column is the one just worked');assert.ok(r.label.includes('نحمل ١ إلى العشرات'));
r=D(lesson('m6').steps[1].b);assert.deepEqual(r.up,S('. 1 1 .'));assert.deepEqual(r.r,S('3 8 3 3'));assert.deepEqual(r.hl,[]);
// m7: no borrowing, and the check by addition
r=D(lesson('m7').steps[0].b);assert.deepEqual(r.up,S('. . . .'));assert.deepEqual(r.r,S('3 4 4 5'));
r=D(lesson('m7').steps[1].b);assert.deepEqual(r.a,S('3 4 4 5'));assert.deepEqual(r.r,S('5 8 7 6'));
// m8: 4352 − 1728 — ones become 12 and tens 4 (as the text says), then hundreds 13 and thousands 3
r=D(lesson('m8').steps[0].b);assert.deepEqual(r.up,['','','٤','١٢']);assert.deepEqual(r.a,['٤','٣','~٥','~٢']);assert.deepEqual(r.r,S('. . . 4'));
assert.ok(r.label.includes('نستلف من العشرات'));
r=D(lesson('m8').steps[1].b);assert.deepEqual(r.up,['٣','١٣','٤','١٢']);assert.deepEqual(r.a,['~٤','~٣','~٥','~٢']);assert.deepEqual(r.r,S('2 6 2 4'));
// m20: 3875 − 1397 and 7904 − 2758 (borrowing across a zero)
r=D(lesson('m20').steps[0].b);assert.deepEqual(r.up,['','٧','١٦','١٥']);assert.deepEqual(r.r,S('2 4 7 8'));
r=D(lesson('m20').steps[1].b);assert.deepEqual(r.up,['','٨','٩','١٤']);assert.deepEqual(r.a,['٧','~٩','~٠','~٤']);assert.deepEqual(r.r,S('5 1 4 6'));
// the helper itself: chains of zeros and a carry into a new place
const g=c.window.g3Column;
r=D(g(5000,1250,'−'));assert.deepEqual(r.up,['٤','٩','١٠','']);assert.deepEqual(r.r,S('3 7 5 0'));
r=D(g(9876,345,'+'));assert.deepEqual(r.pl.length,5);assert.deepEqual(r.r,S('1 0 2 2 1'));
// every result agrees with the arithmetic it draws
for(const [id,i,a,b,op]of [['m6',1,1458,2375,'+'],['m7',0,5876,2431,'−'],['m8',1,4352,1728,'−'],['m20',0,3875,1397,'−'],['m20',1,7904,2758,'−']])
 assert.equal(D(lesson(id).steps[i].b).r.join(''),AR(op==='+'?a+b:a-b),id+' result');
// narration ids unchanged: the drawings were added beside the narrated text, not into it
assert.deepEqual(['m6','m7','m8'].flatMap(id=>lesson(id).steps.map(s=>s.say)),['m6s1','m6s2','m7s1','m7s2','m8s1','m8s2']);
const css=read('g3/shared/g3.css');
for(const k of ['.g3-col{','.g3-col tr.up td','.g3-col tr.a s','.g3-col td.hl','.g3-col .p3'])assert.ok(css.includes(k),'css: '+k);
console.log('PASS: grade 3 carrying and borrowing visuals (8 steps)');
