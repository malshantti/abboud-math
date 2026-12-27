'use strict';
// Hearts never block learning (grades 3, 6 and 8): with zero hearts the quiz and the daily challenge still open.
// Hearts stay as encouragement: still shown, still lost on a wrong quiz answer, still refilled by practice,
// mistake review and time. Saved progress keeps the same fields. No browser or student storage needed.
// Run: node tests/hearts-never-block.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++};
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,'slice '+a);return s.slice(i,j)};

for(const f of ['g6/math/app.js','g8/math/app.js']){const app=read(f);
 ok(!/noHearts/.test(app),f+': no "out of hearts" wall');
 ok(!/hearts\(\)\s*<=\s*0\)\s*return/.test(app),f+': no view returns early on zero hearts');
 // the rules that keep hearts meaningful are unchanged
 ok(app.includes("else if(useH){const h=hearts();if(h>0){S.hearts=h-1;S.hLost=Date.now()}"),f+': a wrong quiz answer still costs a heart, and only then restarts the refill clock');
 ok(app.includes("done(state==='ok'&&firstTry,usedHint,b)")&&/if\(sel<0\)return;const c=s\.choices\[sel\];cs\.forEach\(x=>x\.disabled=true\)/.test(app),f+': a quiz item counts as correct only on the first try (choices lock after the first check)');
 ok(/ok%3===0&&hearts\(\)<5\)\{S\.hearts\+\+;FX\.toast\([\s\S]{0,40}استعدت قلبًا'\)/.test(app),f+': three right practice answers give a heart back');
 ok(/hearts\(\)<5\)S\.hearts\+\+/.test(app)||/S\.hearts=Math\.min\(5,(?:hearts\(\)|S\.hearts)\+1\)/.test(app)||/S\.hearts\+\+/.test(between(app,'// ---------- مراجعة الأخطاء','V.daily=')),f+': mistake review gives hearts back');
 ok(app.includes('S.hearts=S.hearts==null?5:+S.hearts'),f+': old and new saved data load the same way (five hearts when missing)');

 const hearts=app.split('\n').find(l=>l.startsWith('function hearts(){'));ok(hearts,f+' hearts()');
 const ltop=app.split('\n').find(l=>l.startsWith('const ltop='));
 const quiz=between(app,'// عند نفاد','// ---------- مراجعة الأخطاء'),daily=between(app,'V.daily=','// ---------- المختبر');
 let now=Date.parse('2026-12-01T08:00:00Z');const timers=[],runs=[];
 const c={Math,console,Date:class extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}},
  V:{},UNITS:{},gone:()=>false,S:{hearts:0,hLost:now,dch:null,quizzes:[]},I:(n)=>'['+n+']',FX:{MASCOT:()=>'',mega(){}},$:()=>({innerHTML:''}),
  setTimeout:fn=>timers.push(fn),quizRun:(box,pr,gens,N,end,mode,useH)=>{runs.push({gens,N,useH});return{}},sk:()=>({}),
  today:()=>'2026-12-01',ALLSK:['P01'],window:{hasGen:()=>true,mathTargetsMet:()=>true},esc:s=>s,save(){},addPts(){},checkAch(){},showDone(){}};
 vm.createContext(c);vm.runInContext(hearts+'\n'+ltop+'\n'+quiz+'\n'+daily,c,{filename:f});
 // zero hearts: quiz opens with a gentle note
 let h=c.V.quiz('P01');ok(h.includes('id="qbox"'),f+': quiz opens with zero hearts');ok(h.includes('hearts-note')&&h.includes('نفدت قلوبك الآن، ويمكنك أن تكمل'),f+': kind note at zero hearts');
 ok(/role="note"/.test(h),f+': note is announced as a note');
 timers.splice(0).forEach(t=>t());ok(runs.length===1&&runs[0].N===8,f+': quiz really starts');
 h=c.V.daily();ok(h.includes('id="dbox"')&&h.includes('hearts-note'),f+': daily challenge opens with zero hearts');
 timers.splice(0).forEach(t=>t());ok(runs.length===2&&runs[1].N===5&&runs[1].useH===true,f+': daily challenge runs and still uses hearts');
 ok(h.includes('data-confirm=""'),f+': daily exit asks before leaving half-way');
 // hearts left: no note, the counter is still shown
 c.S.hearts=3;h=c.V.quiz('P01');ok(!h.includes('hearts-note')&&/\[heart\] 3/.test(h),f+': hearts shown, no note when some are left');
 // time refill is unchanged: one heart per 20 minutes, never above five
 c.S.hearts=0;c.S.hLost=now-41*60e3;ok(vm.runInContext('hearts()',c)===2,f+': two hearts back after 41 minutes');
 c.S.hearts=4;c.S.hLost=now-120*60e3;ok(vm.runInContext('hearts()',c)===5,f+': never more than five');
 // already done today: the "come back tomorrow" card, not a block
 c.S.dch={date:'2026-12-01',done:true,score:4};c.S.hearts=0;ok(/أنجزت تحدي اليوم/.test(c.V.daily()),f+': finished challenge shows its result');

 // the real quizRun with a scripted renderItem: what a wrong answer does to hearts and the refill clock, and mastery at zero hearts
 const run=between(app,'function quizRun(','// عند نفاد');let script=[],saves=0;const lh={innerHTML:''},box={innerHTML:''};
 const q={Math,console,Date:c.Date,V:{},UNITS:{},gone:()=>false,S:{hearts:0,hLost:0,skills:{},quizzes:[],points:0},I:n=>'['+n+']',FX:{MASCOT:()=>'',mega(){},toast(){}},
  $:s=>s==='#lh'?lh:box,setTimeout:fn=>fn(),sk:id=>q.S.skills[id]||(q.S.skills[id]={status:'untested',att:0,cor:0,best:null}),
  renderItem:(el,id,item,mode,done)=>done(script.shift(),false,null),setBar(){},mmss:()=>'0:00',addPts(n){q.S.points+=n},countCorrect(){},save(){saves++},checkAch(){},showDone(){},
  window:{genFor:()=>({steps:[{}],targets:[]}),hasGen:()=>true,mathTargetsMet:()=>true},esc:s=>s,today:()=>'2026-12-01',ALLSK:['P01']};
 vm.createContext(q);vm.runInContext(hearts+'\n'+ltop+'\n'+run+'\n'+quiz,q,{filename:f+' (quizRun)'});
 // zero hearts, refill clock started 15 minutes ago: wrong answers keep hearts at 0 and do not restart the clock
 q.S.hearts=0;const started=now-15*60e3;q.S.hLost=started;script=[false,false,false,true,true,true,true,true];q.V.quiz('P01');
 ok(q.S.hearts===0&&q.S.hLost===started,f+': wrong answers at zero hearts leave the 20-minute refill clock running');
 ok(q.S.skills.P01.status==='learning',f+': 5 of 8 at zero hearts is "learning", as with hearts');
 now+=5*60e3;ok(vm.runInContext('hearts()',q)===1,f+': so a heart still comes back 20 minutes after the last one was lost');
 // with hearts left a wrong answer still costs one and restarts the clock, as before
 q.S.hearts=3;q.S.hLost=now-60e3;script=[false,true,true,true,true,true,true,true];q.V.quiz('P02');ok(q.S.hearts===2&&q.S.hLost===now,f+': with hearts left a wrong answer costs one and restarts the clock');
 // mastery at zero hearts: allowed (hearts never gate learning); it needs 80% first-try answers like any quiz
 q.S.hearts=0;q.S.hLost=now;script=[true,true,true,true,true,true,true,false];q.V.quiz('P03');
 ok(q.S.skills.P03.status==='mastered'&&q.S.hearts===0,f+': 7 of 8 first-try answers at zero hearts masters the skill');
 script=[true,true,true,true,true,true,false,false];q.V.quiz('P05');ok(q.S.skills.P05.status==='learning',f+': 6 of 8 at zero hearts does not');
 ok(q.S.quizzes.length===4&&saves>=32,f+': every answer and every result is saved');
}
// grades 3 and 6/8 Arabic and science: hearts reset each day and never gate a quiz
for(const f of ['g3/shared/core.js','g6/arabic/core.js','g8/arabic/core.js','g6/science/core.js','g8/science/core.js']){const s=read(f);
 ok(/if\(S\.hday!==today\(\)\)\{S\.hearts=5;/.test(s),f+': hearts refill daily');
 ok(!/(?:S\.hearts|hearts)\s*(?:<=\s*0|<\s*1|===\s*0)/.test(s),f+': no zero-hearts gate');}
// English has no hearts at all
for(const f of ['g6/english/app.js','g8/english/app.js'])ok(!/hearts/.test(read(f)),f+': no hearts');
console.log(`hearts-never-block: ${checks} checks passed`);
