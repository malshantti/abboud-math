// محرّك الصفّ الثالث: نسخة من محرّك الصفّين السادس والثامن مع تسجيل الإجابات في تقرير الأهل عبر logAnswer.
(function(){
'use strict';
const C=window.CFG;const K=C.key;
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const DIG='٠١٢٣٤٥٦٧٨٩';const ar=n=>String(n).replace(/(\d)\.(\d)/g,'$1,$2').replace(/[0-9]/g,d=>DIG[d]);
const rnd=n=>Math.floor(Math.random()*n),pick=a=>a[rnd(a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
// أيقونات مرسومة بخطّ موحّد
const P={home:'<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',lab:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9"/>',
book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-7 8-7s7 2.5 8 7"/>',chart:'<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',heart:'<path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',flame:'<path d="M12 21c-4 0-6.5-2.6-6.5-6 0-4 3.5-5.5 4-10 3 2 6.5 5.5 6.5 10.3 1-.8 1.5-2 1.5-3.3 1.2 1.3 1.5 3 1.5 4C19 18.4 16 21 12 21z"/>',
check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',lock:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',speaker:'<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
pen:'<path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3"/>',leaf:'<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19c4-4 7-7 10-11"/>',feather:'<path d="M20 4C10 4 6 10 5 19M20 4c0 8-5 13-13 13M9 15l6-6"/>',atom:'<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(-60 12 12)"/>',
flask:'<path d="M9 3h6M10 3v5L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V3"/>',trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4c0 3 2 5 4 5M16 6h4c0 3-2 5-4 5M12 13v4M8 21h8M9 17h6"/>',bolt:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',quill:'<path d="M4 20c4-1 6-3 8-6M20 4c-6 0-11 4-12 10 5 0 9-3 12-10zM10 14l-2-2"/>',puzzle:'<path d="M5 8h4V6a2 2 0 0 1 4 0v2h4v4h-2a2 2 0 0 0 0 4h2v4H5v-4h2a2 2 0 0 0 0-4H5z"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',moon:'<path d="M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z"/>',swap:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>',door:'<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>',
users:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5M16 7h5M19 4l2 3-2 3"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',play:'<path d="M8 5v14l11-7z"/>',arrow:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
grid:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',cell:'<ellipse cx="12" cy="12" rx="9" ry="7"/><circle cx="13" cy="11" r="2.8"/><path d="M6 14h2M15 16h2"/>',
wave:'<path d="M2 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0"/>',magnet:'<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'};
const ic=(n,cls)=>'<svg class="'+(cls||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(P[n]||P.star)+'</svg>';
// الحالة
const blank=()=>({xp:0,streak:0,last:'',hearts:5,hday:'',done:{},seen:{},ach:[],days:{},log:[],qs:0,ok:0});
const storedProgress=()=>window.PROFILES&&PROFILES.readProgress?PROFILES.readProgress(K):localStorage.getItem(K);
let S;try{S=Object.assign(blank(),JSON.parse(storedProgress()||'{}'))}catch(e){S=blank()}
// حلقة التعلّم (loop.js): تضيف حقولًا اختياريّة فقط (ll، rv، علامات ms: في seen) ولا تغيّر done ولا log؛ تُحفظ مع أوّل حفظ عاديّ.
const LP=window.G3LOOP||null;if(LP)S=Object.assign(blank(),LP.normalize(S,Date.now()));
const writeProgress=window.PROFILES&&PROFILES.writer?PROFILES.writer(K):v=>{try{localStorage.setItem(K,v);return true}catch(e){return false}};
const save=()=>writeProgress(JSON.stringify(S));
if(S.hday!==today()){S.hearts=5;S.hday=today();save()}
function addXP(n){n=window.BK_XP?window.BK_XP(n):n;S.xp+=n;const t=today();S.days[t]=(S.days[t]||0)+n;
 if(S.last!==t){const y=new Date(Date.now()-864e5);const ys=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();S.streak=S.last===ys?S.streak+1:1;S.last=t}save();hdr()}
const LV=['بذرة','برعم','شتلة','غصن','شجيرة','شجرة','زيتونة','بستان'];
const lvl=()=>{let l=1,need=100,x=S.xp;while(x>=need&&l<99){x-=need;l++;need=Math.round(need*1.25)}return{l,x,need}};
// القلوب لم تعد تتغيّر (ll3)، فعدّادها مخفيّ في الرأس (والقيمة المحفوظة S.hearts تبقى كما هي).
// الصفر العربي يشبه النقطة: نكتبه كلمة في العدّادات.
const zr=n=>n?ar(n):'صفر';
function hdr(){const L=lvl();$('#hstreak').textContent=zr(S.streak);$('#hpts').textContent=zr(S.xp);const hh=$('#hhearts');if(hh){const pill=hh.closest('.pill');if(pill)pill.hidden=true}
 $('#hlvl').textContent=ar(L.l);$('#hlvlname').textContent=LV[Math.min(LV.length-1,Math.floor((L.l-1)/2))];$('#hxp').style.width=Math.round(L.x/L.need*100)+'%';$('#hxp').setAttribute('role','progressbar');$('#hxp').setAttribute('aria-valuemin','0');$('#hxp').setAttribute('aria-valuemax','100');$('#hxp').setAttribute('aria-valuenow',String(Math.round(L.x/L.need*100)));$('#hxpt').textContent=(L.x?ar(L.x):'صفر')+' / '+ar(L.need)}
// الصوت: ملفات مسجّلة فقط، ولا قراءة آلية (T20). إن تعذّر الملفّ يبقى النصّ وحده ويُقال ذلك بوضوح.
const AUD=window.AR_AUDIO||{};let cur=null;
function say(id){return C.audio&&AUD[id]?'<button class="say" data-say="'+esc(id)+'" aria-label="استمع">'+ic('speaker')+'</button>':''}
function sayUnavailable(btn){btn.classList.remove('playing');btn.disabled=true;btn.classList.add('failed');btn.setAttribute('aria-label','الصوت غير متاح الآن');let n=btn.parentElement&&btn.parentElement.querySelector('.say-err');if(!n){n=document.createElement('span');n.className='say-err';n.setAttribute('role','status');btn.insertAdjacentElement('afterend',n)}n.textContent='الصوت غير متاح الآن'}
document.addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(!b||b.disabled)return;const id=b.dataset.say;
 if(cur){cur.pause();$$('.say.playing').forEach(x=>x.classList.remove('playing'))}
 const a=new Audio('audio/'+AUD[id]);cur=a;b.classList.add('playing');
 // إيقاف مقطع بنقر زرّ آخر أو بالانتقال ليس عطلًا: لا يُعطَّل الزرّ إلا إن تعذّر الملفّ نفسه
 const fail=()=>{if(cur===a)sayUnavailable(b);else b.classList.remove('playing')};
 a.onended=()=>b.classList.remove('playing');a.onerror=fail;
 a.play().catch(err=>{if(err&&err.name==='AbortError')b.classList.remove('playing');else fail()})});
// أرقام عربية مشرقية في كلّ النصوص إلا ما وُسم ltr
function digits(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest('.ltr,[dir=ltr],script,style,input,textarea')?2:/[0-9]/.test(n.nodeValue)?1:2});const ns=[];while(w.nextNode())ns.push(w.currentNode);ns.forEach(n=>n.nodeValue=ar(n.nodeValue))}
function toast(t){const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.setAttribute('aria-live','polite');d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2200)}
const R={};let curRoute='';
function render(){if(window.APP&&window.APP.stopSim)window.APP.stopSim();if(cur){cur.pause();cur=null}const h=location.hash.replace(/^#\/?/,'')||'home';const [r,...a]=h.split('/');curRoute=r;if(r!=='report')reportOk=false;
 const app=$('#app');const f=R[r]||R.home;let html=f(...a.map(decodeURIComponent));if(f===R.home&&typeof html==='string')html+=nextGoal();
 if(html!=null){app.innerHTML='<div class="page">'+html+'</div>'}
 const t={home:'home',u:'home',s:'home',test:'home',place:'home',basics:'basics',b:'basics',play:'play',adv:'play',lab:'lab',l:'lab',ach:'ach',report:'report',quiz:''}[r];
 $$('.tabs a[data-t]').forEach(x=>x.classList.toggle('on',x.dataset.t===t));
 $('#page-label').textContent=({home:'رحلتي',basics:'الأساسيات',play:'المغامرات',lab:'المختبر',ach:'إنجازاتي',report:'تقرير التعلّم'})[t]||'';
 try{app.querySelectorAll('details a[href]:not([aria-label])').forEach(x=>{const t=x.textContent.replace(/\s+/g,' ').trim();if(t)x.setAttribute('aria-label',t)});}catch(e){}digits(app);if(R['after_'+r])R['after_'+r](...a.map(decodeURIComponent));digits(app);if(r!=='quiz')scrollTo(0,0);app.focus({preventScroll:true})}
addEventListener('hashchange',render);
// الاختبار (حلقة التعلّم ll3): الدرجة من المحاولة الأولى، والسؤال الخاطئ يعود مرّة واحدة في آخر الاختبار بترتيب خيارات جديد،
// ولمسة خلال ٣٥٠ ملّ ثانية من ظهور السؤال تُهمل. بعد الخطأ: الجواب، وشرحه (q.ex) إن وُجد، وزرّ يعرض خطوة الدرس التي تشرحه.
// القلوب لا تنقص بعد الآن: عدّاد يهبط بلا وظيفة عقاب لا يعلّم (C-pedagogy P1-4).
// meta.loop: lesson (اختبار الدرس) | spaced (جولة «نراجع») | mixed (اختبار الوحدة والمغامرات) | بلا (تحديد المستوى، الأساسيّات، إعادة الأخطاء).
let Q=null;
const LOOPS=['lesson','spaced','mixed'];
function quiz(qs,meta){if(!qs.length){toast('لا تتوافر أسئلة لهذا النشاط في الوحدة المختارة؛ اختر نشاطًا آخر.');return}meta=meta||{};
 Q={qs:qs.map((q,idx)=>{const o=q.o.map((t,i)=>({t,ok:i===q.a}));return Object.assign({},q,{oo:q.keep?o:shuffle(o),idx,back:false})}),i:0,meta,res:qs.map(()=>({first:null})),wrong:[],requeue:!!LP&&LOOPS.includes(meta.loop),shownAt:null};
 location.hash='#/quiz';if(curRoute==='quiz')render()}
const stepOf=q=>{try{return C.stepOf?C.stepOf(q):null}catch(e){return null}};
R.quiz=function(){if(!Q)return location.hash='#/home',null;const q=Q.qs[Q.i];const pc=Math.round(Q.i/Q.qs.length*100);
 return '<div class="qz"><div class="qbar"><button class="x" id="qx" aria-label="إنهاء">'+ic('x')+'</button><div class="track" role="progressbar" aria-label="التقدّم في الاختبار" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pc+'"><div class="fill" style="width:'+pc+'%"></div></div><span class="qcount" aria-label="السؤال '+ar(Q.i+1)+' من '+ar(Q.qs.length)+'">'+ar(Q.i+1)+' / '+ar(Q.qs.length)+'</span></div>'+
 '<section class="card qstep" id="qstep" hidden aria-labelledby="qsteph"></section>'+
 (q.back?'<div class="qback">'+ic('swap')+' سؤال نعود إليه</div>':'')+
 (q.pre?'<div class="mut small">'+q.pre+'</div>':'')+'<div class="qq" id="qq">'+q.q+(q.say?' '+say(q.say):'')+'</div>'+(q.img?'<figure class="book"><img src="'+q.img+'" alt="" loading="lazy"></figure>':'')+
 '<div class="opts" role="group" aria-labelledby="qq">'+q.oo.map((o,i)=>'<button class="opt'+(q.arOpt?' ar':'')+'" data-i="'+i+'">'+(q.html?o.t:esc(o.t))+'</button>').join('')+'</div>'+
 '<div class="chk"><button class="btn big" id="qchk" disabled>تحقّق</button></div></div><div class="fb" id="fb" aria-live="polite"><div class="in"><div class="fbtxt"><b id="fbt"></b><div id="fbx" class="small"></div></div><button class="btn" id="qnext">متابعة</button></div></div>'};
const settled=()=>!LP||LP.settled(Q&&Q.shownAt,Date.now());
// زرّ «اقرأ الشرح مرّة أخرى»: يفتح خطوة الدرس التي تشرح السؤال فوق السؤال نفسه، دون مغادرة الاختبار، ويغلقها بلمسة أخرى.
function showStep(q,btn){const box=$('#qstep'),st=stepOf(q);if(!box||!st)return;const open=box.hidden;
 if(open){box.innerHTML='<h3 id="qsteph" tabindex="-1">'+ic('book')+' '+esc(st.h)+(st.say?' '+say(st.say):'')+'</h3><div class="g3-step qstep-b">'+st.b+'</div>';box.hidden=false;digits(box);
  try{const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;box.scrollIntoView({behavior:calm?'auto':'smooth',block:'start'})}catch(e){}const h=$('#qsteph');if(h)h.focus({preventScroll:true})}
 else{box.hidden=true;box.innerHTML='';btn.focus()}
 btn.setAttribute('aria-expanded',String(open));const t=btn.querySelector('span');if(t)t.textContent=open?'أخفِ الشرح':'اقرأ الشرح مرّة أخرى'}
R.after_quiz=function(){if(!Q)return;let sel=-1;const q=Q.qs[Q.i];Q.shownAt=Date.now();
 $$('.opt').forEach(b=>b.onclick=()=>{if($('#fb').classList.contains('show')||b.disabled||!settled())return;$$('.opt').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');sel=+b.dataset.i;$('#qchk').disabled=false});
 $('#qx').onclick=()=>{const go=()=>{Q=null;history.back()};if(window.BUSTAN_QUIT&&(Q.i>0||$('#fb').classList.contains('show')))BUSTAN_QUIT.ask({opener:$('#qx'),onLeave:go});else go()};
 $('#qchk').onclick=()=>{if(sel<0||$('#fb').classList.contains('show')||!settled())return;const ok=q.oo[sel].ok;
  const v=LP?LP.answer({items:Q.qs,pos:Q.i,res:Q.res,shownAt:Q.shownAt,requeue:Q.requeue},ok,Date.now()):{event:ok?'good':'miss',praise:ok,requeued:false};if(!v)return;
  if(!LP)Q.res[q.idx].first=ok;
  if(v.requeued){const c=Q.qs[Q.qs.length-1];c.oo=q.keep?q.oo.slice():LP.reorder(q.oo)}
  logAnswer($('.opt[data-i="'+sel+'"]'),ok,q);S.qs++;if(ok)S.ok++;if(!ok&&!Q.wrong.some(w=>w.idx===q.idx))Q.wrong.push(q);save();hdr();
  $$('.opt').forEach((b,i)=>{b.disabled=true;if(q.oo[i].ok)b.classList.add('ok');else if(i===sel)b.classList.add('bad')});
  const good=q.oo.find(o=>o.ok),gt=q.html?good.t:esc(good.t),fb=$('#fb');fb.className='fb show '+(ok?'ok':'bad');$('.qz').classList.add('fbopen');
  // المديح للإجابة الصحيحة من أوّل مرّة فقط؛ السؤال العائد يُقال عنه «صحيح» بلا مديح.
  $('#fbt').innerHTML=v.event==='good'?pick(['أحسنت!','إجابة صحيحة','رائع، تابع']):v.event==='recovered'?'صحيح، تذكّرتها هذه المرّة.':'الإجابة الصحيحة: '+gt;
  let x=q.ex?'<p class="fbex">'+esc(q.ex)+'</p>':'';if(v.requeued)x+='<p class="fbnote">سيعود هذا السؤال بعد قليل.</p>';
  const st=!ok&&stepOf(q);if(st)x+='<p class="fbstepw"><button type="button" class="fbstep" id="qstepb" aria-expanded="false" aria-controls="qstep">'+ic('book')+'<span>اقرأ الشرح مرّة أخرى</span></button> <span class="fbfrom">'+esc(st.h)+'</span></p>';
  $('#fbx').innerHTML=x;digits(fb);const sb=$('#qstepb');if(sb)sb.onclick=()=>showStep(q,sb);
  $('#qnext').className='btn '+(ok?'ok':'bad');$('#qchk').disabled=true;Q.fbAt=Date.now();$('#qnext').focus()};
 // «متابعة» تظهر تحت الإصبع بعد «تحقّق»، فلمسة خلال ٣٥٠ ملّ ثانية من ظهور التصحيح تُهمل (لمسة مزدوجة لا تتخطّى الشرح؛ R9 P2-3).
 $('#qnext').onclick=()=>{if(!$('#fb').classList.contains('show')||LP&&!LP.settled(Q.fbAt,Date.now()))return;Q.i++;if(Q.i>=Q.qs.length)return finish();render()}};
// يسجّل الإجابة في تقرير الأهل (report-log.js). الاسم logAnswer وليس report حتى لا يتعارض مع دالّة عامّة.
function logAnswer(b,ok,q){try{const RL=window.BUSTAN_REPORT;if(!RL||!RL.record||!b)return;const txt=x=>String(x==null?'':x).replace(/<[^>]*>/g,' ');const good=q.oo.find(o=>o.ok);RL.record(b,ok,{l:txt((Q.meta&&Q.meta.title)||''),q:txt(q.q),c:ok?'':txt(good&&good.t)})}catch(e){}}
// نهاية الاختبار: LP.plan يقرّر كلّ شيء (الدرجة من المحاولة الأولى، أفضل نتيجة، الإتقان، «نراجع»، النقاط)، وهنا العرض فقط.
// النقاط: ١٠ لكلّ إجابة صحيحة من أوّل مرّة، و٢٠ مرّة واحدة حين يُتقن الدرس أوّل مرّة (لا مكافأة للتخمين ولا للسؤال العائد).
function finish(){const m=Q.meta||{},now=Date.now(),originals=Q.qs.filter(x=>!x.back);
 const r=LP?LP.plan(S,{mode:m.loop||'none',key:m.key||null,record:!!m.key&&!m.review,items:Q.qs,res:Q.res,now}):(()=>{const ok=originals.filter(x=>Q.res[x.idx].first).length,pc=Math.round(ok/originals.length*100),next=Object.assign({},S);if(m.key&&!m.review){next.done=Object.assign({},S.done);next.done[m.key]=Math.max(S.done[m.key]||0,pc)}return{next,pc,firstOk:ok,xp:ok*10,nowMastered:pc>=70,wasMastered:false,newly:false,changed:{}}})();
 for(const k of Object.keys(r.next))S[k]=r.next[k];if(!('rv' in r.next))delete S.rv;
 // lp:1 يَسِم ما تكتبه هذه الحلقة في السجلّ، فما لم يُوسَم كتبته النسخة القديمة (إتقان ٧٠٪ يبقى؛ loop.js legacyKeys).
 const pc=r.pc,xp=r.xp,log={t:now,k:m.key||'',n:m.title||'',pc};if(m.review)log.review=true;if(LP)log.lp=1;S.log.push(log);if(S.log.length>200)S.log.shift();addXP(xp);checkAch();
  try{if(m.key&&!m.review)dispatchEvent(new CustomEvent('bustan:learn',{detail:{type:'quiz_result',subject:'g'+C.grade+'-'+C.subject,lesson:m.key,score:pc}}))}catch(e){}// سجلّ المتعلّم (journal.js)
 const wrong=Q.wrong;window.__g3wrong=wrong;Q=null;const names=m.names||{},days=e=>LP&&e?LP.daysLabel(LP.daysUntil(e.due,now)):'';
 const recorded=!!m.key&&!m.review,lesson=m.loop==='lesson',good=recorded?r.nowMastered&&pc>=80:pc>=80;
 let note='';
 if(m.loop==='spaced')note='<ul class="rvres">'+Object.keys(r.changed).map(id=>{const e=r.changed[id];return '<li><b>'+esc(names[id]||id)+'</b>: '+(e?(e.box===0?'نعود إليه ':'نراجعه ')+days(e)+'.':'أتقنت مراجعته.')+'</li>'}).join('')+'</ul>';
 else if(recorded){const what=lesson?'هذا الدرس':'هذا الاختبار';
  if(pc>=80)note='<p class="endnote">أتقنت '+what+(r.newly?'، ولك ٢٠ نقطة للإتقان':'')+'.</p>';
  else if(r.wasMastered)note='<p class="endnote">لم تصل إلى ٨٠٪ هذه المرّة، ويبقى '+what+' متقنًا من قبل.</p>';
  else note='<p class="endnote">يُتقَن '+what+' حين تكون ٨٠٪ من الإجابات أو أكثر صحيحة من المحاولة الأولى.</p>';
  const e=lesson&&r.changed[m.key];if(e)note+='<p class="mut">يعود في «نراجع» '+days(e)+'.</p>'}
 else if(m.review)note='<p class="mut">هذا تدريب لتصحيح الأخطاء، ولا يغيّر نتيجة إتقان الدرس أو النشاط.</p>';
 const head=m.loop==='spaced'?'أنهيت المراجعة':pc>=90?'ممتاز!':good?'عمل جيّد':'نتعلّم من الخطأ';
 $('#app').innerHTML='<div class="page qz end card"><img src="../shared/img/'+(pc>=80?'zaytoun-celebrate':'zaytoun-encourage')+'.webp" alt=""><h2 id="endh" tabindex="-1">'+head+'</h2><div class="statrow"><div><div class="big-n">'+pc+'٪</div>من المحاولة الأولى</div><div><div class="big-n">+'+xp+'</div>نقاط</div></div>'+note+
 (wrong.length?'<div class="card" style="text-align:right"><b>راجع هذه:</b><ul>'+wrong.map(q=>'<li>'+q.q.replace(/<[^>]+>/g,'')+' — <b>'+(q.html?q.o[q.a]:esc(q.o[q.a]))+'</b></li>').join('')+'</ul></div>':'')+
 '<div class="row" style="justify-content:center;margin-top:12px">'+(wrong.length?'<button class="btn acc" id="again">أعِد الأخطاء</button>':'')+'<a class="btn" href="'+(m.back||'#/home')+'">متابعة</a></div></div>';digits($('#app'));
 const eh=$('#endh');if(eh)eh.focus();
 const ag=$('#again');if(ag)ag.onclick=()=>quiz(wrong.map(q=>({q:q.q,o:q.o,a:q.a,ex:q.ex,html:q.html,keep:q.keep,arOpt:q.arOpt,pre:q.pre,img:q.img,say:q.say,from:q.from,st:q.st,sl:q.sl})),Object.assign({},m,{review:true,loop:null}))}
// نتائج الأنشطة تبقى محفوظة، ويُقاس إتقان المنهاج من أقسامه وحدها.
// أقسام المنهاج: متقن عند ٨٠٪ من المحاولة الأولى، وما أُتقن بالقاعدة القديمة (٧٠٪) يبقى متقنًا. الأنشطة الإضافيّة تبقى بقاعدة ٧٠٪.
function isMastered(d,k){return LP?LP.mastered(d,k):((d&&d.done)||{})[k]>=70}
function mastery(done,src){src=src||(done===S.done?S:{done});const keys=new Set(C.sections().map(i=>i.key));return{total:keys.size,lessons:[...keys].filter(k=>isMastered(src,k)).length,extra:Object.keys(done||{}).filter(k=>!keys.has(k)&&done[k]>=70).length}}
const mastered=k=>isMastered(S,k);
// الإنجازات
function nextGoal(){try{const got=new Set(S.ach||[]);const n=ACH.find(a=>!got.has(a[0])&&!a[3]());const st=S.streak||0;const today=S.last===(d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate())(new Date());
const msg=st>0?(today?'أحسنت! سلسلتك '+st+' يوم — عُد غداً لتكبر.':'سلسلتك '+st+' يوم — تمرين واحد اليوم يحافظ عليها.'):'ابدأ سلسلتك اليوم بتمرين واحد.';
return '<a class="ng-card" href="#/ach" style="display:block;margin:14px 0;padding:14px 16px;border-radius:16px;background:var(--card,#fff);border:2px solid var(--line,#e5e7eb);color:inherit;text-decoration:none;min-height:44px"><b style="display:block;font-size:16px">هدفك التالي'+(n?': '+n[1]:'')+'</b><span style="font-size:15px">'+(n?n[2]+' · ':'')+msg+'</span></a>'}catch(e){return''}}
const ACH=[['first','أوّل خطوة','أنهِ أوّل تمرين',()=>S.log.length>0,'leaf'],['x100','مئة نقطة','اجمع ١٠٠ نقطة',()=>S.xp>=100,'star'],['x1000','ألف نقطة','اجمع ١٠٠٠ نقطة',()=>S.xp>=1000,'trophy'],['st3','ثلاثة أيّام','واظب ٣ أيّام',()=>S.streak>=3,'flame'],['st7','أسبوع كامل','واظب ٧ أيّام',()=>S.streak>=7,'flame'],['p100','علامة كاملة','أنهِ تمرينًا دون خطأ',()=>S.log.some(l=>l.pc===100),'target'],['u5','خمس محطّات','أتقن ٥ أقسام',()=>mastery(S.done).lessons>=5,'book'],['u20','عشرون محطّة','أتقن ٢٠ قسمًا',()=>mastery(S.done).lessons>=20,'book'],['lab','مجرّب','جرّب ٣ أنشطة في المختبر',()=>Object.keys(S.seen).filter(k=>k.startsWith('lab:')).length>=3,'lab'],['q200','مثابر','أجب عن ٢٠٠ سؤال',()=>S.qs>=200,'bolt']];
function checkAch(){ACH.forEach(a=>{if(!S.ach.includes(a[0])&&a[3]()){S.ach.push(a[0]);toast('إنجاز جديد: '+a[1])}});save()}
// سلّم المستويات (مشترك بين المواد؛ الأنماط في shell.css)
const bkAr=ar,BKO=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'];
const bkOrd=i=>'المستوى '+(BKO[i-1]||bkAr(i));
const bkLock='<svg class="bk-lock" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.2" fill="none"/></svg>';
function bkLadder(o){/* o:{names,cur(1-based),img(i)->src,pct,left,sub} */const n=o.names.length,c=Math.min(o.cur,n);
 return '<section class="card bk-lad" aria-labelledby="bk-lad-t"><div class="bk-lad-head"><img src="'+o.img(c)+'" alt="" width="76" height="76"><div class="bk-lad-now"><small>مستواك الحالي</small><h2 id="bk-lad-t">'+o.names[c-1]+'</h2><p>'+(o.sub||bkOrd(c))+'</p>'+(c<n||o.pct<100?'<div class="bk-lad-bar" role="progressbar" aria-label="التقدّم نحو المستوى التالي" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(o.pct)+'"><i style="width:'+Math.max(2,Math.min(100,o.pct))+'%"></i></div><p class="bk-lad-left">'+o.left+'</p>':'<p class="bk-lad-left">بلغت أعلى مستوى في السلّم</p>')+'</div></div>'+
 '<h3 class="bk-lad-title">سلّم المستويات</h3><ol class="bk-lad-list">'+o.names.map((nm,i)=>{const k=i+1,st=k<c?'done':k===c?'cur':'lock';return '<li class="'+st+'"'+(st==='cur'?' aria-current="step"':'')+'><span class="bk-lad-img"><img src="'+o.img(k)+'" alt="" width="52" height="52" loading="lazy">'+(st==='lock'?bkLock:'')+'</span><b>'+nm+'</b><small>'+bkOrd(k)+'</small></li>'}).join('')+'</ol></section>'}
function bkLadderScroll(){const l=document.querySelector('.bk-lad-list .cur');if(l&&l.parentNode.scrollWidth>l.parentNode.clientWidth)l.parentNode.scrollLeft=0,l.scrollIntoView({block:'nearest',inline:'center'})}
R.ach=()=>{const L=lvl(),r=Math.min(LV.length,1+Math.floor((L.l-1)/2)),got=ACH.filter(a=>S.ach.includes(a[0])).length;
 setTimeout(bkLadderScroll,0);
 return '<h2 class="bk-page-h">إنجازاتي</h2>'+bkLadder({names:LV,cur:r,img:k=>'../shared/img/rank-'+k+'.webp',pct:Math.round(L.x/L.need*100),left:ar(L.need-L.x)+' نقطة للوصول إلى المستوى '+ar(L.l+1),sub:'المستوى '+ar(L.l)+' · '+(S.xp?ar(S.xp):'صفر')+' نقطة',rung:k=>k===LV.length?'من المستوى '+ar(2*k-1):'المستويان '+ar(2*k-1)+' و'+ar(2*k)})+
 '<div class="bk-stats"><div><b>'+zr(S.xp)+'</b><small>مجموع النقاط</small></div><div><b>'+zr(S.streak)+'</b><small>يوم متتالٍ</small></div><div><b>'+zr(S.qs)+'</b><small>سؤالًا أُجيب عنه</small></div><div><b>'+zr(got)+'</b><small>إنجاز</small></div></div>'+
 '<div class="bk-sec-h"><h2>الإنجازات</h2><span>'+(got?ar(got):'صفر')+' من '+ar(ACH.length)+'</span></div><div class="ach">'+ACH.map(a=>{const ok=S.ach.includes(a[0]);return '<div class="'+(ok?'on':'lock')+'">'+ic(a[4])+(ok?'':bkLock)+'<b style="display:block">'+a[1]+'</b><small class="mut">'+a[2]+'</small></div>'}).join('')+'</div>'};
// تقرير الأهل
// يُفتح التقرير بالرقم السري للأهل نفسه المستخدم في الصفّين السادس والثامن (bustan_parent، من ٤ إلى ٦ أرقام)،
// ويُقفل من جديد عند مغادرة صفحة التقرير. قفل خفيف على هذا الجهاز وليس حماية أمنية.
let reportOk=false;
const latinPin=v=>String(v||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim();
const pinField=(id,label)=>'<div class="field"><span>'+label+'</span><input type="password" id="'+id+'" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="'+label+'"></div>';
function reportGateHtml(needSetup){return '<h2>تقرير التعلّم</h2><p class="mut">هذا التقرير للأهل فقط.</p>'+(needSetup
?'<div class="card"><b>عيّن رقمًا سريًا للأهل</b><p class="mut">لم يُعيَّن رقم للأهل بعد على هذا الجهاز. اختر رقمًا من ٤ إلى ٦ أرقام واحفظه، فسيُطلب عند فتح التقرير وإعدادات الأهل.</p>'+pinField('pgSet1','الرقم السري للأهل')+pinField('pgSet2','أعد كتابة الرقم')+'<p class="msg" id="pgMsg" role="status"></p><div class="row"><button class="btn" id="pgSave">حفظ الرقم وعرض التقرير</button><a class="btn alt" href="#/home">رجوع</a></div></div>'
:'<div class="card"><b>أدخل الرقم السري للأهل</b>'+pinField('pgPin','الرقم السري للأهل')+'<p class="msg" id="pgMsg" role="status"></p><div class="row"><button class="btn" id="pgGo">عرض التقرير</button><a class="btn alt" href="#/home">رجوع</a></div></div>')}
function bindReportGate(){const P=window.PROFILES,msg=$('#pgMsg');const err=t=>{msg.className='msg err';msg.textContent=t};
const unlock=()=>{reportOk=true;render()};
const go=$('#pgGo');
if(go){const inp=$('#pgPin');const check=async()=>{const lk=P.lockedFor('parent');if(lk){err('محاولات كثيرة. انتظر '+ar(Math.ceil(lk/1000))+' ثانية.');return}
if(await P.checkParent(latinPin(inp.value)))unlock();
else{P.fail('parent');inp.value='';err(P.lockedFor('parent')?'محاولات كثيرة. انتظر ٣٠ ثانية ثم حاول.':'الرقم غير صحيح، حاول مرة أخرى.')}};
go.onclick=check;inp.onkeydown=e=>{if(e.key==='Enter')check()}}
const sv=$('#pgSave');
if(sv)sv.onclick=async()=>{const a=latinPin($('#pgSet1').value),b=latinPin($('#pgSet2').value);if(!/^[0-9]{4,6}$/.test(a)){err('اكتب من ٤ إلى ٦ أرقام.');return}if(a!==b){err('الرقمان غير متطابقين.');return}await P.setParent(a);unlock()};}
R.report=function(){const P=window.PROFILES;if(P&&!reportOk)return reportGateHtml(!P.hasParent());let name='';try{const s=JSON.parse(localStorage.getItem('bustan_session')||'null');const p=P&&P.list().find(x=>x.id===(s&&s.id));name=p?p.name:''}catch(e){}
 const d=(P&&(()=>{try{const s=JSON.parse(localStorage.getItem('bustan_session'));return P.dataOf(s.id,K)}catch(e){return null}})())||S;
 const items=C.sections(),counts=mastery(d.done,d);const days=[];for(let i=6;i>=0;i--){const t=new Date(Date.now()-i*864e5);const k=t.getFullYear()+'-'+(t.getMonth()+1)+'-'+t.getDate();days.push([t.toLocaleDateString('ar',{weekday:'short'}),(d.days||{})[k]||0])}
 const mx=Math.max(10,...days.map(x=>x[1]));const acc=d.qs?Math.round(d.ok/d.qs*100):0;
 const weak=items.filter(i=>d.done[i.key]!=null&&!isMastered(d,i.key));
 const now=Date.now(),due=LP?Object.keys(d.rv||{}).filter(k=>items.some(i=>i.key===k)).sort((a,b)=>d.rv[a].due-d.rv[b].due):[];
 return '<h2>تقرير التعلّم'+(name?' — '+esc(name):'')+'</h2><p class="mut">'+C.title+'. ملخّص للأهل من التقدّم المحفوظ على هذا الجهاز.</p>'+'<div class="card" id="parent-rec" style="border-inline-start:5px solid #1d5fa8"><b>توصية للأهل</b><p>'+(()=>{const nx=items.find(i=>d.done[i.key]==null);if(weak.length)return 'ننصح بمراجعة <a href="'+weak[0].href+'">'+esc(weak[0].name)+'</a> مع طفلكم، فنتيجته '+d.done[weak[0].key]+'٪.';if(!Object.keys(d.done||{}).length)return 'لم يبدأ طفلكم بعد. ابدؤوا معًا بأول درس'+(nx?': <a href="'+nx.href+'">'+esc(nx.name)+'</a>':'')+'.';if(!(d.streak>1))return 'عشر دقائق يوميًا تكفي للحفاظ على التقدّم'+(nx?'. الدرس التالي: <a href="'+nx.href+'">'+esc(nx.name)+'</a>':'')+'.';return 'أداء جيد، شجّعوا طفلكم على المتابعة'+(nx?' بالدرس التالي: <a href="'+nx.href+'">'+esc(nx.name)+'</a>':'')+'.'})()+'</p></div>'+
 '<div class="statrow"><div><div class="big-n">'+(d.xp||0)+'</div>نقاط</div><div><div class="big-n">'+(d.streak||0)+'</div>أيّام متتالية</div><div><div class="big-n">'+acc+'٪</div>دقّة الإجابات</div><div><div class="big-n">'+counts.lessons+'/'+counts.total+'</div>أقسام المنهاج المتقنة</div></div>'+
 '<div class="card"><b>الأنشطة الإضافية</b><p class="mut">'+(n=>{const m=n%100;return n===0?'لا أنشطة':n===1?'نشاط واحد':n===2?'نشاطان':(n>=100&&m<3)?n+' نشاط':(m>=3&&m<=10)?n+' أنشطة':n+' نشاطًا'})(counts.extra)+' بنتيجة ٧٠٪ فأكثر في الأساسيات واختبارات الوحدات والمختبر والمغامرات. تبقى نتائجها محفوظة، ولا تدخل في عدّ أقسام المنهاج.</p></div>'+
 '<div class="card"><b>نشاط آخر سبعة أيّام</b><div style="display:flex;gap:8px;align-items:flex-end;height:120px;margin-top:10px">'+days.map(x=>'<div style="flex:1;text-align:center"><div style="height:'+Math.round(x[1]/mx*90)+'px;background:var(--pri);border-radius:6px 6px 0 0"></div><small>'+x[0]+'</small></div>').join('')+'</div></div>'+
 (due.length?'<div class="card"><b>مواعيد «نراجع»</b><p class="mut small">ما لم يُتقَن أو أخطأ فيه طفلكم يعود في بطاقة «نراجع» بعد يوم، ثمّ ثلاثة أيّام، ثمّ سبعة.</p><ul>'+due.map(k=>{const i=items.find(x=>x.key===k);return '<li><a href="'+i.href+'">'+esc(i.name)+'</a>: '+LP.daysLabel(LP.daysUntil(d.rv[k].due,now))+'</li>'}).join('')+'</ul></div>':'')+
 (weak.length?'<div class="card"><b>يحتاج إلى مراجعة</b><ul>'+weak.map(i=>'<li><a href="'+i.href+'">'+esc(i.name)+'</a> ('+d.done[i.key]+'٪)</li>').join('')+'</ul></div>':'')+
 allStudents()+'<div class="card"><div class="table-scroll"><table class="rep"><tr><th>القسم</th><th>أفضل نتيجة</th></tr>'+items.map(i=>'<tr><td><a href="'+i.href+'">'+esc(i.name)+'</a>'+(isMastered(d,i.key)?' <span class="tag">متقن</span>':'')+'</td><td>'+(d.done[i.key]!=null?'<div class="bar" role="img" aria-label="'+d.done[i.key]+'٪"><i style="width:'+d.done[i.key]+'%"></i></div>':'<span class="mut small">لم يبدأ</span>')+'</td></tr>').join('')+'</table></div><p class="mut small">يُعدّ القسم متقنًا حين تكون ٨٠٪ من إجاباته أو أكثر صحيحة من المحاولة الأولى. ما أتقنه طفلكم بالقاعدة السابقة (٧٠٪) يبقى متقنًا.</p></div><div class="row"><button class="btn alt" onclick="print()">طباعة التقرير</button><button class="btn alt" id="csv">تنزيل CSV</button><button class="btn alt" id="share" hidden>مشاركة</button></div>'};
function stuRows(){const P=window.PROFILES;if(!P)return[];return P.list().map(p=>{const d=P.dataOf(p.id,K)||{};const m=mastery(d.done,d);const last=(d.log||[]).slice(-1)[0];return[p.name,d.xp||0,d.streak||0,d.qs?Math.round(d.ok/d.qs*100):0,m.lessons+'/'+m.total,m.extra,last?new Date(last.t).toLocaleDateString('ar'):'—']})}
function allStudents(){const rows=stuRows();if(rows.length<1)return '';return '<div class="card"><b>كلّ الطّلّاب على هذا الجهاز</b><div class="table-scroll"><table class="rep"><tr><th>الطّالب</th><th>النّقاط</th><th>أيّام متتالية</th><th>الدّقّة</th><th>أقسام المنهاج المتقنة</th><th>أنشطة إضافية بنتيجة ٧٠٪ فأكثر</th><th>آخر نشاط</th></tr>'+rows.map(r=>'<tr>'+r.map((x,i)=>'<td>'+esc(x)+(i===3?'٪':'')+'</td>').join('')+'</tr>').join('')+'</table></div></div>'}
function csvBlob(){const rows=[['الطالب','النقاط','أيام متتالية','الدقة %','أقسام المنهاج المتقنة','أنشطة إضافية بنتيجة ٧٠٪ فأكثر','آخر نشاط']].concat(stuRows());const txt='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\n');return new Blob([txt],{type:'text/csv'})}
R.after_report=function(){if($('#pgGo')||$('#pgSave')){bindReportGate();return}const name='report-'+C.ap+'.csv';$('#csv').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(csvBlob());a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 const f=new File([csvBlob()],name,{type:'text/csv'});if(navigator.canShare&&navigator.canShare({files:[f]})){const b=$('#share');b.hidden=false;b.onclick=()=>navigator.share({files:[f],title:C.title}).catch(()=>{})}};
// صورة من الكتاب
const fig=(src,pg,cap,eager)=>'<figure class="book"><img src="bookimg/'+src+'" alt="'+esc(cap||('صفحة '+pg+' من كتاب الطالب'))+'" loading="'+(eager?'eager':'lazy')+'" decoding="async"><figcaption>'+ic('book')+'من كتاب الطالب ص '+pg+(cap?' — '+esc(cap):'')+'</figcaption></figure>';
$('#theme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('abboud_theme',t)}catch(e){}};
$$('[data-ic]').forEach(e=>e.insertAdjacentHTML('afterbegin',ic(e.dataset.ic)));
window.APP={$,$$,esc,ar,rnd,pick,shuffle,ic,S,save,addXP,quiz,R,render,say,fig,toast,digits,checkAch,hdr,mastered,isMastered,mastery,lvl,LV,today};
addEventListener('DOMContentLoaded',()=>{hdr();render()});
})();
