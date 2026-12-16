// حلقة التعلّم للصفّ الثالث (ll3): دوالّ نقيّة بلا DOM يستعملها core.js وg3.js، وتُختبر في node مباشرة (tests/g3-learning-loop.cjs).
// - الدرجة من المحاولة الأولى، والإتقان ٨٠٪ فأكثر. لا يُسحب إتقان محفوظ: درس بلغ ٧٠٪ بالقاعدة القديمة يبقى متقنًا (علامة seen['ms:'+key]).
// - السؤال الخاطئ يعود مرّة واحدة في آخر الاختبار بترتيب خيارات جديد، ولمسة خلال ٣٥٠ ملّ ثانية من ظهور السؤال تُهمل.
// - مراجعة متباعدة «نراجع»: الدرس دون الإتقان أو فيه خطأ يعود بعد ١ ثمّ ٣ ثمّ ٧ أيّام (S.rv).
// كلّ الحقول الجديدة اختياريّة: ll (وقت أوّل تحميل بهذه الحلقة)، rv، rgone، وعلامات ms: داخل seen. البيانات القديمة تُقرأ كما هي.
// علامات الدمج (كما في g1/g2، W11): كلّ مدخل في rv يحمل وقت آخر تغيير له t، وانتهاء مراجعة درس يُسجَّل في rgone{id:وقت}،
// فيدمج الخادم نسختَي جهازين دون أن يُرجع مراجعة انتهت (ProgressMerge.php). rgone يُكتب في كلّ حفظ ولو فارغًا: علامة أنّ هذه النسخة تسجّل الانتهاء.
(function(root){
'use strict';
const MASTERY=80,LEGACY=70,BOX_DAYS=[1,3,7],QUIZ_N=10,ANSWER_GAP=350,TAP_GAP=700,REVIEW_LESSONS=3,REVIEW_PER_LESSON=3,MISS_KEEP=6,MARK='ms:';
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const num=v=>typeof v==='number'&&Number.isFinite(v);
const intIn=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const dayStart=(now,days)=>{const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()+days);return d.getTime()};

// ———— الإتقان ————
// مفاتيح أُتقنت بالقاعدة القديمة (٧٠٪ أفضل نتيجة). هذه الحلقة تَسِم مدخلات السجلّ التي تكتبها بـ lp:1 (core.js finish، وسباق الدقيقة)،
// فكلّ مدخل غير موسوم نتيجته ٧٠ فأكثر كتبته النسخة القديمة (ولو على جهاز آخر بعد أن تحوّل هذا الجهاز، ثمّ دُمج عبر الخادم: R10 P1-2)،
// فهو إتقان قديم مهما كان ll. وعند أوّل تحميل (لا ll) كلّ نتيجة ٧٠–٧٩ في done قديمة. وإن امتلأ السجلّ (٢٠٠ مدخل، فقد تكون مدخلات قديمة
// خرجت منه) فنتيجة ٧٠–٧٩ في done لا يفسّرها مدخل موسوم بالدرجة نفسها تُعدّ قديمة أيضًا (تساهل: قد يُعطى الإتقان، ولا يُسحب أبدًا).
const LOG_MAX=200;
function legacyKeys(S){const out=new Set(),done=isObj(S&&S.done)?S.done:{},ll=num(S&&S.ll)&&S.ll>0?S.ll:null,log=Array.isArray(S&&S.log)?S.log:[];
 const real=e=>e&&typeof e.k==='string'&&e.k&&num(e.pc)&&!e.review;
 if(ll===null)for(const k of Object.keys(done))if(num(done[k])&&done[k]>=LEGACY)out.add(k);
 for(const e of log)if(real(e)&&!e.lp&&e.pc>=LEGACY)out.add(e.k);
 if(log.length>=LOG_MAX){const own=new Set(log.filter(e=>real(e)&&e.lp).map(e=>e.k+'\u0000'+e.pc));
  for(const k of Object.keys(done))if(num(done[k])&&done[k]>=LEGACY&&done[k]<MASTERY&&!own.has(k+'\u0000'+done[k]))out.add(k)}
 return out}
// متقن: ٨٠٪ فأكثر، أو علامة إتقان قديمة، أو بيانات لم تفتحها هذه الحلقة بعد (لا ll) ونتيجتها ٧٠٪ فأكثر.
function mastered(S,k){const d=isObj(S&&S.done)?S.done:{},v=d[k];if(num(v)&&v>=MASTERY)return true;
 if(isObj(S&&S.seen)&&S.seen[MARK+k])return true;return !num(S&&S.ll)&&num(v)&&v>=LEGACY}
const masteredCount=(S,keys)=>keys.filter(k=>mastered(S,k)).length;

// ———— التنظيف عند التحميل ————
// لا يغيّر done ولا log. يضيف ll وعلامات الإتقان القديم مرّة، وينظّف rv. يعيد نسخة ولا يعدّل المدخل.
function cleanRv(rv,now){const out={},latest=dayStart(now,BOX_DAYS[BOX_DAYS.length-1]+1);if(!isObj(rv))return out;
 for(const k of Object.keys(rv)){const e=rv[k];if(!k||!isObj(e)||!intIn(e.box,0,BOX_DAYS.length-1)||!intIn(e.due,0,8640000000000000)||!intIn(e.n,0,10000))continue;
  const x={box:e.box,due:Math.min(e.due,latest),n:e.n};if(intIn(e.t,1,8640000000000000))x.t=e.t;
  if(Array.isArray(e.q)){const q=[...new Set(e.q.filter(t=>typeof t==='string'&&t&&t.length<=400))].slice(-MISS_KEEP);if(q.length)x.q=q}
  out[k]=x}
 return out}
// rgone: {درس: وقت انتهاء مراجعته}، أعداد صحيحة موجبة فقط.
function cleanGone(g){const out={};if(!isObj(g))return out;for(const k of Object.keys(g))if(k&&k.length<=200&&intIn(g[k],1,8640000000000000))out[k]=g[k];return out}
function normalize(raw,now){now=num(now)?now:Date.now();const S=Object.assign({},isObj(raw)?raw:{});
 S.seen=isObj(S.seen)?Object.assign({},S.seen):{};
 const done=isObj(S.done)?S.done:{};
 for(const k of legacyKeys(S))if(!(num(done[k])&&done[k]>=MASTERY))S.seen[MARK+k]=1;
 if(!num(S.ll)||S.ll<=0)S.ll=now;
 if('rgone' in S)S.rgone=cleanGone(S.rgone);
 if('rv' in S){const rv=cleanRv(S.rv,now),g=S.rgone||{};
  // مدخل انتهت مراجعته بعد آخر تغيير له (من جهاز آخر عبر الخادم) لا يعود.
  for(const k of Object.keys(rv))if(rv[k].t&&g[k]>=rv[k].t)delete rv[k];
  if(Object.keys(rv).length)S.rv=rv;else delete S.rv}
 return S}

// ———— جدول «نراجع» ————
// weak/fail → غدًا (الصندوق ٠)؛ strong → بعد ٣ أيّام؛ pass → الصندوق التالي، ويتخرّج الدرس (null) بعد آخر صندوق.
function schedule(entry,outcome,now){const n=Math.min(10000,((entry&&entry.n)||0)+1);let box;
 if(outcome==='weak'||outcome==='fail')box=0;else if(outcome==='strong')box=1;
 else if(outcome==='pass'){box=(entry?entry.box:0)+1;if(box>=BOX_DAYS.length)return null}
 else return entry||null;
 const e={box,due:dayStart(now,BOX_DAYS[box]),n,t:now};if(entry&&Array.isArray(entry.q)&&entry.q.length)e.q=entry.q.slice();return e}
// الأسئلة الخاطئة تبقى مع المدخل (نصوص الأسئلة الثابتة فقط)، وما أُجيب عنه صحيحًا يُحذف منها.
function withQ(entry,missed,right){if(!entry)return null;const ok=new Set(right||[]);
 const q=[...new Set([...(entry.q||[]).filter(t=>!ok.has(t)),...(missed||[])])].slice(-MISS_KEEP);
 const e={box:entry.box,due:entry.due,n:entry.n};if(entry.t)e.t=entry.t;if(q.length)e.q=q;return e}
const dueList=(S,now,keys)=>{const rv=isObj(S&&S.rv)?S.rv:{},ok=keys?new Set(keys):null;
 return Object.keys(rv).filter(k=>(!ok||ok.has(k))&&rv[k]&&rv[k].due<=now).sort((a,b)=>rv[a].due-rv[b].due||(a<b?-1:1))};
const daysUntil=(due,now)=>Math.max(0,Math.round((dayStart(due,0)-dayStart(now,0))/864e5));

// ———— الاختبار ————
// الدرجة: نسبة الأسئلة الأصليّة التي أُجيب عنها صحيحًا من أوّل مرّة. السؤال العائد لا يرفع الدرجة.
const score=res=>{const r=(res||[]).filter(Boolean);return r.length?Math.round(100*r.filter(x=>x.first===true).length/r.length):0};
const settled=(shownAt,now)=>!num(shownAt)||!num(now)||!(now-shownAt>=0&&now-shownAt<ANSWER_GAP);
// لمسة «تحقّق» على السؤال الحاليّ. core={items:[{idx,back}],pos,res:[{first}],shownAt,requeue}.
// يعيد null للمسة تُهمل. السؤال الأصليّ الخاطئ يعود مرّة واحدة في آخر الاختبار إن بقي بعده سؤال آخر على الأقلّ.
function answer(core,correct,now){if(!settled(core&&core.shownAt,now))return null;const item=core.items[core.pos];if(!item)return null;
 const r=core.res[item.idx]||(core.res[item.idx]={first:null});let event,requeued=false;
 if(!item.back){if(r.first!==null)return null;r.first=!!correct;event=correct?'good':'miss';
  if(!correct&&core.requeue&&core.items.length-core.pos-1>=1&&!core.items.some(x=>x.back&&x.idx===item.idx)){core.items.push(Object.assign({},item,{back:true}));requeued=true}}
 else{if(r.back!=null)return null;r.back=!!correct;event=correct?'recovered':'missAgain'}
 return {event,praise:event==='good',requeued}}
// ترتيب خيارات جديد للسؤال العائد: الجواب الصحيح في موضع غير موضعه الأوّل.
function reorder(oo,rnd){rnd=rnd||Math.random;const n=oo.length;if(n<2)return oo.slice();const ci=oo.findIndex(o=>o.ok);
 for(let t=0;t<40;t++){const a=oo.slice();for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}if(a.findIndex(o=>o.ok)!==ci)return a}
 return oo.slice(1).concat(oo.slice(0,1))}
// أسئلة الدرس: عشرة إن وُجدت (أسئلة الكتاب أوّلًا)، وتُكمَّل من مولّد الدرس إن كان له مولّد، وإلّا فكلّها.
function pickQuiz(statics,gen,n,rnd){n=n||QUIZ_N;rnd=rnd||Math.random;const key=q=>q.q+'|'+q.o[q.a],seen=new Set(),out=[];
 const mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 for(const q of mix(statics||[])){if(out.length>=n)break;const k=key(q);if(seen.has(k))continue;seen.add(k);out.push(q)}
 if(typeof gen==='function')for(let t=0;out.length<n&&t<n*6;t++){let q;try{q=gen()}catch(e){break}if(!q||!Array.isArray(q.o))continue;const k=key(q);if(seen.has(k))continue;seen.add(k);out.push(Object.assign({},q,{g:1}))}
 return mix(out)}

// قرار نهاية الاختبار (بلا DOM). o={mode:'lesson'|'spaced'|'mixed'|'none',key,record,items,res,now,started(id)}.
// lesson: أقلّ من ٨٠ → weak (غدًا). ٨٠ فأكثر ومدخل قائم: pass إن حان موعده فقط؛ وإن لم يحن وكان في الصندوق ٠ → strong؛ وإلّا يبقى.
//         ٨٠–٩٩ بلا مدخل → strong (٣ أيّام). ١٠٠ بلا مدخل → لا مدخل. فإعادة الدرس في اليوم نفسه لا تُخرجه من المراجعة.
// spaced (جولة «نراجع»): لكلّ درس في الجولة pass إن لم يخطئ فيه، وإلّا fail. لا تتغيّر نتيجة الدرس.
// mixed (اختبار الوحدة والمغامرات): الدروس التي بدأها الطفل وأخطأ فيها تُضاف إلى «نراجع».
function plan(S,o){const now=o.now,N=normalize(S,now),items=o.items||[],res=o.res||[],originals=items.filter(x=>!x.back);
 const firstOk=originals.filter(x=>res[x.idx]&&res[x.idx].first===true).length,pc=score(originals.map(x=>res[x.idx]||{first:null}));
 const wasMastered=o.key?mastered(N,o.key):false;
 if(o.key&&o.record){N.done=Object.assign({},isObj(N.done)?N.done:{});N.done[o.key]=Math.max(num(N.done[o.key])?N.done[o.key]:0,pc)}
 // put: مدخل تغيّر يأخذ t=now (وما لم يتغيّر يبقى كما هو)، ومدخل حُذف يُسجَّل في rgone. rgone يُكتب دائمًا (ولو فارغًا).
 // تغيير الأسئلة الخاطئة وحدها (q) لا يغيّر t: نسخة قديمة في تبويب مفتوح منذ أيّام تصحّح سؤالًا فلا تغلب انتهاء المراجعة على جهاز آخر (R10 P1-1).
 // ومدخل يعود بعد انتهائه يأخذ وقتًا بعد وقت الانتهاء ولو في الملّي ثانية نفسها (أو رجعت الساعة)، فلا يحذفه التحميل التالي (R9 P2-2).
 const rv=Object.assign({},N.rv||{}),gone=Object.assign({},N.rgone||{}),changed={},same=(a,b)=>{const c=x=>JSON.stringify([x.box,x.due,x.n,x.q||[]]);return !!a&&!!b&&c(a)===c(b)};
 const sched=(a,b)=>!!a&&!!b&&a.box===b.box&&a.due===b.due&&a.n===b.n;
 const put=(id,e)=>{const old=rv[id];if(e){if(same(old,e))e=old;else{e=Object.assign({},e,{t:sched(old,e)&&old.t?old.t:Math.max(now,(gone[id]||0)+1)});rv[id]=e}}else if(old){delete rv[id];gone[id]=now}changed[id]=e||null};
 const missed=new Map(),right=new Map(),add=(m,id,x)=>{if(!m.has(id))m.set(id,[]);if(!x.g&&typeof x.q==='string'&&x.q)m.get(id).push(x.q)};
 for(const x of originals){const id=x.from||(o.mode==='lesson'?o.key:null);if(!id)continue;add(res[x.idx]&&res[x.idx].first===true?right:missed,id,x)}
 if(o.mode==='lesson'&&o.key){const id=o.key,e=rv[id]||null,m=missed.get(id)||[],r=right.get(id)||[];
  if(pc<MASTERY)put(id,withQ(schedule(e,'weak',now),m,r));
  else if(e){if(e.due<=now)put(id,withQ(schedule(e,'pass',now),m,r));else if(e.box===0)put(id,withQ(schedule(null,'strong',now),[...(e.q||[]).filter(t=>!r.includes(t)),...m],r));else put(id,withQ(e,m,r))}
  else if(pc<100)put(id,withQ(schedule(null,'strong',now),m,r))}
 else if(o.mode==='spaced'){for(const id of new Set([...missed.keys(),...right.keys()])){const e=rv[id]||null;put(id,withQ(schedule(e,missed.has(id)?'fail':'pass',now),missed.get(id)||[],right.get(id)||[]))}}
 else if(o.mode==='mixed'){const started=o.started||(id=>isObj(N.done)&&N.done[id]!=null);
  for(const [id,m] of missed)if(started(id)){const e=rv[id]||null;put(id,withQ(schedule(e,e?'fail':'weak',now),m,right.get(id)||[]))}
  for(const [id,r] of right)if(!missed.has(id)&&rv[id]&&rv[id].q)put(id,withQ(rv[id],[],r))}
 if(Object.keys(rv).length)N.rv=rv;else delete N.rv;N.rgone=gone;
 const nowMastered=o.key?mastered(N,o.key):false,newly=!!o.record&&!wasMastered&&nowMastered;
 return {next:N,pc,firstOk,n:originals.length,mastered:pc>=MASTERY,wasMastered,nowMastered,newly,xp:firstOk*10+(newly?20:0),changed}}
// جولة «نراجع»: حتّى ٣ دروس حان موعدها، ومن كلّ درس حتّى ٣ أسئلة: الأسئلة التي أخطأ فيها أوّلًا ثمّ أسئلة أخرى من الدرس.
function reviewPick(S,now,lessonQs,keys){const ids=dueList(S,now,keys).slice(0,REVIEW_LESSONS),rv=S.rv||{},out=[];
 for(const id of ids){const pool=lessonQs(id)||[],want=new Set((rv[id]&&rv[id].q)||[]),seen=new Set(),take=[];
  for(const q of pool)if(want.has(q.q)&&!seen.has(q.q)&&take.length<REVIEW_PER_LESSON){seen.add(q.q);take.push(q)}
  for(const q of pool)if(!seen.has(q.q)&&take.length<REVIEW_PER_LESSON){seen.add(q.q);take.push(q)}
  out.push(...take.map(q=>Object.assign({},q,{from:id})))}
 return {ids,qs:out}}

// ———— النصوص: ربط السؤال بخطوة الشرح، وما نعيد عرضه بعد الخطأ ————
const DIG='٠١٢٣٤٥٦٧٨٩';
const plain=h=>String(h==null?'':h).replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const fold=s=>plain(s).replace(/[ً-ٰٟـ]/g,'').replace(/[٠-٩]/g,d=>String(DIG.indexOf(d))).replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase();
const STOP=new Set('في من الى على عن ما ماذا كم اي هو هي هم التي الذي ثم او و لا هل هذا هذه ذلك تلك كل مع عند بين قد لم لن ان كان كانت نختار اختر الجواب الصحيح السوال the a an is are of to and in on it what which'.split(' '));
const toks=s=>fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(w=>w.length>5&&w.startsWith('وال')?w.slice(3):w.length>4&&w.startsWith('ال')?w.slice(2):w).filter(w=>(w.length>1||/\d/.test(w))&&!STOP.has(w));
const stepText=s=>[s&&s.h,s&&s.b,s&&s.ck?s.ck.q+' '+(s.ck.o||[]).join(' '):''].join(' ');
// خطوة لا تعلّم بنفسها: سطر تعليمات قصير فقط («اقرأ السؤال واختر الجواب.»، «نختار الكلمة المناسبة (…)»، «صواب أم خطأ؟ نقرأ العبارة…»)، بلا رسم أو جدول.
const THIN=/^(اقرأ السؤال واختر الجواب|اختر الجواب|اضغط|نختار الكلمة المناسبة|صواب أم خطأ)/;
const thin=s=>{const b=String((s&&s.b)||''),t=plain(b);return !visual(b)&&(t.length<20||THIN.test(t)&&t.length<60)};
const isStory=s=>!!s&&/class="ar-t"/.test(String(s.b||''))&&plain(s.b).length>=80;
// الخطوة التي يفتحها «اقرأ الشرح مرّة أخرى» في الاختبار: خطوة السؤال (stepAt)، فإن كانت تعليمات فقط فأقرب قصّة قبلها في الدرس،
// وإلّا -1 (لا زرّ؛ ويبقى شرح الجواب). فسؤال الفهم في دروس القراءة يعيد القصّة لا «اقرأ السؤال واختر الجواب» (R9 P1-1).
function stepFor(lesson,q){const st=(lesson&&Array.isArray(lesson.steps))?lesson.steps:[],i=stepAt(lesson,q);if(i<0||!thin(st[i]))return i;
 for(let j=i-1;j>=0;j--)if(isStory(st[j]))return j;return -1}
// قصّة الوحدة لسؤال لا خطوة له في درسه (مثل «صواب أم خطأ» في درس المفردات عن قصّة درس القراءة): أكثر قصص الدروس المعطاة اشتراكًا
// في الكلمات مع السؤال وجوابه، بكلمتين على الأقلّ. يعيد {id,st} أو null.
function storyFor(lessons,q){const want=new Set(toks(((q&&q.q)||'')+' '+((q&&q.o&&q.o[q.a])||'')));let best=null,bs=1;
 for(const l of lessons||[])((l&&l.steps)||[]).forEach((s,i)=>{if(!isStory(s))return;const t=new Set(toks(s.b));let v=0;for(const w of want)if(t.has(w))v++;if(v>bs){bs=v;best={id:l.id,st:i}}});
 return best}
// خطوة السؤال: سؤال الخطوة نفسه أوّلًا، ثمّ أكثر الخطوات اشتراكًا في الكلمات (الكلمة النادرة بين الخطوات أثقل).
function stepAt(lesson,q){const st=(lesson&&Array.isArray(lesson.steps))?lesson.steps:[];if(!st.length)return -1;const qt=q&&q.q;
 const exact=st.findIndex(s=>s&&s.ck&&s.ck.q===qt);if(exact>=0)return exact;
 const want=new Set(toks((qt||'')+' '+((q&&q.o&&q.o[q.a])||''))),docs=st.map(s=>new Set(toks(stepText(s))));
 let best=-1,bs=0;docs.forEach((d,i)=>{let sc=0;for(const w of want)if(d.has(w))sc+=1/docs.filter(x=>x.has(w)).length;if(sc>bs+1e-9){bs=sc;best=i}});
 if(best>=0)return best;const t=st.findIndex(s=>plain(s&&s.b).length>=20);return t>=0?t:0}
// تقسيم HTML إلى عناصره العليا (فقرة، جدول، رسم…). إن لم تتوازن الوسوم يعود النصّ كلّه قطعة واحدة.
function blocks(html){html=String(html||'');const out=[],re=/<(\/?)([a-zA-Z][\w-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*?(\/?)>/g,VOID=/^(br|img|hr|input|wbr|meta|link|source|col|area|base|embed|param|track)$/i;let depth=0,start=0,m;
 while((m=re.exec(html))){const close=m[1]==='/',self=m[3]==='/'||VOID.test(m[2]);
  if(close){depth--;if(depth<0)return [html];if(depth===0){out.push(html.slice(start,re.lastIndex));start=re.lastIndex}}
  else if(!self){if(depth===0){if(plain(html.slice(start,m.index)))out.push(html.slice(start,m.index));start=m.index}depth++}}
 if(depth!==0)return [html];if(plain(html.slice(start)))out.push(html.slice(start));
 return out.filter(b=>plain(b)||/<(svg|img|table)\b/i.test(b))}
// أزرار الاستماع (audio-en.js يضيفها داخل جداول الكلمات، وزرّ say) تُحذف من «نتذكّر» ويبقى النصّ؛ وما فيه حقل إدخال أو رسم تفاعليّ لا يُعاد عرضه.
const unbtn=b=>String(b).replace(/<button\b[\s\S]*?<\/button>/gi,'').replace(/<span class="au-row">\s*<\/span>/g,'');
const ACTIVE=/<(button|input|select|textarea|canvas)\b|data-say=/i,INSTR=/^(اقرأ السؤال واختر الجواب|اختر الجواب|اضغط)/;
const GENERIC=/^(أفهم|التدريب اللغويّ|كلمات جديدة|نقول ونجيب|نراجع|إملاء|نكتب ما يُملى|نتدرّب|أجيب|أسئلة|تدريب)/;
const visual=b=>/<(table|svg|img)\b|class="[^"]*(big-ex|g3-col|g3-grp|g3-arr|g3-measure|g3-frac|blk)/.test(b);
// ما يظهر بعد الخطأ الأوّل في «سؤال سريع»: تلميح من الخطوة نفسها (عنوانها أو ck.hint)، ومحتوى الخطوة الأساسيّ في «نتذكّر».
// خطوة «اقرأ السؤال واختر الجواب» تأخذ من الخطوة السابقة (القصّة) الفقرة الأقرب إلى السؤال، مع زرّ للعودة إليها كاملة.
function recall(lesson,n){const st=(lesson&&lesson.steps)||[],s=st[n];if(!s||!s.ck)return null;const ck=s.ck,q=ck.q,qw=new Set(toks(q));
 const rank=(list,max)=>{const sc=list.map((b,i)=>{const t=new Set(toks(b));let v=0;for(const w of qw)if(t.has(w))v++;return {b,i,v:v+(visual(b)?.5:0)+(/<b>/.test(b)?.25:0)}});
  return sc.slice().sort((a,b)=>b.v-a.v||a.i-b.i).slice(0,max).sort((a,b)=>a.i-b.i).map(x=>x.b)};
 let own=blocks(s.b).map(unbtn).filter(b=>!ACTIVE.test(b)&&!INSTR.test(plain(b)));let from=n,story=false,list;
 if(!own.length&&n>0){from=n-1;const pb=String(st[n-1].b||''),inner=pb.match(/<div class="ar-t"[^>]*>([\s\S]*)<\/div>\s*$/);
  const src=inner?blocks(inner[1]):blocks(pb);story=!!inner;list=rank(src.map(unbtn).filter(b=>!ACTIVE.test(b)),story?1:2)}
 else list=plain(own.join(' ')).length<=320&&own.length<=3?own:rank(own,2);
 const strip=h=>String(h).replace(/\sid="[^"]*"/g,'');
 const head=String(st[from]&&st[from].h||s.h||''),textual=/النصّ|النص/.test(s.h||'')?'النصّ':'القصّة';
 // عنوان الخطوة تلميح إلّا إن دلّ على الجواب وحده (s12: «الجمل سفينة الصحراء» وجوابه «سفينة الصحراء»؛ R9 P2-7).
 // عنوان يذكر خيارين أو أكثر («اللام الشمسيّة واللام القمريّة») يبقى تلميحًا: يذكّر بالفكرة ولا يختار.
 const inH=t=>{const a=fold(s.h||''),b=fold(t==null?'':t);return !!a&&!!b&&(a.includes(b)||b.includes(a))};
 const named=!!(ck.o&&inH(ck.o[ck.a])&&!ck.o.some((t,i)=>i!==ck.a&&inH(t)));
 const hint=typeof ck.hint==='string'&&ck.hint?ck.hint:story?'اقرأ هذه الفقرة من '+textual+' مرّة أخرى، ثمّ اختر.':!GENERIC.test(s.h||'')&&s.h&&!named?'ارجع إلى فكرة «'+s.h+'».':'اقرأ الشرح في «نتذكّر» مرّة أخرى، ثمّ اختر.';
 return {hint,html:list.map(strip).map(b=>story?'<div class="ar-t">'+b+'</div>':b).join(''),from,back:from!==n?from:null,story,head}}
// طريقة الحلّ بعد الخطأ الثاني: ck.ex، أو شرح سؤال الدرس الذي له النصّ نفسه.
function method(lesson,n){const s=lesson&&lesson.steps&&lesson.steps[n];if(!s||!s.ck)return '';if(typeof s.ck.ex==='string'&&s.ck.ex)return s.ck.ex;
 const q=((lesson&&lesson.qs)||[]).find(x=>x&&x.q===s.ck.q&&typeof x.ex==='string'&&x.ex&&x.o&&x.o[x.a]===s.ck.o[s.ck.a]);return q?q.ex:''}
// آلة «سؤال سريع»: st={misses,missAt,shownAt}. الخطأ الأوّل: تلميح ومحتوى الخطوة، والخيار الخاطئ يُطفأ. الثاني: الجواب والطريقة.
// لا مديح بعد خطأ. لمسة خاطئة ثانية خلال TAP_GAP (نقرة مزدوجة) ولمسة خلال ANSWER_GAP من الظهور تُهملان.
function check(st,correct,now){if(!settled(st.shownAt,now))return null;if(!correct&&num(st.missAt)&&now-st.missAt>=0&&now-st.missAt<TAP_GAP)return null;
 if(correct){const event=st.misses>=2?'shown':st.misses===1?'goodRetry':'good';st.done=true;return {event,praise:event==='good'}}
 st.misses++;st.missAt=now;return {event:st.misses>=2?'reveal':'hint',praise:false}}

// العدد والمعدود للدروس والأيّام (كما في ar-count.js، غير محمَّل في صفحات الصفّ الثالث).
const ar=n=>String(n).replace(/[0-9]/g,d=>DIG[d]);
const lessonsLabel=n=>{const r=n%100;return n===1?'درس واحد':n===2?'درسان':r>=3&&r<=10?ar(n)+' دروس':n>=100&&r<=2?ar(n)+' درس':ar(n)+' درسًا'};
const daysLabel=n=>{const r=n%100;return n<=0?'اليوم':n===1?'غدًا':n===2?'بعد يومين':'بعد '+ar(n)+' '+(n>=100&&r<=2?'يوم':r>=3&&r<=10?'أيّام':'يومًا')};

root.G3LOOP=Object.freeze({MASTERY,LEGACY,BOX_DAYS:Object.freeze(BOX_DAYS.slice()),QUIZ_N,ANSWER_GAP,TAP_GAP,REVIEW_LESSONS,REVIEW_PER_LESSON,MISS_KEEP,MARK,LOG_MAX,
 mastered,masteredCount,legacyKeys,normalize,cleanGone,schedule,withQ,dueList,daysUntil,score,settled,answer,reorder,pickQuiz,plan,reviewPick,
 plain,fold,toks,stepFor,stepAt,storyFor,thin,blocks,recall,method,check,lessonsLabel,daysLabel,dayStart});
})(typeof window!=='undefined'?window:globalThis);
