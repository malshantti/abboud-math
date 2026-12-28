/* أنشطة الصف الثاني: خطوة واحدة في الشاشة، وحفظ مستقل لكل طفل. */
(() => {
  'use strict';
  const ar=value=>String(value??'').replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const shown=value=>esc(ar(value));
  const direction=value=>/^\s*[<>=]\s*$/.test(String(value))||/[ء-يٮ-ۓ٠-٩]/.test(String(value))?'rtl':'ltr'; // الرياضيات من اليمين كالكتاب
  /* حلقة التعلّم (ll2، منقولة من محرّك الصف الأول): الدرجة من المحاولة الأولى، والنجوم، والإتقان، ومراجعة متباعدة «نتذكّر».
     كل الحقول الجديدة اختيارية داخل version:1، فلا يُمسح تقدّم محفوظ ولا يتغيّر شكل البيانات التالفة بعد التنظيف. */
  const MASTERY=80,BOX_DAYS=[1,3,7],REVIEW_LESSONS=3,REVIEW_PER_LESSON=2;
  const intIn=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  const isDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
  const dayStart=(now,days)=>{const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()+days);return d.getTime();};
  function normalize(raw,ids,now) {
    const latest=dayStart(Number.isFinite(now)?now:Date.now(),BOX_DAYS[BOX_DAYS.length-1]+1);
    let input;try{input=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){input=null;}
    const out={version:1,completed:{},rounds:0,last:null};
    if(!input||typeof input!=='object'||Array.isArray(input)||input.version!==1)return out;
    /* درس أُضيف من لوحة الإدارة (x1، x2، …): يبقى تقدّمه محفوظًا وإن لم يصل ملف الدروس المنشورة إلى هذه الصفحة. */
    const made=o=>o&&typeof o==='object'&&!Array.isArray(o)?Object.keys(o).filter(id=>/^x\d+$/.test(id)):[];
    ids=[...new Set([...ids,...made(input.completed),...made(input.review),...made(input.rgone)])];
    const records=input.completed&&typeof input.completed==='object'&&!Array.isArray(input.completed)?input.completed:{};
    for(const id of ids){if(!Object.hasOwn(records,id))continue;const record=records[id];
      if(record&&typeof record==='object'&&isDate(record.at)&&Number.isInteger(record.attempts)&&record.attempts>0&&record.attempts<=10000){
        const rec={at:record.at,attempts:record.attempts};
        if(intIn(record.best,0,100))rec.best=record.best;if(intIn(record.plays,1,10000))rec.plays=record.plays;if(isDate(record.masteredAt))rec.masteredAt=record.masteredAt;
        out.completed[id]=rec;}
    }
    if(Number.isInteger(input.rounds)&&input.rounds>=0&&input.rounds<=100000)out.rounds=input.rounds;
    if(ids.includes(input.last))out.last=input.last;
    /* review: {id:{box,due,n}} لدروس المادة فقط؛ لا يُضاف المفتاح إلا إن بقي فيه مدخل صالح.
       ساعة جهاز متقدّمة قد تكتب موعدًا بعيدًا جدًا: لا موعد أبعد من آخر صندوق ويوم. */
    const review=input.review&&typeof input.review==='object'&&!Array.isArray(input.review)?input.review:{},kept={};
    for(const id of ids){if(!Object.hasOwn(review,id))continue;const e=review[id];
      if(e&&typeof e==='object'&&intIn(e.box,0,BOX_DAYS.length-1)&&intIn(e.due,0,8640000000000000)&&intIn(e.n,0,10000)){kept[id]={box:e.box,due:Math.min(e.due,latest),n:e.n};if(intIn(e.t,1,8640000000000000))kept[id].t=e.t;}}
    if(Object.keys(kept).length)out.review=kept;
    /* علامات الدمج (W11): t وقت آخر تغيير لمدخل التذكّر، وrgone{id:وقت} للدروس التي انتهى تذكّرها، فلا يعيدها الخادم من نسخة قديمة.
       rgone يبقى ولو فارغًا (علامة أنّ هذه النسخة تسجّل الانتهاء)، ولا يُضاف إلا إن كان في المدخل. */
    if(Object.hasOwn(input,'rgone')){const g=input.rgone&&typeof input.rgone==='object'&&!Array.isArray(input.rgone)?input.rgone:{},gone={};
      for(const id of ids)if(Object.hasOwn(g,id)&&intIn(g[id],1,8640000000000000))gone[id]=g[id];out.rgone=gone;}
    return out;
  }
  /* الدرجة: ١ لكل إجابة صحيحة من أول لمسة، ونصف لسؤال أُعيد في آخر الدرس فأُجيب من أول لمسة، وصفر غير ذلك. */
  const score=results=>Array.isArray(results)&&results.length?Math.round(100*results.reduce((sum,r)=>sum+Math.max(0,Math.min(1,Number(r&&r.credit)||0)),0)/results.length):0;
  const stars=best=>!Number.isFinite(best)?0:best>=90?3:best>=70?2:1;
  /* جدول التذكّر: weak/fail → غدًا (الصندوق ٠)؛ strong → بعد ٣ أيام؛ pass → الصندوق التالي، ويتخرّج الدرس (null) بعد ٧ أيام. */
  function schedule(entry,outcome,now){const n=Math.min(10000,((entry&&entry.n)||0)+1);let box;
    if(outcome==='weak'||outcome==='fail')box=0;else if(outcome==='strong')box=1;
    else if(outcome==='pass'){box=(entry?entry.box:0)+1;if(box>=BOX_DAYS.length)return null;}
    else return entry||null;
    return {box,due:dayStart(now,BOX_DAYS[box]),n,t:now};}
  const dueList=(state,now)=>Object.entries((state&&state.review)||{}).filter(([,e])=>e&&e.due<=now).sort((a,b)=>a[1].due-b[1].due).map(([id])=>id);
  /* آلة الإجابة (بلا DOM): st={misses,level}. level 1 = نتذكّر معًا، level 2 = نعرض الطريقة ويضيء الجواب.
     المديح (praise) فقط لإجابة صحيحة من أول لمسة. لا يُطفأ خيار في سؤال من خيارين: إطفاؤه يكشف الجواب. */
  function judge(st,correct,opts){opts=opts||{};const s={misses:(st&&st.misses)||0,level:(st&&st.level)||0};
    if(correct){const event=s.level>=2?'guided':s.misses?'goodRetry':opts.requeue?'recovered':'good';
      return {st:s,event,done:true,praise:event==='good',credit:event==='good'?1:event==='recovered'?.5:0,disable:false,reveal:false,requeue:false};}
    s.misses++;
    if(s.level>=2)return {st:s,event:'again',done:false,praise:false,credit:0,disable:false,reveal:true,requeue:false};
    if(s.misses>=2||opts.requeue){s.level=2;return {st:s,event:'method',done:false,praise:false,credit:0,disable:false,reveal:true,requeue:false};}
    s.level=1;return {st:s,event:'recall',done:false,praise:false,credit:0,disable:(opts.options||0)>=3,reveal:false,requeue:!opts.requeue};}
  /* لمسة الإجابة على الجلسة (بلا DOM). core={items,results,cur,missAt}، pos موضع السؤال الحالي في items.
     - لمسة خاطئة ثانية خلال TAP_GAP (نقرة مزدوجة أو Enter مضغوط) تُهمل، فلا تقفز فوق «نتذكّر معًا» إلى كشف الجواب.
     - السؤال الخاطئ يعود في آخر الجلسة فقط إن فصل بينه وبين نسخته سؤال آخر؛ وإلا فلا إعادة (يتولّاها «نتذكّر» غدًا).
     - قاعدة الدرس القصير (أقل من SHORT_LESSON أسئلة أصلية): السؤال الذي أخطأ فيه الطفل ثم وجده بنفسه قبل كشف الجواب
       (بعد «نتذكّر معًا» حين لا إعادة، أو عند إعادته في آخر الدرس) يأخذ SHORT_CREDIT=٠٫٧٥ بدل ٠ أو ٠٫٥. */
  const TAP_GAP=700,SHORT_LESSON=3,SHORT_CREDIT=.75;
  /* لمسة على خيار خلال ANSWER_GAP من ظهور السؤال (core.drawnAt) تُهمل: هي غالبًا لمسة ثانية على «نكمل» وقعت على خيار في السؤال الجديد. */
  const ANSWER_GAP=350;
  const settled=(drawnAt,now)=>!Number.isFinite(drawnAt)||!(now-drawnAt>=0&&now-drawnAt<ANSWER_GAP);
  function record(core,pos,correct,now,options){const item=core&&core.items[pos];if(!item)return null;
    if(!settled(core.drawnAt,now))return null;
    if(!correct&&Number.isFinite(core.missAt)&&now-core.missAt>=0&&now-core.missAt<TAP_GAP)return null;
    const short=core.items.filter(x=>!x.requeue).length<SHORT_LESSON,verdict=judge(core.cur,correct,{requeue:item.requeue,options});core.cur=verdict.st;
    const result=core.results[item.idx];if(!item.requeue&&result.first===null)result.first=verdict.event==='good';
    const credit=short&&(verdict.event==='recovered'||(verdict.event==='goodRetry'&&!item.reasked))?SHORT_CREDIT:verdict.credit;result.credit=Math.max(result.credit,credit);
    let requeued=false;if(verdict.requeue&&!core.items.some(x=>x.requeue&&x.idx===item.idx)&&core.items.length-pos>=2){core.items.push({...item,requeue:true});item.reasked=true;requeued=true;}
    core.missAt=verdict.done?null:now;return {verdict,credit,requeued};}
  /* قرار نهاية الجلسة (بلا DOM): الدرجة والنجوم وسجلّ الدرس وجدول «نتذكّر».
     o={mode:'lesson'|'adventure'|'review',lessonId,items,results,now,ids,isDone,attempts}.
     في الدرس: أقل من ٨٠ → weak (غدًا). ٨٠ فأكثر ومدخل تذكّر قائم: pass فقط إن حان موعده؛ وإن لم يحن وكان في الصندوق ٠ → strong (٣ أيام)؛
     غير ذلك يبقى كما هو، فلا يتخرّج درس من التذكّر بإعادته في اليوم نفسه. ٨٠–٩٩ بلا مدخل → strong. ١٠٠ بلا مدخل → لا مدخل. */
  function plan(state,o){const ids=o.ids||[],now=o.now,iso=new Date(now).toISOString(),next=normalize(state,ids,now),items=o.items||[],results=o.results||[];
    const points=score(results),review=Object.assign({},next.review||{}),gone=next.rgone=Object.assign({},next.rgone||{}),put=(id,entry)=>{if(entry)review[id]=entry;else if(Object.hasOwn(review,id)){delete review[id];gone[id]=now;}};
    const originals=items.filter(item=>!item.requeue),missedIt=item=>!(results[item.idx]&&results[item.idx].first===true);
    const missed=new Set(originals.filter(item=>missedIt(item)&&item.from&&ids.includes(item.from)).map(item=>item.from)),anyMiss=originals.some(missedIt);
    const isDone=o.isDone||(id=>Object.hasOwn(next.completed,id));let rec=null,queued=[],entry=null;
    if(o.mode==='adventure'){next.rounds=Math.min(100000,next.rounds+1);queued=[...missed].filter(isDone);queued.forEach(id=>put(id,schedule(review[id]||null,review[id]?'fail':'weak',now)));}
    else if(o.mode==='review'){for(const id of new Set(originals.map(item=>item.from).filter(id=>id&&ids.includes(id))))put(id,schedule(review[id]||null,missed.has(id)?'fail':'pass',now));}
    else {const id=o.lessonId;next.last=ids.includes(id)?id:next.last;rec=Object.assign({},next.completed[id]||{at:iso,attempts:Math.min(10000,Math.max(1,o.attempts||1))});
      rec.best=Math.max(Number.isInteger(rec.best)?rec.best:0,points);rec.plays=Math.min(10000,(rec.plays||0)+1);if(rec.best>=MASTERY&&!rec.masteredAt)rec.masteredAt=iso;next.completed[id]=rec;
      const e=review[id]||null;
      if(points<MASTERY)put(id,schedule(e,'weak',now));
      else if(e){if(e.due<=now)put(id,schedule(e,'pass',now));else if(e.box===0)put(id,schedule(null,'strong',now));}
      else if(points<100)put(id,schedule(null,'strong',now));
      entry=review[id]||null;}
    if(Object.keys(review).length)next.review=review;else delete next.review;
    return {next,points,stars:stars(points),mastered:points>=MASTERY,rec,queued,anyMiss,entry};}
  /* «نتذكّر معًا»: ما نعيد عرضه بعد الخطأ الأول. خطوات الشرح الحقيقية فقط: لا خطوة recall:false، ولا تعليمات عامة بلا شرح
     (في الصف الثاني: «أقرأ السؤال وأختار…» في مراجعات الرياضيات، و«أَقْرَأُ السُّؤَالَ، وَأَتَذَكَّرُ الْقَاعِدَةَ…» في تدريبات العربية).
     درس بلا شرح → شرح درس من الوحدة نفسها فيه السؤال نفسه (النص والجواب، ثم النص). وإلا → شرح السؤال نفسه (explain) إن لم يكتب الجواب، وإلا لا لوحة. */
  const plainText=v=>String(v??'').replace(/[​-‏⁠﻿]/g,'').replace(/\s+/g,' ').trim();
  const unvoweled=v=>plainText(v).replace(/[ً-ٰٟ]/g,'');
  const NO_TEACH=/^(أقرأ السؤال|أجيب عن أسئلة الوحدة\.?$|أراجع\.?$|أقرأ\.?$)/;
  const teaches=st=>!!st&&typeof st.text==='string'&&!!plainText(st.text)&&!st.trace&&st.recall!==false&&!NO_TEACH.test(unvoweled(st.text));
  /* بصمة السؤال لاقتراض شرح درس آخر: نوع المشهد، والعملية (+ − × ÷)، وهل فيها حمل/استلاف، وهل فيها صفر.
     «٥٥ − ٤٤» لا يأخذ شرح الجمع، و«٣٨ + ٢٨» لا يأخذ شرح «الجمع دون حمل». */
  const OPS={'+':'+','-':'-','−':'-','×':'×','÷':'÷'};
  const toNum=v=>{if(typeof v==='number')return Number.isInteger(v)&&v>=0?v:NaN;const t=String(v??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();return /^[0-9]+$/.test(t)?Number(t):NaN;};
  const digit=(n,p)=>Math.floor(n/p)%10;
  const regroups=(op,nums)=>{const top=Math.max(...nums);if(op==='+'){for(let p=1;p<=top;p*=10)if(nums.reduce((sum,n)=>sum+digit(n,p),0)>=10)return true;return false;}
    if(op==='-'&&nums.length===2&&nums[0]>=nums[1]){for(let p=1;p<=top;p*=10)if(digit(nums[0],p)<digit(nums[1],p))return true;return false;}return null;};
  function teachKey(task){const sc=task&&task.scene&&typeof task.scene==='object'?task.scene:null,type=sc&&typeof sc.type==='string'?sc.type:'';let ops=[],nums=[];
    if(sc&&(sc.operator!=null||sc.op!=null)){const o=OPS[String(sc.operator??sc.op).trim()];if(o)ops=[o];nums=[sc.left??sc.a,sc.right??sc.b].map(toNum);}
    else if(sc&&typeof sc.value==='string'){ops=[...new Set([...sc.value].map(ch=>OPS[ch]).filter(Boolean))];const sides=sc.value.split('=');
      if(sides.length===1||(sides.length===2&&/^\s*[؟?]\s*$/.test(sides[1])))nums=sides[0].split(/[+\-−×÷]/).map(toNum);}
    const sum=ops.length===1&&nums.length>=2&&nums.every(Number.isFinite),re=sum?regroups(ops[0],nums):null,zero=sum&&(nums.includes(0)||(ops[0]==='-'&&nums[0]===nums[1]));
    return [type,ops.join(''),re===null?'':re?'R':'r',zero?'0':''].join('|');}
  function recallPlan(task,lesson,unitLessons){const own=(lesson&&Array.isArray(lesson.steps)?lesson.steps:[]).filter(teaches);if(own.length)return {steps:own,from:lesson.id,kind:'steps'};
    const key=t=>t&&Array.isArray(t.choices)&&t.choices[t.answer]?String(t.choices[t.answer].label):null,others=(unitLessons||[]).filter(o=>o&&(!lesson||o.id!==lesson.id)&&Array.isArray(o.steps)&&o.steps.some(teaches)&&Array.isArray(o.tasks));
    /* المصدر: درس من الوحدة فيه سؤال بالنص نفسه وبالبصمة نفسها — التوأم أولًا (المشهد نفسه)، ثم الجواب نفسه، ثم درس واحد فقط.
       إن وُجد النص والبصمة في أكثر من درس ولا ما يرجّح: شرح السؤال نفسه أولًا، وإلا أول تلك الدروس (البصمة نفسها، فالطريقة نفسها). لا بصمة مطابقة → لا اقتراض أبدًا. */
    const sig=task?teachKey(task):null,like=t=>!!t&&typeof task.prompt==='string'&&t.prompt===task.prompt&&teachKey(t)===sig,scn=t=>JSON.stringify(t&&t.scene||null);
    const cand=task?others.filter(o=>o.tasks.some(like)):[];
    const src=(task&&task.scene?cand.find(o=>o.tasks.some(t=>like(t)&&scn(t)===scn(task))):null)||cand.find(o=>o.tasks.some(t=>like(t)&&key(t)===key(task)))||(cand.length===1?cand[0]:null);
    if(src)return {steps:src.steps.filter(teaches),from:src.id,kind:'unit'};
    /* شرح السؤال لا يُعرض هنا إن كان يكتب الجواب نفسه: الكشف للمرحلة الثانية فقط. */
    const bare=v=>plainText(v).replace(/[\u064B-\u065F\u0670\s.،:«»]/g,''),answer=key(task);
    if(task&&typeof task.explain==='string'&&bare(task.explain)&&!(answer&&bare(answer)&&bare(task.explain).includes(bare(answer))))return {steps:[{text:task.explain}],from:null,kind:'explain'};
    if(cand.length)return {steps:cand[0].steps.filter(teaches),from:cand[0].id,kind:'unit'};
    return {steps:[],from:null,kind:'none'};}
  /* بعد الخطأ الأول: تلميح ولوحة «نتذكّر معًا» بلا جملة مكرّرة. كثير من تلميحات الصف الثاني «ارجع إلى…: <جملة من الشرح>».
     كل جملة في التلميح (٨ حروف فأكثر دون تشكيل) موجودة في اللوحة تُحذف من التلميح، وتبقى مقدّمته («تذكّر القاعدة:») فقط إن بقي بعدها شيء؛
     واللوحة تقتصر على خطوات الشرح التي أشار إليها التلميح، فيبقى المعنى نفسه (الجملة التي يرجع إليها الطفل) مرة واحدة وقصيرًا. */
  const flat=v=>ar(unvoweled(v)).replace(/[\s.،,:;؛!؟?«»"'()\-–—]/g,'');
  function recallFeedback(hint,steps){const text=plainText(hint),list=Array.isArray(steps)?steps:[],flats=list.map(st=>flat(st&&st.text)),panel=flats.filter(Boolean).join('|');
    if(!text||!panel)return {hint:text,steps:list};
    const m=text.match(/^([^:«»]{1,60}:)\s*([\s\S]*)$/),lead=m?m[1]:'',parts=((m?m[2]:text).match(/[^.!؟?]+[.!؟?]*/g)||[]).filter(p=>flat(p));
    const dup=p=>flat(p).length>=8&&panel.includes(flat(p)),gone=parts.filter(dup).map(flat);if(!gone.length)return {hint:text,steps:list};
    let rest=parts.filter(p=>!dup(p)).join('').trim();if((rest.match(/«/g)||[]).length!==(rest.match(/»/g)||[]).length)rest=rest.replace(/[«»]/g,'').trim();
    const focus=list.filter((st,i)=>gone.some(g=>flats[i].includes(g)));
    return {hint:flat(rest).length>=4?(lead?lead+' ':'')+rest:'',steps:focus.length?focus:list};}
  /* موضع الجواب الصحيح (من محرّك الصف الأول): لا يتكرر الموضع نفسه في سؤالين متتاليين، ويتبدّل نمط المواضع.
     avoid: موضع الجواب حين ظهر السؤال أول مرة؛ السؤال المعاد ينتقل جوابه إلى موضع آخر، فلا يُجاب من الذاكرة المكانية. */
  function order(task,current,avoid){const list=task.choices.map((choice,i)=>({choice,i}));const n=list.length,correct=list[task.answer];
    if(!current.slots||!current.slots.length){const a=[...Array(n).keys()];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}current.slots=a;}
    let pos=current.slots.shift()%n;if(pos===current.lastPos&&n>1)pos=(pos+1+Math.floor(Math.random()*(n-1)))%n;
    if(Number.isInteger(avoid)&&pos===avoid&&n>1){const free=[...Array(n).keys()].filter(k=>k!==avoid&&k!==current.lastPos),any=[...Array(n).keys()].filter(k=>k!==avoid);pos=(free.length?free:any)[Math.floor(Math.random()*(free.length?free:any).length)];}
    current.lastPos=pos;const rest=list.filter(x=>x!==correct);for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]];}
    rest.splice(pos,0,correct);return rest;}
  /* موعد التذكّر في التقرير، بالعدد والمعدود: اليوم، غدًا، بعد يومين، بعد ٣–١٠ أيام، بعد ١١ يومًا فأكثر. */
  const daysLabel=n=>{const r=n%100;return n<=0?'اليوم':n===1?'غدًا':n===2?'بعد يومين':'بعد '+ar(n)+' '+(n>=100&&r<=2?'يوم':r>=3&&r<=10?'أيام':'يومًا');};
  /* «أتقنت …» بالعدد والمعدود: درسًا واحدًا، درسين، ٣–١٠ دروس، ١١ درسًا فأكثر. وبطاقة «نتذكّر»: درس واحد ينتظر… */
  const lessonsLabel=n=>{const r=n%100;return n===1?'درسًا واحدًا':n===2?'درسين':ar(n)+' '+(n>=100&&r<=2?'درس':r>=3&&r<=10?'دروس':'درسًا');};
  const waiting=n=>{if(n===1)return 'درس واحد ينتظر التذكّر';if(n===2)return 'درسان ينتظران التذكّر';const r=n%100;return ar(n)+(n>=100&&r<=2?' درس ينتظر':r>=3&&r<=10?' دروس تنتظر':' درسًا ينتظر')+' التذكّر';}
  window.G1_PROGRESS=Object.freeze({normalize,score,stars,schedule,dueList,judge,record,plan,recallPlan,recallFeedback,teachKey,order,settled,lessonsLabel,waiting,daysLabel,MASTERY,TAP_GAP,ANSWER_GAP,SHORT_LESSON,SHORT_CREDIT,BOX_DAYS:Object.freeze(BOX_DAYS.slice()),REVIEW_LESSONS,REVIEW_PER_LESSON});
  if(typeof document==='undefined')return;
  const C=window.G1_COURSE,P=window.PROFILES,A=window.G1_ART,app=document.getElementById('app');
  if(!C||!P||!A){app.innerHTML='<p class="g1-notice" role="alert">تعذّر تحميل النشاط. أعد فتح الصفحة.</p>';return;}
  const curriculum=C.units.flatMap(unit=>unit.lessons.map(lesson=>({...lesson,unit:unit.title,term:unit.term})));
  const foundations=(C.foundations||[]).map(lesson=>({...lesson,unit:'الأساسيات'}));
  /* درس أخفته لوحة الإدارة (live-merge.js) لا يُعرض، ويبقى معرّفه هنا حتى لا يُمسح تقدّمه المحفوظ عند الحفظ التالي. */
  const lessons=[...curriculum,...foundations],ids=[...lessons.map(lesson=>lesson.id),...Object.keys((window.BUSTAN_LIVE_STATE||{}).names||{})];
  /* مصدر كل سؤال: للمغامرة والتذكّر نعرف درسه، فنعيد شرحه عند الخطأ ونجدول تذكّره. */
  const unitOf=new Map();C.units.forEach(unit=>unit.lessons.forEach(lesson=>unitOf.set(lesson.id,unit.lessons)));
  const lessonById=new Map(lessons.map(lesson=>[lesson.id,lesson]));
  const routeNames={home:'رحلتي',basics:'الأساسيات',play:'المغامرات',lab:'المختبر',report:'تقرير التعلّم'};
  const shortNames={home:'رحلتي',basics:'الأساسيات',play:'المغامرات',lab:'المختبر',report:'التقرير'};
  const routes={home:'home',basics:'seed',play:'map',lab:'lab',report:'report'};
  const icon=name=>A.icon(name),scene=value=>value?A.scene(value):'';
  const query=selector=>app.querySelector(selector);
  let state,save,student,term=1,session=null,serial=0,places={hundreds:0,tens:0,ones:0},labTarget=34,wordIndex=0,wordPicks=[],wordOrder=[],categoryIndex=0;
  const done=id=>Object.hasOwn(state.completed,id);
  const nextLesson=()=>{const selected=curriculum.filter(lesson=>lesson.term===term);return selected.find(lesson=>!done(lesson.id))||selected[0];};
  const totalDone=()=>curriculum.filter(lesson=>done(lesson.id)).length;
  const currentRoute=()=>Object.hasOwn(routeNames,location.hash.slice(2))?location.hash.slice(2):'home';
  const button=(label,action,style='g1-primary',extra='')=>'<button type="button" class="'+style+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
  /* نصوص حلقة التعلّم كما تظهر للطفل. ملاحظات الصوت في g2/shared/AUDIO.md (لا تسجيلات عربية للمحرّك بعد؛ لا يُشغَّل صوت تلقائي). */
  const LOOP_TEXT={retry:'لِنَنْظُرْ مَرَّةً أُخْرَى.',hintLead:'تَلْمِيحٌ:',tryOther:'جَرِّبِ اخْتِيَارًا آخَرَ.',later:'سَنَعُودُ إِلَى هَذَا السُّؤَالِ فِي آخِرِ النَّشَاطِ.',recall:'نَتَذَكَّرُ مَعًا',method:'لَا بَأْسَ، نَتَعَلَّمُ مَعًا:',tapIt:'نَخْتَارُ الْجَوَابَ الْمُضِيءَ لِنُكْمِلَ.',goodRetry:'صَحِيحٌ، فَكَّرْنَا مَرَّةً أُخْرَى فَوَجَدْنَاهُ.',recovered:'صَحِيحٌ، تَذَكَّرْنَاهُ هَذِهِ الْمَرَّةَ.',answerIs:'هَذَا هُوَ الْجَوَابُ.',guided:'هَذَا هُوَ الْجَوَابُ. سَنَعُودُ إِلَيْهِ بَعْدَ قَلِيلٍ.',again:'نَعُودُ إِلَى سُؤَالٍ أَخْطَأْنَا فِيهِ.',
    done3:'أحسنت، أتممت الخطوة!',done2:'أَحْسَنَّا! أَتْمَمْنَا الدَّرْسَ.',done1:'أَتْمَمْنَا الدَّرْسَ. نُعِيدُهُ لِنُتْقِنَهُ.',roundDone2:'أَحْسَنَّا! أَتْمَمْنَا الْجَوْلَةَ.',roundDone1:'أَتْمَمْنَا الْجَوْلَةَ.',
    noteMasteredLater:'أَتْقَنَّا الدَّرْسَ، وَسَنَتَذَكَّرُهُ مَعًا بَعْدَ أَيَّامٍ.',noteMasteredFull:'فَهِمْنَا الْفِكْرَةَ وَجَرَّبْنَاهَا مَعًا، وَأَتْقَنَّا الدَّرْسَ.',noteMastered:'أَتْقَنَّا الدَّرْسَ.',noteAgain:'مَعَ كُلِّ مُحَاوَلَةٍ نَفْهَمُ أَكْثَرَ.',
    noteReviewMiss:'نَتَذَكَّرُ مَا أَخْطَأْنَا فِيهِ مَرَّةً أُخْرَى غَدًا.',noteReviewDone:'تَذَكَّرْنَا مَا تَعَلَّمْنَا.',noteQueued:'مَا أَخْطَأْنَا فِيهِ يَظْهَرُ فِي بِطَاقَةِ «نَتَذَكَّرُ».',noteAdventureMiss:'نَتَعَلَّمُ مَا أَخْطَأْنَا فِيهِ فِي دُرُوسِ رِحْلَتِي.',noteAdventureDone:'أَجَبْنَا عَنْ أَسْئِلَةِ الْمُغَامَرَةِ كُلِّهَا.',
    tryAgain:'نُحَاوِلُ مَرَّةً أُخْرَى',goOnJourney:'نُكْمِلُ رِحْلَتَنَا',nextLesson:'الدَّرْسُ التَّالِي',backHome:'الْعَوْدَةُ إِلَى رِحْلَتِي',best:'أَفْضَلُ نَتِيجَةٍ لَنَا فِي هَذَا الدَّرْسِ:',
    reviewIntro:'نَتَذَكَّرُ مَا تَعَلَّمْنَا',reviewKicker:'أَسْئِلَةٌ مِنْ دُرُوسٍ سَابِقَةٍ',reviewNow:'نَتَذَكَّرُ الْآنَ',dueTag:'نَتَذَكَّرُهُ',myStars:'نُجُومِي:',mastered:'أتقنت'};
  /* أيقونات تُفهم دون قراءة: ↻ نعيد، والبيت لرحلتي، والسهم للتالي. */
  const RETRY_ICON='<svg class="g1-icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M50 34A18 18 0 1 1 43 18"/><path d="M44 6v13H31"/></svg>';
  const actIcon=svg=>'<span class="g1-act-icon" aria-hidden="true">'+svg+'</span>';
  const STAR='<svg class="g1-star" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.1l-5.7 3.1 1.2-6.4-4.7-4.5 6.4-.8z"/></svg>';
  const starLabel=n=>(['لا نجوم','نجمة واحدة','نجمتان','ثلاث نجوم'][n]||'')+' من ثلاث';
  const starRow=(n,cls='')=>'<span class="g1-stars'+(cls?' '+cls:'')+'" role="img" aria-label="'+starLabel(n)+'">'+[1,2,3].map(i=>'<i class="'+(i<=n?'g1-star-on':'g1-star-off')+'">'+STAR+'</i>').join('')+'</span>';
  /* سجل الدرس القديم بلا best = «مكتمل، نجمة واحدة». */
  const recOf=id=>state.completed[id]||null;
  const lessonStars=id=>{const r=recOf(id);return !r?0:Number.isInteger(r.best)?stars(r.best):1;};
  const reviewOf=id=>state.review&&Object.hasOwn(state.review,id)?state.review[id]:null;
  const isMastered=id=>{const r=recOf(id),e=reviewOf(id);return !!r&&Number.isInteger(r.best)&&r.best>=MASTERY&&!(e&&e.box===0);};
  const isDue=id=>{const e=reviewOf(id);return !!e&&e.due<=Date.now()&&lessonById.has(id);};
  const dueNow=()=>dueList(state,Date.now()).filter(id=>lessonById.has(id)&&(lessonById.get(id).tasks||[]).length);
  const inDays=due=>daysLabel(Math.round((dayStart(due,0)-dayStart(Date.now(),0))/86400000));
  const lessonButton=(lesson,index)=>{const isDone=done(lesson.id),rec=recOf(lesson.id),scored=!!rec&&Number.isInteger(rec.best),n=lessonStars(lesson.id),due=isDue(lesson.id);
    return '<button type="button" class="g1-lesson '+(isDone?'g1-done':'')+(due?' g1-due':'')+'" data-lesson="'+esc(lesson.id)+'" aria-label="'+esc('الدرس '+ar(index+1)+': '+String(lesson.title||'').replace(/<[^>]*>/g,'')+(isDone?' — أتممته':'')+(scored?'، '+starLabel(n):'')+(due?'، يحتاج تذكّرًا':''))+'"><span class="g1-node">'+(isDone?icon('check'):ar(index+1))+'</span><span><b>'+shown(lesson.title)+'</b><small class="g1-goal">'+shown(lesson.goal)+'</small>'+(scored||due?'<span class="g1-lesson-meta" aria-hidden="true">'+(scored?starRow(n,'g1-stars-sm'):'')+(due?'<span class="g1-due-tag">'+icon('leaf')+LOOP_TEXT.dueTag+'</span>':'')+'</span>':'')+'</span><span aria-hidden="true">'+icon('arrow')+'</span>'+(isDone?'<span class="g1-sr">أتممت هذا التدريب</span>':'')+'</button>';};
  const cover='../../assets/early/'+C.id+'.webp';
  const unitScene=unit=>{const first=unit.lessons.find(lesson=>lesson.steps?.some(step=>step.scene)),picture=first?.steps.find(step=>step.scene)?.scene;if(!picture)return icon('book');if(C.id==='math'&&picture.type==='symbol'&&/[+−]/.test(picture.value))return icon(picture.value.includes('+')?'plus':'minus');if(picture.type==='place-value')return scene({type:'symbol',value:ar((picture.hundreds||0)*100+(picture.tens||0)*10+(picture.ones||0))});if(picture.type==='operation')return scene({type:'symbol',value:ar(picture.left)+' '+(picture.operator==='-'?'−':'+')+' '+ar(picture.right)});return scene(picture);};
  const termPicker=()=>'<div class="g1-tabs" role="group" aria-label="الفصل الدراسي">'+[1,2].map(value=>button('الفصل '+(value===1?'الأول':'الثاني'),'term','g1-secondary '+(value===term?'g1-selected':''),'data-term="'+value+'" aria-pressed="'+(value===term)+'"')).join('')+'</div>';
  const coverImage=(className,alt)=>'<img class="'+className+'" src="'+cover+'" width="520" height="520" alt="'+alt+'" decoding="async">';
  function reference(lesson) {
    const refs=Array.isArray(lesson.references)&&lesson.references.length?lesson.references:[{book:lesson.book,page:lesson.page}];
    const links=refs.map(ref=>{const book=C.books.find(item=>item.id===ref.book);if(!book)return '';const page=Number.isInteger(ref.page)&&ref.page>0?ref.page:null,pdfPage=Number.isInteger(ref.pdfPage)?ref.pdfPage:page&&Number.isInteger(book.pdfOffset)?page+book.pdfOffset:null;
      return '<a href="'+esc(book.url.split('#')[0]+(pdfPage?'#page='+pdfPage:''))+'" target="_blank" rel="noopener" data-book-link>'+shown(book.title)+(page?' · الصفحة المطبوعة '+ar(page):'')+'</a>';}).filter(Boolean);
    const practice=Array.isArray(lesson.guidedPractice)?lesson.guidedPractice.slice():[];
    if(lesson.homeActivity&&typeof lesson.homeActivity.text==='string')practice.push({title:lesson.homeActivity.title||'أجرّب مع الكبير',text:lesson.homeActivity.text});
    return (links.length?'<p class="g1-reference">'+shown(lesson.referenceLabel||'نشاط مساند؛ المرجع:')+' '+links.join(' · ')+' <span>يفتح المصدر مع الإنترنت.</span></p>':'')+(practice.length?'<details class="g1-card g1-guided-practice"><summary>مع الكبير: أقرأ وأحكي وأكتب</summary><p>أنشطة شفهية وورقية؛ لا يصححها الموقع ولا يسجّل إتقانها.</p><ol>'+practice.map(item=>'<li><b>'+shown(item.title)+'</b><p>'+shown(item.text)+'</p></li>').join('')+'</ol></details>':'');
  }
  /* الصفر العربي يشبه النقطة، والطفل لا يميّزه: نكتبه كلمة. */
  const zero=(n,word)=>n?ar(n):(word||'صفر');
  function home() {
    const next=nextLesson(),count=totalDone(),starCount=curriculum.reduce((sum,lesson)=>sum+lessonStars(lesson.id),0),masteredCount=curriculum.filter(lesson=>isMastered(lesson.id)).length,due=dueNow();
    const units=C.units.filter(unit=>unit.term===term);
    return '<section class="g1-hero j-hero"><div class="g1-hero-copy"><span class="g1-kicker">الصف الثاني · '+shown(C.title)+'</span><h1>هَيّا يا '+shown(student.name)+'!</h1><p>خطوتنا التالية</p><h2 class="j-next-title">'+shown(next?.title||'نراجع ما تعلّمنا')+'</h2>'+(next?button((count?'نكمل رحلتنا':'نبدأ رحلتنا')+' '+icon('arrow'),'continue'):'')+'</div><div class="g1-hero-art">'+coverImage('j-hero-image','زيتون يستكشف '+shown(C.title))+'</div></section>'+
      '<section class="g1-summary" aria-label="تقدّمك"><span>'+icon('seed')+(count?' أتممت '+ar(count)+' من '+ar(curriculum.length)+' تدريبًا':' أمامك '+ar(curriculum.length)+' تدريبًا، ولم تبدأ بعد')+'</span><span class="g1-summary-stars">'+STAR+' '+LOOP_TEXT.myStars+' '+zero(starCount,'لا نجوم بعد')+(masteredCount?' <small>· '+LOOP_TEXT.mastered+' '+lessonsLabel(masteredCount)+'</small>':'')+'</span><div class="g1-progress" role="progressbar" aria-label="تقدّم تدريبات المادة" aria-valuemin="0" aria-valuemax="'+curriculum.length+'" aria-valuenow="'+count+'"><span class="g1-progress-fill" style="width:'+(curriculum.length?Math.round(count/curriculum.length*100):0)+'%"></span></div></section>'+
      (due.length?'<section class="g1-card g1-review-card" aria-labelledby="g1-review-title"><span class="g1-review-icon" aria-hidden="true">'+icon('leaf')+'</span><div class="g1-review-copy"><h2 id="g1-review-title">'+LOOP_TEXT.reviewIntro+'</h2><p class="g1-review-count"><span class="g1-review-leaves" aria-hidden="true">'+icon('leaf').repeat(Math.min(due.length,REVIEW_LESSONS))+'</span>'+waiting(due.length)+'</p></div>'+button(actIcon(RETRY_ICON)+'<span>'+LOOP_TEXT.reviewNow+'</span>','review','g1-primary g1-act')+'</section>':'')+
      '<div class="g1-section-head"><div><span class="g1-kicker">خطوة بعد خطوة</span><h2>وحدات رحلتي</h2></div>'+termPicker()+'</div>'+
      '<div class="j-course-grid">'+units.map((unit,index)=>{const completed=unit.lessons.filter(l=>done(l.id)).length;const firstOpen=Math.max(0,units.findIndex(u=>u.lessons.some(l=>!done(l.id))));return '<details class="g1-unit"'+(index===firstOpen?' open':'')+'><summary class="g1-unit-head"><span class="j-unit-number" aria-hidden="true">'+ar(index+1)+'</span><span class="j-unit-visual" aria-hidden="true">'+unitScene(unit)+'</span><span class="j-unit-title"><h2>'+shown(unit.title)+'</h2><small class="j-unit-progress">'+(completed?ar(completed)+' من '+ar(unit.lessons.length)+' مكتملة':'لم تبدأ بعد')+'</small><span class="j-unit-meter" aria-hidden="true"><i style="width:'+Math.round(completed/unit.lessons.length*100)+'%"></i></span></span>'+icon('arrow')+'</summary><div class="g1-path">'+unit.lessons.map(lessonButton).join('')+'</div></details>';}).join('')+'</div>';
  }
  function basics() {
    return '<section class="j-basics-hero"><div class="g1-hero-copy"><span class="g1-kicker">على مهل</span><h1>نبني الأساس</h1><p>خطوات صغيرة نعود إليها متى احتجنا.</p></div>'+coverImage('j-hero-image','')+'</section><div class="g1-path">'+(foundations.length?foundations:curriculum.slice(0,3)).map(lessonButton).join('')+'</div>';
  }
  function play() {
    return '<section class="j-page-intro"><div><span class="g1-kicker">نلعب بالفكرة</span><h1>المغامرات</h1><p>جولة قصيرة من الأسئلة. اختر مغامرتك.</p></div>'+coverImage('j-intro-image','')+'</section><div class="j-play-terms">'+termPicker()+'</div><div class="j-adventure-grid">'+C.units.filter(unit=>unit.term===term&&unit.lessons.some(l=>l.tasks.length)).map((unit,index)=>'<article class="g1-card j-adventure-card"><div class="j-adventure-image" aria-hidden="true">'+unitScene(unit)+'</div><span class="g1-kicker">مغامرة '+ar(index+1)+'</span><h2>'+shown(unit.title)+'</h2>'+button('ألعب الآن '+icon('arrow'),'adventure','g1-primary','data-unit="'+esc(unit.id)+'"')+'</article>').join('')+'</div>';
  }
  function mathLab(){
    const names={hundreds:'مئات',tens:'عشرات',ones:'آحاد'};
    return '<section class="g1-lab"><h2>أبني العدد</h2><p>كوّن العدد <b class="g2-target">'+ar(labTarget)+'</b> بالمئات والعشرات والآحاد.</p><div data-place-scene>'+scene({type:'place-value',...places})+'</div><div class="g2-place-controls">'+Object.entries(names).map(([key,name])=>'<div><h3>'+name+'</h3>'+button(icon('plus'),'place','g1-secondary','data-place="'+key+'" data-delta="1" aria-label="أضف إلى '+name+'"')+'<output data-place-value="'+key+'" aria-label="عدد '+name+'">'+ar(places[key])+'</output>'+button(icon('minus'),'place','g1-secondary','data-place="'+key+'" data-delta="-1" aria-label="أنقص من '+name+'"')+'</div>').join('')+'</div>'+button('أتحقق من العدد','check-places')+'<p data-lab-feedback class="g1-feedback" role="status"></p>'+button('عدد جديد','new-number','g1-secondary')+'<p class="g1-caption">كل مئة مكوّنة من عشر عشرات، وكل عشرة من عشرة آحاد. هذا تدريب حرّ لا يضيف درجة إلى الرحلة.</p></section>';
  }
  function wordLab(){
    const data=C.lab;if(!data?.items?.length)return '<p class="g1-empty">أعود إلى تدريبات الكلمات في رحلتي.</p>';
    const item=data.items[wordIndex%data.items.length],dir=C.id==='english'?'ltr':'rtl';
    if(wordOrder.length!==item.words.length)wordOrder=item.words.map((word,index)=>({index,sort:Math.random()})).sort((a,b)=>a.sort-b.sort).map(row=>row.index);
    return '<section class="g1-lab"><h2>'+shown(data.title)+'</h2><p>'+shown(data.prompt)+'</p>'+scene(item.scene)+'<p class="g1-caption">'+shown(item.hint||'أرتّب الكلمات لتكوين جملة مفيدة.')+'</p><div class="g2-sentence" data-sentence dir="'+dir+'" aria-live="polite">'+(wordPicks.length?wordPicks.map(i=>'<bdi>'+shown(item.words[i])+'</bdi>').join(' '):'<span>اختر الكلمات بالترتيب.</span>')+'</div><div class="g2-word-bank" dir="'+dir+'">'+wordOrder.map(i=>button('<bdi>'+shown(item.words[i])+'</bdi>','word-pick','g1-secondary','data-word="'+i+'" '+(wordPicks.includes(i)?'disabled':''))).join('')+'</div><div class="g2-lab-actions">'+button('أتحقق من الجملة','check-words')+button('أتراجع خطوة','word-undo','g1-secondary',wordPicks.length?'':'disabled')+button('أرتّب من جديد','word-clear','g1-secondary',wordPicks.length?'':'disabled')+'</div><p data-lab-feedback class="g1-feedback" role="status"></p>'+button('جملة أخرى','new-sentence','g1-secondary')+'<p class="g1-caption">هذا تدريب على ترتيب الكلمات. لا يصحّح الخطّ اليدوي ولا يقيس النطق، ولا يحفظ إجابات المختبر.</p></section>';
  }
  function updateWords(){
    const item=C.lab.items[wordIndex%C.lab.items.length];
    query('[data-sentence]').innerHTML=wordPicks.length?wordPicks.map(i=>'<bdi>'+shown(item.words[i])+'</bdi>').join(' '):'<span>اختر الكلمات بالترتيب.</span>';
    app.querySelectorAll('[data-word]').forEach(item=>{item.disabled=wordPicks.includes(Number(item.dataset.word));});
    query('[data-action="word-undo"]').disabled=!wordPicks.length;query('[data-action="word-clear"]').disabled=!wordPicks.length;
    query('[data-lab-feedback]').textContent='';
    const next=query('[data-word]:not(:disabled)')||query('[data-action="check-words"]');next.focus({preventScroll:true});
  }
  function lifeLab(){
    const data=C.lab;if(!data?.items?.length)return '<p class="g1-empty">أعود إلى أنشطة الاكتشاف في رحلتي.</p>';
    const item=data.items[categoryIndex%data.items.length];
    return '<section class="g1-lab"><h2>'+shown(data.title)+'</h2><p>'+shown(data.prompt)+'</p><div class="g2-category-item">'+scene({type:'items',icons:[item.icon]})+'<h3>'+shown(item.label)+'</h3></div><div class="g1-choices">'+data.categories.map((label,i)=>button(shown(label),'category','g1-choice','data-category="'+i+'"')).join('')+'</div><p data-lab-feedback class="g1-feedback" role="status"></p>'+button('صورة أخرى','new-category','g1-secondary')+'</section>';
  }
  function lab(){return '<section class="j-page-intro"><div><span class="g1-kicker">أكتشف بيدي</span><h1>أجرّب وأفهم</h1><p>أتعلم بالمحاولة. لا درجات هنا.</p></div>'+coverImage('j-intro-image','')+'</section>'+(C.id==='math'?mathLab():C.id==='life'?lifeLab():wordLab());}
  function labFeedback(ok,text){const target=query('[data-lab-feedback]');target.className='g1-feedback '+(ok?'g1-success':'g1-retry');target.textContent=text;}

  function report() {
    return '<section class="g1-parent"><span class="g1-kicker">مرافقة الطفل</span><h1>خطوات '+shown(student.name)+'</h1><p>هذا التقرير يخصّ الطالب الحالي في '+shown(C.title)+' على هذا الجهاز.</p>'+(function(){var nx=curriculum.find(function(l){return !done(l.id)});var n=totalDone();var dueL=dueNow().map(function(id){return lessonById.get(id)})[0];var weak=lessons.find(function(l){var r=recOf(l.id),e=reviewOf(l.id);return r&&Number.isInteger(r.best)&&r.best<MASTERY&&e&&e.box===0});var t=dueL?'قبل الدرس الجديد، نتذكّر درس «'+shown(dueL.title)+'» من بطاقة «نتذكّر» في «رحلتي»، ثم نكمل'+(nx?' بدرس «'+shown(nx.title)+'»':'')+'.':weak&&n?'نعيد درس «'+shown(weak.title)+'» حتى نتقنه، ثم نكمل'+(nx?' بدرس «'+shown(nx.title)+'»':'')+'.':!n?'لم يبدأ طفلكم بعد. ابدؤوا معًا من «رحلتي»'+(nx?' بدرس «'+shown(nx.title)+'»':'')+'.':nx?'أحسنتم! الخطوة التالية: درس «'+shown(nx.title)+'» من «رحلتي»، عشر دقائق تكفي.':'أكمل طفلكم كل تدريبات الكتاب، شجّعوه على المغامرات والمختبر.';return '<article class="g1-card" id="parent-rec" style="border-inline-start:5px solid #1d5fa8;margin:12px 0"><b>توصية للأهل</b><p>'+t+' <a href="#/home">افتح رحلتي</a></p></article>'})()+'<div class="g1-grid"><article class="g1-card"><h2>'+zero(totalDone())+'</h2><p>من '+ar(curriculum.length)+' تدريبًا مكتملًا في رحلة الكتاب</p></article><article class="g1-card"><h2>'+zero(state.rounds)+'</h2><p>جولات مغامرة مكتملة</p></article></div><h2>كيف نساعد الطفل؟</h2><ul><li>اقرأ التعليمات معه، ودعه يختار بنفسه.</li><li>استخدم أشياء من البيت للعدّ والمطابقة.</li><li>توقّف عند التعب، وأعد الفكرة في وقت آخر.</li><li>أصوات الدروس غير مضافة في هذه الدفعة؛ لا يعتمد النشاط على قراءة آلية.</li></ul><h2>الكتاب والأنشطة</h2><p>'+shown(C.sourceNote||'أنشطة تفاعلية تأسيسية داعمة لموضوعات الكتاب. لا تمثل نقلًا كاملًا لنصوصه وتمارينه.')+'</p>'+C.books.map(book=>'<p><a class="g1-book-link" href="'+esc(book.url)+'" target="_blank" rel="noopener">'+shown(book.title)+' — افتح المصدر مع الإنترنت</a></p>').join('')+'<div class="g1-table-wrap"><table class="g1-table"><caption>التدريبات المنجزة في هذه المادة</caption><thead><tr><th scope="col">التدريب</th><th scope="col">أفضل نتيجة</th><th scope="col">النجوم</th><th scope="col">موعد التذكّر</th></tr></thead><tbody>'+lessons.filter(l=>done(l.id)).map(lesson=>{const r=recOf(lesson.id),e=reviewOf(lesson.id),scored=!!r&&Number.isInteger(r.best);return '<tr><th scope="row">'+shown(lesson.title)+'</th><td>'+(scored?ar(r.best)+'٪'+(isMastered(lesson.id)?' · متقن':''):'مكتمل')+'</td><td>'+starRow(lessonStars(lesson.id),'g1-stars-sm')+'</td><td>'+(e?inDays(e.due):'—')+'</td></tr>';}).join('')+'</tbody></table></div><p class="g1-caption">لا يُعدّ الدرس متقنًا إلا بنتيجة ٨٠٪ فأكثر. الإجابة الصحيحة من أول محاولة تُحسب كاملة، والسؤال الذي أخطأ فيه الطفل ثم عاد في آخر الدرس فأجاب عنه صحيحًا يُحسب نصفًا، وفي الدرس القصير (سؤال أو سؤالان) يُحسب الخطأ الذي استدركه الطفل بنفسه ثلاثة أرباع. الدرس الذي فيه أخطاء يعود في بطاقة «نتذكّر» بعد يوم، ثم بعد ٣ أيام، ثم بعد ٧ أيام. التدريبات المكتملة قبل احتساب النجوم تظهر «مكتمل» بنجمة واحدة.</p>'+(!Object.keys(state.completed).length?'<p class="g1-empty">لم يُكمل الطفل تدريبًا بعد.</p>':'')+button('طباعة التقرير','print','g1-secondary')+'<p class="g1-caption">يُسجَّل الاكتمال بعد الإجابة عن مهام التدريب. التقرير لا يقيس القراءة أو الكتابة اليدوية تلقائيًا.</p></section>';
  }
  function render() {
    closeSession();const route=currentRoute();
    document.title=C.title+' — '+routeNames[route]+' — الصف الثاني';
    app.innerHTML='<div class="j-shell"><aside class="j-sidebar"><a class="g1-brand" href="../../?change=1"><img src="../../assets/brand/logo-mascot-sm.webp" width="44" height="58" alt=""><span>بستان التعلّم<small>الصف الثاني · '+shown(C.title)+'</small></span></a><nav class="g1-nav" aria-label="أقسام المادة">'+Object.entries(routeNames).map(([id,name])=>'<a href="#/'+id+'" '+(id===route?'aria-current="page"':'')+'>'+icon(routes[id])+'<span class="g1-nav-full">'+name+'</span><span class="g1-nav-short">'+shortNames[id]+'</span></a>').join('')+'</nav></aside><div class="j-workspace" data-route="'+route+'"><header class="g1-topbar"><div class="j-topbar-title">'+shown(routeNames[route])+' <small>في '+shown(C.title)+'</small></div><div class="g1-actions"><span class="g1-connection" role="status">'+(navigator.onLine?'جاهزون لنتعلّم':'نتعلّم دون إنترنت')+'</span><a class="g1-switch" href="../../login.html?switch=1">تبديل الطالب</a></div></header><main id="main" class="g1-wrap" tabindex="-1">'+({home,basics,play,lab,report})[route]()+'</main><footer class="g1-footer">كل محاولة تساعدنا على الفهم.</footer></div><dialog class="g1-modal" id="g1-lesson-dialog" aria-labelledby="g1-activity-title"></dialog></div>';
    /* Esc بعد شاشة النهاية المحفوظة يعيد رسم «رحلتي» فتظهر النجوم الجديدة. مستمع واحد لكل نافذة مرسومة (لا يتراكم مع كل درس). */
    query('#g1-lesson-dialog').addEventListener('cancel',()=>{const ended=session;serial++;session=null;if(ended&&ended.saved)setTimeout(()=>{render();query('#main').focus();},0);});

  }
  function closeSession(){serial++;session=null;const dialog=query('#g1-lesson-dialog');if(dialog?.open)dialog.close();}
  /* جلسة: steps (الشرح) ثم items (الأسئلة). mode: lesson | adventure | review. results: واحد لكل سؤال أصلي.
     السؤال الذي أخطأ فيه الطفل يعود مرة واحدة في آخر الجلسة (requeue) إن فصله عنها سؤال آخر. */
  function begin(lesson,mode='lesson',picked=null) {
    const trigger=document.activeElement;closeSession();
    const items=(picked||(lesson.tasks||[]).map(task=>({task,from:lesson.id}))).map((it,idx)=>({task:it.task,idx,requeue:false,from:it.from||null}));
    session={trigger,token:serial,lesson,mode,steps:mode==='lesson'&&Array.isArray(lesson.steps)?lesson.steps:[],items,results:items.map(()=>({first:null,credit:0})),index:0,attempts:0,answered:false,busy:false,cur:{misses:0,level:0},missAt:null};
    query('#g1-lesson-dialog').showModal();drawStage();
  }
  const currentItem=()=>session?session.items[session.index-session.steps.length]||null:null;
  const sourceLesson=item=>(item&&item.from&&lessonById.get(item.from))||(session&&session.mode==='lesson'?session.lesson:null);
  /* مشاهد التدريب الحرّ (استبيان، كتابة العدد) لا تُعاد في «نتذكّر معًا»: ليست شرحًا. */
  const PRACTICE_SCENES=new Set(['survey','number-writing']);
  function syncProgress(){if(!session)return;const total=session.steps.length+session.items.length,bar=query('#g1-lesson-dialog>.g1-progress'),caption=query('[data-step-caption]');
    if(bar){bar.setAttribute('aria-valuemax',String(total));bar.setAttribute('aria-valuenow',String(session.index));const fill=bar.querySelector('.g1-progress-fill');if(fill)fill.style.width=Math.round(session.index/total*100)+'%';}
    if(caption)caption.textContent='الخطوة '+ar(session.index+1)+' من '+ar(total);}
  /* شريط الأفعال ثابت أسفل النافذة: «هَيّا نجرّب» و«نكمل» ظاهران دائمًا مهما طال المشهد. */
  function syncBar(){const bar=query('.g1-actionbar');if(bar)bar.hidden=![...bar.children].some(b=>!b.hidden);}
  function drawStage() {
    if(!session)return;session.cur={misses:0,level:0};session.missAt=null;session.drawnAt=Date.now();const {lesson,mode,index,steps}=session,item=currentItem(),task=item&&item.task,step=steps[index],total=steps.length+session.items.length;query('#g1-lesson-dialog').dataset.at=(sourceLesson(item)||lesson).id;
    /* السؤال المعاد (requeue) يحمل موضع جوابه الأول (slot)، فينتقل الجواب إلى موضع آخر. */
    const choiceOrder=task?order(task,session,item.requeue?item.slot:undefined):[];if(task)item.slot=choiceOrder.findIndex(row=>row.i===task.answer);
    query('#g1-lesson-dialog').innerHTML='<header class="g1-modal-head"><div><span class="g1-kicker">'+(mode==='review'?LOOP_TEXT.reviewKicker:mode==='adventure'?'مغامرة صغيرة':'نفهم ثم نجرّب')+'</span><h2 id="g1-activity-title">'+shown(lesson.title)+'</h2></div>'+button(icon('close'),'close','g1-close','aria-label="إغلاق التدريب"')+'</header><div class="g1-progress" role="progressbar" aria-label="خطوات النشاط" aria-valuemin="0" aria-valuemax="'+total+'" aria-valuenow="'+index+'"><span class="g1-progress-fill" style="width:'+Math.round(index/total*100)+'%"></span></div><div class="g1-modal-body"><p class="g1-caption" data-step-caption>الخطوة '+ar(index+1)+' من '+ar(total)+'</p><section class="g1-stage'+(item&&item.requeue?' g1-stage-again':'')+'">'+(task?(item.requeue?'<p class="g1-caption g1-retry-note">'+LOOP_TEXT.again+'</p>':'')+'<h3 class="g1-step-text">'+shown(task.prompt)+'</h3>'+scene(task.scene)+'<div class="g1-choices">'+choiceOrder.map(({choice,i})=>button((choice.scene?scene(choice.scene):'')+'<bdi dir="'+direction(choice.label)+'">'+shown(choice.label)+'</bdi>','answer','g1-choice','data-answer="'+i+'"')).join('')+'</div><p class="g1-feedback" role="status" id="g1-feedback-'+session.token+'" data-activity-feedback></p><div data-recall aria-live="polite"></div>':'<p class="g1-step-text">'+shown(step.text)+'</p>'+scene(step.scene))+'</section>'+(mode==='lesson'?reference(lesson):'')+'</div><div class="g1-actionbar">'+(task?button('نكمل '+icon('arrow'),'next','g1-primary','hidden'):button('هَيّا نجرّب '+icon('arrow'),'next'))+'</div>';
    syncBar();const heading=query('.g1-step-text');heading.tabIndex=-1;heading.focus({preventScroll:true});query('#g1-lesson-dialog').scrollTop=0;
  }
  /* نهاية الجلسة: الدرجة من المحاولة الأولى، والنجوم، والإتقان (٨٠٪)، وجدول «نتذكّر»؛ كل القرارات في plan(). */
  async function finish() {
    const current=session;if(!current||current.busy)return;current.busy=true;
    const lessonMode=current.mode==='lesson',out=plan(state,{mode:current.mode,lessonId:lessonMode?current.lesson.id:null,items:current.items,results:current.results,now:Date.now(),ids,isDone:done,attempts:current.attempts});
    const next=out.next,points=out.points;
    /* سجلّ المتعلّم (journal.js): «أتمّ الدرس» أوّل مرّة يُتقنه فقط؛ سجلّ قديم بلا best أُنهي بقاعدة النسخة السابقة فلا يُعاد عدّه. */
    const prev=(state.completed||{})[current.lesson&&current.lesson.id],firstMastery=lessonMode&&out.mastered&&!(prev&&(prev.masteredAt||!Number.isInteger(prev.best)));
    /* الحالة تُحدَّث بمجرد نجاح الحفظ، حتى لو أُغلقت النافذة أثناءه، فلا يمحو الدرسُ التالي هذا الدرسَ من التخزين. */
    const ok=await save(JSON.stringify(next));if(ok)state=next;
    if(session!==current||serial!==current.token){if(ok)setTimeout(()=>{if(!session){render();query('#main').focus();}},0);return;}
    if(!ok){current.busy=false;query('.g1-modal-body').innerHTML='<p class="g1-notice" role="alert">تعذّر حفظ الخطوة. تأكّد من ملف الطالب والمساحة المتاحة، ثم أعد المحاولة.</p>'+button('أحاول حفظ الخطوة','retry-save');const bar=query('.g1-actionbar');if(bar)bar.hidden=true;return;}
    current.saved=true;
    if(firstMastery)try{dispatchEvent(new CustomEvent('bustan:learn',{detail:{type:'lesson_complete',subject:'g2-'+C.id,lesson:current.lesson.id,score:points,stars:out.stars}}))}catch(_){}
    /* «أحسنت» في النهاية فقط لثلاث نجوم (٩٠٪ فأكثر). */
    const n=out.stars,tier=n===3?'done3':(lessonMode?'done':'roundDone')+n,heading=LOOP_TEXT[tier],mastered=out.mastered,rec=out.rec;
    const note=LOOP_TEXT[lessonMode?(mastered?(out.entry?'noteMasteredLater':n===3?'noteMasteredFull':'noteMastered'):'noteAgain'):current.mode==='review'?(out.anyMiss?'noteReviewMiss':'noteReviewDone'):(out.queued.length?'noteQueued':out.anyMiss?'noteAdventureMiss':'noteAdventureDone')];
    const nl=nextLesson(),hasNext=lessonMode&&nl&&!done(nl.id)&&nl.id!==current.lesson.id,homeIcon=actIcon(icon('home'));
    const goOn=button(homeIcon+'<span>'+LOOP_TEXT.goOnJourney+'</span>','finish','g1-secondary g1-act');
    const actions=lessonMode&&!mastered?button(actIcon(RETRY_ICON)+'<span>'+LOOP_TEXT.tryAgain+'</span>','replay','g1-primary g1-act')+goOn:hasNext?button('<span>'+LOOP_TEXT.nextLesson+'</span>'+actIcon(icon('arrow')),'next-lesson','g1-primary g1-act')+goOn:button(homeIcon+'<span>'+LOOP_TEXT.backHome+'</span>','finish','g1-primary g1-act');
    query('#g1-lesson-dialog').innerHTML='<div class="g1-finish g1-finish-'+n+'"><img src="../../assets/img/'+(n===3?'av-celebrate':'av-encourage')+'.webp" width="170" height="170" alt="'+(n===3?'زيتون يحتفل بخطوتك':'زيتون يشجّعك')+'">'+starRow(n,'g1-stars-lg')+'<h2 id="g1-activity-title">'+heading+'</h2><p>'+note+'</p>'+(rec&&rec.best>points?'<p class="g1-best">'+LOOP_TEXT.best+' '+starRow(stars(rec.best),'g1-stars-sm')+'</p>':'')+'<div class="g1-finish-actions">'+actions+'</div></div>';
    query('.g1-finish-actions button').focus();
  }
  /* «هَيّا نجرّب» و«نكمل» في المكان نفسه من الشريط: لمسة ثانية خلال TAP_GAP من رسم الخطوة تُهمل، فلا تُتخطّى خطوة شرح. */
  function nextStage(){if(!session||session.busy)return;if(Date.now()-(session.drawnAt||0)<TAP_GAP)return;const steps=session.steps;if(session.index>=steps.length&&!session.answered)return;session.index++;session.answered=false;if(session.index>=steps.length+session.items.length)finish();else drawStage();}
  // تسجيل الإجابة في تقرير الأهل (report-log.js)
  function logAnswer(index,ok,task){try{const R=window.BUSTAN_REPORT;if(!R||!R.record)return;const b=query('[data-answer="'+index+'"]')||document.activeElement;if(!b)return;const txt=x=>String(x==null?'':x).replace(/<[^>]*>/g,' ');const good=task.choices&&task.choices[task.answer];R.record(b,ok,{l:txt(session.lesson.title),q:txt(task.prompt),c:ok?'':txt(good&&(good.label||good.aria))})}catch(e){}}
  /* الإجابة (انظر judge وrecord): صحيحة من أول محاولة → «أحسنت!» والشرح. الخطأ الأول → تلميح، ولوحة «نتذكّر معًا» تعيد شرح الدرس،
     ويُطفأ الخيار الخاطئ فقط إن كانت الخيارات ثلاثة فأكثر. الخطأ الثاني → «لَا بَأْسَ، نَتَعَلَّمُ مَعًا:» والطريقة، ويضيء الجواب الصحيح فيختاره الطفل ليكمل، بلا مديح. */
  function answer(index){if(!session||session.answered||session.busy||!settled(session.drawnAt,Date.now()))return;const item=currentItem(),task=item&&item.task;if(!task||!Number.isInteger(index)||index<0||index>=task.choices.length)return;
    const pos=session.index-session.steps.length,options=task.choices.length,step=record(session,pos,index===task.answer,Date.now(),options);
    /* null: لمسة خاطئة مكرّرة خلال TAP_GAP (نقرة مزدوجة)، أو لمسة خلال ANSWER_GAP من ظهور السؤال — تُهمل ولا تُحسب. */
    if(!step)return;session.attempts++;const verdict=step.verdict,feedback=query('[data-activity-feedback]');
    if(!verdict.done){logAnswer(index,false,task);
      /* يعود السؤال مرة واحدة في آخر الجلسة؛ يطول شريط التقدّم خطوة يراها الطفل. */
      if(step.requeued)syncProgress();
      const picked=query('[data-answer="'+index+'"]');let lostFocus=false;
      if(picked){picked.setAttribute('aria-pressed','false');picked.classList.remove('g1-shake');void picked.offsetWidth;picked.classList.add('g1-shake');if(verdict.disable){picked.disabled=true;picked.classList.add('g1-crossed');lostFocus=true;}}
      if(verdict.event==='recall'){
        /* «نتذكّر معًا»: شرح حقيقي فقط (انظر recallPlan): خطوات الدرس، أو شرح درس من الوحدة، أو شرح السؤال نفسه.
           التلميح فوقه بلا جملة تكرّرها اللوحة، واللوحة على ما أشار إليه التلميح (recallFeedback)؛ وإن لم يبقَ منه شيء: «لِنَنْظُرْ مَرَّةً أُخْرَى.» واللوحة. */
        const source=sourceLesson(item),choice=task.choices[index],re=recallPlan(task,source,source&&unitOf.get(source.id)),recall=query('[data-recall]');
        const fit=recallFeedback((choice&&choice.why)||task.hint||(source&&source.hint)||'',re.steps),hint=fit.hint;re.steps=fit.steps;
        feedback.className='g1-feedback g1-retry';feedback.textContent=LOOP_TEXT.retry+(hint?' '+LOOP_TEXT.hintLead+' '+ar(hint):re.steps.length?'':' '+LOOP_TEXT.tryOther)+(step.requeued?' '+LOOP_TEXT.later:'');
        if(recall&&re.steps.length)recall.innerHTML='<details class="g1-recall" open><summary>'+icon('leaf')+' '+LOOP_TEXT.recall+'</summary><div class="g1-recall-body">'+re.steps.map(st=>'<div class="g1-recall-step"><p class="g1-recall-text">'+shown(st.text)+'</p>'+(st.scene&&!PRACTICE_SCENES.has(st.scene.type)?scene(st.scene):'')+'</div>').join('')+'</div></details>';
      }else{
        /* الطريقة والجواب: يضيء الخيار الصحيح، ولا يُطفأ شيء. */
        const target=query('[data-answer="'+task.answer+'"]');
        feedback.className='g1-feedback g1-method';feedback.innerHTML='<span><b>'+LOOP_TEXT.method+'</b> '+shown(task.explain)+'</span><small class="g1-method-tip">'+icon('finger')+LOOP_TEXT.tapIt+'</small>';
        if(target){target.classList.remove('g1-reveal');void target.offsetWidth;target.classList.add('g1-reveal');target.setAttribute('aria-describedby',feedback.id);}
      }
      if(lostFocus){feedback.tabIndex=-1;feedback.focus({preventScroll:true});}
      feedback.scrollIntoView({block:'nearest'});return;}
    conclude(index,verdict,item,task);
  }
  /* إنهاء السؤال: المديح فقط من أول محاولة؛ بعد خطأ سطر محايد بلا مديح. «سنعود إليه بعد قليل» فقط إن كانت له نسخة تعود فعلًا. */
  function conclude(index,verdict,item,task){session.answered=true;logAnswer(index,true,task);const feedback=query('[data-activity-feedback]');
    const ev=verdict.event,lineKey=ev==='guided'?(item.reasked&&!item.requeue?'guided':'answerIs'):ev;
    feedback.className='g1-feedback '+(ev==='good'||ev==='recovered'?'g1-success':'g1-neutral');
    feedback.innerHTML=ev==='good'?'أحسنت! '+shown(task.explain):'<b>'+LOOP_TEXT[lineKey]+'</b>'+(ev==='guided'?'':' '+shown(task.explain));
    app.querySelectorAll('[data-answer]').forEach(choice=>{choice.disabled=true;choice.classList.toggle('g1-selected',Number(choice.dataset.answer)===index);});
    const next=query('[data-action="next"]');next.hidden=false;syncBar();next.classList.add('g1-ready');next.focus();feedback.scrollIntoView({block:'nearest'});
  }
  app.addEventListener('click',event=>{
    const target=event.target.closest('button');if(!target||target.disabled)return;
    if(target.dataset.lesson){const lesson=lessons.find(l=>l.id===target.dataset.lesson);if(lesson)begin(lesson);return;}
    const action=target.dataset.action;
    if(action==='continue'){const lesson=nextLesson();if(lesson)begin(lesson);}
    else if(action==='term'){term=Number(target.dataset.term);render();}
    else if(action==='close'){const trigger=session?.trigger;closeSession();if(trigger?.isConnected)trigger.focus({preventScroll:true});}
    else if(action==='finish'){if(currentRoute()!=='home')location.hash='/home';else{render();query('#main').focus();}}
    else if(action==='next')nextStage();
    else if(action==='retry-save')finish();
    else if(action==='answer')answer(Number(target.dataset.answer));
    else if(action==='adventure'){const unit=C.units.find(u=>u.id===target.dataset.unit);if(!unit)return;const pool=unit.lessons.flatMap(l=>l.tasks.map(task=>({task,from:l.id})));const shuffled=pool.map(row=>({row,key:Math.random()})).sort((a,b)=>a.key-b.key).slice(0,3).map(x=>x.row);if(shuffled.length)begin({title:unit.title,tasks:[],steps:[]},'adventure',shuffled);}
    /* «نتذكّر»: حتى ٣ دروس حان موعدها، سؤالان من كل درس، مخلوطة؛ بلا شرح في البداية (نتذكّر أولًا)، والشرح يعود عند الخطأ. */
    else if(action==='review'){const picked=[];for(const id of dueNow().slice(0,REVIEW_LESSONS)){const lesson=lessonById.get(id);lesson.tasks.map(task=>({task,key:Math.random()})).sort((a,b)=>a.key-b.key).slice(0,REVIEW_PER_LESSON).forEach(row=>picked.push({task:row.task,from:id}));}
      const mixed=picked.map(row=>({row,key:Math.random()})).sort((a,b)=>a.key-b.key).map(x=>x.row);if(mixed.length)begin({title:LOOP_TEXT.reviewIntro,tasks:[],steps:[]},'review',mixed);}
    else if(action==='replay'){const lesson=session&&session.mode==='lesson'?session.lesson:null;if(lesson)begin(lesson);}
    else if(action==='next-lesson'){render();const lesson=nextLesson();if(lesson&&!done(lesson.id))begin(lesson);else query('#main').focus();}
    else if(action==='place'){const key=target.dataset.place,delta=Number(target.dataset.delta);if(!Object.hasOwn(places,key)||![1,-1].includes(delta))return;places[key]=Math.max(0,Math.min(9,places[key]+delta));query('[data-place-value="'+key+'"]').textContent=ar(places[key]);query('[data-place-scene]').innerHTML=scene({type:'place-value',...places});query('[data-lab-feedback]').textContent='';}
    else if(action==='check-places'){const value=places.hundreds*100+places.tens*10+places.ones;labFeedback(value===labTarget,value===labTarget?'أحسنت! المجموعات تمثّل العدد '+ar(labTarget)+'.':'أعدّ المئات والعشرات والآحاد، ثم غيّر المجموعات لتكوّن '+ar(labTarget)+'.');}
    else if(action==='new-number'){labTarget=1+Math.floor(Math.random()*999);places={hundreds:0,tens:0,ones:0};render();}
    else if(action==='word-pick'){const i=Number(target.dataset.word),item=C.lab.items[wordIndex%C.lab.items.length];if(!Number.isInteger(i)||i<0||i>=item.words.length||wordPicks.includes(i))return;wordPicks.push(i);updateWords();}
    else if(action==='word-undo'){wordPicks.pop();updateWords();}
    else if(action==='word-clear'){wordPicks=[];updateWords();}
    else if(action==='new-sentence'){wordIndex=(wordIndex+1)%C.lab.items.length;wordPicks=[];wordOrder=[];query('.g1-lab').outerHTML=wordLab();query('[data-word]').focus({preventScroll:true});}
    else if(action==='check-words'){const item=C.lab.items[wordIndex%C.lab.items.length],ok=wordPicks.length===item.words.length&&wordPicks.every((value,index)=>item.words[value]===item.words[index]);labFeedback(ok,ok?'أحسنت! نقرأ الجملة: '+item.words.join(' '):'أقرأ التلميح وأتأمل الكلمات، ثم أرتّبها من جديد.');}
    else if(action==='category'){const item=C.lab.items[categoryIndex%C.lab.items.length],ok=Number(target.dataset.category)===item.category;labFeedback(ok,ok?'أحسنت! '+item.label+' من '+C.lab.categories[item.category]+'.':'أفكّر في معنى المجموعة، ثم أجرّب مرة أخرى.');}
    else if(action==='new-category'){categoryIndex=(categoryIndex+1)%C.lab.items.length;render();}

    else if(action==='print')window.print();
  });
  /* رابط مباشر من صفحة الطفل الرئيسية أو لوحة «ماذا بعد» (learner.js): #/home?l=<id> يختار فصل الدرس الدراسي ثم يفتح الدرس نفسه،
     فيصل الطفل إلى الدرس الموعود لا إلى درس الفصل المعروض. يُستبدل الرابط بـ #/home فلا يُعاد فتحه عند التحديث. */
  function openLinked(){const m=/^#\/home\?l=([^&#]+)/.exec(location.hash);if(!m||!state)return false;
    try{history.replaceState(null,'',location.pathname+location.search+'#/home');}catch(_){}
    let id='';try{id=decodeURIComponent(m[1]);}catch(_){return false;}
    const lesson=lessonById.get(id);if(!lesson)return false;
    if(lesson.term)term=lesson.term;render();begin(lesson);return true;}
  window.addEventListener('hashchange',()=>{if(openLinked())return;render();query('#main').focus();});
  window.addEventListener('storage',event=>{if(['bustan_owner','bustan_session'].includes(event.key))closeSession();});
  for(const event of ['online','offline'])window.addEventListener(event,()=>{const target=query('.g1-connection');if(target)target.textContent=navigator.onLine?'جاهزون لنتعلّم':'نتعلّم دون إنترنت';});
  P.ready.then(ok=>{if(!ok){app.innerHTML='<p class="g1-notice" role="alert">'+esc(P.error()||'تعذّر قراءة ملفك. أعد فتحه من صفحة الدخول.')+'</p>';return;}if(!P.PER.includes(C.key)){app.innerHTML='<p class="g1-notice" role="alert">أعد فتح الموقع متصلًا بالإنترنت لاستكمال تجهيز الصف الثاني.</p>';return;}student=P.current();if(!student){location.replace('../../login.html?next='+encodeURIComponent('g2/'+C.id+'/'));return;}save=P.writer(C.key);state=normalize(P.readProgress(C.key),ids);render();openLinked();try{if(P.current()?.id===student.id)localStorage.setItem('bustan_last',JSON.stringify({grade:2,subject:C.id,path:'g2/'+C.id+'/',t:Date.now()}));}catch(_){}
    if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{const target=query('.g1-connection');if(target)target.textContent='تعذّر تجهيز الأنشطة دون إنترنت. أبقِ الصفحة مفتوحة.';});
  }).catch(()=>{app.innerHTML='<p class="g1-notice" role="alert">تعذّر فتح ملف الطالب. عُد إلى صفحة الدخول.</p>';});
})();

/* إطلاق: روابط الكتاب الرسمية خارجية؛ دون اتصال نعرض ملاحظة بدل صفحة معطلة. */
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-book-link]');if(!a||navigator.onLine!==false)return;e.preventDefault();var n=a.parentNode.querySelector('.g1-offline-book');if(!n){n=document.createElement('span');n.className='g1-offline-book';n.setAttribute('role','status');a.insertAdjacentElement('afterend',n);}n.textContent='كتاب الوزارة يحتاج إلى اتصال بالإنترنت. يمكنك متابعة التدريب الآن، وفتح الكتاب حين يعود الاتصال.';},true);
