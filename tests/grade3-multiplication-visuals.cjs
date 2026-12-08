'use strict';
// G3 math unit 7 (multiplication facts): every "equal groups" step draws the groups it describes,
// with a running total under each group and a screen-reader description.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const c={window:{}};c.window.window=c.window;vm.createContext(c);
vm.runInContext(read('g3/math/content.js'),c);vm.runInContext(read('g3/math/content-p2.js'),c);
const lesson=id=>c.window.G3.units.flatMap(u=>u.les).find(l=>l.id===id);
const count=(html,re)=>(html.match(re)||[]).length;
function checkGroups(html,n,k){
 const box=html.match(/<div class="g3-grp[^"]*"[^>]*role="img" aria-label="([^"]+)">/);
 assert.ok(box,'group drawing present');assert.ok(box[1].length>5,'drawing has a description');
 assert.equal(count(html,/class="g3-grp-box/g),n,'one card per group');
 assert.equal(count(html,/<i><\/i>/g),n*k,'one dot per item');
 const totals=[...html.matchAll(/<\/div><b>([^<]+)<\/b>/g)].map(m=>m[1]);
 assert.deepEqual(totals,Array.from({length:n},(_,i)=>AR((i+1)*k)),'running totals under the groups');
}
for(const [id,n]of [['m22',3],['m23',4],['m24',5],['m26',6],['m27',7],['m28',8],['m29',9]])checkGroups(lesson(id).steps[0].b,4,n);
checkGroups(lesson('m21').steps[0].b,5,2);assert.ok(lesson('m21').steps[0].b.includes('g3-grp eye'));
checkGroups(lesson('m21').steps[1].b,6,2);
checkGroups(lesson('m25').steps[0].b,5,1);checkGroups(lesson('m25').steps[1].b,3,0);
assert.ok(lesson('m25').steps[1].b.includes('g3-grp-box empty'),'zero groups are drawn empty');
const swap=lesson('m25').steps[2].b;
assert.equal(count(swap,/class="g3-arr"/g),2,'both orders drawn');assert.equal(count(swap,/class="g3-arr-row"/g),7,'3 rows + 4 rows');
assert.equal(count(swap,/<i><\/i>/g),24);assert.ok(swap.includes('٣ × ٤ = ١٢')&&swap.includes('٤ × ٣ = ١٢'));
const hotel=lesson('m30').steps[0].b;
assert.equal(count(hotel,/class="g3-arr-row"/g),5,'five floors');assert.equal(count(hotel,/<i><\/i>/g),50,'ten rooms each');
assert.deepEqual([...hotel.matchAll(/<b>([^<]+)<\/b>/g)].map(m=>m[1]),['١٠','٢٠','٣٠','٤٠','٥٠']);
// styles exist and the math page loads the versions its service worker caches
const css=read('g3/shared/g3.css');for(const k of ['.g3-grp{','.g3-grp-box{','.g3-grp-box.empty','.g3-arr-row i','.g3-arr.totals .g3-arr-rows','prefers-reduced-motion'])assert.ok(css.includes(k),'css: '+k);
const html=read('g3/math/index.html'),sw=read('g3/math/sw.js');
for(const f of ['content-p2.js','g3.css']){const v=html.match(new RegExp(f.replace('.','\\.')+'\\?v=([a-z0-9]+)'))[1];assert.ok(sw.includes(f+'?v='+v),f+' version matches sw.js')}
console.log('PASS: grade 3 multiplication visuals (13 steps)');
