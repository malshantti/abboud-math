/* سجلّ تقرير الأهل (bustan_report_v1): وقت الدراسة لكل درس، وعدد الإجابات، والأخطاء الأخيرة (السؤال والاختيار الخاطئ).
   - يعمل في صفحات المواد فقط، ويُحمَّل من profiles.js. لا يغيّر منطق الدروس ولا مفاتيحها: يراقب فقط الأزرار التي تأخذ الصنف ok أو bad بعد ضغط الطالب.
   - المفتاح ضمن مفاتيح الطالب (PER) فيُحفظ لكل طالب ويُزامَن مع حساب العائلة عبر sync.js كباقي التقدّم.
   - الحجم محدود (آخر ٤٠ خطأ لكل مادة، ٦٠ درسًا، ٦٠ يومًا) حتى لا يكبر التخزين. */
(function(){
'use strict';
if(window.BUSTAN_REPORT)return;
const KEY='bustan_report_v1',LS=window.localStorage;
const m=location.pathname.match(/\/(g\d+)\/([a-z]+)\//);if(!m)return;
const subj=m[1]+'-'+m[2];
const clip=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n||120);
const day=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function load(){let d=null;try{d=JSON.parse(LS.getItem(KEY))}catch(e){}if(!d||typeof d!=='object'||d.v!==1)d={v:1,subj:{}};if(!d.subj||typeof d.subj!=='object')d.subj={};return d}
// العدّادات (الوقت والإجابات) تُسجَّل معها حصّة هذا الجهاز (profiles.js counted)، فتُجمع إجابات الجهازين عند المزامنة ولا يغلب أحدهما الآخر.
const tally=(before,after)=>{const P=window.PROFILES;return P&&P.counted?P.counted(KEY,before,before,after):after};
function edit(fn){try{const before=LS.getItem(KEY),d=load(),s=d.subj[subj]||(d.subj[subj]={ms:0,n:0,ok:0,days:{},lessons:{},wrong:[]});fn(s);trim(s);d.t=Date.now();LS.setItem(KEY,tally(before,JSON.stringify(d)))}catch(e){}}
function trim(s){
 const ks=Object.keys(s.days);if(ks.length>60)ks.sort().slice(0,ks.length-60).forEach(k=>delete s.days[k]);
 const ls=Object.entries(s.lessons);if(ls.length>60)ls.sort((a,b)=>(a[1].last||0)-(b[1].last||0)).slice(0,ls.length-60).forEach(([k])=>delete s.lessons[k]);
 if(s.dn){const ds=Object.keys(s.dn);if(ds.length>60)ds.sort().slice(0,ds.length-60).forEach(k=>delete s.dn[k])}
 if(s.wrong.length>40)s.wrong=s.wrong.slice(-40);
}
// اسم الدرس الظاهر الآن: أول عنوان مرئي داخل التطبيق.
// عنوان الصفحة أو اسم المادة ليس اسم درس؛ نتذكّر آخر درس ظهر في هذه الصفحة بدلًا منه.
let lastLesson='';
function pageTitle(t){const d=document.title||'',subj=d.split(/\s+[—–-]\s+/)[0];return /بستان/.test(t)||t===clip(d,60)||(subj&&t.startsWith(subj+' —'))||t===subj}
function lesson(){
 const hs=document.querySelectorAll('[data-lesson-title],.lesson-title,.lesson h2,#app h1,#app h2,main h1,main h2,h1,h2');
 for(const h of hs){if(h.closest('#bustan-banner,#bustan-trial,#bustan-locked,dialog'))continue;const r=h.getBoundingClientRect();if(r.width&&r.height){const t=clip(h.getAttribute('data-lesson-title')||h.textContent,60);if(t&&(h.hasAttribute('data-lesson-title')||!pageTitle(t)))return lastLesson=t}}
 return lastLesson||'عام';
}
// نص السؤال: أقرب عنصر سؤال حول الزر، وإلا أول سطر نصي في الحاوية دون الأزرار.
function question(btn){
 let el=btn.parentElement;
 for(let i=0;el&&i<6;i++,el=el.parentElement){
  const q=el.querySelector('.q,.qtext,.question,.prompt,.stem,.ask,.q-text,.task-q,[data-q]');
  if(q&&!q.contains(btn)){const t=clip(q.textContent);if(t)return t}
 }
 el=btn.closest('section,article,.card,.task,.step')||btn.parentElement&&btn.parentElement.parentElement;
 if(el){const c=el.cloneNode(true);c.querySelectorAll('button,script,style,svg').forEach(x=>x.remove());const t=clip(c.textContent);if(t)return t}
 return '';
}
const label=b=>clip(b.getAttribute('aria-label')||b.textContent,80);
// الوقت: يُحسب كل ١٥ ثانية ما دامت الصفحة ظاهرة وتفاعل الطالب خلال آخر دقيقتين.
let lastAct=Date.now(),tick=Date.now();
['pointerdown','keydown','touchstart','scroll'].forEach(e=>addEventListener(e,()=>{lastAct=Date.now()},{passive:true,capture:true}));
function flush(){
 const now=Date.now(),dt=Math.min(now-tick,30000);tick=now;
 if(document.visibilityState!=='visible'||now-lastAct>120000||dt<1000)return;
 const l=lesson(),d=day();
 edit(s=>{s.ms+=dt;s.days[d]=(s.days[d]||0)+dt;const x=s.lessons[l]||(s.lessons[l]={ms:0,n:0,ok:0});x.ms+=dt;x.last=now});
}
setInterval(flush,15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();else tick=Date.now()});
addEventListener('pagehide',flush);
// الإجابات: الزر الذي ضغطه الطالب ثم أخذ الصنف ok (صحيح) أو bad (خطأ) خلال ثانيتين.
let pressed=null,pressedAt=0;const seen=new WeakSet();
// زر «تحقّق/متابعة» (اختر ثم تحقّق): لا يصير هو المضغوط؛ الاختيار السابق يبقى، ويُمدَّد وقته حتى يأخذ الصنف ok أو bad.
const isCheck=b=>b.id==='chk'||b.id==='check'||!!(b.closest&&b.closest('.checkbar,.check-bar,.actions-check'))||/^\s*(تحقّق|تحقق|تأكّد)\s*$/.test(b.textContent||'');
addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,[role=button]');if(!b)return;if(isCheck(b)){if(pressed)pressedAt=Date.now();return}pressed=b;pressedAt=Date.now()},true);
// يخبر answers.js بكل إجابة، ومنها المحاولة الأولى الخاطئة في اختبارات «فكّر مرة أخرى» (الصنف tried) التي لا تدخل عدّادات هذا السجلّ.
const told=new WeakSet();
function tell(b,ok,o){if(told.has(b))return;told.add(b);try{dispatchEvent(new CustomEvent('bustan:answer',{detail:{ok,l:o.l||lesson(),q:o.q||'',seen:o.q?'':question(b),a:o.a||label(b),c:o.c||''}}))}catch(e){}}
// o (اختياري): {l: الدرس, q: السؤال, c: الإجابة الصحيحة} لمحرّكات تمرّر بياناتها مباشرة (مثل محرّك الصفين ١ و٢).
function record(b,ok,o){
 o=o||{};if(seen.has(b))return;seen.add(b);tell(b,ok,o);
 const l=o.l?clip(o.l,60):lesson(),q=o.q?clip(o.q):question(b),a=o.a?clip(o.a,80):label(b),now=Date.now();
 const d=day();edit(s=>{s.n++;if(ok)s.ok++;const dn=s.dn||(s.dn={}),y=dn[d]||(dn[d]=[0,0]);y[0]++;if(ok)y[1]++;const x=s.lessons[l]||(s.lessons[l]={ms:0,n:0,ok:0});x.n++;if(ok)x.ok++;x.last=now;
  if(!ok){const w={l,q,a,t:now};if(o.c)w.c=clip(o.c,80);s.wrong.push(w)}});
 // لعبة المطابقة (g3): البطاقات التي عليها ok أزواج سبق حلّها، وليست جواب هذه البطاقة.
 if(!ok&&!o.c&&!(b.closest&&b.closest('.g3-match')))setTimeout(()=>{// الإجابة الصحيحة إن أظهرها التطبيق بعد الخطأ
  const box=b.parentElement,good=box&&[...box.querySelectorAll('.ok')].find(x=>x!==b);if(!good)return;
  edit(s=>{const w=s.wrong[s.wrong.length-1];if(w&&w.t===now)w.c=label(good)})},600);
}
new MutationObserver(list=>{
 for(const r of list){const b=r.target;if(b!==pressed||Date.now()-pressedAt>2000)continue;
  if(b.classList.contains('ok'))record(b,true);else if(b.classList.contains('bad'))record(b,false);
  else if(b.classList.contains('tried'))tell(b,false,{})}
}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['class']});
window.BUSTAN_REPORT={KEY,subject:subj,flush,record};
})();
