'use strict';
// What a child sees is what was earned: the header badge is painted once the journal exists; «أنهيت هذا القسم» in grade 6/8 Arabic
// pays once and is not a full score; the math result screen shows the mastery bonus; an English day counts from the first answer,
// not from opening the page; and the child's page counts grade 3 lessons with the subject's own rule.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++};
/** Text of one source line that contains `a`, from `a` to `b` included. */
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,'source changed: '+a.slice(0,60));return s.slice(i,j+b.length)};
(async()=>{
 // F2: the ready event reaches the badge after window.JOURNAL is set (shell.js reads it inside the listener).
 {const seen=[],map=new Map(),c={console,Date,Math,JSON,Promise,Uint8Array,Map,Set,setTimeout,clearTimeout,localStorage:{getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)},location:{pathname:'/',hash:''},document:{addEventListener(){}},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o.detail}},addEventListener(){}};
  c.window=c;c.dispatchEvent=e=>seen.push([e.type,JSON.stringify(e.detail),!!c.JOURNAL]);vm.createContext(c);vm.runInContext(read('learner.js'),c);vm.runInContext(read('journal.js'),c);await Promise.resolve();await new Promise(r=>setTimeout(r,5));
  eq(seen.filter(x=>x[1]==='{"ready":true}'),[['bustan:journal','{"ready":true}',true]],'ready is announced once, with the journal already there')}

 for(const g of ['g6','g8']){
  // C20
  const ar=read(g+'/arabic/ar.js'),line=cut(ar,"const mk=A.$('#mark')","location.hash=nx?'#/u/'+id+'/'+nx:'#/home'}"),limit=cut(ar,'const DONE_UNSCORED=70',';');
  const S={done:{},xp:0},b={};let saved=0;const run=vm.runInNewContext('(function(A,S,id,k,ks,location){'+limit+line+'})');
  const press=()=>{run({$:()=>b,addXP:n=>{S.xp+=n},save(){saved++},checkAch(){}},S,'P1U1','khatt',['khatt'],{});b.onclick()};
  press();press();press();eq([S.xp,S.done['P1U1:khatt']],[15,70],g+' arabic: 15 points once, finished but not a full score');
  S.done['P1U1:khatt']=100;press();eq([S.xp,S.done['P1U1:khatt']],[15,100],g+' arabic: a mark saved before this version stays');ok(saved>=1);
  // C21
  const m=read(g+'/math/app.js'),bonus=cut(m,g==='g6'?"if(pct>=80&&was!=='mastered'){":"if(mastered&&was!=='mastered'){",'}');
  const bonusRun=vm.runInNewContext('(function(S,addPts,pct,mastered,was,xp){'+bonus+';return xp})'),P={points:100},add=n=>{P.points+=n};
  eq([bonusRun(P,add,90,true,'learning',120),P.points],[170,150],g+' math: the result screen counts the 50 bonus');eq(bonusRun(P,add,90,true,'mastered',120),120);eq(bonusRun(P,add,50,false,'weak',30),30);
  ok(/quizRun\(\$\('#qbox'\),\$\('#qpr'\),gens,N,\(score,xp,tm\)=>/.test(m),g+' math: xp is the callback argument the result screen shows');
  // C27
  const en=read(g+'/english/app.js'),sec=read(g+'/english/sections.js'),code=cut(en,'function day(){','S.lastDay=d;save();hdr()}')+'\n'+cut(en,'const streakNow=','};')+'\n'+cut(en,'const addSkill=','};');
  const iso=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10),E={skills:{},streak:4,lastDay:iso(1)};
  const api=vm.runInNewContext('(function(S,today,save,hdr){'+code+';return{day,streakNow,addSkill}})',{Date})(E,()=>iso(0),()=>{},()=>{});
  eq([api.streakNow(),E.streak],[4,4],'yesterday\'s streak is still shown');api.addSkill('listen',false);eq([E.streak,E.lastDay],[5,iso(0)],'the first answer counts the day');api.addSkill('listen',true);eq(E.streak,5);
  E.lastDay=iso(3);eq([api.streakNow(),E.streak],[0,5],'a broken streak is shown as 0');api.addSkill('listen',true);eq(E.streak,1);
  ok(!/function home(?:Legacy)?\(\)\{(?:C\.)?day\(\)/.test(en+sec),g+' english: opening the home page counts nothing');ok(sec.includes('const xp=n=>{C.day();'),'points outside a quiz count the day too');}

 // A27: grade 3 — the child's page (learner.js) and the subject (g3/shared/loop.js) agree, old 70% mastery included.
 {const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('g3/shared/loop.js'),ctx);const L=require(path.join(root,'learner.js')),idx={'g3-math':{g:3,s:'math',p:'g3/math/',f:'g3',k:'x',l:[['m1','أ',0],['m2','ب',0],['m3','ج',0],['m4','د',0]]}};
  for(const S of [{ll:5,done:{m1:80,m2:75,m3:69}},{ll:5,done:{m1:80,m2:75},seen:{'ms:m2':1}},{done:{m1:80,m2:75,m3:69}},{ll:5,done:{}},{}])
   eq(L.summarize('g3-math',S,idx).done,ctx.G3LOOP.mastered?['m1','m2','m3','m4'].filter(k=>ctx.G3LOOP.mastered(S,k)).length:-1,'same count for '+JSON.stringify(S))}
 // and the parent report merges the same split lessons as learner-index.js
 {const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('learner-index.js'),ctx);const php=read('backend/app/Support/Ar.php').match(/MERGED_LESSONS = \[(.*)\];/)[1],want={};
  for(const d of Object.values(ctx.BUSTAN_LESSONS.subjects))for(const [into,olds] of Object.entries(d.m||{}))olds.forEach(o=>(want[d.k]||(want[d.k]={}))[o]=into);
  eq(JSON.parse(('{'+php+'}').replace(/=> \[/g,': {').replace(/\]/g,'}').replace(/=>/g,':').replace(/'/g,'"')),want,'Ar::MERGED_LESSONS follows learner-index.js')}
 console.log('PASS: progress-honest-points '+checks+' checks');
})().catch(e=>{console.error(e);process.exitCode=1});
