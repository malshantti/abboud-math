// واجهة خفيفة لمواد العربية والعلوم، تستخدم محتوى المادة وأصولها المحلية.
(function(){
'use strict';
const A=window.APP,C=window.CFG,U=window.UNITS,{R,S,esc,ic,ar}=A;
const science=C.subject==='science'||!!C.lesmode;
// الشريط الجانبي يحمل هوية زيتون نفسها في مادتي الرياضيات والإنجليزية.
const side=A.$('.tabs .side');
const utilityLinks=[...side.querySelectorAll('a')].map(a=>a.outerHTML).join('');
side.className='side-brand';
side.innerHTML='<a href="#/home"><span class="brand-symbol"><img src="../../assets/brand/logo-mascot-sm.webp" width="44" height="58" alt=""></span><span>بستان التعلّم<small>نزرع الفهم، ونحصد المعرفة</small></span></a><div class="class-label">'+esc(C.title)+'<span>المنهاج الفلسطيني</span></div><div class="subject-utilities">'+utilityLinks+'</div>';
const caption=document.createElement('span');caption.className='nav-caption';caption.textContent='بستانك الصغير';side.after(caption);
// اسم الطالب في الشريط الجانبي (كما في تقرير التعلّم).
try{const nm=profileName();const sn=A.$('#side-name');if(sn)sn.textContent=nm||'ضيف';const av=A.$('.student-avatar');if(av)av.textContent=Array.from((nm||'ضيف').trim())[0]||'ض';}catch(e){}
const sections=[['read','القِراءَة','book'],['poem','النَّصُّ الشِّعْرِيّ','feather'],['grammar','القَواعِد','puzzle'],['balagha','البَلاغَة','star'],['imla','الإِمْلاء','pen'],['khatt','الخَطّ','quill'],['taabir','التَّعْبير','pen']];
const title=u=>science?u.t:(u.sec.read||Object.values(u.sec)[0]).t;
const items=u=>science?u.les.map(l=>({key:l.id,t:l.t,href:'#/u/'+l.id,icon:l.sim?'flask':'book',pg:l.pg})):sections.filter(([k])=>u.sec[k]).map(([k,t,icon])=>({key:u.id+':'+k,t,href:'#/u/'+u.id+'/'+k,icon,pg:u.sec[k].pg}));
const partName=p=>p===1?'الجزء الأول':'الجزء الثاني';
const unitName=u=>(u.made?'وحدة إضافية':'الوحدة '+ar(science?+u.id.slice(1):u.n))+' · '+partName(u.part);
A.scopeUnits=id=>id==='all'?U:U.filter(u=>u.id===(id||U[0].id));
const scopeSelect=(id,route)=>'<div class="scope"><label for="unit-scope">اختر الوحدة</label><select id="unit-scope" data-route="'+route+'">'+U.map(u=>'<option value="'+u.id+'"'+(u.id===id?' selected':'')+'>'+esc(unitName(u)+' — '+title(u))+'</option>').join('')+'<option value="all"'+(id==='all'?' selected':'')+'>جميع الوحدات — مراجعة شاملة</option></select></div>';
const banner=(tag,h,description,image)=>'<header class="explore-hero"><div><span class="eyebrow">'+tag+'</span><h1>'+esc(h)+'</h1><p>'+description+'</p></div><img src="img/'+image+'.webp?v=sp1" alt="" width="148" height="148" decoding="async"></header>';
// لوحة الصف الخامس على تصميم الصف الثامن: نفس المحرّك والبيانات، بواجهة لوحة تحكم.
// سلّم المستويات نسخة من core.js (lvl/LV) لأنّهما غير مكشوفين في window.APP.
const LV=['بذرة','برعم','شتلة','غصن','شجيرة','شجرة','زيتونة','بستان'];
const lvlG5=()=>{let l=1,need=100,x=S.xp;while(x>=need&&l<99){x-=need;l++;need=Math.round(need*1.25)}return{l,x,need}};
const subjName={math:'الرياضيات',arabic:'اللغة العربية',english:'اللغة الإنجليزية',science:'العلوم'}[C.subject]||C.title;
const unitIcons={math:['target','compass','chart','star'],arabic:['book','feather','pen','star'],english:['book','globe','speaker','star'],science:['flask','atom','cell','leaf']}[C.subject]||['book','compass','chart','star'];
const arrow='<span class="nav-arrow" aria-hidden="true">'+ic('arrow','ic')+'</span>';
const sparkle='<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false" style="vertical-align:-1px"><path d="M8 0l1.8 6.2L16 8l-6.2 1.8L8 16l-1.8-6.2L0 8l6.2-1.8z" fill="currentColor"/></svg>';
const leafSvg='<svg viewBox="0 0 24 24" width="16" height="16" style="vertical-align:-3px" aria-hidden="true" focusable="false"><path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z" fill="currentColor" opacity=".85"/><path d="M5 19c4-4 7-7 10-11" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
const searchSvg='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const profileName=()=>{try{const s=JSON.parse(localStorage.getItem('bustan_session')||'null');const p=window.PROFILES&&PROFILES.list().find(x=>x.id===(s&&s.id));return p?p.name:''}catch(e){return''}};
let query='',curPart=1,unitFallback=false;
const unitStats=u=>{const ii=items(u);const d=ii.filter(i=>(S.done[i.key]||0)>=70).length;return{ii,d,pct:ii.length?Math.round(d/ii.length*100):0}};
const nextLesson=()=>{const all=U.flatMap(u=>items(u).map(i=>({u,i})));const nx=all.find(x=>(S.done[x.i.key]||0)<70);return{next:nx?nx.i:all[0].i,nextUnit:nx?nx.u:all[0].u,allDone:!nx}};
const courseCard=u=>{const st=unitStats(u),n=u.made?1:science?+u.id.slice(1):u.n;
 return '<a class="course-card course-'+((n-1)%4)+'" href="#/unit/'+u.id+'"><div class="course-top"><span class="course-symbol">'+ic(unitIcons[(n-1)%4],'ic')+'</span><span class="course-number">'+(u.made?'وحدة إضافية':'الوحدة '+ar(n))+'</span><span class="course-arrow" aria-hidden="true">'+ic('arrow','ic')+'</span></div><h3>'+esc(title(u))+'</h3><p>'+(n=>n===1?'قسم واحد':n===2?'قسمان':n<=10?ar(n)+' أقسام':ar(n)+' قسمًا')(st.ii.length)+' <span>·</span> '+(st.d?'المتقن منها '+ar(st.d):'بانتظار أول خطوة')+'</p><div class="course-progress" role="progressbar" aria-label="إتقان '+esc(title(u))+'" aria-valuenow="'+st.pct+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+st.pct+'%"></i></div><div class="course-foot"><span>'+(st.pct?'أكمل ما بدأته':'اكتشف الوحدة')+'</span><b>'+(st.pct?ar(st.pct)+'%':'')+'</b></div></a>';};
const coursesHTML=p=>{const list=U.filter(u=>u.part===p).filter(u=>!query||title(u).includes(query)||items(u).some(i=>i.t.includes(query)));return list.length?list.map(courseCard).join(''):'<div class="course-empty">لم نجد وحدة بهذا الاسم. جرّب اسم درس أو وحدة أخرى.</div>';};
R.home=function(part){
 query='';const p=part==='2'?2:1;curPart=p;
 const name=profileName()||'ضيف';
 const tk=new Date(),tkStr=tk.getFullYear()+'-'+(tk.getMonth()+1)+'-'+tk.getDate();
 const daily=(S.days||{})[tkStr]||0,goal=50,dpct=Math.min(100,Math.round(daily/goal*100));
 const L=lvlG5(),rank=Math.min(8,1+Math.floor((L.l-1)/2)),lname=LV[Math.min(LV.length-1,Math.floor((L.l-1)/2))];
 const all=U.flatMap(items),mastered=all.filter(i=>(S.done[i.key]||0)>=70).length;
 const nx=nextLesson(),cta=nx.allDone?{href:'#/play',text:'راجع ما أتقنت'}:{href:nx.next.href,text:(S.done[nx.next.key]||0)>0?'أكمل الدرس':'ابدأ الدرس'};
 let h='<div class="dashboard">';
 h+='<div class="welcome-row"><div><div class="eyebrow"><span class="tiny-leaf" aria-hidden="true">'+sparkle+'</span> تعلّم كل يوم</div><h1>أهلًا '+esc(name)+'، <span>ما الدرس التالي؟</span></h1><p>دروس '+subjName+' للصف الخامس وفق المنهاج الفلسطيني.</p></div><button type="button" class="map-link" id="map-link">'+ic('compass','ic')+' <span>خريطة رحلتي</span> '+arrow+'</button></div>';
 h+='<div class="dashboard-grid"><div class="learning-column">';
 h+='<section class="garden-hero" aria-labelledby="garden-heading"><img class="garden-art" src="../../g8/math/img/zaytoun-garden-v2.webp" alt="زيتون في قرية بين أشجار الزيتون ومسارات الاكتشاف" width="1536" height="1024" fetchpriority="high"><div class="garden-copy"><span class="hero-label"><i></i> الدرس التالي</span><h2 id="garden-heading">نتعلّم '+subjName+'<br><span>خطوة بعد خطوة.</span></h2><p>من الفكرة الأولى إلى التمارين العامة،<br>وفق ترتيب الكتاب المدرسي.</p><a class="garden-cta" href="'+cta.href+'">'+cta.text+' '+arrow+'</a><span class="hero-footnote">'+ic('compass','ic')+' خطوتك التالية جاهزة</span></div><span class="art-caption">ابدأ من هنا <span aria-hidden="true">'+sparkle+'</span></span></section>';
 h+='<div class="quick-actions"><a class="quick-action" href="#/play"><span class="quick-icon sun-icon">'+ic('compass','ic')+'</span><span><b>مغامرة اليوم</b><small>تعلّم باللعب</small></span>'+arrow+'</a><a class="quick-action" href="#/lab"><span class="quick-icon lab-icon">'+ic('flask','ic')+'</span><span><b>جرّبها بيدك</b><small>الفكرة أوضح في المختبر</small></span>'+arrow+'</a><a class="quick-action" href="#/basics"><span class="quick-icon review-icon">'+ic('book','ic')+'</span><span><b>أساس أقوى</b><small>راجع الأساسيات</small></span>'+arrow+'</a></div>';
 h+='<section class="courses-section" aria-labelledby="courses-heading"><div class="section-heading"><div><span class="eyebrow">من فكرة… إلى مهارة</span><h2 id="courses-heading">ماذا سنكتشف اليوم؟</h2></div><a href="#/home/'+(p===1?2:1)+'" class="text-link">'+partName(p===1?2:1)+' '+arrow+'</a></div>';
 h+='<div class="course-controls"><div class="semester-tabs" aria-label="أجزاء الكتاب"><button type="button" data-part="1" aria-pressed="'+(p===1)+'" class="'+(p===1?'active':'')+'">الجزء الأول</button><button type="button" data-part="2" aria-pressed="'+(p===2)+'" class="'+(p===2?'active':'')+'">الجزء الثاني</button></div><label class="course-search">'+searchSvg+'<input id="course-search" type="search" placeholder="ابحث عن درس…" aria-label="ابحث في وحدات الجزء" value=""></label></div>';
 h+='<div class="course-grid" id="course-grid" aria-live="polite">'+coursesHTML(p)+'</div>';
 h+='<a class="basics-strip" href="#/basics"><span class="basics-icon">'+ic('leaf','ic')+'</span><span><b>الجذور القوية تصنع شجرة قوية</b><small>راجع الأساسيات، وانطلق بثقة في دروسك.</small></span><span class="basics-link">نقوّي الأساس '+arrow+'</span></a></section>';
 h+='<section class="adventure-section" aria-labelledby="adventure-heading"><div class="section-heading"><div><span class="eyebrow">الفهم خارج صفحات الكتاب</span><h2 id="adventure-heading">مساحة صغيرة للمغامرة</h2></div><a href="#/play" class="text-link">كل المغامرات '+arrow+'</a></div><div class="adventure-grid"><a class="story-card" href="#/play"><img src="../../g8/math/img/zaytoun-garden-v2.webp" alt="قرية الزيتون" width="1536" height="1024" loading="lazy"><div><span class="story-tag">تعلّم باللعب</span><h3>مغامرة صغيرة</h3><p>طابق المفاهيم، واختبر فهمك، وحلّ مسائل من الوحدة.</p><span>ابدأ المغامرة '+arrow+'</span></div></a><a class="story-card lab-story" href="#/lab"><img src="img/zaytoun-discovery-v2.webp" alt="زيتون يكتشف الفكرة" width="1536" height="1024" loading="lazy"><div><span class="story-tag">اكتشف وجرّب</span><h3>الفكرة أمام عينيك</h3><p>غيّر القيم، ولاحظ النتيجة.</p><span>افتح المختبر '+arrow+'</span></div></a></div></section>';
 h+='<footer class="garden-footer"><span>'+leafSvg+' زيتون</span> نزرع الفهم، ونحصد المعرفة <span></span></footer>';
 h+='</div><aside class="growth-column" aria-label="تقدّمك وأهدافك">';
 h+='<section class="daily-card"><div class="aside-heading"><h2>قطاف اليوم</h2><span class="aside-icon">'+ic('target','ic')+'</span></div><p>قليلٌ كل يوم، كثيرٌ مع الوقت.</p><div class="daily-ring" style="--progress:'+(dpct*3.6)+'deg"><div><b>'+(daily?ar(daily):'صفر')+'<span> / '+ar(goal)+'</span></b><small>نقطة اليوم</small></div></div><div class="goal-message">'+(dpct>=100?'حققت هدف اليوم. أحسنت.':daily?'تقدّمك مستمر.':'ابدأ بالدرس الأول.')+'</div><a class="aside-button" href="'+cta.href+'">'+(dpct>=100?'نكتشف المزيد':'نزرع أول خطوة')+' '+arrow+'</a></section>';
 h+='<section class="level-card"><div class="aside-heading"><h2>شجرتك تكبر</h2><span class="level-badge">'+ic('leaf','ic')+'</span></div><div class="level-detail"><span><b>المستوى '+ar(L.l)+'</b><small>'+lname+'</small></span><img src="../../g6/math/img/rank-'+rank+'.webp" alt="شارة مستواك" width="58" height="58"></div><div class="level-track" role="progressbar" aria-label="نقاط المستوى" aria-valuenow="'+L.x+'" aria-valuemin="0" aria-valuemax="'+L.need+'"><i style="width:'+Math.round(L.x/L.need*100)+'%"></i></div><div class="level-meta"><span>إلى المستوى التالي</span><b>'+(L.x?ar(L.x):'صفر')+' / '+ar(L.need)+' نقطة</b></div><div class="growth-stats"><span><b>'+(mastered?ar(mastered):'صفر')+'</b><small>أقسام متقنة</small></span><span><b>'+(S.streak?ar(S.streak):'صفر')+'</b><small>أيام متتالية</small></span></div></section>';
 h+='<section class="coach-note"><span class="note-tape" aria-hidden="true"></span><img src="img/zaytoun-think.webp" alt="زيتون يفكّر" width="105" height="124" loading="lazy"><span class="handwritten">زيتون يقول لك</span><h3>«ليس مطلوبًا أن تعرف الإجابة فورًا،<br>المهم تجرّب تفهم.»</h3><p>الغلط بداية فكرة جديدة،<br>لنكتشفها معًا.</p></section>';
 h+='<a class="next-step-card" href="'+cta.href+'"><span class="eyebrow">خطوتك القادمة</span><span class="next-step-icon">'+ic('compass','ic')+'</span><b>'+esc(nx.allDone?'راجع ما أتقنت':nx.next.t)+'</b><small>'+esc(nx.allDone?'مراجعة شاملة لما تعلّمته':title(nx.nextUnit))+'</small>'+arrow+'</a>';
 h+='</aside></div></div>';return h;
 };
R.unit=function(id){const u=U.find(x=>x.id===id);
 if(!u){unitFallback=true;return '<p class="mut">لم نجد هذه الوحدة. <a href="#/home">ارجع إلى الدروس</a></p>';}
 unitFallback=false;const st=unitStats(u),n=u.made?1:science?+u.id.slice(1):u.n,tone=u.part===1?3:2;
 const next=st.ii.find(i=>(S.done[i.key]||0)<70),begun=st.ii.some(i=>(S.done[i.key]||0)>0),nextHref=next?next.href:'#/test/'+u.id;
 let h='<div class="unit-hub unit-tone-'+tone+'"><div class="unit-breadcrumb"><a href="#/home">رحلتي</a><span aria-hidden="true">/</span><a href="#/home/'+u.part+'">'+partName(u.part)+'</a><span aria-hidden="true">/</span><b>'+(u.made?'وحدة إضافية':'الوحدة '+ar(n))+'</b></div>';
 h+='<header class="unit-intro"><div class="unit-intro-copy"><span class="unit-kicker">كل فكرة جديدة تُبنى على ما قبلها</span><h1>'+esc(title(u))+'</h1><p>'+(st.ii.length===1?'قسم واحد':st.ii.length===2?'قسمان':ar(st.ii.length)+' أقسام')+'، وخطوات صغيرة تقرّبك من الفهم.</p><a class="unit-start" href="'+nextHref+'">'+(!next?'جاهز لاختبار الوحدة؟':begun?'أكمل الوحدة':'ابدأ الوحدة')+' '+arrow+'</a></div><span class="unit-emblem" aria-hidden="true">'+ic(unitIcons[(n-1)%4],'ic')+'<span class="unit-emblem-note">خطوة بخطوة</span></span></header>';
 h+='<div class="unit-layout"><section class="unit-lessons" aria-labelledby="unit-lessons-heading"><div class="unit-section-heading"><h2 id="unit-lessons-heading">طريقك في هذه الوحدة</h2><span>كل درس، فكرة جديدة.</span></div><div class="unit-lesson-list">'+st.ii.map((l,i)=>{const dn=S.done[l.key]||0,mastered=dn>=70,hasBegun=dn>0,cta=mastered?'راجع':hasBegun?'أكمل':'ابدأ';
  return '<a class="unit-lesson-row '+(mastered?'lesson-mastered':'')+'" href="'+l.href+'" aria-label="'+esc(cta+': '+l.t)+'"><span class="lesson-step">'+(mastered?ic('check','ic'):ar(i+1))+'</span><div class="lesson-row-copy"><small>الدرس '+ar(i+1)+(l.pg?' · كتاب الطالب · ص '+A.bookPage(u,l.pg):'')+'</small><h3>'+esc(l.t)+'</h3><span class="lesson-state">'+ic(mastered?'check':'book','ic')+' '+(mastered?'متقن':hasBegun?'قيد التعلّم':'درس جديد')+'</span></div><span class="lesson-cta '+(mastered?'lesson-cta-mastered':hasBegun?'lesson-cta-learning':'')+'" aria-hidden="true">'+cta+' '+ic('arrow','ic')+'</span></a>';}).join('')+'</div>';
 h+='<a class="unit-exam" href="#/test/'+u.id+'"><span class="unit-exam-icon">'+ic('trophy','ic')+'</span><div><span>تمارين عامة</span><h3>اختبار الوحدة</h3><p>أسئلة من دروس الوحدة · حتى '+ar(12)+' سؤالًا</p></div><span class="exam-action">ابدأ الاختبار '+arrow+'</span></a>';
 h+='<div class="unit-reading"><details><summary>'+ic('book','ic')+' من الكتاب <small>صفحات الدروس في كتاب الطالب</small></summary><ul>'+st.ii.map(l=>'<li>'+esc(l.t)+(l.pg?' — ص '+A.bookPage(u,l.pg):'')+'</li>').join('')+'</ul></details></div></section>';
 h+='<aside class="unit-aside" aria-label="تقدّم الوحدة وخطوتك التالية"><section class="unit-progress-panel"><span class="unit-kicker">قطاف هذه الوحدة</span><div class="unit-progress-number"><b>'+(st.pct?ar(st.pct):'صفر')+(st.pct?'<span>%</span>':'')+'</b><span>'+(st.d?ar(st.d):'صفر')+' من '+ar(st.ii.length)+'<small>أقسام متقنة</small></span></div><div class="unit-progress-track" role="progressbar" aria-label="إتقان الوحدة" aria-valuenow="'+st.pct+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+st.pct+'%"></i></div><p>'+(st.d?'تابع من حيث توقفت.':'الدرس الأول هو نقطة البداية. لنبدأ.')+'</p></section>';
 h+='<section class="unit-next"><img src="img/zaytoun-read.webp" alt="زيتون يقرأ معك" width="170" height="200" loading="lazy"><span class="unit-kicker">خطوتك القادمة</span><h2>'+(next?esc(next.t):'اجمع أفكارك في الاختبار')+'</h2><p>خذ فكرة واحدة كل مرة. زيتون معك في الطريق.</p><a href="'+nextHref+'">'+(next?'نتعلّم معًا':'ابدأ الاختبار')+' '+arrow+'</a></section></aside></div>';
 h+='<footer class="adventure-footer">'+ic('leaf','ic')+' كل درس تتقنه يمهّد للدرس الذي يليه.</footer></div>';return h;
};
R.after_unit=function(){const lbl=A.$('#page-label');if(lbl)lbl.textContent=unitFallback?'رحلتي':'دروس الوحدة';A.$$('.tabs a[data-t]').forEach(x=>x.classList.toggle('on',x.dataset.t==='home'));};

const oldPlay=R.play,oldLab=R.lab,oldBasics=R.basics;
function cards(html,kind,scope){
 const t=document.createElement('template');t.innerHTML=html;
 // المختبر قد يعرض أكثر من مجموعة (محاكاة، تدريبات، أنشطة الكتاب، ورشة): نُبقيها كلها مع عناوينها.
 const grids=[...t.content.querySelectorAll('.grid')];if(!grids.length)return html;
 grids.forEach(grid=>{
 grid.classList.add('activity-grid');
 grid.querySelectorAll('.tile').forEach((tile,i)=>{
  const href=tile.getAttribute('href'),id=href.split('/').pop(),heading=tile.querySelector('b');
  if(kind==='play'){
   const visual=tile.querySelector('.ti');const poses={match:'read',tf:'teacher',calc:'think',review:'encourage',verses:'read',irab:'think',mixed:'celebrate'};
   visual.innerHTML='<img src="img/zaytoun-'+(poses[id]||'think')+'.webp?v=sp1" alt="" width="104" height="128" loading="lazy">';
  }
  if(kind==='play'){
   tile.href=href+'/'+scope;
   if(science&&id==='calc'&&!A.scopeUnits(scope).some(u=>u.les.some(l=>(A.gen.NUM[l.id]||[]).length))){tile.remove();return;}
   if(science&&id==='tf')tile.querySelector('small').textContent='صواب أم خطأ؟ راجع حقائق من نطاق المراجعة الذي تختاره.';
   if(!science&&id==='mixed')tile.querySelector('small').textContent='أسئلة منوّعة من نطاق المراجعة الذي تختاره.';
   if(!science&&id==='irab')tile.querySelector('small').textContent='تدريب مهاري عام في الإعراب مناسب لصفك.';
  }
  const badge=document.createElement('span');badge.className='activity-label';badge.textContent=kind==='play'&&id==='irab'&&!science?'مهارة عامة':kind==='lab'?'اكتشف وجرّب':kind==='basics'?'مهارة أساسية':'تحدٍّ تدريبي';
  tile.insertBefore(badge,heading);
  const end=document.createElement('span');end.className='activity-start';end.innerHTML=(kind==='lab'?'افتح النشاط':'ابدأ التدريب')+ic('arrow');tile.append(end);
  tile.style.setProperty('--delay',Math.min(i,5)*35+'ms');
 });
 });
 const full=grids.filter(g=>g.querySelector('.tile'));
 return full.map(g=>{const h=g.previousElementSibling;return (full.length>1&&h&&h.tagName==='H3'?'<h3 class="activity-group">'+h.innerHTML+'</h3>':'')+g.outerHTML}).join('');
}
R.play=function(scope){scope=scope==='all'||U.some(u=>u.id===scope)?scope:U[0].id;
 return banner('تعلّم باللعب','مغامرة صغيرة، وفكرة تثبت',science?'طابق المفاهيم، واختبر فهمك، وحل مسائل من الوحدة التي تختارها.':'طابق المفردات، وأكمل الأبيات، وراجع ما تعلّمته في الوحدة التي تختارها.','zaytoun-celebrate')+scopeSelect(scope,'play')+cards(oldPlay(),'play',scope)+'<p class="source-note">'+ic('book')+' هذه تدريبات إضافية من الموقع، وليست نقلًا لأسئلة الكتاب.</p>';
};
R.lab=function(){return banner('مساحة للاكتشاف',science?'الفكرة أمام عينيك':'جرّب اللغة بيديك',science?'غيّر القيم، ولاحظ النتيجة. افتح النشاط لتجد الدرس المرتبط به.':'ورشة للهمزة والإعراب والإملاء والخط. اختر المهارة التي تريد تقويتها.',science?'zaytoun-discovery-v2':'zaytoun-teacher')+cards(oldLab(),'lab')+'<p class="source-note">'+ic('eye')+(science?'رسوم تعليمية مبسّطة؛ تُراجع المصطلحات والتفاصيل في كتاب الطالب.':'أنشطة مهارية مساندة، ويُرجع إلى الكتاب في ضبط النصوص.')+'</p>';};
R.basics=()=>banner('أساس أقوى','نتقن الأساس، ثم نتقدّم',science?'مهارات تساعدك على فهم التجربة وقراءة النتائج.':'مهارات لغوية تساعدك على القراءة والكتابة بثقة.','zaytoun-teacher')+cards(oldBasics(),'basics');
const oldLesson=R.u;
R.u=function(...args){const html=oldLesson(...args),lesson=A.gen.LES.find(l=>l.id===args[0]);return (lesson?A.bookText(lesson,html):html)+'<p class="source-note">'+ic('book')+(C.lesmode?'الدروس وصفحاتها المصوّرة وأسئلة الكتاب منقولة من كتاب الطالب (المنهاج الفلسطيني، '+partName(lesson&&lesson.u.part||1)+'). ملخّص الأفكار والأسئلة المولّدة الإضافية من إعداد بستان التعلّم.':science?'الأفكار والمصطلحات من محتوى كتاب الطالب. الأشكال المرفقة مقتطفات من الكتاب، وزر التدريب يفتح أسئلة إضافية مولّدة.':'صفحات كتاب الطالب هي المرجع في رسم الكلمات وضبطها. زر التدريب يفتح أسئلة إضافية من الموقع.')+'</p>';};
const oldAfterLab=R.after_l;
R.after_l=function(...args){if(oldAfterLab)oldAfterLab(...args);
 A.$$('#sim svg g[data-z],#sim svg g[data-p]').forEach(g=>{
  const name=g.textContent.trim();g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',g.hasAttribute('data-z')?'العنصر '+name:'الكوكب '+name);
  g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
 });
};
document.addEventListener('change',e=>{if(e.target.id==='unit-scope')location.hash='#/'+e.target.dataset.route+'/'+e.target.value;});
// النصوص الديناميكية داخل المحاكاة تُحدّث بعد التوجيه أيضًا.
let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{A.digits(A.$('#app'));queued=false;});});
observer.observe(A.$('#app'),{childList:true,subtree:true,characterData:true});
document.addEventListener('click',e=>{const b=e.target.closest('[data-part]');if(b){location.hash='#/home/'+b.dataset.part;return}const m=e.target.closest('#map-link');if(m){const h=A.$('#courses-heading');if(h)h.scrollIntoView({behavior:'smooth',block:'start'})}});
document.addEventListener('input',e=>{if(e.target.id!=='course-search')return;query=e.target.value.trim();const g=A.$('#course-grid');if(g)g.innerHTML=coursesHTML(curPart);});
})();

