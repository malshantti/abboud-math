/* امتحان رياضيات الصف الثامن (الوحدة 1 و2): واجهة بلا حساب وبلا شبكة. كل شيء يبقى على الجهاز (localStorage مع try/catch). */
(function(){
'use strict';
var Q=window.G8Q,C=window.G8Core,QS=Q.questions,N=QS.length,H=C.html,app=document.getElementById('app');
var KEY='g8exam:u1u2:v1',LAST=KEY+':last',URL='https://bustankids.com/exam-g8-math/',LET=['أ','ب','ج','د'];
var st=null,view='start',tick=null,saveAt=0,filter='all',navOpen=false,paused=false,hideT=false,devkb=false,startPref={timer:true,auto:false,name:''};
function load(k){try{var v=localStorage.getItem(k);return v?JSON.parse(v):null}catch(e){return null}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function drop(k){try{localStorage.removeItem(k)}catch(e){}}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function ar(n){return String(n)}
function answered(){var c=0;QS.forEach(function(q){var a=st.answers[q.n];if(a!==undefined&&a!==null&&a!==''&&(q.type!=='short'||String(a).trim()))c++});return c}
function elapsed(){return st.elapsed+(st.running?Date.now()-st.since:0)}
function mmss(ms){var s=Math.max(0,Math.round(ms/1000));return(s/60|0)+':'+('0'+s%60).slice(-2)}
function flush(){if(!st||st.done)return;st.elapsed=elapsed();if(st.running)st.since=Date.now();save(KEY,st)}
function fresh(){var o={};QS.forEach(function(q){if(q.type==='mcq')o[q.n]=C.shuffle(q.opts.length)});
 return{v:Q.version,name:startPref.name,timer:startPref.timer,auto:startPref.auto,orders:o,answers:{},idx:0,elapsed:0,since:Date.now(),running:true,done:false}}
function go(v,focus){view=v;render();if(focus!==false){app.focus();window.scrollTo(0,0)}}
/* ---------- الشاشات ---------- */
function startHTML(){var prog=load(KEY),last=load(LAST),resume=prog&&!prog.done&&prog.v===Q.version;
 var done=0;if(resume)QS.forEach(function(q){var a=prog.answers[q.n];if(a!==undefined&&a!==''&&a!==null)done++});
 return'<section class="x-screen"><img class="x-z" src="../assets/img/z-think.webp" alt="" width="55" height="110">'+
 '<h1>امتحان رياضيات الصف الثامن</h1><p class="x-lead">المنهاج الفلسطيني، الفصل الأول: الوحدة الأولى (الأعداد النسبية وغير النسبية) والوحدة الثانية (الجبر).</p>'+
 '<ul class="x-facts"><li><b>24</b>سؤالًا</li><li><b>50</b>علامة</li><li><b>45</b>دقيقة</li><li><b>بلا</b>تسجيل</li></ul>'+
 (resume?'<div class="x-card"><h3>عندك امتحان لم يكتمل</h3><p class="x-hint">أجبتَ عن '+ar(done)+' من 24 سؤالًا، وهو محفوظ على جهازك.</p><div class="x-row"><button class="x-btn x-main" id="resume">تابع</button><button class="x-btn x-ghost" id="restart">ابدأ من جديد</button></div></div>':'')+
 '<div class="x-card"><label class="x-label" for="nm">اسمك الأول (اختياري)</label><input class="x-input" id="nm" maxlength="20" autocomplete="off" value="'+esc(startPref.name)+'" placeholder="مثال: سلمى"><p class="x-hint">يبقى الاسم على جهازك فقط ولا يُرسَل إلى أي مكان.</p>'+
 '<label class="x-check"><input type="checkbox" id="tm"'+(startPref.timer?' checked':'')+'> مؤقّت 45 دقيقة (يمكن إخفاؤه أو إيقافه في أي وقت)</label>'+
 '<label class="x-check" id="autoL"'+(startPref.timer?'':' hidden')+'><input type="checkbox" id="au"'+(startPref.auto?' checked':'')+'> إنهاء الامتحان تلقائيًا عند انتهاء الوقت</label></div>'+
 '<button class="x-btn x-main" id="go">ابدأ الامتحان</button>'+
 (last?'<p class="x-hint x-lead">آخر نتيجة على هذا الجهاز: '+ar(last.total)+' من 50.</p>':'')+
 '<details class="x-card x-det"><summary>ماذا يشمل الامتحان؟</summary><p class="x-hint">كل دروس الوحدتين من كتاب الرياضيات للصف الثامن (الجزء الأول):</p><ul>'+
 [1,2].map(function(u){return'<li><b>'+esc(Q.units[u].title)+'</b></li>'}).join('')+'</ul><p class="x-hint">14 سؤال اختيار من متعدد، و5 صح أم خطأ، و5 أسئلة قصيرة تكتب فيها الناتج. بعد الانتهاء يظهر الجواب الصحيح وشرح لكل سؤال، وتعرفون أي وحدة تحتاج مراجعة. ويستطيع الأهل مرافقة الطالب.</p></details>'+
 '<p class="x-hint x-lead">لا حساب ولا بيانات تُرسَل. الأسئلة أصلية على عناوين دروس الكتاب.</p></section>'}
function navHTML(){return'<div class="x-nav" role="group" aria-label="التنقل بين الأسئلة">'+QS.map(function(q,i){var a=st.answers[q.n],on=a!==undefined&&a!==''&&a!==null&&(q.type!=='short'||String(a).trim());
 return'<button data-go="'+i+'" class="'+(on?'on ':'')+(i===st.idx?'cur':'')+'" aria-label="السؤال '+q.n+(on?' (أُجيب)':' (بلا جواب)')+'"'+(i===st.idx?' aria-current="true"':'')+'>'+q.n+'</button>'}).join('')+'</div>'}
function qHTML(q){var a=st.answers[q.n],h='<div class="x-tags"><span class="sec">'+esc(Q.sections[q.type])+'</span><span>الوحدة '+(q.unit===1?'الأولى':'الثانية')+'</span><span>'+esc(q.lesson+' '+Q.lessons[q.lesson])+'</span></div>';
 h+='<h2 class="x-q" id="qt"><span class="x-qn">'+q.n+'.</span> '+H(q.q)+'</h2>';
 if(q.type==='mcq'){var ord=st.orders[q.n];h+='<fieldset class="x-opts" aria-labelledby="qt">'+ord.map(function(o,pos){return'<label class="x-opt"><input type="radio" name="o" value="'+pos+'"'+(a===pos?' checked':'')+'><span><b class="lt">'+LET[pos]+'</b><span>'+H(q.opts[o])+'</span></span></label>'}).join('')+'</fieldset>'}
 else if(q.type==='tf'){h+='<fieldset class="x-opts x-tf" aria-labelledby="qt">'+[[true,'صح'],[false,'خطأ']].map(function(p){return'<label class="x-opt"><input type="radio" name="o" value="'+p[0]+'"'+(a===p[0]?' checked':'')+'><span>'+p[1]+'</span></label>'}).join('')+'</fieldset>'}
 else{h+='<div class="x-screen"><label class="x-hint" for="ans">اكتب جوابك هنا. استعمل الأزرار أدناه للرموز: يمكنك كتابة الكسر هكذا 3/5 والجذر √ والأس ².</label>'+
  '<input class="x-input x-ans" id="ans" dir="ltr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" inputmode="'+(devkb?'text':'none')+'" value="'+esc(a||'')+'" aria-describedby="pv">'+
  '<div class="x-prev" id="pv" aria-live="polite"></div>'+
  '<div class="x-kp" role="group" aria-label="لوحة الرموز">'+['س','²','√','/','−','+'].map(function(k){return'<button type="button" class="sy" data-k="'+k+'">'+k+'</button>'}).join('')+
  '123456'.split('').map(function(k){return'<button type="button" data-k="'+k+'">'+k+'</button>'}).join('')+'7890.'.split('').map(function(k){return'<button type="button" data-k="'+k+'">'+k+'</button>'}).join('')+'<button type="button" data-k="del" aria-label="حذف">⌫</button></div>'+
  '<button type="button" class="x-chip" id="kb" aria-pressed="'+devkb+'">'+(devkb?'إخفاء':'إظهار')+' لوحة مفاتيح الجهاز</button></div>'}
 return h}
function examHTML(){var q=QS[st.idx],n=answered(),last=st.idx===N-1;
 return'<section class="x-screen">'+
 '<div class="x-bar"><button class="x-chip" id="navb" aria-expanded="'+navOpen+'">☰ الأسئلة</button><span class="x-qn">السؤال '+q.n+' من '+N+'</span>'+
 (st.timer?'<div class="x-tm"><output id="tmo" aria-live="off">'+(hideT?'⏱':mmss(Q.minutes*60000-elapsed()))+'</output><button class="x-chip" id="tpause">إيقاف</button><button class="x-chip" id="thide" aria-pressed="'+hideT+'">'+(hideT?'إظهار':'إخفاء')+'</button></div>':'<span></span>')+'</div>'+
 '<div class="x-prog" role="progressbar" aria-valuemin="0" aria-valuemax="'+N+'" aria-valuenow="'+n+'" aria-label="الأسئلة المجاب عنها"><i id="pgi" style="width:'+Math.round(100*n/N)+'%"></i></div>'+
 '<p class="x-hint" id="pgt">أجبتَ عن '+n+' من '+N+'</p>'+
 (navOpen?'<div class="x-card">'+navHTML()+'</div>':'')+
 '<p class="x-warn" id="late" hidden>انتهى الوقت المقترح (45 دقيقة). يمكنك المتابعة بهدوء وإنهاء الامتحان عندما تكون جاهزًا.</p>'+
 '<div class="x-card" id="qc">'+qHTML(q)+'</div>'+
 '<div class="x-row"><button class="x-btn x-ghost" id="prev"'+(st.idx?'':' disabled')+'>السابق</button><button class="x-btn '+(last?'x-sec':'x-main')+'" id="next">'+(last?'مراجعة وإنهاء':'التالي')+'</button></div>'+
 '<button class="x-btn x-ghost" id="fin">أنهِ الامتحان وأظهر النتيجة</button>'+
 (paused?'<div class="x-pause" role="dialog" aria-label="الامتحان متوقف"><div><h2>الامتحان متوقف</h2><p class="x-hint">الوقت متوقف وإجاباتك محفوظة.</p><button class="x-btn x-main" id="resumeT">تابع الامتحان</button></div></div>':'')+
 '</section>'}
function submitHTML(){var n=answered(),miss=QS.filter(function(q){var a=st.answers[q.n];return a===undefined||a===''||a===null||(q.type==='short'&&!String(a).trim())});
 return'<section class="x-screen"><h2>جاهز للإنهاء؟</h2><p class="x-lead">أجبتَ عن '+n+' من '+N+' سؤالًا.</p>'+
 (miss.length?'<div class="x-card"><h3>أسئلة بلا جواب</h3><p class="x-hint">اضغط على رقم السؤال للعودة إليه:</p><div class="x-nav">'+miss.map(function(q){return'<button data-go="'+(q.n-1)+'">'+q.n+'</button>'}).join('')+'</div></div>':'<p class="x-warn">أجبتَ عن كل الأسئلة. يمكنك مراجعة أي سؤال قبل الإنهاء.</p>')+
 '<button class="x-btn x-main" id="doFin">أنهِ الامتحان وأظهر النتيجة</button><button class="x-btn x-ghost" id="back">عودة للأسئلة</button></section>'}
function ansText(q,r){var a=r.ans;if(a===undefined||a===null||a==='')return'لم تُجب';
 if(q.type==='mcq')return H(q.opts[r.ord[a]]);if(q.type==='tf')return a?'صح':'خطأ';return'<bdi dir="ltr">'+esc(a)+'</bdi>'}
function corText(q){if(q.type==='mcq')return H(q.opts[q.a]);if(q.type==='tf')return q.a?'صح':'خطأ';return H(q.show)}
var WHY={form:'اكتب الجواب بالصورة المطلوبة.',simplify:'الكسر صحيح القيمة لكنه يحتاج إلى تبسيط.',wrong:''};
function resultHTML(){var S=C.score(QS,st.answers,st.orders),name=st.name?esc(st.name):'',tone=S.pct>=90?'ممتاز!':S.pct>=75?'جيد جدًا':S.pct>=60?'جيد، وتستطيع أن تتحسّن':'ابدأ بالمراجعة وأعد المحاولة';
 var units=[1,2].map(function(u){var x=S.units[u],p=Math.round(100*x.got/x.max);return{u:u,x:x,p:p}}),low=units.slice().sort(function(a,b){return a.p-b.p})[0];
 var weak=Object.keys(S.lessons).filter(function(l){return S.lessons[l].got<S.lessons[l].max});
 var h='<section class="x-screen"><div class="x-card x-score"><p class="x-hint">'+(name?'أحسنتَ يا '+name+'، ':'')+tone+'</p><div class="x-big">'+S.total+' <small>من 50</small></div><p class="x-lead">'+S.pct+'٪'+(st.timeUp?' · انتهى الوقت':'')+'</p></div>'+
 '<div class="x-units">'+units.map(function(o){return'<div class="x-card x-unit"><b><span>'+esc(Q.units[o.u].title)+'</span><span>'+o.x.got+'/'+o.x.max+'</span></b><div class="x-bar2'+(o.p<60?' lo':'')+'"><i style="width:'+o.p+'%"></i></div><p class="x-hint">'+o.p+'٪ · '+(o.p>=80?'متمكّن من هذه الوحدة':o.p>=60?'جيد، راجع الأخطاء أدناه':'تحتاج مراجعة هذه الوحدة')+'</p>'+(o.p<80?'<a class="x-btn x-sec" href="../g8/math/'+Q.units[o.u].link+'">راجع دروس هذه الوحدة</a>':'')+'</div>'}).join('')+'</div>';
 if(weak.length)h+='<div class="x-card"><h3>دروس تستحق المراجعة</h3><ul>'+weak.map(function(l){return'<li>'+esc(l+' '+Q.lessons[l])+'</li>'}).join('')+'</ul></div>';
 var msg=(name?name+' حصل':'حصلتُ')+' على '+S.total+' من 50 في امتحان رياضيات الصف الثامن (الوحدة 1 و2) من بستان التعلّم. جرّبوا الامتحان مجانًا وبلا تسجيل:';
 h+='<a class="x-btn x-wa" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(msg+'\n'+URL)+'">شاركوا النتيجة على واتساب</a>'+
  (navigator.share?'<button class="x-btn x-sec" id="sh">مشاركة</button>':'')+
  '<div class="x-row"><button class="x-btn x-main" id="again">أعد الامتحان</button><a class="x-btn x-ghost" href="../g8/math/">دروس الصف الثامن</a></div>'+
  '<h2>مراجعة الأسئلة</h2><div class="x-tabs"><button class="x-chip" data-f="all" aria-pressed="'+(filter==='all')+'">كل الأسئلة</button><button class="x-chip" data-f="bad" aria-pressed="'+(filter==='bad')+'">الأخطاء فقط</button></div><div class="x-rv">';
 QS.forEach(function(q,i){var g=S.results[i];if(filter==='bad'&&g.ok)return;var r={ans:st.answers[q.n],ord:st.orders[q.n]};
  h+='<article class="x-ri'+(g.ok?'':' bad')+'"><div class="x-tags"><span class="sec">'+q.n+'</span><span>'+esc(q.lesson+' '+Q.lessons[q.lesson])+'</span><span>'+g.marks+'/'+q.marks+'</span></div><p class="q">'+H(q.q)+'</p>'+
   '<p class="st">'+(g.ok?'✓ إجابتك صحيحة: ':g.answered?'✗ إجابتك: ':'… ')+ansText(q,r)+'</p>'+(g.ok?'':'<p class="ok">الجواب الصحيح: '+corText(q)+'</p>')+(g.why&&WHY[g.why]?'<p class="x-hint">'+WHY[g.why]+'</p>':'')+'<p class="x-why">'+H(q.why)+'</p></article>'});
 if(filter==='bad'&&S.results.every(function(g){return g.ok}))h+='<p class="x-warn">لا أخطاء! جميع إجاباتك صحيحة.</p>';
 return h+'</div></section>'}
function render(){if(view==='start')app.innerHTML=startHTML();else if(view==='exam')app.innerHTML=examHTML();else if(view==='submit')app.innerHTML=submitHTML();else app.innerHTML=resultHTML();bind();if(view==='exam'){updPreview();updTimer()}}
/* ---------- الأحداث ---------- */
function $(id){return document.getElementById(id)}
function setAns(q,v){st.answers[q.n]=v;flush();updProg()}
function updProg(){var n=answered(),i=$('pgi');if(i){i.style.width=Math.round(100*n/N)+'%';$('pgt').textContent='أجبتَ عن '+n+' من '+N}}
function updPreview(){var q=QS[st.idx];if(q.type!=='short')return;var p=$('pv'),i=$('ans');if(p&&i){var m=C.previewMarkup(i.value);p.innerHTML=m?H(m):'<span class="x-hint">هنا تظهر معاينة جوابك</span>'}}
function key(k){var i=$('ans');if(!i)return;var s=i.selectionStart==null?i.value.length:i.selectionStart,e=i.selectionEnd==null?s:i.selectionEnd;
 if(k==='del'){if(s===e&&s>0)i.setRangeText('',s-1,e,'end');else i.setRangeText('',s,e,'end')}else i.setRangeText(k,s,e,'end');
 i.dispatchEvent(new Event('input',{bubbles:true}));if(devkb||document.activeElement===i)try{i.focus({preventScroll:true})}catch(x){}}
function bind(){
 var b=function(id,f){var e=$(id);if(e)e.addEventListener('click',f)};
 if(view==='start'){
  b('go',function(){startPref.name=$('nm').value.trim().slice(0,20);startPref.timer=$('tm').checked;startPref.auto=$('au').checked;begin(fresh())});
  b('resume',function(){var p=load(KEY);if(p){p.since=Date.now();p.running=true;begin(p,true)}});
  b('restart',function(){drop(KEY);go('start')});
  if($('tm'))$('tm').addEventListener('change',function(){$('autoL').hidden=!this.checked});
  if($('nm'))$('nm').addEventListener('input',function(){startPref.name=this.value.slice(0,20)});return}
 if(view==='exam'){var q=QS[st.idx];
  b('navb',function(){navOpen=!navOpen;render()});
  b('prev',function(){move(st.idx-1)});b('next',function(){if(st.idx===N-1){flush();go('submit')}else move(st.idx+1)});
  b('fin',function(){flush();go('submit')});
  b('tpause',function(){pauseT(true)});b('resumeT',function(){pauseT(false)});b('thide',function(){hideT=!hideT;render()});
  b('kb',function(){devkb=!devkb;render();var i=$('ans');if(i)i.focus()});
  document.querySelectorAll('[data-go]').forEach(function(e){e.addEventListener('click',function(){navOpen=false;move(+e.getAttribute('data-go'))})});
  if(q.type==='mcq')document.querySelectorAll('input[name=o]').forEach(function(e){e.addEventListener('change',function(){setAns(q,+e.value)})});
  if(q.type==='tf')document.querySelectorAll('input[name=o]').forEach(function(e){e.addEventListener('change',function(){setAns(q,e.value==='true')})});
  if(q.type==='short'){var i=$('ans');i.addEventListener('input',function(){setAns(q,i.value);updPreview()});
   i.addEventListener('keydown',function(ev){if(ev.key==='Enter'){ev.preventDefault();if(st.idx<N-1)move(st.idx+1)}});
   document.querySelectorAll('[data-k]').forEach(function(e){e.addEventListener('pointerdown',function(ev){ev.preventDefault()});e.addEventListener('click',function(){key(e.getAttribute('data-k'))})})}
  return}
 if(view==='submit'){b('doFin',finish);b('back',function(){go('exam')});document.querySelectorAll('[data-go]').forEach(function(e){e.addEventListener('click',function(){st.idx=+e.getAttribute('data-go');navOpen=false;go('exam')})});return}
 if(view==='result'){b('again',function(){drop(KEY);startPref.name=st.name;startPref.timer=st.timer;startPref.auto=st.auto;st=null;go('start')});
  b('sh',function(){var S=C.score(QS,st.answers,st.orders);navigator.share({title:'امتحان رياضيات الصف الثامن',text:(st.name?st.name+' حصل':'حصلتُ')+' على '+S.total+' من 50 في امتحان رياضيات الصف الثامن من بستان التعلّم.',url:URL}).catch(function(){})});
  document.querySelectorAll('[data-f]').forEach(function(e){e.addEventListener('click',function(){filter=e.getAttribute('data-f');var y=window.scrollY;render();window.scrollTo(0,y)})})}}
function move(i){st.idx=Math.max(0,Math.min(N-1,i));flush();render();window.scrollTo(0,0);var t=$('qt');if(t){t.setAttribute('tabindex','-1');t.focus({preventScroll:true})}}
function pauseT(p){if(p){st.elapsed=elapsed();st.running=false;paused=true}else{st.since=Date.now();st.running=true;paused=false}flush();render()}
function begin(s,resume){st=s;paused=false;navOpen=false;filter='all';flush();go('exam');startTick()}
function finish(){stopTick();st.elapsed=elapsed();st.running=false;st.done=true;var S=C.score(QS,st.answers,st.orders);
 save(LAST,{date:Date.now(),name:st.name,total:S.total,pct:S.pct,u1:S.units[1].got,u2:S.units[2].got,ms:st.elapsed});drop(KEY);go('result')}
function updTimer(){if(!st||!st.timer||view!=='exam')return;var o=$('tmo'),rem=Q.minutes*60000-elapsed();
 if(o&&!hideT)o.textContent=mmss(rem);if(rem<=0){var l=$('late');if(l&&!st.auto)l.hidden=false;if(st.auto&&st.running){st.timeUp=true;finish()}}}
function startTick(){stopTick();tick=setInterval(function(){updTimer();if(Date.now()-saveAt>5000){saveAt=Date.now();flush()}},1000)}
function stopTick(){if(tick){clearInterval(tick);tick=null}}
document.addEventListener('visibilitychange',function(){if(document.hidden)flush()});
window.addEventListener('pagehide',flush);
go('start',false);
})();
