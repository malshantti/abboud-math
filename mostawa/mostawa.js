/* «فحص زيتون للقراءة» — مسار الصفحة. المحتوى في items.js، والتقييم الصافي في score.js، والصوت مسجّل مسبقًا (g1/shared/audio.js).
   بلا حساب ولا مزامنة: النتيجة تبقى في localStorage على هذا الجهاز فقط. */
(function(){
'use strict';
var M=window.MOSTAWA,S=window.MOSTAWA_SCORE,AU=window.G1_AUDIO||null,app=document.getElementById('app');
if(!M||!S||!app)return;
var KEY='bk_mostawa_v1',WA_FALLBACK='972592945557',URL_PAGE='https://bustankids.com/mostawa/';
var ORDER=['A1','A2','A3','A4','A5'],GRADES=['الأول','الثاني','الثالث','الرابع'];
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var ar=function(v){return String(v).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[d]})};
var pct=function(x){return Math.round((x||0)*100)};
var now=function(){return Date.now()};
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null')||{}}catch(e){return {}}}
function save(d){try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){}}
function track(e,m){try{if(window.BUSTAN_TRACK)window.BUSTAN_TRACK.send(e,{p:'test',m:m||{}})}catch(x){}}
function play(list){try{if(AU)AU.play(list,'ar')}catch(e){}}
function stop(){try{if(AU)AU.stop()}catch(e){}}
function sayBtn(text,cls,label){if(!AU)return '';return AU.button(text,{lang:'ar',size:cls||'',label:label||'اسْتَمِعْ'})}
function shuffle(a,seed){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
/* صور مرسومة بدل الإيموجي الحديث الذي لا يظهر على الهواتف القديمة (مثل 🫒، يونيكود 13). القيمة 'svg:<اسم>' في items.js. */
var SVG={olive:'<svg class="m-svg" viewBox="0 0 48 48" width="1em" height="1em" aria-hidden="true" focusable="false"><path d="M8 40C16 30 26 22 40 10" fill="none" stroke="#6b4f2a" stroke-width="2.6" stroke-linecap="round"/><path d="M24 24c-2-7 2-13 9-15-1 7-4 12-9 15z" fill="#7da23a"/><path d="M30 18c5-3 11-2 14 2-5 2-10 2-14-2z" fill="#5f8a25"/><ellipse cx="15" cy="30" rx="6.5" ry="8.5" transform="rotate(-30 15 30)" fill="#4f6b1f"/><ellipse cx="26" cy="35" rx="6" ry="8" transform="rotate(-20 26 35)" fill="#6a8f2a"/><ellipse cx="13.5" cy="27.5" rx="1.6" ry="2.6" transform="rotate(-30 13.5 27.5)" fill="#fff" opacity=".45"/><ellipse cx="24.6" cy="32.5" rx="1.5" ry="2.4" transform="rotate(-20 24.6 32.5)" fill="#fff" opacity=".45"/></svg>'};
function pic(p){var m=/^svg:([a-z]+)$/.exec(p||'');return m&&SVG[m[1]]?SVG[m[1]]:esc(p)}
/* موضع الإجابة الصحيحة لا يتكرر مرتين متتاليتين */
var lastPos=-1;
function order(choices,correctIndex){var idx=choices.map(function(_,i){return i}),out;for(var k=0;k<8;k++){out=shuffle(idx);if(out.indexOf(correctIndex)!==lastPos)break}lastPos=out.indexOf(correctIndex);return out}
function digits(el){try{var w=document.createTreeWalker(el,4,null),n=[];while(w.nextNode())n.push(w.currentNode);n.forEach(function(t){if(/[0-9]/.test(t.nodeValue)&&!(t.parentNode.closest&&t.parentNode.closest('.ltr,script,style')))t.nodeValue=ar(t.nodeValue)})}catch(e){}}
function show(html,focus){stop();app.innerHTML=html;digits(app);window.scrollTo(0,0);var h=app.querySelector(focus||'h1,h2');if(h){h.setAttribute('tabindex','-1');try{h.focus({preventScroll:true})}catch(e){}}}
var store=load(),st=null,waNumber=WA_FALLBACK;
/* رقم واتساب من الأسعار العامة، والاحتياطي ثابت */
(function(){try{var ctl=window.AbortController?new AbortController():null,t=setTimeout(function(){if(ctl)ctl.abort()},5000);
 fetch('../admin-api/api/public/prices',{credentials:'same-origin',signal:ctl?ctl.signal:undefined}).then(function(r){return r.ok?r.json():null}).then(function(d){clearTimeout(t);var w=d&&String(d.whatsapp||'').replace(/\D+/g,'');if(w&&w.length>=8)waNumber=w}).catch(function(){})}catch(e){}})();

/* ===== 0. المقدمة للأهل ===== */
function intro(){var h=store.history||[],last=h[h.length-1],due=last&&S.dueRetest(last.at,now());
 var g=store.grade||0;
 show('<section class="m-screen">'+
  '<div class="m-intro-head"><img class="m-z m-z-sm" src="../assets/img/z-idle.webp" width="60" height="120" alt="زيتون">'+
  '<div><h1>فحص زيتون للقراءة</h1>'+
  '<p class="m-lead">اعرفوا أين وصل طفلكم في القراءة العربية (الصف الأول إلى الرابع) في نحو 7 دقائق، بلا حساب.</p></div></div>'+
  (due?'<div class="m-card m-retest"><b>أعد الفحص وقارن</b><p>مرّ '+ar(S.daysBetween(last.at,now()))+' يومًا على الفحص السابق. أعيدوا الفحص الآن، وسنعرض لكم المقارنة قبل وبعد.</p></div>':'')+
  '<form class="m-form" id="f" novalidate>'+
  '<label class="m-label" for="nm">اسم الطفل الأول (اختياري)</label><input id="nm" class="m-input" maxlength="20" autocomplete="off" value="'+esc(store.name||'')+'" placeholder="مثلًا: سلمى"><small class="m-hint">يبقى الاسم على هذا الجهاز فقط.</small>'+
  '<fieldset class="m-field"><legend class="m-label">الصف</legend><div class="m-opts m-opts4">'+GRADES.map(function(t,i){return '<label class="m-opt"><input type="radio" name="g" value="'+(i+1)+'"'+(g===i+1?' checked':'')+'><span>'+t+'</span></label>'}).join('')+'</div></fieldset>'+
  '<p class="m-err" id="err" role="alert" hidden>اختاروا صف الطفل أولًا.</p>'+
  '<button class="m-btn m-main" type="submit">نبدأ</button></form>'+
  '<div class="m-warn" role="note"><b>مؤشر سريع، وليس تشخيصًا.</b> يعطيكم صورة أولية تساعدكم على اختيار التدريب المناسب.</div>'+
  '<h2 class="m-sub">كيف يسير الفحص؟</h2>'+
  '<ol class="m-steps"><li><b>الطفل يلعب وحده مع زيتون</b> نحو 5 دقائق: يسمع ويختار.</li><li><b>الأهل يستمعون إلى قراءته</b> دقيقة واحدة، ويضغطون على الكلمات التي يتعثّر فيها.</li><li><b>ثلاثة أسئلة للأهل</b> ثم «بصمة القراءة» وخطة أسبوعين.</li></ol>'+
  '<details class="m-src"><summary>من أين جاءت الفكرة؟</summary><p>بنينا الفحص على منهجيات معروفة عالميًا: <b>EGRA</b> (تقييم القراءة في الصفوف الأولى من مؤسسة RTI) لأصوات الحروف والكلمات المخترعة والقراءة الجهرية في دقيقة وفهم المسموع، و<b>النظرة البسيطة للقراءة</b> (Gough وTunmer، 1986): الفهم القرائي = فكّ الحروف × فهم اللغة، و<b>سلّم المستويات من TaRL</b>: حروف، مقاطع، كلمات، فقرة، قصة.</p><p>البنود مسودة أصلية، وتراجعها معلمة قبل اعتمادها.</p></details>'+
  (last?'<p class="m-center"><button type="button" class="m-link" id="lastres">عرض آخر نتيجة محفوظة</button></p>':'')+
  '</section>');
 var f=document.getElementById('f');
 f.addEventListener('submit',function(e){e.preventDefault();var gi=f.querySelector('input[name=g]:checked');if(!gi){document.getElementById('err').hidden=false;return}
  var name=document.getElementById('nm').value.replace(/[<>"'&]/g,'').trim().split(/\s+/)[0]||'';
  store.name=name;store.grade=+gi.value;save(store);
  st={name:name,grade:+gi.value,answers:{},rt:{},skipped:{},sec:0,item:0,B:null,C:{},at:now(),code:S.code()};
  track('test_start',{grade:st.grade});hello()});
 var lr=document.getElementById('lastres');if(lr)lr.onclick=function(){result(last,true)};
}

/* ===== 1. الجزء A: الطفل مع زيتون ===== */
function stars(){var done=st.sec;return '<div class="m-stars" aria-label="التقدّم: الجزء '+ar(Math.min(done+1,5))+' من ٥">'+ORDER.map(function(k,i){return '<span class="m-star'+(i<done?' on':i===done?' cur':'')+'" aria-hidden="true">★</span>'}).join('')+'</div>'}
function bar(i,n){return '<div class="m-bar" aria-hidden="true"><i style="width:'+Math.round(100*i/n)+'%"></i></div>'}
function hello(){show('<section class="m-screen m-kid">'+stars()+'<img class="m-z" src="../assets/img/z-idle.webp" width="105" height="210" alt="زيتون"><h2>أهلًا! أنا زيتون</h2><p class="m-big">هيّا نلعب معًا.</p>'+
 '<div class="m-say-row">'+sayBtn(M.prompts.hello.say,'lg','اسمع زيتون')+'</div>'+
 '<p class="m-parent">للأهل: شغّلوا الصوت، وسلّموا الجهاز للطفل. لا تساعدوه في الإجابة، فالمهم أن نعرف ما يعرفه وحده.</p>'+
 '<button class="m-btn m-main" id="go">هيّا نلعب</button></section>');
 play([M.prompts.hello.say]);document.getElementById('go').onclick=function(){startSection()}}
function items(k){return k==='A5'?M.A5.reduce(function(a,s){a.push({story:s});s.qs.forEach(function(q){a.push({q:q,story:s})});return a},[]):M[k]}
function startSection(){var k=ORDER[st.sec];if(!k)return doneA();
 if(k==='A4'&&S.skipA4({A1:S.ratio(st.answers.A1||[],M.A1.length),A2:S.ratio(st.answers.A2||[],M.A2.length)})){st.skipped.A4=true;st.sec++;return startSection()}
 st.answers[k]=[];st.rt[k]=[];st.item=0;st.first=true;st.list=items(k);item()}
function count(k){return k==='A5'?M.A5.reduce(function(n,s){return n+s.qs.length},0):M[k].length}
function item(){var k=ORDER[st.sec],it=st.list[st.item];if(!it)return endSection(false);
 var sec=M.sections[k],n=count(k),ans=st.answers[k].length,head=stars()+bar(ans,n)+'<div class="m-ask"><img src="../assets/img/z-idle.webp" width="40" height="80" alt=""><h2>'+esc(k==='A5'&&it.q?'ما الجواب؟':sec.kid)+'</h2></div>';
 var prompt=st.first?[M.prompts[k].say]:[],html='',correct=0,opts;
 if(k==='A5'&&!it.q){ // شاشة القصة
  show('<section class="m-screen m-kid">'+head+'<div class="m-listen">'+sayBtn(it.story.say,'xl','اسمع القصة')+'<p>نسمع القصة جيدًا</p></div><button class="m-btn m-main" id="go">سمعت القصة</button></section>');
  play(prompt.concat([it.story.say]));st.first=false;document.getElementById('go').onclick=function(){stop();st.item++;item()};return}
 if(k==='A3'){opts=order(it.choices,0);
  html='<div class="m-word" lang="ar">'+esc(it.word)+'</div><div class="m-choices m-pics">'+opts.map(function(i){var c=it.choices[i];return '<button class="m-choice" data-i="'+i+'"><span class="m-emoji" role="img" aria-label="'+esc(c.name)+'">'+pic(c.pic)+'</span></button>'}).join('')+'</div>';
 }else if(k==='A5'){var q=it.q;opts=order(q.choices,0);
  html='<div class="m-qrow"><p class="m-q">'+esc(q.say)+'</p>'+sayBtn(q.say,'lg','اسمع السؤال')+'</div><div class="m-choices m-list">'+opts.map(function(i){var c=q.choices[i];return '<div class="m-cw"><button class="m-choice m-wide" data-i="'+i+'"><span class="m-emoji" aria-hidden="true">'+pic(c.pic)+'</span><span>'+esc(c.label)+'</span></button>'+sayBtn(c.say,'','اسمع الاختيار')+'</div>'}).join('')+'</div>';
  prompt.push(q.say);
 }else{var ci=it.choices.indexOf(it.answer);correct=ci;opts=order(it.choices,ci);
  html='<div class="m-listen">'+sayBtn(it.say,'xl','اسمع مرة أخرى')+'</div><div class="m-choices m-grid">'+opts.map(function(i){return '<button class="m-choice m-letter" data-i="'+i+'" lang="ar">'+esc(it.choices[i])+'</button>'}).join('')+'</div>';
  prompt.push(it.say);}
 show('<section class="m-screen m-kid">'+head+html+'<p class="m-cheer" id="cheer" aria-live="polite"></p></section>','h2');
 if(k==='A3'){if(st.first)play(prompt)}else play(prompt);
 st.first=false;var shown=now(),busy=false;
 app.querySelectorAll('.m-choice').forEach(function(b){b.onclick=function(){if(busy)return;busy=true;var ok=+b.dataset.i===correct;
  st.answers[k].push(ok);st.rt[k].push(now()-shown);// زمن الإجابة يُسجَّل دون عدّاد ظاهر
  b.classList.add('picked');app.querySelectorAll('.m-choice').forEach(function(x){x.disabled=true});
  var c=M.cheers[st.answers[k].length%M.cheers.length];document.getElementById('cheer').textContent=['شكرًا!','هيّا إلى التالي.','نكمل معًا.'][st.answers[k].length%3];play([c.say]);
  setTimeout(function(){if(S.shouldStop(st.answers[k]))return endSection(true);st.item++;item()},1100)}});
}
function endSection(stopped){var k=ORDER[st.sec];if(stopped)st.stopped=(st.stopped||[]).concat(k);st.sec++;
 if(st.sec>=ORDER.length)return doneA();
 show('<section class="m-screen m-kid">'+stars()+'<img class="m-z" src="../assets/img/z-idle.webp" width="105" height="210" alt="زيتون"><h2>أنهينا جزءًا</h2><p class="m-big">هيّا نكمل!</p><button class="m-btn m-main" id="go">نكمل</button></section>');
 play([M.prompts.next.say]);document.getElementById('go').onclick=function(){startSection()}}
function scoresA(){var s={};ORDER.forEach(function(k){s[k]=st.skipped[k]?0:S.ratio(st.answers[k]||[],count(k))});return s}
function doneA(){st.sec=ORDER.length;show('<section class="m-screen m-kid">'+stars()+'<img class="m-z" src="../assets/img/z-idle.webp" width="105" height="210" alt="زيتون"><h2>رائع! انتهت اللعبة</h2><p class="m-big">الآن نقرأ مع الأهل.</p><p class="m-parent">للأهل: انتهى جزء الطفل. الخطوة التالية تحتاجكم: دقيقة واحدة يقرأ فيها الطفل وأنتم تتابعون.</p><button class="m-btn m-main" id="go">أنا من الأهل، نكمل</button></section>');
 play([M.prompts.doneA.say]);document.getElementById('go').onclick=partB}

/* ===== 2. الجزء B: الأهل هم الفاحص ===== */
function partB(){var dec=S.decoding(scoresA()),idx=S.passageIndex(dec),p=M.B[idx],words=p.text.split(/\s+/);
 st.B={index:idx,reached:0,errors:0,seconds:60,marks:{}};var phase='ready',t0=0,timer=null,left=60,last=-1;
 show('<section class="m-screen m-parentB"><h2>دقيقة القراءة الجهرية — دور الأهل</h2>'+
  '<ol class="m-howto"><li>اطلبوا من الطفل أن يقرأ النص أدناه بصوت مسموع من أوله.</li><li>اضغطوا «ابدأ» لحظة يبدأ القراءة. معكم 60 ثانية.</li><li>إذا أخطأ في كلمة أو تخطّاها، اضغطوا عليها فتتعلّم باللون البرتقالي. ضغطة ثانية تلغي العلامة.</li><li>إذا توقّف عند كلمة 3 ثوانٍ، اقرؤوها له، وعلّموها خطأً، ودعوه يكمل.</li><li>لا تصحّحوا له أثناء القراءة. عند انتهاء الوقت أو النص، اضغطوا «انتهى»، ثم اضغطوا على آخر كلمة وصل إليها.</li></ol>'+
  '<div class="m-timerbar"><span class="m-timer" id="tm" aria-live="off">'+ar(60)+' ث</span><button class="m-btn m-main m-sm" id="start">ابدأ</button><button class="m-btn m-sec m-sm" id="stop" hidden>انتهى</button></div>'+
  '<p class="m-status" id="stt" role="status">النص جاهز. اضغطوا «ابدأ» عندما يبدأ الطفل.</p>'+
  '<div class="m-passage" id="ps" lang="ar">'+words.map(function(w,i){return '<button type="button" class="m-w" data-i="'+i+'">'+esc(w)+'</button>'}).join(' ')+'</div>'+
  '<div class="m-confirm" id="cf" hidden></div>'+
  '<button class="m-btn m-ghost" id="none">لم يستطع الطفل قراءة أي كلمة</button></section>');
 var ps=document.getElementById('ps'),stt=document.getElementById('stt'),tm=document.getElementById('tm'),cf=document.getElementById('cf');
 function finish(){if(phase!=='run')return;clearInterval(timer);st.B.seconds=Math.max(1,Math.min(60,Math.round((now()-t0)/1000)));phase='last';
  document.getElementById('stop').hidden=true;stt.textContent='اضغطوا الآن على آخر كلمة وصل إليها الطفل.';ps.classList.add('m-picklast');}
 document.getElementById('start').onclick=function(){if(phase!=='ready')return;phase='run';t0=now();this.hidden=true;document.getElementById('stop').hidden=false;stt.textContent='الطفل يقرأ… اضغطوا على كل كلمة يخطئ فيها.';
  timer=setInterval(function(){left=60-Math.floor((now()-t0)/1000);tm.textContent=ar(Math.max(0,left))+' ث';if(left<=0)finish()},250)};
 document.getElementById('stop').onclick=finish;
 ps.addEventListener('click',function(e){var b=e.target.closest('.m-w');if(!b)return;var i=+b.dataset.i;
  if(phase==='run'){st.B.marks[i]=!st.B.marks[i];b.classList.toggle('err',!!st.B.marks[i]);b.setAttribute('aria-pressed',String(!!st.B.marks[i]))}
  else if(phase==='last'||phase==='confirm'){last=i;phase='confirm';ps.querySelectorAll('.m-w.last').forEach(function(x){x.classList.remove('last')});b.classList.add('last');
   var errs=Object.keys(st.B.marks).filter(function(k){return st.B.marks[k]&&+k<=i}).length;st.B.reached=i+1;st.B.errors=errs;
   cf.hidden=false;cf.innerHTML='<p>وصل الطفل إلى كلمة «'+esc(words[i])+'» ('+ar(i+1)+' كلمة)، والأخطاء: '+ar(errs)+'.</p><button class="m-btn m-main" id="ok">تأكيد ونكمل</button>';
   document.getElementById('ok').onclick=function(){delete st.B.marks;partC()}}
  else stt.textContent='اضغطوا «ابدأ» أولًا عندما يبدأ الطفل القراءة.'});
 document.getElementById('none').onclick=function(){clearInterval(timer);st.B={index:idx,reached:0,errors:0,seconds:60,none:true};partC()};
}

/* ===== 3. الجزء C: أسئلة الأهل ===== */
function partC(){show('<section class="m-screen"><h2>ثلاثة أسئلة سريعة</h2><form id="fc" novalidate>'+M.C.map(function(q){return '<fieldset class="m-field"><legend class="m-label">'+esc(q.q)+'</legend><div class="m-opts">'+q.opts.map(function(o){return '<label class="m-opt"><input type="radio" name="'+q.id+'" value="'+o.v+'"><span>'+ar(esc(o.t))+'</span></label>'}).join('')+'</div></fieldset>'}).join('')+
 '<p class="m-err" id="err" role="alert" hidden>أجيبوا عن الأسئلة الثلاثة من فضلكم.</p><button class="m-btn m-main" type="submit">اعرض بصمة القراءة</button></form></section>');
 document.getElementById('fc').addEventListener('submit',function(e){e.preventDefault();var c={},ok=true;M.C.forEach(function(q){var x=this.querySelector('input[name="'+q.id+'"]:checked');if(!x)ok=false;else c[q.id]=x.value}.bind(this));
  if(!ok){document.getElementById('err').hidden=false;return}st.C=c;finishTest()})}

/* ===== 4. النتيجة ===== */
function finishTest(){var r=S.evaluate({answers:st.answers,skipped:st.skipped,B:st.B},M),pk=r.profile.key==='growing'?'growing-'+r.profile.weakest:r.profile.key;
 var entry={at:now(),code:st.code,name:st.name,grade:st.grade,level:r.level,profile:r.profile.key,weakest:r.profile.weakest||null,dec:pct(r.dec),comp:pct(r.comp),wcpm:r.wcpm,gap:st.C.gap,likes:st.C.likes,minutes:+st.C.minutes,sections:Object.keys(r.sections).reduce(function(o,k){o[k]=pct(r.sections[k]);return o},{}),stopped:st.stopped||[],skipped:Object.keys(st.skipped),passage:r.passage.id,rt:st.rt};
 var h=store.history||[];var prev=null;for(var i=h.length-1;i>=0;i--){if(S.dueRetest(h[i].at,entry.at)){prev=h[i];break}}
 h.push(entry);store.history=h.slice(-10);save(store);
 track('test_done',{grade:entry.grade,level:entry.level,profile:pk,dec:entry.dec,comp:entry.comp,wcpm:entry.wcpm,gap:entry.gap});
 result(entry,false,prev)}
var GAP={none:'لا',lt1:'أقل من سنة',ge1:'سنة أو أكثر'};
function ladder(l){return '<div class="m-ladder" role="img" aria-label="المستوى على السلّم: '+esc(M.ladder[l])+'">'+M.ladder.map(function(t,i){return '<div class="m-rung'+(i<=l?' on':'')+(i===l?' cur':'')+'" style="height:'+(28+i*14)+'px"><span>'+esc(t)+'</span></div>'}).join('')+'</div>'}
function compare(prev,e){var rows=[['الفكّ',prev.dec,e.dec,100,'٪'],['الفهم',prev.comp,e.comp,100,'٪'],['كلمة بالدقيقة',prev.wcpm,e.wcpm,Math.max(prev.wcpm,e.wcpm,1),'']];
 return '<div class="m-card m-cmp"><h3>قبل وبعد</h3><p class="m-hint">الفحص السابق قبل '+ar(S.daysBetween(prev.at,e.at))+' يومًا، والحالي اليوم.</p>'+rows.map(function(r){return '<div class="m-cmprow"><b>'+r[0]+'</b><div class="m-cmpbars"><span class="m-b0" style="width:'+Math.round(100*r[1]/r[3])+'%">قبل: '+ar(r[1])+r[4]+'</span><span class="m-b1" style="width:'+Math.round(100*r[2]/r[3])+'%">بعد: '+ar(r[2])+r[4]+'</span></div></div>'}).join('')+'</div>'}
function title(e){var p=M.profiles[e.profile],t=p.t+(e.profile==='growing'?' — النقطة الأضعف: '+M.weakest[e.weakest||'dec']:'');return {t:t,head:(e.name?'بصمة قراءة '+e.name:'بصمة القراءة')+': '+t}}
function waText(e){var tt=title(e).t,lines=['السلام عليكم، أرجو إرسال خطة القراءة الكاملة من «فحص زيتون للقراءة».','رمز الفحص: '+e.code];
 if(e.name)lines.push('اسم الطفل: '+e.name);
 lines.push('الصف: '+GRADES[e.grade-1],'المستوى: '+M.ladder[e.level],'البصمة: '+tt,'الفكّ: '+e.dec+'%','الفهم: '+e.comp+'%','كلمة بالدقيقة: '+e.wcpm,'الانقطاع عن المدرسة: '+(GAP[e.gap]||'—'),'الوقت المتاح يوميًا: '+e.minutes+' دقيقة');
 return lines.join('\n')}
function result(e,stored,prev){var tt=title(e),P=M.profiles[e.profile],pl=S.plan(M,{key:e.profile,weakest:e.weakest},e.level,e.minutes);
 show('<section class="m-screen m-result">'+
  '<img class="m-z" src="../assets/img/z-idle.webp" width="105" height="210" alt="زيتون">'+
  '<h1>'+esc(tt.head)+'</h1><p class="m-lead">'+esc(P.d)+'</p>'+
  (stored?'<p class="m-hint m-center">نتيجة محفوظة من '+ar(new Date(e.at).toLocaleDateString('ar-PS'))+'</p>':'')+
  '<div class="m-card m-lvl"><h3>المستوى على السلّم: '+esc(M.ladder[e.level])+'</h3>'+ladder(e.level)+'</div>'+
  '<div class="m-cards"><div class="m-card m-num"><b>'+ar(e.dec)+'٪</b><span>فكّ الحروف</span></div><div class="m-card m-num"><b>'+ar(e.comp)+'٪</b><span>فهم المسموع</span></div><div class="m-card m-num"><b>'+ar(e.wcpm)+'</b><span>كلمة بالدقيقة</span></div></div>'+
  '<p class="m-hint m-center">نعيد الفحص بعد 4 أسابيع ونقارن.</p>'+
  (prev?compare(prev,e):'')+
  '<div class="m-card m-plan"><h2>خطة أسبوعين</h2><ul>'+pl.weeks.map(function(w){return '<li>'+esc(w)+'</li>'}).join('')+'</ul><h3>كل يوم ('+ar(pl.minutes)+' دقيقة)</h3><ul>'+pl.daily.map(function(w){return '<li>'+ar(esc(w))+'</li>'}).join('')+'</ul><h3>الدروس المقترحة</h3><ol class="m-links">'+pl.links.map(function(l){return '<li><a href="'+esc(l.href)+'">'+esc(l.t)+'</a></li>'}).join('')+'</ol></div>'+
  '<a class="m-btn m-wa" id="wa" href="#" rel="noopener"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.2z"/></svg>أرسلوا لي الخطة كاملة على واتساب</a>'+
  '<div class="m-card m-share"><h3>بطاقة للمشاركة</h3><p class="m-hint">البطاقة لا تحتوي أي نتيجة أو درجة، حفاظًا على خصوصية طفلكم.</p><img id="cardimg" alt="'+esc(cardText(e))+'" width="300" height="300"><button class="m-btn m-sec" id="share">شارك البطاقة</button><div id="sharefb" class="m-sharefb" hidden></div></div>'+
  '<div class="m-actions"><a class="m-btn m-main" href="'+esc(pl.links[0].href)+'">افتح الدروس المقترحة</a><a class="m-btn m-ghost" href="/account/register">أنشئ حسابًا مجانيًا لحفظ التقدّم</a></div>'+
  '<p class="m-limit">هذا مؤشر سريع وليس تشخيصًا. إذا استمرت صعوبة فكّ الحروف بعد 4–6 أسابيع من التدريب، ننصح بمراجعة مختص.</p>'+
  '<p class="m-center"><button type="button" class="m-link" id="again">ابدأ فحصًا جديدًا</button></p></section>');
 document.getElementById('wa').onclick=function(ev){ev.preventDefault();track('test_wa',{grade:e.grade});var u='https://wa.me/'+waNumber+'?text='+encodeURIComponent(waText(e));try{window.location.href=u}catch(x){window.open(u,'_blank')}};
 document.getElementById('again').onclick=function(){store=load();intro()};
 shareCard(e);}
/* بطاقة المشاركة: زيتون + الاسم + الرابط، بلا درجات */
function cardText(e){return (e.name?e.name+': ':'')+'تمّ فحص زيتون للقراءة ⭐'}
function drawCard(e,cb){var c=document.createElement('canvas');c.width=1080;c.height=1080;var x=c.getContext('2d');if(!x)return cb(null);
 var img=new Image();img.onload=img.onerror=function(){try{
  x.fillStyle='#fbf9f0';x.fillRect(0,0,1080,1080);x.fillStyle='#eef5dc';x.beginPath();x.arc(540,430,330,0,Math.PI*2);x.fill();
  x.strokeStyle='#6f9e23';x.lineWidth=24;x.strokeRect(36,36,1008,1008);
  if(img.naturalWidth){var h=560,w=h*img.naturalWidth/img.naturalHeight;x.drawImage(img,540-w/2,140,w,h)}
  x.direction='rtl';x.textAlign='center';x.fillStyle='#24331c';var t=cardText(e),fs=68;x.font='800 '+fs+'px Cairo, Tahoma, sans-serif';while(x.measureText(t).width>940&&fs>36){fs-=4;x.font='800 '+fs+'px Cairo, Tahoma, sans-serif'}
  x.fillText(t,540,800);x.fillStyle='#507a12';x.font='700 44px Cairo, Tahoma, sans-serif';x.fillText('بستان التعلّم',540,885);x.direction='ltr';x.fillStyle='#4c5a43';x.font='700 40px Cairo, Tahoma, sans-serif';x.fillText('bustankids.com/mostawa',540,960);
  cb(c)}catch(err){cb(null)}};img.src='../assets/img/z-idle.webp'}
function shareCard(e){var im=document.getElementById('cardimg'),btn=document.getElementById('share'),fb=document.getElementById('sharefb');var ready=function(c){
  if(!c){im.hidden=true;return}try{im.src=c.toDataURL('image/png')}catch(x){}
  btn.onclick=function(){var text='فحص زيتون للقراءة من بستان التعلّم: '+URL_PAGE;
   var fallback=function(){track('test_share',{via:'fallback'});var url='';try{url=c.toDataURL('image/png')}catch(x){}
    fb.hidden=false;fb.innerHTML=(url?'<a class="m-btn m-sec" download="zaytoun-reading.png" href="'+url+'">نزّل البطاقة</a>':'')+'<a class="m-btn m-wa m-sm" href="https://wa.me/?text='+encodeURIComponent(text)+'" rel="noopener">شارك الرابط على واتساب</a>'};
   if(!c.toBlob||!navigator.share)return fallback();
   c.toBlob(function(blob){try{var file=new File([blob],'zaytoun-reading.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:'فحص زيتون للقراءة',text:text}).then(function(){track('test_share',{via:'file'})}).catch(function(err){if(!err||err.name!=='AbortError')fallback()})}
    else fallback()}catch(x){fallback()}},'image/png')}};
 if(document.fonts&&document.fonts.load)document.fonts.load('800 40px Cairo','تمّ فحص').then(function(){drawCard(e,ready)},function(){drawCard(e,ready)});else drawCard(e,ready)}

window.MOSTAWA_APP={intro:intro,result:result,_state:function(){return st}};
intro();
})();
