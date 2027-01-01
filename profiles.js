/* ملفات الطلاب على هذا الجهاز (دون خادم).
   كل ملف له نسخة خاصة من مفاتيح التقدّم. المفاتيح «العاملة» (التي يقرؤها موقع المادة مباشرة) تخص صاحبها المسجَّل في bustan_owner.
   عند الدخول بملف آخر: نحفظ المفاتيح العاملة في ملف صاحبها أولًا، ثم نحمّل مفاتيح الملف الجديد. لا يُحذف شيء قبل حفظه.
   الرقم السري قفل خفيف لمنع الخلط بين الإخوة على الجهاز نفسه، وليس حماية أمنية: يُخزَّن مُجزّأً (SHA-256 مع ملح) في المتصفح. */
// أخطاء الصفحة قبل وصول problem.js تنتظر هنا (٣٠ على الأكثر)، ثم يقرؤها هو.
try{if(typeof document!=='undefined'&&!window.BK_ERR){const q=window.BK_ERR=[];['error','unhandledrejection'].forEach(t=>window.addEventListener(t,e=>{try{if(q.length<30)q.push(e)}catch(x){}},true))}}catch(e){}
// تجربة الشكل الجديد (home/): للمشرف وحده بعد أن يفتحها (bustan_garden، والشرط نفسه في home/index.html). رئيسية المادة القديمة تفتح صفحتها الجديدة،
// والدروس تبقى في مكانها. ?garden=0 يعيد الشكل الحالي. لكل حساب آخر لا يفعل هذا شيئًا.
try{(function(){
 var m=/^\/(g[1-8])\/(math|arabic|english|science|life)\/(?:index\.html)?$/.exec(location.pathname),L=localStorage;if(!m)return;
 if(/[?&]garden=0(?:&|$)/.test(location.search)){L.removeItem('bustan_garden');return}
 if(location.search||L.getItem('bustan_garden')!=='1')return;
 var g=function(k){return JSON.parse(L.getItem(k)||'null')},r=g('bustan_roster'),a=g('bustan_account');if(!(r&&a&&r.email===a.email&&r.access&&r.access.kind==='staff'))return;
 var go=function(){if(/^(?:#\/?(?:home(?:\/[12])?)?)?$/.test(location.hash)&&!(window.BUSTAN_QUIT&&BUSTAN_QUIT.isOpen())&&!document.querySelector('#g1-lesson-dialog[open]'))location.replace('/home/#'+m[1]+'-'+m[2])};
 // الصفّان الأول والثاني: الدرس نافذة فوق #/home، فنعود حين تُغلق (زر أو Esc) لا حين يتغيّر العنوان وهي مفتوحة.
 var t,later=function(){clearTimeout(t);t=setTimeout(go,30)};go();window.addEventListener('hashchange',later);if(m[1]<'g3')['click','close'].forEach(function(t){window.addEventListener(t,later,true)});
 // الدرس الجديد للصفوف الأول والثاني والثالث (home/lesson-early.js): شكل فوق الدرس الحالي، والتصحيح والحفظ والصوت باقية في محرّكه. إن لم يصل بقي الدرس الحالي.
 if(m[1]<'g4'&&!(m[1]==='g3'&&m[2]==='life'))(function(){
  var d=document,h=d.documentElement,s=d.createElement('script'),st=d.createElement('style'),show=function(){h.classList.remove('bl-wait')};
  st.textContent='html.bl-wait #app{visibility:hidden}';d.head.appendChild(st);if(/^#\/?(?:(?:home\?l=|u\/|s\/|test\/)|(?:lab|l|play|adv|basics|b)(?:\/|$))/.test(location.hash))h.classList.add('bl-wait');setTimeout(show,5000);
  s.setAttribute('data-from',location.hash);s.src='/home/lesson-early.js?v=l3';s.async=false;s.onerror=show;d.addEventListener('DOMContentLoaded',function(){d.body.appendChild(s)})})();
 // الدرس الجديد (home/lesson.js) من الرابع إلى الثامن: يُحمَّل بعد ملفات المادة كلها. للسادس والثامن ملف قبله (lesson-up.js). إن لم يصل بقي الدرس الحالي.
 if(/^g[4-8]$/.test(m[1])&&m[2]!=='life')(function(){
  var d=document,h=d.documentElement,s=d.createElement('script'),st=d.createElement('style'),act=/^g[457]$/.test(m[1])||/^g[68]$/.test(m[1])&&/^(?:arabic|science)$/.test(m[2]),up=/^g[68]$/.test(m[1])&&!act,show=function(){h.classList.remove('bl-wait');if(window.BL_TO){var w=BL_TO;BL_TO='';location.replace(w)}};
  st.textContent='html.bl-wait #app{visibility:hidden}';d.head.appendChild(st);if(/^#\/?(?:u|l|test|lesson|practice|quiz|p|q)\//.test(location.hash)||act&&/^#\/?(?:lab|play|basics|b|adv|vq|sq)(?:\/|$)/.test(location.hash)||up&&/^#\/?(?:lab|game|play|friends|adv|teach|detective|village|board|sky|coach|basics|found|f|listen|speak|w|s|x)(?:\/|$)/.test(location.hash))h.classList.add('bl-wait');
  // الورشة واختبار الوحدة يبدآن وحدهما في الشكل الحالي قبل وصول الملف، فنؤجل رابطهما حتى يصل.
  if(/^#\/?(?:l|test)\//.test(location.hash)||act&&/^#\/?(?:adv|vq|sq)\//.test(location.hash)){window.BL_TO=location.hash;history.replaceState(history.state,'','#/wait')}setTimeout(show,5000);
  // المختبر والمغامرات والأساسيات (home/activity.js، وactivity-up.js للرياضيات والإنجليزية في السادس والثامن): أسئلتها تُفتح في شاشة السؤال الجديدة إن كانت جاهزة، وإلا فالحالية.
  if(act){var app;Object.defineProperty(window,'APP',{configurable:true,enumerable:true,get:function(){return app},set:function(v){app=v;if(v&&v.quiz){var old=v.quiz;v.quiz=function(q,o){if(window.BL_QUIZ&&BL_QUIZ(q,o))return;return old(q,o)}}}})}
  s.src='/home/lesson.js?v=l6';s.async=false;s.onerror=show;d.addEventListener('DOMContentLoaded',function(){if(/^g[68]$/.test(m[1])){var u=d.createElement('script');u.src='/home/lesson-up.js?v=l6';u.async=false;u.onerror=show;d.body.appendChild(u)}if(act||up){var k=d.createElement('script');k.src='/home/activity'+(up?'-up':'')+'.js?v=l6';k.async=false;d.body.appendChild(k)}d.body.appendChild(s)})})();
})()}catch(e){}
(function(){
'use strict';
const LS=window.localStorage;
const PER=['abboud_math_v1','bustan_g8_english_v1','bustan_g6_math_v1','bustan_g6_english_v1','bustan_g6_arabic_v1','bustan_g6_science_v1','bustan_g8_arabic_v1','bustan_g8_science_v1','en_rate','en_sfx','en_zay','abboud_coach_cfg','bustan_last','bustan_grade','bustan_student_name','bustan_g1_math_v1','bustan_g1_arabic_v1','bustan_g1_english_v1','bustan_g1_life_v1','bustan_g2_math_v1','bustan_g2_arabic_v1','bustan_g2_english_v1','bustan_g2_life_v1','bustan_g3_math_v1','bustan_g3_arabic_v1','bustan_g3_english_v1','bustan_g3_science_v1','bustan_report_v1','bustan_g4_math_v1','bustan_g5_math_v1','bustan_g7_math_v1','bustan_g4_arabic_v1','bustan_g5_arabic_v1','bustan_g7_arabic_v1','bustan_g4_english_v1','bustan_g5_english_v1','bustan_g7_english_v1','bustan_g4_science_v1','bustan_g5_science_v1','bustan_g7_science_v1','bustan_journal_v1'];// مفاتيح خاصة بكل طالب؛ تُحفظ مفاتيح الصف الأول أيضًا عند جمع طلبي الصفين.
const K={list:'bustan_profiles',session:'bustan_session',owner:'bustan_owner',fails:'bustan_pin_fails',transition:'bustan_transition',restore:'bustan_restore'};
const slot=(id,k)=>`bustan_p_${id}__${k}`;
const get=k=>{try{return LS.getItem(k)}catch(e){return null}};
const set=(k,v)=>{try{v==null?LS.removeItem(k):LS.setItem(k,v);return true}catch(e){return false}};
const required=(k,v)=>{if(!set(k,v))throw Error('storage')};
const J=(k,d)=>{try{const v=JSON.parse(get(k));return v==null?d:v}catch(e){return d}};
const list=()=>{const r=J(K.restore,null);if(r&&Object.hasOwn(r,K.list)){try{return JSON.parse(r[K.list])||[]}catch(e){return[]}}return J(K.list,[])};
const saveList=a=>set(K.list,JSON.stringify(a));
const AVATARS=['idle','encourage','think','celebrate','read'];
const PROGRESS=[...PER.slice(0,8),'bustan_g1_math_v1','bustan_g1_arabic_v1','bustan_g1_english_v1','bustan_g1_life_v1','bustan_g2_math_v1','bustan_g2_arabic_v1','bustan_g2_english_v1','bustan_g2_life_v1','bustan_g3_math_v1','bustan_g3_arabic_v1','bustan_g3_english_v1','bustan_g3_science_v1','bustan_report_v1','bustan_g4_math_v1','bustan_g5_math_v1','bustan_g7_math_v1','bustan_g4_arabic_v1','bustan_g5_arabic_v1','bustan_g7_arabic_v1','bustan_g4_english_v1','bustan_g5_english_v1','bustan_g7_english_v1','bustan_g4_science_v1','bustan_g5_science_v1','bustan_g7_science_v1','bustan_journal_v1'],storeKey=id=>slot(id,'store_v1');
// سجلّ التعلّم كان عامًّا قبل أن يصير لكل طالب: أوّل دخول بلا صاحب يحتفظ بقيمته الموجودة (لا اسم فيه).
// اختبار المستوى (bk_mostawa_v1) ونتيجة امتحان الصف الثامن (g8exam:u1u2:v1:last) يبقيان على الجهاز وحده كما تعد صفحتاهما، فليسا هنا ولا في PER.
const ADOPT=['bustan_journal_v1'];
const canonical=id=>!!id&&get(storeKey(id))==='1';
let queue=Promise.resolve();const drafts=new Map();
// Web Locks يسلّسل الحفظ والتبديل والاستعادة بين تبويبات الأصل نفسه، ويعمل دون شبكة.
function locked(fn){const run=()=>window.navigator&&navigator.locks?navigator.locks.request('bustan-progress',fn):fn();const job=queue.then(run,run);queue=job.catch(()=>{});return job}
let lastError='';
const storageError=()=>{lastError='تعذّر الحفظ على هذا الجهاز. أبقِ هذه الصفحة مفتوحة، واحفظ نسخة من التقدّم قبل إعادة المحاولة.';try{window.dispatchEvent(new CustomEvent('bustan:problem',{detail:{k:'save',m:'تعذّر حفظ التقدّم على الجهاز'}}))}catch(e){}return false};
// تبقى المفاتيح العاملة أصلًا صالحًا حتى اكتمال نسخها. وعند التحميل تكون نسخة صاحبها مرجع الرجوع.
function recover(){
 const raw=get(K.transition);if(!raw)return true;
 try{const m=JSON.parse(raw);if(!m||!['saving','loading'].includes(m.phase))throw Error('transition');
  if(m.phase==='loading'){
   PER.forEach(k=>required(k,null));
   PER.forEach(k=>required(k,m.from?LS.getItem(slot(m.from,k)):(m.before||{})[k]));
   required(K.list,m.list);required(K.owner,m.from);required(K.session,m.session);
  }
  required(K.transition,null);return true;
 }catch(e){return storageError()}
}
function recoverRestore(){const raw=get(K.restore);if(!raw)return true;try{const before=JSON.parse(raw);Object.keys(before).forEach(k=>required(k,null));Object.entries(before).forEach(([k,v])=>required(k,v));required(K.restore,null);return true}catch(e){return storageError()}}
function switchProfile(id,name,profiles){
 if(!recoverRestore()||!recover())return false;
 const m={from:get(K.owner),to:id,session:get(K.session),list:get(K.list),phase:'saving'};
 try{
  if(!m.from){m.before={};PER.forEach(k=>m.before[k]=LS.getItem(k))}
  required(K.transition,JSON.stringify(m));
  if(!stash())throw Error('storage');
  m.phase='loading';required(K.transition,JSON.stringify(m));
  PER.forEach(k=>{const v=LS.getItem(slot(id,k));required(k,v==null&&!m.from&&ADOPT.includes(k)?m.before[k]:v)});
  required(storeKey(id),'1');
  if(profiles)required(K.list,JSON.stringify(profiles));
  if(name&&!get('bustan_student_name'))required('bustan_student_name',name);
  required(K.owner,id);required(K.session,JSON.stringify({id,t:Date.now(),token:newSalt()}));
  required(K.transition,null);lastError='';return true;
 }catch(e){recover();return storageError()}
}
function migrate(){
  if(get(K.list)!=null)return true;
  const st=J('abboud_math_v1',null);const out=[];
  try{
  if(st){// تقدّم عبّود الموجود يصبح ملفه الأول، ويبقى في المفاتيح العاملة كما هو
    out.push({id:'p1',name:(st.name||'عبّود').slice(0,24),avatar:'idle',pin:null,salt:null,created:Date.now(),migrated:true});
    PER.forEach(k=>required(slot('p1',k),LS.getItem(k)));required(storeKey('p1'),'1');
  }
  required(K.list,JSON.stringify(out));
  if(st){required(K.owner,'p1');required(K.session,JSON.stringify({id:'p1',t:Date.now(),pending:true}))}
  return true;
  }catch(e){return storageError()}
}
// يحفظ المفاتيح العاملة في ملف صاحبها. إن كتبت نسخة قديمة مخزّنة من موقع المادة في المفتاح العامل وحده، فالمفتاح العامل هو الأحدث ويُنسخ إلى ملف الطالب.
function stash(){
  const o=get(K.owner);if(!o)return true;
  try{PER.forEach(k=>{const w=LS.getItem(k);if(!canonical(o)||!PROGRESS.includes(k)||(w!=null&&w!==LS.getItem(slot(o,k))))required(slot(o,k),w)});required(storeKey(o),'1');return true}catch(e){return storageError()}
}
async function hash(pin,salt){
  const msg=`bustan:${salt}:${pin}`;
  if(window.crypto&&crypto.subtle&&window.isSecureContext){
    const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(msg));
    return 'sha256:'+[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  let h=2166136261;for(const c of msg)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return 'fnv:'+h.toString(16);// احتياط لصفحات file://
}
const newSalt=()=>{const a=new Uint8Array(8);(window.crypto||{getRandomValues:x=>x.map(()=>Math.random()*256|0)}).getRandomValues(a);return [...a].map(x=>x.toString(16).padStart(2,'0')).join('')};
function profileValue(id,k){const r=J(K.restore,null),sk=slot(id,k);if(r&&Object.hasOwn(r,sk))return r[sk];const m=J(K.transition,null),d=drafts.get(id+'|'+k);if(d&&d.session===get(K.session)&&get(K.owner)===id)return d.value;if(get(K.owner)===id&&!(m&&m.phase==='loading')){const w=get(k);if(!(PROGRESS.includes(k)&&canonical(id))||w!=null)return w}return get(sk)}
// يُنشأ الحارس مرةً حين تقرأ المادة حالتها، لا حين تحاول حفظها بعد تغيير الطالب.
// ما كتبته الاستعادة (سحب المزامنة أو نسخة احتياطية) ليس عملًا في هذه الصفحة: نعلن ذلك لطبقة المتعلّم (journal.js) فورًا بعد الكتابة،
// ونترك الوقت في bustan_restored_at (للجهاز كله، لا لطالب ولا يُزامَن) لتبويبات وصفحات تُفتح لاحقًا.
function restored(keys,opt){set('bustan_restored_at',String(Date.now()));try{window.dispatchEvent(new CustomEvent('bustan:progress-restored',{detail:{keys:[...new Set(keys.map(k=>k.replace(/^bustan_p_.+?__/,'')))],sync:!!(opt&&opt.sync)}}))}catch(e){}}
// ———— العدّادات لكل جهاز ————
// النقاط والأسئلة والوقت أعداد تزيد فقط. لو أخذ الدمج «الأكبر» لضاعت نقاط أحد الجهازين حين يعملان دون إنترنت. لذلك نحفظ داخل المفتاح نفسه
// حقلًا اختياريًا cnt: {<معرّف الجهاز>: {نفس شكل العدّادات: ما أضافه هذا الجهاز}}، والخادم (ProgressMerge::counters) يجمع حصص الأجهزة فوق الأساس المشترك.
// لا يتغيّر أي مفتاح حفظ، والنسخة القديمة من الموقع تُبقي cnt كما هو. الصفّان ١ و٢ لا عدّاد نقاط فيهما (إجاباتهما في سجلّ التقرير).
const ANY='*',LEAF=1,CNT_REPORT={subj:{[ANY]:{ms:LEAF,n:LEAF,ok:LEAF,days:{[ANY]:LEAF},dn:{[ANY]:{0:LEAF,1:LEAF}},lessons:{[ANY]:{ms:LEAF,n:LEAF,ok:LEAF}}}}},
 CNT_MATH={points:LEAF,time:LEAF,reviewed:LEAF},CNT_EN={xp:LEAF,min:LEAF},CNT_CORE={xp:LEAF,qs:LEAF,ok:LEAF,rounds:LEAF,days:{[ANY]:LEAF}};
const countersOf=k=>k==='bustan_report_v1'?CNT_REPORT:k==='abboud_math_v1'||k==='bustan_g6_math_v1'?CNT_MATH:/^bustan_g[68]_english_v1$/.test(k)?CNT_EN:/^bustan_g[3-8]_[a-z]+_v1$/.test(k)?CNT_CORE:null;
const isObj=x=>!!x&&typeof x==='object',isMap=x=>isObj(x)&&!Array.isArray(x),isNum=x=>typeof x==='number'&&Number.isFinite(x),has=(o,k)=>isObj(o)&&Object.prototype.hasOwnProperty.call(o,k);
// معرّف هذا المتصفح: المعرّف نفسه الذي يستعمله سجلّ المتعلّم (journal.js deviceId).
function deviceId(){let id=get('bustan_device_v1');if(!/^[a-z0-9]{8}$/.test(id||'')){const a=new Uint8Array(8);if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else a.forEach((_,i)=>a[i]=Math.random()*256|0);id=[...a].map(x=>'abcdefghijklmnopqrstuvwxyz0123456789'[x%36]).join('');if(!set('bustan_device_v1',id))return 'nostore0'}return id}
// v قيمة المحرّك الجديدة، r ما بدأ منه، s المحفوظ الآن. كل عدّاد = المحفوظ + ما زاده المحرّك منذ r، فلا يمحو تبويبٌ أو صفحةٌ مفتوحة ما وصل من جهاز آخر.
function countWalk(spec,v,r,s,own,all){let any=false;
 const keys=ANY in spec?[...new Set([...Object.keys(v),...Object.keys(isObj(s)?s:{})])]:Object.keys(spec);
 for(const k of keys){if(k==='__proto__')continue;const c=spec[ANY]||spec[k],mine=all.map(o=>isObj(o)?o[k]:undefined);
  if(c===LEAF){
   if(!isNum(has(v,k)?v[k]:null)){if(!has(v,k)&&!has(r,k)&&has(s,k)&&isNum(s[k]))v[k]=s[k];else all.forEach(o=>{if(isMap(o))delete o[k]});continue}
   const add=Math.max(0,v[k]-(has(r,k)&&isNum(r[k])?r[k]:0));if(has(s,k)&&isNum(s[k]))v[k]=s[k]+add;
   if(add){own[k]=(isNum(own[k])?own[k]:0)+add;any=true}
  }else if(isObj(has(v,k)?v[k]:null)){
   const fresh=!isObj(own[k]),o=fresh?(Array.isArray(v[k])?v[k].map(()=>0):{}):own[k];
   const did=countWalk(c,v[k],has(r,k)?r[k]:null,has(s,k)?s[k]:null,o,fresh?[...mine,o]:mine);if(did){own[k]=o;any=true}
  }else all.forEach(o=>{if(isMap(o))delete o[k]})}
 return any}
// يعيد النص الذي يُحفظ. بلا عدّاد لهذا المفتاح، أو عند المسح (epoch مختلف أو نقاط أقل ممّا بدأ منه المحرّك) تُحفظ القيمة كما هي.
function counted(key,stored,raw,value){
 const spec=countersOf(key);if(!spec||typeof value!=='string')return value;
 try{const v=JSON.parse(value),s=stored==null?null:JSON.parse(stored);let r=raw==null?null:JSON.parse(raw);
  if(!isMap(v)||(s!=null&&!isMap(s)))return value;if(!isMap(r))r={};
  if((s&&(+v.epoch||0)!==(+s.epoch||0))||(+v.epoch||0)!==(+r.epoch||0)||(!s&&raw!=null))return value;
  if(Object.keys(spec).some(k=>spec[k]===LEAF&&isNum(r[k])&&!(isNum(v[k])&&v[k]>=r[k])))return value;
  const cnt=s&&isMap(s.cnt)?s.cnt:{},dev=deviceId(),own=isMap(cnt[dev])?cnt[dev]:{};
  // المحرّك أعاد قراءة المحفوظ دون أن يخبرنا (نسخة cnt عنده تغيّرت): نبدأ من المحفوظ، فلا تُحسب نقاط الجهاز الآخر مرّتين.
  if(s&&JSON.stringify(v.cnt||null)!==JSON.stringify(r.cnt||null))r=JSON.parse(stored);
  delete v.cnt;countWalk(spec,v,r,s||{},own,[...new Set([...Object.values(cnt),own])]);
  if(Object.keys(own).length)cnt[dev]=own;
  // مرآة النقاط التي يكتبها المحرّك المشترك (points = xp) تبقى مساوية للأصل.
  if(spec===CNT_CORE&&isNum(v.points)&&isNum(v.xp))v.points=v.xp;if(spec===CNT_MATH&&isNum(v.xp)&&isNum(v.points))v.xp=v.points;
  if(Object.keys(cnt).length)v.cnt=cnt;return JSON.stringify(v)
 }catch(e){return value}
}
// ما زاد في محاولة حفظ لم تنجح يبقى مستحقًا للمحاولة التالية: {id|key: القيمة التي بدأ منها}. والحراس المفتوحون في هذه الصفحة لكل مفتاح.
const owed=new Map(),writers=[];
const storedNow=(id,k)=>{const w=get(k);return w!=null?w:get(slot(id,k))};
function writer(key){
 const student=P.current(),owner=student&&student.id,session=get(K.session),mark=owner+'|'+key;let latest=get(key),notice=null,frozen=false,head=student?profileValue(owner,key):latest;
 const owns=()=>!!owner&&get(K.owner)===owner&&get(K.session)===session;
 const download=()=>{const backup=P.backup();if(student&&!backup.profiles.some(p=>p.id===owner))backup.profiles.push(student);backup.data[owner]=backup.data[owner]||{};if(latest!=null)backup.data[owner][key]=latest;
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='نسخة-التقدم-غير-المحفوظ.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 function show(changed){
  if(typeof document==='undefined'||!document.body)return;
  if(!notice){notice=document.createElement('aside');notice.setAttribute('role','alert');notice.style.cssText='position:fixed;z-index:9999;bottom:16px;left:16px;right:16px;max-width:680px;margin:auto;padding:16px;border:2px solid #a8332a;border-radius:16px;background:#fff6ec;color:#49251c;font:inherit;box-shadow:0 4px 20px #0003;line-height:1.8';document.body.append(notice)}
  notice.replaceChildren();const text=document.createElement('p');text.style.margin='0 0 8px';text.textContent=changed?'تغيّر ملف الطالب في تبويب آخر. توقف هذا التبويب لحماية التقدّم. يمكنك تنزيل نسخة ثم فتح ملفك من جديد.':lastError||'تعذّر الحفظ. أبقِ الصفحة مفتوحة واحفظ نسخة من تقدّمك، ثم أعد المحاولة.';notice.append(text);
  const backup=document.createElement('button');backup.type='button';backup.className='btn';backup.textContent='تنزيل نسخة من التقدّم';backup.onclick=download;notice.append(backup);
  if(changed){const link=document.createElement('a');link.href=new URL('login.html?switch=1',((document.querySelector('script[src*="profiles.js"]')||{}).src||location.origin+'/profiles.js')).href;link.textContent='فتح ملفي';link.style.marginInlineStart='12px';notice.append(link)}
  else{const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.style.marginInlineStart='12px';retry.textContent='أعِد الحفظ';retry.onclick=()=>write(latest);notice.append(retry)}
 }
 function freeze(){frozen=true;if(typeof document!=='undefined'){const app=document.querySelector('#app');if(app)app.inert=true}show(true)}
 // opt.whole: القيمة تُحفظ كما هي بلا حساب زيادة (استعادة ملف قديم مكان التقدّم).
 function write(value,opt){latest=value;if(frozen||!owns()){freeze();return Promise.resolve(false)}
  const whole=!!(opt&&opt.whole),from=head,waiting=drafts.get(mark),view=waiting&&waiting.session===session?waiting.value:storedNow(owner,key);head=value;
  const draft={session,value:whole?value:counted(key,view,from,value)};drafts.set(mark,draft);
  return locked(()=>{
   if(frozen||!owns()){freeze();return false}
   const start=owed.has(mark)?owed.get(mark):from,late=()=>{if(!whole)owed.set(mark,start)};
   if(get(K.transition)||get(K.restore)||!stash()){late();storageError();show(false);return false}
   const next=whole?value:counted(key,storedNow(owner,key),start,value);
   if(!set(slot(owner,key),next)){late();storageError();show(false);return false}
   // تبقى نسخة العمل للتوافق، لكن المصدر المعتمد للحفظ والقراءة هو ملف الطالب.
   if(owns()&&!get(K.transition)&&!set(key,next))set(key,null);
   owed.delete(mark);if(drafts.get(mark)===draft)drafts.delete(mark);
   if(notice){notice.remove();notice=null}lastError='';
   // يخبر طبقة المتعلّم (journal.js) أن المادة حفظت تقدّمها، فتقارن الملخّص دون أن تعرف شكل حفظ المحرّك.
   try{window.dispatchEvent(new CustomEvent('bustan:progress-saved',{detail:{key}}))}catch(e){}
   return true;
  });
 }
 if(typeof window.addEventListener==='function')window.addEventListener('storage',e=>{if([K.owner,K.session].includes(e.key)&&!owns())freeze()});
 // المحرّك أعاد قراءة المحفوظ إلى حالته: القيمة التي قرأها هي البداية الجديدة لحساب الزيادة.
 write.base=v=>{if(owed.has(mark))owed.set(mark,storedNow(owner,key));head=v==null?null:v};write.key=key;writers.push(write);
 return write;
}
const P={
  PER,AVATARS,list,writer,counted,deviceId,
  // صفحة فيها حارسان على المفتاح نفسه (المحرّك القديم والمشترك): أحدهما قرأ حالة الآخر.
  rebase(key,value,except){writers.forEach(w=>{if(w.key===key&&w!==except)w.base(value)})},
  readProgress:key=>{const m=J(K.transition,null);if(m&&m.phase==='loading')return m.from?get(slot(m.from,key)):(m.before||{})[key]||null;const p=P.current();return p?profileValue(p.id,key):get(key)},
  error:()=>lastError,
  find:id=>list().find(p=>p.id===id)||null,
  current(){if(get(K.transition)||get(K.restore))return null;const s=J(K.session,null);if(!s||s.pending)return null;const p=this.find(s.id);return p&&get(K.owner)===p.id?p:null},
  async create(name,avatar,pin){
    const id='p'+(Date.now().toString(36))+(Math.random()*1e4|0).toString(36);
    const salt=newSalt();const p={id,name:name.trim().slice(0,24),avatar:AVATARS.includes(avatar)?avatar:'idle',pin:await hash(pin,salt),salt,created:Date.now()};
    return locked(()=>{if(!migrate())throw Error(lastError);const a=list();a.push(p);if(!switchProfile(id,p.name,a))throw Error(lastError);return p});
  },
  async setPin(id,pin){const salt=newSalt(),value=await hash(pin,salt);return locked(()=>{const a=list(),p=a.find(x=>x.id===id);if(!p)return false;p.salt=salt;p.pin=value;delete p.migrated;if(!saveList(a))return storageError();return true})},
  async check(id,pin){const p=this.find(id);if(!p||!p.pin)return false;return (await hash(pin,p.salt))===p.pin},
  lockedFor(id){const f=J(K.fails,{})[id];if(!f||f.n<5)return 0;const left=f.t+30000-Date.now();return left>0?left:0},
  fail(id){const all=J(K.fails,{});const f=all[id]||{n:0,t:0};if(Date.now()-f.t>30000&&f.n>=5)f.n=0;f.n++;f.t=Date.now();all[id]=f;set(K.fails,JSON.stringify(all));return f.n},
  clearFails(id){const all=J(K.fails,{});delete all[id];set(K.fails,JSON.stringify(all))},
  login(id){return locked(()=>{const p=this.find(id);if(!p||!switchProfile(id,p.name))return false;this.clearFails(id);return true})},
  // خروج: نحفظ تقدّم الطالب في ملفه ونُبقي نسخة العمل له (لا شيء يضيع)، وننهي الجلسة فقط
  logout(){return locked(()=>{if(!recoverRestore()||!recover()||!stash()||!set(K.session,null))return storageError();lastError='';return true})},
  rename(id,name){return locked(()=>{const a=list();const p=a.find(x=>x.id===id);if(p){p.name=name.trim().slice(0,24);return saveList(a)}return false})},
  // رقم الأهل (قفل خفيف أيضًا) يحمي الإعدادات ومسح التقدّم والاستيراد
  hasParent:()=>!!J('bustan_parent',null),
  async setParent(pin){const salt=newSalt();set('bustan_parent',JSON.stringify({salt,pin:await hash('parent:'+pin,salt)}))},
  async checkParent(pin){const p=J('bustan_parent',null);if(!p)return false;return (await hash('parent:'+pin,p.salt))===p.pin},
  // قراءة تقدّم كل الطلاب على هذا الجهاز (للتقرير)
  dataOf(id,k){k=k||'abboud_math_v1';try{return JSON.parse(profileValue(id,k))}catch(e){return null}},
  // نسخة احتياطية لكل الطلاب (الأرقام السرية تبقى مُجزّأة)
  backup(){const ps=list(),legacy=!ps.length&&J('abboud_math_v1',null);if(legacy)ps.push({id:'p1',name:legacy.name||'عبّود',avatar:'idle',migrated:true});const data={};ps.forEach(p=>{data[p.id]={};PER.forEach(k=>{const v=legacy?get(k):profileValue(p.id,k);if(v!=null)data[p.id][k]=v})});return{app:'bustan-backup-v1',exported:new Date().toISOString(),profiles:ps,data}},
  // opt.expect {id:{مفتاح:القيمة التي قُرئت قبل الطلب}}: مفتاح تغيّر هنا أثناء انتظار الخادم لا يُكتب فوقه، ويُعاد اسمه في opt.skipped ('id|مفتاح').
  restore(b,opt){return locked(()=>{const expect=opt&&opt.expect,skipped=[],taken=[];if(opt&&expect)opt.skipped=skipped;if(!b||b.app!=='bustan-backup-v1'||!Array.isArray(b.profiles))throw Error('bad');if(!recoverRestore()||!recover()||!stash())throw Error('storage');const a=list(),changes=new Map();
    b.profiles.forEach(p=>{if(!p||!p.id||!/^p[\w]+$/.test(p.id))return;const i=a.findIndex(x=>x.id===p.id);const q={id:p.id,name:String(p.name||'').slice(0,24),avatar:AVATARS.includes(p.avatar)?p.avatar:'idle',pin:p.pin||null,salt:p.salt||null,created:p.created||Date.now()};if(!q.pin)q.migrated=true;if(i>=0)a[i]=q;else a.push(q);
      const d=(b.data||{})[p.id]||{};PER.forEach(k=>{if(typeof d[k]==='string'){if(expect){const was=(expect[p.id]||{})[k],now=profileValue(p.id,k);if((was==null?null:was)!==(now==null?null:now)){skipped.push(p.id+'|'+k);return}}taken.push(p.id+'|'+k);changes.set(slot(p.id,k),d[k]);if(get(K.owner)===p.id)changes.set(k,d[k])}});changes.set(storeKey(p.id),'1')});
    changes.set(K.list,JSON.stringify(a));const s=J(K.session,null);// سحب المزامنة للطالب نفسه لا يغيّر الجلسة (وإلا ظنّ التبويب أن ملفًا آخر فُتح)
    if(s&&!(opt&&opt.sync))changes.set(K.session,JSON.stringify({...s,t:Date.now(),token:newSalt()}));
    const before={};changes.forEach((v,k)=>before[k]=LS.getItem(k));
    try{required(K.restore,JSON.stringify(before));changes.forEach((v,k)=>required(k,null));changes.forEach((v,k)=>required(k,v));required(K.restore,null);if(opt&&opt.sync)taken.forEach(k=>{drafts.delete(k);owed.delete(k)});else{drafts.clear();owed.clear()}lastError='';restored([...changes.keys()],opt);return a.length}
    catch(e){recoverRestore();storageError();throw Error(lastError)}
  })},
  // حذف ملف محلي لا يخصّ الحساب (لا تُرسل منه بيانات). إن كان هو المفتوح تُنهى جلسته.
  remove(id){return locked(()=>{const a=list(),i=a.findIndex(x=>x.id===id);if(i<0)return true;if(!recoverRestore()||!recover())return false;
    try{if(get(K.owner)===id){PER.forEach(k=>required(k,null));required(K.owner,null);required(K.session,null)}
     PER.forEach(k=>required(slot(id,k),null));required(storeKey(id),null);a.splice(i,1);required(K.list,JSON.stringify(a));[drafts,owed].forEach(m=>m.forEach((v,k)=>{if(k.startsWith(id+'|'))m.delete(k)}));return true}catch(e){return storageError()}})},
  // قائمة أبناء الحساب كما أرسلها الخادم (يكتبها sync.js): {email, access, students:[{sid,local,name,grade}]}
  roster:()=>J('bustan_roster',null),
  accountStudent(id){const r=J('bustan_roster',null);return r&&Array.isArray(r.students)?r.students.find(s=>s.local===id)||null:null},
  // 'ok' | 'grade' (ليس صف الطالب) | 'locked' (لا تجربة ولا اشتراك) | 'none' (ليس من أبناء الحساب)
  entitlement(id,g,s){const r=J('bustan_roster',null);if(!r)return 'ok';const st=P.accountStudent(id);if(!st)return 'none';if(+st.grade!==+g)return 'grade';
    const a=r.access||{};if(a.subjects==null)return a.allowed===false?'locked':'ok';return a.subjects.includes('g'+g+'-'+s)?'ok':'locked'},
  avatarSrc:(a,base)=>(base||'')+'assets/img/av-'+(AVATARS.includes(a)?a:'idle')+'.webp'
};
window.PROFILES=P;
const pending=!!(get(K.transition)||get(K.restore));
P.ready=locked(()=>recoverRestore()&&recover()&&migrate()).then(ok=>{if(ok&&pending&&typeof location!=='undefined')location.reload();return ok});
})();
// مزامنة اختيارية مع حساب العائلة (sync.js). لا تعمل إلا بعد تفعيلها، ولا تغيّر شيئًا في الحفظ المحلي أعلاه.
// صفحات الدروس: الدخول بحساب العائلة إلزامي. نُخفي الدرس حتى يتحقق sync.js من الحساب (من سجّل سابقًا يرى الدرس فورًا ولو دون إنترنت).
try{if(typeof document!=='undefined'&&document.documentElement&&/^https?:$/.test(location.protocol)&&/\/g\d+\/[a-z]+\//.test(location.pathname)&&!localStorage.getItem('bustan_account')){document.documentElement.dataset.gate='checking';const st=document.createElement('style');st.textContent='html[data-gate=checking] body{visibility:hidden}';document.head.append(st)}}catch(e){}
try{if(typeof document!=='undefined'&&document.currentScript&&document.head){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('sync.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
try{if(typeof document!=='undefined'&&document.currentScript&&document.head&&/\/g\d+\/[a-z]+\//.test(location.pathname)){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('shell.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
// شرح الموقع (tour.js): جولة أول مرة في صفحة اختيار الطفل وصفحات الدروس.
try{if(typeof document!=='undefined'&&document.currentScript&&document.head&&!window.BUSTAN_TOUR){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('tour.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
// سجلّ رحلة العائلات (track.js): أحداث صغيرة دون انتظار، في كل الصفحات التي تحمّل هذا الملف.
try{if(typeof document!=='undefined'&&document.currentScript&&document.head&&!window.BUSTAN_TRACK){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('track.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
// سجلّ تقرير الأهل (report-log.js): وقت الدراسة والإجابات الخاطئة، في صفحات المواد فقط.
try{if(typeof document!=='undefined'&&document.currentScript&&document.head&&/\/g\d+\/[a-z]+\//.test(location.pathname)){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('report-log.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
// المحتوى المنشور من لوحة التحكم (published.js): في صفحات مواد الصفين ٦ و٨.
try{if(typeof document!=='undefined'&&document.currentScript&&document.head&&/\/g(6|8)\/[a-z]+\//.test(location.pathname)){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('published.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
// إجابات الطالب للمعلم والأهل (answers.js): ملف منفصل في صفحات المواد، وإن لم يُحمَّل لا يتأثّر الدرس.
try{if(typeof document!=='undefined'&&document.currentScript&&document.head&&/\/g\d+\/[a-z]+\//.test(location.pathname)){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('answers.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
// «أبلغ عن مشكلة» والأخطاء التلقائية (problem.js): ملف منفصل، وإن لم يُحمَّل لا يتأثّر الدرس.
try{if(typeof document!=='undefined'&&document.currentScript&&document.head&&!window.BUSTAN_PROBLEM){const s=document.createElement('script');const me=new URL(document.currentScript.src),u=new URL('problem.js',me);u.search=me.search;s.src=u.href;s.defer=true;document.head.append(s)}}catch(e){}
