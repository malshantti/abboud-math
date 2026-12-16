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
for(const k of ['normalize','score','stars','schedule','dueList','judge'])ok(typeof P[k]==='function','Exported helper: '+k);
eq(P.MASTERY,80,'Mastery threshold 80');

/* 1. حفظ قديم: يبقى كما هو، ولا يُضاف مفتاح review، وشكل البيانات التالفة كما كان تمامًا. */
const ids=['a','b','c'];
const legacy={version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:2},zz:{at:'2026-10-18T10:00:00Z',attempts:1}},rounds:4,last:'a'};
const legacyBefore=JSON.stringify(legacy),n1=P.normalize(legacy,ids);
eq(n1,{version:1,completed:{a:{at:'2026-10-18T10:00:00Z',attempts:2}},rounds:4,last:'a'},'Legacy save loads unchanged, foreign id dropped, no new keys');
ok(!('review' in n1),'No review key for a legacy save');eq(JSON.stringify(legacy),legacyBefore,'Input not mutated');
eq(P.normalize(JSON.stringify(legacy),ids),n1,'String input parses the same');
for(const raw of [null,[],{},'{bad',JSON.stringify({version:2}),{version:'1'},{version:1,review:'x'}])eq(P.normalize(raw,ids),raw&&raw.version===1?{version:1,completed:{},rounds:0,last:null}:{version:1,completed:{},rounds:0,last:null},'Malformed progress keeps the exact reset shape');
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
let e=P.schedule(null,'weak',now);eq(e,{box:0,due:day(1),n:1},'Weak lesson: tomorrow');
eq(P.schedule(null,'strong',now),{box:1,due:day(3),n:1},'Mastered with a miss: in 3 days');
e=P.schedule(e,'pass',now);eq(e,{box:1,due:day(3),n:2},'Pass from box 0 → 3 days');
e=P.schedule(e,'pass',now);eq(e,{box:2,due:day(7),n:3},'Pass from box 1 → 7 days');
eq(P.schedule(e,'pass',now),null,'Pass from the last box graduates');
eq(P.schedule(e,'fail',now),{box:0,due:day(1),n:4},'Fail resets to tomorrow');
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

/* 6. محاكاة درس: ستة أسئلة، خطأ مرتين في سؤال، ثم عاد في النهاية فأُجيب صحيحًا. */
{const results=first(6).map(()=>({first:null,credit:0}));const play=(idx,taps,opts)=>{let st=null;for(const c of taps){const v=J(st,c,opts);st=v.st;if(!opts.requeue&&results[idx].first===null)results[idx].first=v.event==='good';results[idx].credit=Math.max(results[idx].credit,v.credit);if(v.done)return v;}};
  for(let i=0;i<6;i++)play(i,i===2?[false,false,true]:[true],{options:2});play(2,[true],{options:2,requeue:true});
  eq(P.score(results),92,'Simulated lesson: 5 first-try + 1 recovered = 92');eq(results.filter(x=>x.first===false).length,1,'First-try record kept for the missed task');}

/* 7. حرّاس المصدر: المديح ومنع الإطفاء في answer()، والشريط الثابت، والصفر. */
const body=source.slice(source.indexOf('  function answer(index){'),source.indexOf('  function currentTask(){'));
ok(body.length>500,'answer() found');
eq((body.match(/ENGINE\.good/g)||[]).length,1,'ENGINE.good used once in answer()');ok(/ev==='good'\?\[\{text:AU\.ENGINE\.good/.test(body),'ENGINE.good only on the first-try branch');
eq((body.match(/رائع/g)||[]).length,1,'«رائع» written once in answer()');ok(/ev==='good'\?'رائع! '/.test(body),'«رائع» only on the first-try branch');
eq((body.match(/\.disabled=true/g)||[]).length,2,'Two disabling sites in answer()');ok(/if\(verdict\.disable\)\{picked\.disabled=true/.test(body),'A wrong pick is disabled only when judge() allows it');
ok(/next\.focus\(\);/.test(body)&&!/next\.focus\(\{preventScroll/.test(body),'Next button is focused without preventScroll');
ok(/<div class="g1-actionbar">'\+\(task\?\(task\.kind==='build'\?button\('أتحقق/.test(source),'Check and Next live in the action bar');
ok(/\.g1-actionbar\{position:sticky;bottom:0/.test(css),'Action bar is sticky at the bottom of the dialog');
ok(/countHTML=n=>n===0\?'<span class="g1-zero">/.test(source)&&/<small>صفر<\/small>/.test(source),'Lone zero rendered as a mark with the word «صفر»');
ok(/\.g1-zero-mark\{[^}]*transform:rotate\(45deg\)/.test(css),'Zero mark is a visible lozenge');
ok(source.includes('concat(unit.bank||[])'),'Adventure pool still includes the math bank');
const fin=source.slice(source.indexOf('  async function finish() {'),source.indexOf('  function nextStage(){'));
ok(/points<MASTERY\)put\(id,schedule\(review\[id\]\|\|null,'weak'/.test(fin),'Weak lesson enters the review queue');
ok(/rec\.best=Math\.max\(/.test(fin)&&/rec\.plays=/.test(fin)&&/rec\.masteredAt=iso/.test(fin),'Finish stores best, plays and masteredAt');
ok(/if\(Object\.keys\(review\)\.length\)next\.review=review;else delete next\.review/.test(fin),'review key is written only when non-empty');

/* 8. الصوت: كل عبارة يشغّلها المحرّك موجودة في ENGINE، مشكولة، ولا تخاطب الولد وحده؛ «رائع» لا تظهر تحت ثلاث نجوم. */
const loop=vm.runInNewContext('({'+source.match(/const LOOP_TEXT=\{([^}]*)\}/)[1]+'})');
for(const key of new Set([...source.matchAll(/engine\('([a-zA-Z0-9]+)'\)/g)].map(m=>m[1])))ok(typeof AU.ENGINE[key]==='string','Engine phrase exists: '+key);
for(const key of Object.keys(loop))if(key!=='done3')ok(typeof AU.ENGINE[key]==='string','Display line has a phrase to record: '+key);
for(const [key,text] of Object.entries(AU.ENGINE)){ok(/[ً-ْ]/.test(text),'Voweled engine phrase: '+key);ok(!/أَحْسَنْتَ|أَنْتَ\b|حَاوِلْ|اِخْتَرْ/.test(text),'Engine phrase suits girls and boys: '+key);}
for(const key of ['done1','done2','roundDone1','roundDone2','goodRetry','recovered','guided','answerIs','method','tapIt','buildIt'])ok(!/رائع/.test(loop[key])&&!/رَائِع/.test(AU.ENGINE[key]),'No «رائع» in: '+key);
eq(loop.done3,'رائع! أتممنا الخطوة.','Three-star line reuses the recorded «رائع! أتممنا الخطوة.»');eq(AU.ENGINE.done,'رَائِعٌ! أَتْمَمْنَا الْخُطْوَةَ.','Recorded three-star clip unchanged');

console.log('early-learning-loop ok: '+checks+' checks');
