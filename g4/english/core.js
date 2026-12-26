// محرّك مشترك لمواد العربية والعلوم (الصفّان السادس والثامن)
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
const writeProgress=window.PROFILES&&PROFILES.writer?PROFILES.writer(K):v=>{try{localStorage.setItem(K,v);return true}catch(e){return false}};
const save=()=>writeProgress(JSON.stringify(S));
if(S.hday!==today()){S.hearts=5;S.hday=today();save()}
function addXP(n){n=window.BK_XP?window.BK_XP(n):n;S.xp+=n;const t=today();S.days[t]=(S.days[t]||0)+n;
 if(S.last!==t){const y=new Date(Date.now()-864e5);const ys=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();S.streak=S.last===ys?S.streak+1:1;S.last=t}save();hdr()}
const LV=['بذرة','برعم','شتلة','غصن','شجيرة','شجرة','زيتونة','بستان'];
const lvl=()=>{let l=1,need=100,x=S.xp;while(x>=need&&l<99){x-=need;l++;need=Math.round(need*1.25)}return{l,x,need}};
function hdr(){const L=lvl();$('#hstreak').textContent=(S.streak?ar(S.streak):'صفر');$('#hpts').textContent=(S.xp?ar(S.xp):'صفر');$('#hhearts').textContent=(S.hearts?ar(S.hearts):'صفر');
 $('#hlvl').textContent=ar(L.l);$('#hlvlname').textContent=LV[Math.min(LV.length-1,Math.floor((L.l-1)/2))];$('#hxp').style.width=Math.round(L.x/L.need*100)+'%';$('#hxpt').textContent=(L.x?ar(L.x):'صفر')+' / '+ar(L.need)}
// الصوت: ملفات مسجّلة فقط، ولا قراءة آلية. إن غاب الملفّ يبقى النصّ وحده.
const AUD=window.AR_AUDIO||{};let cur=null;
function say(id){return C.audio&&AUD[id]?'<button class="say" data-say="'+esc(id)+'" aria-label="استمع">'+ic('speaker')+'</button>':''}
document.addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(!b)return;const id=b.dataset.say;
 if(cur){cur.pause();$$('.say.playing').forEach(x=>x.classList.remove('playing'))}
 const a=new Audio('audio/'+AUD[id]);cur=a;b.classList.add('playing');a.onended=a.onerror=()=>b.classList.remove('playing');a.play().catch(()=>b.classList.remove('playing'))});
// أرقام عربية مشرقية في كلّ النصوص إلا ما وُسم ltr
// النصّ الإنجليزيّ داخل صفحة عربيّة: يُعزل كلّ مقطع لاتينيّ في <bdi dir="ltr"> قبل تحويل الأرقام، فتبقى أرقامه لاتينيّة («Unit 10» لا «Unit ١٠») وتبقى علامات ترقيمه في مكانها.
const EN_RUN=/[A-Za-z][A-Za-z0-9٠-٩\s'’‘"“”.,!?;:()\[\]\/&%+=*×…_\-–—]*/g;
function isoEn(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>!n.parentElement||n.parentElement.closest('.ltr,[dir=ltr],script,style,input,textarea,select,option,title,svg')||!/[A-Za-z]/.test(n.nodeValue)?2:1});const ns=[];while(w.nextNode())ns.push(w.currentNode);
 ns.forEach(n=>{const t=n.nodeValue,parts=[];let last=0,m;EN_RUN.lastIndex=0;
  while((m=EN_RUN.exec(t))){let s=m.index,e=s+m[0].length;while(s>last&&/[("“‘'\[]/.test(t[s-1]))s--;while(e>s&&/[\s\-–—(\[“‘]/.test(t[e-1]))e--;if(e<=s)continue;parts.push([last,s]);parts.push([s,e,1]);last=e}
  if(!parts.length)return;parts.push([last,t.length]);const f=document.createDocumentFragment();
  parts.forEach(([a,b,en])=>{if(b<=a)return;const x=t.slice(a,b);if(!en){f.append(x);return}const d=document.createElement('bdi');d.dir='ltr';d.textContent=x.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-0x660);f.append(d)});
  n.replaceWith(f)})}
function digits(root){isoEn(root);const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest('.ltr,[dir=ltr],script,style,input,textarea')?2:/[0-9]/.test(n.nodeValue)?1:2});const ns=[];while(w.nextNode())ns.push(w.currentNode);ns.forEach(n=>n.nodeValue=ar(n.nodeValue))}
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2200)}
const R={};let curRoute='';
function render(){if(window.APP&&window.APP.stopSim)window.APP.stopSim();const h=location.hash.replace(/^#\/?/,'')||'home';const [r,...a]=h.split('/');curRoute=r;
 const app=$('#app');const f=R[r]||R.home;const html=f(...a.map(decodeURIComponent));
 if(html!=null){app.innerHTML='<div class="page">'+html+'</div>'}
 const t={home:'home',u:'home',basics:'basics',b:'basics',play:'play',adv:'play',lab:'lab',l:'lab',ach:'ach',report:'report',quiz:''}[r];
 $$('.tabs a[data-t]').forEach(x=>x.classList.toggle('on',x.dataset.t===t));
 $('#page-label').textContent=({home:'رحلتي',basics:'الأساسيات',play:'المغامرات',lab:'المختبر',ach:'إنجازاتي',report:'تقرير التعلّم'})[t]||'';
 if(r==='home'&&html!=null)app.firstChild.insertAdjacentHTML('beforeend',offline());if(r==='home'&&html!=null)app.firstChild.insertAdjacentHTML('beforeend',nextGoal());try{app.querySelectorAll('details a[href]:not([aria-label])').forEach(x=>{const t=x.textContent.replace(/\s+/g,' ').trim();if(t)x.setAttribute('aria-label',t)});}catch(e){}digits(app);if(R['after_'+r])R['after_'+r](...a.map(decodeURIComponent));digits(app);if(r!=='quiz')scrollTo(0,0);app.focus({preventScroll:true})}
addEventListener('hashchange',render);
function offline(){return '<div class="card row" style="justify-content:space-between"><div><b>العمل دون اتّصال</b><div class="mut small">يمكن فتح الدروس المحفوظة على الجهاز دون إنترنت. نزّل صفحات الكتاب كلّها'+(C.audio?' والتّسجيلات':'')+'، ثمّ انتظر تأكيد اكتمال التنزيل.</div><div id="offstatus" class="small" role="status" aria-live="polite"></div></div><button class="btn alt" id="offbtn">'+ic('check')+' احفظ الكتاب على الجهاز</button></div>'}
let downloading=false;
document.addEventListener('click',e=>{if(!e.target.closest('#offbtn'))return;if(downloading){toast('تنزيل الكتاب مستمرّ؛ انتظر ظهور النتيجة.');return}const b=$('#offbtn'),status=$('#offstatus'),sw=navigator.serviceWorker;
 if(!sw||!sw.controller){status.textContent='لم يجهز الحفظ بعد. اتّصل بالإنترنت وأعد فتح الصفحة ثمّ حاول مجدّدًا.';return}
 const worker=sw.controller;if(worker.scriptURL&&new URL(worker.scriptURL).pathname!==new URL('sw.js',location.href).pathname){status.textContent='يجري تجهيز الحفظ لهذه المادة. أعد فتح الصفحة بعد لحظات ثمّ حاول مجدّدًا.';return}
 const token=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),s=document.createElement('script');let timer,ended=false;
 const show=(text,label,busy)=>{const button=$('#offbtn')||b,st=$('#offstatus')||status;st.textContent=text;button.textContent=label;button.disabled=busy};
 const end=(text,complete)=>{if(ended)return;ended=true;downloading=false;clearTimeout(timer);sw.removeEventListener('message',message);s.onload=s.onerror=null;s.remove();show(text,complete?'تحقّق من النسخة المحفوظة':'استكمل تنزيل الكتاب',false);if(complete)try{localStorage.setItem(K+'_off','1')}catch(e){}};
 const wait=ms=>{clearTimeout(timer);timer=setTimeout(()=>end('لم يكتمل التنزيل في الوقت المتاح. ما حُفظ باقٍ؛ حاول الاستكمال عند تحسّن الاتّصال.',false),ms)};
 function message(m){const d=m.data;if(!d||d.type!=='cache-media-progress'||d.token!==token||(m.source&&m.source!==worker))return;
  if(!Number.isInteger(d.total)||!Number.isInteger(d.saved)||!Number.isInteger(d.remaining)||d.total<0||d.saved<0||d.saved>d.total||d.remaining!==d.total-d.saved)return;
  wait(65000);const count='حُفظ '+ar(d.saved)+' من '+ar(d.total)+' ملفًّا؛ المتبقّي '+ar(d.remaining)+'.';
  if(d.done){const complete=!d.error&&d.total>0&&d.remaining===0;end(complete?'اكتمل حفظ الكتاب على هذا الجهاز. يمكنك فتحه دون إنترنت.':count+' لم يكتمل الحفظ. أعد المحاولة لاستكمال الملفات المتبقّية.',complete)}
  else show(count,'جارٍ الحفظ…',true)}
 downloading=true;show('جارٍ تحميل فهرس الكتاب…','جارٍ الحفظ…',true);sw.addEventListener('message',message);wait(20000);
 s.src='media.js';s.onerror=()=>end('تعذّر تحميل فهرس الكتاب. اتّصل بالإنترنت ثمّ حاول مجدّدًا.',false);
 s.onload=()=>{if(ended)return;if(!Array.isArray(window.MEDIA)||!window.MEDIA.length){end('فهرس الكتاب غير متاح. أعد فتح الصفحة ثمّ حاول مجدّدًا.',false);return}wait(65000);try{worker.postMessage({type:'cache-media',token,files:window.MEDIA})}catch(e){end('تعذّر بدء الحفظ. أعد فتح الصفحة ثمّ حاول مجدّدًا.',false)}};
 document.head.append(s)});
// الاختبار
let Q=null;
function quiz(qs,meta){if(!qs.length){toast('لا تتوافر أسئلة لهذا النشاط في الوحدة المختارة؛ اختر نشاطًا آخر.');return}Q={qs:qs.map(q=>{const o=q.o.map((t,i)=>({t,ok:i===q.a}));return Object.assign({},q,{oo:q.keep?o:shuffle(o)})}),i:0,ok:0,meta,wrong:[]};location.hash='#/quiz';if(curRoute==='quiz')render()}
function questionContext(q){
 const c=q.context;if(!c)return q.img?'<figure class="book"><img src="'+esc(q.img)+'" alt="رسم السؤال من كتاب الطالب" loading="lazy"></figure>':'';
 const direction=c.dir==='ltr'?'ltr':'rtl',source='كتاب الطالب · ص '+ar(c.page%1000)+(c.page>=1000?' · الجزء الثاني':'');
 let body='';if(c.paragraphs)body='<div class="question-context-body" dir="'+direction+'">'+c.paragraphs.map(text=>'<p>'+esc(text)+'</p>').join('')+'</div>';
 else if(c.rows)body='<div class="question-context-table" dir="'+direction+'"><table><caption class="sr">'+esc(c.title)+'</caption><thead><tr>'+c.headers.map(text=>'<th scope="col">'+esc(text)+'</th>').join('')+'</tr></thead><tbody>'+c.rows.map(row=>'<tr>'+row.map((text,index)=>index?'<td>'+esc(text)+'</td>':'<th scope="row">'+esc(text)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
 else body='<button type="button" id="qcontext-preview" class="question-context-preview" aria-label="تكبير '+esc(c.title)+'"><img src="'+esc(q.img)+'" alt="'+esc(c.title)+'"><span>'+ic('eye')+' كبّر الصورة لقراءة التفاصيل</span></button>';
 return '<section class="question-context" aria-labelledby="qcontext-title"><h3 id="qcontext-title">'+esc(c.title)+'</h3>'+body+'<div class="question-context-source"><span>'+esc(source)+'</span><button type="button" class="btn alt" id="qcontext-open">'+ic('book')+' صفحة الكتاب</button></div><dialog id="qcontext" class="question-context-dialog" aria-labelledby="qcontext-dialog-title"><div class="question-context-toolbar"><div><b id="qcontext-dialog-title">'+esc(c.title)+'</b><small>'+esc(source)+' · حرّك الصورة لقراءة التفاصيل.</small></div><button type="button" class="btn" id="qcontext-close">العودة إلى السؤال</button></div><div class="question-context-sheet" tabindex="0" role="region" aria-label="صفحة الكتاب المكبّرة"><img src="'+esc(q.img)+'" alt="'+esc(c.title)+' — '+esc(source)+'"></div></dialog></section>';
}
R.quiz=function(){if(!Q)return location.hash='#/home',null;const q=Q.qs[Q.i];const pc=Math.round(Q.i/Q.qs.length*100);
 return '<div class="qz"><div class="qbar"><button class="x" id="qx" aria-label="إنهاء">'+ic('x')+'</button><div class="track"><div class="fill" style="width:'+pc+'%"></div></div><span class="pill" style="background:var(--bad-bg);color:var(--bad)">'+ic('heart')+' <b>'+S.hearts+'</b></span></div>'+
 (q.pre?'<div class="mut small">'+q.pre+'</div>':'')+'<div class="qq">'+q.q+(q.say?' '+say(q.say):'')+'</div>'+questionContext(q)+
 '<div id="qtry" role="status" aria-live="polite" style="display:none;margin:0 0 10px;padding:10px 14px;border-radius:12px;background:var(--blue-bg);color:var(--tx);font-weight:700"></div><div class="opts">'+q.oo.map((o,i)=>'<button class="opt'+(q.arOpt?' ar':'')+'" data-i="'+i+'">'+(q.html?o.t:esc(o.t))+'</button>').join('')+'</div>'+
 '<div class="chk"><button class="btn big" id="qchk" disabled>تحقّق</button></div></div><div class="fb" id="fb"><div class="in"><div><b id="fbt"></b><div id="fbx" class="small"></div></div><button class="btn" id="qnext">متابعة</button></div></div>'};
R.after_quiz=function(){if(!Q)return;let sel=-1,tr=0;const q=Q.qs[Q.i];window.scrollTo(0,0);
 const context=$('#qcontext');if(context){const open=()=>context.showModal();$('#qcontext-open').onclick=open;const preview=$('#qcontext-preview');if(preview)preview.onclick=open;$('#qcontext-close').onclick=()=>context.close()}
 $$('.opt').forEach(b=>b.onclick=()=>{if(b.disabled||$('#fb').classList.contains('show'))return;$$('.opt').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');sel=+b.dataset.i;$('#qchk').disabled=false});
 $('#qx').onclick=()=>{Q=null;history.back()};
 $('#qchk').onclick=()=>{if(sel<0)return;const ok=q.oo[sel].ok,fb0=$('#fb');if(!ok&&!tr&&q.oo.length>2){tr=1;const bb=$$('.opt')[sel];bb.classList.remove('sel');bb.classList.add('tried');bb.disabled=true;bb.style.opacity='.5';bb.style.textDecoration='line-through';sel=-1;$('#qchk').disabled=true;const tn=$('#qtry');if(tn){tn.textContent='ليس بعد. فكّر مرة أخرى، واختر إجابة أخرى.';tn.style.display='block'}const nx=$$('.opt').find(x=>!x.disabled);if(nx)nx.focus();return}{const tn=$('#qtry');if(tn)tn.style.display='none'}const first=!tr;S.qs++;if(ok&&first){Q.ok++;S.ok++}else if(ok){Q.wrong.push(q)}else{S.hearts=Math.max(0,S.hearts-1);Q.wrong.push(q)}save();hdr();
  $$('.opt').forEach((b,i)=>{if(q.oo[i].ok)b.classList.add('ok');else if(i===sel)b.classList.add('bad')});
  const fb=$('#fb');fb.className='fb show '+(ok?'ok':'bad');$('#fbt').innerHTML=ok?(tr?'أحسنت، وجدتها في المحاولة الثانية.':pick(['أحسنت!','إجابة صحيحة','رائع، تابع'])):'الإجابة الصحيحة: '+(q.html?q.oo.find(o=>o.ok).t:esc(q.oo.find(o=>o.ok).t));
  $('#fbx').innerHTML=q.ex?esc(/^الإجابة\s*:/.test(q.ex)?((q.ex.match(/\(([^()]*)\)\s*\.?$/)||[])[1]||''):q.ex):'';digits(fb);$('#qnext').className='btn '+(ok?'ok':'bad');$('#qchk').disabled=true;$('#qnext').focus()};
 $('#qnext').onclick=()=>{Q.i++;if(Q.i>=Q.qs.length)return finish();render()}};
function finish(){const n=Q.qs.length,pc=Math.round(Q.ok/n*100),xp=Q.ok*10+(pc===100?20:0);addXP(xp);const m=Q.meta||{};
 if(m.key&&!m.review){S.done[m.key]=Math.max(S.done[m.key]||0,pc)}const log={t:Date.now(),k:m.key||'',n:m.title||'',pc};if(m.review)log.review=true;S.log.push(log);if(S.log.length>200)S.log.shift();save();checkAch();
 const wrong=Q.wrong;Q=null;$('#app').innerHTML='<div class="page qz end card"><img src="img/'+(pc>=70?'zaytoun-celebrate':'zaytoun-encourage')+'.webp" alt=""><h2>'+(pc>=90?'ممتاز!':pc>=70?'عمل جيّد':'نتعلّم من الخطأ')+'</h2><div class="statrow"><div><div class="big-n">'+pc+'٪</div>الدقّة</div><div><div class="big-n">+'+xp+'</div>نقاط</div></div>'+
 (m.review?'<p class="mut">هذا تدريب لتصحيح الأخطاء، ولا يغيّر نتيجة إتقان الدرس أو النشاط.</p>':'')+
 (wrong.length?'<div class="card" style="text-align:right"><b>راجع هذه:</b><ul>'+wrong.map(q=>'<li>'+q.q.replace(/<[^>]+>/g,'')+' — <b>'+(q.html?q.o[q.a]:esc(q.o[q.a]))+'</b></li>').join('')+'</ul></div>':'')+
 '<div class="row" style="justify-content:center;margin-top:12px">'+(wrong.length?'<button class="btn acc" id="again">أعِد الأخطاء</button>':'')+'<a class="btn" href="'+(m.back||'#/home')+'">متابعة</a></div></div>';digits($('#app'));
 const ag=$('#again');if(ag)ag.onclick=()=>quiz(wrong,Object.assign({},m,{review:true}))}
// نتائج الأنشطة تبقى محفوظة، ويُقاس إتقان المنهاج من أقسامه وحدها.
function mastery(done){const keys=new Set(C.sections().map(i=>i.key));return{total:keys.size,lessons:[...keys].filter(k=>(done||{})[k]>=70).length,extra:Object.keys(done||{}).filter(k=>!keys.has(k)&&done[k]>=70).length}}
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
 return '<h2 class="bk-page-h">إنجازاتي</h2>'+bkLadder({names:LV,cur:r,img:k=>'../../g6/math/img/rank-'+k+'.webp',pct:Math.round(L.x/L.need*100),left:ar(L.need-L.x)+' نقطة للوصول إلى المستوى '+ar(L.l+1),sub:'المستوى '+ar(L.l)+' · '+(S.xp?ar(S.xp):'صفر')+' نقطة',rung:k=>k===LV.length?'من المستوى '+ar(2*k-1):'المستويان '+ar(2*k-1)+' و'+ar(2*k)})+
 '<div class="bk-stats"><div><b>'+(S.xp?ar(S.xp):'صفر')+'</b><small>مجموع النقاط</small></div><div><b>'+(S.streak?ar(S.streak):'صفر')+'</b><small>يوم متتالٍ</small></div><div><b>'+(S.qs?ar(S.qs):'صفر')+'</b><small>سؤالًا أُجيب عنه</small></div><div><b>'+(got?ar(got):'صفر')+'</b><small>إنجاز</small></div></div>'+
 '<div class="bk-sec-h"><h2>الإنجازات</h2><span>'+(got?ar(got):'صفر')+' من '+ar(ACH.length)+'</span></div><div class="ach">'+ACH.map(a=>{const ok=S.ach.includes(a[0]);return '<div class="'+(ok?'on':'lock')+'">'+ic(a[4])+(ok?'':bkLock)+'<b style="display:block">'+a[1]+'</b><small class="mut">'+a[2]+'</small></div>'}).join('')+'</div>'};
// تقرير الأهل
R.report=function(){const P=window.PROFILES;let name='';try{const s=JSON.parse(localStorage.getItem('bustan_session')||'null');const p=P&&P.list().find(x=>x.id===(s&&s.id));name=p?p.name:''}catch(e){}
 const d=(P&&(()=>{try{const s=JSON.parse(localStorage.getItem('bustan_session'));return P.dataOf(s.id,K)}catch(e){return null}})())||S;
 const items=C.sections(),counts=mastery(d.done);const days=[];for(let i=6;i>=0;i--){const t=new Date(Date.now()-i*864e5);const k=t.getFullYear()+'-'+(t.getMonth()+1)+'-'+t.getDate();days.push([t.toLocaleDateString('ar',{weekday:'short'}),(d.days||{})[k]||0])}
 const mx=Math.max(10,...days.map(x=>x[1]));const acc=d.qs?Math.round(d.ok/d.qs*100):0;
 const weak=items.filter(i=>d.done[i.key]!=null&&d.done[i.key]<70);
 return '<h2>تقرير التعلّم'+(name?' — '+esc(name):'')+'</h2><p class="mut">'+C.title+'. ملخّص للأهل من التقدّم المحفوظ على هذا الجهاز.</p>'+'<div class="card" id="parent-rec" style="border-inline-start:5px solid #1d5fa8"><b>توصية للأهل</b><p>'+(()=>{const nx=items.find(i=>d.done[i.key]==null);if(weak.length)return 'ننصح بمراجعة <a href="'+weak[0].href+'">'+esc(weak[0].name)+'</a> مع طفلكم، فنتيجته '+d.done[weak[0].key]+'٪.';if(!Object.keys(d.done||{}).length)return 'لم يبدأ طفلكم بعد. ابدؤوا معًا بأول درس'+(nx?': <a href="'+nx.href+'">'+esc(nx.name)+'</a>':'')+'.';if(!(d.streak>1))return 'عشر دقائق يوميًا تكفي للحفاظ على التقدّم'+(nx?'. الدرس التالي: <a href="'+nx.href+'">'+esc(nx.name)+'</a>':'')+'.';return 'أداء جيد، شجّعوا طفلكم على المتابعة'+(nx?' بالدرس التالي: <a href="'+nx.href+'">'+esc(nx.name)+'</a>':'')+'.'})()+'</p></div>'+
 '<div class="statrow"><div><div class="big-n">'+(d.xp||0)+'</div>نقاط</div><div><div class="big-n">'+(d.streak||0)+'</div>أيّام متتالية</div><div><div class="big-n">'+acc+'٪</div>دقّة الإجابات</div><div><div class="big-n">'+counts.lessons+'/'+counts.total+'</div>أقسام المنهاج المتقنة</div></div>'+
 '<div class="card"><b>الأنشطة الإضافية</b><p class="mut">'+(n=>{const m=n%100;return n===0?'لا أنشطة':n===1?'نشاط واحد':n===2?'نشاطان':(n>=100&&m<3)?n+' نشاط':(m>=3&&m<=10)?n+' أنشطة':n+' نشاطًا'})(counts.extra)+' بنتيجة ٧٠٪ فأكثر في الأساسيات واختبارات الوحدات والمختبر والمغامرات. تبقى نتائجها محفوظة، ولا تدخل في عدّ أقسام المنهاج.</p></div>'+
 '<div class="card"><b>نشاط آخر سبعة أيّام</b><div style="display:flex;gap:8px;align-items:flex-end;height:120px;margin-top:10px">'+days.map(x=>'<div style="flex:1;text-align:center"><div style="height:'+Math.round(x[1]/mx*90)+'px;background:var(--pri);border-radius:6px 6px 0 0"></div><small>'+x[0]+'</small></div>').join('')+'</div></div>'+
 (weak.length?'<div class="card"><b>يحتاج إلى مراجعة</b><ul>'+weak.map(i=>'<li><a href="'+i.href+'">'+esc(i.name)+'</a> ('+d.done[i.key]+'٪)</li>').join('')+'</ul></div>':'')+
 allStudents()+'<div class="card"><div class="table-scroll"><table class="rep"><tr><th>القسم</th><th>أفضل نتيجة</th></tr>'+items.map(i=>'<tr><td><a href="'+i.href+'">'+esc(i.name)+'</a></td><td>'+(d.done[i.key]!=null?'<div class="bar"><i style="width:'+d.done[i.key]+'%"></i></div>':'<span class="mut small">لم يبدأ</span>')+'</td></tr>').join('')+'</table></div></div><div class="row"><button class="btn alt" onclick="print()">طباعة التقرير</button><button class="btn alt" id="csv">تنزيل CSV</button><button class="btn alt" id="share" hidden>مشاركة</button></div>'};
function stuRows(){const P=window.PROFILES;if(!P)return[];return P.list().map(p=>{const d=P.dataOf(p.id,K)||{};const m=mastery(d.done);const last=(d.log||[]).slice(-1)[0];return[p.name,d.xp||0,d.streak||0,d.qs?Math.round(d.ok/d.qs*100):0,m.lessons+'/'+m.total,m.extra,last?new Date(last.t).toLocaleDateString('ar'):'—']})}
function allStudents(){const rows=stuRows();if(rows.length<1)return '';return '<div class="card"><b>كلّ الطّلّاب على هذا الجهاز</b><div class="table-scroll"><table class="rep"><tr><th>الطّالب</th><th>النّقاط</th><th>أيّام متتالية</th><th>الدّقّة</th><th>أقسام المنهاج المتقنة</th><th>أنشطة إضافية بنتيجة ٧٠٪ فأكثر</th><th>آخر نشاط</th></tr>'+rows.map(r=>'<tr>'+r.map((x,i)=>'<td>'+esc(x)+(i===3?'٪':'')+'</td>').join('')+'</tr>').join('')+'</table></div></div>'}
function csvBlob(){const rows=[['الطالب','النقاط','أيام متتالية','الدقة %','أقسام المنهاج المتقنة','أنشطة إضافية بنتيجة ٧٠٪ فأكثر','آخر نشاط']].concat(stuRows());const txt='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\n');return new Blob([txt],{type:'text/csv'})}
R.after_report=function(){const name='report-'+C.ap+'.csv';$('#csv').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(csvBlob());a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 const f=new File([csvBlob()],name,{type:'text/csv'});if(navigator.canShare&&navigator.canShare({files:[f]})){const b=$('#share');b.hidden=false;b.onclick=()=>navigator.share({files:[f],title:C.title}).catch(()=>{})}};
// صورة من الكتاب
const fig=(src,pg,cap,eager)=>'<figure class="book"><img src="bookimg/'+src+'" alt="'+esc(cap||('صفحة '+pg+' من كتاب الطالب'))+'" loading="'+(eager?'eager':'lazy')+'" decoding="async"><figcaption>'+ic('book')+'من كتاب الطالب ص '+pg+(cap?' — '+esc(cap):'')+'</figcaption></figure>';
$('#theme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('abboud_theme',t)}catch(e){}};
$$('[data-ic]').forEach(e=>e.insertAdjacentHTML('afterbegin',ic(e.dataset.ic)));
window.APP={$,$$,esc,ar,rnd,pick,shuffle,ic,S,save,addXP,quiz,R,render,say,fig,toast,digits,checkAch,hdr};
addEventListener('DOMContentLoaded',()=>{hdr();render()});
})();

