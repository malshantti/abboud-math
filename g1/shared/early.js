/* أنشطة الصف الأول: خطوة واحدة في الشاشة، وحفظ مستقل لكل طفل. */
(() => {
  'use strict';
  const ar=value=>String(value??'').replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const shown=value=>esc(ar(value));
  /* الإنجليزية داخل صفحة عربية: النص الإنجليزي الخالص يأخذ اتجاهه ولغته وأرقامه اللاتينية،
     والإنجليزي داخل جملة عربية يُعزل في <bdi>، فلا تنقلب «Hello!» إلى «!Hello». */
  const LATIN=/[A-Za-z]/,ARABIC=new RegExp('[\\u0621-\\u064a]');
  const isEn=value=>LATIN.test(String(value??''))&&!ARABIC.test(String(value??''));
  const langAttr=value=>isEn(value)?' dir="ltr" lang="en"':'';
  function rich(value){const text=String(value??'');if(!LATIN.test(text))return shown(text);if(!ARABIC.test(text))return esc(text);
    let out='',last=0;for(const m of text.matchAll(/[A-Za-z][A-Za-z0-9’' ,\-]*[A-Za-z0-9][.!?]*|[A-Za-z][.!?]*/g)){out+=shown(text.slice(last,m.index))+'<bdi dir="ltr" lang="en">'+esc(m[0])+'</bdi>';last=m.index+m[0].length;}
    return out+shown(text.slice(last));}
  /* خيار رمزي قصير (حرف، مقطع، عدد): يُعرض مرة واحدة وبحجم كبير يكفي لتمييز النقاط. */
  const glyphs=value=>String(value??'').replace(new RegExp('[\\u064B-\\u065F\\u0670\\s]','g'),'').length;
  const sameSymbol=choice=>!!choice.scene&&choice.scene.type==='symbol'&&String(choice.scene.value).trim()===String(choice.label).trim();
  const choiceSize=choice=>choice.big?' g1-choice-big':(choice.scene&&!sameSymbol(choice))?'':glyphs(choice.label)<=2?' g1-choice-big':glyphs(choice.label)<=4?' g1-choice-mid':'';
  /* \u0625\u0634\u0627\u0631\u062a\u0627 \u0627\u0644\u0645\u0642\u0627\u0631\u0646\u0629 \u0648\u062d\u062f\u0647\u0645\u0627 \u062a\u064f\u0639\u0631\u0636\u0627\u0646 \u0645\u0646 \u0627\u0644\u064a\u0645\u064a\u0646 \u0643\u0627\u0644\u0643\u062a\u0627\u0628 \u0627\u0644\u0641\u0644\u0633\u0637\u064a\u0646\u064a: \u00ab\u0623\u0643\u0628\u0631 \u0645\u0646\u00bb \u062a\u064f\u0631\u0649 \u0641\u062a\u062d\u062a\u0647\u0627 \u0646\u062d\u0648 \u0627\u0644\u064a\u0645\u064a\u0646\u060c \u0645\u062b\u0644 \u0627\u0644\u0645\u0634\u0647\u062f \u0648\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u062a\u0635\u062d\u064a\u062d. */
  const direction=value=>/^\s*[<>]\s*$/.test(String(value))?'rtl':/[\u0621-\u064a\u066e-\u06d3]/.test(String(value).replace(/[٠-٩۰-۹]/g,''))?'rtl':'ltr';
  /* حلقة التعلّم: الدرجة من المحاولة الأولى، والنجوم، والإتقان، ومراجعة متباعدة «نتذكّر».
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
    /* review: {id:{box,due,n}} لدروس المادة فقط؛ لا يُضاف المفتاح إلا إن بقي فيه مدخل صالح. */
    const review=input.review&&typeof input.review==='object'&&!Array.isArray(input.review)?input.review:{},kept={};
    for(const id of ids){if(!Object.hasOwn(review,id))continue;const e=review[id];
      if(e&&typeof e==='object'&&intIn(e.box,0,BOX_DAYS.length-1)&&intIn(e.due,0,8640000000000000)&&intIn(e.n,0,10000)){kept[id]={box:e.box,due:Math.min(e.due,latest),n:e.n};if(intIn(e.t,1,8640000000000000))kept[id].t=e.t;}}
    /* ساعة جهاز متقدّمة قد تكتب موعدًا بعيدًا جدًا: لا موعد أبعد من آخر صندوق ويوم. */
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
  /* آلة الإجابة (بلا DOM): st={misses,level} لعرض السؤال الحالي. level 1 = نتذكّر الشرح، level 2 = نعرض الطريقة والجواب.
     «رائع» (good) فقط لإجابة صحيحة من أول لمسة. لا يُطفأ خيار في سؤال من خيارين: إطفاؤه يكشف الجواب. */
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
       (بعد «نتذكّر معًا» حين لا إعادة، أو عند إعادته في آخر الدرس) يأخذ SHORT_CREDIT=٠٫٧٥ بدل ٠ أو ٠٫٥.
       فخطأ واحد مُستدرَك في درس من سؤال واحد = ٧٥ = نجمتان، غير متقن، ويعود في «نتذكّر» غدًا. */
  const TAP_GAP=700,SHORT_LESSON=3,SHORT_CREDIT=.75;
  /* لمسة على خيار (أو على الخط أو «أتحقق») خلال ANSWER_GAP من ظهور السؤال (core.drawnAt) تُهمل: هي غالبًا لمسة ثانية على «نكمل» وقعت على خيار في السؤال الجديد. */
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
     o={mode:'lesson'|'adventure'|'review',lessonId,items,results,now,ids,isDone}.
     في الدرس: أقل من ٨٠ → weak (غدًا). ٨٠ فأكثر ومدخل تذكّر قائم: pass فقط إن حان موعده؛ وإن لم يحن وكان في الصندوق ٠ (درس ضعيف أُعيد جيدًا) → strong (٣ أيام)؛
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
  /* «نتذكّر معًا»: ما نعيد عرضه بعد الخطأ الأول. نعرض خطوات الشرح الحقيقية فقط:
     لا خطوة رسم (trace)، ولا «ألمس كل شيء» (لا تستجيب داخل اللوحة)، ولا تعليمات عامة بلا شرح («أجيب عن أسئلة الوحدة.»، «أراجع.»…)، ولا خطوة recall:false.
     درس مراجعة بلا شرح → شرح درس من الوحدة نفسها فيه السؤال نفسه (النص والجواب، ثم النص). وإلا → شرح السؤال نفسه (explain) إن لم يكتب الجواب، وإلا لا لوحة (نعيد السؤال). */
  const NO_TEACH=/^(أجيب عن أسئلة الوحدة|أراجع|أقرأ|أسمع، ثم أرتّب|أعدّ، ثم أختار)\.?$/,ACTION_ONLY=/^(ألمس كل شيء|أرسمه بإصبعي|أرسم الحرف بإصبعي)/;
  const plainText=v=>String(v??'').replace(/[​-‏⁠﻿]/g,'').replace(/\s+/g,' ').trim();
  const teaches=st=>!!st&&typeof st.text==='string'&&!!plainText(st.text)&&!st.trace&&st.recall!==false&&!NO_TEACH.test(plainText(st.text))&&!ACTION_ONLY.test(plainText(st.text));
  /* بصمة السؤال لاقتراض شرح درس آخر: نوع المشهد، والعملية (+ − × ÷)، وهل فيها حمل/استلاف (عبور العشرة)، وهل فيها صفر.
     «١٥ − ٨» بالرموز لا يأخذ شرح «الرجوع إلى عشرة» المرسوم، و«٤ + ٣» لا يأخذ شرح درس الصفر لأن الجواب صادف ٧. */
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
    /* شرح السؤال لا يُعرض هنا إن كان يكتب الجواب نفسه (مثل «في السلة ٣.»): الكشف للمرحلة الثانية فقط. */
    const bare=v=>plainText(v).replace(/[\u064B-\u065F\u0670\s.،:]/g,''),answer=key(task);
    if(task&&typeof task.explain==='string'&&bare(task.explain)&&!(answer&&bare(answer)&&bare(task.explain).includes(bare(answer))))return {steps:[{text:task.explain,say:task.sayExplain,lang:'ar'}],from:null,kind:'explain'};
    if(cand.length)return {steps:cand[0].steps.filter(teaches),from:cand[0].id,kind:'unit'};
    return {steps:[],from:null,kind:'none'};}
  /* موعد التذكّر في التقرير، بالعدد والمعدود (كما في ar-count.js): اليوم، غدًا، بعد يومين، بعد ٣–١٠ أيام، بعد ١١ يومًا فأكثر. */
  const daysLabel=n=>{const r=n%100;return n<=0?'اليوم':n===1?'غدًا':n===2?'بعد يومين':'بعد '+ar(n)+' '+(n>=100&&r<=2?'يوم':r>=3&&r<=10?'أيام':'يومًا');};
  /* يوزّع موضع الإجابة الصحيحة: لا يتكرر الموضع نفسه في سؤالين متتاليين، ويبدّل نمط المواضع.
     avoid: موضع الجواب حين ظهر السؤال أول مرة؛ السؤال المعاد في آخر الدرس ينتقل جوابه إلى موضع آخر، فلا يُجاب من الذاكرة المكانية. */
  function order(task,current,avoid){const list=task.choices.map((choice,i)=>({choice,i}));const n=list.length,correct=list[task.answer];
    if(!current.slots||!current.slots.length){const a=[...Array(n).keys()];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}current.slots=a;}
    let pos=current.slots.shift()%n;if(pos===current.lastPos&&n>1)pos=(pos+1+Math.floor(Math.random()*(n-1)))%n;
    if(Number.isInteger(avoid)&&pos===avoid&&n>1){const free=[...Array(n).keys()].filter(k=>k!==avoid&&k!==current.lastPos),any=[...Array(n).keys()].filter(k=>k!==avoid);pos=(free.length?free:any)[Math.floor(Math.random()*(free.length?free:any).length)];}
    current.lastPos=pos;
    const rest=list.filter(x=>x!==correct);for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]];}
    rest.splice(pos,0,correct);return rest;}
  window.G1_ORDER=order;
  window.G1_PROGRESS=Object.freeze({normalize,score,stars,schedule,dueList,judge,record,plan,recallPlan,teachKey,settled,daysLabel,MASTERY,TAP_GAP,ANSWER_GAP,SHORT_LESSON,SHORT_CREDIT,BOX_DAYS:Object.freeze(BOX_DAYS.slice()),REVIEW_LESSONS,REVIEW_PER_LESSON});
  if(typeof document==='undefined')return;
  const C=window.G1_COURSE,P=window.PROFILES,A=window.G1_ART,app=document.getElementById('app');
  if(!C||!P||!A){app.innerHTML='<p class="g1-notice" role="alert">تعذّر تحميل النشاط. أعد فتح الصفحة.</p>';return;}
  /* سؤال الإحماء العام في sync.js نصّي بلا صوت ولا صور، ومن خارج أول درس؛ لا يناسب طفل الصف الأول.
     نعلّمه «مُشاهَدًا» بمفتاحه نفسه (bustan_warm_g1_<المادة>) قبل أن يعمل، فلا يظهر في مواد الصف الأول. */
  try{const warmKey='bustan_warm_g1_'+C.id;if(!localStorage.getItem(warmKey))localStorage.setItem(warmKey,'g1-off');}catch(_){}
  /* درس مدموج (mergedInto): يُخفى من القوائم، ويبقى معرّفه وإنجازه السابق محسوبًا للدرس الذي دُمج فيه. */
  const merged={};const unmerge=list=>list.filter(lesson=>{if(!lesson.mergedInto)return true;(merged[lesson.mergedInto]=merged[lesson.mergedInto]||[]).push(lesson.id);return false;});
  C.units.forEach(unit=>{unit.lessons=unmerge(unit.lessons);});if(C.foundations)C.foundations=unmerge(C.foundations);
  const curriculum=C.units.flatMap(unit=>unit.lessons.map(lesson=>({...lesson,unit:unit.title,term:unit.term})));
  const foundations=(C.foundations||[]).map(lesson=>({...lesson,unit:'الأساسيات'}));
  /* درس أخفته لوحة الإدارة (live-merge.js) لا يُعرض، ويبقى معرّفه هنا حتى لا يُمسح تقدّمه المحفوظ عند الحفظ التالي. */
  const lessons=[...curriculum,...foundations],ids=[...lessons.map(lesson=>lesson.id),...Object.values(merged).flat(),...Object.keys((window.BUSTAN_LIVE_STATE||{}).names||{})];
  /* مصدر كل سؤال: للمغامرة والتذكّر نعرف درسه، فنعيد شرحه عند الخطأ ونجدول تذكّره. */
  const unitOf=new Map();C.units.forEach(unit=>unit.lessons.forEach(lesson=>unitOf.set(lesson.id,unit.lessons)));
  const lessonById=new Map(lessons.map(lesson=>[lesson.id,lesson])),taskFrom=new WeakMap();lessons.forEach(lesson=>lesson.tasks.forEach(task=>{if(task&&typeof task==='object'&&!taskFrom.has(task))taskFrom.set(task,lesson.id);}));
  const routeNames={home:'رحلتي',basics:'الأساسيات',play:'المغامرات',lab:'المختبر',report:'تقرير التعلّم'};
  const shortNames={home:'رحلتي',basics:'الأساسيات',play:'المغامرات',lab:'المختبر',report:'التقرير'};
  const routes={home:'home',basics:'seed',play:'map',lab:'lab',report:'report'};
  const icon=name=>A.icon(name),scene=value=>value?A.scene(value):'';
  const query=selector=>app.querySelector(selector);
  let state,save,student,term=1,session=null,serial=0,labCount=0,labTarget=3,traceLetter=null,labMode='count';
  const done=id=>Object.hasOwn(state.completed,id)||(merged[id]||[]).some(old=>Object.hasOwn(state.completed,old));
  /* الدرس التالي يتخطّى التدريبات الاختيارية (مراجعة إضافية أو إثراء)؛ تبقى ظاهرة في الوحدة لمن يريدها. */
  const nextLesson=()=>{const selected=curriculum.filter(lesson=>lesson.term===term);return selected.find(lesson=>!done(lesson.id)&&!lesson.optional)||selected.find(lesson=>!done(lesson.id))||selected[0];};
  const extraTag=lesson=>lesson.optional&&!/^إثراء/.test(lesson.title||'')?'<span class="g1-extra-tag">اختياري</span>':'';
  const totalDone=()=>curriculum.filter(lesson=>done(lesson.id)).length;
  const dayKey=d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
  const dayStreak=()=>{const days=new Set(Object.values(state.completed).map(r=>{const d=new Date(r.at);return Number.isFinite(d.getTime())?dayKey(d):null}).filter(Boolean));let n=0;const t=new Date();if(!days.has(dayKey(t)))t.setDate(t.getDate()-1);while(days.has(dayKey(t))){n++;t.setDate(t.getDate()-1)}return n;};
  const currentRoute=()=>Object.hasOwn(routeNames,location.hash.slice(2))?location.hash.slice(2):'home';
  const button=(label,action,style='g1-primary',extra='')=>'<button type="button" class="'+style+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
  const AU=window.G1_AUDIO||null,lang=C.id==='english'?undefined:'ar';
  /* نص رسالة المحاولة الخاطئة؛ نسخته المشكولة في G1_AUDIO.ENGINE بالمفتاح نفسه. */
  const RETRY_TEXT={retry:'لِننظر مرة أخرى، ونجرّب اختيارًا آخر.',retryBuild:'نعدّ ما في السلة، ثم نتحقّق مرة أخرى.',retryLine:'نعدّ على خط الأعداد، ثم نختار مرة أخرى.'};
  const say=(text,opts)=>AU?AU.button(text,opts):'';
  /* نصوص حلقة التعلّم كما تظهر؛ نسخها المشكولة المسجّلة في G1_AUDIO.ENGINE بالمفتاح نفسه. */
  const LOOP_TEXT={goodRetry:'صحيح، فكّرنا مرة أخرى فوجدناه.',recovered:'أحسنّا، تذكّرناه هذه المرة.',recall:'نتذكّر معًا',method:'هكذا نفكّر:',tapIt:'نلمس الجواب المضيء لنكمل.',buildIt:'نضع هذا العدد في السلة، ثم نتحقّق.',answerIs:'هذا هو الجواب.',guided:'هذا هو الجواب. سنعود إليه بعد قليل.',done3:'رائع! أتممنا الخطوة.',done2:'أحسنّا! أتممنا الدرس.',done1:'أتممنا الدرس. نعيده لنتقنه.',reviewIntro:'نتذكّر ما تعلّمنا',roundDone2:'أحسنّا! أتممنا الجولة.',roundDone1:'أتممنا الجولة.'};
  const engine=key=>AU&&AU.ENGINE[key]?[{text:AU.ENGINE[key],lang:'ar'}]:[];
  /* أول عبارة مسجّلة فعلًا من قائمة مفاتيح: العبارة الدقيقة إن سُجّلت، وإلا بديل مسجّل يحمل المعنى (goOn، partDone). */
  const voicedFirst=(...keys)=>{if(!AU||typeof AU.has!=='function')return [];for(const k of keys){const l=engine(k);if(l.length&&AU.has(l[0].text,'ar'))return l;}return [];};
  /* الصوت التلقائي (بعد الإجابة ونهاية الدرس) يحترم «الصوت متوقف»؛ زر السماعة يشغّل دائمًا. */
  const speak=list=>{if(AU&&list&&list.length)AU.autoplay(list);};
  /* زر سماعة يعيد عبارة الشاشة الرئيسية المسجّلة (لا يظهر إن لم يُسجَّل شيء). */
  const sayMain=(action,list)=>AU&&list&&list.length?'<button type="button" class="g1-say g1-say-lg" data-action="'+action+'" aria-label="اسْتَمِعْ">'+AU.ICON+'</button>':'';
  /* أيقونات تُفهم دون قراءة: ↻ نعيد، والبيت لرحلتي، والسهم للتالي. */
  const RETRY_ICON='<svg class="g1-icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M50 34A18 18 0 1 1 43 18"/><path d="M44 6v13H31"/></svg>';
  const actIcon=svg=>'<span class="g1-act-icon" aria-hidden="true">'+svg+'</span>';
  const STAR='<svg class="g1-star" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.1l-5.7 3.1 1.2-6.4-4.7-4.5 6.4-.8z"/></svg>';
  const starLabel=n=>(['لا نجوم','نجمة واحدة','نجمتان','ثلاث نجوم'][n]||'')+' من ثلاث';
  const starRow=(n,cls='')=>'<span class="g1-stars'+(cls?' '+cls:'')+'" role="img" aria-label="'+starLabel(n)+'">'+[1,2,3].map(i=>'<i class="'+(i<=n?'g1-star-on':'g1-star-off')+'">'+STAR+'</i>').join('')+'</span>';
  /* الصفر العربي «٠» نقطة صغيرة يظنها الطفل خطأ: نرسمه معيّنًا واضحًا ونكتب تحته «صفر». */
  const countHTML=n=>n===0?'<span class="g1-zero"><i class="g1-zero-mark" aria-hidden="true"></i><small>صفر</small></span>':ar(n);
  const setCount=(el,n)=>{if(!el)return;el.innerHTML=countHTML(n);el.classList.toggle('g1-is-zero',n===0);};
  /* سجل الدرس: يُحسب الدرس المدموج القديم أيضًا؛ أفضل نتيجة مسجّلة تغلب. السجل القديم بلا best = «مكتمل، نجمة واحدة». */
  const recOf=id=>{const all=[state.completed[id],...(merged[id]||[]).map(old=>state.completed[old])].filter(Boolean);if(!all.length)return null;const scored=all.filter(r=>Number.isInteger(r.best));return scored.length?scored.reduce((a,b)=>b.best>a.best?b:a):all[0];};
  const lessonStars=id=>{const r=recOf(id);return !r?0:Number.isInteger(r.best)?stars(r.best):1;};
  const reviewOf=id=>state.review&&Object.hasOwn(state.review,id)?state.review[id]:null;
  const isMastered=id=>{const r=recOf(id),e=reviewOf(id);return !!r&&Number.isInteger(r.best)&&r.best>=MASTERY&&!(e&&e.box===0);};
  const isDue=id=>{const e=reviewOf(id);return !!e&&e.due<=Date.now()&&lessonById.has(id);};
  const dueNow=()=>dueList(state,Date.now()).filter(id=>lessonById.has(id)&&lessonById.get(id).tasks.length);
  const waiting=n=>n===1?'درس واحد ينتظر التذكّر':n===2?'درسان ينتظران التذكّر':ar(n)+(n<=10?' دروس تنتظر':' درسًا ينتظر')+' التذكّر';
  const inDays=due=>daysLabel(Math.round((dayStart(due,0)-dayStart(Date.now(),0))/86400000));
  const lessonButton=(lesson,index)=>{const isDone=done(lesson.id),rec=recOf(lesson.id),scored=!!rec&&Number.isInteger(rec.best),n=lessonStars(lesson.id),due=isDue(lesson.id);
    return '<button type="button" class="g1-lesson '+(isDone?'g1-done':'')+(due?' g1-due':'')+'" data-lesson="'+esc(lesson.id)+'" aria-label="'+esc('الدرس '+ar(index+1)+': '+String(lesson.title||'').replace(/<[^>]*>/g,'')+(isDone?' — أتممته':'')+(scored?'، '+starLabel(n):'')+(due?'، يحتاج تذكّرًا':''))+'"><span class="g1-node">'+(isDone?icon('check'):ar(index+1))+'</span><span><b'+langAttr(lesson.title)+'>'+rich(lesson.title)+'</b>'+extraTag(lesson)+'<small class="g1-goal">'+shown(lesson.goal)+'</small>'+(scored||due?'<span class="g1-lesson-meta" aria-hidden="true">'+(scored?starRow(n,'g1-stars-sm'):'')+(due?'<span class="g1-due-tag">'+icon('leaf')+'نتذكّره</span>':'')+'</span>':'')+'</span><span aria-hidden="true">'+icon('arrow')+'</span>'+(isDone?'<span class="g1-sr">أتممت هذا التدريب</span>':'')+'</button>';};
  const cover='../../assets/early/'+C.id+'.webp';
  const unitScene=unit=>{const first=unit.lessons.find(lesson=>lesson.steps?.some(step=>step.scene)),picture=first?.steps.find(step=>step.scene)?.scene;if(!picture)return icon('book');if(C.id==='math'&&picture.type==='symbol'&&/[+−]/.test(picture.value))return icon(picture.value.includes('+')?'plus':'minus');if(picture.type==='place-value')return scene({type:'symbol',value:ar((picture.hundreds||0)*100+(picture.tens||0)*10+(picture.ones||0))});if(picture.type==='operation')return scene({type:'symbol',value:ar(picture.left)+' '+(picture.operator==='-'?'−':'+')+' '+ar(picture.right)});return scene(picture);};
  const termPicker=()=>'<div class="g1-tabs" role="group" aria-label="الفصل الدراسي">'+[1,2].map(value=>button('الفصل '+(value===1?'الأول':'الثاني'),'term','g1-secondary '+(value===term?'g1-selected':''),'data-term="'+value+'" aria-pressed="'+(value===term)+'"')).join('')+'</div>';
  const coverImage=(className,alt)=>'<img class="'+className+'" src="'+cover+'" width="520" height="520" alt="'+alt+'" decoding="async">';
  function reference(lesson) {
    const refs=Array.isArray(lesson.references)&&lesson.references.length?lesson.references:[{book:lesson.book,page:lesson.page}];
    const links=refs.map(ref=>{const book=C.books.find(item=>item.id===ref.book);if(!book)return '';const page=Number.isInteger(ref.page)&&ref.page>0?ref.page:null,pdfPage=Number.isInteger(ref.pdfPage)?ref.pdfPage:page&&Number.isInteger(book.pdfOffset)?page+book.pdfOffset:null;
      return '<a href="'+esc(book.url.split('#')[0]+(pdfPage?'#page='+pdfPage:''))+'" target="_blank" rel="noopener" data-book-link>'+(/^[\x20-\x7E]+$/.test(book.title)?'<bdi dir="ltr" lang="en">'+esc(book.title)+'</bdi>':shown(book.title))+(page?' · الصفحة المطبوعة '+ar(page):'')+'</a>';}).filter(Boolean);
    const practice=Array.isArray(lesson.guidedPractice)?lesson.guidedPractice.slice():[];
    if(lesson.homeActivity&&typeof lesson.homeActivity.text==='string')practice.push({title:lesson.homeActivity.title||'أجرّب مع الكبير',text:lesson.homeActivity.text,say:lesson.homeActivity.say});
    return (links.length?'<p class="g1-reference">'+shown(lesson.referenceLabel||'نشاط مساند؛ المرجع:')+' '+links.join(' · ')+' <span>يفتح المصدر مع الإنترنت.</span></p>':'')+(practice.length?'<details class="g1-card g1-guided-practice"><summary>مع الكبير: أقرأ وأحكي وأكتب</summary><p>أنشطة شفهية وورقية؛ لا يصححها الموقع ولا يسجّل إتقانها.</p><ol>'+practice.map(item=>'<li><b>'+shown(item.title)+'</b><div class="g1-say-row">'+(typeof say==='function'?say(item.text,{size:'lg',say:item.say}):'')+'<p>'+shown(item.text)+'</p></div></li>').join('')+'</ol></details>':'');
  }
  /* الصفر العربي يشبه النقطة، والطفل لا يميّزه: نكتبه كلمة. */
  const zero=(n,word)=>n?ar(n):(word||'صفر');
  function home() {
    const next=nextLesson(),count=totalDone(),starCount=curriculum.reduce((sum,lesson)=>sum+lessonStars(lesson.id),0),masteredCount=curriculum.filter(lesson=>isMastered(lesson.id)).length,due=dueNow();
    const units=C.units.filter(unit=>unit.term===term);
    return '<section class="g1-hero j-hero"><div class="g1-hero-copy"><span class="g1-kicker">الصف الأول · '+shown(C.title)+'</span><h1>هَيّا يا '+shown(student.name)+'!</h1><p>خطوتنا التالية</p><h2 class="j-next-title"'+langAttr(next?.title)+'>'+rich(next?.title||'نراجع ما تعلّمنا')+'</h2>'+(next?button((count?'نكمل رحلتنا':'نبدأ رحلتنا')+' '+icon('arrow'),'continue'):'')+'</div><div class="g1-hero-art">'+coverImage('j-hero-image','زيتون يستكشف '+shown(C.title))+'</div></section>'+
      '<section class="g1-summary" aria-label="تقدّمك"><span>'+icon('seed')+(count?' أتممت '+ar(count)+' من '+ar(curriculum.length)+' تدريبًا':' أمامك '+ar(curriculum.length)+' تدريبًا، ولم تبدأ بعد')+'</span><span class="g1-summary-stars">'+STAR+' نجومي: '+zero(starCount,'لا نجوم بعد')+(masteredCount?' <small>· أتقنت '+ar(masteredCount)+'</small>':'')+'</span><span>'+icon('seed')+' أيّام متتالية: '+zero(dayStreak(),'لم تبدأ بعد')+'</span><div class="g1-progress" role="progressbar" aria-label="تقدّم تدريبات المادة" aria-valuemin="0" aria-valuemax="'+curriculum.length+'" aria-valuenow="'+count+'"><span class="g1-progress-fill" style="width:'+(curriculum.length?Math.round(count/curriculum.length*100):0)+'%"></span></div></section>'+
      (due.length?'<section class="g1-card g1-review-card" aria-labelledby="g1-review-title"><span class="g1-review-icon" aria-hidden="true">'+icon('leaf')+'</span><div class="g1-review-copy"><div class="g1-say-row">'+sayMain('say-review',voicedFirst('reviewIntro','goOn'))+'<h2 id="g1-review-title">'+LOOP_TEXT.reviewIntro+'</h2></div><p class="g1-review-count"><span class="g1-review-leaves" aria-hidden="true">'+icon('leaf').repeat(Math.min(due.length,REVIEW_LESSONS))+'</span>'+waiting(due.length)+'</p></div>'+button(actIcon(RETRY_ICON)+'<span>نتذكّر الآن</span>','review','g1-primary g1-act')+'</section>':'')+
      '<div class="g1-section-head"><div><span class="g1-kicker">خطوة بعد خطوة</span><h2>وحدات رحلتي</h2></div>'+termPicker()+'</div>'+
      '<div class="j-course-grid">'+units.map((unit,index)=>{const completed=unit.lessons.filter(l=>done(l.id)).length;const firstOpen=Math.max(0,units.findIndex(u=>u.lessons.some(l=>!done(l.id))));return '<details class="g1-unit"'+(index===firstOpen?' open':'')+'><summary class="g1-unit-head"><span class="j-unit-number" aria-hidden="true">'+ar(index+1)+'</span><span class="j-unit-visual" aria-hidden="true">'+unitScene(unit)+'</span><span class="j-unit-title"><h2'+langAttr(unit.title)+'>'+rich(unit.title)+'</h2><small class="j-unit-progress">'+(completed?ar(completed)+' من '+ar(unit.lessons.length)+' مكتملة':'لم تبدأ بعد')+'</small><span class="j-unit-meter" aria-hidden="true"><i style="width:'+Math.round(completed/unit.lessons.length*100)+'%"></i></span></span>'+icon('arrow')+'</summary><div class="g1-path">'+unit.lessons.map(lessonButton).join('')+'</div></details>';}).join('')+'</div>';
  }
  function basics() {
    return '<section class="j-basics-hero"><div class="g1-hero-copy"><span class="g1-kicker">على مهل</span><h1>نبني الأساس</h1><p>خطوات صغيرة نعود إليها متى احتجنا.</p></div>'+coverImage('j-hero-image','')+'</section><div class="g1-path">'+(foundations.length?foundations:curriculum.slice(0,3)).map(lessonButton).join('')+'</div>';
  }
  function play() {
    return '<section class="j-page-intro"><div><span class="g1-kicker">نلعب بالفكرة</span><h1>المغامرات</h1><p>جولة قصيرة من الأسئلة. أختار مغامرتي.</p></div>'+coverImage('j-intro-image','')+'</section><div class="j-play-terms">'+termPicker()+'</div><div class="j-adventure-grid">'+C.units.filter(unit=>unit.term===term&&unit.lessons.some(l=>l.tasks.length)).map((unit,index)=>'<article class="g1-card j-adventure-card"><div class="j-adventure-image" aria-hidden="true">'+unitScene(unit)+'</div><span class="g1-kicker">مغامرة '+ar(index+1)+'</span><h2'+langAttr(unit.title)+'>'+rich(unit.title)+'</h2>'+button('ألعب الآن '+icon('arrow'),'adventure','g1-primary','data-unit="'+esc(unit.id)+'"')+'</article>').join('')+'</div>';
  }
  function mathLab() {
    return '<div class="j-lab-picker" role="group" aria-label="أختار التجربة">'+button(icon('apple')+' أعدّ التفاحات','lab-mode','g1-secondary '+(labMode==='count'?'g1-selected':''),'data-mode="count" aria-pressed="'+(labMode==='count')+'"')+button(scene({type:'shape',value:'triangle'})+' أتعرّف الأشكال','lab-mode','g1-secondary '+(labMode==='shapes'?'g1-selected':''),'data-mode="shapes" aria-pressed="'+(labMode==='shapes')+'"')+'</div><section class="g1-lab j-count-lab" '+(labMode==='count'?'':'hidden')+'><div class="j-lab-heading"><span class="g1-kicker">أضيف، أزيل، ثم أعدّ</span><h2>نضع ونعدّ</h2><div class="g1-say-row j-count-prompt">'+say((AU&&AU.ENGINE.labCount)||'نُكَوِّنُ مَجْمُوعَةً مِنَ التُّفَّاحَاتِ.',{size:'lg'})+'<p>نُكَوِّنُ مَجْمُوعَةً مِنْ <b>'+ar(labTarget)+'</b> تُفَّاحَاتٍ.</p></div></div><div data-counter-scene>'+scene({type:'count',icon:'apple',count:labCount})+'</div><div class="g1-lab-controls j-count-controls">'+button(icon('minus'),'subtract','g1-secondary','aria-label="أزل تفاحة" '+(labCount===0?'disabled':''))+'<output class="g1-counter'+(labCount===0?' g1-is-zero':'')+'" data-counter aria-live="polite" aria-label="عدد التفاحات">'+countHTML(labCount)+'</output>'+button(icon('plus'),'add','g1-secondary','aria-label="أضف تفاحة" '+(labCount===20?'disabled':''))+'</div><div class="j-count-actions">'+button('أتحقق '+icon('check'),'check-counter')+button('مجموعة جديدة','new-counter','g1-secondary')+'</div><p class="g1-feedback" data-lab-feedback role="status"></p></section><section class="g1-lab j-shape-lab" '+(labMode==='shapes'?'':'hidden')+'><div class="j-lab-heading"><span class="g1-kicker">ألمس الشكل وألاحظ</span><div class="g1-say-row">'+say((AU&&AU.ENGINE.labShapes)||'أَتَعَرَّفُ الْأَشْكَالَ.',{size:'lg'})+'<h2>أتعرّف الأشكال</h2></div></div><div class="g1-symbol-picker">'+[['circle','دائرة'],['square','مربّع'],['triangle','مثلّث'],['rectangle','مستطيل']].map(([shape,name])=>button(scene({type:'shape',value:shape})+'<span>'+name+'</span>','shape','g1-secondary','data-shape="'+shape+'" aria-pressed="false"')).join('')+'</div><p class="g1-feedback" data-shape-feedback role="status">أختار شكلًا لأتعرّف إليه.</p></section>';
  }
  function traceLab() {
    const letters=C.id==='english'?'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').flatMap(letter=>[letter.toLowerCase(),letter]):(C.traceGroups?.flatMap(group=>group.forms)||C.traceForms||['أ','إ','ء','ب','بـ','ـبـ','ـب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي']);
    if(!letters.includes(traceLetter))traceLetter=letters[0];
    const option=letter=>'<option '+(letter===traceLetter?'selected':'')+'>'+shown(letter)+'</option>';
    const options=C.id==='arabic'&&C.traceGroups?C.traceGroups.map(group=>'<optgroup label="'+esc(group.label)+'">'+group.forms.map(option).join('')+'</optgroup>').join(''):letters.map(option).join('');
    return '<section class="g1-lab"><div class="g1-say-row">'+say((AU&&AU.ENGINE.labTrace)||'أَرْسُمُ الْحَرْفَ بِإِصْبَعِي.',{size:'lg'})+'<h2>أرسم الحرف بإصبعي</h2></div><p>أختار حرفًا، ثم أتدرّب على رسمه. هذا تدريب، ولا يُقيَّم الخط.</p><label class="g1-trace-label">الحرف <select data-trace-letter>'+options+'</select></label><div class="g1-trace-area"><span class="g1-trace-guide" aria-hidden="true" dir="'+(C.id==='english'?'ltr':'rtl')+'">'+shown(traceLetter)+'</span><canvas class="g1-canvas" aria-label="مساحة لتجربة رسم الحرف '+esc(traceLetter)+' بالإصبع أو القلم" role="img"></canvas></div>'+button('أمسح الرسم وأجرّب','clear-trace','g1-secondary')+'<p class="g1-caption">يمكنك أيضًا رسم الحرف على ورقة. لا يُحفظ الرسم.</p></section>';
  }
  const senses=[{icon:'eye',name:'العين',text:'أرى الأشياء بعيني.'},{icon:'ear',name:'الأذن',text:'أسمع الأصوات بأذني.'},{icon:'nose',name:'الأنف',text:'أشمّ الروائح بأنفي.'},{icon:'tongue',name:'اللسان',text:'أتذوّق الطعام بلساني. لا أتذوّق مادة مجهولة.'},{icon:'hand',name:'الجلد',text:'أحسّ بالملمس بجلدي، مثل جلد يدي. لا ألمس شيئًا ساخنًا أو مؤذيًا.'}];
  function lifeLab() {
    return '<section class="g1-lab"><div class="g1-say-row">'+say((AU&&AU.ENGINE.labSenses)||'أَكْتَشِفُ حَوَاسِّي.',{size:'lg'})+'<h2>أكتشف حواسّي</h2></div><p>أختار عضوًا لنتعرّف إلى حاسّته.</p><div class="g1-symbol-picker">'+senses.map((sense,index)=>button(scene({type:'items',icons:[sense.icon]})+'<span>'+sense.name+'</span>','sense','g1-secondary','data-sense="'+index+'" aria-pressed="false"')).join('')+'</div><div class="g1-feedback" data-sense-feedback role="status">نستخدم الحواسّ لنتعرّف إلى ما حولنا.</div></section>';
  }
  function lab(){return '<section class="j-page-intro"><div><span class="g1-kicker">أكتشف بيدي</span><h1>أجرّب وألاحظ</h1><p>ألعب وأتعلّم. لا درجات هنا.</p></div>'+coverImage('j-intro-image','')+'</section>'+(C.id==='math'?mathLab():C.id==='life'?lifeLab():traceLab());}
  function report() {
    return '<section class="g1-parent"><span class="g1-kicker">مرافقة الطفل</span><h1>خطوات '+shown(student.name)+'</h1><p>هذا التقرير يخصّ الطالب الحالي في '+shown(C.title)+' على هذا الجهاز.</p>'+(function(){var nx=curriculum.find(function(l){return !done(l.id)});var n=totalDone();var dueL=dueNow().map(function(id){return lessonById.get(id)})[0];var weak=lessons.find(function(l){var r=recOf(l.id),e=reviewOf(l.id);return r&&Number.isInteger(r.best)&&r.best<MASTERY&&e&&e.box===0});var t=dueL?'قبل الدرس الجديد، نتذكّر درس «'+shown(dueL.title)+'» من بطاقة «نتذكّر» في «رحلتي»، ثم نكمل'+(nx?' بدرس «'+shown(nx.title)+'»':'')+'.':weak&&n?'نعيد درس «'+shown(weak.title)+'» حتى نتقنه، ثم نكمل'+(nx?' بدرس «'+shown(nx.title)+'»':'')+'.':!n?'لم يبدأ طفلكم بعد. ابدؤوا معًا من «رحلتي»'+(nx?' بدرس «'+shown(nx.title)+'»':'')+'.':nx?'أحسنتم! الخطوة التالية: درس «'+shown(nx.title)+'» من «رحلتي»، عشر دقائق تكفي.':'أكمل طفلكم كل تدريبات الكتاب، شجّعوه على المغامرات والمختبر.';return '<article class="g1-card" id="parent-rec" style="border-inline-start:5px solid #1d5fa8;margin:12px 0"><b>توصية للأهل</b><p>'+t+' <a href="#/home">افتح رحلتي</a></p></article>'})()+'<div class="g1-grid"><article class="g1-card"><h2>'+zero(totalDone())+'</h2><p>من '+ar(curriculum.length)+' تدريبًا مكتملًا في رحلة الكتاب</p></article><article class="g1-card"><h2>'+zero(state.rounds)+'</h2><p>جولات مغامرة مكتملة</p></article></div><h2>كيف نساعد الطفل؟</h2><ul><li>اقرأ التعليمات معه، ودعه يختار بنفسه.</li><li>استخدم أشياء من البيت للعدّ والمطابقة.</li><li>توقّف عند التعب، وأعد الفكرة في وقت آخر.</li><li>اضغط زر السماعة ليسمع الطفل السؤال أو الكلمة. التسجيلات معدّة مسبقًا، ويمكن إيقاف الصوت التلقائي من أعلى النشاط.</li></ul><h2>الكتاب والأنشطة</h2><p>'+shown(C.sourceNote||'أنشطة تفاعلية تأسيسية داعمة لموضوعات الكتاب. لا تمثل نقلًا كاملًا لنصوصه وتمارينه.')+'</p>'+C.books.map(book=>'<p><a class="g1-book-link" href="'+esc(book.url)+'" target="_blank" rel="noopener">'+shown(book.title)+' — افتح المصدر مع الإنترنت</a></p>').join('')+'<div class="g1-table-wrap"><table class="g1-table"><caption>التدريبات المنجزة في هذه المادة</caption><thead><tr><th scope="col">التدريب</th><th scope="col">أفضل نتيجة</th><th scope="col">النجوم</th><th scope="col">موعد التذكّر</th></tr></thead><tbody>'+lessons.filter(l=>done(l.id)).map(lesson=>{const r=recOf(lesson.id),e=reviewOf(lesson.id),scored=!!r&&Number.isInteger(r.best);return '<tr><th scope="row">'+shown(lesson.title)+'</th><td>'+(scored?ar(r.best)+'٪'+(isMastered(lesson.id)?' · متقن':''):'مكتمل')+'</td><td>'+starRow(lessonStars(lesson.id),'g1-stars-sm')+'</td><td>'+(e?inDays(e.due):'—')+'</td></tr>';}).join('')+'</tbody></table></div><p class="g1-caption">لا يُعدّ الدرس متقنًا إلا بنتيجة ٨٠٪ فأكثر. الإجابة الصحيحة من أول لمسة تُحسب كاملة، والسؤال الذي أخطأ فيه الطفل ثم عاد في آخر الدرس فأجاب عنه صحيحًا يُحسب نصفًا، وفي الدرس القصير (سؤال أو سؤالان) يُحسب الخطأ الذي استدركه الطفل بنفسه ثلاثة أرباع. الدرس الذي فيه أخطاء يعود في بطاقة «نتذكّر» بعد يوم، ثم بعد ٣ أيام، ثم بعد ٧ أيام. التدريبات المكتملة قبل احتساب النجوم تظهر «مكتمل» بنجمة واحدة.</p>'+(!Object.keys(state.completed).length?'<p class="g1-empty">لم يُكمل الطفل تدريبًا بعد.</p>':'')+button('طباعة التقرير','print','g1-secondary')+'<p class="g1-caption">يُسجَّل الاكتمال بعد الإجابة عن مهام التدريب. التقرير لا يقيس القراءة أو الكتابة اليدوية تلقائيًا.</p></section>';
  }
  function render() {
    closeSession();const route=currentRoute();
    document.title=C.title+' — '+routeNames[route]+' — الصف الأول';
    app.innerHTML='<div class="j-shell"><aside class="j-sidebar"><a class="g1-brand" href="../../?change=1"><img src="../../assets/brand/logo-mascot-sm.webp" width="44" height="58" alt=""><span>بستان التعلّم<small>الصف الأول · '+shown(C.title)+'</small></span></a><nav class="g1-nav" aria-label="أقسام المادة">'+Object.entries(routeNames).map(([id,name])=>'<a href="#/'+id+'" '+(id===route?'aria-current="page"':'')+'>'+icon(routes[id])+'<span class="g1-nav-full">'+name+'</span><span class="g1-nav-short">'+shortNames[id]+'</span></a>').join('')+'</nav></aside><div class="j-workspace" data-route="'+route+'"><header class="g1-topbar"><div class="j-topbar-title">'+shown(routeNames[route])+' <small>في '+shown(C.title)+'</small></div><div class="g1-actions"><span class="g1-connection" role="status">'+(navigator.onLine?'جاهزون لنتعلّم':'نتعلّم دون إنترنت')+'</span><a class="g1-switch" href="../../login.html?switch=1">تبديل الطالب</a></div></header><main id="main" class="g1-wrap" tabindex="-1">'+({home,basics,play,lab,report})[route]()+'</main><footer class="g1-footer">كل محاولة تساعدنا على الفهم.</footer></div><dialog class="g1-modal" id="g1-lesson-dialog" aria-labelledby="g1-activity-title"></dialog></div>';
    /* Esc بعد شاشة النهاية المحفوظة يعيد رسم «رحلتي». مستمع واحد لكل نافذة مرسومة (لا يتراكم مع كل درس). */
    query('#g1-lesson-dialog').addEventListener('cancel',()=>{const ended=session;serial++;session=null;if(ended&&ended.saved)setTimeout(()=>{render();query('#main').focus();},0);});
    if(route==='lab'&&(C.id==='arabic'||C.id==='english'))bindCanvas();
  }
  function closeSession(){if(AU)AU.stop();serial++;session=null;const dialog=query('#g1-lesson-dialog');if(dialog?.open)dialog.close();}
  /* جلسة: steps (الشرح) ثم items (الأسئلة). mode: lesson | adventure | review. results: واحد لكل سؤال أصلي.
     السؤال الذي أخطأ فيه الطفل يعود مرة واحدة في آخر الجلسة (requeue). */
  function begin(lesson,mode='lesson',picked=null) {
    const trigger=document.activeElement;closeSession();
    const items=(picked||lesson.tasks.map(task=>({task,from:lesson.id}))).map((it,idx)=>({task:it.task,idx,requeue:false,from:it.from||null}));
    session={trigger,token:serial,lesson,mode,steps:mode==='lesson'&&Array.isArray(lesson.steps)?lesson.steps:[],items,results:items.map(()=>({first:null,credit:0})),index:0,attempts:0,answered:false,busy:false,cur:{misses:0,level:0}};
    query('#g1-lesson-dialog').showModal();drawStage();
  }
  const voiced=(text,tag,cls,sp,lng)=>'<div class="g1-say-row">'+say(text,{size:'lg',say:sp,lang:lng})+'<'+tag+' class="'+cls+'"'+langAttr(text)+'>'+rich(text)+'</'+tag+'></div>';
  const numeral=v=>Number(String(v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim());
  /* مهام تفاعلية: «build» أسحب أو ألمس الأشياء إلى السلة، و«line» ألمس العدد على خط الأعداد. الإجابة تطابق تسمية أحد الاختيارات. */
  function interactive(task){
    if(task.kind==='line'){const min=task.min??0,max=task.max??10,ticks=[];for(let v=min;v<=max;v++)ticks.push(v);
      return '<div class="g1-line" dir="ltr" role="group" aria-label="خط الأعداد من '+ar(min)+' إلى '+ar(max)+'">'+ticks.map(v=>'<button type="button" class="g1-tick'+(v===task.start?' g1-tick-start':'')+'" data-action="tick" data-value="'+v+'" aria-label="'+ar(v)+'"><i aria-hidden="true"></i><b>'+ar(v)+'</b></button>').join('')+'</div>';}
    if(task.kind==='build'){const total=task.pool||10,item=icon(task.icon||'apple');
      return '<div class="g1-build"><div class="g1-build-source" data-source aria-label="الأشياء">'+Array.from({length:total},(_,i)=>'<button type="button" class="g1-build-item" data-action="build-item" data-item="'+i+'" aria-label="ضع واحدة في السلة">'+item+'</button>').join('')+'</div><div class="g1-build-basket" data-basket aria-label="السلة">'+icon('basket')+'<div class="g1-build-in" data-in></div></div><div class="g1-build-bar"><span class="g1-counter-label">في السلة:</span><output class="g1-counter g1-is-zero" data-build-count aria-live="polite">'+countHTML(0)+'</output>'+button(icon('back'),'build-reset','g1-secondary','aria-label="أبدأ من جديد"')+'</div></div>';}
    return '';}
  /* «ألمس كل شيء مرة واحدة»: في الرياضيات تصبح أشياء العدّ أزرارًا؛ كل لمسة تضع رقمًا على الشيء، ويظهر آخر عدد كبيرًا. */
  const tapCountable=step=>C.id==='math'&&step?.scene?.type==='count'&&Number.isInteger(step.scene.count)&&step.scene.count>0;
  const tapCount=d=>{const n=Math.min(20,d.count);return '<div class="g1-art-count g1-tap-count" role="group" aria-label="ألمس كل شيء مرة واحدة وأعدّ">'+Array.from({length:n},(_,i)=>'<button type="button" class="g1-art-object g1-tap-item" data-action="tap-count" aria-label="أعدّ هذا، '+ar(i+1)+' من '+ar(n)+'">'+icon(d.icon)+'<b class="g1-tap-n" aria-hidden="true"></b></button>').join('')+'</div><p class="g1-tap-total" data-tap-total data-total="'+n+'" aria-live="polite"></p>';};
  /* «أرسمه بإصبعي»: مساحة رسم داخل الخطوة نفسها، فوق الحرف الإرشادي. تدريب حر؛ لا يُصحَّح ولا يُحفظ. */
  const traceArea=letter=>'<div class="g1-trace-area g1-step-trace"><span class="g1-trace-guide" aria-hidden="true" dir="'+direction(letter)+'">'+rich(letter)+'</span><canvas class="g1-canvas" aria-label="مساحة لرسم الحرف '+esc(letter)+' بالإصبع" role="img"></canvas></div>'+button('أمسح وأجرّب','clear-trace','g1-secondary');
  /* مرجع الكتاب ونشاط المرافقة للكبار: مطويّان أسفل الخطوة، فلا يقرأهما الطفل ولا يفتح ملف الكتاب بالخطأ. */
  const forAdults=html=>html?'<details class="g1-adult"><summary>للكبار: الكتاب ونشاط مع الطفل</summary>'+html+'</details>':'';
  const currentItem=()=>session?session.items[session.index-session.steps.length]||null:null;
  const sourceLesson=item=>(item&&item.from&&lessonById.get(item.from))||(session&&session.mode==='lesson'?session.lesson:null);
  function syncProgress(){if(!session)return;const total=session.steps.length+session.items.length,bar=query('#g1-lesson-dialog>.g1-progress'),caption=query('[data-step-caption]');
    if(bar){bar.setAttribute('aria-valuemax',String(total));bar.setAttribute('aria-valuenow',String(session.index));const fill=bar.querySelector('.g1-progress-fill');if(fill)fill.style.width=Math.round(session.index/total*100)+'%';}
    if(caption)caption.textContent='الخطوة '+ar(session.index+1)+' من '+ar(total);}
  /* شريط الأفعال ثابت أسفل النافذة: «نكمل» و«أتحقق» ظاهران دائمًا مهما طال المشهد. */
  function syncBar(){const bar=query('.g1-actionbar');if(bar)bar.hidden=![...bar.children].some(b=>!b.hidden);}
  function drawStage() {
    if(!session)return;session.tapped=0;session.cur={misses:0,level:0};session.missAt=null;session.drawnAt=Date.now();const {lesson,mode,index,steps}=session,item=currentItem(),task=item&&item.task,step=steps[index],total=steps.length+session.items.length;query('#g1-lesson-dialog').dataset.at=(sourceLesson(item)||lesson).id;
    const choiceOrder=task&&!task.kind?order(task,session,item.requeue?item.slot:undefined):[];if(choiceOrder.length)item.slot=choiceOrder.findIndex(row=>row.i===task.answer);
    query('#g1-lesson-dialog').innerHTML='<header class="g1-modal-head"><div><span class="g1-kicker">'+(mode==='review'?'نتذكّر ما تعلّمنا':mode==='adventure'?'مغامرة صغيرة':'نفهم ثم نجرّب')+'</span><h2 id="g1-activity-title"'+langAttr(lesson.title)+'>'+rich(lesson.title)+'</h2></div>'+'<div class="g1-head-tools">'+(AU?AU.autoToggle():'')+button(icon('close'),'close','g1-close','aria-label="إغلاق التدريب"')+'</div></header><div class="g1-progress" role="progressbar" aria-label="خطوات النشاط" aria-valuemin="0" aria-valuemax="'+total+'" aria-valuenow="'+index+'"><span class="g1-progress-fill" style="width:'+Math.round(index/total*100)+'%"></span></div><div class="g1-modal-body"><p class="g1-caption" data-step-caption>الخطوة '+ar(index+1)+' من '+ar(total)+'</p><section class="g1-stage'+(task&&task.kind?' g1-stage-'+task.kind:'')+(item&&item.requeue?' g1-stage-again':'')+'">'+(task?voiced(task.prompt,'h3','g1-step-text',task.say)+scene(task.scene)+(task.kind?interactive(task):'<div class="g1-choices'+(task.choices.length===3?' g1-choices-3':'')+'"'+(task.choices.every(c=>isEn(c.label))?' dir="ltr"':'')+'>'+choiceOrder.map(({choice,i})=>'<div class="g1-choice-wrap">'+button((choice.scene&&!sameSymbol(choice)?scene(choice.scene):'')+(choice.pictureOnly&&choice.scene?'':'<bdi dir="'+direction(choice.label)+'"'+(isEn(choice.label)?' lang="en"':'')+'>'+rich(choice.label)+'</bdi>')+(choice.caption?'<small class="g1-choice-caption">'+rich(choice.caption)+'</small>':''),'answer','g1-choice'+choiceSize(choice),'data-answer="'+i+'" aria-label="'+esc(choice.aria||choice.label)+'"')+(task.listen||(choice.pictureOnly&&choice.scene)?'':say(choice.label,{className:'g1-say-choice',say:choice.say}))+'</div>').join('')+'</div>')+'<div class="g1-feedback" role="status" id="g1-feedback-'+session.token+'" data-activity-feedback></div><div data-recall></div>':voiced(step.text,'p','g1-step-text',step.say)+(tapCountable(step)?tapCount(step.scene):scene(step.scene))+(step.trace?traceArea(step.trace):''))+'</section>'+(mode==='lesson'?forAdults(reference(lesson)):'')+'</div><div class="g1-actionbar">'+(task?(task.kind==='build'?button('أتحقق '+icon('check'),'build-check'):'')+button('نكمل '+icon('arrow'),'next','g1-primary','hidden'):button('هَيّا نجرّب '+icon('arrow'),'next'))+'</div>';
    syncBar();if(step&&step.trace)bindCanvas(query('#g1-lesson-dialog .g1-canvas'));
    if(AU)AU.autoplay([task?{text:task.prompt,say:task.say}:{text:step.text,say:step.say}],lang);const heading=query('.g1-step-text');heading.tabIndex=-1;heading.focus({preventScroll:true});query('#g1-lesson-dialog').scrollTop=0;
  }
  /* نهاية الجلسة: الدرجة من المحاولة الأولى، والنجوم، والإتقان (٨٠٪)، وجدول «نتذكّر». */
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
    if(firstMastery)try{dispatchEvent(new CustomEvent('bustan:learn',{detail:{type:'lesson_complete',subject:'g1-'+C.id,lesson:current.lesson.id,score:points,stars:out.stars}}))}catch(_){}
    /* «رائع» في النهاية فقط لثلاث نجوم (٩٠٪ فأكثر). */
    const n=out.stars,tier=n===3?'done3':(lessonMode?'done':'roundDone')+n,heading=LOOP_TEXT[tier],mastered=out.mastered,rec=out.rec;
    const note=lessonMode?(n===3?'أتقنّا الدرس.':mastered?(out.entry?'أتقنّا الدرس، وسنتذكّره معًا بعد أيام.':'أتقنّا الدرس.'):'نعيده مرة أخرى، فنفهمه أكثر.'):current.mode==='review'?(out.anyMiss?'نتذكّر ما أخطأنا فيه مرة أخرى غدًا.':'تذكّرنا ما تعلّمنا.'):(out.queued.length?'ما أخطأنا فيه يظهر في بطاقة «نتذكّر».':out.anyMiss?'نتعلّم ما أخطأنا فيه في دروس رحلتي.':'أجبنا عن أسئلة المغامرة كلها.');
    const nl=nextLesson(),hasNext=lessonMode&&nl&&!done(nl.id)&&nl.id!==current.lesson.id,homeIcon=actIcon(icon('home'));
    const actions=lessonMode&&!mastered?button(actIcon(RETRY_ICON)+'<span>نحاول مرة أخرى</span>','replay','g1-primary g1-act')+button(homeIcon+'<span>نكمل رحلتنا</span>','finish','g1-secondary g1-act'):hasNext?button('<span>الدرس التالي</span>'+actIcon(icon('arrow')),'next-lesson','g1-primary g1-act')+button(homeIcon+'<span>نكمل رحلتنا</span>','finish','g1-secondary g1-act'):button(homeIcon+'<span>العودة إلى رحلتي</span>','finish','g1-primary g1-act');
    /* العبارة الرئيسية: الدقيقة إن سُجّلت، وإلا «أنهينا جزءًا، هيّا نكمل» المسجّلة؛ زر السماعة يعيدها. */
    current.finishSay=n===3?voicedFirst('done'):voicedFirst(tier,'partDone');speak(current.finishSay);
    query('#g1-lesson-dialog').innerHTML='<div class="g1-finish g1-finish-'+n+'"><img src="../../assets/img/'+(n===3?'av-celebrate':'av-encourage')+'.webp" width="170" height="170" alt="'+(n===3?'زيتون يحتفل بخطوتك':'زيتون يشجّعك')+'">'+starRow(n,'g1-stars-lg')+'<div class="g1-say-row">'+sayMain('say-finish',current.finishSay)+'<h2 id="g1-activity-title">'+heading+'</h2></div><p>'+note+'</p>'+(rec&&rec.best>points?'<p class="g1-best">أفضل نتيجة لنا في هذا الدرس: '+starRow(stars(rec.best),'g1-stars-sm')+'</p>':'')+'<div class="g1-finish-actions">'+actions+'</div></div>';
    query('.g1-finish-actions button').focus();
  }
  /* «هَيّا نجرّب» و«نكمل» في المكان نفسه من الشريط: لمسة ثانية خلال TAP_GAP من رسم الخطوة تُهمل، فلا تُتخطّى خطوة شرح. */
  function nextStage(){if(!session||session.busy)return;if(Date.now()-(session.drawnAt||0)<TAP_GAP)return;const steps=session.steps;if(session.index>=steps.length&&!session.answered)return;session.index++;session.answered=false;if(session.index>=steps.length+session.items.length)finish();else drawStage();}
  // تسجيل الإجابة في تقرير الأهل (report-log.js)
  function logAnswer(index,ok,task){try{const R=window.BUSTAN_REPORT;if(!R||!R.record)return;const b=query('[data-answer="'+index+'"]')||document.activeElement;if(!b)return;const txt=x=>String(x==null?'':x).replace(/<[^>]*>/g,' ');const good=task.choices&&task.choices[task.answer];R.record(b,ok,{l:txt(session.lesson.title),q:txt(task.prompt),c:ok?'':txt(good&&(good.label||good.aria))})}catch(e){}}
  /* الإجابة: صحيحة من أول لمسة → «رائع!» والشرح. الخطأ الأول → تلميح ونعيد شرح الدرس باختصار («نتذكّر معًا»).
     الخطأ الثاني → «هكذا نفكّر» والطريقة، ويضيء الجواب الصحيح فيلمسه الطفل ليكمل، بلا مديح. انظر judge(). */
  function answer(index){if(!session||session.answered||session.busy||!settled(session.drawnAt,Date.now()))return;const item=currentItem(),task=item&&item.task;if(!task||!Number.isInteger(index)||index<-1||index>=task.choices.length)return;
    const pos=session.index-session.steps.length,options=task.kind?0:task.choices.length,step=record(session,pos,index===task.answer,Date.now(),options);
    /* null: لمسة خاطئة مكرّرة خلال TAP_GAP (نقرة مزدوجة)، أو لمسة خلال ANSWER_GAP من ظهور السؤال — تُهمل. */
    if(!step)return;session.attempts++;const verdict=step.verdict,feedback=query('[data-activity-feedback]');
    const explain={text:task.explain,lang:'ar',say:task.sayExplain};
    if(!verdict.done){logAnswer(index,false,task);
      /* يعود السؤال مرة واحدة في آخر الجلسة إن فصله عنها سؤال آخر؛ يطول شريط التقدّم خطوة يراها الطفل. */
      if(step.requeued)syncProgress();
      const picked=query('[data-answer="'+index+'"]');let lostFocus=false;
      if(picked){picked.setAttribute('aria-pressed','false');picked.classList.remove('g1-shake');void picked.offsetWidth;picked.classList.add('g1-shake');if(verdict.disable){picked.disabled=true;picked.classList.add('g1-retry');lostFocus=true;}}
      if(verdict.event==='recall'){
        const kind=task.kind==='build'?'retryBuild':task.kind==='line'?'retryLine':'retry',choice=task.choices[index],why=choice&&choice.why,hint=why||task.hint||RETRY_TEXT[kind];
        const hintAudio=why?[{text:why,say:choice.sayWhy,lang}]:task.hint?[{text:task.hint,say:task.sayHint,lang}]:engine(kind);
        feedback.className='g1-feedback g1-retry';feedback.innerHTML=rich(hint);
        /* «نتذكّر معًا»: شرح حقيقي فقط (انظر recallPlan): خطوات الدرس، أو شرح درس الوحدة لدرس المراجعة، أو شرح السؤال نفسه. */
        const source=sourceLesson(item),re=recallPlan(task,source,source&&unitOf.get(source.id)),steps=re.steps,recall=query('[data-recall]');
        if(recall&&steps.length)recall.innerHTML='<details class="g1-recall" open><summary>'+icon('leaf')+' '+LOOP_TEXT.recall+'</summary><div class="g1-recall-body">'+steps.map(st=>'<div class="g1-recall-step">'+voiced(st.text,'p','g1-recall-text',st.say,st.lang)+scene(st.scene)+'</div>').join('')+'</div></details>';
        speak([...hintAudio,...(steps.length?[...engine('recall'),{text:steps[0].text,say:steps[0].say,lang:steps[0].lang||lang}]:[{text:task.prompt,say:task.say,lang}])]);
      }else{
        /* الطريقة والجواب: يضيء الخيار الصحيح (أو العدد على الخط). في مهمة السلة نملأ السلة بالعدد الصحيح ونفتح «نكمل»، فلا يعلق الطفل. */
        const target=task.kind==='line'?[...app.querySelectorAll('.g1-tick')].find(t=>Number(t.dataset.value)===numeral(task.choices[task.answer].label)):task.kind?null:query('[data-answer="'+task.answer+'"]');
        const tip=task.kind==='build'?'buildIt':'tapIt';
        feedback.className='g1-feedback g1-method';feedback.innerHTML='<span><b>'+LOOP_TEXT.method+'</b> '+rich(task.explain)+'</span><small class="g1-method-tip">'+(task.kind==='build'?'':icon('finger'))+LOOP_TEXT[tip]+'</small>';feedback.insertAdjacentHTML('afterbegin',say(task.explain,{say:task.sayExplain,lang:'ar'}));
        if(target){target.classList.remove('g1-reveal');void target.offsetWidth;target.classList.add('g1-reveal');target.setAttribute('aria-describedby',feedback.id);}
        if(task.kind==='build'){fillBasket(numeral(task.choices[task.answer].label));const shown=record(session,pos,true,Date.now(),0);if(shown&&shown.verdict.done){conclude(task.answer,shown.verdict,item,task,[...engine('method'),explain]);return;}}
        speak([...engine('method'),explain,...engine(tip)]);
      }
      if(lostFocus){feedback.tabIndex=-1;feedback.focus({preventScroll:true});}
      feedback.scrollIntoView({block:'nearest'});return;}
    conclude(index,verdict,item,task,null);
  }
  /* إنهاء السؤال: المديح فقط من أول لمسة؛ بعد خطأ سطر محايد بلا مديح. «سنعود إليه بعد قليل» فقط إن كانت له نسخة تعود فعلًا. lead: صوت الطريقة إذا ملأنا السلة نحن (يبقى نصّها ظاهرًا). */
  function conclude(index,verdict,item,task,lead){session.answered=true;logAnswer(index,true,task);const feedback=query('[data-activity-feedback]');
    const ev=verdict.event,lineKey=ev==='guided'?(item.reasked&&!item.requeue?'guided':'answerIs'):ev,explain={text:task.explain,lang:'ar',say:task.sayExplain};
    if(lead){const tip=feedback.querySelector('.g1-method-tip');if(tip)tip.textContent=LOOP_TEXT[lineKey];feedback.className='g1-feedback g1-method';speak([...lead,...voicedFirst(lineKey,'goOn')]);}
    else{feedback.className='g1-feedback '+(ev==='good'||ev==='recovered'?'g1-success':'g1-neutral');
      feedback.innerHTML=(ev==='good'?'رائع! ':'<b>'+LOOP_TEXT[lineKey]+'</b> ')+(ev==='guided'?'':rich(task.explain));
      speak(ev==='good'?[...engine('good'),explain]:ev==='guided'?voicedFirst(lineKey,'goOn'):[...engine(lineKey),explain]);if(AU&&ev!=='guided')feedback.insertAdjacentHTML('afterbegin',say(task.explain,{say:task.sayExplain,lang:'ar'}));}
    app.querySelectorAll('[data-answer],[data-action="tick"],[data-action^="build"]').forEach(choice=>{choice.disabled=true;if(choice.dataset.answer!==undefined)choice.classList.toggle('g1-selected',Number(choice.dataset.answer)===index);});
    const check=query('.g1-actionbar [data-action="build-check"]');if(check)check.hidden=true;
    const next=query('[data-action="next"]');next.hidden=false;syncBar();next.classList.add('g1-ready');next.focus();feedback.scrollIntoView({block:'nearest'});
  }
  function fillBasket(n){const basket=query('[data-in]'),source=query('[data-source]');if(!basket||!source||!Number.isInteger(n))return;while(basket.children.length>n)source.appendChild(basket.lastElementChild);while(basket.children.length<n&&source.firstElementChild)basket.appendChild(source.firstElementChild);buildCount();}
  function currentTask(){const item=currentItem();return item?item.task:null;}
  function buildCount(){const inside=query('[data-in]');setCount(query('[data-build-count]'),inside?inside.children.length:0);const feedback=query('[data-activity-feedback]');if(feedback&&feedback.classList.contains('g1-retry')){feedback.textContent='';feedback.className='g1-feedback';}}
  function moveItem(item){const basket=query('[data-in]'),source=query('[data-source]');if(!basket||!source)return;(item.parentNode===basket?source:basket).appendChild(item);buildCount();}
  /* سحب بالإصبع: نسحب الشيء ونفلته فوق السلة؛ اللمس وحده يضعه أيضًا. */
  let drag=null;
  app.addEventListener('pointerdown',event=>{const item=event.target.closest('.g1-build-item');if(!item||item.disabled)return;drag={item,x:event.clientX,y:event.clientY,moved:false};});
  app.addEventListener('pointermove',event=>{if(!drag)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<8)return;drag.moved=true;drag.item.classList.add('g1-dragging');drag.item.style.transform='translate('+dx+'px,'+dy+'px)';event.preventDefault();});
  const endDrag=event=>{if(!drag)return;const {item,moved}=drag;drag=null;item.classList.remove('g1-dragging');item.style.transform='';if(!moved)return;item.dataset.dragged='1';const basket=query('[data-basket]');if(!basket)return;const r=basket.getBoundingClientRect(),inside=event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom;if(inside!==(item.parentNode===query('[data-in]')))moveItem(item);};
  app.addEventListener('pointerup',endDrag);app.addEventListener('pointercancel',endDrag);
  app.addEventListener('click',event=>{const item=event.target.closest('.g1-build-item');if(item&&item.dataset.dragged){delete item.dataset.dragged;event.stopImmediatePropagation();event.preventDefault();}},true);
  function counter(){query('[data-counter-scene]').innerHTML=scene({type:'count',icon:'apple',count:labCount});setCount(query('[data-counter]'),labCount);query('[data-action="subtract"]').disabled=labCount===0;query('[data-action="add"]').disabled=labCount===20;query('[data-lab-feedback]').textContent='';}
  function bindCanvas(canvas=query('.g1-canvas')){if(!canvas)return;const ratio=Math.min(2,window.devicePixelRatio||1),rect=canvas.getBoundingClientRect();canvas.width=Math.max(1,Math.round(rect.width*ratio));canvas.height=Math.max(1,Math.round(rect.height*ratio));const ctx=canvas.getContext('2d');if(!ctx)return;ctx.scale(ratio,ratio);ctx.strokeStyle='#526d37';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';let drawing=false;
    const point=event=>{const bounds=canvas.getBoundingClientRect();return [event.clientX-bounds.left,event.clientY-bounds.top];};
    canvas.addEventListener('pointerdown',event=>{if(event.button!==0)return;drawing=true;canvas.setPointerCapture(event.pointerId);ctx.beginPath();const [x,y]=point(event);ctx.moveTo(x,y);ctx.lineTo(x+.1,y+.1);ctx.stroke();});
    canvas.addEventListener('pointermove',event=>{if(!drawing)return;ctx.lineTo(...point(event));ctx.stroke();});
    ['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,()=>{drawing=false;}));
  }
  app.addEventListener('change',event=>{if(event.target.matches('[data-trace-letter]')){traceLetter=event.target.value;render();query('[data-trace-letter]').focus({preventScroll:true});}});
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
    else if(action==='tick'||action==='build-check'){const task=currentTask();if(!task||!settled(session.drawnAt,Date.now()))return;const value=action==='tick'?Number(target.dataset.value):query('[data-in]').children.length;if(action==='tick'){app.querySelectorAll('.g1-tick').forEach(t=>t.classList.toggle('g1-selected',t===target));}answer(task.choices.findIndex(c=>numeral(c.label)===value));}
    else if(action==='build-item'){moveItem(target);}
    else if(action==='build-reset'){app.querySelectorAll('[data-in] .g1-build-item').forEach(item=>query('[data-source]').appendChild(item));buildCount();}
    else if(action==='adventure'){const unit=C.units.find(u=>u.id===target.dataset.unit);if(!unit)return;const pool=unit.lessons.flatMap(l=>l.tasks).concat(unit.bank||[]);const shuffled=pool.map(task=>({task,key:Math.random()})).sort((a,b)=>a.key-b.key).slice(0,3).map(row=>({task:row.task,from:taskFrom.get(row.task)||null}));if(shuffled.length)begin({title:unit.title,tasks:[],steps:[]},'adventure',shuffled);}
    /* «نتذكّر»: حتى ٣ دروس حان موعدها، سؤالان من كل درس، مخلوطة؛ بلا شرح في البداية (نتذكّر أولًا)، والشرح يعود عند الخطأ. */
    else if(action==='review'){const picked=[];for(const id of dueNow().slice(0,REVIEW_LESSONS)){const lesson=lessonById.get(id);lesson.tasks.map(task=>({task,key:Math.random()})).sort((a,b)=>a.key-b.key).slice(0,REVIEW_PER_LESSON).forEach(row=>picked.push({task:row.task,from:id}));}
      const mixed=picked.map(row=>({row,key:Math.random()})).sort((a,b)=>a.key-b.key).map(x=>x.row);if(mixed.length)begin({title:LOOP_TEXT.reviewIntro,tasks:[],steps:[]},'review',mixed);}
    else if(action==='replay'){const lesson=session&&session.mode==='lesson'?session.lesson:null;if(lesson)begin(lesson);}
    else if(action==='next-lesson'){render();const lesson=nextLesson();if(lesson&&!done(lesson.id))begin(lesson);else query('#main').focus();}
    else if(action==='lab-mode'){labMode=target.dataset.mode;query('.j-count-lab').hidden=labMode!=='count';query('.j-shape-lab').hidden=labMode!=='shapes';app.querySelectorAll('[data-action="lab-mode"]').forEach(item=>{const selected=item.dataset.mode===labMode;item.setAttribute('aria-pressed',String(selected));item.classList.toggle('g1-selected',selected);});const shown=query(labMode==='count'?'.j-count-lab':'.j-shape-lab');if(shown){shown.classList.remove('g1-flash');void shown.offsetWidth;shown.classList.add('g1-flash');shown.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});}}
    else if(action==='add'||action==='subtract'){labCount=Math.max(0,Math.min(20,labCount+(action==='add'?1:-1)));counter();}
    else if(action==='new-counter'){labTarget=1+Math.floor(Math.random()*10);labCount=0;query('.j-count-prompt b').textContent=ar(labTarget);counter();}
    else if(action==='check-counter'){const ok=labCount===labTarget,feedback=query('[data-lab-feedback]');feedback.className='g1-feedback '+(ok?'g1-success':'g1-retry');feedback.textContent=ok?'رائع! هذه هي المجموعة المطلوبة.':'نعدّ التفاحات، ثم نضيف أو نزيل حتى تصبح '+ar(labTarget)+'.';}
    else if(action==='shape'){const texts={circle:'هذه دائرة. حدّها منحنٍ، وليس لها أضلاع مستقيمة.',square:'هذا مربّع. له أربعة أضلاع متساوية.',triangle:'هذا مثلّث. له ثلاثة أضلاع.',rectangle:'هذا مستطيل. له أربعة أضلاع، وكل ضلعين متقابلين متساويان.'};query('[data-shape-feedback]').textContent=texts[target.dataset.shape];app.querySelectorAll('[data-shape]').forEach(item=>item.setAttribute('aria-pressed',String(item===target)));}
    else if(action==='sense'){query('[data-sense-feedback]').textContent=senses[Number(target.dataset.sense)].text;app.querySelectorAll('[data-sense]').forEach(item=>{item.setAttribute('aria-pressed',String(item===target));item.classList.toggle('g1-selected',item===target);});const fb=query('[data-sense-feedback]');fb.classList.remove('g1-flash');void fb.offsetWidth;fb.classList.add('g1-flash');}
    else if(action==='tap-count'){if(!session||target.dataset.n)return;const n=++session.tapped,total=query('[data-tap-total]');target.dataset.n=String(n);target.classList.add('g1-tapped');target.querySelector('.g1-tap-n').textContent=ar(n);if(total){total.textContent=ar(n);total.classList.toggle('g1-tap-done',n===Number(total.dataset.total));}}
    else if(action==='clear-trace'){const canvas=(target.closest('.g1-modal')||app).querySelector('.g1-canvas');if(!canvas)return;const ctx=canvas.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();}
    else if(action==='print')window.print();
    else if(action==='say-finish'||action==='say-review'){if(!AU)return;const list=action==='say-finish'?(session&&session.finishSay)||[]:voicedFirst('reviewIntro','goOn');if(list.length)AU.play(list,null,target);}
  });
  /* رابط مباشر من صفحة الطفل الرئيسية أو لوحة «ماذا بعد» (learner.js): #/home?l=<id> يختار فصل الدرس الدراسي ثم يفتح الدرس نفسه،
     فيصل الطفل إلى الدرس الموعود لا إلى درس الفصل المعروض. يُستبدل الرابط بـ #/home فلا يُعاد فتحه عند التحديث. */
  function openLinked(){const m=/^#\/home\?l=([^&#]+)/.exec(location.hash);if(!m||!state)return false;
    try{history.replaceState(null,'',location.pathname+location.search+'#/home');}catch(_){}
    let id='';try{id=decodeURIComponent(m[1]);}catch(_){return false;}
    const lesson=lessonById.get(id)||lessons.find(l=>(merged[l.id]||[]).includes(id));if(!lesson)return false;
    if(lesson.term)term=lesson.term;render();begin(lesson);return true;}
  window.addEventListener('hashchange',()=>{if(openLinked())return;render();query('#main').focus();});
  window.addEventListener('storage',event=>{if(['bustan_owner','bustan_session'].includes(event.key))closeSession();});
  for(const event of ['online','offline'])window.addEventListener(event,()=>{const target=query('.g1-connection');if(target)target.textContent=navigator.onLine?'جاهزون لنتعلّم':'نتعلّم دون إنترنت';});
  P.ready.then(ok=>{if(!ok){app.innerHTML='<p class="g1-notice" role="alert">'+esc(P.error()||'تعذّر قراءة ملفك. أعد فتحه من صفحة الدخول.')+'</p>';return;}if(!P.PER.includes(C.key)){app.innerHTML='<p class="g1-notice" role="alert">أعد فتح الموقع متصلًا بالإنترنت لاستكمال تجهيز الصف الأول.</p>';return;}student=P.current();if(!student){location.replace('../../login.html?next='+encodeURIComponent('g1/'+C.id+'/'));return;}save=P.writer(C.key);state=normalize(P.readProgress(C.key),ids);render();openLinked();P.writer('bustan_last')(JSON.stringify({grade:1,subject:C.id,path:'g1/'+C.id+'/',t:Date.now()}));
    if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{const target=query('.g1-connection');if(target)target.textContent='تعذّر تجهيز الأنشطة دون إنترنت. أبقِ الصفحة مفتوحة.';});
  }).catch(()=>{app.innerHTML='<p class="g1-notice" role="alert">تعذّر فتح ملف الطالب. عُد إلى صفحة الدخول.</p>';});
})();

/* إطلاق: روابط الكتاب الرسمية خارجية؛ دون اتصال نعرض ملاحظة بدل صفحة معطلة. */
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-book-link]');if(!a||navigator.onLine!==false)return;e.preventDefault();var n=a.parentNode.querySelector('.g1-offline-book');if(!n){n=document.createElement('span');n.className='g1-offline-book';n.setAttribute('role','status');a.insertAdjacentElement('afterend',n);}n.textContent='كتاب الوزارة يحتاج إلى اتصال بالإنترنت. يمكنك متابعة التدريب الآن، وفتح الكتاب حين يعود الاتصال.';},true);
