/* إجابات الطالب إلى الخادم: منها يعرف المعلم والأهل المهارة الضعيفة. يُحمَّل من profiles.js في صفحات المواد، منفصلًا عنها: إن فشل لا يتأثّر الدرس.
   - لا يغيّر الدروس ولا مفاتيح التقدّم. يستمع إلى report-log.js (bustan:answer) وjournal.js (إكمال درس أو اختبار) فقط.
   - تنتظر الإجابات على الجهاز (bk_ans_q) وتُرسل دفعات بهدوء؛ دون إنترنت تبقى أسبوعين. رقم كل إجابة يمنع عدّها مرّتين.
   - لطالب مسجّل في حساب فقط، وباسم رقمه لا اسمه. يُطفأ من لوحة الإدارة (rules.answers) دون رفع ملفات. */
(function(){
'use strict';
try{
const M=location.pathname.match(/\/(g\d{1,2})\/([a-z]+)\//);
if(window.BUSTAN_ANSWERS||!M||!/^https?:$/.test(location.protocol))return;
const D=document,CODE=M[1]+'-'+M[2],QK='bk_ans_q',MAX=400,BATCH=50,KEEP=14*864e5,AGAIN=15*6e4;
const J=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const clip=(s,n)=>String(s==null?'':s).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const on=()=>{const r=window.BUSTAN_RULES||J('bustan_rules');return !(r&&r.answers===false)};
const queue=()=>{const a=J(QK),min=Date.now()-KEEP;return Array.isArray(a)?a.filter(x=>x&&x.i&&x.s&&x.t>min):[]};
// الذاكرة ممتلئة: تُترك الإجابات القديمة، ولا يُزاحم هذا السجلّ حفظ التقدّم.
const store=a=>{a=a.slice(-MAX);try{a.length?localStorage.setItem(QK,JSON.stringify(a)):localStorage.removeItem(QK)}catch(e){try{localStorage.setItem(QK,JSON.stringify(a.slice(-30)))}catch(x){try{localStorage.removeItem(QK)}catch(y){}}}};
const sid=()=>{try{const P=window.PROFILES,c=P&&P.current&&P.current(),s=c&&P.accountStudent&&P.accountStudent(c.id);return s&&+s.sid||null}catch(e){return null}};
const rid=()=>{let s='';try{const a=new Uint8Array(9);crypto.getRandomValues(a);s=[...a].map(x=>x.toString(36).padStart(2,'0')).join('')}catch(e){s=Math.random().toString(36).slice(2,12)}return(Date.now().toString(36)+s).slice(0,24)};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)};

// ---------- الدرس المفتوح ----------
// الاختبار رابطه #/quiz بلا رقم: درسه هو الصفحة التي بدأ منها.
function placeOf(h){
 h=String(h||'');try{const id=window.LEARNER&&LEARNER.lessonFromHash(CODE,h);if(id)return id}catch(e){}
 const m=h.match(/^#\/([a-z_]+)(?:\/([^?#]*))?/i);if(!m)return'home';
 let a=m[2]||'';try{a=decodeURIComponent(a)}catch(e){}
 const s=a.split('/');for(const x of [a,s.slice(0,2).join(':'),s[0]])try{if(x&&window.LEARNER&&LEARNER.lessonTitle(CODE,x))return x}catch(e){}
 return clip(m[1]+(a?'/'+a:''),80)}
const bare=h=>/^#\/quiz\/?$/.test(h||'');
let from=bare(location.hash)?'home':placeOf(location.hash),mark=Date.now();
const lesson=()=>{const g=D.querySelector('#g1-lesson-dialog[open]');return g&&g.dataset.at||(bare(location.hash)?from:placeOf(location.hash))};

// ---------- التسجيل ----------
const tries=new Map();let timer=0,lastAdd=0;
function add(x){const s=sid();if(!s||!on())return;const a=queue();a.push(Object.assign({i:rid(),s,g:CODE,t:Date.now()},x));store(a);lastAdd=Date.now();
 later(a.length>=20?3000:45000+Math.random()*3e4)}
function answer(d){
 const now=Date.now(),P=window.BUSTAN_PROBLEM;let see={};try{see=P&&P.question&&P.question()||{}}catch(e){}
 // سطر المصدر تحت السؤال («من أسئلة كتاب الطالب ص ١٠») ليس من نصّه.
 const l=lesson(),q=clip(clip(d.q||see.q||d.seen,300).replace(/[\s:：]*من أسئلة كتاب الطالب.*$/,''),200);if(!q)return;
 const opts=see.options?hash(see.options.split(' | ').map(x=>x.trim()).sort().join('|')):'',key=l+'|'+q+'|'+opts,b=tries.get(key);
 // محاولة ثانية: السؤال نفسه بعد خطأ فيه قبل قليل. «من أول محاولة» تُحسب من الأولى وحدها.
 const n=b&&!b.ok&&now-b.t<AGAIN?b.n+1:1;tries.set(key,{ok:!!d.ok,t:now,n});if(tries.size>300)tries.delete(tries.keys().next().value);
 let h='';try{h=window.LEARNER&&LEARNER.lessonTitle(CODE,l)||''}catch(e){}
 const x={k:'a',l,h:clip(h||(d.l==='عام'?'':d.l),80),q,o:opts,c:clip(d.a,80),r:clip(d.ok?d.a:/[٠-٩]/.test(d.a)?String(d.c||'').replace(/\d/g,n=>'٠١٢٣٤٥٦٧٨٩'[n]):d.c,80),y:d.ok?1:0,n,m:Math.max(0,Math.min(3e5,now-mark))};
 if(d.typed)x.w=1;mark=now;add(x)}
addEventListener('bustan:answer',e=>{try{if(e.detail)answer(e.detail)}catch(x){}});
// أسئلة الكتابة وترتيب الكلمات في إنجليزية السادس والثامن: لا زرّ يُلوَّن، فالحكم في ورقة الملاحظات تحت السؤال.
let sheet=null;
const typed=()=>setTimeout(()=>{try{const f=D.querySelector('.qcard-en .fb-en');if(!f||f===sheet)return;sheet=f;const box=f.closest('.qcard-en');if(box.querySelector('.opt'))return;
 const i=box.querySelector('input#sp'),b=[...box.querySelectorAll('#bl .in')].map(x=>x.textContent).join(' ');
 answer({ok:f.classList.contains('ok'),q:[...box.querySelectorAll('.qp,.qen')].map(x=>x.textContent).join(' '),a:i?i.value:b,typed:!!i,l:''})}catch(e){}},0);
addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('.qcard-en #chk'))typed()});
addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='sp')typed()});
// فتح درس، وإكماله أو نتيجة اختباره.
let opened='';
const open=()=>{const g=D.querySelector('#g1-lesson-dialog[open]');if(!g&&!/^#\/(u|lesson)\//.test(location.hash))return;const l=lesson();if(!l||l===opened)return;opened=l;mark=Date.now();add({k:'o',l})};
addEventListener('hashchange',e=>{let o='';try{o=new URL(e.oldURL).hash}catch(x){}if(bare(location.hash)&&!bare(o))from=placeOf(o);mark=Date.now();if(!bare(location.hash)&&placeOf(location.hash)!==opened)opened='';open()});
const ended=new Map();let look=0;
function finish(l,z){const now=Date.now();if(now-(ended.get(l)||0)<6e4)return;ended.set(l,now);tries.clear();add({k:'f',l:clip(l,80),z:z==null||!isFinite(z)?null:Math.round(+z)});later(4000)}
addEventListener('bustan:journal',e=>{try{const v=e.detail&&e.detail.event;if(v&&v.subject===CODE&&v.lesson&&/^(lesson_complete|quiz_result)$/.test(v.type))finish(String(v.lesson),v.score)}catch(x){}});
// السجلّ يذكر أول إكمال للدرس وحده؛ إعادة اختباره تُعرف من وقت نتيجته في الحفظ.
const started=Date.now();
addEventListener('bustan:progress-saved',e=>{const d=window.BUSTAN_LESSONS&&BUSTAN_LESSONS.subjects&&BUSTAN_LESSONS.subjects[CODE];if(!d||!e.detail||e.detail.key!==d.k)return;clearTimeout(look);
 look=setTimeout(()=>{try{const l=lesson(),x=(LEARNER.lessonStates(CODE,LEARNER.read(CODE)).lessons||{})[l];if(x&&x.t&&!x.day&&x.t>Math.max(started,ended.get(l)||0)&&Date.now()-x.t<6e4)finish(l,x.score)}catch(z){}},700)});
D.addEventListener('visibilitychange',()=>{if(D.hidden)flush(true);else mark=Date.now()});

// ---------- الإرسال ----------
function later(ms){const at=Date.now()+ms;if(timer&&timer.at<=at)return;if(timer)clearTimeout(timer.id);timer={at,id:setTimeout(()=>{timer=0;flush()},ms)}}
let busy=false,wait=6e4;
async function flush(leaving){
 const S=window.BUSTAN_SYNC;if(busy||!navigator.onLine||!S||!S.send)return;if(!on()){store([]);return}
 let a=queue();if(!a.length)return;busy=true;
 try{for(let k=0;k<(leaving?1:8)&&(a=queue()).length;k++){
   const s=a[0].s,b=a.filter(x=>x.s===s).slice(0,BATCH),ids=new Set(b.map(x=>x.i));let r=null;
   try{r=await S.send('students/'+s+'/answers',{items:b.map(({s,...x})=>x)},!!leaving)}
   catch(e){// رفض نهائي (طالب حُذف، أو خادم لا يعرف هذا الطلب): لا تبقى في الانتظار إلى الأبد
    if(!/^http (400|403|404|405|413|422)$/.test(e&&e.message||'')){later(wait);wait=Math.min(wait*2,18e5);return}}
   if(r&&r.off){store([]);return}
   store(queue().filter(x=>!ids.has(x.i)));wait=6e4}
 }finally{busy=false}}
addEventListener('online',()=>later(3000));
const start=()=>{setTimeout(open,1500);if(queue().length)later(12000+Math.random()*2e4)};
D.readyState==='complete'?start():addEventListener('load',start);
// نافذة درس الأول والثاني لا تغيّر الرابط
if(/^g[12]$/.test(M[1]))new MutationObserver(()=>{if(D.querySelector('#g1-lesson-dialog[open]'))setTimeout(open,50);else opened=''}).observe(D.documentElement,{subtree:true,attributes:true,attributeFilter:['open','data-at']});
window.BUSTAN_ANSWERS={flush,queue};
}catch(e){}
})();
