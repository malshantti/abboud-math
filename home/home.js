/* رئيسية الطالب الجديدة «البستان»: كل مادة شجرة تكبر مع دروسها، والدرس التالي، وقائمة واحدة من خمسة أقسام.
   للعرض فقط: تقرأ التقدّم من learner.js وjournal.js، ولا تكتب في أي مفتاح تقدّم.
   تكتب: bustan_last (كما تفعل entry.js عند فتح مادة)، وabboud_theme، وbustan_garden_seen (آخر مرحلة رآها الطفل لكل شجرة).
   الآن خلف مفتاح تجربة للمشرف وحده (index.html هنا وفي الجذر). الحساب والرسم (GARDEN) بلا DOM، فتختبرهما tests/garden-home.cjs. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GARDEN=api})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P={home:'M4 11 12 4l8 7v9h-5v-6H9v6H4z',book:'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zm0 0v14',lab:'M9 3h6M10 3v6l-5.4 9A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-3L14 9V3M7.5 15h9',cup:'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.5 5 4 5M16 6h4c0 3-1.5 5-4 5M12 14v4M8 20h8',family:'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 12a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM2.5 20c0-3.3 2.2-6 5.5-6s5.5 2.7 5.5 6M15.5 15c3 0 5 2 5 5',
 star:'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',next:'M19 12H5M11 6l-6 6 6 6',left:'M15 5l-7 7 7 7',lock:'M7 10.5h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5.5a2 2 0 0 1 2-2zM8 10.5V8a4 4 0 0 1 8 0v2.5',drop:'M12 3.5c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.300 2.500-6.300 6-10.500z',task:'M9 4h6v3H9zM9 5.500H6V20h12V5.500h-3M9 13l2 2 4-4',users:'M4 8h13l-3-3M20 16H7l3 3',info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.500v.2',out:'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10',
 sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400',moon:'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${P[n]}"/></svg>`;
const SHORT={math:'الرياضيات',arabic:'العربية',english:'الإنجليزية',science:'العلوم',life:'الحياة'};
const STAGE=['بذرة','نبتة','شتلة','مزهرة','مثمرة'],GREW=['','نبتت البذرة!','صارت النبتة شتلة!','أزهرت الشجرة!','أثمرت الشجرة!'];
const NAV=[['home','home','الرئيسية'],['subjects','book','موادي'],['lab','lab','المختبر'],['awards','cup','إنجازاتي'],['family','family','للأهل']];
const DAYS=['سبت','أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة'];
const plural=(n,one,two,few,many)=>n===1?one:n===2?two:n%100>=3&&n%100<=10?AR(n)+' '+few:AR(n)+' '+many;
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
 const started=Object.values(sums).filter(x=>ok(x.subject)&&(x.done>0||x.lastLesson||x.updatedAt)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 let cont=null,fresh=false;const last=o.j&&o.j.last;
 const card=(x,l)=>Object.assign({code:x.subject,s:splitCode(x.subject).s,full:full(splitCode(x.subject).s),grade:x.grade,done:x.done},l);
 if(last&&ok(last.subject)){const p=pick(sums[last.subject],last.lesson);if(p)cont=card(sums[last.subject],p)}
 if(!cont)for(const x of started){const p=pick(x);if(p){cont=card(x,p);break}}
 if(!cont){const r=rows.find(r=>!r.lock&&sums[r.code]&&sums[r.code].nextLesson);if(r){cont=card(sums[r.code],sums[r.code].nextLesson);cont.resume=false;fresh=true}}
 const today=started.filter(x=>!cont||x.subject!==cont.code).map(x=>card(x,pick(x)||{title:'أتممت دروس المادة كلّها',href:null}));
 const st=o.st||{streak:0,stars:0,activeToday:false};
 return{G,gname:(C.grades.find(x=>x.id===G)||{}).name||'',band:band(G),name:o.me&&o.me.name||'',greet:o.preview?'':o.me&&o.me.name||'',avatar:o.avatar||'',account:!!o.acct,rows,cont,fresh,today,isNew:!started.length,stars:st.stars||0,streak:st.streak||0,activeToday:!!st.activeToday,week:week(o.j,st,o.now||Date.now()),school:o.school||null,dark:!!o.dark};
}

/* ———————— الرسم (نصوص HTML) ———————— */
const up=h=>'../'+String(h||'').replace(/^\/+/,'');
const SUBSCRIBE='/account/subscribe',ACCOUNT='/account';
const tree=(m,s,g,day)=>`<img class="tree g${g}" src="art/${g<2?'any-'+g:s+'-'+g}-${m.dark&&!day?'n':'d'}.webp" width="400" height="450" alt="" decoding="async">`;
const icon=s=>`<img class="ico" src="img/icon-${s}.webp" width="58" height="58" alt="">`;
const ZAY={read:'../assets/img/zaytoun-read.webp',think:'../assets/img/zaytoun-think.webp',celebrate:'../assets/img/zaytoun-celebrate.webp',encourage:'img/zaytoun-encourage.webp',teacher:'img/zaytoun-teacher.webp'};
const zay=(p,c)=>`<img class="zay ${c||'idle'}" src="${ZAY[p]}" alt="" decoding="async">`;
const head=(t,p,z)=>`<header class="head"><div><h1 id="h" tabindex="-1">${t}</h1><p>${p}</p></div>${zay(z)}</header>`;
const cloud=(x,y,s,c)=>`<g class="cloud ${c}"><path transform="translate(${x} ${y}) scale(${s})" d="M10 34a14 14 0 0 1 3-27A20 20 0 0 1 51 4a15 15 0 0 1 24 12 9.500 9.500 0 0 1-1 18z" class="c1"/><path transform="translate(${x} ${y}) scale(${s})" d="M10 34a14 14 0 0 1-8-7c6 3 14 2 19-1 8 5 18 5 26 0 8 4 20 4 30-2a9.500 9.500 0 0 1-3 10z" class="c2"/></g>`;
const back=m=>`<div class="hills"></div><svg class="sky" viewBox="0 0 900 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">${cloud(400,26,.62,'a')}${cloud(268,96,.5,'b')}</svg>${m.dark?`<div class="flies" aria-hidden="true">${Array.from({length:9},(_,i)=>`<i style="left:${8+(i*41)%86}%;top:${46+(i*17)%30}%;animation-delay:${(i*.55).toFixed(2)}s"></i>`).join('')}</div>`:''}`;
const count=r=>r.d?`${AR(r.d)} من ${AR(r.n)}`:'لم تبدأ بعد';
const li=(href,s,body,attrs,pic)=>`<li><a class="li" href="${esc(href)}"${s?` data-subject="${s}"`:''}${attrs||''}>${pic||(s?icon(s):'')}<span class="grow">${body}</span>${ic('left')}</a></li>`;
const go=r=>r.lock?SUBSCRIBE:up(r.path);
const code=(c,lock)=>lock?'':` data-code="${esc(c)}"`;
function contCard(m){
 const c=m.cont;
 if(!c){const lock=m.rows.length&&m.rows.every(r=>r.lock);
  return `<section class="go" aria-labelledby="nx"><div class="txt"><h2 id="nx">${lock?'المواد مقفلة حاليًا':'أتممت كل الدروس!'}</h2><p class="unit">${lock?'تقدّمك محفوظ. تُفعّل المواد من صفحة الاشتراك.':'راجع ما تعلّمت من موادك.'}</p></div>${zay(lock?'teacher':'celebrate')}<a class="btn" href="${lock?SUBSCRIBE:'#subjects'}">${lock?'اشترك':'موادي'} ${ic('next')}</a></section>`}
 const lead=m.fresh?'ابدأ رحلتك مع '+c.full:c.resume?'أكمل من حيث توقفت في '+c.full:'الدرس التالي في '+c.full,verb=c.resume?'أكمل الدرس':m.fresh?'ابدأ':'الدرس التالي';
 return `<section class="go" aria-labelledby="nx"><div class="txt"><p class="sub">${icon(c.s)}<span>${esc(lead)}${c.grade!==m.G?'، '+esc('الصف '+AR(c.grade)):''}</span></p><h2 id="nx" dir="auto">${esc(c.title)}</h2>${c.unit?`<p class="unit" dir="auto">${esc(c.unit)}</p>`:''}</div>${zay('encourage')}<a class="btn" id="go"${code(c.code)} href="${esc(up(c.href))}" aria-describedby="nx">${verb} ${ic('next')}</a></section>`;
}
function weekCard(m){
 const t=m.streak?`سلسلة أيامك: ${daysW(m.streak)}. ${m.activeToday?'تعلّمت اليوم.':'درس واحد اليوم يزيدها.'}`:'درس واحد اليوم يبدأ سلسلة أيامك.';
 return `<section class="card"><header><h2>أيام هذا الأسبوع</h2></header><ul class="week">${m.week.map(d=>`<li class="${d.on?'on':''}${d.now?' now':''}"><i>${d.on||d.now?ic('drop'):''}</i>${d.name}<span class="sr">${d.on?'، تعلّمت':''}${d.now?'، اليوم':''}</span></li>`).join('')}</ul><p class="muted small">${t}</p></section>`;
}
function schoolCard(m){
 const s=m.school;if(!s)return '';
 const n=s.pending,t=s.soon?'اختبار يُغلق قريبًا':s.new?'اختبار جديد بانتظارك':plural(n,'مهمّة واحدة بانتظارك','مهمّتان بانتظارك','مهام بانتظارك','مهمّة بانتظارك');
 return `<section class="card hw">${ic('task')}<div class="grow"><h3>واجباتي من المدرسة</h3><p>${t}</p></div><a class="btn line sm" href="${esc(s.url)}">فتح</a></section>`;
}
const VIEWS={
 home(m){
  const early=m.band==='early',who=m.greet?'أهلًا '+esc(m.greet)+'، ':'أهلًا بك، ';
  const hi=`<div class="${early?'hey':'hello'}"><h1 id="h" tabindex="-1">${who}${m.isNew?'هنا بستانك':'بستانك يكبر'}</h1><p>كل درس مكتمل يكبّر شجرة مادّته.</p></div>`;
  const N=m.rows.length;
  const steps=m.rows.map((r,i)=>`<li><a class="step${r.lock?' off':''}" style="--n:${i};--i:${N-1-i};--j:${1-i%2}" data-subject="${r.s}"${code(r.code,r.lock)} href="${esc(go(r))}" aria-label="${esc(r.full)}: ${r.lock?'مقفلة، اشترك لفتحها':r.d?count(r)+' درسًا، '+STAGE[r.stage]:'لم تبدأ بعد'}">${tree(m,r.s,r.stage)}<span class="wall">${icon(r.s)}<b>${esc(r.short)}</b><span class="num">${r.lock?ic('lock')+'مقفلة':count(r)+(r.d?'<em>درسًا</em>':'')}</span></span></a></li>`).join('');
  const garden=`<section class="scene${early?'':' first'}" aria-label="بستاني">${back(m)}${early?'':hi}<ul class="steps" style="--cols:${N}">${steps}</ul></section>`;
  const t=m.today.slice(0,6),today=t.length?`<section class="card"><header><h2>اليوم</h2></header><ul class="list">${t.map(x=>li(x.href?up(x.href):up(x.code.replace('-','/')+'/'),x.s,`<b dir="auto">${esc(x.title)}</b><small>${esc(x.full)}${x.href?x.resume?'، أكمل الدرس':'، الدرس التالي':''}</small>`,code(x.code))).join('')}</ul></section>`:'';
  return `${early?hi+contCard(m)+garden:garden+contCard(m)}${schoolCard(m)}<div class="two">${today}${weekCard(m)}</div>`},
 subjects(m){return `${head('موادي',esc(m.gname),'read')}<section class="card"><ul class="list">${m.rows.map(r=>li(go(r),r.s,`<b>${esc(r.full)}</b><small>${r.lock?'مقفلة حاليًا. فعّلها من صفحة الاشتراك.':r.d?count(r)+' درسًا':'لم تبدأ بعد'}</small>${r.d&&!r.lock?`<span class="bar"><i style="width:${Math.max(3,Math.round(r.d/r.n*100))}%"></i></span>`:''}`,code(r.code,r.lock))).join('')}</ul></section><a class="btn line sm self" href="../?change=1">كل المواد والصفوف</a>`},
 lab(m){const R=m.rows.filter(r=>!r.lock);return `${head('المختبر','أي مادة نجرّب اليوم؟','think')}${R.length?`<section class="card"><ul class="list">${R.map(r=>li(up(r.path)+'#/lab',r.s,`<b>مختبر ${esc(r.full)}</b>`,code(r.code))).join('')}</ul></section>`:locked()}`},
 awards(m){const R=m.rows.filter(r=>!r.lock),how=['لم تبدأ بعد','أول درس','١٥٪ من الدروس','٤٠٪ من الدروس','٧٠٪ من الدروس'];
  return `${head('إنجازاتي',m.stars?'معك '+starsW(m.stars)+' من كل المواد.':'أول درس يعطيك أول نجمة.','celebrate')}<section class="card"><header><h2>كيف تكبر الشجرة</h2></header><ul class="grow5">${how.map((t,i)=>`<li>${tree(m,'math',i,1)}<b>${STAGE[i]}</b><small>${t}</small></li>`).join('')}</ul></section>${R.length?`<section class="card"><header><h2>أشجاري</h2></header><ul class="list">${R.map(r=>li(up(r.path)+(m.G>2?'#/ach':''),r.s,`<b>${esc(r.full)}</b><small>${STAGE[r.stage]}</small>`,code(r.code),`<span class="pic">${tree(m,r.s,r.stage,1)}</span>`)).join('')}</ul></section>`:''}`},
 family(m){const R=m.rows.filter(r=>!r.lock),row=(i,h,b,s)=>li(h,'',`<b>${b}</b><small>${s}</small>`,'',`<span class="pic">${ic(i)}</span>`);
  return `${head('للأهل',[m.name,m.gname].filter(Boolean).map(esc).join('، '),'teacher')}<div class="two">${R.length?`<section class="card"><header><h2>تقارير المواد</h2></header><ul class="list">${R.map(r=>li(up(r.path)+'#/report',r.s,`<b>${esc(r.full)}</b><small>${r.d?count(r)+' درسًا':'لم تبدأ بعد'}</small>`,code(r.code))).join('')}</ul></section>`:''}<section class="card"><header><h2>الحساب</h2></header><ul class="list">${m.account?row('family',ACCOUNT,'إدارة الأبناء','الصف والمواد والاشتراك'):''}${row('users','../login.html?switch=1','تبديل المستخدم','اختيار طفل آخر')}${row('info','../?welcome=1','عن بستان التعلّم','الصفحة التعريفية')}${row('out','../login.html?logout=1','خروج','ما أُنجز يبقى محفوظًا')}</ul></section></div>`}
};
const locked=()=>`<section class="card"><p>المواد مقفلة حاليًا. فعّلها من صفحة الاشتراك.</p><p class="self" style="margin-top:14px"><a class="btn" href="${SUBSCRIBE}">اشترك</a></p></section>`;
function shell(m,view){
 const v=VIEWS[view]?view:'home',item=([id,i,t])=>`<li><a href="#${id}"${id===v?' aria-current="page"':''}>${ic(i)}<span>${t}</span></a></li>`,items=NAV.map(item).join('');
 const chip=m.stars?`<span class="chip stars">${ic('star')}<span>${AR(m.stars)}</span><span class="sr"> من النجوم</span></span>`:'',brand='<a class="brand" href="#home"><img src="../assets/brand/logo-mascot-sm.webp" width="40" height="53" alt=""><span>بستان التعلّم</span></a>',theme=`<button type="button" class="round" data-theme-btn aria-label="${m.dark?'الوضع النهاري':'الوضع الليلي'}">${ic(m.dark?'sun':'moon')}</button>`,av=m.avatar?`<img src="${esc(m.avatar)}" width="44" height="44" alt="">`:ic('family');
 return `<div class="app"><aside class="side">${brand}<nav aria-label="التنقّل الرئيسي"><ul class="nav">${items}</ul></nav><div class="foot-side"><div class="row">${chip}${theme}</div><a class="who" href="#family">${av}<span>${esc(m.name)}<small>${esc(m.gname)}</small></span></a></div></aside><div class="col"><div class="top">${brand}<span class="end">${chip}${theme}<a class="round" href="#family" aria-label="${esc(m.name)}، حساب الطفل">${av}</a></span></div><main class="main${v==='home'&&m.band!=='early'?' flush':''}" id="main"><div class="in">${VIEWS[v](m)}</div></main></div></div><nav class="tabs" aria-label="التنقّل"><ul>${items}</ul></nav>`;
}
/* الشجرة التي كبرت منذ آخر زيارة. seen: {code: مرحلة}؛ مادة لم تُسجَّل بعد لا يُحتفل بها. */
function grown(m,seen){
 const up=m.rows.filter(r=>!r.lock&&seen&&typeof seen[r.code]==='number'&&r.stage>seen[r.code]);
 return up.find(r=>m.cont&&r.code===m.cont.code)||up[0]||null;
}
const COL=['#ffc533','#86c04a','#4f9130','#f58a1c','#d3304a'];
const party=(m,r)=>`<div class="party"><div class="hills"></div>${tree(m,r.s,r.stage)}${zay('celebrate','jump')}<div class="leafs" aria-hidden="true">${Array.from({length:14},(_,i)=>`<i style="left:${(i*37)%100}%;animation-delay:${((i%7)*.18).toFixed(2)}s;background:${COL[i%5]}"></i>`).join('')}</div></div><h2 id="dt" tabindex="-1">${GREW[r.stage]}</h2><p class="muted">${esc(r.full)}: ${count(r)} درسًا</p><button type="button" class="btn" data-close>العودة إلى البستان</button>`;
return{AR,esc,stage,band,week,build,shell,grown,party,pickLesson,VIEWS,NAV,STAGE,ART:Object.keys(SHORT)};
});

/* ———————— في الصفحة ———————— */
(function(){
'use strict';
if(typeof document==='undefined'||!document.getElementById('app'))return;
const A=window.GARDEN,$=s=>document.querySelector(s),app=$('#app'),dlg=$('#dlg'),html=document.documentElement;
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},J=(k,d)=>{try{const v=JSON.parse(get(k));return v==null?d:v}catch(e){return d}};
const PREVIEW='padmin';let me=null,owner=null,school=null,ready=false,shown='';
// الملف نفسه ما زال مفتوحًا؟ (قاعدة welcome.js: تبويب آخر قد يفتح طالبًا مختلفًا، والكتابة الجارية لا تُحسب)
const stillOwns=()=>{try{if(get('bustan_transition')||get('bustan_restore'))return true;const s=JSON.parse(get('bustan_session')||'null');return !!s&&!s.pending&&s.id===owner&&get('bustan_owner')===owner&&PROFILES.list().some(p=>p.id===owner)}catch(e){return true}};
function changed(){ready=false;app.innerHTML='<main class="main" id="main"><div class="in"><section class="card"><h1 id="h" tabindex="-1">تغيّر ملف الطالب</h1><p style="margin:8px 0 16px">فُتح ملف آخر في تبويب ثانٍ. اختر ملفك للمتابعة، وتقدّمك محفوظ.</p><a class="btn" href="../login.html?switch=1">اختيار الملف</a></section></div></main>';$('#h').focus()}
const grade=acct=>acct?+acct.grade||0:+(get('bustan_grade')||0)||(J('bustan_last',{})||{}).grade||0;
function model(){
 const acct=PROFILES.roster()?PROFILES.accountStudent(me.id):null,j=JOURNAL.read(),rules=window.BUSTAN_RULES||J('bustan_rules',null),hide=rules&&Array.isArray(rules.hidden)?rules.hidden:[];
 return A.build({C:CATALOG,L:LEARNER,read:c=>LEARNER.read(c),grade:grade(acct),me,acct,avatar:PROFILES.avatarSrc(me.avatar,'../'),ent:(g,s)=>acct?PROFILES.entitlement(me.id,g,s):'ok',hidden:(g,s)=>hide.includes('g'+g+'-'+s),j,st:JOURNAL.view(),school,preview:me.id===PREVIEW,dark:html.dataset.theme==='dark'});
}
const view=()=>location.hash.slice(1).split('?')[0]||'home';
function draw(focus){
 if(!ready)return;
 let m;try{m=model()}catch(e){location.replace('../?change=1');return}
 if(!m.G||!m.rows.length){location.replace('../?change=1');return}// لا صف بعد، أو صف بلا مواد: القائمة الحالية تشرح ذلك
 const v=A.VIEWS[view()]?view():'home',out=A.shell(m,v);
 document.body.dataset.band=m.band;document.title=(A.NAV.find(n=>n[0]===v)||A.NAV[0])[2]+' | بستان التعلّم';
 if(out!==shown){const at=document.activeElement,key=at&&app.contains(at)?at.getAttribute('href')||(at.hasAttribute('data-theme-btn')?'theme':at.id==='h'?'h':null):null,old=shown;shown=out;app.innerHTML=out;
  if(old&&!focus&&key){const el=key==='h'?$('#h'):[...app.querySelectorAll(key==='theme'?'[data-theme-btn]':'a')].find(e=>(key==='theme'||e.getAttribute('href')===key)&&e.offsetParent);if(el)el.focus({preventScroll:true})}}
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
 sel.onchange=()=>{set('bustan_grade',sel.value);draw()};
}
document.addEventListener('click',e=>{
 if(ready&&e.target.closest('a,button')&&!e.target.closest('#trial')&&!stillOwns()){e.preventDefault();e.stopImmediatePropagation();changed();return}
 const a=e.target.closest('a[data-code]');
 if(a){const m=/^g(\d+)-([a-z]+)$/.exec(a.dataset.code),x=m&&CATALOG.entries.find(y=>y.grade===+m[1]&&y.subject===m[2]);if(x)set('bustan_last',JSON.stringify({grade:x.grade,subject:x.subject,path:x.path,t:Date.now()}));return}
 if(e.target.closest('[data-close]')){dlg.close();return}
 if(e.target.closest('[data-theme-btn]')){const d=html.dataset.theme==='dark'?'light':'dark';html.dataset.theme=d;set('abboud_theme',d);draw()}
},true);
dlg.addEventListener('close',()=>{const h=$('#h');if(h)h.focus({preventScroll:true})});
addEventListener('hashchange',()=>{if(A.VIEWS[view()])draw(true)});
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
  me=PROFILES.current();owner=me.id;await live();ready=true;trialBar();draw();html.dataset.ready='1';loadSchool();
 }catch(e){location.replace('../?change=1')}
})();
})();
