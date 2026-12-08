'use strict';
// G3 math unit 8 (division): sharing, grouping and dividing by 10 each draw the objects they describe.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const c={window:{}};c.window.window=c.window;vm.createContext(c);
vm.runInContext(read('g3/math/content.js'),c);vm.runInContext(read('g3/math/content-p2.js'),c);
const lesson=id=>c.window.G3.units.flatMap(u=>u.les).find(l=>l.id===id);
const count=(html,re)=>(html.match(re)||[]).length;
// Split a step into its group drawings and check each: cards, dots, captions, description.
function drawings(html){return html.split(/(?=<div class="g3-grp[ "])/).filter(x=>x.startsWith('<div class="g3-grp'))}
function checkGroups(html,kind,n,k,caps){
 const head=html.match(/^<div class="g3-grp ([a-z]+)"[^>]*role="img" aria-label="([^"]+)">/);
 assert.ok(head,'group drawing with a description');assert.equal(head[1],kind);assert.ok(head[2].includes(AR(n*k)),'description gives the total');
 assert.equal(count(html,/class="g3-grp-box/g),n,'one card per group');
 assert.equal(count(html,/<i><\/i>/g),n*k,'one item per object');
 assert.deepEqual([...html.matchAll(/<\/div><b>([^<]+)<\/b>/g)].map(m=>m[1]),caps||Array.from({length:n},(_,i)=>AR((i+1)*k)));
}
// m31: 12 falafel shared by three children, then multiplication/division arrays
const share=drawings(lesson('m31').steps[0].b);assert.equal(share.length,1);
checkGroups(share[0],'falafel',3,4,['أحمد','عليّ','آلاء']);
const pair=lesson('m31').steps[1].b;
assert.equal(count(pair,/class="g3-arr"/g),2);assert.equal(count(pair,/class="g3-arr-row"/g),9,'5 rows + 4 rows');
assert.equal(count(pair,/<i><\/i>/g),22,'10 + 12 squares');assert.ok(pair.includes('١٠ ÷ ٢ = ٥')&&pair.includes('١٢ ÷ ٤ = ٣'));
// m32: 36 plates, 4 per table; then the named parts of 54 ÷ 6 = 9
const tables=drawings(lesson('m32').steps[0].b);assert.equal(tables.length,1);checkGroups(tables[0],'plate',9,4);
assert.ok(tables[0].includes('--n:5;'),'nine tables sit 5 + 4 on a wide screen');
const parts=lesson('m32').steps[1].b;
assert.deepEqual([...parts.matchAll(/<span class="[abq]"><b>([^<]+)<\/b><small dir="rtl">([^<]+)<\/small>/g)].map(m=>m[1]+' '+m[2]),
 ['٥٤ المقسوم','٦ المقسوم عليه','٩ ناتج القسمة']);
assert.ok(/class="g3-div-parts" dir="ltr" role="img" aria-label="[^"]+"/.test(parts));
// m33: the same 40 biscuits in boxes of 5 and boxes of 10
const boxes=drawings(lesson('m33').steps[0].b);assert.equal(boxes.length,2);
checkGroups(boxes[0],'biscuit',8,5);checkGroups(boxes[1],'biscuit',4,10);
// unchanged: multiplication cards up to 6 keep one row per group count
assert.ok(lesson('m24').steps[0].b.includes('--n:4;'));
const css=read('g3/shared/g3.css');
for(const k of ['.g3-grp.falafel i','.g3-grp.plate i','.g3-grp.biscuit i','.g3-div-parts{','.g3-div-parts>.q b'])assert.ok(css.includes(k),'css: '+k);
console.log('PASS: grade 3 division visuals (5 steps)');
