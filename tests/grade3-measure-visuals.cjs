'use strict';
// G3 math unit 10 (measurement): clocks with hands and colored minutes, a fenced pitch, and unit-square grids.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const c={window:{}};c.window.window=c.window;vm.createContext(c);
vm.runInContext(read('g3/math/content.js'),c);vm.runInContext(read('g3/math/content-p2.js'),c);
const step=(id,i)=>c.window.G3.units.flatMap(u=>u.les).find(l=>l.id===id).steps[i].b;
const count=(html,re)=>(html.match(re)||[]).length;
const described=(html,cls,n=1)=>assert.equal(count(html,new RegExp('<div class="'+cls+'" role="img" aria-label="[^"]{10,}">','g')),n,cls+' described');
// Minutes on the face (0–60, clockwise from 12) that a point (x, y) around the center points at.
const minuteOf=(x,y)=>Math.round(((Math.atan2(+x,-y)/(2*Math.PI))*60+60)%60*100)/100;
function clocks(html){return [...html.matchAll(/<figure class="g3-clock">(.*?)<\/figure>/g)].map(([,f])=>{
 const sec=f.match(/class="sec" d="M0 0L([-\d.]+) ([-\d.]+)A[^"]* ([-\d.]+) ([-\d.]+)Z"/);
 const hand=cls=>{const m=f.match(new RegExp('class="'+cls+'" x1="0" y1="0" x2="([-\\d.]+)" y2="([-\\d.]+)"'));return m&&minuteOf(m[1],m[2])};
 assert.equal(count(f,/<text /g),12,'twelve hour numbers');assert.equal(count(f,/class="tt"/g),12,'twelve hour marks');assert.ok(f.includes('pathLength="60"'),'sixty minute marks');
 return {sector:sec&&[minuteOf(sec[1],sec[2]),minuteOf(sec[3],sec[4])],hour:hand('hr'),minute:hand('mn'),cap:f.match(/<figcaption>(.*?)<\/figcaption>/)[1]}})}
// m39: a quarter, a third and a half of an hour; then 1:45 and 1:40 with the minutes left to two o'clock colored
const parts=step('m39',0);described(parts,'g3-clocks');
assert.deepEqual(clocks(parts),[
 {sector:[0,15],hour:null,minute:15,cap:'ربع ساعة<br>١٥ دقيقة'},
 {sector:[0,20],hour:null,minute:20,cap:'ثلث ساعة<br>٢٠ دقيقة'},
 {sector:[0,30],hour:null,minute:30,cap:'نصف ساعة<br>٣٠ دقيقة'}]);
const toTwo=step('m39',1);described(toTwo,'g3-clocks',2);
assert.deepEqual(clocks(toTwo),[
 {sector:[45,0],hour:8.75,minute:45,cap:'الثانية إلّا ربعًا'},
 {sector:[40,0],hour:8.33,minute:40,cap:'الثانية إلّا ثلثًا'}],'hour hand between 1 and 2, minute hand on 45 and 40');
assert.ok(toTwo.indexOf('1:45')<toTwo.indexOf('الثانية إلّا ربعًا')&&toTwo.indexOf('1:40')<toTwo.indexOf('الثانية إلّا ثلثًا'),'each clock follows its time');
// m41: a fenced pitch; a 3 by 2 rectangle with its perimeter and side lengths
const pitch=step('m41',0);described(pitch,'g3-measure');assert.ok(pitch.includes('class="fence"')&&pitch.includes('class="g3-key"'));
const rect=step('m41',1);described(rect,'g3-measure');
assert.equal(count(rect,/<rect class="off"/g),6,'six unit squares');assert.equal(count(rect,/<rect class="edge"/g),1,'perimeter drawn');
assert.deepEqual([...rect.matchAll(/<text class="len"[^>]*>([^<]+)<\/text>/g)].map(m=>m[1]),['٣','٢','٣','٢']);
// m42: a partly tiled 6 by 4 floor; 8 numbered unit squares
const floor=step('m42',0);described(floor,'g3-measure');
assert.equal(count(floor,/<rect class="on"/g),15);assert.equal(count(floor,/<rect class="off"/g),9);assert.ok(floor.includes('وحدة مربّعة'));
assert.ok(floor.includes('<i class="sq"></i>')&&!/class="tile"/.test(floor),'key square avoids the global .tile card style');
const eight=step('m42',1);described(eight,'g3-measure');
assert.deepEqual([...eight.matchAll(/<text x="[\d.]+" y="[\d.]+">([^<]+)<\/text>/g)].map(m=>m[1]),['١','٢','٣','٤','٥','٦','٧','٨']);
assert.ok(!eight.includes('style="display:grid'),'old inline grid replaced');
// numbering starts at the right, as Arabic is read
const xs=[...eight.matchAll(/<rect class="on" x="([\d.]+)"/g)].map(m=>+m[1]);assert.ok(xs[0]>xs[1]&&xs[1]>xs[2],'first squares from the right');
const css=read('g3/shared/g3.css');
for(const k of ['.g3-clock .sec','.g3-clock .t{','.g3-clock .hr','.g3-measure .fence','.g3-units .on','.g3-units .edge','.g3-key i.sq'])assert.ok(css.includes(k),'css: '+k);
console.log('PASS: grade 3 measurement visuals (6 steps)');
