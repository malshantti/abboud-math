'use strict';
/* حلقة التعلّم في محرّك الصف الثاني (g2/shared/early.js)، منقولة من الصف الأول (tests/early-learning-loop.cjs):
   مديح للمحاولة الأولى فقط، وتلميح و«نتذكّر معًا» بعد الخطأ الأول، والطريقة والجواب المضيء بعد الثاني، ولا إطفاء في سؤال من خيارين،
   وإعادة السؤال الخاطئ، ودرجة ونجوم وإتقان، وجدول «نتذكّر» (١/٣/٧ أيام)، وتوافق الحفظ القديم (version:1).
   الفحوص المهمة (اقتراض الشرح بالعملية الصحيحة، وعدم تكرار التلميح في اللوحة، وطول النص بعد الخطأ، ولمسة طائشة بعد «نكمل»، وموضع الجواب المعاد)
   دوال نقية تعمل في المجموعة الافتراضية بلا jsdom. الجزء الأخير إضافي: يشغّل كل درس في المواد الأربع في jsdom مع خطأ في كل سؤال، إن كان jsdom متاحًا:
   NODE_PATH=<مجلد فيه jsdom> node tests/g2-learning-loop.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));let checks=0;
const ok=(c,m)=>{assert.ok(c,m);checks++;},eq=(a,b,m)=>{assert.deepEqual(plain(a),plain(b),m);checks++;};
const source=read('g2/shared/early.js'),css=read('g2/shared/early.css'),audioNotes=read('g2/shared/AUDIO.md');
const ctx={window:{}};vm.runInNewContext(source,ctx,{filename:'early.js'});const P=ctx.window.G1_PROGRESS;
const SUBJECTS=['math','arabic','english','life'];
ok(Object.isFrozen(P),'G1_PROGRESS stays frozen');
for(const k of ['normalize','score','stars','schedule','dueList','judge','record','plan','recallPlan','daysLabel'])ok(typeof P[k]==='function','Exported helper: '+k);
eq([P.MASTERY,P.BOX_DAYS,P.REVIEW_LESSONS,P.REVIEW_PER_LESSON],[80,[1,3,7],3,2],'Same constants as grade one');

/* 1. حفظ قديم: يبقى كما هو، ولا يُضاف مفتاح review، وشكل البيانات التالفة كما كان تمامًا. */
const ids=['a','b','c'];
const legacy={version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:2},zz:{at:'2026-10-18T10:00:00Z',attempts:1}},rounds:4,last:'a'};
const legacyBefore=JSON.stringify(legacy),n1=P.normalize(legacy,ids);
eq(n1,{version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:2}},rounds:4,last:'a'},'Legacy g2 save loads unchanged, foreign id dropped, no new keys');
ok(!('review' in n1),'No review key for a legacy save');eq(JSON.stringify(legacy),legacyBefore,'Input not mutated');
eq(P.normalize(JSON.stringify(legacy),ids),n1,'String input parses the same');
for(const raw of [null,[],{},'{bad',JSON.stringify({version:2}),{version:'1'},{version:1,review:'x'},{version:1,completed:[],review:[]}])eq(P.normalize(raw,ids),{version:1,completed:{},rounds:0,last:null},'Malformed progress keeps the exact reset shape');
for(const attempts of [-1,0,1.5,10001])eq(Object.keys(P.normalize({version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts}}},ids).completed),[],'Invalid attempts still excluded');

/* 2. الحقول الجديدة اختيارية وتُفحص. */
const rich={version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:3,best:83,plays:2,masteredAt:'2026-10-19T10:00:00Z'},b:{at:'2026-10-18T10:00:00Z',attempts:1,best:101,plays:0,masteredAt:'never'},c:{at:'2026-10-18T10:00:00Z',attempts:1,best:1.5,plays:1.5}},rounds:0,last:null,
  review:{a:{box:0,due:1797465600000,n:1},b:{box:7,due:1,n:1},c:{box:1,due:NaN,n:1},zz:{box:0,due:1,n:1}}};
const richBefore=JSON.stringify(rich),n2=P.normalize(rich,ids,Date.UTC(2026,11,16));
eq(n2.completed.a,{at:'2026-10-18T10:00:00Z',attempts:3,best:83,plays:2,masteredAt:'2026-10-19T10:00:00Z'},'Valid best/plays/masteredAt survive');
eq(n2.completed.b,{at:'2026-10-18T10:00:00Z',attempts:1},'Out-of-range best/plays and bad date dropped, completion kept');
eq(n2.completed.c,{at:'2026-10-18T10:00:00Z',attempts:1},'Fractional best/plays dropped');
eq(Object.keys(n2.review),['a'],'Only valid review entries of course lessons survive');
eq(JSON.stringify(rich),richBefore,'Rich input not mutated');
ok(!('review' in P.normalize({version:1,review:{zz:{box:0,due:1,n:1}}},ids)),'review key omitted when nothing survives');
eq(P.normalize(n2,ids,Date.UTC(2026,11,16)),n2,'Normalization is idempotent (round trip of a new save)');

/* 3. الدرجة والنجوم من المحاولة الأولى. */
const first=n=>Array.from({length:n},()=>({credit:1})),none=n=>Array.from({length:n},()=>({credit:0}));
eq(P.score(first(6)),100,'All first-try correct = 100');eq(P.stars(100),3,'100 = 3 stars');
eq(P.score(none(5)),0,'Elimination on every task = 0');eq(P.stars(0),1,'0 = 1 star (completed, not mastered)');
eq(P.score([{credit:.5},{credit:.5}]),50,'Requeue recovery gives half credit');
eq(P.score([...first(5),{credit:0}]),83,'One miss in six = 83');eq(P.stars(83),2,'83 = 2 stars');
eq([P.stars(90),P.stars(89),P.stars(70),P.stars(69)],[3,2,2,1],'Star thresholds 90/70');eq(P.stars(undefined),0,'Unscored = 0 stars');
eq(P.score([]),0,'Empty session scores 0');eq(P.score([{credit:7}]),100,'Credit clamped to 1');

/* 4. جدول «نتذكّر»: ١ ثم ٣ ثم ٧ أيام. */
const now=new Date(2026,11,16,15,30).getTime(),day=d=>{const x=new Date(now);x.setHours(0,0,0,0);x.setDate(x.getDate()+d);return x.getTime();};
let e=P.schedule(null,'weak',now);eq(e,{box:0,due:day(1),n:1,t:now},'Weak lesson: tomorrow');
eq(P.schedule(null,'strong',now),{box:1,due:day(3),n:1,t:now},'Mastered with a miss: in 3 days');
e=P.schedule(e,'pass',now);eq(e,{box:1,due:day(3),n:2,t:now},'Pass from box 0 → 3 days');
e=P.schedule(e,'pass',now);eq(e,{box:2,due:day(7),n:3,t:now},'Pass from box 1 → 7 days');
eq(P.schedule(e,'pass',now),null,'Pass from the last box graduates');
eq(P.schedule(e,'fail',now),{box:0,due:day(1),n:4,t:now},'Fail resets to tomorrow');
eq(P.dueList({review:{x:{box:0,due:now-5,n:1},y:{box:1,due:now+86400000,n:1},z:{box:0,due:now-50,n:1}}},now),['z','x'],'Due list: only due, oldest first');
eq(P.dueList({version:1,completed:{},rounds:0,last:null},now),[],'Legacy save has nothing due');
eq(P.normalize({version:1,completed:{},rounds:0,last:null,review:{a:{box:0,due:now+400*86400000,n:1}}},ids,now).review.a.due,day(8),'A far-future due (clock skew) is clamped');

/* 5. آلة الإجابة: المديح لأول محاولة صحيحة فقط، ولا إطفاء في سؤال من خيارين. */
const J=(st,c,o)=>P.judge(st,c,o);
let r=J(null,true,{options:2});eq([r.event,r.praise,r.credit],['good',true,1],'First-try correct: praise and full credit');
for(const options of [2,3]){
  const a=J(null,false,{options});eq(a.event,'recall','First miss re-teaches ('+options+' options)');ok(a.requeue,'First miss queues the task again');
  eq(a.disable,options>=3,options===2?'Two options: nothing disabled after a miss':'Three options: the wrong pick is disabled');
  const fix=J(a.st,true,{options});eq([fix.event,fix.praise,fix.credit],['goodRetry',false,0],'Correct after a miss: no praise, no credit');
  const b=J(a.st,false,{options});eq([b.event,b.reveal,b.disable,b.st.level],['method',true,false,2],'Second miss shows the method and lights the answer');
  const again=J(b.st,false,{options});eq([again.event,again.disable,again.praise],['again',false,false],'Wrong tap after the reveal: still no disabling');
  const g=J(b.st,true,{options});eq([g.event,g.praise,g.credit],['guided',false,0],'Tap on the revealed answer: neutral line, no credit');
}
r=J(null,true,{requeue:true,options:2});eq([r.event,r.praise,r.credit],['recovered',false,.5],'Requeued task right first time: half credit, no praise');
r=J(null,false,{requeue:true,options:3});eq([r.event,r.requeue,r.disable],['method',false,false],'Miss on a requeued task: method at once, never queued twice');

/* 6. الدوال الحقيقية: record() لكل لمسة، وplan() لنهاية الجلسة. */
const items=(n,from='L')=>Array.from({length:n},(_,idx)=>({task:{choices:[{label:'a'},{label:'b'}],answer:0},idx,requeue:false,from}));
const core=n=>({items:items(n),results:Array.from({length:n},()=>({first:null,credit:0})),cur:{misses:0,level:0},missAt:null});
const T0=now,reset=c=>{c.cur={misses:0,level:0};c.missAt=null;};
{const c=core(6);for(let pos=0;pos<6;pos++){if(pos===2){ok(P.record(c,pos,false,T0,2).requeued,'Miss on task 3 of 6 queues it again');eq(P.record(c,pos,false,T0+P.TAP_GAP,2).verdict.event,'method','Second miss (after the tap gap) shows the method');eq(P.record(c,pos,true,T0+P.TAP_GAP+100,2).verdict.event,'guided','Lit answer: guided');}else eq(P.record(c,pos,true,T0,2).verdict.event,'good','First-try correct');reset(c);}
  eq(c.items.length,7,'Exactly one copy appended');ok(c.items[6].requeue&&c.items[6].idx===2,'The copy is task 3');eq(P.record(c,6,true,T0,2).verdict.event,'recovered','Returned task right first time: recovered');
  eq(P.score(c.results),92,'5 first-try + 1 recovered = 92');}
{const c=core(4);eq(P.record(c,0,false,T0,2).verdict.event,'recall','First wrong tap re-teaches');
  eq(P.record(c,0,false,T0+120,2),null,'Debounce: a second wrong tap within the gap is ignored');eq(c.cur.level,1,'Level stays at «نتذكّر معًا»');
  eq(P.record(c,0,false,T0+P.TAP_GAP,2).verdict.event,'method','A wrong tap after the gap moves on to the method');
  const d=core(4);P.record(d,0,false,T0,2);eq(P.record(d,0,true,T0+50,2).verdict.event,'goodRetry','A quick right tap after a miss is never ignored');}
{const one=core(1);ok(!P.record(one,0,false,T0,2).requeued,'One-task lesson: no immediate re-ask');
  const last=core(2);P.record(last,0,true,T0,2);reset(last);ok(!P.record(last,1,false,T0,2).requeued,'Miss on the last task is not re-asked at once');}
/* لمسة طائشة بعد «نكمل»: أي لمسة على خيار خلال ANSWER_GAP من ظهور السؤال تُهمل (صحيحة أو خاطئة)، ولا تغيّر شيئًا. */
{eq(P.ANSWER_GAP,350,'Answer taps are ignored for 350 ms after a question appears');
  for(const correct of [false,true]){const c=core(3);c.drawnAt=T0;const before=JSON.stringify(c);
    eq(P.record(c,0,correct,T0+80,2),null,'A '+(correct?'right':'wrong')+' tap 80 ms after the question appears is ignored');eq(JSON.stringify(c),before,'…and changes nothing (no miss, no score, no re-ask)');
    eq(P.record(c,0,correct,T0+P.ANSWER_GAP-1,2),null,'…up to the end of the window');ok(P.record(c,0,correct,T0+P.ANSWER_GAP,2),'A tap once the window is over counts');}
  ok(P.record(core(3),0,false,T0,2),'A session without drawnAt (older callers) is not blocked');ok(P.settled(T0,T0-5),'A clock that went back does not block taps');
  eq([P.settled(undefined,T0),P.settled(T0,T0+100),P.settled(T0,T0+400)],[true,false,true],'settled(): no draw time, inside, after the window');}
/* قاعدة الدرس القصير (تصحيح ذاتي): الخطأ الذي استدركه الطفل بنفسه = ٠٫٧٥. */
{const one=core(1);P.record(one,0,false,T0,2);eq(P.record(one,0,true,T0+P.TAP_GAP,2).credit,P.SHORT_CREDIT,'Self-fix credit in a one-task lesson');eq(P.score(one.results),75,'= 75, 2 stars, not mastered');
  const g=core(1);P.record(g,0,false,T0,2);P.record(g,0,false,T0+P.TAP_GAP,2);eq(P.record(g,0,true,T0+2*P.TAP_GAP,2).credit,0,'The lit answer earns nothing');
  const three=core(3);P.record(three,0,false,T0,2);eq(P.record(three,0,true,T0+P.TAP_GAP,2).credit,0,'Three tasks: normal rule, found after a miss = 0');}
{const L=['L','M','N'],res=(...c)=>c.map(x=>({first:x===1,credit:x}));const base={version:1,completed:{},rounds:0,last:null};
  let o=P.plan(base,{mode:'lesson',lessonId:'L',items:items(2),results:res(1,0),now,ids:L});eq([o.points,o.stars,o.mastered],[50,1,false],'Plan: 50 = 1 star, not mastered');eq(o.next.review.L,{box:0,due:day(1),n:1,t:now},'Weak lesson: review tomorrow');eq([o.next.completed.L.best,o.next.last],[50,'L'],'best and last stored');
  o=P.plan(o.next,{mode:'lesson',lessonId:'L',items:items(2),results:res(1,1),now:now+3600e3,ids:L});eq(o.next.review.L,{box:1,due:day(3),n:1,t:now+3600e3},'Weak lesson redone well the same day: 3-day check, not a pass');ok(o.next.completed.L.masteredAt,'masteredAt set');eq(o.next.completed.L.plays,2,'plays counted');
  eq(P.plan(o.next,{mode:'lesson',lessonId:'L',items:items(2),results:res(1,1),now:now+7200e3,ids:L}).next.review.L,{box:1,due:day(3),n:1,t:now+3600e3},'Replay before the review is due: the box does not move');
  eq(P.plan(o.next,{mode:'lesson',lessonId:'L',items:items(2),results:res(1,1),now:day(3)+3600e3,ids:L}).next.review.L.box,2,'Replay once due counts as a pass');
  o=P.plan(base,{mode:'lesson',lessonId:'L',items:items(4),results:res(1,1,1,1),now,ids:L});ok(!('review' in o.next)&&o.entry===null,'100 with no entry: nothing to review');
  const done={version:1,completed:{L:{at:'2026-12-01T10:00:00Z',attempts:1}},rounds:2,last:'L'};
  o=P.plan(done,{mode:'adventure',items:[{idx:0,from:'L'},{idx:1,from:'M'},{idx:2,from:null}],results:res(0,0,1),now,ids:L});
  eq([o.next.rounds,o.queued,Object.keys(o.next.review)],[3,['L'],['L']],'Adventure counts a round and queues only completed lessons');ok(!o.next.completed.M,'Adventure never completes a lesson');
  const due={version:1,completed:{L:{at:'2026-12-01T10:00:00Z',attempts:1,best:60},M:{at:'2026-12-01T10:00:00Z',attempts:1,best:85}},rounds:0,last:null,review:{L:{box:0,due:now-1,n:1},M:{box:1,due:now-1,n:1}}};
  o=P.plan(due,{mode:'review',items:[{idx:0,from:'L'},{idx:1,from:'L'},{idx:2,from:'M'}],results:res(1,1,0),now,ids:L});
  eq([o.next.review.L,o.next.review.M],[{box:1,due:day(3),n:2,t:now},{box:0,due:day(1),n:2,t:now}],'Review round: all right = pass, a miss = tomorrow');eq(o.next.completed,due.completed,'Review round never changes completed or best');}
/* موضع الجواب: السؤال المعاد ينتقل جوابه إلى موضع آخر (لا يُجاب من الذاكرة المكانية)، ولا يتكرر الموضع في سؤالين متتاليين. */
{for(const n of [2,3,4]){const task={choices:Array.from({length:n},(_,i)=>({label:String(i)})),answer:n-1};
    for(let avoid=0;avoid<n;avoid++)for(let k=0;k<60;k++){const cur={},rows=P.order(task,cur,avoid),pos=rows.findIndex(r=>r.i===task.answer);
      if(pos===avoid||rows.length!==n||new Set(rows.map(r=>r.i)).size!==n)throw new Error('order(): re-asked answer stayed at slot '+avoid+' of '+n);}checks++;
    const cur={};let last=-1;for(let k=0;k<40;k++){const pos=P.order(task,cur).findIndex(r=>r.i===task.answer);if(pos===last)throw new Error('order(): same slot twice in a row');last=pos;}checks++;}}
eq([1,2,3,10,11,97,100,103].map(P.lessonsLabel),['درسًا واحدًا','درسين','٣ دروس','١٠ دروس','١١ درسًا','٩٧ درسًا','١٠٠ درس','١٠٣ دروس'],'«أتقنت …» names the lessons with the right number agreement');
eq([1,2,3,11].map(P.waiting),['درس واحد ينتظر التذكّر','درسان ينتظران التذكّر','٣ دروس تنتظر التذكّر','١١ درسًا ينتظر التذكّر'],'Review card count agrees with the number');
eq([0,1,2,3,10,11].map(P.daysLabel),['اليوم','غدًا','بعد يومين','بعد ٣ أيام','بعد ١٠ أيام','بعد ١١ يومًا'],'Report dates agree with the number');

/* 7. «نتذكّر معًا» على محتوى الصف الثاني الحقيقي: لا تعليمات عامة («أقرأ السؤال…»)، ولا شرح يكتب الجواب. */
const course=subject=>{const html=read('g2/'+subject+'/index.html'),c={window:{}};c.window.window=c.window;vm.createContext(c);
  for(const m of html.matchAll(/<script src="([^"?]+)[^"]*"/g)){if(/profiles|early\.js|audio|en-audio|content-live/.test(m[1]))continue;vm.runInContext('var window=this.window;'+read(path.join('g2',subject,m[1])),c,{filename:m[1]});}return c.window.G1_COURSE;};
const unvowel=v=>String(v).replace(/[ً-ٰٟ]/g,'');
for(const subject of SUBJECTS){const C=course(subject),kinds={};
  for(const unit of C.units)for(const lesson of unit.lessons)for(const task of lesson.tasks){const re=P.recallPlan(task,lesson,unit.lessons);kinds[re.kind]=(kinds[re.kind]||0)+1;
    for(const st of re.steps)ok(!/^أقرأ السؤال/.test(unvowel(st.text).trim()),subject+': no generic instruction in «نتذكّر معًا» ('+lesson.id+')');}
  ok((kinds.steps||0)+(kinds.unit||0)>0,subject+': the re-teach shows real lesson steps ('+JSON.stringify(kinds)+')');}

/* 7.1 P0-1: «نتذكّر معًا» لا يقترض شرح درس آخر إلا إن كان فيه سؤال بالنص نفسه وبالبصمة نفسها (نوع المشهد، العملية، الحمل/الاستلاف، الصفر).
   مراجعات الرياضيات نصّها عام («أوجد الناتج.»)، فكان «٥٥ − ٤٤» يأخذ شرح الجمع، و«١١ + ٣٠» شرح الطرح. */
const opOf=t=>{const sc=t&&t.scene;if(!sc)return '';if(sc.operator!=null||sc.op!=null)return String(sc.operator??sc.op).replace('−','-');const v=String(sc.value||'');return [...new Set([...v].filter(ch=>'+-−×÷'.includes(ch)).map(ch=>ch==='−'?'-':ch))].join('');};
{const math=course('math');let unit=0,named={};
  for(const u of math.units)for(const l of u.lessons)for(const t of l.tasks){const re=P.recallPlan(t,l,u.lessons);if(re.kind!=='unit')continue;unit++;const src=u.lessons.find(x=>x.id===re.from),same=src.tasks.filter(x=>x.prompt===t.prompt);
    ok(same.some(x=>P.teachKey(x)===P.teachKey(t)),'math '+l.id+': the borrowed lesson has a task with the same prompt and signature ('+P.teachKey(t)+')');
    ok(same.some(x=>opOf(x)===opOf(t)&&(x.scene&&x.scene.type)===(t.scene&&t.scene.type)),'math '+l.id+': no «'+(t.scene&&t.scene.value)+'» re-taught with another operation or scene type (from '+src.id+')');
    if(t.scene&&typeof t.scene.value==='string')named[l.id+' '+t.scene.value]=src.title;}
  ok(unit>=60,'math: borrowed re-teach still used where it is safe ('+unit+' tasks)');
  for(const [k,word] of [['m2-review-2 ٥٥ − ٤٤ = ؟','طرح'],['m2-review-2 ٧٩ − ٢٢ = ؟','طرح'],['m2-book-review-2-1 ٨٧ − ٣٤ = ؟','طرح'],['m2-review-2 ١١ + ٣٠ = ؟','الجمع'],['m2-review-6 ٢١٩ − ١١٦ = ؟','طرح'],['m2-book-review-6-1 ٨٧٥ − ٣٤٢ = ؟','طرح']])
    ok(named[k]&&named[k].includes(word),'R6 case '+k+' → «'+named[k]+'»');
  for(const k of ['m2-book-review-6-1 ٧٢ − ٤٦ = ؟','m2-review-6 ٣٨ + ٢٨ = ؟','m2-review-6 ١٩ + ٢٨ = ؟','m2-review-6 ٥٧٩ + ٢٠٢ = ؟'])ok(!named[k]||!/دون/.test(named[k]),'A borrowing/carrying task never takes a «without regrouping» lesson: '+k+' → «'+named[k]+'»');}
{const ask=(value,answer)=>({prompt:'أوجد الناتج.',scene:{type:'symbol',value},choices:[{label:answer},{label:'٩٩'}],answer:0,explain:'نبدأ بالآحاد.'});
  const lesson=(id,text,...tasks)=>({id,steps:[{text}],tasks}),review={id:'rv',steps:[{text:'أجيب عن أسئلة الوحدة.'}],tasks:[]};
  const add=lesson('add','نجمع الآحاد ثم العشرات.',ask('٣٣ + ٢٢ = ؟','٥٥')),sub=lesson('sub','نطرح الآحاد ثم العشرات.',ask('٧٧ − ٢٢ = ؟','٥٥')),carry=lesson('carry','نجمع الآحاد، ونحمل العشرة.',ask('٣٨ + ٢٧ = ؟','٦٥'));
  let r=P.recallPlan(ask('٨٨ − ٣٣ = ؟','٥٥'),review,[review,add]);eq(r.kind,'explain','Same prompt and same answer, other operation: no borrowed lesson (own explanation)');
  r=P.recallPlan(ask('٨٨ − ٣٣ = ؟','٥٥'),review,[review,add,sub]);eq([r.kind,r.from],['unit','sub'],'…and the subtraction lesson is found');
  eq(P.recallPlan(ask('٤٦ + ١٩ = ؟','٦٥'),review,[review,add]).kind,'explain','A carrying task does not take «without carrying»');
  eq(P.recallPlan(ask('٤٦ + ١٩ = ؟','٦٥'),review,[review,add,carry]).from,'carry','…but takes the carrying lesson');
  const add2=lesson('add2','طريقة أخرى للجمع.',ask('٤٢ + ١٣ = ؟','٥٥'));
  eq(P.recallPlan(ask('٢١ + ١٤ = ؟','٣٥'),review,[review,add,add2]).kind,'explain','Same prompt and signature in two lessons, nothing to choose: no borrowing');
  eq(P.recallPlan(ask('٢١ + ٣٤ = ؟','٥٥'),review,[review,add,add2]).from,'add','…the same answer decides');
  eq(P.recallPlan(ask('٤٢ + ١٣ = ؟','٥٥'),review,[review,add,add2]).from,'add2','…and an identical task (same scene) decides first');
  eq(P.recallPlan({...ask('٤١٧ + ٠ = ؟','٤١٧'),explain:'إضافة الصفر تبقي العدد كما هو.'},review,[review,add]).kind,'explain','Adding zero is not taught by plain addition');
  eq([P.teachKey(ask('٥٥ − ٤٤ = ؟')),P.teachKey(ask('٧٢ − ٤٦ = ؟')),P.teachKey(ask('٥ − ٥ = ؟')),P.teachKey({scene:{type:'column-operation',a:38,b:27,op:'+'}}),P.teachKey({scene:{type:'operation',left:7,right:4,operator:'-'}}),P.teachKey({prompt:'أي عدد أكبر؟'})],
    ['symbol|-|r|','symbol|-|R|','symbol|-|r|0','column-operation|+|R|','operation|-|r|','|||'],'teachKey(): type, operation, regrouping, zero');}

/* 7.2 P1-1: بعد الخطأ الأول لا تُكرّر جملة واحدة في التلميح واللوحة، والنص قصير. */
const flatT=v=>unvowel(String(v??'')).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]).replace(/[\s.،,:;؛!؟?«»"'()\-–—]/g,'');
const sentences=v=>(String(v??'').match(/[^.!؟?:]+[.!؟?:]*/g)||[]).map(flatT).filter(x=>x.length>15);
const loopText=vm.runInNewContext('({'+source.match(/const LOOP_TEXT=\{([^}]*)\}/)[1]+'})');
const afterMiss={};
for(const subject of SUBJECTS){const C=course(subject);let n=0,sum=0,max=0,shared=0,hinted=0;
  for(const u of [...C.units,{lessons:C.foundations||[]}])for(const l of u.lessons)for(const t of l.tasks)for(const pick of t.choices.keys()){if(pick===t.answer)continue;
    const re=P.recallPlan(t,l,u.lessons),fit=P.recallFeedback((t.choices[pick].why)||t.hint||l.hint||'',re.steps),panel=fit.steps.map(st=>flatT(st.text)).join('|');
    if(fit.hint)hinted++;if(sentences(fit.hint).some(x=>panel.includes(x))||fit.steps.some(st=>flatT(st.text).length>15&&flatT(fit.hint).includes(flatT(st.text))))shared++;
    ok(re.steps.length===0||fit.steps.length>0,subject+' '+l.id+': the panel never empties');ok(fit.steps.every(st=>re.steps.includes(st)),subject+' '+l.id+': the panel only narrows');
    const text=(loopText.retry+' '+(fit.hint?loopText.hintLead+' '+fit.hint:fit.steps.length?'':loopText.tryOther)+' '+(fit.steps.length?loopText.recall+' '+fit.steps.map(st=>st.text).join(' '):'')).trim();
    n++;sum+=text.length;max=Math.max(max,text.length);}
  eq(shared,0,subject+': feedback and «نتذكّر معًا» share no sentence longer than 15 letters');afterMiss[subject]={avg:Math.round(sum/n),max,hinted};}
ok(Object.values(afterMiss).every(x=>x.avg<=230&&x.max<=420),'Text after one miss stays short '+JSON.stringify(afterMiss));
{const steps=[{text:'هَذَا عَلَمُ فِلَسْطِينَ. أَلْوَانُهُ الْأَسْوَدُ وَالْأَبْيَضُ.'},{text:'نَرْسُمُ الْعَلَمَ.'}];
  eq(P.recallFeedback('ارْجِعْ إِلَى فِكْرَةِ الشَّرْحِ: هَذَا عَلَمُ فِلَسْطِينَ. أَلْوَانُهُ الْأَسْوَدُ وَالْأَبْيَضُ.',steps),{hint:'',steps:[steps[0]]},'A hint that repeats a step: no hint, the panel shows that step');
  eq(P.recallFeedback('تَذَكَّرِ الْقَاعِدَةَ: أَلْوَانُهُ الْأَسْوَدُ وَالْأَبْيَضُ. انْظُرْ إِلَى أَعْلَى الْعَلَمِ.',steps),{hint:'تَذَكَّرِ الْقَاعِدَةَ: انْظُرْ إِلَى أَعْلَى الْعَلَمِ.',steps:[steps[0]]},'Only the repeated sentence leaves the hint; its lead-in stays with what is left');
  eq(P.recallFeedback('ارْجِعْ إِلَى هَذِهِ الْجُمْلَةِ: «قَالَ يَاسِرٌ: نَسْأَلُ الْجَدَّ.»',[{text:'قَالَ يَاسِرٌ: نَسْأَلُ الْجَدَّ.'}]).hint,'','A quoted sentence with its own colon is still recognised');
  eq(P.recallFeedback('انْظُرْ إِلَى الْأَلْوَانِ.',steps),{hint:'انْظُرْ إِلَى الْأَلْوَانِ.',steps},'A hint that repeats nothing is kept whole');
  eq(P.recallFeedback('هَذَا عَلَمُ فِلَسْطِينَ.',[]),{hint:'هَذَا عَلَمُ فِلَسْطِينَ.',steps:[]},'No panel: the hint is kept');}

/* 8. حرّاس المصدر. */
const body=source.slice(source.indexOf('  function answer(index){'),source.indexOf("  app.addEventListener('click'"));
ok(body.length>1500&&body.includes('function conclude('),'answer() and conclude() found');
eq((body.match(/أحسن|رائع/g)||[]).length,1,'Praise written once in answer()/conclude()');ok(/feedback\.innerHTML=ev==='good'\?'أحسنت! '/.test(body),'«أحسنت!» only on the first-try branch');
eq((body.match(/\.disabled=true/g)||[]).length,2,'Two disabling sites in answer()');ok(/if\(verdict\.disable\)\{picked\.disabled=true/.test(body),'A wrong pick is disabled only when judge() allows it (3+ options)');
ok(/record\(session,pos,index===task\.answer,Date\.now\(\),options\);[\s\S]{0,260}if\(!step\)return;session\.attempts\+\+/.test(body),'answer() is driven by record(), and an ignored double tap counts nothing');
ok(/function answer\(index\)\{if\(!session\|\|session\.answered\|\|session\.busy\|\|!settled\(session\.drawnAt,Date\.now\(\)\)\)return;/.test(body),'answer() ignores a tap within ANSWER_GAP of the question appearing (P1-2)');
ok(/recallFeedback\([^;]*re\.steps\),hint=fit\.hint;re\.steps=fit\.steps;/.test(body)&&body.indexOf('recallFeedback(')<body.indexOf("feedback.className='g1-feedback g1-retry'"),'The hint is fitted to the panel before the feedback is written (P1-1)');
ok(/recallPlan\(task,source,/.test(body),'«نتذكّر معًا» uses recallPlan()');ok(/target\.classList\.add\('g1-reveal'\);target\.setAttribute\('aria-describedby',feedback\.id\)/.test(body),'Second miss lights the answer, described by the method text');
ok(/next\.focus\(\);/.test(body)&&!/next\.focus\(\{preventScroll/.test(body),'Next button is focused without preventScroll');
ok(/<div class="g1-actionbar">'\+\(task\?button\('نكمل /.test(source),'Next lives in the sticky action bar');ok(/\.g1-actionbar\{position:sticky;bottom:0/.test(css),'Action bar is sticky at the bottom of the dialog');
ok(!/env\(safe-area-inset-bottom/.test(css.slice(css.indexOf('(ll2'))),'No safe-area padding inside the floating dialog');
const fin=source.slice(source.indexOf('  async function finish() {'),source.indexOf('  function nextStage(){'));
ok(/out=plan\(state,\{mode:current\.mode/.test(fin),'finish() delegates every decision to plan()');
ok(/const ok=await save\(JSON\.stringify\(next\)\);if\(ok\)state=next;\s*if\(session!==current/.test(fin),'Save-on-close: state updated as soon as the save succeeds, even if the dialog was closed');
ok(/function nextStage\(\)\{if\(!session\|\|session\.busy\)return;if\(Date\.now\(\)-\(session\.drawnAt\|\|0\)<TAP_GAP\)return;/.test(source),'«هَيّا نجرّب» ignores a second tap within the tap gap');
ok(/session\.cur=\{misses:0,level:0\};session\.missAt=null;session\.drawnAt=Date\.now\(\);/.test(source),'drawStage resets the tap guards');
ok(/addEventListener\('cancel',\(\)=>\{const ended=session;[^}]*if\(ended&&ended\.saved\)/.test(source),'Esc after a saved finish re-renders home');
{const beginBody=source.slice(source.indexOf('  function begin('),source.indexOf('  const currentItem='));eq((source.match(/addEventListener\('cancel'/g)||[]).length,1,'One cancel listener in the engine');
  ok(!/addEventListener/.test(beginBody)&&source.slice(source.indexOf('  function render() {'),source.indexOf('  function closeSession(')).includes("addEventListener('cancel'"),'…registered when the dialog is drawn, not once more per lesson');}
ok(/<div data-recall aria-live="polite"><\/div>/.test(source),'The «نتذكّر معًا» panel is announced (aria-live)');
ok(/choiceOrder=task\?order\(task,session,item\.requeue\?item\.slot:undefined\):\[\];if\(task\)item\.slot=/.test(source),'Choices are placed by order(); a re-asked task avoids its first slot');
ok(/mode==='review'\?LOOP_TEXT\.reviewKicker:/.test(source),'Review round kicker differs from its title');
/* الصوت: محرّك الصف الثاني لا يشغّل صوتًا تلقائيًا (لا تسجيلات عربية له)، فلا شيء يتجاوز «الصوت متوقف»؛ ولا صوت مولَّد. */
ok(!/\bAU\.|G1_AUDIO|speechSynthesis|new Audio|\.play\(|autoplay/.test(source),'g2 engine plays no feedback audio and never generates speech');

/* 9. نصوص الحلقة: لا مديح بعد خطأ، و«أحسنت» في النهاية لثلاث نجوم فقط، وكل عبارة مدرجة في ملاحظات الصوت. */
const loop=vm.runInNewContext('({'+source.match(/const LOOP_TEXT=\{([^}]*)\}/)[1]+'})');
for(const key of ['retry','later','recall','method','tapIt','goodRetry','recovered','answerIs','guided','again'])ok(!/أحسن|رائع|أَحْسَن|رَائِع/.test(loop[key]),'No praise after a miss: '+key);
for(const key of ['done2','done1','roundDone2','roundDone1'])ok(!/أحسنت|رائع/.test(loop[key]),'No first-try praise below three stars: '+key);ok(/أحسنت/.test(loop.done3),'Three stars keep g2’s «أحسنت، أتممت الخطوة!»');
for(const key of ['retry','later','recall','method','tapIt','goodRetry','recovered','answerIs','guided','again'])ok(/[ً-ْ]/.test(loop[key]),'Voweled like g2 feedback: '+key);
const listed=new Set([...(audioNotes.match(/Not recorded[^\n]*\n([\s\S]*?)\n\n/)||[,''])[1].matchAll(/`([a-zA-Z0-9]+)`/g)].map(m=>m[1]));
eq([...listed].sort(),Object.keys(loop).sort(),'g2/shared/AUDIO.md lists every learning-loop line as not recorded');
const rows=Object.fromEntries([...audioNotes.matchAll(/^\| ([a-zA-Z0-9]+) \|[^|\n]*\| ([^|\n]+) \|$/gm)].map(m=>[m[1],m[2].trim()]));
for(const [key,text] of Object.entries(loop))eq(rows[key],text,'AUDIO.md has the exact text of '+key);
for(const n of [1,2,3,11])ok(audioNotes.includes(P.lessonsLabel(n))&&audioNotes.includes(P.waiting(n)),'AUDIO.md lists the counted lines for '+n);
for(const [key,text] of Object.entries(loop))if(!['done3','mastered'].includes(key))ok(/[ً-ْ]/.test(text),'New loop line is voweled: '+key);
ok(!/[ً-ْ]/.test(loop.done3+loop.mastered),'done3 and «أتقنت» stay unvoweled (they would have to choose أَتْمَمْتَ/أَتْمَمْتِ)');
ok(unvowel(loop.done1).includes('نعيده')&&!unvowel(loop.noteAgain).includes('نعيده'),'The 1-star heading and its note do not both say «نعيده»');
ok(loop.reviewKicker!==loop.reviewIntro,'Review kicker and title differ');
for(const old of ['نعيده مرة أخرى، فنفهمه أكثر','أفضل نتيجة لنا في هذا الدرس',"'نتذكّر ما تعلّمنا'",'<span>نتذكّر الآن</span>',"'نتذكّره</span>'",'<span>نحاول مرة أخرى</span>','<span>الدرس التالي</span>',' نجومي: '])ok(!source.includes(old),'No hard-coded loop line left outside LOOP_TEXT: '+old);

/* 10. رقم الإصدار (ll2) في الصفحات وعمّال الخدمة الأربعة. */
for(const subject of SUBJECTS){const html=read('g2/'+subject+'/index.html'),sw=read('g2/'+subject+'/sw.js');
  ok(html.includes('../shared/early.js?v=ll2')&&html.includes('../shared/early.css?v=ll2'),subject+': page loads ll2');
  ok(/"\.\.\/shared\/early\.js\?v=ll2(-\w+)*"/.test(sw)&&/"\.\.\/shared\/early\.css\?v=ll2(-\w+)*"/.test(sw)&&/const V='[^']*-ll2(-\w+)*'/.test(sw),subject+': worker caches ll2 (later tokens may follow)');}

/* 11. jsdom: كل درس في المواد الأربع، مع خطأ في كل سؤال (وخطأين في كل ثالث سؤال)، كما فعل المراجع R2 في الصف الأول. */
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

let jsdom;try{jsdom=require('jsdom');}catch(_){console.log('g2-learning-loop ok: '+checks+' checks (pure checks, text after one miss '+JSON.stringify(afterMiss)+')');
  console.log('  SKIPPED (extra): jsdom lesson drive — jsdom is not installed. Run: NODE_PATH=<folder with jsdom> node tests/g2-learning-loop.cjs');process.exit(0);}
const NOW=new Date(2026,11,16,9,0).getTime();
function boot(subject,saved,opts={}){
  const errors=[],vc=new jsdom.VirtualConsole();vc.on('jsdomError',err=>errors.push(String(err&&err.message||err)));
  const dom=new jsdom.JSDOM('<!doctype html><body class="g1-page"><div id="app"></div></body>',{url:'https://bustankids.test/g2/'+subject+'/#/home',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
  const w=dom.window;w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  w.Element.prototype.scrollIntoView=function(){};w.matchMedia=()=>({matches:false});w.__now=opts.now||NOW;w.Date.now=()=>w.__now;
  const store={value:saved===undefined?null:saved,writes:[]},delay=opts.delay||0;
  for(const m of read('g2/'+subject+'/index.html').matchAll(/<script src="([^"?]+)[^"]*"/g)){if(/profiles\.js|content-live/.test(m[1]))continue;
    if(m[1].endsWith('early.js'))w.PROFILES={ready:Promise.resolve(true),PER:[w.G1_COURSE.key],error:()=>'',current:()=>({id:'s1',name:'سارة'}),readProgress:()=>store.value,
      writer:key=>v=>new Promise(res=>{const go=()=>{if(key===w.G1_COURSE.key){store.value=v;store.writes.push(JSON.parse(v));}res(true);};delay?setTimeout(go,delay):go();})};
    try{w.eval(read(path.join('g2',subject,m[1])));}catch(err){errors.push(m[1]+': '+err.message);}}
  const app=w.document.getElementById('app'),q=s=>app.querySelector(s),qa=s=>[...app.querySelectorAll(s)];
  const click=el=>{if(!el)throw new Error('missing element');w.__now+=1000;el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));};
  return {w,store,app,q,qa,click,errors,tick:()=>new Promise(res=>setTimeout(res,delay+5))};}
const arDigits=v=>String(v??'').replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
/* السؤال المعروض: نصّه وتسميات أزراره بترتيب data-answer. */
function shownTask(h,pool){const prompt=h.q('.g1-step-text').textContent,labels=h.qa('[data-answer]').sort((a,b)=>a.dataset.answer-b.dataset.answer).map(b=>{const t=b.querySelector('bdi');return (t||b).textContent.trim();});
  const same=pool.filter(t=>arDigits(t.prompt)===prompt&&t.choices.length===labels.length&&t.choices.every((c,i)=>arDigits(c.label).trim()===labels[i]));
  /* سؤالان بالنص والخيارات نفسها ومشهدان مختلفان («ما اسم الشكل المرسوم؟»): نميّز بالمشهد المرسوم. */
  if(same.length<2)return same[0]||null;const stage=h.q('.g1-stage').innerHTML;const drawn=v=>{const d=h.w.document.createElement('div');d.innerHTML=h.w.G1_ART.scene(v);return d.innerHTML;};return same.find(t=>t.scene&&stage.includes(drawn(t.scene)))||same[0];}
const fb=h=>h.q('[data-activity-feedback]');
const PRAISE=/أحسنت|رائع/;
(async()=>{
  for(const subject of SUBJECTS){
    const h=boot(subject,null);await h.tick();const C=h.w.G1_COURSE,pool=[...C.units,{lessons:C.foundations||[]}].flatMap(u=>u.lessons.flatMap(l=>l.tasks));
    let finished=0,tasksSeen=0,twoOption=0;const heads={};
    const playOne=async lesson=>{h.click(h.q('[data-lesson="'+lesson.id+'"]'));for(let i=0;i<lesson.steps.length;i++)h.click(h.q('.g1-actionbar [data-action="next"]'));
      let k=0;while(h.q('[data-step-caption]')&&k++<40){const task=shownTask(h,pool);assert.ok(task,subject+'/'+lesson.id+': task on screen found');tasksSeen++;
        const again=h.q('.g1-stage').classList.contains('g1-stage-again'),wrong=[...task.choices.keys()].filter(i=>i!==task.answer);
        /* P1-2: لمسة طائشة 80 ms بعد ظهور السؤال لا تُحسب. */
        h.w.__now+=80;h.q('[data-answer="'+wrong[0]+'"]').dispatchEvent(new h.w.MouseEvent('click',{bubbles:true}));
        assert.ok(fb(h).textContent===''&&!h.q('.g1-shake'),subject+'/'+lesson.id+': a stray tap right after the question appears is ignored');
        h.click(h.q('[data-answer="'+wrong[0]+'"]'));const f1=fb(h);
        assert.ok(/g1-retry|g1-method/.test(f1.className)&&!PRAISE.test(f1.textContent),subject+'/'+lesson.id+': a miss is never praised');
        if(f1.className.includes('g1-retry')){const panel=(h.q('[data-recall]').textContent||''),pf=flatT(panel);assert.ok(!sentences(f1.textContent).some(x=>pf.includes(x)),subject+'/'+lesson.id+': feedback and panel share no sentence');}
        if(!again){assert.equal(h.q('[data-answer="'+wrong[0]+'"]').disabled,task.choices.length>=3,subject+'/'+lesson.id+': only 3+ option tasks disable the wrong pick');if(task.choices.length===2)twoOption++;}
        if(again||k%3===0){if(!again)h.click(h.q('[data-answer="'+(wrong[1]??wrong[0])+'"]'));
          assert.ok(fb(h).className.includes('g1-method')&&h.q('.g1-reveal')&&Number(h.q('.g1-reveal').dataset.answer)===task.answer,subject+'/'+lesson.id+': second miss shows the method and lights the answer');}
        h.click(h.q('[data-answer="'+task.answer+'"]'));
        assert.ok(!PRAISE.test(fb(h).textContent)&&!h.q('[data-action="next"]').hidden,subject+'/'+lesson.id+': no praise after a miss, and «نكمل» opens');
        h.click(h.q('[data-action="next"]'));await h.tick();}
      await h.tick();const fin=h.q('.g1-finish');assert.ok(fin,subject+'/'+lesson.id+': lesson reaches the finish screen');
      const head=fin.querySelector('h2').textContent;heads[head]=(heads[head]||0)+1;assert.ok(!PRAISE.test(head)||fin.classList.contains('g1-finish-3'),subject+': «أحسنت» heading only at three stars');
      finished++;h.click(h.q('[data-action="finish"]'));await h.tick();};
    for(const term of [1,2]){h.click(h.q('[data-action="term"][data-term="'+term+'"]'));for(const lesson of C.units.filter(u=>u.term===term).flatMap(u=>u.lessons)){await playOne(lesson);h.click(h.q('[data-action="term"][data-term="'+term+'"]'));}}
    h.w.location.hash='/basics';await h.tick();for(const lesson of C.foundations||[]){await playOne(lesson);h.w.location.hash='/basics';await h.tick();}
    const lessonCount=C.units.flatMap(u=>u.lessons).length+(C.foundations||[]).length,saved=JSON.parse(h.store.value);
    eq(finished,lessonCount,subject+': every lesson finished with a miss on every task');eq(Object.keys(saved.completed).length,lessonCount,subject+': every lesson saved as completed');
    ok(Object.values(saved.completed).every(r=>Number.isInteger(r.best)&&r.best<P.MASTERY&&r.plays===1),subject+': scored below mastery after a miss on every task');
    eq(Object.keys(saved.review||{}).length,lessonCount,subject+': every missed lesson is queued for «نتذكّر»');eq(P.normalize(saved,Object.keys(saved.completed),h.w.__now),saved,subject+': the save round-trips through normalize');
    eq(h.errors,[],subject+': no script errors');ok(tasksSeen>lessonCount,subject+': '+tasksSeen+' tasks played ('+twoOption+' with two options)');
    console.log('  '+subject+': '+finished+' lessons, '+tasksSeen+' tasks with a miss, finish headings '+JSON.stringify(heads));
  }
  /* سيناريوهات: حفظ قديم، أول محاولة صحيحة، بطاقة «نتذكّر» وجولتها، المغامرة، الإغلاق أثناء الحفظ، النقر المزدوج. */
  const C=course('math'),u1=C.units[0],L0=u1.lessons[0],L1=u1.lessons[1];
  {const legacySave=JSON.stringify({version:1,completed:{[L0.id]:{at:'2026-10-18T10:00:00Z',attempts:2}},rounds:1,last:L0.id}),h=boot('math',legacySave);await h.tick();
    eq(h.store.writes.length,0,'Legacy save loads with no write');ok(h.q('.g1-summary-stars').textContent.includes(loopText.myStars+' ١'),'Legacy completion counts one star');ok(h.q('[data-lesson="'+L0.id+'"]').classList.contains('g1-done'),'Legacy lesson keeps its check mark');ok(!h.q('.g1-review-card'),'Legacy save: no review card');
    h.click(h.q('[data-lesson="'+L1.id+'"]'));for(let i=0;i<L1.steps.length;i++)h.click(h.q('[data-action="next"]'));
    let t=shownTask(h,L1.tasks);h.click(h.q('[data-answer="'+t.answer+'"]'));ok(/^أحسنت!/.test(fb(h).textContent)&&fb(h).className.includes('g1-success'),'First-try correct: «أحسنت!» and the explanation');
    while(h.q('[data-step-caption]')){h.click(h.q('[data-action="next"]'));await h.tick();if(!h.q('[data-step-caption]'))break;t=shownTask(h,L1.tasks);h.click(h.q('[data-answer="'+t.answer+'"]'));}
    await h.tick();ok(h.q('.g1-finish-3'),'All first-try correct: three stars');const s=JSON.parse(h.store.value);eq([s.completed[L1.id].best,s.completed[L0.id]],[100,{at:'2026-10-18T10:00:00Z',attempts:2}],'New lesson scored 100, legacy record untouched');ok(!s.review,'Nothing to review after a perfect lesson');}
  {const due={version:1,completed:{[L0.id]:{at:'2026-12-10T10:00:00Z',attempts:3,best:50}},rounds:0,last:L0.id,review:{[L0.id]:{box:0,due:NOW-1000,n:1}}},h=boot('math',JSON.stringify(due));await h.tick();
    ok(h.q('.g1-review-card')&&h.q('.g1-review-card').textContent.includes('درس واحد ينتظر التذكّر'),'Due lesson: review card on the subject home');ok(h.q('[data-lesson="'+L0.id+'"]').classList.contains('g1-due'),'Due lesson node carries «نتذكّره»');
    h.click(h.q('[data-action="review"]'));let n=0;while(h.q('[data-step-caption]')&&n++<10){const t=shownTask(h,L0.tasks);h.click(h.q('[data-answer="'+t.answer+'"]'));h.click(h.q('[data-action="next"]'));await h.tick();}
    await h.tick();const s=JSON.parse(h.store.value);eq(n,P.REVIEW_PER_LESSON,'Review round: two tasks of the due lesson, no teaching steps');eq(s.review[L0.id].box,1,'Review passed: next box (3 days)');eq(s.completed,due.completed,'Review round never changes completed or best');}
  {const h=boot('math',null);await h.tick();h.w.location.hash='/play';await h.tick();h.click(h.q('[data-action="adventure"]'));
    let n=0;while(h.q('[data-step-caption]')&&n++<10){const t=shownTask(h,u1.lessons.flatMap(l=>l.tasks));h.click(h.q('[data-answer="'+t.choices.findIndex((c,i)=>i!==t.answer)+'"]'));h.click(h.q('[data-answer="'+t.answer+'"]'));h.click(h.q('[data-action="next"]'));await h.tick();}
    await h.tick();const s=JSON.parse(h.store.value);eq([s.rounds,Object.keys(s.completed).length,s.review],[1,0,undefined],'Adventure: a round, no completion, unstarted lessons not queued');ok(h.q('.g1-finish').textContent.includes(loopText.noteAdventureMiss),'Adventure note makes no false promise');}
  {const h=boot('math',null,{delay:200});await h.tick();const play=async lesson=>{h.click(h.q('[data-lesson="'+lesson.id+'"]'));for(let i=0;i<lesson.steps.length;i++)h.click(h.q('[data-action="next"]'));
      for(let k=0;k<lesson.tasks.length;k++){const t=shownTask(h,lesson.tasks);h.click(h.q('[data-answer="'+t.answer+'"]'));h.click(h.q('[data-action="next"]'));}};
    await play(L0);h.q('#g1-lesson-dialog').dispatchEvent(new h.w.Event('cancel'));await new Promise(r=>setTimeout(r,260));
    ok(h.q('[data-lesson="'+L0.id+'"]').classList.contains('g1-done'),'Esc during the save: home shows the lesson as done');
    await play(L1);await new Promise(r=>setTimeout(r,260));const s=JSON.parse(h.store.value);ok(s.completed[L0.id]&&s.completed[L1.id],'Save-on-close: the next lesson does not erase the first');}
  {const h=boot('math',null);await h.tick();h.click(h.q('[data-lesson="'+L0.id+'"]'));for(let i=0;i<L0.steps.length;i++)h.click(h.q('[data-action="next"]'));
    const t=shownTask(h,L0.tasks),wrong=[...t.choices.keys()].filter(i=>i!==t.answer);h.click(h.q('[data-answer="'+wrong[0]+'"]'));
    const second=h.q('[data-answer="'+wrong[0]+'"]').disabled?h.q('[data-answer="'+wrong[1]+'"]'):h.q('[data-answer="'+wrong[0]+'"]');h.w.__now+=120;second.dispatchEvent(new h.w.MouseEvent('click',{bubbles:true}));
    ok(fb(h).className.includes('g1-retry')&&!h.q('.g1-reveal'),'Double tap on a wrong answer stays at «نتذكّر معًا» (debounce)');
    const h2=boot('math',null);await h2.tick();h2.click(h2.q('[data-lesson="'+L0.id+'"]'));h2.w.__now+=120;h2.q('[data-action="next"]').dispatchEvent(new h2.w.MouseEvent('click',{bubbles:true}));
    ok(L0.steps.length>1&&h2.q('[data-step-caption]').textContent.startsWith('الخطوة ١ '),'A second tap on «هَيّا نجرّب» within the gap does not skip a teaching step');}
  console.log('g2-learning-loop ok: '+checks+' checks');
})().catch(err=>{console.error(err);process.exit(1);});
