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
 ok(app.includes("else if(useH){S.hearts=Math.max(0,hearts()-1);S.hLost=Date.now()"),f+': a wrong quiz answer still costs a heart');
 ok(/ok%3===0&&hearts\(\)<5\)\{S\.hearts\+\+;FX\.toast\([\s\S]{0,40}استعدت قلبًا'\)/.test(app),f+': three right practice answers give a heart back');
 ok(/hearts\(\)<5\)S\.hearts\+\+/.test(app)||/S\.hearts=Math\.min\(5,(?:hearts\(\)|S\.hearts)\+1\)/.test(app)||/S\.hearts\+\+/.test(between(app,'// ---------- مراجعة الأخطاء','V.daily=')),f+': mistake review gives hearts back');
 ok(app.includes('S.hearts=S.hearts==null?5:+S.hearts'),f+': old and new saved data load the same way (five hearts when missing)');

 const hearts=app.split('\n').find(l=>l.startsWith('function hearts(){'));ok(hearts,f+' hearts()');
 const ltop=app.split('\n').find(l=>l.startsWith('const ltop='));
 const quiz=between(app,'// عند نفاد','// ---------- مراجعة الأخطاء'),daily=between(app,'V.daily=','// ---------- المختبر');
 let now=Date.parse('2026-12-01T08:00:00Z');const timers=[],runs=[];
 const c={Math,console,Date:class extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}},
  V:{},UNITS:{},S:{hearts:0,hLost:now,dch:null,quizzes:[]},I:(n)=>'['+n+']',FX:{MASCOT:()=>'',mega(){}},$:()=>({innerHTML:''}),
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
}
// grades 3 and 6/8 Arabic and science: hearts reset each day and never gate a quiz
for(const f of ['g3/shared/core.js','g6/arabic/core.js','g8/arabic/core.js','g6/science/core.js','g8/science/core.js']){const s=read(f);
 ok(/if\(S\.hday!==today\(\)\)\{S\.hearts=5;/.test(s),f+': hearts refill daily');
 ok(!/(?:S\.hearts|hearts)\s*(?:<=\s*0|<\s*1|===\s*0)/.test(s),f+': no zero-hearts gate');}
// English has no hearts at all
for(const f of ['g6/english/app.js','g8/english/app.js'])ok(!/hearts/.test(read(f)),f+': no hearts');
console.log(`hearts-never-block: ${checks} checks passed`);
