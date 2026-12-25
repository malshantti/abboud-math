'use strict';
// حلقة التعلّم للصفّ الثالث (ll3): g3/shared/loop.js ودمجها في core.js وg3.js.
// القسم ١: دوالّ نقيّة بلا DOM (تعمل دائمًا). القسم ٢: قيادة كلّ دروس الصفّ الثالث في jsdom بخطأ في كلّ سؤال،
// إن وُجد jsdom (NODE_PATH، ولا يُضاف إلى المستودع)؛ وإلّا يُطبع SKIPPED، أو يفشل إن طُلب G3LL_REQUIRE_DOM=1.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const SUBJECTS=['math','arabic','english','science'];
let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m)},J=x=>x===undefined?x:JSON.parse(JSON.stringify(x)),eq=(a,b,m)=>{checks++;assert.deepEqual(J(a),J(b),m)}; // JSON: values come from another vm realm

// ———— القسم ١: الدوالّ النقيّة ————
const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('g3/shared/loop.js'),ctx);const P=ctx.G3LOOP;
ok(P&&Object.isFrozen(P),'G3LOOP exported and frozen');
eq([P.MASTERY,P.LEGACY,[...P.BOX_DAYS],P.QUIZ_N,P.ANSWER_GAP],[80,70,[1,3,7],10,350],'constants');
const T0=new Date(2026,11,16,10,0).getTime(),DAY=864e5,start=(t,d)=>P.dayStart(t,d);
const clone=x=>JSON.parse(JSON.stringify(x));

// ١.١ البيانات القديمة: تُقرأ كما هي، ولا يُسحب إتقان (٧٠–٧٩ بالقاعدة القديمة يبقى متقنًا)، والمدخل لا يتغيّر.
{const old={xp:120,done:{a:75,b:65,c:90,'T:u1':72,'b:x':71},seen:{a:1},log:[{t:T0-5*DAY,k:'a',n:'A',pc:75}],hearts:3};const snap=clone(old);
 const N=P.normalize(old,T0);eq(old,snap,'normalize does not mutate its input');
 eq(N.done,old.done,'done unchanged');eq(N.log,old.log,'log unchanged');eq(N.xp,120,'other fields kept');eq(N.ll,T0,'ll = first load time');
 ok(N.seen['ms:a']&&N.seen['ms:T:u1']&&N.seen['ms:b:x'],'70–79 marked as mastered under the old rule');ok(!N.seen['ms:b']&&!N.seen['ms:c'],'no mark below 70 or at 80+');eq(N.seen.a,1,'seen kept');
 for(const k of ['a','c','T:u1'])ok(P.mastered(N,k),'still mastered after the switch: '+k);ok(!P.mastered(N,'b'),'65 is not mastered');
 for(const k of ['a','c','T:u1'])ok(P.mastered(old,k),'an un-normalized legacy blob (report of another profile) counts the same: '+k);
 const N2=P.normalize(N,T0+DAY);eq(N2,N,'normalize is idempotent (ll is not moved)');
 const fresh=P.normalize({done:{x:75}},T0);const after=P.normalize(Object.assign({},fresh,{done:{x:75,y:76}}),T0+DAY);
 ok(P.mastered(after,'x')&&!P.mastered(after,'y'),'after the switch a new 76 is not mastered; the old 75 stays mastered');
 // سجلّ دُمج من جهاز آخر: كلّ نتيجة ٧٠–٧٩ كتبتها النسخة القديمة (مدخل غير موسوم) تبقى متقنة، قبل ll أو بعده؛ وما كتبته الحلقة (lp:1) أو المراجعة لا.
 const merged=P.normalize({done:{z:73,w:74,v:76},ll:T0,log:[{t:T0-DAY,k:'z',pc:73},{t:T0+DAY,k:'w',pc:74,lp:1},{t:T0-DAY,k:'w',pc:74,review:true},{t:T0+DAY,k:'v',pc:76}]},T0+2*DAY);
 ok(P.mastered(merged,'z')&&P.mastered(merged,'v')&&!P.mastered(merged,'w'),'untagged (old-version) log entries are grandfathered before or after ll; the loop\'s own (lp:1) and review ones are not');
 for(const bad of [null,undefined,'x',[],{done:[]},{done:{a:'90'}},{seen:'x',rv:[]},{rv:{a:{box:9,due:1,n:1}}}]){const n=P.normalize(bad,T0);ok(n&&typeof n==='object'&&!n.rv&&typeof n.seen==='object','malformed input loads: '+JSON.stringify(bad))}
 const rv=P.normalize({rv:{a:{box:1,due:T0+400*DAY,n:2,q:['q1','q1',7,'q2','q3','q4','q5','q6','q7']},b:{box:3,due:1,n:1},c:'x'}},T0).rv;
 eq(Object.keys(rv),['a'],'invalid review entries dropped');ok(rv.a.due<=start(T0,8),'future due clamped (clock skew)');eq(rv.a.q,['q2','q3','q4','q5','q6','q7'],'missed questions deduped, strings only, last 6');}

// ١.٢ جدول «نراجع» ١/٣/٧ وقرار نهاية الاختبار.
{let e=P.schedule(null,'weak',T0);eq([e.box,e.due],[0,start(T0,1)],'weak → tomorrow');e=P.schedule(e,'pass',T0);eq([e.box,e.due],[1,start(T0,3)],'pass → 3 days');
 e=P.schedule(e,'pass',T0);eq([e.box,e.due],[2,start(T0,7)],'pass → 7 days');eq(P.schedule(e,'pass',T0),null,'graduates after the last box');
 eq(P.schedule({box:2,due:1,n:3},'fail',T0).box,0,'fail → box 0');eq(P.schedule(null,'strong',T0).box,1,'strong → box 1');}
const item=(idx,o)=>Object.assign({idx,back:false,q:'س'+idx,o:['a','b','c'],a:0},o);
const run=(firsts,o)=>{const items=firsts.map((_,i)=>item(i,o&&o.item?o.item(i):{})),res=firsts.map(f=>({first:f}));return P.plan(o.S||{},Object.assign({items,res,now:T0},o))};
{let r=run([true,true,true,true,true,true,true,false,false,false],{mode:'lesson',key:'L',record:true});
 eq([r.pc,r.next.done.L,r.nowMastered,r.next.rv.L.box,r.next.rv.L.due],[70,70,false,0,start(T0,1)],'70 is no longer mastery; back tomorrow');
 eq(r.next.rv.L.q,['س7','س8','س9'],'missed question texts kept for the review');eq(r.xp,70,'10 per first-try answer');
 r=run([true,true,true,true,true,true,true,true,false,true],{mode:'lesson',key:'L',record:true});eq([r.pc,r.nowMastered,r.newly,r.next.rv.L.box,r.xp],[90,true,true,1,110],'90: mastered (+20 once), check in 3 days');
 r=run(Array(10).fill(true),{mode:'lesson',key:'L',record:true});eq([r.pc,r.next.rv],[100,undefined],'100 with no entry: nothing to review');
 const S1={done:{L:85},ll:T0-DAY,rv:{L:{box:1,due:start(T0,3),n:1}}};
 r=run(Array(10).fill(true),{mode:'lesson',key:'L',record:true,S:S1});eq(r.next.rv.L,S1.rv.L,'replay on the same day does not move a review box');eq(r.newly,false,'no second mastery bonus');eq(r.xp,100,'replay pays only first-try answers');
 r=run(Array(10).fill(true),{mode:'lesson',key:'L',record:true,S:Object.assign({},S1,{rv:{L:{box:1,due:T0-1,n:1}}})});eq(r.next.rv.L.box,2,'a due lesson redone well passes');
 r=run(Array(10).fill(true),{mode:'lesson',key:'L',record:true,S:{done:{L:50},ll:T0-DAY,rv:{L:{box:0,due:start(T0,1),n:1,q:['س1']}}}});eq([r.next.rv.L.box,r.next.rv.L.q],[1,undefined],'a weak lesson redone well: 3-day check, answered questions cleared');
 // لا يُسحب الإتقان: درس متقن قديمًا بـ ٧٥ ثمّ نتيجة ٤٠.
 r=run([true,true,true,true,false,false,false,false,false,false],{mode:'lesson',key:'L',record:true,S:{done:{L:75}}});
 eq([r.pc,r.next.done.L,r.wasMastered,r.nowMastered,r.newly],[40,75,true,true,false],'NEVER revoke: best stays 75 and the lesson stays mastered');
 // جولة «نراجع».
 const SR={done:{A:60,B:85},ll:T0-DAY,rv:{A:{box:0,due:T0-1,n:1,q:['س0','قديم']},B:{box:1,due:T0-1,n:2}}};
 r=run([false,true,true,true],{mode:'spaced',S:SR,item:i=>({from:i<2?'A':'B'})});
 eq([r.next.rv.A.box,r.next.rv.A.q,r.next.rv.B.box],[0,['س0','قديم'],2],'review: A missed → tomorrow (missed questions kept); B passed → 7 days');
 eq(r.next.done,SR.done,'review never changes a lesson result');
 r=run([true,true],{mode:'spaced',S:{done:{},ll:T0,rv:{A:{box:2,due:T0-1,n:3}}},item:()=>({from:'A'})});eq(r.next.rv,undefined,'passing from the last box graduates');
 // اختبار الوحدة/المغامرات: الدروس التي بدأها الطفل فقط.
 r=run([false,false,true],{mode:'mixed',key:'T:u1',record:true,S:{done:{A:90},ll:T0},item:i=>({from:['A','B','A'][i]})});
 eq([Object.keys(r.next.rv),r.next.rv.A.box,r.next.done['T:u1']],[['A'],0,33],'unit test: started lesson A queued, unstarted B not; test score recorded');
 r=run([true],{mode:'none',key:'b:x',record:true,S:{done:{}},item:()=>({from:'A'})});eq([r.next.rv,r.next.done['b:x']],[undefined,100],'mode none: no review');
 r=run([false],{mode:'lesson',key:'L',record:true,item:()=>({g:1})});eq(r.next.rv.L.q,undefined,'generated questions are not stored by text');}

// ١.٣ الإجابة في الاختبار: ٣٥٠ ملّ ثانية، والعودة مرّة واحدة، والدرجة من المحاولة الأولى.
{const mk=n=>({items:Array.from({length:n},(_,i)=>({idx:i,back:false})),pos:0,res:Array.from({length:n},()=>({first:null})),shownAt:T0,requeue:true});
 let c=mk(3);eq(P.answer(c,true,T0+100),null,'a tap 100 ms after the question appears is ignored');eq(c.res[0].first,null,'…and changes nothing');
 eq(P.answer(c,false,T0+349),null,'349 ms: ignored');let v=P.answer(c,false,T0+350);eq([v.event,v.praise,v.requeued,c.items.length],['miss',false,true,4],'350 ms counts; a miss comes back once at the end');
 eq(P.answer(c,true,T0+900),null,'the same question cannot be scored twice');
 c.pos=1;c.shownAt=T0+2000;v=P.answer(c,true,T0+3000);eq([v.event,v.praise],['good',true],'praise only on the first try');
 c.pos=2;c.shownAt=T0+4000;v=P.answer(c,false,T0+5000);eq([v.requeued,c.items.length],[true,5],'second miss also returns (one question still after it)');
 c.pos=3;c.shownAt=T0+6000;v=P.answer(c,true,T0+7000);eq([v.event,v.praise,c.items.length],['recovered',false,5],'returned question right: no praise, never requeued');
 c.pos=4;c.shownAt=T0+8000;v=P.answer(c,false,T0+9000);eq([v.event,c.items.length],['missAgain',5],'returned question wrong: no third time');
 eq(P.score(c.res),33,'score counts first tries only');
 c=mk(2);c.pos=1;v=P.answer(c,false,T0+1000);eq([v.requeued,c.items.length],[false,2],'a miss on the last question does not return at once');
 c=mk(3);c.requeue=false;v=P.answer(c,false,T0+1000);eq(v.requeued,false,'no requeue outside the loop (placement)');
 ok(P.settled(null,T0)&&P.settled(T0+500,T0),'no time or a backwards clock never swallows a tap');}

// ١.٤ ترتيب الخيارات للسؤال العائد.
{let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let n=2;n<=4;n++)for(let k=0;k<n;k++)for(let t=0;t<300;t++){const oo=Array.from({length:n},(_,i)=>({t:'o'+i,ok:i===k})),r=P.reorder(oo,rnd);
  checks++;assert.equal(r.length,n);assert.deepEqual(r.map(x=>x.t).sort(),oo.map(x=>x.t).sort());assert.notEqual(r.findIndex(x=>x.ok),k,'the answer moves to a new slot')}
 const oo=[{t:'a',ok:true},{t:'b',ok:false}];eq(P.reorder(oo,()=>0.999).findIndex(x=>x.ok),1,'deterministic fallback still moves the answer');}

// ١.٥ طول الاختبار: عشرة، أو كلّ الأسئلة، ويكمّل المولّد.
{const qs=n=>Array.from({length:n},(_,i)=>({q:'q'+i,o:['x'+i,'y','z'],a:0}));let g=0;const gen=()=>({q:'g'+(g++),o:['1','2','3'],a:0});
 eq(P.pickQuiz(qs(14),null).length,10,'≥10 questions → 10');eq(P.pickQuiz(qs(6),null).length,6,'fewer and no generator → all');
 const m=P.pickQuiz(qs(4),gen);eq([m.length,m.filter(q=>q.g).length],[10,6],'4 book questions + 6 generated');
 eq(P.pickQuiz([...qs(3),...qs(3)],null).length,3,'duplicates removed');eq(P.pickQuiz(qs(3),()=>({q:'same',o:['1','2'],a:0})).length,4,'a generator stuck on one question cannot loop forever');}

// ١.٦ «سؤال سريع»: تلميح ثمّ الجواب، ولا مديح بعد خطأ.
{let st={misses:0,missAt:null,shownAt:T0};eq(P.check(st,true,T0+200),null,'ck: a tap within 350 ms is ignored');
 eq(P.check(st,false,T0+1000).event,'hint','first miss → hint');eq(P.check(st,false,T0+1300),null,'double tap within 700 ms ignored');
 eq(P.check(st,false,T0+2000).event,'reveal','second miss → answer and method');let v=P.check(st,true,T0+3000);eq([v.event,v.praise],['shown',false],'tap on the shown answer: no praise');
 st={misses:0,missAt:null,shownAt:T0};P.check(st,false,T0+1000);v=P.check(st,true,T0+2000);eq([v.event,v.praise],['goodRetry',false],'right after a hint: no praise');
 st={misses:0,missAt:null,shownAt:T0};v=P.check(st,true,T0+1000);eq([v.event,v.praise],['good',true],'first try: praise');}
eq([1,2,3,10,11,100,102].map(P.lessonsLabel),['درس واحد','درسان','٣ دروس','١٠ دروس','١١ درسًا','١٠٠ درس','١٠٢ درس'],'lesson counts');
eq([0,1,2,3,7,11].map(P.daysLabel),['اليوم','غدًا','بعد يومين','بعد ٣ أيّام','بعد ٧ أيّام','بعد ١١ يومًا'],'day counts');
eq(P.daysUntil(start(T0,3),T0),3,'daysUntil counts calendar days');
eq(P.blocks('<p>أ</p><div class="x"><p>ب</p><br><img src="a"></div>نصّ<table><tr><td>١</td></tr></table>').length,4,'top-level blocks');eq(P.blocks('<p>bad<div>').length,1,'unbalanced HTML stays whole');

// ١.٧ المحتوى الحقيقيّ: كلّ سؤال له خطوة شرح، وكلّ «سؤال سريع» له تلميح ومحتوى يُعاد عرضه، وطول اختبار كلّ درس صحيح.
function loadSubject(sub){const html=read('g3/'+sub+'/index.html');const srcs=[...html.matchAll(/<script src="([^"?]+)/g)].map(m=>m[1]).filter(s=>!s.startsWith('../')&&!/audio/.test(s));
 const c={console,Math};c.window=c;c.APP={ar:String,rnd:n=>Math.floor(Math.random()*n),shuffle:a=>a.slice(),esc:String,pick:a=>a[0],$:()=>null,$$:()=>[],R:{},S:{done:{},seen:{}}};vm.createContext(c);
 for(const s of srcs)vm.runInContext(read('g3/'+sub+'/'+s),c);return {G:c.G3,X:c.G3X||{}}}
const stats={};
for(const sub of SUBJECTS){const {G,X}=loadSubject(sub),L=G.units.flatMap(u=>u.les);let ck=0,back=0;
 for(const l of L){const gen=l.gen&&X.gen&&X.gen[l.gen];const n=(l.qs||[]).length;
  if(!l.mix){const quizLen=P.pickQuiz(l.qs||[],gen||null).length;checks++;assert.equal(quizLen,gen||n>=10?10:n,l.id+' quiz length')}
  for(const q of (l.qs||[]).concat(gen?Array.from({length:8},gen):[])){const i=P.stepFor(l,q);checks++;assert.ok(i>=-1&&i<l.steps.length&&(i<0||!P.thin(l.steps[i])),l.id+' step for '+q.q+' (never an instruction-only step)');checks++;assert.ok(P.stepAt(l,q)>=0,l.id+' own step for '+q.q)}
  l.steps.forEach((s,i)=>{if(!s.ck)return;ck++;checks++;assert.equal(P.stepAt(l,s.ck),i,l.id+' a step check maps to its own step');
   const r=P.recall(l,i);checks++;assert.ok(r&&r.hint&&(P.plain(r.html)||r.back!=null),l.id+'/'+i+' hint and re-shown content');
   checks++;assert.notEqual(P.plain(r.html),P.plain(r.hint),l.id+'/'+i+' the hint says something other than the re-shown box');
   checks++;assert.ok(!/<(button|input|select|textarea)\b|\sid="/.test(r.html),l.id+'/'+i+' re-shown content has no controls or ids');
   if(r.back!=null){back++;checks++;assert.equal(r.back,i-1)}})}
 stats[sub]={lessons:L.length,ck,back}}
eq(stats.arabic.back,30,'30 Arabic «اقرأ السؤال واختر الجواب» steps send the child back to the story/text paragraph');
// شرح سؤال الدرس يصل إلى «سؤال سريع» بالنصّ نفسه (فرق الشرح تكتب ex لكلّ سؤال).
{const l={steps:[{h:'خطوة',b:'<p>نص</p>',ck:{q:'كم؟',o:['١','٢','٣'],a:0}}],qs:[{q:'كم؟',o:['١','٢','٣'],a:0,ex:'لأنّ…'}]};eq(P.method(l,0),'لأنّ…','method from the lesson question with the same text');
 l.steps[0].ck.ex='من الخطوة';eq(P.method(l,0),'من الخطوة','ck.ex first');l.steps[0].ck.hint='تلميح خاصّ';eq(P.recall(l,0).hint,'تلميح خاصّ','ck.hint is used when present');}

// أزرار الاستماع التي يضيفها audio-en.js داخل جدول الكلمات لا تُخفي «نتذكّر».
{const l={steps:[{h:'كلمات جديدة',b:'<table class="ltr en"><tr><td>Good morning<span class="au-row"><button type="button" class="au" data-en="Good morning">▶</button></span></td><td dir="rtl">صباح الخير</td></tr></table>',ck:{q:'Good morning = ؟',o:['صباح الخير','طاب يومك','بخير'],a:0}}]};
 const r=P.recall(l,0);ok(/صباح الخير/.test(r.html)&&!/<button/.test(r.html),'audio buttons are stripped, the word table stays');}

// ١.٨ حرّاس المصدر والصفحات.
{const core=read('g3/shared/core.js'),g3=read('g3/shared/g3.js'),css=read('g3/shared/g3.css');
 ok(!/S\.hearts\s*=\s*Math\.max\(0,\s*S\.hearts-1\)/.test(core),'hearts no longer fall on a miss (P1-4)');
 ok(!/class="pill" style="background:var\(--bad-bg\)/.test(core),'no red heart counter in the quiz bar');
 ok(core.includes("v.event==='good'?pick(['أحسنت!'"),'praise only on the good event');ok(core.includes("q.ex?'<p class=\"fbex\">'+esc(q.ex)"),'q.ex shown when present');
 ok(core.includes('aria-controls="qstep"')&&core.includes('aria-expanded'),'step button is a disclosure');ok(core.includes('id="fb" aria-live="polite"'),'quiz feedback is a live region');
 ok(g3.includes('id="ckr" role="status" aria-live="polite"'),'step-check feedback is a live region');ok(/window\.APP=\{[^}]*mastered,isMastered,mastery,lvl,LV,today\}/.test(core),'APP exports');
 ok(!/>=70|<70/.test(g3),'g3.js has no 70% mastery left');ok(g3.includes("loop:'lesson'")&&g3.includes("loop:'spaced'")&&g3.includes("loop:'mixed'"),'quiz modes wired');
 for(const k of ['.review-card{','.g3-recall{','.chip.reveal{','.qstep{','.fbstep{','prefers-reduced-motion:reduce){.chip.reveal'])ok(css.includes(k),'css '+k);
 for(const sub of SUBJECTS){const h=read('g3/'+sub+'/index.html'),sw=read('g3/'+sub+'/sw.js');const lv=h.match(/\.\.\/shared\/loop\.js\?v=([\w-]+)/);
  ok(lv&&h.indexOf('shared/loop.js')<h.indexOf('shared/core.js'),sub+' loads loop.js before core.js');ok(sw.includes('"../shared/loop.js?v='+lv[1]+'"'),sub+' sw precaches loop.js');
  ok(/const V='[^']*-ll3(-[\w]+)*'/.test(sw),sub+' cache token ll3');for(const f of ['core.js','g3.js','g3.css'])ok(new RegExp('shared/'+f.replace('.','\\.')+'\\?v=[\\w-]*-ll3(-\\w+)*"').test(h),sub+' '+f+' ?v=…-ll3')}
 const audio=read('g3/AUDIO.md');ok(audio.includes('حلقة التعلّم')&&audio.includes('نراجع'),'new on-screen lines listed in g3/AUDIO.md');}
console.log('ok: pure checks',checks,JSON.stringify(stats));

// ———— القسم ٢: قيادة الدروس في jsdom ————
let JSDOM;try{({JSDOM}=require('jsdom'))}catch(e){JSDOM=null}
if(!JSDOM){if(process.env.G3LL_REQUIRE_DOM==='1'){console.error('FAIL: jsdom required (G3LL_REQUIRE_DOM=1) but not found; set NODE_PATH');process.exit(1)}
 console.log('SKIPPED: jsdom drive (jsdom not resolvable; run with NODE_PATH=<dir>/node_modules)');process.exit(0)}
const PRAISE=/^\s*(أحسنت|رائع|ممتاز|إجابة صحيحة)/; // في البداية فقط: نصّ الجواب نفسه قد يكون «رائع»
function boot(sub,saved){const html=read('g3/'+sub+'/index.html');
 const dom=new JSDOM(html.replace(/<script\b[\s\S]*?<\/script>/g,''),{url:'https://x.test/g3/'+sub+'/#/home',runScripts:'outside-only',pretendToBeVisual:true});const w=dom.window;
 let clock=new Date(2026,11,16,10,0).getTime();w.Date.now=()=>clock;w.Element.prototype.scrollIntoView=function(){};w.matchMedia=()=>({matches:false});w.scrollTo=()=>{};
 w.HTMLMediaElement.prototype.play=function(){return Promise.resolve()};w.HTMLMediaElement.prototype.pause=function(){};
 const store={value:saved==null?null:JSON.stringify(saved)},quizzes=[];
 w.PROFILES={readProgress:()=>store.value,writer:()=>v=>{store.value=v;return true},list:()=>[],hasParent:()=>true,dataOf:()=>null};
 const cfg=html.match(/<script>(window\.CFG=[\s\S]*?)<\/script>/);if(cfg)w.eval(cfg[1]);
 for(const m of html.matchAll(/<script src="([^"?]+)/g)){const s=m[1];if(/profiles\.js$/.test(s))continue;const f=path.join(root,'g3',sub,s);if(!fs.existsSync(f))continue;w.eval(fs.readFileSync(f,'utf8'));
  // نسخة غير مجمّدة من G3LOOP تحفظ أسئلة كلّ اختبار درس، ليعرف الاختبار الجواب الصحيح فيخطئ عمدًا.
  if(/loop\.js$/.test(s)){const L=w.G3LOOP,orig=L.pickQuiz;w.G3LOOP=Object.assign({},L,{pickQuiz:(...a)=>{const r=orig(...a);quizzes.push(r);return r}})}}
 w.document.dispatchEvent(new w.Event('DOMContentLoaded',{bubbles:true}));
 const $=s=>w.document.querySelector(s),$$=s=>[...w.document.querySelectorAll(s)];
 const tick=()=>new Promise(r=>setTimeout(r,0));
 const click=(el,ms)=>{if(!el)throw new Error('no element to click');clock+=ms==null?1000:ms;el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}))};
 const go=async h=>{w.location.hash=h;await tick();await tick()};
 return {w,$,$$,click,go,tick,data:()=>JSON.parse(store.value||'{}'),adv:ms=>{clock+=ms},lastQuiz:()=>quizzes[quizzes.length-1]||[]}}
const F=t=>P.fold(t).replace(/\s+/g,'');
(async()=>{const tally={lessons:0,steps:0,questions:0,returned:0,recovered:0,stepButtons:0,noStep:0,unknown:0};
 for(const sub of SUBJECTS){const B0=boot(sub,null),L=B0.w.G3.units.flatMap(u=>u.les);
  const legacy={xp:40,done:{[L[0].id]:75,[L[1].id]:65},seen:{}};const B=boot(sub,legacy),{w,$,$$,click,go,data}=B;
  ok(w.APP.mastered(L[0].id)&&!w.APP.mastered(L[1].id),sub+': legacy 75 mastered on load, 65 not');
  for(const l of L){
   for(let n=0;n<l.steps.length;n++){const ck=l.steps[n].ck;if(!ck)continue;await go('#/s/'+l.id+'/'+n);tally.steps++;const at=l.id+'/'+n;
    const chips=$$('[data-ck]'),wrong=chips.filter(c=>+c.dataset.ck!==ck.a),right=chips.find(c=>+c.dataset.ck===ck.a),r=$('#ckr');
    ok(chips.length===ck.o.length&&wrong.length>=2&&r&&r.getAttribute('aria-live')==='polite',at+' step check renders with a live region');
    click(wrong[0],100);ok(!wrong[0].classList.contains('bad'),at+' a tap within 350 ms is ignored');
    click(wrong[0]);ok(/تلميح/.test(r.textContent)&&!PRAISE.test(r.textContent)&&wrong[0].disabled,at+' first miss: hint, no praise');
    ok(!$('#ckrec').hidden&&P.plain($('#ckrec').innerHTML).length>8,at+' «نتذكّر» re-shows the step content');
    click(wrong[1],200);ok(!wrong[1].classList.contains('bad'),at+' a double tap is ignored');
    click(wrong[1]);ok(/الجواب الصحيح/.test(r.textContent)&&right.classList.contains('reveal')&&!PRAISE.test(r.textContent),at+' second miss: the answer and how');
    click(right);ok(/هذا هو الجواب/.test(r.textContent)&&!PRAISE.test(r.textContent),at+' tapping the shown answer: no praise')}
   // درس «مراجعة» يجمع اختباره من دروس وحدته (tests/g3-review-lessons.cjs)، فلا يُقاس هنا بنداء pickQuiz واحد
   if(l.mix)continue;
   await go('#/u/'+l.id);click($('#go'));await B.tick();await B.tick();const items=B.lastQuiz(),answers=new Map(),backs=[];let guard=0,oi=0;
   ok(items.length===(l.mix||(l.gen&&w.G3X&&w.G3X.gen&&w.G3X.gen[l.gen])||(l.qs||[]).length>=10?10:(l.qs||[]).length),l.id+' quiz length');
   // الأسئلة تُعرض بترتيب الاختبار، والعائد منها في آخره بترتيب الخطأ؛ فنعرف كلّ سؤال بموضعه لا بنصّه
   // (في بعض الدروس أسئلة صور بنصّ واحد وأجوبة مختلفة، مثل «What's the weather?»؛ R9 P1-2).
   while($('#qq')&&guard++<40){const qt=F($('#qq').textContent),opts=$$('.opt'),back=!!$('.qback');tally.questions++;
    const at=back?backs.shift():oi++,x=items[at];ok(x&&F(x.q)===qt,l.id+' question '+at+' shown in quiz order');
    const good=t=>F(x.o[x.a])===F(t);let ri=opts.findIndex(o=>good(o.textContent));
    if(ri<0||opts.filter(o=>good(o.textContent)).length>1)ri=-1;
    click(opts[0],50);ok(!opts[0].classList.contains('sel'),l.id+' an option tap within 350 ms is ignored');
    if(!back){if(ri<0)tally.unknown++;click(opts[ri<0?0:(ri+1)%opts.length]);click($('#qchk'));const t=$('#fbt').textContent,shown=$('#qq').innerHTML;
     click($('#qnext'),100);ok($('#fb').classList.contains('show')&&$('#qq')&&$('#qq').innerHTML===shown,l.id+' «متابعة» within 350 ms of the feedback is ignored (R9 P2-3)');
     if($('.fbnote'))backs.push(at);
     if(ri>=0){ok(/الإجابة الصحيحة/.test(t)&&!PRAISE.test(t),l.id+' miss: the correct answer, no praise');answers.set(at,F(opts[ri].textContent));
      const sb=$('#qstepb'),has=P.stepFor(l,x)>=0||!!P.storyFor(l.u.les,x);ok(has?sb:!sb,l.id+' miss: one tap back to the teaching step (none when the lesson has only an instruction line for it)');
      if(sb){tally.stepButtons++;click(sb);
      ok(!$('#qstep').hidden&&$('#qsteph')&&sb.getAttribute('aria-expanded')==='true'&&w.document.activeElement===$('#qsteph'),l.id+' the step opens in the quiz and takes focus');
      const pt=P.plain($('.qstep-b').innerHTML);ok(!/^اقرأ السؤال/.test(pt)&&(!/^a\d+r$/.test(l.id)||pt.length>=80),l.id+' the re-read panel teaches (reading lessons: the story), not an instruction line (R9 P1-1)');
      click(sb);ok($('#qstep').hidden&&w.document.activeElement===sb,l.id+' the step closes and focus returns')}else tally.noStep++}}
    else{tally.returned++;const want=answers.get(at),pos=want==null?-1:opts.findIndex(o=>F(o.textContent)===want);
     if(pos>=0){tally.recovered++;click(opts[pos]);click($('#qchk'));ok(/تذكّرتها/.test($('#fbt').textContent)&&!PRAISE.test($('#fbt').textContent),l.id+' returned and right: “correct”, no praise')}
     else{click(opts[0]);click($('#qchk'))}}
    click($('#qnext'));await B.tick();await B.tick()}
   ok($('#endh'),l.id+' quiz finishes');tally.lessons++;
   const d=data();ok(typeof d.ll==='number'&&d.done[l.id]!=null,l.id+' result saved');
   if(l===L[0])ok(w.APP.mastered(l.id)&&d.done[l.id]===75&&/متقنًا من قبل/.test(w.document.body.textContent),sub+' legacy mastery kept after a weak replay, and the child is told');
   if(d.done[l.id]===0)ok(d.rv&&d.rv[l.id]&&d.rv[l.id].box===0,l.id+' all missed → «نراجع» tomorrow')}
  const before=data();ok(before.rv&&Object.keys(before.rv).length>0,sub+' lessons queued for review');
  B.adv(2*864e5);await go('#/play');await go('#/home');
  ok($('#rvgo')&&/تنتظر|ينتظر/.test($('.review-card').textContent),sub+' «نراجع» card on the subject home');click($('#rvgo'));await B.tick();await B.tick();
  let g=0;while($('#qq')&&g++<30){click($$('.opt')[0]);click($('#qchk'));click($('#qnext'));await B.tick();await B.tick()}
  ok(/أنهيت المراجعة/.test(($('#endh')||{}).textContent||''),sub+' review round finishes');const after=data();
  eq(after.done,before.done,sub+' a review round keeps lesson results');ok(JSON.stringify(after.rv)!==JSON.stringify(before.rv),sub+' review boxes updated')}
 ok(tally.unknown<=tally.questions*0.1,'the drive could identify the right answer for most questions ('+tally.unknown+' unknown)');
 console.log('ok: jsdom drive',JSON.stringify(tally),'total checks',checks)})().catch(e=>{console.error(e);process.exit(1)});
