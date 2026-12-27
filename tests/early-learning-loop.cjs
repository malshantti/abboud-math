'use strict';
/* حلقة التعلّم في محرّك الصف الأول (g1/shared/early.js): لا مديح بعد خطأ، ولا إطفاء خيار في سؤال من خيارين،
   ودرجة ونجوم من المحاولة الأولى، وإعادة السؤال الخاطئ، وجدول «نتذكّر»، وتوافق الحفظ القديم (version:1). */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));let checks=0;
const ok=(c,m)=>{assert.ok(c,m);checks++;},eq=(a,b,m)=>{assert.deepEqual(plain(a),plain(b),m);checks++;};
const source=read('g1/shared/early.js'),css=read('g1/shared/early.css'),AU=require('../g1/shared/audio.js');
const ctx={window:{}};vm.runInNewContext(source,ctx,{filename:'early.js'});const P=ctx.window.G1_PROGRESS;
ok(Object.isFrozen(P),'G1_PROGRESS stays frozen');
for(const k of ['normalize','score','stars','schedule','dueList','judge','record','plan','recallPlan','daysLabel'])ok(typeof P[k]==='function','Exported helper: '+k);
eq(P.MASTERY,80,'Mastery threshold 80');

/* 1. حفظ قديم: يبقى كما هو، ولا يُضاف مفتاح review، وشكل البيانات التالفة كما كان تمامًا. */
const ids=['a','b','c'];
const legacy={version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:2},zz:{at:'2026-10-18T10:00:00Z',attempts:1}},rounds:4,last:'a'};
const legacyBefore=JSON.stringify(legacy),n1=P.normalize(legacy,ids);
eq(n1,{version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:2}},rounds:4,last:'a'},'Legacy save loads unchanged, foreign id dropped, no new keys');
ok(!('review' in n1),'No review key for a legacy save');eq(JSON.stringify(legacy),legacyBefore,'Input not mutated');
eq(P.normalize(JSON.stringify(legacy),ids),n1,'String input parses the same');
for(const raw of [null,[],{},'{bad',JSON.stringify({version:2}),{version:'1'},{version:1,review:'x'},{version:1,completed:[],review:[]}])eq(P.normalize(raw,ids),{version:1,completed:{},rounds:0,last:null},'Malformed progress keeps the exact reset shape');
for(const attempts of [-1,0,1.5,10001])eq(Object.keys(P.normalize({version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts}}},ids).completed),[],'Invalid attempts still excluded');

/* 2. الحقول الجديدة اختيارية وتُفحص. */
const rich={version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:3,best:83,plays:2,masteredAt:'2026-10-19T10:00:00Z'},b:{at:'2026-10-18T10:00:00Z',attempts:1,best:101,plays:0,masteredAt:'never'},c:{at:'2026-10-18T10:00:00Z',attempts:1,best:1.5,plays:1.5}},rounds:0,last:null,
  review:{a:{box:0,due:1797465600000,n:1},b:{box:7,due:1,n:1},c:{box:1,due:NaN,n:1},zz:{box:0,due:1,n:1}}};
const richBefore=JSON.stringify(rich),n2=P.normalize(rich,ids);
eq(n2.completed.a,{at:'2026-10-18T10:00:00Z',attempts:3,best:83,plays:2,masteredAt:'2026-10-19T10:00:00Z'},'Valid best/plays/masteredAt survive');
eq(n2.completed.b,{at:'2026-10-18T10:00:00Z',attempts:1},'Out-of-range best/plays and bad date dropped, completion kept');
eq(n2.completed.c,{at:'2026-10-18T10:00:00Z',attempts:1},'Fractional best/plays dropped');
eq(n2.review,{a:{box:0,due:1797465600000,n:1}},'Only valid review entries of course lessons survive');
eq(JSON.stringify(rich),richBefore,'Rich input not mutated');
ok(!('review' in P.normalize({version:1,review:{zz:{box:0,due:1,n:1}}},ids)),'review key omitted when nothing survives');
eq(P.normalize(n2,ids),n2,'Normalization is idempotent (round trip of a new save)');

/* 3. الدرجة والنجوم من المحاولة الأولى. */
const first=n=>Array.from({length:n},()=>({credit:1})),none=n=>Array.from({length:n},()=>({credit:0}));
eq(P.score(first(6)),100,'All first-try correct = 100');eq(P.stars(100),3,'100 = 3 stars');
eq(P.score(none(5)),0,'Elimination on every task = 0');eq(P.stars(0),1,'0 = 1 star (completed, not mastered)');
eq(P.score([{credit:.5},{credit:.5}]),50,'Requeue recovery gives half credit');
eq(P.score([...first(5),{credit:0}]),83,'One miss in six = 83');eq(P.stars(83),2,'83 = 2 stars');
eq([P.stars(90),P.stars(89),P.stars(70),P.stars(69)],[3,2,2,1],'Star thresholds 90/70');eq(P.stars(undefined),0,'Unscored = 0 stars');
eq(P.score([]),0,'Empty session scores 0');eq(P.score([{credit:7}]),100,'Credit clamped to 1');

/* 4. جدول «نتذكّر»: ١ ثم ٣ ثم ٧ أيام. */
const now=new Date(2026,11,16,15,30).getTime(),day=(d)=>{const x=new Date(now);x.setHours(0,0,0,0);x.setDate(x.getDate()+d);return x.getTime();};
let e=P.schedule(null,'weak',now);eq(e,{box:0,due:day(1),n:1,t:now},'Weak lesson: tomorrow');
eq(P.schedule(null,'strong',now),{box:1,due:day(3),n:1,t:now},'Mastered with a miss: in 3 days');
e=P.schedule(e,'pass',now);eq(e,{box:1,due:day(3),n:2,t:now},'Pass from box 0 → 3 days');
e=P.schedule(e,'pass',now);eq(e,{box:2,due:day(7),n:3,t:now},'Pass from box 1 → 7 days');
eq(P.schedule(e,'pass',now),null,'Pass from the last box graduates');
eq(P.schedule(e,'fail',now),{box:0,due:day(1),n:4,t:now},'Fail resets to tomorrow');
eq(P.dueList({review:{x:{box:0,due:now-5,n:1},y:{box:1,due:now+86400000,n:1},z:{box:0,due:now-50,n:1}}},now),['z','x'],'Due list: only due, oldest first');
eq(P.dueList({version:1,completed:{},rounds:0,last:null},now),[],'Legacy save has nothing due');

/* 5. آلة الإجابة: «رائع» لأول لمسة صحيحة فقط، ولا إطفاء في سؤال من خيارين. */
const J=(st,c,o)=>P.judge(st,c,o);
let r=J(null,true,{options:2});eq([r.event,r.praise,r.credit],['good',true,1],'First-try correct: praise and full credit');
for(const options of [2,3,4]){
  let a=J(null,false,{options});eq(a.event,'recall','First miss re-teaches ('+options+' options)');ok(a.requeue,'First miss queues the task again');
  eq(a.disable,options>=3,options===2?'Two options: nothing disabled after a miss':'Three or more: the wrong pick is disabled');
  const fix=J(a.st,true,{options});eq([fix.event,fix.praise,fix.credit],['goodRetry',false,0],'Correct after a miss: no praise, no credit');
  const b=J(a.st,false,{options});eq([b.event,b.reveal,b.disable,b.st.level],['method',true,false,2],'Second miss shows the method and lights the answer');
  const again=J(b.st,false,{options});eq([again.event,again.disable,again.praise],['again',false,false],'Wrong tap after the reveal: still no disabling');
  const g=J(b.st,true,{options});eq([g.event,g.praise,g.credit],['guided',false,0],'Tap on the revealed answer: neutral line, no credit');
}
r=J(null,true,{requeue:true,options:2});eq([r.event,r.praise,r.credit],['recovered',false,.5],'Requeued task right first time: half credit, no «رائع»');
r=J(null,false,{requeue:true,options:3});eq([r.event,r.requeue,r.disable],['method',false,false],'Miss on a requeued task: method at once, never queued twice');

/* 6. الدوال الحقيقية: record() لكل لمسة، وplan() لنهاية الجلسة، وrecallPlan() لـ«نتذكّر معًا». */
const items=(n,from='L')=>Array.from({length:n},(_,idx)=>({task:{choices:[{label:'a'},{label:'b'}],answer:0},idx,requeue:false,from}));
const core=n=>({items:items(n),results:Array.from({length:n},()=>({first:null,credit:0})),cur:{misses:0,level:0},missAt:null});
const T0=now;
/* 6.1 درس من ستة أسئلة: خطأ مرتين في الثالث، ثم يعود في النهاية فيُجاب صحيحًا = ٩٢. */
{const c=core(6);for(let pos=0;pos<6;pos++){if(pos===2){ok(P.record(c,pos,false,T0,2).requeued,'Miss on task 3 of 6 queues it again');eq(P.record(c,pos,false,T0+P.TAP_GAP,2).verdict.event,'method','Second miss (after the tap gap) shows the method');eq(P.record(c,pos,true,T0+P.TAP_GAP+100,2).verdict.event,'guided','Lit answer: guided');}else eq(P.record(c,pos,true,T0,2).verdict.event,'good','First-try correct');c.cur={misses:0,level:0};c.missAt=null;}
  eq(c.items.length,7,'Exactly one copy appended');ok(c.items[6].requeue&&c.items[6].idx===2,'The copy is task 3');eq(P.record(c,6,true,T0,2).verdict.event,'recovered','Returned task right first time: recovered');
  eq(P.score(c.results),92,'Real record(): 5 first-try + 1 recovered = 92');eq(c.results.filter(x=>x.first===false).length,1,'First-try record kept for the missed task');}
/* 6.2 نقرة مزدوجة على خيار خاطئ لا تقفز إلى كشف الجواب. */
{const c=core(4);const a=P.record(c,0,false,T0,2);eq(a.verdict.event,'recall','First wrong tap re-teaches');
  eq(P.record(c,0,false,T0+120,2),null,'Second wrong tap within the gap is ignored');eq(P.record(c,0,false,T0+P.TAP_GAP-1,2),null,'Still ignored just before the gap ends');eq(c.cur.level,1,'Level stays at «نتذكّر معًا»');
  eq(P.record(c,0,false,T0+P.TAP_GAP,2).verdict.event,'method','A wrong tap after the gap moves on to the method');
  const d=core(4);P.record(d,0,false,T0,2);eq(P.record(d,0,true,T0+50,2).verdict.event,'goodRetry','A quick right tap after a miss is never ignored');ok(P.TAP_GAP>=600&&P.TAP_GAP<=900,'Tap gap about 700 ms');}
/* 6.3 الإعادة في آخر الدرس فقط إن فصل بينها وبين الأصل سؤال آخر. */
{const one=core(1);const r=P.record(one,0,false,T0,2);ok(!r.requeued,'One-task lesson: no immediate re-ask');eq(one.items.length,1,'One-task lesson keeps one item');
  const two=core(2);ok(P.record(two,0,false,T0,2).requeued,'Two tasks, miss on the first: re-asked after the second');
  const last=core(2);P.record(last,0,true,T0,2);last.cur={misses:0,level:0};ok(!P.record(last,1,false,T0,2).requeued,'Two tasks, miss on the last: not re-asked at once');
  const chain=core(2);P.record(chain,0,false,T0,2);chain.cur={misses:0,level:0};chain.missAt=null;ok(P.record(chain,1,false,T0,2).requeued,'Miss on the last task is re-asked when another copy comes between');}
/* 6.4 قاعدة الدرس القصير: الخطأ المستدرَك = ٠٫٧٥ ← ٧٥ = نجمتان، غير متقن. */
{const one=core(1);P.record(one,0,false,T0,2);const r=P.record(one,0,true,T0+P.TAP_GAP,2);eq([r.verdict.event,r.credit],['goodRetry',P.SHORT_CREDIT],'One-task lesson, found after the re-teach: short-lesson credit');
  eq(P.score(one.results),75,'One recovered slip in a one-task lesson = 75');eq(P.stars(75),2,'= 2 stars');ok(75<P.MASTERY,'= not mastered (review tomorrow)');
  const guided=core(1);P.record(guided,0,false,T0,2);P.record(guided,0,false,T0+P.TAP_GAP,2);eq(P.record(guided,0,true,T0+2*P.TAP_GAP,2).credit,0,'Tapping the lit answer earns nothing, even in a short lesson');eq(P.score(guided.results),0,'Guided one-task lesson = 0');
  const two=core(2);P.record(two,0,false,T0,2);eq(P.record(two,0,true,T0+P.TAP_GAP,2).credit,0,'Two tasks: found at once after a miss that will be re-asked = 0 for now');two.cur={misses:0,level:0};two.missAt=null;
  P.record(two,1,true,T0,2);two.cur={misses:0,level:0};eq(P.record(two,2,true,T0,2).credit,P.SHORT_CREDIT,'Two tasks: re-ask right first time = short-lesson credit');eq(P.score(two.results),88,'Two tasks, one recovered slip = 88');
  const three=core(3);P.record(three,0,false,T0,2);eq(P.record(three,0,true,T0+P.TAP_GAP,2).credit,0,'Three tasks: normal rule, found after a miss = 0');three.cur={misses:0,level:0};P.record(three,1,true,T0,2);three.cur={misses:0,level:0};P.record(three,2,true,T0,2);three.cur={misses:0,level:0};eq(P.record(three,3,true,T0,2).credit,.5,'Three tasks: recovered on re-ask = 0.5');}
/* 6.5 plan(): الدرس، والإعادة، والمغامرة، والتذكّر. */
{const L=['L','M','N'],res=(...c)=>c.map(x=>({first:x===1,credit:x})),its=n=>items(n);
  const base={version:1,completed:{},rounds:0,last:null};
  let o=P.plan(base,{mode:'lesson',lessonId:'L',items:its(2),results:res(1,0),now,ids:L});eq([o.points,o.stars,o.mastered],[50,1,false],'Plan: 50 = 1 star, not mastered');eq(o.next.review.L,{box:0,due:day(1),n:1,t:now},'Weak lesson: review tomorrow');eq(o.next.completed.L.best,50,'best stored');eq(o.next.last,'L','last stored');
  const weak=o.next;
  o=P.plan(weak,{mode:'lesson',lessonId:'L',items:its(2),results:res(1,1),now:now+3600e3,ids:L});eq(o.next.review.L,{box:1,due:day(3),n:1,t:now+3600e3},'Weak lesson redone well the same day: normal 3-day check, not a pass');eq([o.next.completed.L.best,o.next.completed.L.plays],[100,2],'best and plays updated');ok(o.next.completed.L.masteredAt,'masteredAt set');
  const again=P.plan(o.next,{mode:'lesson',lessonId:'L',items:its(2),results:res(1,1),now:now+7200e3,ids:L});eq(again.next.review.L,{box:1,due:day(3),n:1,t:now+3600e3},'Replay before the review is due: the box does not move');ok(again.entry,'Replay keeps the lesson in review');
  const later=P.plan(o.next,{mode:'lesson',lessonId:'L',items:its(2),results:res(1,1),now:day(3)+3600e3,ids:L});eq(later.next.review.L.box,2,'Replay once the review is due counts as a pass');
  const pending={version:1,completed:{L:{at:'2026-12-01T10:00:00Z',attempts:1,best:90}},rounds:0,last:null,review:{L:{box:2,due:day(5),n:3}}};
  eq(P.plan(pending,{mode:'lesson',lessonId:'L',items:its(2),results:res(1,1),now,ids:L}).next.review.L,{box:2,due:day(5),n:3},'Replay of a box-2 lesson not due: unchanged (never graduates early)');
  eq(P.plan(pending,{mode:'lesson',lessonId:'L',items:its(2),results:res(1,0),now,ids:L}).next.review.L,{box:0,due:day(1),n:4,t:now},'A weak replay sends it back to tomorrow');
  o=P.plan(base,{mode:'lesson',lessonId:'L',items:its(1),results:[{first:false,credit:P.SHORT_CREDIT}],now,ids:L});eq([o.points,o.stars,o.mastered],[75,2,false],'One-task lesson, recovered slip: 2 stars, not mastered');eq(o.next.review.L.box,0,'…and back tomorrow');
  o=P.plan(base,{mode:'lesson',lessonId:'L',items:its(4),results:res(1,1,1,1),now,ids:L});ok(!('review' in o.next)&&o.entry===null,'100 with no entry: nothing to review');
  o=P.plan(base,{mode:'lesson',lessonId:'L',items:its(5),results:res(1,1,1,1,.5),now,ids:L});eq([o.points,o.stars],[90,3],'90 = 3 stars');eq(o.next.review.L,{box:1,due:day(3),n:1,t:now},'Mastered with a miss: in 3 days');
  const done={version:1,completed:{L:{at:'2026-12-01T10:00:00Z',attempts:1,best:100}},rounds:2,last:'L'};
  o=P.plan(done,{mode:'adventure',items:[{idx:0,from:'L'},{idx:1,from:'M'},{idx:2,from:null}],results:res(0,0,1),now,ids:L});
  eq(o.next.rounds,3,'Adventure counts a round');eq(o.queued,['L'],'Adventure queues only completed lessons');eq(Object.keys(o.next.review),['L'],'Unstarted lesson and bank item not queued');ok(o.anyMiss,'anyMiss reported');ok(!o.next.completed.M,'Adventure never completes a lesson');
  const due={version:1,completed:{L:{at:'2026-12-01T10:00:00Z',attempts:1,best:60},M:{at:'2026-12-01T10:00:00Z',attempts:1,best:85}},rounds:0,last:null,review:{L:{box:0,due:now-1,n:1},M:{box:1,due:now-1,n:1}}};
  o=P.plan(due,{mode:'review',items:[{idx:0,from:'L'},{idx:1,from:'L'},{idx:2,from:'M'}],results:res(1,1,0),now,ids:L});
  eq(o.next.review.L,{box:1,due:day(3),n:2,t:now},'Review round: all right = pass');eq(o.next.review.M,{box:0,due:day(1),n:2,t:now},'Review round: a miss = back to tomorrow');eq(o.next.completed,due.completed,'Review round never changes completed or best');
  const skew={version:1,completed:{},rounds:0,last:null,review:{L:{box:0,due:now+400*86400000,n:1}}};eq(P.normalize(skew,L,now).review.L.due,day(8),'A far-future due (clock skew) is clamped');}
/* 6.6 recallPlan(): شرح حقيقي فقط. */
{const task={prompt:'كم؟',choices:[{label:'٣'},{label:'٤'}],answer:0,explain:'نعدّ: واحد، اثنان، ثلاثة.'};
  let r=P.recallPlan(task,{id:'a',steps:[{text:'ألمس كل شيء مرة واحدة.',scene:{type:'count'}},{text:'آخر عدد أقوله هو الجواب.'}]},[]);eq(r.steps.map(x=>x.text),['آخر عدد أقوله هو الجواب.'],'Tap-count instruction dropped, real teaching kept');
  r=P.recallPlan(task,{id:'a',steps:[{text:'هذا حرف الراء.'},{text:'أرسمه بإصبعي.',trace:'ر'}]},[]);eq(r.steps.map(x=>x.text),['هذا حرف الراء.'],'Trace step never shown in the recall panel');
  r=P.recallPlan(task,{id:'a',steps:[{text:'هذا مهم.',recall:false},{text:'درس.'}]},[]);eq(r.steps.map(x=>x.text),['درس.'],'recall:false honoured');
  const review={id:'rv',steps:[{text:'أجيب عن أسئلة الوحدة.'}],tasks:[task]},teach={id:'t1',steps:[{text:'نعدّ الأشياء واحدًا واحدًا.'}],tasks:[{prompt:'كم؟',choices:[{label:'٣'}],answer:0}]},other={id:'t2',steps:[{text:'غير ذلك.'}],tasks:[{prompt:'كم؟',choices:[{label:'٩'}],answer:0}]};
  r=P.recallPlan(task,review,[review,other,teach]);eq([r.kind,r.from,r.steps[0].text],['unit','t1','نعدّ الأشياء واحدًا واحدًا.'],'Unit review: teaching of the unit lesson with the same task');
  r=P.recallPlan(task,review,[review]);eq([r.kind,r.steps[0].text,r.steps[0].lang],['explain','نعدّ: واحد، اثنان، ثلاثة.','ar'],'No teaching anywhere: the task’s own explanation');
  for(const t of ['أراجع.','أقرأ.‌​','أسمع، ثم أرتّب.'])eq(P.recallPlan({...task,explain:''},{id:'x',steps:[{text:t}]},[]).kind,'none','Generic instruction is not teaching: '+t.trim());
  eq(P.recallPlan({...task,explain:'في السلة ٣.'},{id:'x',steps:[{text:'أراجع.'}]},[]).kind,'none','An explanation that writes the answer is kept for the method step');
  eq(P.recallPlan({...task,choices:[{label:'رَا'}],explain:'الترتيب: رَ ا'},{id:'x',steps:[{text:'أسمع، ثم أرتّب.'}]},[]).kind,'none','…also with spaces and harakat');}
/* 6.6.1 (جولة ٣، R6 P0-1): لا يُقترض شرح درس آخر إلا بالنص نفسه والبصمة نفسها (نوع المشهد، العملية، عبور العشرة، الصفر). */
{const ask=(scene,answer,prompt='ما الناتج؟')=>({prompt,scene,choices:[{label:answer},{label:'٩'}],answer:0,explain:'نعدّ معًا.'});
  const sym=v=>({type:'symbol',value:v}),lesson=(id,text,...tasks)=>({id,steps:[{text}],tasks}),review={id:'rv',steps:[{text:'أجيب عن أسئلة الوحدة.'}],tasks:[]};
  const zero=lesson('zero','الصفر لا شيء.',ask(sym('٧ + ٠ = ؟'),'٧')),join=lesson('join','نجمع المجموعتين ونعدّ الكل.',ask(sym('٥ + ٢ = ؟'),'٧')),bridge=lesson('bridge','نكمل العشرة أولًا.',ask({type:'ten-bridge',a:7,b:8,op:'+',phase:1},'١٥'));
  let r=P.recallPlan(ask(sym('٤ + ٣ = ؟'),'٧'),review,[review,zero]);eq(r.kind,'explain','«٤ + ٣» does not take the zero lesson because its answer is also ٧');
  eq(P.recallPlan(ask(sym('٤ + ٣ = ؟'),'٧'),review,[review,zero,join]).from,'join','…it takes the lesson with the same kind of sum');
  eq(P.recallPlan(ask(sym('٦ − ٠ = ؟'),'٦'),review,[review,join,lesson('z2','نطرح صفرًا.',ask(sym('٩ − ٠ = ؟'),'٩'))]).from,'z2','Subtracting zero takes the zero lesson');
  eq(P.recallPlan(ask(sym('٩ − ٦ = ؟'),'٣'),review,[review,join]).kind,'explain','Subtraction never takes an addition lesson');
  eq(P.recallPlan(ask({type:'ten-bridge',a:9,b:6,op:'+',phase:1},'١٥'),review,[review,lesson('dbl','الضعف: ٨ + ٨.',ask(sym('٨ + ٨ = ؟'),'١٦')),bridge]).from,'bridge','A ten-bridge task takes the ten-bridge lesson, not a symbol lesson');
  eq(P.recallPlan({...ask(sym('١٥ − ٨ = ؟'),'٧'),explain:''},review,[review,lesson('back','نرجع إلى عشرة.',ask({type:'ten-bridge',a:12,b:4,op:'-',phase:1},'٨'))]).kind,'none','A symbol task never takes a pictured ten-bridge lesson');
  eq([P.teachKey(ask(sym('٧ + ٨ = ؟'))),P.teachKey(ask(sym('٤ + ٣ = ؟'))),P.teachKey(ask(sym('٥ − ٥ = ؟'))),P.teachKey(ask({type:'operation',left:7,right:4,operator:'-'})),P.teachKey(ask({type:'count',count:6}))],
    ['symbol|+|R|','symbol|+|r|','symbol|-|r|0','operation|-|r|','count|||'],'teachKey(): type, operation, crossing ten, zero');
  /* محتوى الرياضيات الحقيقي: كل شرح مقترض من درس فيه سؤال بالنص والبصمة نفسيهما. */
  const html=read('g1/math/index.html'),c={window:{}};c.window.window=c.window;vm.createContext(c);
  for(const m of html.matchAll(/<script src="([^"?]+)[^"]*"/g)){if(/profiles|early\.js|audio|content-live/.test(m[1]))continue;vm.runInContext('var window=this.window;'+read(path.join('g1','math',m[1])),c,{filename:m[1]});}
  let unit=0;for(const u of c.window.G1_COURSE.units)for(const l of u.lessons)for(const t of l.tasks||[]){const re=P.recallPlan(t,l,u.lessons);if(re.kind!=='unit')continue;unit++;
    ok(u.lessons.find(x=>x.id===re.from).tasks.some(x=>x.prompt===t.prompt&&P.teachKey(x)===P.teachKey(t)),'math '+l.id+': the borrowed lesson has a task with the same prompt and signature ('+P.teachKey(t)+')');}
  ok(unit>=80,'math: borrowed re-teach still used where it is safe ('+unit+' tasks)');}
/* 6.6.2 (جولة ٣، R6 P1-2): لمسة على خيار خلال ANSWER_GAP من ظهور السؤال تُهمل ولا تغيّر شيئًا. */
{eq(P.ANSWER_GAP,350,'Answer taps are ignored for 350 ms after a question appears');
  for(const correct of [false,true]){const c=core(3);c.drawnAt=T0;const before=JSON.stringify(c);eq(P.record(c,0,correct,T0+80,2),null,'A '+(correct?'right':'wrong')+' tap 80 ms after the question appears is ignored');
    eq(JSON.stringify(c),before,'…and changes nothing');ok(P.record(c,0,correct,T0+P.ANSWER_GAP,2),'A tap once the window is over counts');}
  ok(P.record(core(3),0,false,T0,2),'A session without drawnAt is not blocked');eq([P.settled(undefined,T0),P.settled(T0,T0+100),P.settled(T0,T0+400),P.settled(T0,T0-5)],[true,false,true,true],'settled()');}
/* 6.6.3 موضع الجواب: السؤال المعاد ينتقل جوابه إلى موضع آخر. */
{const order=ctx.window.G1_ORDER;for(const n of [2,3,4]){const task={choices:Array.from({length:n},(_,i)=>({label:String(i)})),answer:0};
  for(let avoid=0;avoid<n;avoid++)for(let k=0;k<60;k++){const rows=order(task,{},avoid);if(rows.findIndex(r=>r.i===0)===avoid||new Set(rows.map(r=>r.i)).size!==n)throw new Error('order(): re-asked answer kept slot '+avoid+' of '+n);}checks++;}}
/* 6.7 العدد والمعدود في موعد التذكّر. */
eq([0,1,2,3,7,10,11,12].map(P.daysLabel),['اليوم','غدًا','بعد يومين','بعد ٣ أيام','بعد ٧ أيام','بعد ١٠ أيام','بعد ١١ يومًا','بعد ١٢ يومًا'],'Report dates agree with the number');

/* 7. حرّاس المصدر: المديح ومنع الإطفاء في answer()، والشريط الثابت، والصفر. */
const body=source.slice(source.indexOf('  function answer(index){'),source.indexOf('  function currentTask(){'));
ok(body.length>500,'answer() found');
eq((body.match(/engine\('good'\)|ENGINE\.good/g)||[]).length,1,'The «رائع» clip is played once in answer()/conclude()');ok(/ev==='good'\?\[\.\.\.engine\('good'\)/.test(body),'The «رائع» clip only on the first-try branch');
ok(!/AU\.play\(/.test(body)&&/speak\(/.test(body),'Answer feedback audio goes through autoplay (respects «الصوت متوقف»)');
ok(/record\(session,pos,index===task\.answer,Date\.now\(\),options\);[\s\S]{0,120}if\(!step\)return;session\.attempts\+\+/.test(body),'answer() is driven by record(), and an ignored double tap counts nothing');
ok(/fillBasket\(numeral\(task\.choices\[task\.answer\]\.label\)\)/.test(body),'Basket task after the method: the basket is filled and «نكمل» opens');
ok(/recallPlan\(task,source,/.test(body),'«نتذكّر معًا» uses recallPlan()');
eq((body.match(/رائع/g)||[]).length,1,'«رائع» written once in answer()');ok(/ev==='good'\?'رائع! '/.test(body),'«رائع» only on the first-try branch');
eq((body.match(/\.disabled=true/g)||[]).length,2,'Two disabling sites in answer()');ok(/if\(verdict\.disable\)\{picked\.disabled=true/.test(body),'A wrong pick is disabled only when judge() allows it');
ok(/next\.focus\(\);/.test(body)&&!/next\.focus\(\{preventScroll/.test(body),'Next button is focused without preventScroll');
ok(/<div class="g1-actionbar">'\+\(task\?\(task\.kind==='build'\?button\('أتحقق/.test(source),'Check and Next live in the action bar');
ok(/\.g1-actionbar\{position:sticky;bottom:0/.test(css),'Action bar is sticky at the bottom of the dialog');
ok(/countHTML=n=>n===0\?'<span class="g1-zero">/.test(source)&&/<small>صفر<\/small>/.test(source),'Lone zero rendered as a mark with the word «صفر»');
ok(/\.g1-zero-mark\{[^}]*transform:rotate\(45deg\)/.test(css),'Zero mark is a visible lozenge');
ok(source.includes('concat(unit.bank||[])'),'Adventure pool still includes the math bank');
const fin=source.slice(source.indexOf('  async function finish() {'),source.indexOf('  function nextStage(){'));
ok(/out=plan\(state,\{mode:current\.mode/.test(fin),'finish() delegates every decision to plan()');
ok(/const ok=await save\(JSON\.stringify\(next\)\);if\(ok\)state=next;\s*if\(session!==current/.test(fin),'State is updated as soon as the save succeeds, even if the dialog was closed meanwhile');
ok(!/AU\.play\(/.test(fin)&&/speak\(current\.finishSay\)/.test(fin),'Finish audio respects «الصوت متوقف»');
ok(/voicedFirst\(tier,'partDone'\)/.test(fin)&&/sayMain\('say-finish'/.test(fin),'Finish: recorded fallback phrase and a speaker that replays it');
ok(/actIcon\(RETRY_ICON\)/.test(fin)&&/actIcon\(icon\('home'\)\)/.test(fin),'Finish buttons carry icons (↻, home)');
ok(/'ما أخطأنا فيه يظهر في بطاقة «نتذكّر».'/.test(fin)&&!/جولة قادمة/.test(source),'No promise of a later round that nothing follows up');
ok(/function nextStage\(\)\{if\(!session\|\|session\.busy\)return;if\(Date\.now\(\)-\(session\.drawnAt\|\|0\)<TAP_GAP\)return;/.test(source),'«هَيّا نجرّب» ignores a second tap within the tap gap');
ok(/function answer\(index\)\{if\(!session\|\|session\.answered\|\|session\.busy\|\|!settled\(session\.drawnAt,Date\.now\(\)\)\)return;/.test(source),'answer() ignores a tap within ANSWER_GAP of the question appearing');
ok(/action==='tick'\|\|action==='build-check'\)\{const task=currentTask\(\);if\(!task\|\|!settled\(session\.drawnAt,Date\.now\(\)\)\)return;/.test(source),'…so do the number line and «أتحقق» (no tick is lit by a stray tap)');
{const beginBody=source.slice(source.indexOf('  function begin('),source.indexOf('  const voiced='));eq((source.match(/addEventListener\('cancel'/g)||[]).length,1,'One cancel listener in the engine');
  ok(!/addEventListener/.test(beginBody)&&source.slice(source.indexOf('  function render() {'),source.indexOf('  function closeSession(')).includes("addEventListener('cancel'"),'…registered when the dialog is drawn, not once more per lesson');}
ok(/order\(task,session,item\.requeue\?item\.slot:undefined\):\[\];if\(choiceOrder\.length\)item\.slot=/.test(source),'A re-asked task avoids the slot its answer had the first time');
ok(/session\.missAt=null;session\.drawnAt=Date\.now\(\);/.test(source),'drawStage resets the tap guards');
ok(/sayMain\('say-review',voicedFirst\('reviewIntro','goOn'\)\)/.test(source),'Review card speaker uses a recorded phrase');
ok(!/env\(safe-area-inset-bottom/.test(css.slice(css.indexOf('(ll1)'))),'No safe-area padding inside the floating dialog');

/* 8. الصوت: كل عبارة يشغّلها المحرّك موجودة في ENGINE، مشكولة، ولا تخاطب الولد وحده؛ «رائع» لا تظهر تحت ثلاث نجوم. */
const loop=vm.runInNewContext('({'+source.match(/const LOOP_TEXT=\{([^}]*)\}/)[1]+'})');
for(const key of new Set([...source.matchAll(/engine\('([a-zA-Z0-9]+)'\)/g)].map(m=>m[1])))ok(typeof AU.ENGINE[key]==='string','Engine phrase exists: '+key);
for(const key of Object.keys(loop))if(key!=='done3')ok(typeof AU.ENGINE[key]==='string','Display line has a phrase to record: '+key);
for(const [key,text] of Object.entries(AU.ENGINE)){ok(/[ً-ْ]/.test(text),'Voweled engine phrase: '+key);ok(!/أَحْسَنْتَ|أَنْتَ\b|حَاوِلْ|اِخْتَرْ/.test(text),'Engine phrase suits girls and boys: '+key);}
for(const key of ['done1','done2','roundDone1','roundDone2','goodRetry','recovered','guided','answerIs','method','tapIt','buildIt','goOn','partDone'])ok(!/رائع/.test(loop[key]||'')&&!/رَائِع/.test(AU.ENGINE[key]),'No «رائع» in: '+key);
eq(loop.done3,'رائع! أتممنا الخطوة.','Three-star line reuses the recorded «رائع! أتممنا الخطوة.»');eq(AU.ENGINE.done,'رَائِعٌ! أَتْمَمْنَا الْخُطْوَةَ.','Recorded three-star clip unchanged');

/* 9. ما سُجّل وما لم يُسجَّل: البديلان مسجّلان ومفهرسان في كل مادة، وقائمة «Not yet recorded» في AUDIO.md دقيقة. */
{const unrecorded=new Set();for(const subject of ['math','arabic','english','life']){const c={window:{}};vm.runInNewContext(read('g1/'+subject+'/audio-index.js'),c);const index=c.window.G1_AUDIO_INDEX;
    for(const [key,text] of Object.entries(AU.ENGINE)){const f=index[AU.key(text,'ar')];if(!f||!fs.existsSync(path.join(root,'g1/shared/audio',f+'.mp3')))unrecorded.add(key);}
    ok(/audio-index\.js\?v=ll1/.test(read('g1/'+subject+'/index.html'))&&/audio-index\.js\?v=ll1/.test(read('g1/'+subject+'/sw.js')),'audio-index.js cache bumped: '+subject);}
  for(const key of ['goOn','partDone','good','done','retry'])ok(!unrecorded.has(key),'Recorded in every subject: '+key);
  const listed=(read('g1/shared/AUDIO.md').match(/Not yet recorded[^:]*:([^\n]*)/)||[])[1]||'';eq([...listed.matchAll(/`([a-zA-Z0-9]+)`/g)].map(m=>m[1]).sort(),[...unrecorded].sort(),'AUDIO.md lists exactly the phrases still unrecorded');}

/* علامات الدمج في الخادم (W11، I3): t وقت آخر تغيير لمدخل «نتذكّر»، وrgone{id:وقت} للدروس التي انتهى تذكّرها. */
{const L=['L','M'],res=(...c)=>c.map(x=>({first:x===1,credit:x})),D=86400000;
  const base={version:1,completed:{},rounds:0,last:null};
  let o=P.plan(base,{mode:'lesson',lessonId:'L',items:items(2),results:res(1,0),now,ids:L});
  eq([o.next.review.L.t,o.next.rgone],[now,{}],'Markers: a new entry carries t; plan writes rgone (empty) so the server knows removals are recorded');
  const last={version:1,completed:{L:{at:'2026-12-01T10:00:00Z',attempts:1,best:90}},rounds:0,last:null,review:{L:{box:2,due:now-1,n:3,t:now-7*D}}};
  o=P.plan(last,{mode:'review',items:items(2),results:res(1,1),now,ids:L});
  ok(!('review' in o.next),'Markers: passing the last box graduates');eq(o.next.rgone,{L:now},'Markers: the removal is recorded at its time');
  o=P.plan(Object.assign({},last,{rgone:{L:now-9*D}}),{mode:'lesson',lessonId:'L',items:items(2),results:res(1,0),now,ids:L});
  eq([o.next.review.L.t,o.next.rgone.L],[now,now-9*D],'Markers: a lesson back in review is newer than its old removal (the server compares times)');
  o=P.plan(Object.assign({},last,{review:{L:{box:1,due:day(2),n:2,t:now-D}}}),{mode:'lesson',lessonId:'L',items:items(2),results:res(1,1),now,ids:L});
  eq(o.next.review.L,{box:1,due:day(2),n:2,t:now-D},'Markers: an entry that does not change keeps its t');
  const n=P.normalize({version:1,completed:{},review:{L:{box:0,due:day(1),n:1,t:now},M:{box:0,due:day(1),n:1,t:-1}},rgone:{L:now-1,M:'x',zz:5,N:0}},L,now);
  eq([n.review,n.rgone],[{L:{box:0,due:day(1),n:1,t:now},M:{box:0,due:day(1),n:1}},{L:now-1}],'Markers: normalize keeps a valid t and valid removal times of course lessons only');
  eq(P.normalize(n,L,now),n,'Markers: normalize is idempotent');eq(P.normalize({version:1,rgone:{}},L,now).rgone,{},'Markers: an empty rgone is kept');
  ok(!('rgone' in P.normalize({version:1,completed:{}},L,now)),'Markers: none invented for an old save');
  for(const bad of ['x',[],null,7])eq(P.normalize({version:1,rgone:bad},L,now).rgone,{},'Markers: malformed rgone loads as empty: '+JSON.stringify(bad));}

console.log('early-learning-loop ok: '+checks+' checks');
