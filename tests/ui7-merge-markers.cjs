'use strict';
// R5 P0-1 and P1-2, client side: the ui7 apps write what the server merge needs to respect deliberate removals.
// - g6/g8 math: every review change stamps the entry's t; a finished review is recorded in S.rgone[id].
// - g6/g8 English: a mistake corrected in review mode is recorded in S.wfix["unit|skill"].
// - g6/g8 math: «مسح تقدّم الطالب» and restoring a backup write a new S.epoch, so the server replaces instead of merging.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++};
const fn=(src,name)=>{const i=src.indexOf('function '+name+'(');assert.ok(i>=0,name+' exists');const j=src.indexOf('\n',i);return src.slice(i,j)};
for(const g of ['g6','g8']){
 const src=fs.readFileSync(path.join(root,g,'math/app.js'),'utf8');
 const c={S:{review:{},reviewed:0},BOXD:[0,1,3,7,14],FX:{toast(){}},I:()=>'',esc:x=>x,short:x=>x,title:x=>x,window:{hasGen:()=>true},Date,JSON,Object,Array};
 vm.createContext(c);vm.runInContext(fn(src,'addReview')+'\n'+fn(src,'reviewResult')+'\n'+fn(src,'stampEpoch'),c);
 const t0=Date.now();
 c.addReview('P01');ok(c.S.review.P01.t>=t0,g+' math: addReview stamps t');
 c.S.review.P01.box=3;c.S.review.P01.t=1;c.reviewResult('P01',false);
 ok(c.S.review.P01.box===0&&c.S.review.P01.t>=t0,g+' math: a wrong review answer resets the box and stamps t');
 c.S.review.P01.box=4;c.reviewResult('P01',true);
 ok(!c.S.review.P01&&c.S.rgone&&c.S.rgone.P01>=t0,g+' math: a finished review is deleted and recorded in rgone');
 ok(/S=fresh\(\);S\.name=nm;S\.epoch=Date\.now\(\);/.test(src),g+' math: the reset writes a new epoch');
 ok(/stampEpoch\(d\);try\{await P\.restore\(d\)\}/.test(src),g+' math: restoring a backup writes a new epoch');
 ok(/S=d\.progress\|\|d;S\.epoch=Date\.now\(\);/.test(src),g+' math: restoring an old single-student file writes a new epoch');
 const d={data:{p1:{abboud_math_v1:'{"points":3}',bustan_g6_math_v1:'{"points":4}',bustan_last:'{"x":1}'}}};c.stampEpoch(d);
 ok(JSON.parse(d.data.p1.abboud_math_v1).epoch>=t0&&JSON.parse(d.data.p1.bustan_g6_math_v1).epoch>=t0&&d.data.p1.bustan_last==='{"x":1}',g+' math: stampEpoch marks only the ui7 math blobs');
 ok(!/function fresh\(\)\{[^\n]*epoch/.test(src),g+' math: a new blob has no epoch (a first sync of two devices must still merge)');
 const en=fs.readFileSync(path.join(root,g,'english/app.js'),'utf8');
 ok(/if\(s\.mode==='review'&&w>=0\)\{S\.wrong\.splice\(w,1\);\(S\.wfix\|\|\(S\.wfix=\{\}\)\)\[q\.u\+'\|'\+q\.skill\]=Date\.now\(\)\}/.test(en),g+' english: a corrected mistake is recorded in wfix');
}
console.log('ui7-merge-markers: '+checks+' checks passed');
