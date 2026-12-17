'use strict';
// R5 P0-1 and P1-2, client side: the ui7 apps write what the server merge needs to respect deliberate removals.
// - g6/g8 math: every review change stamps the entry's t; a finished review is recorded in S.rgone[id].
// - g6/g8 English: a mistake corrected in review mode is recorded in S.wfix["unit|skill"].
// - g6/g8 math: only «مسح تقدّم الطالب» writes a new S.epoch (the server replaces instead of merging). Restoring a backup keeps the
//   largest epoch the device or the file already had, so the server merges it and never wipes newer progress (R7 N1).
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++},eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const fn=(src,name)=>{const i=src.indexOf('function '+name+'(');assert.ok(i>=0,name+' exists');const j=src.indexOf('\n',i);return src.slice(i,j)};
for(const g of ['g6','g8']){
 const src=fs.readFileSync(path.join(root,g,'math/app.js'),'utf8');
 const c={S:{review:{},reviewed:0},BOXD:[0,1,3,7,14],FX:{toast(){}},I:()=>'',esc:x=>x,short:x=>x,title:x=>x,window:{hasGen:()=>true},Date,JSON,Object,Array};
 vm.createContext(c);vm.runInContext(fn(src,'addReview')+'\n'+fn(src,'reviewResult')+'\n'+fn(src,'carryEpoch'),c);
 const t0=Date.now();
 c.addReview('P01');ok(c.S.review.P01.t>=t0,g+' math: addReview stamps t');
 c.S.review.P01.box=3;c.S.review.P01.t=1;c.reviewResult('P01',false);
 ok(c.S.review.P01.box===0&&c.S.review.P01.t>=t0,g+' math: a wrong review answer resets the box and stamps t');
 c.S.review.P01.box=4;c.reviewResult('P01',true);
 ok(!c.S.review.P01&&c.S.rgone&&c.S.rgone.P01>=t0,g+' math: a finished review is deleted and recorded in rgone');
 ok(/S=fresh\(\);S\.name=nm;S\.epoch=Date\.now\(\);/.test(src),g+' math: the reset writes a new epoch');
 ok(/carryEpoch\(d,P\);try\{await P\.restore\(d\)\}/.test(src),g+' math: restoring a backup carries the known epoch');
 ok(!/stampEpoch/.test(src),g+' math: nothing stamps a new epoch on restore any more');
 eq((src.match(/epoch=Date\.now\(\)/g)||[]).length,1,g+' math: the reset is the only place that writes a new epoch');
 ok(/\{const e=Math\.max\(\+S\.epoch\|\|0,\+\(d\.progress\|\|d\)\.epoch\|\|0\);S=d\.progress\|\|d;if\(e>0\)S\.epoch=e;else delete S\.epoch\}/.test(src),g+' math: restoring an old single-student file keeps the known epoch');
 // a backup file made before weeks of play, restored on a device that knows no reset: no epoch, so the server merges it
 const local={p1:{abboud_math_v1:{points:900}},p2:{abboud_math_v1:{points:5,epoch:1700000000000}},p3:{bustan_g6_math_v1:{points:1,epoch:1600000000000}}};
 const P={dataOf:(id,k)=>local[id]&&local[id][k]?JSON.parse(JSON.stringify(local[id][k])):null};
 const d={data:{p1:{abboud_math_v1:'{"points":3}',bustan_g6_math_v1:'{"points":4,"epoch":1650000000000}',bustan_last:'{"x":1}'},
  p2:{abboud_math_v1:'{"points":2,"epoch":1650000000000}'},p3:{bustan_g6_math_v1:'{"points":7,"epoch":1690000000000}'},p9:{abboud_math_v1:'{"points":1}'}}};
 c.carryEpoch(d,P);const E=(id,k)=>JSON.parse(d.data[id][k]).epoch;
 ok(!('epoch' in JSON.parse(d.data.p1.abboud_math_v1))&&!('epoch' in JSON.parse(d.data.p9.abboud_math_v1)),g+' math: no reset known anywhere: no epoch (merged by the server)');
 eq(E('p2','abboud_math_v1'),1700000000000,g+' math: a reset this device already pulled is kept, so restoring after a mistaken «مسح» merges');
 eq([E('p1','bustan_g6_math_v1'),E('p3','bustan_g6_math_v1')],[1650000000000,1690000000000],g+' math: the file\'s own older or newer epoch is kept, never Date.now()');
 ok(Object.values(d.data).every(x=>Object.values(x).every(v=>!(JSON.parse(v).epoch>=t0))),g+' math: no epoch from now');
 eq(d.data.p1.bustan_last,'{"x":1}',g+' math: other keys untouched');
 ok(!/function fresh\(\)\{[^\n]*epoch/.test(src),g+' math: a new blob has no epoch (a first sync of two devices must still merge)');
 const en=fs.readFileSync(path.join(root,g,'english/app.js'),'utf8');
 ok(/if\(s\.mode==='review'&&w>=0\)\{S\.wrong\.splice\(w,1\);\(S\.wfix\|\|\(S\.wfix=\{\}\)\)\[q\.u\+'\|'\+q\.skill\]=Date\.now\(\)\}/.test(en),g+' english: a corrected mistake is recorded in wfix');
}
console.log('ui7-merge-markers: '+checks+' checks passed');
