// واجهة الصفّ الثالث فوق المحرّك المشترك: رحلتي (الوحدات والدروس)، صفحة الدرس وخطواته «ابدأ الدرس»،
// التدريب بزرّ «تحقّق»، اختبار الوحدة، اختبار تحديد المستوى الاختياري، الأساسيّات، المغامرات، والمختبر «أجرّب».
(function(){
'use strict';
const A=window.APP,G=window.G3,X=window.G3X||{},C=window.CFG,R=A.R,S=A.S;
const {esc,ic,quiz,shuffle,pick,ar}=A;
const ORD=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة','الحادية عشرة','الثانية عشرة','الثالثة عشرة','الرابعة عشرة','الخامسة عشرة','السادسة عشرة','السابعة عشرة','الثامنة عشرة','التاسعة عشرة','العشرون','الحادية والعشرون','الثانية والعشرون','الثالثة والعشرون','الرابعة والعشرون','الخامسة والعشرون','السادسة والعشرون','السابعة والعشرون','الثامنة والعشرون','التاسعة والعشرون','الثلاثون'];
// رقم الوحدة كما في الكتاب، من معرّفها: يبقى نفسه إن أُخفيت وحدة قبلها أو تغيّر الترتيب.
const UNO=u=>ORD[+u.id.slice(1)-1]||'',UNM=u=>u.made?'وحدة إضافية':'الوحدة '+UNO(u);
const LES=[];G.units.forEach(u=>u.les.forEach(l=>{l.u=u;LES.push(l)}));
const find=id=>LES.find(l=>l.id===id);
// حلقة التعلّم (loop.js): الإتقان ٨٠٪ من المحاولة الأولى، وما أُتقن بالقاعدة القديمة يبقى متقنًا.
const LP=window.G3LOOP||null,isM=k=>A.mastered?A.mastered(k):(S.done[k]||0)>=80;
const img=n=>'../shared/img/zaytoun-'+n+'.webp';
// أسئلة الدرس: الثابتة من المحتوى + المولَّدة (للرياضيات)
// اختبار الدرس عشرة أسئلة: أسئلة الكتاب أوّلًا، ويكمّلها مولّد الدرس إن وُجد (الرياضيات)، وإلّا فكلّ أسئلة الدرس.
// كلّ سؤال يحمل درسه (from) وخطوة الشرح التي تعلّمه (st)، ليعرضها الاختبار بعد الخطأ ولتعود في «نراجع».
// إن لم يكن في درسه خطوة تشرحه (خطوات تعليمات فقط) فقصّة الوحدة التي يسأل عنها (sl: درس القصّة، st: خطوتها)، وإلّا st=-1 بلا زرّ.
const tagQ=l=>q=>{const o=Object.assign({},q,{from:l.id,st:LP?LP.stepFor(l,q):-1});
 if(LP&&o.st<0&&l.u){const s=LP.storyFor(l.u.les,q);if(s){o.st=s.st;if(s.id!==l.id)o.sl=s.id}}return o};
// درس «مراجعة» (l.mix: دروس وحدته): أسئلته من تلك الدروس بالتساوي، وفي الدرس الذي له مولّد نصفها من أسئلة الكتاب ونصفها مولَّد.
// يُسجَّل السؤال لدرس المراجعة (from)، ويفتح زرّ «اقرأ الشرح» خطوة الدرس الذي جاء منه (sl).
const real=l=>!l.mix;
function mixQs(l,n){n=n||(LP?LP.QUIZ_N:10);const src=shuffle(l.mix.map(find).filter(Boolean)),out=[];if(!src.length)return out;
 src.forEach((s,i)=>{const k=Math.floor(n/src.length)+(i<n%src.length?1:0);if(!k)return;const g=s.gen&&X.gen&&X.gen[s.gen],st=shuffle(s.qs||[]),take=g?st.slice(0,Math.ceil(k/2)):st;
  const qs=LP?LP.pickQuiz(take,g||null,k):(g?take.concat(Array.from({length:k},()=>Object.assign(g(),{g:1}))):st).slice(0,k);qs.forEach(q=>{const o=tagQ(s)(q);if(!o.sl)o.sl=s.id;o.from=l.id;out.push(o)})});
 return LP?LP.pickQuiz(out,null,out.length):shuffle(out)}
function lesQs(l,n){if(l.mix)return mixQs(l,n);const g=l.gen&&X.gen&&X.gen[l.gen];
 if(LP)return LP.pickQuiz(l.qs||[],g||null,n||LP.QUIZ_N).map(tagQ(l));
 let q=(l.qs||[]).slice();if(g){for(let i=0;i<12;i++)q.push(g())}
 q=shuffle(q);const seen=new Set();q=q.filter(x=>{const k=x.q+'|'+x.o[x.a];if(seen.has(k))return false;seen.add(k);return true});return q.slice(0,n||10).map(tagQ(l))}
// كلّ أسئلة الدرس الثابتة وثلاثة مولَّدة: مخزون جولة «نراجع» (الأسئلة الخاطئة تُختار منه أوّلًا).
// مخزون «نراجع» لدرس المراجعة: مخزون كلّ دروسه، فيعود السؤال الذي أخطأ فيه الطفل أوّلًا.
function poolOf(l){if(l.mix)return shuffle(l.mix.map(find).filter(s=>s&&!s.mix).flatMap(s=>poolOf(s).map(q=>Object.assign(q,{sl:q.sl||s.id,from:l.id}))));const g=l.gen&&X.gen&&X.gen[l.gen],out=shuffle(l.qs||[]);if(g)for(let i=0;i<3;i++){try{out.push(Object.assign({},g(),{g:1}))}catch(e){}}return out.map(tagQ(l))}
// خطوة الشرح التي يفتحها زرّ «اقرأ الشرح مرّة أخرى» في الاختبار.
C.stepOf=q=>{const l=q&&find(q.sl||q.from),s=l&&Number.isInteger(q.st)&&q.st>=0?l.steps[q.st]:null;return s?{h:s.h,b:s.b,say:s.say}:null};
const lessonQuiz=l=>quiz(lesQs(l),{key:l.id,title:l.t,back:'#/u/'+l.id,loop:'lesson'});
// «نراجع»: الدروس التي حان موعد مراجعتها (دون الإتقان، أو فيها خطأ) بعد ١ ثمّ ٣ ثمّ ٧ أيّام.
const dueLes=()=>LP?LP.dueList(S,Date.now(),LES.map(l=>l.id)).map(find).filter(Boolean):[];
function startReview(){const r=LP.reviewPick(S,Date.now(),id=>{const l=find(id);return l?poolOf(l):[]},LES.map(l=>l.id));if(!r.qs.length)return;
 const names={};r.ids.forEach(id=>{const l=find(id);if(l)names[id]=l.t});quiz(shuffle(r.qs),{title:'نراجع',back:'#/home',loop:'spaced',review:true,names})}
const waitLine=n=>n===1?'درس واحد ينتظر المراجعة':n===2?'درسان ينتظران المراجعة':LP.lessonsLabel(n)+' تنتظر المراجعة';
function reviewCard(){const due=dueLes();if(!due.length)return '';const shown=due.slice(0,LP.REVIEW_LESSONS);
 return '<section class="review-card" aria-labelledby="rv-t"><span class="rv-ic" aria-hidden="true">'+ic('swap')+'</span><div class="rv-txt"><h2 id="rv-t">نراجع</h2><p>'+waitLine(due.length)+': '+shown.map(l=>esc(l.t)).join('، ')+(due.length>shown.length?'…':'')+'</p></div>'+
  '<button type="button" class="btn" id="rvgo">نراجع الآن <span aria-hidden="true">←</span></button></section>'}
C.sections=()=>LES.map(l=>({key:l.id,name:l.t,href:'#/u/'+l.id})).concat(G.units.map(u=>({key:'T:'+u.id,name:'اختبار الوحدة: '+u.t,href:'#/test/'+u.id})));
const bk=(pg)=>pg?'<span class="tag">'+ic('feather')+' كتاب الطالب ص '+pg+'</span>':'';
// ———— رحلتي ————
// لوحة بتصميم الصفّ السادس: ترحيب، الدرس التالي فوق صورة البستان، اختصارات، الوحدات، ثمّ «قطاف اليوم» و«شجرتك تكبر»
const GOAL=50;
const who=()=>{try{return (localStorage.getItem('bustan_student_name')||'').trim()}catch(e){return ''}};
R.home=function(){const m=A.mastery(S.done),nm=who();
 const next=LES.find(l=>!isM(l.id)),all=!next,nl=next||LES[0],began=LES.some(l=>S.done[l.id]!=null||S.seen[l.id]);
 let h='<div class="g3-dash"><div class="welcome-row"><div><span class="eyebrow">'+ic('leaf')+' تعلّم كلّ يوم</span><h1>أهلًا'+(nm?' '+esc(nm):'')+'، <span>ما الدرس التالي؟</span></h1><p>'+esc(G.name)+' · '+(m.lessons?'أتقنت '+m.lessons+' من '+m.total+' درسًا':'لم تُتقن درسًا بعد')+'</p></div>'+
  '<button type="button" class="map-link" id="tomap">'+ic('compass')+'<span>خريطة رحلتي</span></button></div><div class="dashboard-grid"><div class="learning-column">';
 // الدرس التالي
 h+='<section class="garden-hero"><img class="garden-art" src="'+img('garden-v2')+'" alt="" width="900" height="600"><div class="garden-copy"><span class="hero-label"><i></i>'+(all?'أتقنت كلّ الدروس':'الدرس التالي<em> · '+UNM(nl.u)+'</em>')+'</span>'+
  '<h2>'+(all?'رائع! <span>راجع ما تعلّمته.</span>':esc(nl.t)+(nl.t!==nl.u.t?'<span>'+esc(nl.u.t)+'</span>':''))+'</h2>'+
  '<a class="garden-cta" href="'+(all?'#/adv/review':'#/u/'+nl.id)+'">'+(all?'مراجعة ذكيّة':began?'أكمل التعلّم':'ابدأ الدرس')+' <span aria-hidden="true">←</span></a>';
 if(!S.seen.place)h+='<a class="hero-footnote" href="#/place">'+ic('compass')+' لست متأكّدًا من أين تبدأ؟ اختبار قصير لتحديد البداية</a>';
 else if(S.seen.place!=='skip'){const u=G.units.find(x=>x.id===S.seen.place);if(u)h+='<a class="hero-footnote" href="#/place">'+ic('compass')+' نقترح أن تبدأ من '+UNM(u)+'. أعد الاختبار</a>'}
 h+='</div></section>';
 h+=reviewCard();
 // اختصارات
 const QA=[['#/basics','book','sun','الأساسيات','بطاقات قلّابة واختبار قصير'],['#/play','compass','review','المغامرات','سباق وألعاب ومراجعة'],['#/lab','lab','lab','المختبر','جرّب الفكرة بنفسك']];
 h+='<div class="quick-actions">'+QA.map(q=>'<a class="quick-action" href="'+q[0]+'"><span class="quick-icon '+q[2]+'-icon">'+ic(q[1])+'</span><span><b>'+q[3]+'</b><small>'+q[4]+'</small></span><span aria-hidden="true">←</span></a>').join('')+'</div>';
 // الوحدات ودروسها
 h+='<section class="g3-units-sec" id="g3-map"><div class="section-heading"><div><span class="eyebrow">'+esc(G.term)+'</span><h2>خريطة رحلتي</h2></div></div>';
 G.units.forEach((u,ui)=>{if(u.part)h+='<div class="part-h">'+esc(u.part)+'</div>';const d=u.les.filter(l=>isM(l.id)).length;
  h+='<div class="unit-band b'+(ui%4)+'" id="unit-'+u.id+'"><div><small>'+UNM(u)+' · '+(d?d+'/'+u.les.length:(u.les.length===1?'درس واحد':u.les.length===2?'درسان':u.les.length+' دروس'))+'</small><b>'+esc(u.t)+'</b></div><a href="#/u/'+u.les[0].id+'">افتح</a></div><div class="path">';
  u.les.forEach(l=>{const ok=isM(l.id);h+='<div class="node-w"><a class="node '+(ok?'done':'')+'" href="#/u/'+l.id+'" aria-label="'+esc(l.t)+(ok?' (متقن)':'')+'">'+ic(ok?'check':l.lab?'lab':'book')+'</a>'+esc(l.t)+'</div>'});
  h+='<div class="node-w"><a class="node '+(isM('T:'+u.id)?'done':'')+'" href="#/test/'+u.id+'" style="border-radius:18px" aria-label="اختبار الوحدة'+(isM('T:'+u.id)?' (متقن)':'')+'">'+ic('trophy')+'</a>اختبار الوحدة</div></div>'});
 h+='</section></div>';
 // قطاف اليوم وشجرتك تكبر
 const got=S.days[A.today()]||0,pc=Math.min(100,Math.round(got/GOAL*100)),L=A.lvl(),ri=Math.min(A.LV.length-1,Math.floor((L.l-1)/2));
 h+='<aside class="growth-column"><section class="daily-card"><div class="aside-heading"><h2>قطاف اليوم</h2><span class="aside-icon">'+ic('leaf')+'</span></div><p>اجمع '+ar(GOAL)+' نقطة كلّ يوم.</p>'+
  '<div class="daily-ring" style="--progress:'+(pc*3.6)+'deg" role="img" aria-label="'+ar(got)+' من '+ar(GOAL)+' نقطة اليوم"><div><b>'+(got?ar(Math.min(got,999)):'صفر')+'<span>/'+ar(GOAL)+'</span></b><small>نقطة اليوم</small></div></div>'+
  '<p class="goal-message">'+(got>=GOAL?'أحسنت! حقّقت هدف اليوم.':'بقي لك '+ar(GOAL-got)+' نقطة.')+'</p><a class="aside-button" href="'+(all?'#/adv/review':'#/u/'+nl.id)+'">تابع التعلّم <span aria-hidden="true">←</span></a></section>'+
  '<section class="level-card"><div class="aside-heading"><h2>شجرتك تكبر</h2><span class="aside-icon">'+ic('star')+'</span></div><div class="level-detail"><div><b>'+A.LV[ri]+' · المستوى '+ar(L.l)+'</b><small>'+(L.x?ar(L.x):'صفر')+' / '+ar(L.need)+' نقطة للمستوى التالي</small></div><img src="../shared/img/rank-'+(ri+1)+'.webp" alt="" width="56" height="56"></div>'+
  '<div class="level-track" role="img" aria-label="التقدّم نحو المستوى التالي"><i style="width:'+Math.round(L.x/L.need*100)+'%"></i></div>'+
  '<div class="growth-stats"><span><b>'+(S.streak?ar(S.streak):'صفر')+'</b><small>يوم متتالٍ</small></span><span><b>'+(m.lessons?ar(m.lessons):'صفر')+'</b><small>درسًا أتقنته</small></span></div></section></aside></div></div>';
 return h+'<p class="source-note mut small">'+esc(G.source)+'</p>'};
R.after_home=()=>{const b=A.$('#tomap');if(b)b.onclick=()=>{const t=A.$('#g3-map');if(t)t.scrollIntoView({behavior:'smooth',block:'start'})};const rv=A.$('#rvgo');if(rv)rv.onclick=startReview};
// ———— صفحة الدرس ————
R.u=function(id){const l=find(id);if(!l)return R.home();const u=l.u,sc=S.done[id];
 let h='<div class="mut small"><a href="#/home">رحلتي</a> / '+UNM(u)+': '+esc(u.t)+'</div><h2>'+esc(l.t)+'</h2><nav class="tabsec">'+u.les.map(x=>'<a href="#/u/'+x.id+'" class="'+(x.id===id?'on':'')+'">'+esc(x.t)+'</a>').join('')+'</nav>';
 h+='<div class="card hero"><img src="'+img('teacher')+'" alt="" width="80"><div><b>سأتعلّم في هذا الدرس</b><ul class="pts">'+l.goals.map(g=>'<li>'+esc(g)+'</li>').join('')+'</ul>'+bk(l.pg)+'</div></div>';
 h+='<a class="btn big" href="#/s/'+id+'/0">'+ic('play')+' ابدأ الدرس</a>';
 h+='<div class="grid g3-acts" style="margin-top:12px"><button class="tile c1" id="go"><span class="ti">'+ic('compass')+'</span><b>تدرّب</b><small>'+(sc!=null?'أفضل نتيجة: '+sc+'٪'+(isM(id)?' · متقن':''):'عشرة أسئلة مع زرّ «تحقّق»')+'</small></button>'+
  (l.lab&&X.labs&&X.labs[l.lab]?'<a class="tile c2" href="#/l/'+l.lab+(l.labMode?'/'+encodeURIComponent(l.labMode):'')+'"><span class="ti">'+ic('lab')+'</span><b>أجرّب</b><small>'+esc(X.labs[l.lab].t)+'</small></a>':'')+'</div>';
 return h};
R.after_u=id=>{const l=find(id);const g=A.$('#go');if(g)g.onclick=()=>lessonQuiz(l)};
// خطوات الدرس: بطاقة واحدة في كلّ مرّة
R.s=function(id,n){const l=find(id);if(!l)return R.home();n=+n||0;const st=l.steps,s=st[n];if(!s)return location.hash='#/u/'+id,null;
 S.seen[id]=1;A.save();
 const dots='<div class="g3-dots" aria-label="الخطوة '+(n+1)+' من '+st.length+'">'+st.map((_,i)=>'<i class="'+(i<n?'d':i===n?'c':'')+'"></i>').join('')+'</div>';
 let h='<div class="mut small"><a href="#/u/'+id+'">'+esc(l.t)+'</a></div>'+dots+'<div class="card g3-step"><h3>'+esc(s.h)+(s.say?' '+A.say(s.say):'')+'</h3>'+s.b+'</div>';
 if(s.ck)h+='<div class="card g3-ck"><b>'+ic('eye')+' سؤال سريع</b><p class="qq" id="ckq">'+s.ck.q+'</p><div class="chips" role="group" aria-labelledby="ckq">'+shuffle(s.ck.o.map((o,i)=>[o,i])).map(([o,i])=>'<button class="chip big" data-ck="'+i+'">'+o+'</button>').join('')+'</div><div class="readout" id="ckr" role="status" aria-live="polite"></div><div class="g3-recall" id="ckrec" tabindex="-1" hidden></div></div>';
 h+='<div class="row g3-nav">'+(n>0?'<a class="btn alt" href="#/s/'+id+'/'+(n-1)+'">السابق</a>':'')+(n<st.length-1?'<a class="btn" href="#/s/'+id+'/'+(n+1)+'">التالي</a>':'<button class="btn acc" id="go">'+ic('compass')+' تدرّب الآن</button>')+'</div>';
 return h};
R.after_s=(id,n)=>{n=+n||0;const l=find(id),s=l&&l.steps[n];if(!s)return;const g=A.$('#go');if(g)g.onclick=()=>lessonQuiz(l);
 if(s.ck)stepCheck(l,n);
 if(s.init&&X.init&&X.init[s.init])X.init[s.init]()};
// «سؤال سريع» في الخطوة: الخطأ الأوّل يُطفئ الخيار ويعطي تلميحًا من الخطوة نفسها ويعيد عرض محتواها في «نتذكّر»؛
// الخطأ الثاني يُظهر الجواب الصحيح وطريقته. لا مديح بعد خطأ. لمسة خلال ٣٥٠ ملّ ثانية من الظهور، ولمسة خاطئة مكرّرة خلال ٧٠٠، تُهملان.
function stepCheck(l,n){const s=l.steps[n],ck=s.ck,st={misses:0,missAt:null,shownAt:Date.now()},rc=LP?LP.recall(l,n):null,how=LP?LP.method(l,n):(ck.ex||'');
 const chips=A.$$('[data-ck]'),out=A.$('#ckr'),box=A.$('#ckrec'),right=chips.find(x=>+x.dataset.ck===ck.a);
 const say=(html)=>{out.innerHTML=html;A.digits(out)};
 chips.forEach(b=>b.onclick=()=>{if(b.disabled||st.done)return;const ok=+b.dataset.ck===ck.a,v=LP?LP.check(st,ok,Date.now()):{event:ok?'good':st.misses++?'reveal':'hint'};if(!v)return;
  if(ok){chips.forEach(x=>x.disabled=true);b.classList.remove('reveal');b.classList.add('ok');
   say(v.event==='good'?'<b>أحسنت!</b> '+esc(how):v.event==='goodRetry'?'<b>صحيح.</b> '+esc(how):'<b>نعم، هذا هو الجواب.</b>');return}
  b.classList.add('bad');b.disabled=true;
  if(v.event==='hint'){say('<b>ليس بعد.</b> تلميح: '+esc(rc?rc.hint:'اقرأ الشرح مرّة أخرى.'));
   if(rc&&(rc.html||rc.back!=null)){box.innerHTML='<b class="rec-h">'+ic('leaf')+' نتذكّر</b>'+rc.html+(rc.back!=null?'<a class="btn alt rec-back" href="#/s/'+l.id+'/'+rc.back+'">'+ic('book')+' اقرأ '+(rc.story?(/النصّ|النص/.test(s.h)?'النصّ كاملًا':'القصّة كاملةً'):'الشرح كاملًا')+'</a>':'');box.hidden=false;A.digits(box);
    try{box.scrollIntoView({block:'nearest'})}catch(e){}}
   const next=chips.find(x=>!x.disabled);if(next)next.focus({preventScroll:true});return}
  right.classList.add('reveal');right.setAttribute('aria-describedby','ckr');
  say('<b>الجواب الصحيح: '+ck.o[ck.a]+'.</b> '+(how?esc(how):'انظر إلى «نتذكّر» لتعرف السبب.'));
  if(how&&!box.hidden&&LP&&LP.fold(box.textContent).includes(LP.fold(how).slice(0,40)))box.hidden=true;
  right.focus({preventScroll:true})})}
// اختبار الوحدة
R.test=uid=>{const u=G.units.find(x=>x.id===uid);if(!u)return R.home();setTimeout(()=>{let q=[];u.les.filter(real).forEach(l=>q=q.concat(lesQs(l,4)));quiz(shuffle(q).slice(0,12),{key:'T:'+uid,title:'اختبار الوحدة: '+u.t,back:'#/home',loop:'mixed'})},0);return '<p class="mut">جارٍ تحضير اختبار الوحدة…</p>'};
// ———— تحديد المستوى (اختياريّ) ————
let PL=null;
R.place=function(){return '<h2>من أين أبدأ؟</h2><div class="card hero"><img src="'+img('think')+'" alt="" width="80"><div><p>سؤالان من كلّ وحدة. لا يؤثّر الاختبار في نقاطك ولا في الإتقان، ويمكنك تخطّيه.</p></div></div><button class="btn big" id="pgo">'+ic('play')+' ابدأ الاختبار</button><button class="btn alt big" id="pskip" style="margin-top:10px">تخطَّ وابدأ من الوحدة الأولى</button>'};
R.after_place=()=>{A.$('#pskip').onclick=()=>{S.seen.place='skip';A.save();location.hash='#/home'};
 A.$('#pgo').onclick=()=>{const qs=[];G.units.forEach(u=>{const pool=[];u.les.filter(real).forEach(l=>pool.push(...lesQs(l,3)));shuffle(pool).slice(0,2).forEach(q=>qs.push(Object.assign({},q,{unit:u.id})))});
  PL=qs;quiz(qs,{title:'تحديد المستوى',back:'#/placed',review:true})}};
R.placed=function(){const log=S.log[S.log.length-1];let rec=G.units[0];
 // نعيد حساب النتيجة لكل وحدة من آخر محاولة: الوحدة الأولى التي لم تُجب عن سؤاليها بشكل صحيح
 if(PL&&window.__g3wrong){const bad=new Set(window.__g3wrong.map(q=>q.unit));rec=G.units.find(u=>bad.has(u.id))||G.units[G.units.length-1]}
 S.seen.place=rec.id;A.save();PL=null;
 return '<h2>نتيجة تحديد المستوى</h2><div class="card hero"><img src="'+img('celebrate')+'" alt="" width="80"><div><p>نقترح أن تبدأ من <b>'+UNM(rec)+': '+esc(rec.t)+'</b>.</p>'+(log?'<small class="mut">دقّتك: '+log.pc+'٪</small>':'')+'</div></div><a class="btn big" href="#/u/'+rec.les[0].id+'">'+ic('play')+' ابدأ من هنا</a>'};
// ———— الأساسيّات: بطاقات قلّابة ثمّ اختبار ————
// شرح البطاقة في b.ex، مفتاحه وجه البطاقة (content-ex.js لكلّ مادّة)، ويظهر في ملاحظة الاختبار بعد كلّ إجابة مثل q.ex.
R.basics=()=>'<h2>الأساسيات</h2><div class="grid">'+G.basics.map((b,i)=>'<a class="tile c'+(i%4)+'" href="#/b/'+b.id+'"><span class="ti">'+ic(b.ic||'book')+'</span><b>'+esc(b.t)+'</b><small>'+esc(b.d)+'</small></a>').join('')+'</div>';
R.b=id=>{const b=G.basics.find(x=>x.id===id);if(!b)return R.basics();
 return '<div class="mut small"><a href="#/basics">الأساسيات</a></div><h2>'+esc(b.t)+'</h2><p class="mut">اضغط البطاقة لترى الجواب.</p><div class="g3-cards">'+b.cards.map((c,i)=>'<button class="g3-flip'+(b.ltr?' ltr':'')+'" data-f="'+i+'"><span class="f">'+c[0]+(c[2]?' '+A.say(c[2]):'')+'</span><span class="k">'+c[1]+'</span></button>').join('')+'</div><button class="btn big" id="go" style="margin-top:12px">'+ic('play')+' اختبر نفسك</button>'};
R.after_b=id=>{const b=G.basics.find(x=>x.id===id);if(!b)return;A.$$('.g3-flip').forEach(x=>x.onclick=e=>{if(e.target.closest('[data-say]'))return;x.classList.toggle('on')});
 A.$('#go').onclick=()=>{const all=b.cards.map(c=>c[1]);quiz(shuffle(b.cards).slice(0,8).map(c=>({q:(b.ask||'ما الجواب؟')+'<br><b class="'+(b.ltr?'ltr':'')+'">'+c[0]+'</b>',html:true,o:[c[1],...shuffle(all.filter(x=>x!==c[1])).slice(0,3)],a:0,ex:(b.ex&&typeof b.ex[c[0]]==='string'&&b.ex[c[0]])||''})),{key:'b:'+id,title:b.t,back:'#/b/'+id})}};
// ———— المغامرات ————
const ADV=[['race','سباق الدقيقة','أجب عن أكبر عدد من الأسئلة في دقيقة واحدة.','bolt'],['mix','رحلة الوحدات','عشرة أسئلة من كلّ الدروس.','compass'],['match','لعبة المطابقة','صِل كلّ بطاقة بما يناسبها.','puzzle'],['review','مراجعة ذكيّة','أسئلة من الدروس التي تحتاج إلى مراجعة.','leaf']];
R.play=()=>'<h2>المغامرات</h2><div class="grid">'+ADV.map((a,i)=>'<a class="tile c'+i+'" href="#/adv/'+a[0]+'"><span class="ti">'+ic(a[3])+'</span><b>'+a[1]+'</b><small>'+a[2]+'</small></a>').join('')+'</div>';
let RACE=null;
R.adv=id=>{
 if(id==='mix'||id==='review'){setTimeout(()=>{let ls=LES.filter(real);if(id==='review'){const R0=LES.filter(real);ls=R0.filter(l=>S.done[l.id]!=null&&!isM(l.id));if(!ls.length)ls=R0.filter(l=>S.done[l.id]==null);if(!ls.length)ls=R0}
   let q=[];ls.forEach(l=>q=q.concat(lesQs(l,3)));if(!q.length)location.hash='#/play';quiz(shuffle(q).slice(0,10),{key:'adv:'+id,title:id==='mix'?'رحلة الوحدات':'مراجعة ذكيّة',back:'#/play',loop:'mixed'})},0);return '<p class="mut">جارٍ التحضير…</p>'}
 if(id==='match'){const pool=shuffle([].concat(...G.basics.map(b=>b.cards.map(c=>[c[0],c[1],b.ltr]))));const seen=new Set(),pairs=[];for(const p of pool){if(seen.has(p[0])||seen.has(p[1]))continue;seen.add(p[0]);seen.add(p[1]);pairs.push(p);if(pairs.length===4)break}
  RACE={pairs,left:pairs.length};return '<h2>لعبة المطابقة</h2><p class="mut">اختر بطاقة من اليمين ثمّ ما يناسبها من اليسار.</p><div class="g3-match"><div>'+pairs.map((p,i)=>'<button class="chip big'+(p[2]?' ltr':'')+'" data-m="a'+i+'">'+p[0]+'</button>').join('')+'</div><div>'+shuffle(pairs.map((p,i)=>[p,i])).map(([p,i])=>'<button class="chip big" data-m="b'+i+'">'+p[1]+'</button>').join('')+'</div></div><div class="readout" id="mres" hidden></div>'}
 if(id==='race')return '<h2>سباق الدقيقة</h2><div class="card hero"><img src="'+img('encourage')+'" alt="" width="80"><div><p>لديك ٦٠ ثانية. كلّ إجابة صحيحة تزيد نقاطك.</p><p class="mut small">أفضل نتيجة: <b>'+(S.seen.race||0)+'</b></p></div></div><button class="btn big" id="rgo">'+ic('bolt')+' انطلق</button><div id="rbox"></div>';
 return R.play()};
R.after_adv=id=>{
 if(id==='match'){let sel=null;A.$$('[data-m]').forEach(b=>b.onclick=()=>{if(b.disabled)return;const side=b.dataset.m[0];
  if(side==='a'){A.$$('[data-m^=a]').forEach(x=>x.classList.remove('on'));b.classList.add('on');sel=b;return}
  if(!sel)return;const ok=sel.dataset.m.slice(1)===b.dataset.m.slice(1);if(ok){[sel,b].forEach(x=>{x.classList.remove('on');x.classList.add('ok');x.disabled=true});sel=null;if(--RACE.left===0){const r=A.$('#mres');r.hidden=false;r.textContent='أحسنت! طابقت كلّ البطاقات.';S.done['adv:match']=100;A.addXP(20);A.checkAch()}}else{b.classList.add('bad');setTimeout(()=>b.classList.remove('bad'),500)}})}
 if(id==='race'){A.$('#rgo').onclick=()=>{let q=[];LES.filter(real).forEach(l=>q=q.concat(lesQs(l,4)));q=shuffle(q);let i=0,ok=0,t=60;const box=A.$('#rbox');A.$('#rgo').hidden=true;
  const show=()=>{const x=q[i%q.length],oo=shuffle(x.o.map((o,j)=>({o,ok:j===x.a})));box.innerHTML='<div class="card"><div class="row" style="justify-content:space-between"><b>'+ic('bolt')+' <span id="rt">'+ar(t)+'</span> ثانية</b><b>'+ic('trophy')+' '+ar(ok)+'</b></div><div class="qq">'+x.q+'</div><div class="opts">'+oo.map((o,j)=>'<button class="opt" data-r="'+j+'">'+(x.html?o.o:esc(o.o))+'</button>').join('')+'</div></div>';A.digits(box);
   A.$$('[data-r]').forEach(b=>b.onclick=()=>{const good=oo[+b.dataset.r].ok;S.qs++;if(good){ok++;S.ok++}b.classList.add(good?'ok':'bad');setTimeout(()=>{i++;if(t>0)show()},good?250:700)})};
  show();const tm=setInterval(()=>{t--;const e=A.$('#rt');if(e)e.textContent=ar(t);if(t<=0||!A.$('#rbox')){clearInterval(tm);if(!A.$('#rbox'))return;S.seen.race=Math.max(S.seen.race||0,ok);A.addXP(ok*5);S.done['adv:race']=Math.min(100,ok*10);S.log.push({t:Date.now(),k:'adv:race',n:'سباق الدقيقة',pc:Math.min(100,ok*10),lp:1});A.save();A.checkAch();
   box.innerHTML='<div class="card end qz"><img src="'+img('celebrate')+'" alt="" width="110"><h2>انتهى الوقت!</h2><div class="big-n">'+ar(ok)+'</div><p>إجابة صحيحة</p><a class="btn" href="#/play">متابعة</a></div>'}},1000)}}};
// ———— المختبر «أجرّب» ————
R.lab=()=>{const L=X.labs||{};return '<h2>المختبر: أجرّب بنفسي</h2><div class="grid">'+Object.keys(L).map((k,i)=>'<a class="tile c'+(i%4)+'" href="#/l/'+k+'"><span class="ti">'+ic(L[k].ic||'lab')+'</span><b>'+esc(L[k].t)+'</b><small>'+esc(L[k].d)+'</small></a>').join('')+'</div>'};
R.l=(id,mode)=>{const L=(X.labs||{})[id];if(!L)return R.lab();S.seen['lab:'+id]=1;A.save();A.checkAch();return '<div class="mut small"><a href="#/lab">المختبر</a></div><h2>'+esc(L.t)+'</h2><p class="mut">'+esc(L.d)+'</p><div class="card g3-lab">'+L.html(mode)+'</div>'};
R.after_l=(id,mode)=>{const L=(X.labs||{})[id];if(L&&L.init)L.init(mode)};
})();
