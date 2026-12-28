/* صفحة الدخول: اختيار الصف والمادة من catalog.js، وتذكّر آخر اختيار */
(function(){
'use strict';
const C=window.CATALOG,$=s=>document.querySelector(s);
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const ICON={
 math:'<path d="M6 4v6M3 7h6M15 7h6M4 15l4 4M8 15l-4 4M15 15.5h6M15 19.5h6" />',
 arabic:'<path d="M4 5h6a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H4zM20 5h-4a3 3 0 0 0-3 3" /><path d="M16 14c1.5 0 2.5-1 2.5-2.2M15 17.5h4"/>',
 english:'<path d="M4 18l4-12 4 12M5.4 14h5.2M15 10v8M15 13.5a2.5 2.5 0 1 1 5 0v1a2.5 2.5 0 1 1-5 0"/>',
 life:'<path d="M12 21v-8M12 13C5 14 3 9 4 5c6 0 9 2 8 8ZM12 10C12 5 16 3 21 4c0 5-4 8-9 6Z"/>',
 science:'<path d="M9 3h6M10 3v6l-5.5 10a1 1 0 0 0 .9 1.5h13.2a1 1 0 0 0 .9-1.5L14 9V3M7 15h10"/>',
 islamic:'<path d="M16 4a7 7 0 1 0 4 12.5A8 8 0 0 1 16 4z"/><path d="M18 7l.8 1.7 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3z"/>',
 social:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5z"/>',
 tech:'<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2.5 19.5h19M10 9l-2 2 2 2M14 9l2 2-2 2"/>',
 sprout:'<path d="M12 20v-7M12 13c0-4-3-6-7-6 0 4 3 6 7 6zM12 11c0-3.5 2.5-5.5 6.5-5.5 0 3.5-2.5 5.5-6.5 5.5z"/>',
 go:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
 swap:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
 moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'
};
const svg=(k,s=28)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON[k]}</svg>`;
const entry=(g,s)=>C.entries.find(e=>e.grade===g&&e.subject===s);
// المواد التي أخفاها المشرف (من إعدادات «المواد والتحفيز»؛ يحفظها sync.js في bustan_rules)
const hid=(g,s)=>{try{const r=window.BUSTAN_RULES||JSON.parse(get('bustan_rules')||'null');return !!(r&&Array.isArray(r.hidden)&&r.hidden.includes('g'+g+'-'+s))}catch(e){return false}};
const active=(g,s)=>{const e=entry(g,s);return e&&e.status==='active'&&!hid(g,s)?e:null};
const gradeActive=g=>C.entries.some(e=>e.grade===g&&e.status==='active'&&!hid(g,e.subject));
const gname=g=>(C.grades.find(x=>x.id===g)||{}).name||'';
const sname=s=>(C.subjects.find(x=>x.id===s)||{}).name||'';
// الطالب الحالي (من صفحة الدخول)
const me=window.PROFILES&&PROFILES.current();
const myName=me?me.name:'';
// صف الطالب ثابت كما حدّده الأهل، ولا تُفتح إلا مواد صفه المشمولة بالتجربة أو الاشتراك.
const acct=me&&PROFILES.roster&&PROFILES.roster()?PROFILES.accountStudent(me.id):null;
const fixedG=acct&&acct.grade?+acct.grade:null;
const ent=(g,s)=>acct?PROFILES.entitlement(me.id,g,s):'ok';
const ACCOUNT='/account',SUBSCRIBE='/account/subscribe';
ICON.lock='<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>';
$('#hello').textContent=myName?`أهلًا ${myName}، مرحبًا في البستان`:'أهلًا بك في البستان';
ICON.user='<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5M16 7h5M19 4l2 3-2 3"/>';ICON.out='<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>';
if(me)$('#userbar').innerHTML=`<img src="${PROFILES.avatarSrc(me.avatar)}" alt="" width="46" height="46"><span class="un"><b>${esc(me.name)}</b><small>${PROFILES.list().length>1?'ملفات هذا الجهاز: '+AR(PROFILES.list().length):'ملفك على هذا الجهاز'}</small></span>${acct?`<a class="btn ghost sm" href="${ACCOUNT}">إدارة الأبناء</a>`:''}<a class="btn ghost sm" href="login.html?switch=1">${svg('user',18)} تبديل المستخدم</a><a class="btn ghost sm" href="login.html?logout=1">${svg('out',18)} خروج</a>`;
function go(e){
 if(ent(e.grade,e.subject)!=='ok')return;
 set('bustan_last',JSON.stringify({grade:e.grade,subject:e.subject,path:e.path,t:Date.now()}));
 location.href=e.path;
}
let selG=null;
function renderGrades(){
 if(acct){$('#s1h').classList.add('hidden');$('#grades').classList.add('hidden');return}
 $('#grades').innerHTML=C.grades.map(g=>`<button type="button" class="tile grade" data-g="${g.id}" aria-pressed="${selG===g.id}"><span class="num">${AR(g.id)}</span><span class="gn">${esc(g.name)}</span><span class="st">${esc(g.stage)}</span>${gradeActive(g.id)?'<span class="tag on">متاح</span>':'<span class="tag">قريبًا</span>'}</button>`).join('');
 $('#grades').querySelectorAll('.tile').forEach(b=>b.onclick=()=>{selG=+b.dataset.g;set('bustan_grade',String(selG));renderGrades();renderSubjects();$('#s2h').scrollIntoView({behavior:'smooth',block:'start'})});
}
function renderSubjects(){
 const box=$('#subjects');
 if(!selG){$('#s2h').classList.add('off');$('#s2p').textContent=acct?'لم يحدّد الأهل صفك بعد؛ يحدّدونه من صفحة الحساب.':'اختر الصف أولًا';box.innerHTML=acct?`<a class="btn" href="${ACCOUNT}">إدارة الأبناء</a>`:'';return}
 $('#s2h').classList.remove('off');$('#s2t').textContent='اختر المادة — '+gname(selG);
 const any=gradeActive(selG);$('#s2p').textContent=any?'المواد المتاحة عليها زر «ابدأ»':'مواد هذا الصف قيد التحضير';
 box.innerHTML=C.subjects.filter(s=>!hid(selG,s.id)&&(!s.grades||s.grades.includes(selG))&&(!C.gradeSubjects?.[selG]||C.gradeSubjects[selG].includes(s.id))).map(s=>{const e=active(selG,s.id);
  const lk=e&&ent(selG,s.id)!=='ok';
  if(lk)return `<div class="tile subject locked"><span class="si c-${s.color}">${svg(s.icon,30)}</span><span><span class="sn">${esc(s.name)}</span><span class="sd">${svg('lock',16)} المادة مقفلة حاليًا. فعّلها من صفحة الاشتراك.</span></span><a class="btn sm" href="${SUBSCRIBE}">اشترك</a></div>`;
  return e?`<button type="button" class="tile subject" data-s="${s.id}"><span class="si c-${s.color}">${svg(s.icon,30)}</span><span><span class="sn">${esc(s.name)}</span><span class="sd">${esc(e.desc||'')}</span></span><span class="tag on">ابدأ</span></button>`
   :`<div class="tile subject soon" aria-disabled="true"><span class="si c-${s.color}">${svg(s.icon,30)}</span><span><span class="sn">${esc(s.name)}</span><span class="sd">نحضّر دروسها، وستُزهر قريبًا.</span></span><span class="tag">قريبًا</span></div>`}).join('')
  +(any||acct?'':`<div class="empty"><img src="assets/img/zaytoun-think.webp" alt="" width="64" height="75"><span>لم تُضَف مواد ${esc(gname(selG))} بعد. جرّب <b>الصف الثامن · الرياضيات</b> الآن.</span></div>`);
 box.querySelectorAll('button.subject').forEach(b=>b.onclick=()=>go(active(selG,b.dataset.s)));
}
// متابعة سريعة لآخر اختيار
function renderResume(){
 let last=null;try{last=JSON.parse(get('bustan_last')||'null')}catch(e){}
 let e=last&&active(last.grade,last.subject)&&ent(last.grade,last.subject)==='ok'?active(last.grade,last.subject):null;const r=$('#resume');
 // «درس اليوم»: آخر مادة فتحها الطفل (تفتح على الدرس التالي)، وإلا أول مادة متاحة في صفّه
 if(!e&&selG){const f=C.subjects.find(s=>active(selG,s.id)&&ent(selG,s.id)==='ok');if(f)e=active(selG,f.id)}
 if(!e){r.classList.add('hidden');return}
 const sub=C.subjects.find(s=>s.id===e.subject)||{};
 const n=acct?+acct.streak||0:0;
 const fire=acct?`<small class="streak" id="streak">سلسلة أيامك: ${n>0?`${n.toLocaleString('ar-EG')} ${n===1?'يوم':n===2?'يومان':n<=10?'أيام':'يومًا'} متتالية`:'تبدأ اليوم'}</small>`:'';
 r.innerHTML=`<span class="ri">${svg(sub.icon||'sprout',30)}</span><span class="rt"><b>درس اليوم</b><small>${esc(sname(e.subject))} · ${esc(gname(e.grade))}${last?' · الدرس التالي':' · ابدأ أول درس'}</small>${fire}</span><a class="btn" id="resumeBtn" href="${esc(e.path)}">${last?'تابع':'ابدأ'} ${svg('go',18)}</a>${acct?'':`<button type="button" class="btn ghost" id="changeBtn">${svg('swap',18)} تغيير</button>`}`;
 r.classList.remove('hidden');
 $('#resumeBtn').onclick=ev=>{ev.preventDefault();go(e)};
 if($('#changeBtn'))$('#changeBtn').onclick=()=>{selG=e.grade;renderGrades();renderSubjects();$('#s1h').scrollIntoView({behavior:'smooth'})};
}
const q=new URLSearchParams(location.search);
const g0=+(get('bustan_grade')||0);if(q.has('change')||g0)selG=C.grades.some(g=>g.id===g0)?g0:null;
if(acct)selG=fixedG;
if(!selG&&!acct){try{const l=JSON.parse(get('bustan_last')||'null');if(l)selG=l.grade}catch(e){}}
renderGrades();renderSubjects();renderResume();
addEventListener('bustan-rules',()=>{renderGrades();renderSubjects();renderResume()});
if(q.has('change'))setTimeout(()=>$('#s1h').scrollIntoView({block:'start'}),50);
// ——— صفحتي: «أكمل من حيث توقفت» و«اليوم» وحلقات تقدّم مواد الصف (learner.js + journal.js) ———
ICON.fire='<path d="M12 21c-4 0-7-2.7-7-6.6 0-3.1 2-5.2 3.7-7 .3 1.8 1.1 3 2.3 3.6C11 7.5 12.6 5 15.5 3c-.3 2.8.6 4.6 2 6.3 1.1 1.4 1.5 2.9 1.5 4.6 0 4.1-3 7.1-7 7.1z"/>';
ICON.star='<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>';
ICON.play='<path d="M8 5.5v13l10-6.5z"/>';ICON.check='<path d="M5 12.5l4.5 4.5L19 7.5"/>';
const LN='ln2pg2sc3';
const plural=(n,one,two,few,many)=>n===1?one:n===2?two:n>=3&&n<=10?AR(n)+' '+few:AR(n)+' '+many;
const daysW=n=>n>0?plural(n,'يوم واحد','يومان','أيام','يومًا'):'تبدأ اليوم';
const starsW=n=>n>0?plural(n,'نجمة واحدة','نجمتان','نجوم','نجمة'):'لا نجوم بعد';
// مفعول به لـ«أتممت»: منصوب (درسًا واحدًا، درسين، ٣ دروس، ١١ درسًا).
const lessonsW=n=>plural(n,'درسًا واحدًا','درسين','دروس','درسًا');
function loadLearner(){
 if(window.LEARNER&&window.JOURNAL&&window.BUSTAN_LESSONS)return Promise.resolve(true);
 const one=f=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=f+'?v='+LN;s.onload=ok;s.onerror=no;document.body.append(s)});
 // ما نُشر من لوحة الإدارة (دروس مخفية أو عناوين معدّلة): ننتظره قليلًا مع الفهرس، ومن دونه تبقى دروس الموقع كما هي.
 const file=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.body.append(s)});
 const live=Promise.race([file('live-merge.js?v=lm6').then(()=>file('content-live/index-current.js')).catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);
 const base=['learner-index.js','learner.js','journal.js'].reduce((p,f)=>p.then(()=>window[{'learner-index.js':'BUSTAN_LESSONS','learner.js':'LEARNER','journal.js':'JOURNAL'}[f]]||one(f)),Promise.resolve());
 return Promise.all([base,live]).then(()=>!!(window.LEARNER&&window.JOURNAL&&window.BUSTAN_LESSONS));
}
const splitCode=c=>{const m=/^g(\d+)-([a-z]+)$/.exec(c||'');return m?{g:+m[1],s:m[2]}:null};
const openable=c=>{const x=splitCode(c);return x&&active(x.g,x.s)&&ent(x.g,x.s)==='ok'?active(x.g,x.s):null};
// رابط الدرس نسبيّ إلى جذر الموقع (الصفحة الرئيسية في الجذر نفسه)
const rel=h=>String(h||'').replace(/^\/+/,'');
/* أين يكمل الطفل في مادة: آخر درس فتحه إن لم يكتمل، وإلا الدرس التالي بترتيب الكتاب. */
function pickLesson(sum,lastId){
 const L=window.LEARNER,st=L.lessonStates(sum.subject,L.read(sum.subject));
 const lid=lastId||(sum.lastLesson&&sum.lastLesson.id);
 if(lid&&st&&st.lessons[lid]&&!st.lessons[lid].done){const t=L.lessonTitle(sum.subject,lid);if(t)return{id:lid,title:t,href:L.lessonHref(sum.subject,lid),resume:true}}
 return sum.nextLesson?Object.assign({resume:false},sum.nextLesson):null;
}
let allOpen=false;
function learnerHome(){
 const L=window.LEARNER,J=window.JOURNAL,box=$('#learn');if(!box||!L||!J)return;
 // view(): السجلّ، ولا يقلّ عمّا حقّقه الطفل في مواده قبله (LEARNER.legacy)، فلا تظهر سلسلة طفل قديم صفرًا.
 let j=null,st=null;try{j=J.read();st=J.view?J.view():J.stats(j)}catch(e){return}
 const sums={};L.codes().forEach(c=>{if(openable(c))try{sums[c]=L.summary(c)}catch(e){}});
 const started=Object.values(sums).filter(x=>x.done>0||x.lastLesson||x.updatedAt).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 const G=fixedG||selG||(j.last&&splitCode(j.last.subject)&&splitCode(j.last.subject).g)||(started[0]&&started[0].grade)||null;
 // البطاقة الكبرى
 let cont=null;
 if(j.last&&sums[j.last.subject]){const p=pickLesson(sums[j.last.subject],j.last.lesson);if(p)cont={sum:sums[j.last.subject],l:p}}
 if(!cont)for(const x of started){const p=pickLesson(x);if(p){cont={sum:x,l:p};break}}
 let fresh=false;
 if(!cont&&G){const f=C.subjects.map(s=>sums['g'+G+'-'+s.id]).find(x=>x&&x.nextLesson);if(f){cont={sum:f,l:Object.assign({resume:false},f.nextLesson)};fresh=true}}
 const subj=c=>C.subjects.find(s=>s.id===splitCode(c).s)||{};
 const link=(x,l)=>rel(l&&l.href||L.lessonHref(x.subject));
 let html=`<h2 class="vh" id="learn-h">صفحتي</h2>`;
 html+=`<ul class="ln-stats" aria-label="إنجازك"><li class="ln-fire${st.activeToday?' on':''}">${svg('fire',22)}<span><b>${esc(daysW(st.streak))}</b><small>سلسلة أيامك${st.activeToday?' · تعلّمت اليوم':''}</small></span></li><li class="ln-star">${svg('star',22)}<span><b>${esc(starsW(st.stars))}</b><small>نجومك</small></span></li></ul>`;
 if(cont){const s=subj(cont.sum.subject);
  const head=fresh?'ابدأ رحلتك':'أكمل من حيث توقفت',verb=cont.l.resume?'أكمل الدرس':fresh?'ابدأ':'الدرس التالي';
  html+=`<section class="ln-cont" aria-labelledby="ln-cont-h"><span class="ri si c-${s.color||'g'}">${svg(s.icon||'sprout',30)}</span><span class="rt"><h3 id="ln-cont-h">${head}</h3><b class="ln-title" id="ln-cont-t" dir="auto">${esc(cont.l.title)}</b><small>${esc(sname(splitCode(cont.sum.subject).s))} · ${esc(gname(cont.sum.grade))}${cont.l.unit?' · <span dir="auto">'+esc(cont.l.unit)+'</span>':''}</small></span><a class="btn" data-code="${esc(cont.sum.subject)}" href="${esc(link(cont.sum,cont.l))}" aria-describedby="ln-cont-t">${verb} ${svg('go',18)}</a></section>`;
 }
 // «اليوم»: اقتراح واحد لكل مادة بدأها الطفل (غير مادة البطاقة الكبرى)
 const today=started.filter(x=>!cont||x.subject!==cont.sum.subject).slice(0,6);
 if(today.length){
  html+=`<section class="ln-today" aria-labelledby="ln-today-h"><h3 id="ln-today-h">اليوم</h3><ul>`+today.map(x=>{const s=subj(x.subject),p=pickLesson(x),e=openable(x.subject);
   const t=p?`<b dir="auto">${esc(p.title)}</b>`:'<b>أتممت دروس المادة كلّها</b>',sub=`${esc(sname(splitCode(x.subject).s))}${x.grade!==G?' · '+esc(gname(x.grade)):''}`;
   return `<li><a data-code="${esc(x.subject)}" href="${esc(p?link(x,p):e.path)}"><span class="si c-${s.color||'g'}">${svg(s.icon||'sprout',22)}</span><span class="tt">${t}<small>${sub} · ${p?(p.resume?'أكمل الدرس':'الدرس التالي'):'راجع ما تعلّمت'}</small></span>${svg('go',18)}</a></li>`}).join('')+`</ul></section>`;
 }
 // حلقة تقدّم لكل مادة في صفّ الطفل
 const ring=G?C.subjects.map(s=>sums['g'+G+'-'+s.id]).filter(Boolean):[];
 if(ring.length){
  const R=18,CIR=2*Math.PI*R;
  html+=`<section class="ln-rings" aria-labelledby="ln-rings-h"><h3 id="ln-rings-h">موادّ ${esc(gname(G))}</h3><ul>`+ring.map(x=>{const s=subj(x.subject),e=openable(x.subject),pc=x.percent;
   const lbl=`${sname(splitCode(x.subject).s)}: ${AR(pc)}٪، `+(x.done?`أتممت ${lessonsW(x.done)} من ${AR(x.total)}`:`لم يكتمل أي درس بعد من ${AR(x.total)}`);
   return `<li><a data-code="${esc(x.subject)}" href="${esc(e.path)}" aria-label="${esc(lbl)}"><span class="ring c-${s.color||'g'}"><svg viewBox="0 0 44 44" width="64" height="64" aria-hidden="true" focusable="false"><circle cx="22" cy="22" r="${R}" class="tr"/>${pc>0?`<circle cx="22" cy="22" r="${R}" class="pr" stroke-dasharray="${(CIR*pc/100).toFixed(2)} ${CIR.toFixed(2)}" transform="rotate(-90 22 22)"/>`:''}</svg><span class="pc" aria-hidden="true">${AR(pc)}٪</span></span><span class="rn" aria-hidden="true">${esc(sname(splitCode(x.subject).s))}<small>${AR(x.done)} / ${AR(x.total)}</small></span></a></li>`}).join('')+`</ul></section>`;
 }
 if(!cont&&!today.length&&!ring.length){box.classList.add('hidden');box.innerHTML='';$('#all-h').classList.add('hidden');const al=$('#all-list');if(al)al.classList.remove('folded');return}
 // قائمة «كل المواد» تكرّر موادّ الصف نفسها تحت الحلقات، فتُطوى خلف زر يفتحها (إلا عند ?change لتغيير الصف)
 // لا تُطوى إن لم يحدّد الأهل الصف (رسالة «إدارة الأبناء» فيها)، ولا إن كانت في الصف مواد مقفلة («اشترك» فيها)
 const locked=G&&C.subjects.some(s=>active(G,s.id)&&ent(G,s.id)!=='ok');
 const fold=!q.has('change')&&!(acct&&!fixedG)&&!locked;
 html+=`<p class="ln-all">${fold?`<button type="button" class="ln-all-btn" id="ln-all-btn" aria-expanded="false" aria-controls="all-list">${svg('swap',18)} كل المواد والصفوف</button>`:`<a href="#all-h">${svg('swap',18)} كل المواد</a>`}</p>`;
 box.innerHTML=html;box.classList.remove('hidden');
 $('#all-h').classList.remove('hidden');$('#resume').classList.add('hidden');
 const all=$('#all-list'),btn=$('#ln-all-btn');
 if(all&&btn){all.classList.toggle('folded',!allOpen);btn.setAttribute('aria-expanded',String(allOpen));btn.onclick=()=>{const open=allOpen=all.classList.toggle('folded')===false;btn.setAttribute('aria-expanded',String(open));if(open){$('#all-h').scrollIntoView({behavior:'smooth',block:'start'});$('#all-h').focus({preventScroll:true})}}}
 const hp=document.querySelector('#student-home .hero p');if(hp)hp.textContent=cont&&!fresh?'تابع درسك، أو اختر مادة أخرى.':'اختر درسك، وزيتون يرافقك في كل خطوة.';
 box.querySelectorAll('a[data-code]').forEach(a=>a.addEventListener('click',()=>{const x=splitCode(a.dataset.code),e=openable(a.dataset.code);if(e)set('bustan_last',JSON.stringify({grade:x.g,subject:x.s,path:e.path,t:Date.now()}))}));
}
const renderLearner=()=>{try{learnerHome()}catch(e){/* تبقى قائمة المواد كما هي */}};
loadLearner().then(ok=>{if(ok)renderLearner()}).catch(()=>{});
addEventListener('bustan-rules',renderLearner);
addEventListener('storage',e=>{if(!e.key||/bustan_journal_v1$|^bustan_p_/.test(e.key))renderLearner()});
addEventListener('bustan:progress-restored',renderLearner);
// الوضع الليلي (المفتاح نفسه المستخدم داخل المادة)
const tb=$('#theme');const paint=()=>{const d=document.documentElement.dataset.theme==='dark';tb.innerHTML=svg(d?'sun':'moon',22)};paint();
tb.onclick=()=>{const d=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=d;set('abboud_theme',d);paint()};
})();
