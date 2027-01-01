/* رئيسية الطالب الجديدة «البستان»: كل مادة شجرة تكبر مع دروسها، والدرس التالي، وقائمة واحدة من خمسة أقسام.
   وصفحة المادة (#g4-math، و#g4-math/2 للجزء الثاني): وحداتها ودروسها وأدواتها، بشكل واحد للمواد كلها.
   للعرض فقط: تقرأ التقدّم من learner.js وjournal.js، ولا تكتب في أي مفتاح تقدّم.
   «إنجازاتي» و«تقرير التعلّم» (#report، و#report/g4-math لمادة) في progress.js.
   تكتب: bustan_last (كما تفعل entry.js عند فتح مادة)، وabboud_theme، وbustan_garden_seen (آخر مرحلة رآها الطفل لكل شجرة)، وbustan_saved_v1 (المواد المحفوظة على الجهاز، وهي في ذاكرة المتصفح لا في الحساب)؛ ورقم الأهل عبر PROFILES.setParent حين يختاره الأهل.
   الآن خلف مفتاح تجربة للمشرف وحده (index.html هنا وفي الجذر). الحساب والرسم (GARDEN) بلا DOM، فتختبرهما tests/garden-home.cjs. */
(function(root,factory){const node=typeof module==='object'&&module.exports,api=factory(node?require('./progress.js'):root.GARDEN_PROGRESS);if(node)module.exports=api;else root.GARDEN=api})(typeof window!=='undefined'?window:globalThis,function(PROG){
'use strict';
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P={home:'M4 11 12 4l8 7v9h-5v-6H9v6H4z',book:'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zm0 0v14',lab:'M9 3h6M10 3v6l-5.4 9A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-3L14 9V3M7.5 15h9',cup:'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.5 5 4 5M16 6h4c0 3-1.5 5-4 5M12 14v4M8 20h8',family:'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 12a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM2.5 20c0-3.3 2.2-6 5.5-6s5.5 2.7 5.5 6M15.5 15c3 0 5 2 5 5',
 star:'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',next:'M19 12H5M11 6l-6 6 6 6',left:'M15 5l-7 7 7 7',lock:'M7 10.5h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5.5a2 2 0 0 1 2-2zM8 10.5V8a4 4 0 0 1 8 0v2.5',drop:'M12 3.5c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.300 2.500-6.300 6-10.500z',task:'M9 4h6v3H9zM9 5.500H6V20h12V5.500h-3M9 13l2 2 4-4',users:'M4 8h13l-3-3M20 16H7l3 3',info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.500v.2',out:'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10',
 check:'M5 12.500l4.500 4.500L19 7.500',again:'M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4.500H15',play:'M8 5.500v13l11-6.500z',down:'M6 9.500l6 6 6-6',tree:'M12 14.500a5.700 5.700 0 1 0 0-11.400 5.700 5.700 0 0 0 0 11.400zM12 9.500V21M12 17l3.500-2.500M8 21h8',base:'M4 19h16M6.500 19v-6h11v6M9 13V8h6v5',quest:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.500 8.500l-2 5-5 2 2-5z',chart:'M4 20h16M7 16v-5M12 16V6M17 16v-8',day:'M5 6h14v14H5zM5 10.500h14M9 3.500V8M15 3.500V8',flag:'M6 21V4h11l-2.500 4L17 12H6',
 save:'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 19.500h14',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400',moon:'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${P[n]}"/></svg>`;
const SHORT={math:'الرياضيات',arabic:'العربية',english:'الإنجليزية',science:'العلوم',life:'الحياة'};
const STAGE=['بذرة','نبتة','شتلة','مزهرة','مثمرة'],GREW=['','نبتت البذرة!','صارت النبتة شتلة!','أزهرت الشجرة!','أثمرت الشجرة!'];
const NAV=[['home','home','الرئيسية'],['subjects','book','موادي'],['lab','lab','المختبر'],['awards','cup','إنجازاتي'],['family','family','للأهل']];
const DAYS=['سبت','أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة'];
const plural=(n,one,two,few,many)=>n===1?one:n===2?two:n%100>=3&&n%100<=10?AR(n)+' '+few:AR(n)+' '+many;
const lessonsW=n=>plural(n,'درس واحد','درسان','دروس','درسًا');
const daysW=n=>plural(n,'يوم واحد','يومان','أيام','يومًا'),starsW=n=>plural(n,'نجمة واحدة','نجمتان','نجوم','نجمة');
/* مرحلة الشجرة: بذرة ← أول درس ← ١٥٪ ← ٤٠٪ ← ٧٠٪ */
const stage=(d,n)=>{if(!d||!n)return 0;const p=d/n;return p>=.7?4:p>=.4?3:p>=.15?2:1};
const band=g=>g<3?'early':g<6?'middle':'upper';
const splitCode=c=>{const m=/^g(\d+)-([a-z]+)$/.exec(c||'');return m?{g:+m[1],s:m[2]}:null};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/* أين يكمل الطفل في مادة (قاعدة entry.js نفسها): آخر درس فتحه إن لم يكتمل، وإلا الدرس التالي بترتيب الكتاب. */
function pickLesson(L,sum,raw,lastId){
 const st=L.lessonStates(sum.subject,raw),lid=lastId||(sum.lastLesson&&sum.lastLesson.id);
 if(lid&&st&&st.lessons[lid]&&!st.lessons[lid].done){const t=L.lessonTitle(sum.subject,lid);if(t)return{id:lid,title:t,href:L.lessonHref(sum.subject,lid),unit:sum.lastLesson&&sum.lastLesson.id===lid?sum.lastLesson.unit:'',resume:true}}
 return sum.nextLesson?Object.assign({resume:false},sum.nextLesson):null;
}
/* أيام الأسبوع الحالي (السبت أولًا) من السجلّ، ومعها أيام سلسلة قديمة سبقت السجلّ (journal.view). */
function week(j,st,now){
 const t0=new Date(now),t=(t0.getDay()+1)%7,on=d=>Object.values((j&&j.days||{})[ymd(d)]||{}).some(c=>c&&c.lessons>0),streak=st&&st.streak||0,last=st&&st.activeToday?t:t-1;
 return DAYS.map((name,i)=>{const d=new Date(t0.getFullYear(),t0.getMonth(),t0.getDate()+i-t);return{name,now:i===t,on:i<=t&&(on(d)||(i<=last&&i>last-streak))}});
}
/* وحدات كل مادة: دروس learner-index.js كما نُشرت (قبل تعديلات اللوحة) مقسومة على وحدات subjects.js. تُحسب مرة قبل live-merge.js. */
function outline(subjects,units){
 const out={};
 for(const c of Object.keys(units||{})){const d=subjects&&subjects[c];if(!d)continue;let k=0;const of={};
  units[c].forEach(([,,n],i)=>{for(const row of d.l.slice(k,k+n))of[row[0]]=i;k+=n});
  out[c]={u:units[c],of,names:(d.u||[]).length}}
 return out;
}
/* «الوحدة ٧: الهندسة — الجزء الثاني» ← «الوحدة ٧» و«الهندسة»؛ الجزء ظاهر في الأزرار. */
function unitName(f,id,raw,i,s){
 const t=String(raw||'').replace(/\s+—\s+الجزء (?:الأول|الثاني)$/,''),m=/^(الوحدة [^:]{1,20}):\s*(.+)$/.exec(t);
 if(m)return{no:m[1],t:m[2]};
 const n=+(/(\d+)$/.exec(id)||[])[1];
 return{no:n&&(f==='core'||f==='sec'||f==='ui7m'||f==='g3'&&s==='math')&&!/^(?:الوحدة|الدرس|الدّروس|Unit|Revision)/.test(t)?'الوحدة '+AR(n):'',t};
}
/* المواد التي فيها كتاب وتسجيلات تُنزَّل بزر (media.js في مجلدها): بداية اسم ذاكرتها في sw.js، وحجمها بالميغابايت. يقارنهما tests/garden-home.cjs بالملفات. */
const SAVE={'g4-arabic':['g4ar',17],'g4-english':['g4en',7],'g4-math':['g4math',7],'g4-science':['g4sc',7],'g5-arabic':['g5ar',55],'g5-english':['g5en',10],'g5-math':['g5math',7],'g5-science':['g5sc',5],'g6-arabic':['g6ar',6],'g6-math':['g6math',1],'g6-science':['g6sci',2],'g7-arabic':['g7ar',45],'g7-english':['g7en',12],'g7-math':['g7math',5],'g7-science':['g7sc',6],'g8-arabic':['g8ar',8],'g8-science':['g8sci',2]};
const TEST={g3:['test/',80],core:['test/',70],ui7m:['quiz/',80]};
/* صفحة المادة: أجزاؤها ووحداتها ودروسها بحالاتها. x: ملخّص learner.js، raw: حفظ المادة، d: فهرس دروسها، o: مخططها. */
function subject(L,x,raw,d,o,path){
 const S=L.parse(raw),st=L.lessonStates(x.subject,raw).lessons,groups=[],by={};let part=1,prev=null;
 for(const [id,t,ui,opt] of d.l){
  let k=o&&id in o.of?'u'+o.of[id]:ui<(o?o.names:0)&&prev?prev.k:'m'+ui,g=by[k];// درس أُضيف من اللوحة: في وحدة ما قبله، أو في وحدته الجديدة
  if(!g){const u=o&&id in o.of?o.u[o.of[id]]:null;if(u)part=u[1];g=by[k]=Object.assign({k,id:u?u[0]:'',made:!u,part,les:[]},u?unitName(d.f,u[0],d.u&&d.u[ui],o.of[id],d.s):{no:'وحدة إضافية',t:d.u&&d.u[ui]||''});groups.push(g)}
  const r=st[id];g.les.push({id,t,opt:!!opt,href:L.lessonHref(x.subject,id),done:r.done,again:!r.done&&r.score>0,score:r.score,stars:L.starsOf(r.done,r.score)});prev=g;
 }
 const T=TEST[d.f];
 for(const g of groups){g.d=g.les.filter(l=>l.done).length;
  if(T&&g.id){const v=d.f==='ui7m'?((S.skills||{})[g.id]||{}).best:(S.done||{})['T:'+g.id];g.test={href:'/'+path+'#/'+T[0]+g.id,done:typeof v==='number'&&v>=T[1]}}}
 const many=groups.length>1&&groups.every(g=>g.les.length<2);// إنجليزية ٦ و٨: كل وحدة درس واحد، فقائمة واحدة أوضح
 const parts=[...new Set(groups.map(g=>g.part))].sort();
 const tools=[['base','basics','الأساسيات'],['quest','play','المغامرات'],['lab','lab','المختبر']];
 if(d.f==='ui7m'||d.f==='ui7e')tools.push(['day','daily','تحدّي اليوم']);if(d.f==='ui7m')tools.push(['again','review','مراجعة الأخطاء']);
 if(x.grade>2)tools.push(['cup','#awards','إنجازاتي']);tools.push(['chart','#report/'+x.subject,'تقرير التعلّم']);
 const level=d.f==='ui7m'?'diag':d.f==='g3'||d.f==='ui7e'?'place':'';
 let up=0;const s0=stage(x.done,x.total);if(s0<4)while(stage(x.done+up,x.total)===s0&&up<=x.total)up++;
 return{groups,flat:many,parts,word:/^(?:early|g3|ui7)/.test(d.f)?'الفصل':'الجزء',tools:tools.map(([i,h,t])=>({i,t,href:h[0]==='#'?h:'/'+path+'#/'+h})),level:level&&!x.done?'/'+path+'#/'+level:'',up,next:up?STAGE[s0+1]:''};
}
/* o: {C: CATALOG, L: LEARNER, read(code), grade, me, acct, ent(g,s), hidden(g,s), j, st, now, school} */
function build(o){
 const C=o.C,L=o.L,G=o.grade,sub=s=>C.subjects.find(x=>x.id===s)||{},full=s=>sub(s).name||s;
 const entry=(g,s)=>C.entries.find(e=>e.grade===g&&e.subject===s&&e.status==='active'&&!o.hidden(g,s))||null;
 const sums={},raws={};
 L.codes().forEach(c=>{const x=splitCode(c);if(!x||!entry(x.g,x.s))return;try{raws[c]=o.read(c);sums[c]=L.summarize(c,raws[c])}catch(e){}});
 const ok=c=>{const x=splitCode(c);return !!(x&&sums[c]&&o.ent(x.g,x.s)==='ok')},pick=(x,id)=>pickLesson(L,x,raws[x.subject],id);
 const only=C.gradeSubjects&&C.gradeSubjects[G];
 const rows=C.subjects.filter(s=>entry(G,s.id)&&(!only||only.includes(s.id))).map(s=>{const code='g'+G+'-'+s.id,x=sums[code]||{done:0,total:0};
  return{code,s:s.id,full:s.name,short:SHORT[s.id]||s.name,path:entry(G,s.id).path,lock:o.ent(G,s.id)!=='ok',d:x.done,n:x.total,stage:stage(x.done,x.total)}});
 const mine=c=>!o.preview||splitCode(c).g===G;// معاينة المشرف: الدرس التالي من الصف المختار في الشريط
 const started=Object.values(sums).filter(x=>ok(x.subject)&&mine(x.subject)&&(x.done>0||x.lastLesson||x.updatedAt)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 let cont=null,fresh=false;const last=o.j&&o.j.last;
 const card=(x,l)=>Object.assign({code:x.subject,s:splitCode(x.subject).s,full:full(splitCode(x.subject).s),grade:x.grade,done:x.done},l);
 if(last&&ok(last.subject)&&mine(last.subject)){const p=pick(sums[last.subject],last.lesson);if(p)cont=card(sums[last.subject],p)}
 if(!cont)for(const x of started){const p=pick(x);if(p){cont=card(x,p);break}}
 if(!cont){const r=rows.find(r=>!r.lock&&sums[r.code]&&sums[r.code].nextLesson);if(r){cont=card(sums[r.code],sums[r.code].nextLesson);cont.resume=false;fresh=true}}
 const today=started.filter(x=>!cont||x.subject!==cont.code).map(x=>card(x,pick(x)||{title:'أتممت دروس المادة كلّها',href:null}));
 // صفحة مادة واحدة (o.open): أي مادة مفتوحة في الموقع، ولو من صف آخر وصل إليها الطفل من «كل المواد والصفوف»
 const pageOf=open=>{const y=splitCode(open);if(!y||!sums[open])return null;
  const x=sums[open],en=entry(y.g,y.s),lock=o.ent(y.g,y.s)!=='ok',d=o.index&&o.index[open];if(!en||!d||!x.total)return null;
  const l=pick(x,last&&last.subject===open?last.lesson:null);
  return Object.assign({code:open,s:y.s,g:y.g,full:full(y.s),gname:(C.grades.find(z=>z.id===y.g)||{}).name||'',path:en.path,lock,d:x.done,n:x.total,stars:x.stars,stage:stage(x.done,x.total),cont:l?card(x,l):null},lock?{}:subject(L,x,raws[open],d,o.outline&&o.outline[open],en.path))};
 const st=o.st||{streak:0,stars:0,activeToday:false};
 const src={L,sums,raws,index:o.index||{},outline:o.outline,rows,j:o.j,st};
 return{sub:pageOf(o.open),page:pageOf,awards:()=>PROG.awards(src,stage),report:()=>PROG.report(src,o.log,o.now||Date.now()),codeName:c=>{const x=splitCode(c);return full(x.s)+'، '+((C.grades.find(z=>z.id===x.g)||{}).name||'')},pin:!!o.pin,gate:!!o.gate,G,gname:(C.grades.find(x=>x.id===G)||{}).name||'',band:band(G),name:o.me&&o.me.name||'',greet:o.preview?'':o.me&&o.me.name||'',avatar:o.avatar||'',account:!!o.acct,rows,cont,fresh,today,isNew:!started.length,stars:st.stars||0,streak:st.streak||0,activeToday:!!st.activeToday,week:week(o.j,st,o.now||Date.now()),school:o.school||null,dark:!!o.dark};
}

/* ———————— الرسم (نصوص HTML) ———————— */
const up=h=>'../'+String(h||'').replace(/^\/+/,'');
const SUBSCRIBE='/account/subscribe',ACCOUNT='/account';
const tree=(m,s,g,day)=>`<img class="tree g${g}" src="art/${g<2?'any-'+g:s+'-'+g}-${m.dark&&!day?'n':'d'}.webp" width="400" height="450" alt="" decoding="async">`;
const icon=s=>`<img class="ico" src="img/icon-${s}.webp" width="58" height="58" alt="">`;
const ZAY={read:'../assets/img/zaytoun-read.webp',think:'../assets/img/zaytoun-think.webp',celebrate:'../assets/img/zaytoun-celebrate.webp',encourage:'img/zaytoun-encourage.webp',teacher:'img/zaytoun-teacher.webp',water:'img/zaytoun-water.webp',lab:'img/zaytoun-lab.webp',homework:'img/zaytoun-homework.webp',basket:'img/zaytoun-basket.webp',night:'img/zaytoun-night.webp'};
const zay=(p,c)=>`<img class="zay ${c||'idle'}" src="${ZAY[p]}" alt="" decoding="async">`;
const head=(t,p,z)=>`<header class="head"><div><h1 id="h" tabindex="-1">${t}</h1><p>${p}</p></div>${zay(z)}</header>`;
const cloud=(x,y,s,c)=>`<g class="cloud ${c}"><path transform="translate(${x} ${y}) scale(${s})" d="M10 34a14 14 0 0 1 3-27A20 20 0 0 1 51 4a15 15 0 0 1 24 12 9.500 9.500 0 0 1-1 18z" class="c1"/><path transform="translate(${x} ${y}) scale(${s})" d="M10 34a14 14 0 0 1-8-7c6 3 14 2 19-1 8 5 18 5 26 0 8 4 20 4 30-2a9.500 9.500 0 0 1-3 10z" class="c2"/></g>`;
const back=m=>`<div class="hills"></div><svg class="sky" viewBox="0 0 900 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">${cloud(400,26,.62,'a')}${cloud(268,96,.5,'b')}</svg>${m.dark?`<div class="flies" aria-hidden="true">${Array.from({length:9},(_,i)=>`<i style="left:${8+(i*41)%86}%;top:${46+(i*17)%30}%;animation-delay:${(i*.55).toFixed(2)}s"></i>`).join('')}</div>`:''}`;
const count=r=>r.d?`${AR(r.d)} من ${AR(r.n)}`:'لم تبدأ بعد';
const li=(href,s,body,attrs,pic)=>`<li><a class="li" href="${esc(href)}"${s?` data-subject="${s}"`:''}${attrs||''}>${pic||(s?icon(s):'')}<span class="grow">${body}</span>${ic('left')}</a></li>`;
const go=r=>r.lock?SUBSCRIBE:'#'+r.code;
const code=(c,lock)=>lock?'':` data-code="${esc(c)}"`;
function contCard(m,sub){
 const c=sub?m.sub.cont:m.cont,fresh=sub?!m.sub.d&&!(c&&c.resume):m.fresh;
 if(!c&&sub)return `<section class="go" aria-labelledby="nx"><div class="txt"><h2 id="nx">أتممت كل دروس المادة!</h2><p class="unit">افتح أي درس من القائمة لتراجعه.</p></div>${zay('celebrate')}</section>`;
 if(!c){const lock=m.rows.length&&m.rows.every(r=>r.lock);
  return `<section class="go" aria-labelledby="nx"><div class="txt"><h2 id="nx">${lock?'المواد مقفلة حاليًا':'أتممت كل الدروس!'}</h2><p class="unit">${lock?'تقدّمك محفوظ. تُفعّل المواد من صفحة الاشتراك.':'راجع ما تعلّمت من موادك.'}</p></div>${zay(lock?'teacher':'celebrate')}<a class="btn" href="${lock?SUBSCRIBE:'#subjects'}">${lock?'اشترك':'موادي'} ${ic('next')}</a></section>`}
 const lead=sub?fresh?'أول درس':c.resume?'أكمل من حيث توقفت':'درسك التالي':fresh?'ابدأ رحلتك مع '+c.full:c.resume?'أكمل من حيث توقفت في '+c.full:'الدرس التالي في '+c.full,verb=c.resume?'أكمل الدرس':fresh?'ابدأ':'الدرس التالي';
 return `<section class="go" aria-labelledby="nx"><div class="txt"><p class="sub">${icon(c.s)}<span>${esc(lead)}${!sub&&c.grade!==m.G?'، '+esc('الصف '+AR(c.grade)):''}</span></p><h2 id="nx" dir="auto">${esc(c.title)}</h2>${c.unit?`<p class="unit" dir="auto">${esc(c.unit)}</p>`:''}</div>${zay(sub?'water':m.dark?'night':'encourage')}<a class="btn" id="go"${code(c.code)} href="${esc(up(c.href))}" aria-describedby="nx">${verb} ${ic('next')}</a></section>`;
}
function weekCard(m){
 const t=m.streak?`سلسلة أيامك: ${daysW(m.streak)}. ${m.activeToday?'تعلّمت اليوم.':'درس واحد اليوم يزيدها.'}`:'درس واحد اليوم يبدأ سلسلة أيامك.';
 return `<section class="card"><header><h2>أيام هذا الأسبوع</h2></header><ul class="week">${m.week.map(d=>`<li class="${d.on?'on':''}${d.now?' now':''}"><i>${d.on?'<img class="dr" src="img/drop.webp" width="26" height="34" alt="">':d.now?ic('drop'):''}</i>${d.name}<span class="sr">${d.on?'، تعلّمت':''}${d.now?'، اليوم':''}</span></li>`).join('')}</ul><p class="muted small">${t}</p></section>`;
}
function schoolCard(m){
 const s=m.school;if(!s)return '';
 const n=s.pending,t=s.soon?'اختبار يُغلق قريبًا':s.new?'اختبار جديد بانتظارك':plural(n,'مهمّة واحدة بانتظارك','مهمّتان بانتظارك','مهام بانتظارك','مهمّة بانتظارك');
 return `<section class="card hw pal">${zay('homework','')}<div class="grow"><h3>واجباتي من المدرسة</h3><p>${t}</p></div><a class="btn line sm" href="${esc(s.url)}">فتح</a></section>`;
}
const VIEWS={
 home(m){
  const early=m.band==='early',who=m.greet?'أهلًا '+esc(m.greet)+'، ':'أهلًا بك، ';
  const hi=`<div class="${early?'hey':'hello'}"><h1 id="h" tabindex="-1">${who}${m.isNew?'هنا بستانك':'بستانك يكبر'}</h1><p>كل درس مكتمل يكبّر شجرة مادّته.</p></div>`;
  const N=m.rows.length;
  const steps=m.rows.map((r,i)=>`<li><a class="step${r.lock?' off':''}" style="--n:${i};--i:${N-1-i};--j:${1-i%2}" data-subject="${r.s}"${code(r.code,r.lock)} href="${esc(go(r))}" aria-label="${esc(r.full)}: ${r.lock?'مقفلة، اشترك لفتحها':r.d?count(r)+' درسًا، '+STAGE[r.stage]:'لم تبدأ بعد'}">${tree(m,r.s,r.stage)}<span class="wall">${icon(r.s)}<b>${esc(r.short)}</b><span class="num">${r.lock?ic('lock')+'مقفلة':count(r)+(r.d?'<em>درسًا</em>':'')}</span></span></a></li>`).join('');
  const garden=`<section class="scene${early?'':' first'}" aria-label="بستاني">${back(m)}${early?'':hi}<ul class="steps" style="--cols:${N}">${steps}</ul></section>`;
  const t=m.today.slice(0,6),today=t.length?`<section class="card"><header><h2>اليوم</h2></header><ul class="list">${t.map(x=>li(x.href?up(x.href):'#'+x.code,x.s,`<b dir="auto">${esc(x.title)}</b><small>${esc(x.full)}${x.href?x.resume?'، أكمل الدرس':'، الدرس التالي':''}</small>`,code(x.code))).join('')}</ul></section>`:'';
  return `${early?hi+contCard(m)+garden:garden+contCard(m)}${schoolCard(m)}<div class="two">${today}${weekCard(m)}</div>`},
 subjects(m){return `${head('موادي',esc(m.gname),'read')}<section class="card"><ul class="list">${m.rows.map(r=>li(go(r),r.s,`<b>${esc(r.full)}</b><small>${r.lock?'مقفلة حاليًا. فعّلها من صفحة الاشتراك.':r.d?count(r)+' درسًا':'لم تبدأ بعد'}</small>${r.d&&!r.lock?`<span class="bar"><i style="width:${Math.max(3,Math.round(r.d/r.n*100))}%"></i></span>`:''}`,code(r.code,r.lock))).join('')}</ul></section><a class="btn line sm self" href="../?change=1">كل المواد والصفوف</a>`},
 lab(m){const R=m.rows.filter(r=>!r.lock);return `${head('المختبر','أي مادة نجرّب اليوم؟','lab')}${R.length?`<section class="card"><ul class="list">${R.map(r=>li(up(r.path)+'#/lab',r.s,`<b>مختبر ${esc(r.full)}</b>`,code(r.code))).join('')}</ul></section>`:locked()}`},
 family(m){const R=m.rows.filter(r=>!r.lock),row=(i,h,b,s)=>li(h,'',`<b>${b}</b><small>${s}</small>`,'',`<span class="pic">${ic(i)}</span>`);
  return `${head('للأهل',[m.name,m.gname].filter(Boolean).map(esc).join('، '),'teacher')}<div class="two">${R.length?`<section class="card"><header><h2>التقارير</h2></header><ul class="list">${row('chart','#report','تقرير التعلّم','ما أنجزه هذا الأسبوع، وأين يحتاج إلى مساعدة')}${R.map(r=>li('#report/'+r.code,r.s,`<b>${esc(r.full)}</b><small>${r.d?count(r)+' درسًا':'لم تبدأ بعد'}</small>`)).join('')}</ul></section>`:''}<section class="card"><header><h2>الحساب</h2></header><ul class="list">${m.account?row('family',ACCOUNT,'إدارة الأبناء','الصف والمواد والاشتراك'):''}${row('users','../login.html?switch=1','تبديل المستخدم','اختيار طفل آخر')}${li('#home','','<b>شرح الموقع</b><small>جولة قصيرة في البستان</small>',' data-tour-replay',`<span class="pic">${ic('quest')}</span>`)}${row('info','../?welcome=1','عن بستان التعلّم','الصفحة التعريفية')}${row('out','../login.html?logout=1','خروج','ما أُنجز يبقى محفوظًا')}</ul></section></div>`}
};
/* ———————— صفحة المادة ———————— */
const starRow=n=>`<span class="st3" aria-hidden="true">${[1,2,3].map(i=>`<i class="${i<=n?'on':''}">${ic('star')}</i>`).join('')}</span><span class="sr">، ${starsW(n)} من ثلاث</span>`;
function lessonRow(m,l,i,sub){
 const now=m.sub.cont&&m.sub.cont.id===l.id,s=now?'now':l.done?'done':l.again?'again':'',mark=now?ic('play'):l.done?ic('check'):l.again?ic('again'):AR(i+1);
 const note=now?m.sub.cont.resume?'أنت هنا':'درسك التالي':l.again?'جرّبه مرة ثانية':l.opt?'اختياري':'';
 return `<li><a class="les ${s}"${code(m.sub.code)} href="${esc(up(l.href))}"><span class="mk">${mark}</span><span class="grow"><b dir="auto">${esc(l.t)}</b>${sub?`<small dir="auto">${esc(sub)}</small>`:''}${note?`<small>${note}</small>`:''}</span>${l.done?'<span class="sr">، مكتمل</span>'+starRow(l.stars):ic('left')}</a></li>`;
}
function subjectView(m,want){
 const s=m.sub,k=count(s),grew=s.stage===4?'شجرتك مثمرة!':s.d?`${STAGE[s.stage]}. بعد ${plural(s.up,'درس واحد','درسين','دروس','درسًا')} تصير ${s.next}.`:'أول درس ينبت البذرة.';
 const top=`<section class="scene subj" data-subject="${s.s}">${back(m)}<div class="hello"><p class="crumb"><a href="#subjects">موادي</a></p><h1 id="h" tabindex="-1">${esc(s.full)}</h1><p>${esc(s.gname)}</p></div><div class="stand">${tree(m,s.s,s.stage)}<span class="turf"></span></div>${s.lock?'':`<div class="prog"><span class="num">${s.d?k+' درسًا':'لم تبدأ بعد'}<small>${grew}</small></span><span class="bar" aria-hidden="true"><i style="width:${s.d?Math.max(3,Math.round(s.d/s.n*100)):0}%"></i></span>${s.stars?`<span class="chip stars">${ic('star')}<span>${AR(s.stars)}</span><span class="sr"> من النجوم</span></span>`:''}</div>`}</section>`;
 if(s.lock)return top+locked();
 const at=g=>g.les.some(l=>s.cont&&l.id===s.cont.id),cur=s.groups.find(at)||s.groups[0],p=s.parts.includes(want)?want:cur.part,list=s.groups.filter(g=>g.part===p);
 const tools=`<nav class="tools" aria-label="أدوات ${esc(s.full)}"><ul class="n${s.tools.length}">${s.tools.map(t=>`<li><a${t.href[0]==='#'?'':code(s.code)} href="${esc(t.href[0]==='#'?t.href:up(t.href))}">${ic(t.i)}<span>${t.t}</span></a></li>`).join('')}</ul></nav>`;
 const level=s.level?`<section class="card hw lvl">${ic('quest')}<div class="grow"><h3>من أين تبدأ؟</h3><p>اختبار قصير يقترح عليك الدرس المناسب.</p></div><a class="btn line sm"${code(s.code)} href="${esc(up(s.level))}">جرّبه</a></section>`:'';
 const seg=s.parts.length>1?`<nav class="seg" aria-label="${s.word==='الفصل'?'فصول السنة':'أجزاء الكتاب'}">${s.parts.map(n=>`<a href="#${s.code}/${n}"${n===p?' aria-current="true"':''}>${s.word} ${n===1?'الأول':'الثاني'}</a>`).join('')}</nav>`:'';
 const units=s.flat?`<section class="card"><ol class="lessons">${list.map(g=>lessonRow(m,g.les[0],s.groups.indexOf(g),g.t)).join('')}</ol></section>`:list.map(g=>{
  const n=g.les.length,all=g.d===n,open=g===cur||(!list.includes(cur)&&g===list[0]);
  return `<details class="card unitbox${all?' all':''}" data-u="${esc(g.k)}"${open?' open':''}><summary><span class="ring" style="--p:${Math.round(g.d/n*100)}">${all?ic('check'):g.d?`<i>${AR(g.d)}</i>`:''}</span><span class="grow">${g.no?`<small>${esc(g.no)}</small>`:''}<b role="heading" aria-level="3" dir="auto">${esc(g.t||g.no)}</b><small>${all?'مكتملة، '+lessonsW(n):g.d?`${AR(g.d)} من ${AR(n)} دروس`:lessonsW(n)}</small></span>${ic('down')}</summary><ol class="lessons">${g.les.map((l,i)=>lessonRow(m,l,i)).join('')}</ol>${g.test?`<a class="btn line sm test"${code(s.code)} href="${esc(up(g.test.href))}">${ic(g.test.done?'check':'flag')} اختبار الوحدة${g.test.done?'<span class="sr">، ناجح</span>':''}</a>`:''}</details>`}).join('');
 return `${top}${contCard(m,true)}${level}${tools}<section class="units" aria-labelledby="ut"><header><h2 id="ut">الدروس</h2>${seg}</header>${units}</section>${saveCard(s.code)}`;
}
const saveCard=c=>SAVE[c]?`<section class="card hw save" id="save" data-save="${c}" aria-labelledby="sv"><span class="si">${ic('save')}</span><div class="grow"><h3 id="sv">احفظ المادة على هذا الجهاز</h3><p class="about">تفتح دروسها وصفحات الكتاب بدون إنترنت. الحجم نحو ${AR(SAVE[c][1])} ميغابايت.</p><p class="cnt" hidden></p><span class="bar" hidden><i></i></span><p class="msg" role="status"></p></div><button type="button" class="btn line sm" data-save-btn>حفظ</button></section>`:'';
const locked=()=>`<section class="card shut"><img src="img/gate.webp" width="447" height="320" alt=""><p>المواد مقفلة حاليًا. فعّلها من صفحة الاشتراك.</p><p class="self" style="margin-top:14px"><a class="btn" href="${SUBSCRIBE}">اشترك</a></p></section>`;
Object.assign(VIEWS,PROG.draw({AR,esc,ic,li,tree,head,zay,plural,up,count,STAGE,DAYS,starsW,lessonsW,daysW,starRow,stage,locked,ACCOUNT}));
function shell(m,view,part){
 const v=m.sub&&view===m.sub.code?'subjects':VIEWS[view]?view:'home',one=v==='subjects'&&view!==v,at=v==='report'?'family':v,item=([id,i,t])=>`<li><a href="#${id}"${id===at?` aria-current="${one||at!==v?'true':'page'}"`:''}>${ic(i)}<span>${t}</span></a></li>`,items=NAV.map(item).join('');
 const chip=m.stars?`<span class="chip stars">${ic('star')}<span>${AR(m.stars)}</span><span class="sr"> من النجوم</span></span>`:'',brand='<a class="brand" href="#home"><img src="../assets/brand/logo-mascot-sm.webp" width="40" height="53" alt=""><span>بستان التعلّم</span></a>',theme=`<button type="button" class="round" data-theme-btn aria-label="${m.dark?'الوضع النهاري':'الوضع الليلي'}">${ic(m.dark?'sun':'moon')}</button>`,av=m.avatar?`<img src="${esc(m.avatar)}" width="44" height="44" alt="">`:ic('family');
 return `<div class="app"><aside class="side">${brand}<nav aria-label="التنقّل الرئيسي"><ul class="nav">${items}</ul></nav><div class="foot-side"><div class="row">${chip}${theme}</div><a class="who" href="#family">${av}<span>${esc(m.name)}<small>${esc(m.gname)}</small></span></a></div></aside><div class="col"><div class="top">${brand}<span class="end">${chip}${theme}<a class="round" href="#family" aria-label="${esc(m.name)}، حساب الطفل">${av}</a></span></div><main class="main${one||v==='home'&&m.band!=='early'?' flush':''}" id="main"><div class="in">${one?subjectView(m,part):VIEWS[v](m,part)}</div></main></div></div><nav class="tabs" aria-label="التنقّل"><ul>${items}</ul></nav>`;
}
/* الشجرة التي كبرت منذ آخر زيارة. seen: {code: مرحلة}؛ مادة لم تُسجَّل بعد لا يُحتفل بها. */
function grown(m,seen){
 const up=m.rows.filter(r=>!r.lock&&seen&&typeof seen[r.code]==='number'&&r.stage>seen[r.code]);
 return up.find(r=>m.cont&&r.code===m.cont.code)||up[0]||null;
}
const COL=['#ffc533','#86c04a','#4f9130','#f58a1c','#d3304a'];
const party=(m,r)=>`<div class="party"><div class="hills"></div>${tree(m,r.s,r.stage)}${zay('celebrate','jump')}<div class="leafs" aria-hidden="true">${Array.from({length:14},(_,i)=>`<i style="left:${(i*37)%100}%;animation-delay:${((i%7)*.18).toFixed(2)}s;background:${COL[i%5]}"></i>`).join('')}</div></div><h2 id="dt" tabindex="-1">${GREW[r.stage]}</h2><p class="muted">${esc(r.full)}: ${count(r)} درسًا</p><button type="button" class="btn" data-close>العودة إلى البستان</button>`;
return{PROG,outline,splitCode,AR,esc,stage,band,week,build,shell,grown,party,pickLesson,VIEWS,NAV,STAGE,SAVE,ZAY,ic,ART:Object.keys(SHORT)};
});

/* ———————— في الصفحة ———————— */
(function(){
'use strict';
if(typeof document==='undefined'||!document.getElementById('app'))return;
const A=window.GARDEN,$=s=>document.querySelector(s),app=$('#app'),dlg=$('#dlg'),html=document.documentElement;
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},J=(k,d)=>{try{const v=JSON.parse(get(k));return v==null?d:v}catch(e){return d}};
const PREVIEW='padmin';let OUT={};let me=null,owner=null,school=null,ready=false,shown='',was='',opened=false;// opened: أُدخل رقم الأهل، وتنتهي بمغادرة التقرير
// الملف نفسه ما زال مفتوحًا؟ (قاعدة welcome.js: تبويب آخر قد يفتح طالبًا مختلفًا، والكتابة الجارية لا تُحسب)
const stillOwns=()=>{try{if(get('bustan_transition')||get('bustan_restore'))return true;const s=JSON.parse(get('bustan_session')||'null');return !!s&&!s.pending&&s.id===owner&&get('bustan_owner')===owner&&PROFILES.list().some(p=>p.id===owner)}catch(e){return true}};
function changed(){ready=false;app.innerHTML='<main class="main" id="main"><div class="in"><section class="card"><h1 id="h" tabindex="-1">تغيّر ملف الطالب</h1><p style="margin:8px 0 16px">فُتح ملف آخر في تبويب ثانٍ. اختر ملفك للمتابعة، وتقدّمك محفوظ.</p><a class="btn" href="../login.html?switch=1">اختيار الملف</a></section></div></main>';$('#h').focus()}
const grade=acct=>acct?+acct.grade||0:+(get('bustan_grade')||0)||(J('bustan_last',{})||{}).grade||0;
function model(){
 const acct=PROFILES.roster()?PROFILES.accountStudent(me.id):null,j=JOURNAL.read(),rules=window.BUSTAN_RULES||J('bustan_rules',null),hide=rules&&Array.isArray(rules.hidden)?rules.hidden:[];
 return A.build({C:CATALOG,L:LEARNER,read:c=>LEARNER.read(c),grade:grade(acct),me,acct,avatar:PROFILES.avatarSrc(me.avatar,'../'),ent:(g,s)=>acct?PROFILES.entitlement(me.id,g,s):'ok',hidden:(g,s)=>hide.includes('g'+g+'-'+s),j,st:JOURNAL.view(),school,open:A.splitCode(view())?view():null,log:LEARNER.store.get('bustan_report_v1'),pin:PROFILES.hasParent(),gate:PROFILES.hasParent()&&!opened,index:BUSTAN_LESSONS.subjects,outline:OUT,preview:me.id===PREVIEW,dark:html.dataset.theme==='dark'});
}
const view=()=>location.hash.slice(1).split(/[?/]/)[0]||'home',part=()=>{const p=location.hash.split('/')[1]||'';return view()==='report'?p:+p||0};
function draw(focus){
 if(!ready)return;
 let m;try{m=model()}catch(e){location.replace('../?change=1');return}
 if(!m.G||!m.rows.length){location.replace('../?change=1');return}// لا صف بعد، أو صف بلا مواد: القائمة الحالية تشرح ذلك
 if(!m.sub&&A.splitCode(view())){location.replace('#subjects');return}// مادة مخفية أو غير موجودة
 const v=m.sub?m.sub.code:A.VIEWS[view()]?view():'home',out=A.shell(m,v,part());
 document.body.dataset.band=m.sub?A.band(m.sub.g):v==='report'?'middle':m.band;document.title=(m.sub?m.sub.full+'، '+m.sub.gname:v==='report'?'تقرير التعلّم':(A.NAV.find(n=>n[0]===v)||A.NAV[0])[2])+' | بستان التعلّم';
 const old1=$('#old');if(old1)old1.href=m.sub?'../'+m.sub.path+'?garden=0':'../?hub=1&garden=0';
 if(out!==shown){const at=document.activeElement,key=at&&app.contains(at)?at.getAttribute('href')||(at.hasAttribute('data-theme-btn')?'theme':at.id==='h'?'h':null):null,old=shown,box=was===v+part()?[...app.querySelectorAll('details')].map(d=>[d.dataset.u,d.open]):[];shown=out;was=v+part();app.innerHTML=out;
  box.forEach(([u,o])=>{const d=[...app.querySelectorAll('details')].find(d=>d.dataset.u===u);if(d)d.open=o});
  if(old&&!focus&&key){const el=key==='h'?$('#h'):[...app.querySelectorAll(key==='theme'?'[data-theme-btn]':'a')].find(e=>(key==='theme'||e.getAttribute('href')===key)&&e.offsetParent);if(el)el.focus({preventScroll:true})}}
 paintSave();
 if(focus){scrollTo(0,0);const h=$('#h');if(h)h.focus({preventScroll:true})}
 if(v==='home')celebrate(m);
}
function celebrate(m){
 if(dlg.open)return;
 const all=J('bustan_garden_seen',{})||{},seen=all[me.id],r=A.grown(m,seen),now=Object.assign({},seen);
 m.rows.forEach(x=>{if(!x.lock)now[x.code]=x.stage});
 if(JSON.stringify(now)!==JSON.stringify(seen)){all[me.id]=now;set('bustan_garden_seen',JSON.stringify(all))}
 if(!r||!dlg.showModal)return;
 $('#dbody').innerHTML=A.party(m,r);dlg.showModal();$('#dt').focus();
}
// واجبات المدرسة: لطالب دخل برقم صفّه فقط (sync.js schoolBadge). العنصر #bSchool في الصفحة يمنع الشارة العائمة، فالبطاقة تكفي.
async function loadSchool(){
 const slug=get('bustan_school_kid');if(!slug||!/^[a-z0-9-]+$/.test(slug))return;
 try{const r=await fetch('../admin-api/s/'+slug+'/me.json',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;const j=await r.json();
  if(!j.url){localStorage.removeItem('bustan_school_kid');return}
  if(!j.pending||new URL(j.url,location.href).origin!==location.origin)return;
  school={url:j.url,pending:+j.pending||1,soon:!!j.soon,new:!!j.new};draw()}catch(e){}
}
function trialBar(){
 const bar=$('#trial'),sel=$('#as');bar.hidden=false;
 if(me.id!==PREVIEW)return;// صف الطفل ثابت؛ الاختيار لملف معاينة المشرف وحده
 const gs=CATALOG.grades.filter(g=>CATALOG.entries.some(e=>e.grade===g.id&&e.status==='active'));
 sel.innerHTML=gs.map(g=>`<option value="${g.id}">${A.esc(g.name)}</option>`).join('');sel.value=String(grade(null)||gs[0].id);$('#as-l').hidden=false;
 if(!grade(null))set('bustan_grade',sel.value);
 sel.onchange=()=>{set('bustan_grade',sel.value);if(A.splitCode(view()))location.hash='subjects';else draw()};
}
// معاينة المشرف: فتح مادة من صف آخر (عودة من درس مثلًا) يختار صفّها في الشريط
function pickGrade(){const x=A.splitCode(view());if(me.id!==PREVIEW||!x||!CATALOG.entries.some(e=>e.grade===x.g&&e.subject===x.s&&e.status==='active'))return;set('bustan_grade',String(x.g));$('#as').value=String(x.g)}
document.addEventListener('click',e=>{
 if(ready&&e.target.closest('a,button')&&!e.target.closest('#trial')&&!stillOwns()){e.preventDefault();e.stopImmediatePropagation();changed();return}
 const a=e.target.closest('a[data-code]');
 if(a){const m=/^g(\d+)-([a-z]+)$/.exec(a.dataset.code),x=m&&CATALOG.entries.find(y=>y.grade===+m[1]&&y.subject===m[2]);if(x)set('bustan_last',JSON.stringify({grade:x.grade,subject:x.subject,path:x.path,t:Date.now()}));return}
 if(e.target.closest('[data-close]')){dlg.close();return}
 if(e.target.closest('[data-save-btn]')){save(e.target.closest('[data-save]').dataset.save);return}
 if(e.target.closest('[data-print]')){print();return}
 if(e.target.closest('[data-theme-btn]')){const d=html.dataset.theme==='dark'?'light':'dark';html.dataset.theme=d;set('abboud_theme',d);draw()}
},true);
// الطباعة: على ورق أبيض دائمًا، والقوائم المطويّة مفتوحة
let inkTheme='';addEventListener('beforeprint',()=>{inkTheme=inkTheme||html.dataset.theme;html.dataset.theme='light';app.querySelectorAll('details.more').forEach(d=>{d.open=true})});addEventListener('afterprint',()=>{if(inkTheme)html.dataset.theme=inkTheme;inkTheme=''});
/* ———————— حفظ المادة على الجهاز ————————
   الصفحة هنا خارج مجلد المادة، فلا يسمعها عامل خدمتها. نُسجّله (فيحفظ ملفات الدروس عند تثبيته)، ثم نضع صفحات الكتاب وتسجيلاته في ذاكرته نفسها (‎-media): يقرؤها هو، ويراها زر الشكل الحالي محفوظة. */
const SAVED='bustan_saved_v1',BS={};
const savedAll=(c,n)=>{const o=J(SAVED,{})||{};if(n)o[c]=n;else delete o[c];set(SAVED,JSON.stringify(o))};
function paintSave(){
 const box=$('#save');if(!box)return;const c=box.dataset.save,x=BS[c]||(BS[c]={ok:!!(J(SAVED,{})||{})[c]}),b=box.querySelector('[data-save-btn]'),bar=box.querySelector('.bar'),cnt=box.querySelector('.cnt'),msg=box.querySelector('.msg');
 box.classList.toggle('ok',!!x.ok&&!x.busy);box.querySelector('.si').innerHTML=A.ic(x.ok&&!x.busy?'check':'save');box.querySelector('h3').textContent=x.ok&&!x.busy?'المادة محفوظة على هذا الجهاز':'احفظ المادة على هذا الجهاز';
 box.querySelector('.about').hidden=!!(x.busy||x.ok);b.disabled=!!x.busy;b.textContent=x.busy?'جارٍ الحفظ':x.ok?'تحقّق':x.part?'إكمال الحفظ':'حفظ';
 cnt.hidden=bar.hidden=!(x.busy&&x.n);if(x.n){cnt.textContent=A.AR(x.done)+' من '+A.AR(x.n)+' ملفًا';bar.firstChild.style.width=Math.round(x.done/x.n*100)+'%'}
 if(msg.textContent!==(x.msg||''))msg.textContent=x.msg||'';
 // المتصفح قد يمسح ما حُفظ حين تضيق المساحة: نعدّه مرة عند فتح الصفحة
 if(x.ok&&!x.seen&&window.caches){x.seen=1;const k=A.SAVE[c][0]+'-media',n=(J(SAVED,{})||{})[c];caches.has(k).then(h=>h?caches.open(k).then(b=>b.keys()).then(a=>a.length):0).then(m=>{if(m<n&&!x.busy){x.ok=false;x.part=m>0;savedAll(c);paintSave()}}).catch(()=>{})}
}
const late=(ms,p,stop)=>{let t;return Promise.race([p,new Promise((ok,no)=>{t=setTimeout(()=>{if(stop)stop();no(Error('late'))},ms)})]).finally(()=>clearTimeout(t))};
async function subjectWorker(base){
 const sw=navigator.serviceWorker;let reg=await sw.getRegistration(base);if(!reg||reg.scope!==base)reg=await sw.register(new URL('sw.js',base).href);// وإلا أعاد عامل الموقع كلّه
 if(reg.active)return;const w=reg.installing||reg.waiting;
 await late(9e4,new Promise((ok,no)=>{const f=()=>{if(w.state==='activated')ok();else if(w.state==='redundant')no(Error('worker'))};w.addEventListener('statechange',f);f()}));
}
async function save(c){
 const x=BS[c]||(BS[c]={}),y=A.splitCode(c),en=CATALOG.entries.find(e=>e.grade===y.g&&e.subject===y.s);if(x.busy||!en)return;
 const end=(msg,ok)=>{x.busy=false;x.ok=!!ok;x.seen=1;x.part=!ok&&x.done>0;x.msg=msg;savedAll(c,ok?x.n:0);paintSave()};
 x.done=x.n=0;
 if(!navigator.serviceWorker||!window.caches)return end('هذا المتصفح لا يحفظ المواد. جرّب كروم أو سفاري.');
 if(navigator.onLine===false){x.msg='لا يوجد إنترنت الآن. اتصل ثم حاول مرة أخرى.';paintSave();return}
 x.busy=true;x.msg='نجهّز الحفظ. أبقِ هذه الصفحة مفتوحة.';paintSave();
 let full=false;
 try{
  const base=new URL('../'+en.path,location.href).href;await subjectWorker(base);
  const r=await late(3e4,fetch(new URL('media.js',base).href,{cache:'no-cache'})),t=(r.ok?await r.text():'').match(/^\s*window\.MEDIA\s*=\s*(\[[\s\S]*\]);?\s*$/),list=t?[...new Set(JSON.parse(t[1]))].filter(u=>/^(?:bookimg|audio)\/[^?#]+$/.test(u)&&!/\.\.|%2e/i.test(u)):[];
  if(!list.length)throw Error('index');
  const box=await caches.open(A.SAVE[c][0]+'-media');x.n=list.length;let at=0;paintSave();
  const one=async()=>{while(at<list.length&&!full){const u=new URL(list[at++],base).href;try{if(!await box.match(u)){const stop=new AbortController(),res=await late(45e3,fetch(u,{cache:'reload',signal:stop.signal}),()=>stop.abort());if(!res.ok)throw Error('http');await late(45e3,box.put(u,res),()=>stop.abort())}x.done++;paintSave()}catch(e){if(e&&e.name==='QuotaExceededError')full=true}}};
  await Promise.all([one(),one(),one(),one()]);
 }catch(e){return end('لم يبدأ الحفظ. تأكد من الإنترنت ثم حاول مرة أخرى.')}
 if(x.done===x.n)return end('اكتمل الحفظ. يمكنك فتح الدروس بدون إنترنت.',true);
 end(full?'لا توجد مساحة كافية على الجهاز. أفرغ بعض المساحة ثم أكمل الحفظ.':'حُفظ '+A.AR(x.done)+' من '+A.AR(x.n)+' ملفًا. اضغط «إكمال الحفظ» حين يتحسّن الإنترنت.');
}
/* ———————— الرئيسية بدون إنترنت ————————
   ملفات هذه الصفحة ليست في قائمة sw.js (كي لا ينزّلها من لا يستعملها)، فنطلبها بهدوء بعد الفتح: يحفظها عامل الخدمة حين تمرّ عليه. ومعها الأشجار حين تكبر مرحلة. ونعيدها بعد كل إصدار جديد لأنه يبدأ ذاكرة فارغة. */
let warming=false;
async function warm(){
 const sw=navigator.serviceWorker,net=navigator.connection;if(warming||!ready||!sw||!sw.controller||navigator.onLine===false||net&&net.saveData)return;warming=true;
 const own=[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(e=>e.src||e.href).filter(u=>/\/home\/|\/live-merge\.js/.test(u)),d=html.dataset.theme==='dark'?'n':'d',art=['hills','grass','wall'].map(n=>'art/'+n+'-'+d+'.webp');
 try{model().rows.forEach(r=>[r.stage,Math.min(4,r.stage+1)].forEach(g=>art.push('art/'+(g<2?'any-'+g:r.s+'-'+g)+'-'+d+'.webp')))}catch(e){}
 for(const u of new Set(['./',...own,...art,...Object.values(A.ZAY),'img/gate.webp','img/drop.webp',...CATALOG.subjects.map(s=>'img/icon-'+s.id+'.webp')]))try{await (await fetch(u)).blob()}catch(e){break}
 warming=false;
}
if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('controllerchange',()=>setTimeout(warm,3000));
// رقم الأهل: القفل نفسه المستخدم في الصف الثالث ورياضيات ٦ و٨ (bustan_parent)، ومعه مهلة بعد خمس محاولات.
const latin=v=>String(v||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim();
app.addEventListener('submit',async e=>{
 const f=e.target.closest('form[data-pin]');if(!f)return;e.preventDefault();
 const a=f.querySelector('#pin1'),b=f.querySelector('#pin2'),say=(t,x)=>{const p=f.querySelector('.msg');p.textContent='';p.textContent=t;x.value='';x.focus()},v=latin(a.value);
 if(!/^\d{4,6}$/.test(v))return say('اكتبوا من ٤ إلى ٦ أرقام.',a);
 if(b){if(latin(b.value)!==v)return say('الرقمان غير متطابقين.',b);if(PROFILES.hasParent()){draw(true);return}await PROFILES.setParent(v);opened=true;draw(true);return}
 const wait=PROFILES.lockedFor('parent');if(wait)return say('محاولات كثيرة. انتظروا '+A.AR(Math.ceil(wait/1000))+' ثانية.',a);
 if(!await PROFILES.checkParent(v)){PROFILES.fail('parent');return say('الرقم غير صحيح. حاولوا مرة أخرى.',a)}
 PROFILES.clearFails('parent');opened=true;draw(true);
});
dlg.addEventListener('close',()=>{const h=$('#h');if(h)h.focus({preventScroll:true})});
let from=location.hash.slice(1).split('/')[0];
addEventListener('hashchange',()=>{const v=view(),same=A.splitCode(v)&&v===from;if(!A.VIEWS[v]&&!A.splitCode(v))return;from=v;if(v!=='report')opened=false;
 if(same){draw();const t=$('.seg [aria-current]');if(t)t.focus({preventScroll:true});return}// الجزء الثاني من المادة نفسها: نبقى في مكاننا
 pickGrade();draw(true)});
addEventListener('pageshow',e=>{if(e.persisted){if(ready&&!stillOwns())changed();else draw()}});
['bustan-rules','bustan:progress-restored'].forEach(n=>addEventListener(n,()=>draw()));
addEventListener('bustan-roster',()=>{if(!window.GARDEN_OK())location.replace('../?hub=1');else draw()});// لم يعد الحساب مشرفًا
addEventListener('storage',e=>{if(ready&&[null,'bustan_session','bustan_owner','bustan_profiles','bustan_transition','bustan_restore'].includes(e.key)&&!stillOwns()){changed();return}if(!e.key||/bustan_journal_v1$|^bustan_p_/.test(e.key))draw()});
// المحتوى المنشور من لوحة الإدارة (دروس مخفية أو عناوين معدّلة): ننتظره ثانية ونصف على الأكثر، كما في entry.js
const file=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.body.append(s)});
const live=()=>Promise.race([file('../live-merge.js?v=lm6').then(()=>file('../content-live/index-current.js')).catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);
(async()=>{
 try{
  if(!await PROFILES.ready||!PROFILES.current()){location.replace('../login.html');return}
  me=PROFILES.current();owner=me.id;OUT=A.outline(BUSTAN_LESSONS.subjects,window.BUSTAN_UNITS);await live();ready=true;trialBar();pickGrade();draw();html.dataset.ready='1';html.dataset.entry='student';loadSchool();setTimeout(warm,3000);// entry: تنتظرها app-install.js
 }catch(e){location.replace('../?change=1')}
})();
})();
