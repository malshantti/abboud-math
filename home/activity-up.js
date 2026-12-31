/* المختبر والمغامرات والأساسيات بالشكل الجديد (المرحلة 18): الرياضيات والإنجليزية للصفين السادس والثامن.
   يطلبه profiles.js قبل lesson.js حين تكون تجربة الشكل الجديد مفتوحة عند المشرف فقط، ويشغّله lesson.js بعد وصول ملفات الشكل.
   - محرّك المادة (app.js وما معه) يبني صفحته ويشغّلها كما هي، ثم تُنقل قطعها نفسها (بأزرارها) إلى الشكل الجديد.
     فهو الذي يصحّح ويحسب النقاط ويحفظ، ولا نسخة ثانية من حسابه هنا.
   - هذا الملف يقرأ التقدّم فقط، ولا يكتب في أي مفتاح.
   - إن تعذّر عرض صفحة تعود الصفحة الحالية كما كانت. */
window.BL_ACTUP=function(K){
'use strict';
const D=document,{ic,h1,HOME,CODE,SUB,LES,G,ar,esc,$,$$}=K,MATH=SUB==='math',C=window.CURR,E=window.ENC;
Object.assign(K.I,{back:'M9 5l7 7-7 7',down:'m5 9 7 7 7-7',clock:'M12 4a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 8v5l3 2M9.500 2h5',truth:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.500l3 3 5-6',pen:'M4 20l1-4.500L16.500 4a2 2 0 0 1 3 3L8 18.500zM14 6.500l3 3',
 order:'M4 6h9M4 12h9M4 18h9M18 5v14M15.500 16.500 18 19l2.500-2.500',abc:'M4 18 8 7l4 11M5.500 14.500h5M20 18v-7M20 14.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',home:'M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-6h4v6',ask:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.400-1.100.9-1.100 1.800M12 16.800v.1',
 users:'M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5.500a3.300 3.300 0 0 1 0 6.200M18 14.500c2.200.7 3.500 2.600 3.500 5.500',grid:'M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16',sound:'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',
 mic:'M12 3.500a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6',find:K.I.zoom,flag:'M5 21V4M5 5c4-2.500 7 2.500 12 0v9c-5 2.500-8-2.500-12 0',pie:'M12 3.500a8.500 8.500 0 1 0 8.500 8.500H12zM15.500 3.700a8.500 8.500 0 0 1 4.800 4.800h-4.800z',
 scale:'M12 4v16M8 20h8M4.500 7h15M7 7l-3 6.500h6zM17 7l-3 6.500h6zM4 13.500a3 3 0 0 0 6 0M14 13.500a3 3 0 0 0 6 0',tri:'M12 4.500 21 19H3zM6.500 19a4 4 0 0 0-1.200-3.500',circle:'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 12h8.500M12 12v.1',line:'M3 12h18M6 9v6M12 9v6M18 9v6M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500',
 dice:'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1',lock:'M6.500 11h11v9h-11zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'});
const LABI=MATH?{fr:'pie',bs:'scale',sq:'grid',pct:'grid',circ:'circle',tri:'tri',prob:'dice',nl:'line',at:'grid',py:'tri',trig:'tri',pie:'pie',race:'clock'}:{sb:'order',tm:'clock',pb:'abc',pm:'mic',sl:'pen',race:'clock'};

// ———— قراءة ————
const dec=s=>{try{return decodeURIComponent(s)}catch(e){return s}},parse=h=>h.replace(/\?.*$/,'').replace(/^#\/?/,'').split('/').map(dec);
const KEY=MATH?(G==='g8'?'abboud_math_v1':'bustan_g6_math_v1'):'';
/* التقدّم المحفوظ، للعلامات في القوائم. */
function saved(){try{return(MATH?JSON.parse(window.PROFILES&&PROFILES.readProgress?PROFILES.readProgress(KEY):localStorage.getItem(KEY)):window.EN_APP&&EN_APP.S())||{}}catch(e){return{}}}
const app=$('#app'),page=()=>MATH?$('.page',app):app,num=s=>(String(s).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).match(/\d+/g)||[]).map(Number);
const txt=(s,r)=>{const e=$(s,r);return e?e.textContent.replace(/\s+/g,' ').trim():''},en=t=>'<bdi dir="ltr" lang="en">'+esc(t)+'</bdi>';
const say=(n,one,two,few,many)=>n===1?one:n===2?two:ar(n)+' '+(n%100>2&&n%100<11?few:many),acts=n=>say(n,'نشاط واحد','نشاطان','أنشطة','نشاطًا'),words=n=>say(n,'كلمة واحدة','كلمتان','كلمات','كلمة'),lessons=n=>say(n,'درس واحد','درسان','دروس','درسًا'),times=n=>say(n,'مرة واحدة','مرتان','مرات','مرة');

// ———— القوائم ————
/* x: الرابط h، والعنوان t، والسطر الصغير s، والأيقونة i أو الصورة img، والعلامة z (نص) وok. */
const row=x=>'<li>'+(x.off?'<div class="li off" aria-disabled="true">':'<a class="li" href="'+esc(x.h)+'">')+'<span class="pic'+(x.img?' ph':'')+'">'+(x.img?'<img src="'+esc(x.img)+'" alt="" loading="lazy" decoding="async">':ic(x.i||'star'))+'</span><span class="grow"><b dir="auto">'+x.t+'</b>'+(x.s?'<small dir="auto">'+x.s+'</small>':'')+'</span>'+(x.z||x.ok?'<span class="st'+(x.ok?' ok':'')+'">'+(x.ok?ic('check'):'')+'<span>'+x.z+'</span></span>':'')+(x.off?'':ic('left'))+(x.off?'</div>':'</a>')+'</li>';
const list=xs=>'<section class="card"><ul class="list">'+xs.map(row).join('')+'</ul></section>';
const head=(t,p,z)=>'<header class="head"><div><h1 id="h" tabindex="-1">'+t+'</h1><p>'+p+'</p></div><img src="'+HOME+'img/zaytoun-'+z+'.webp" alt="" height="136"></header>';
const box=(t,small,open)=>'<details class="card unitbox"'+(open?' open':'')+'><summary><span class="grow"><b role="heading" aria-level="2" dir="auto">'+t+'</b>'+(small?'<small>'+small+'</small>':'')+'</span>'+ic('down')+'</summary><div class="in"></div></details>';
const POS={};
D.addEventListener('click',e=>{if($('#bl .lst')&&e.target.closest&&e.target.closest('#bl .li'))POS[location.hash]=scrollY});
function openList(title,html,p,z,o){K.page(Object.assign({title,list:1,up:location.hash,out:HOME+'#'+CODE,outName:'رجوع إلى صفحة المادة',html:head(title,p,z)+html,cls:'lst'},o));const y=POS[location.hash];delete POS[location.hash];if(y)setTimeout(()=>scrollTo(0,y),0)}

/* أدوات المختبر كما في صفحته الحالية. */
function tools(){
 const s=saved(),n=s.labs||{},best=(s.games||{}).race||0,d=D.createElement('div');let xs;
 if(MATH)xs=Object.entries(window.LAB.T).map(([k,t])=>({k,h:'#/lab/'+k,t:esc(t.title),s:esc(t.desc.split('.')[0])+'.'})).concat({k:'race',h:'#/game',t:'سباق الأعداد',s:'كم عملية تحسب في دقيقة؟'});
 else{xs=TOOLS.map(([k,t,s])=>({k,h:'#/lab/'+k,t,s}))}
 return xs.map(x=>{const c=n[x.k]||0;return Object.assign(x,{i:LABI[x.k]||'lab',ok:!!c||x.k==='race'&&best>0,z:x.k==='race'&&best?'<span class="sr">أفضل نتيجة </span>'+ar(best):c?'جرّبته':''})})}
const TOOLS=[['sb','باني الجمل','رتّب الكلمات واسمع الجملة.'],['tm','آلة الأزمنة','غيّر الوقت وشاهد الفعل يتغيّر.'],['pb','دمج الأصوات','ادمج الصوتين واسمع الكلمة.'],['pm','مرآة النطق','سجّل صوتك وقارنه بالنموذج.'],['sl','مختبر الإملاء','اسمع الكلمة واكتبها حرفًا حرفًا.'],['race','سباق الكلمات','كم كلمة تعرف في دقيقة؟']];
function labPage(){const xs=tools(),n=xs.filter(x=>x.ok).length;
 openList('المختبر',list(xs)+(MATH?'':'<h2>تدريب كل وحدة</h2>'+list([{h:'#/listen',t:'تمارين الاستماع',s:'استمع واختر، وحدة وحدة.',i:'sound'},{h:'#/speak',t:'تدريب النطق',s:'كلمات كل وحدة، كلمة كلمة.',i:'mic'}])),n?'جرّبت '+ar(n)+' من '+acts(xs.length)+'.':'جرّب الفكرة بيديك وشاهد ما يتغيّر. هنا '+acts(xs.length)+'.','lab')}
function playPage(p){const s=saved(),o=(a,b)=>(s[a]||{})[b]||0;
 if(MATH){const v=Object.values(o('village','done')||{}).filter(Boolean).length,z=(n,t)=>n?{ok:1,z:t}:{};
  return openList('المغامرات',list([Object.assign({h:'#/village',t:'قصة القرية',s:'أعد بناء القرية بحل المسائل، فصلًا فصلًا.',i:'home'},v?{ok:v>5,z:ar(v)+' من ٦'}:{}),Object.assign({h:'#/detective',t:'محقق الأخطاء',s:'سطر واحد في الحل خاطئ. اكتشفه.',i:'find'},z(o('det','solved'),say(o('det','solved'),'قضية','قضيتان','قضايا','قضية'))),
   Object.assign({h:'#/teach',t:'أنت المعلم',s:'زيتون أخطأ في الحل، فاشرح له.',i:'users'},z(o('teach','n'),times(o('teach','n')))),Object.assign({h:'#/coach',t:'المدرب: لماذا؟',s:'يسألك عن السبب، ولا يعطيك الجواب.',i:'ask'},z(o('coach','n'),times(o('coach','n')))),
   Object.assign({h:'#/board',t:'لوحة الكتابة',s:'اكتب خطوات الحل بيدك.',i:'pen'},z(o('board','done'),times(o('board','done')))),{h:'#/sky',t:'سماء مهاراتي',s:'كل مهارة نجمة، وتلمع حين تتقنها.',i:'star'}]),'اليوم أنت المعلم، أو المحقق، أو باني القرية.','basket')}
 const adv=s.adv||{},ms=$$('.mission-card',p).map(a=>{const id=a.getAttribute('href').split('/').pop(),r=adv[id],im=$('.mission-img img',a);return{h:a.getAttribute('href'),t:esc(txt('b',a)),s:esc(txt('.mission-copy>span',a))+'<br>'+esc(txt('small',a)),img:im?im.getAttribute('src'):'',i:'flag',ok:!!r&&r.best>=70,z:r?'<span class="sr">أفضل نتيجة </span>'+ar(r.best)+'٪':''}}),d=o('det','n');
 openList('المغامرات',list(ms)+'<h2>مغامرات أكثر</h2>'+list([{h:'#/detective',t:'محقق الأخطاء',s:'جملة واحدة فيها خطأ. اكتشفها.',i:'find',ok:d>0,z:d?say(d,'قضية','قضيتان','قضايا','قضية'):''},tools().find(x=>x.k==='race')]),'قصص قصيرة من وحدات الكتاب: اسمع، واختر، واكتب.','basket')}

// ———— النشاط نفسه ————
let eyes=null,lifted=null,Y=0;addEventListener('scroll',()=>{Y=scrollY},{passive:true});addEventListener('click',()=>{Y=scrollY},true);
const off=()=>{if(eyes){eyes.disconnect();eyes=null}lifted=null};
/* o: العنوان title، والرجوع back=[الرابط، اسم الزر، الوصف]، والقطع nodes، وما قبلها top وبعدها after، والزر الكبير next. */
function show(o){
 const b=o.back,y=Y,f=o.soft&&o.stay&&D.activeElement,mark=f&&f.closest&&f.closest('#bl .hold')&&[...f.attributes].filter(a=>/^(?:id|data-)/.test(a.name)).map(a=>'['+a.name+'="'+a.value.replace(/["\\]/g,'\\$&')+'"]').join('');
 K.page({title:o.title,up:location.hash,soft:o.soft,out:b[0],outName:b[2],go:location.hash,cls:'act k-'+o.cls,html:(o.kick||'')+h1(o.h||esc(o.title))+(o.lead?'<p class="mut">'+o.lead+'</p>':'')+(o.top||'')+'<div class="hold"></div>'+(o.after||''),foot:'<a class="btn line" href="'+esc(b[0])+'">'+b[1]+'</a>'+(o.next||''),leave:off});
 const root=$('#bl.qz'),hold=$('.hold',root);hold.append(...o.nodes.filter(n=>n&&(n.nodeType===1||n.textContent.trim())));if(o.init)o.init(root);
 /* في المحادثة ينزل المكان مع كل ردّ حتى لا تختفي الخيارات خلف الشريط السفلي، بعد أول إجابة من الطالب. */
 let talk=0;const follow=()=>{const a=$('#cact,#tact,#vact',hold);if(!talk||!a)return;const r=a.getBoundingClientRect(),low=r.height?r.bottom:$('.dlgbox',hold).getBoundingClientRect().bottom,gap=low+16-$('.foot',root).getBoundingClientRect().top;if(gap>0)scrollBy(0,r.height?Math.min(gap,Math.max(0,r.top-90)):gap)};
 if($('.dlgbox',hold))hold.addEventListener('click',()=>{talk=1},true);
 const on=()=>{shape(root);lift(root);if(o.watch)o.watch(root);if(!MATH)K.digits(root);if(talk)requestAnimationFrame(follow)};on();
 if($('#bl.qz')!==root||!hold.isConnected)return;eyes=new MutationObserver(()=>{if(root.isConnected)on()});eyes.observe(hold,{childList:true,subtree:true});
 if(o.soft&&o.stay){scrollTo(0,y);const n=mark&&$(mark,hold);if(n)n.focus({preventScroll:true})}}
/* الزر الكبير للخطوة ينزل إلى أسفل الشاشة، ويبقى مكانه معلَّمًا: إن أعاد المحرّك رسم المكان زال الزر معه. */
const BIG=['#anext','#vnext','#cnext','#rgo','#tact .center>a.btn:not(.ghost)','#vact .center>a.btn:not(.ghost)','#dact .center>a.btn','#dfb>a.btn','#bfb>a.btn','#achk'];
function lift(root){const f=$('.foot>div',root),hold=$('.hold',root);if(!f)return;
 if(lifted&&(!lifted.mark.isConnected||lifted.mark.hidden)){lifted.b.remove();lifted=null}
 const b=BIG.map(s=>$$(s,hold).find(x=>!x.hidden)).find(Boolean);if(!b)return;if(lifted){if(lifted.mark===b)return;lifted.b.remove()}$$('.cta',f).forEach(x=>x.remove());
 /* سباق الأعداد يبحث عن زرّه داخل مكانه، فيبقى فيه مخفيًا وننوب عنه بزر في الأسفل. */
 if(MATH&&b.id==='rgo'){const c=D.createElement('button');c.type='button';c.className='btn cta';c.textContent=b.textContent.trim();c.insertAdjacentHTML('beforeend',ic('next'));c.addEventListener('click',()=>b.click());f.append(c);lifted={b:c,mark:b};return}
 const mark=D.createComment('');b.replaceWith(mark);b.className='btn cta';$$('.nav-arrow,svg',b).forEach(x=>x.remove());b.textContent=b.textContent.trim();if(b.id!=='achk')b.insertAdjacentHTML('beforeend',ic('next'));f.append(b);lifted={b,mark}}
/* أسماء الأصناف التي يعرفها شكل الدرس، على قطع المحرّك نفسها. */
const NAMES={cin:'مسألة جديدة',del:'احذف آخر رمز',clr:'امسح السطر'};
function shape(root){const h=$('.hold',root);$$('button:not([aria-label])',h).forEach(b=>{const n=NAMES[b.id]||NAMES[b.dataset.k];if(n&&!b.textContent.trim())b.setAttribute('aria-label',n)});$$('.opts-en,.opts-pic,.choices',h).forEach(x=>x.classList.add('opts'));$$('.opts-pic',h).forEach(x=>x.classList.add('two','pic'));$$('.choices',h).forEach(x=>x.classList.add('two'));$$('.choice:not(.opt)',h).forEach(x=>x.classList.add('opt'));$$('.au:not(.wide)',h).forEach(x=>{if($('span',x))x.classList.add('wide')});$$('.chip.st-mastered:not(.on)',h).forEach(x=>{x.classList.add('on');x.setAttribute('aria-current','true')})}
const REST=(p,skip)=>[...p.childNodes].filter(n=>!(n.nodeType===1&&n.matches(skip)));
/* «مرتبط بـ» و«الدرس المرتبط»: الدروس بأسمائها الكاملة. */
function related(p){const xs=[];$$('.card',p).forEach(c=>{if(!/^(?:مرتبط بـ|الدرس المرتبط)/.test(txt('h3',c)))return;$$('a[href^="#/lesson/"]',c).forEach(a=>{const id=a.getAttribute('href').slice(9),l=LES.find(x=>x.id===id)||C.prerequisites.find(x=>x.id===id);xs.push([a.getAttribute('href'),l?l.t||l.title:a.textContent.trim()])});c.remove()});
 return xs.length?'<section class="card rev"><h2>من دروسك</h2><div class="more">'+xs.map(([h,t])=>'<a class="mo" href="'+esc(h)+'">'+ic('book')+'<span dir="auto">'+esc(t)+'</span>'+ic('left')+'</a>').join('')+'</div></section>':''}
const LABB=['#/lab','كل الأنشطة','رجوع إلى المختبر'],PLAYB=['#/play','كل المغامرات','رجوع إلى المغامرات'],BASB=['#/basics','الأساسيات','رجوع إلى الأساسيات'];
const nextTool=k=>{const xs=tools(),x=xs[xs.findIndex(y=>y.k===k)+1];return x?'<a class="btn cta" href="'+x.h+'">النشاط التالي'+ic('next')+'</a>':''};
/* نهاية السباق: المشهد الأخير نفسه الذي في الدرس. النتيجة حفظها المحرّك. */
const raced=(ok,best)=>{off();K.finale({title:MATH?'سباق الأعداد':'سباق الكلمات',back:'#/lab',backName:'كل الأنشطة',go:location.hash,stars:-1,note:(ok?'أجبت إجابة صحيحة عن '+ar(ok)+'.':'جرّب مرة ثانية، وابدأ بهدوء.')+(best>ok?' أفضل نتيجة لك '+ar(best)+'.':ok?' هذه أفضل نتيجة لك.':'')},'انتهى الوقت!')};

function labMath(p,k){const t=window.LAB.T[k];if(!t)return labPage();const rel=related(p);show({title:t.title,cls:'lab t-'+k,back:LABB,lead:esc(t.desc),nodes:[$('#labroot',p)],after:rel,next:nextTool(k)})}
function game(p){show({title:'سباق الأعداد',cls:'race',back:LABB,lead:txt('p.muted',p),nodes:[$('#groot',p)],watch(root){const q=$('#rq',root);if(q&&/^انتهى الوقت/.test(q.textContent.trim())){const n=num(q.textContent);raced(n[0]||0,n[1]||0)}else if(q&&q.textContent.trim()==='جاهز؟')q.textContent='اضغط «ابدأ» حين تكون جاهزًا.'}})}
function labEn(p,k,soft){const t=TOOLS.find(x=>x[0]===k),w=$('.lab-tool',p);if(!t||!w)return labPage();const lead=txt('p.muted',w);
 show({title:t[1],cls:(k==='race'?'race':'lab')+' t-'+k,back:LABB,lead:esc(lead),nodes:REST(w,'.back,h1,h1+p.muted'),next:k==='race'?'':nextTool(k),soft,stay:1,
  watch(root){if(k!=='race')return;const h=$('#rc h2:not(.race-w)',root);if(h&&/إجابة صحيحة من/.test(h.textContent))raced(num(h.textContent)[0]||0,num(txt('#rc p',root))[0]||0)}})}

// ———— مغامرات الرياضيات ————
function teach(p){const c=$('.tcount',p),b=c&&$('b',c),topic=b?b.textContent.trim():'';if(c)c.remove();show({title:'أنت المعلم',cls:'talk k-teach',back:PLAYB,lead:'زيتون محتار في مسألة'+(topic?' من «'+esc(topic)+'»':'')+'. رتّب له الخطوات، ثم اختر السبب.',nodes:[$('.chips-row',p),$('.card.teach',p)],
 init(root){const r=$('.chips-row',root),on=r&&$('.st-mastered',r);if(on)r.scrollLeft=on.offsetLeft-r.offsetWidth/2+on.offsetWidth/2}})}
function detective(p){const h=$('.det-head',p),a=$('.files',p),b=$('p b',h),rank=b?b.textContent.trim():'',next=txt('small',h);
 show({title:'محقق الأخطاء',cls:'det',back:PLAYB,lead:esc(rank)+(next?'. '+esc(next)+'.':'.'),nodes:[$('.casefile',p),$('#dstage',p).closest('.card')],after:a?box('أرشيف القضايا',say(a.children.length,'قضية واحدة','قضيتان','قضايا','قضية')):'',init(root){if(a)$('.unitbox .in',root).append(a);const t=x=>x.textContent.replace(/[\s:.]+/g,'');$$('.casefile>*',root).forEach((x,i,xs)=>{if(i&&t(x)&&t(x)===t(xs[i-1]))x.hidden=true})}})}
function village(p,id){const scene=$('.vscene',p);
 if(!$('#vbox',p)){const n=$$('.chap.done',p).length,v=$('.vprog',p),done=$('.chapters',p).nextElementSibling;if(v)v.remove();
  const xs=$$('.chap',p).map(a=>{const lock=a.classList.contains('lock'),ok=a.classList.contains('done');return{h:a.getAttribute('href'),t:esc(txt('b',a)),s:esc(txt('.muted',a)),i:lock?'lock':'home',off:lock,ok,z:ok?'مبني':''}});
  return show({title:'قصة القرية',cls:'town',back:PLAYB,lead:n?'بنيت '+ar(n)+' من ٦ أجزاء.':'قرية تنتظرك. كل فصل تنهيه يبني جزءًا منها.',nodes:[scene],after:(done?'<p class="hint"><b>'+esc(txt('h2,h3,b',done)||done.textContent.trim())+'</b></p>':'')+list(xs)})}
 const rel=related(p);show({title:txt('h1',p),cls:'talk k-chapter',back:['#/village','القرية','رجوع إلى القرية'],nodes:[scene,$('#vbox',p).closest('.card')],after:rel,watch(root){const g=$('#vact .center a.ghost',root);if(!g)return;const f=$('.foot .line',root);if(f&&f!==g){g.className='btn line';g.textContent='القرية';f.replaceWith(g)}}})}
/* لوحة الكتابة تأخذ مقاس مكانها، فنعيد ضبطه بعد النقل. */
function board(p){show({title:'لوحة الكتابة',cls:'board',back:PLAYB,lead:txt('p.muted',p),nodes:REST(p,'.back,h1,h1+p.muted'),init(root){$$('.bl-row .ib',root).forEach(b=>b.classList.remove('ib'));(window.__pads||[]).forEach(x=>x.fit());$('#bchk',root).classList.add('pri');$$('.bl-in',root).forEach(e=>{e.placeholder='خطوتك'})}})}
/* كل نجمة باسمها كاملًا، ورابطها هو رابط بطاقتها في الصفحة الحالية. لمعانها كما حسبه المحرّك. */
function sky(p){const gs=$$('.cons',p).map(g=>({t:txt('.cn',g),xs:$$('.star',g).map(s=>({id:s.dataset.id,t:s.getAttribute('aria-label'),v:Math.round((+(($('.halo',s)||{style:{}}).style.opacity)||0)*200),un:s.classList.contains('un'),br:s.classList.contains('br')}))})).filter(g=>g.xs.length),d=D.createElement('div');d.className='units';
 const lit=x=>x.br,all=gs.flatMap(g=>g.xs),n=all.filter(x=>!x.un).length;let open=0;
 d.innerHTML=gs.map(g=>{const k=g.xs.filter(x=>!x.un).length,o=!open&&(k>0||!n);if(o)open=1;return box(esc(g.t),k?'تدرّبت على '+ar(k)+' من '+ar(g.xs.length):say(g.xs.length,'نجمة واحدة','نجمتان','نجوم','نجمة'),o)}).join('');
 $$('.in',d).forEach((x,i)=>{x.innerHTML='<div class="night">'+gs[i].xs.map(s=>'<a href="#/'+(s.un?'lesson':'practice')+'/'+esc(s.id)+'"><img src="'+HOME+'img/star.webp" alt="" width="134" height="132" style="opacity:'+(s.un?.28:Math.max(.4,s.v/100))+'"'+(s.un?' class="off"':'')+'><span dir="auto">'+esc(s.t)+'</span><small>'+(s.un?'نتعلّمها':lit(s)?'لامعة':'تحتاج مراجعة')+'</small></a>').join('')+'</div>'});
 show({title:'سماء مهاراتي',cls:'sky',back:PLAYB,lead:'كل نجمة مهارة. التي تتقنها تلمع، والتي تتركها مدة تخفت.',nodes:[d]})}
function coach(p){const c=$('.card.chat',p),h=c&&$('.chat-h',c),m=txt('#cstat',p);if(h)h.hidden=true;show({title:'المدرب: لماذا؟',cls:'talk k-coach',back:PLAYB,lead:txt('p.muted',p),nodes:[c],after:/تجريبي/.test(m)?'<p class="mut small">'+esc(m)+'</p>':''})}

// ———— مغامرات الإنجليزية ————
/* ردّ المحرّك على الإجابة ينزل إلى أسفل الشاشة كما في أسئلة الدرس. */
function reply(root,slot){const s=$(slot,root),m=s&&$('.fb-en',s);if(!m)return;const f=$('.foot',root),ok=m.classList.contains('ok');$('.foot>div',root).insertAdjacentHTML('afterbegin','<div class="msg"><img src="'+HOME+'../assets/img/z-'+(ok?'celebrate':'encourage')+'.webp" alt="" width="64" height="64"><div role="status"></div></div>');$('.msg>div',f).append(...m.childNodes);m.remove();f.classList.add(ok?'good':'miss');const l=$('.line',f);if(l)l.remove();
 const n=$('.cta',f);if(n)n.focus({preventScroll:true});const g=$('.hold .opt.ok,.hold .bad-sent,.hold .bline,.hold .spin',root),gap=g?g.getBoundingClientRect().bottom+16-f.getBoundingClientRect().top:0;if(gap>0)scrollBy(0,gap)}
function mission(p,id,soft){const w=$('.adv-run',p);
 if(!w){const d=$('.done-en',p);if(!d)return playPage(p);const t=txt('p',d),n=num(t),xp=(t.match(/\+\s*([\d٠-٩]+)\s*XP/)||[])[1],stars=$$('.stars .on',d).length,u=$('a[href^="#/u/"]',d);
  return K.finale({title:txt('h1',d),back:'#/play',backName:'كل المغامرات',go:location.hash,n:n[1]||0,ok:n[0]||0,pc:n[2]||0,pts:num(xp||'')[0]||0,stars,more:u?[{h:u.getAttribute('href'),t:u.textContent.trim()}]:[]},stars>2?'مهمة كاملة!':'أنهيت المهمة!')}
 const title=txt('h1',w),c=num(txt('.qcount',w)),bar=$('.qtop-en .bar i',w),a=$('.adv-ar',w),quiz=!!$('.qcard-en',w),long=a&&a.textContent.trim().length>90;let h='';if(a&&!long){h=esc(a.textContent.trim());a.classList.add('gone')/* يبقى مخفيًا في مكانه: تقرير الأهل يقرأ منه نص السؤال */}
 show({title,h:h||esc(title),cls:'mission'+(quiz?' q':''),back:PLAYB,soft,kick:'<div class="track" role="progressbar" aria-label="مكانك في المهمة" aria-valuemin="1" aria-valuemax="'+(c[1]||1)+'" aria-valuenow="'+(c[0]||1)+'"><div class="fill" style="width:'+(bar?bar.style.width:0)+'"></div></div><p class="mut small">'+esc(txt('.qcount',w))+'</p>',nodes:REST(w,'.qtop-en,h1'),
  init(root){const b=$('#achk',root);if(b){const line=$('#abl',root),sp=$('#asp',root),all=$$('.tiles-en .tile-en',root).length,set=()=>{b.disabled=sp?!sp.value.trim():$$('.tile-en',line).length<all};set();if(sp)sp.addEventListener('input',set);else new MutationObserver(set).observe(line,{childList:true})}},
  watch(root){reply(root,'#afb')}})}
function spot(p){const d=$('.det-card',p),t=d?$$('p',d).map(x=>x.textContent.trim()):[];show({title:'محقق الأخطاء',cls:'mission q',back:PLAYB,h:'أي جملة فيها خطأ؟',lead:esc((t[1]||'').replace(/\s*القضايا المحلولة.*$/,'')),nodes:REST(p,'.back,h1,.det-card'),watch(root){reply(root,'#dfb')}})}

// ———— الأساسيات ————
function basicsPage(p){openList('الأساسيات',list($$('.bas-tile',p).map(a=>{const h=a.getAttribute('href');return{h,t:txt('b',a),s:txt('small',a),i:/rules|grammar/.test(h)?'star':/found/.test(h)?'abc':/pre/.test(h)?'again':'book'}})),'كل ما تحتاجه من الكتاب في مكان واحد للمراجعة السريعة.','teacher')}
function basics(p,id){if(!id||$('.bas-tile',p))return basicsPage(p);
 const title=txt('h1',p),us=$$('details.bas-unit',p),fix=n=>{$$('.bas-l>a',n).forEach(a=>{const h=D.createElement('h3');a.replaceWith(h);h.append(a)});return n};let d=D.createElement('div');
 if(us.length){d.className='units';d.innerHTML=us.map((u,i)=>{const s=$('summary',u).textContent.trim().split(' · '),n=$$('.bas-v>li',u).length,g=$$('.bas-l',u).length;return box(esc(s[0])+(s[1]?' <span class="en" dir="ltr" lang="en">'+esc(s.slice(1).join(' · '))+'</span>':''),n?words(n):MATH?lessons(g):say(g,'قاعدة واحدة','قاعدتان','قواعد','قاعدة'),!i)}).join('');
  $$('.in',d).forEach((x,i)=>{const go=$('.bas-go',us[i]);if(go)go.className='btn line sm self bas-go';x.append(...REST(fix(us[i]),'summary'))})}
 else{d.className='card';$$('.bas-l',p).forEach(x=>{x.classList.remove('card');d.append(x)});fix(d)}
 show({title,cls:'basics',back:BASB,nodes:[d]})}
/* التأسيس: مراحله، ثم المرحلة نفسها. */
function found(p){const s=saved().units||{},gs=[];$$('.fgroup',p).forEach(h=>{const d=h.nextElementSibling,l=d&&d.nextElementSibling;gs.push('<h2>'+esc(h.textContent.trim())+'</h2><p class="mut">'+esc(d.textContent.trim())+'</p>'+list($$('.unit-lesson-row',l).map(a=>{const id=a.getAttribute('href').split('/').pop(),b=((s[id]||{}).quiz||{}).best;return{h:a.getAttribute('href'),t:esc(txt('h3',a)),s:en(txt('small',a)),i:/F1$/.test(id)?'abc':/F[2-5]$/.test(id)?'sound':'star',ok:b>=80,z:b!=null?'<span class="sr">أفضل اختبار </span>'+ar(b)+'٪':(s[id]||{}).lesson?'بدأتها':''}})))});
 openList('التأسيس',gs.join('')+'<h2>في المختبر</h2>'+list([tools().find(x=>x.k==='pb')]),'دروس قصيرة تقوّي الأساس. ليست من الكتاب المدرسي.','teacher',{out:'#/basics',outName:'رجوع إلى الأساسيات'})}
function stage(p,id){const x=E.byId[id],as=$$('.acts a',p).map(a=>({h:a.getAttribute('href'),t:txt('b',a),s:txt('small',a)})),go=as.find(a=>/\/mix$/.test(a.h)),i={listen:'sound',spell:'pen',order:'order'};
 show({title:x.ar,cls:'stage-f',back:['#/found','كل المراحل','رجوع إلى التأسيس'],lead:esc(x.desc||''),nodes:REST(p,'.back,h1,h1+p.muted,.acts'),after:'<h2>تدريب أكثر</h2>'+list(as.filter(a=>a!==go).map(a=>Object.assign(a,{i:/^#\/q/.test(a.h)?'target':/^#\/[ws]/.test(a.h)?'mic':i[a.h.split('/').pop()]||'star'}))),next:go?'<a class="btn cta" href="'+go.h+'">أبدأ التدريب'+ic('next')+'</a>':''})}

// ———— الاستماع والنطق ومهارات الوحدة ————
function hub(p){const l=/listen/.test(location.hash);openList(l?'تمارين الاستماع':'تدريب النطق',list($$('.ucard-en',p).map(a=>({h:a.getAttribute('href'),t:esc(txt('b',a)),s:en(txt('small',a)),i:l?'sound':'mic'}))),l?'اختر وحدة، ثم استمع واختر.':'اختر وحدة، واسمع الكلمة، ثم قلها.',l?'homework':'teacher',{out:'#/lab',outName:'رجوع إلى المختبر'})}
const unitB=id=>/^F/.test(id)?['#/f/'+id,'المرحلة','رجوع إلى المرحلة']:['#/u/'+id,'الدرس','رجوع إلى الدرس'];
function word(p,id){const c=num(txt('.qcount',p)),nav=$('.wnav',p),a=nav?$$('a',nav):[],b=unitB(id),last=c[0]>=c[1];if(nav)nav.remove();const w=txt('.wtop h1',p),t=$('.wtop h1',p);if(t)t.remove();
 show({title:'نطق الكلمات',h:en(w),cls:'word',back:c[0]>1&&a[0]?[b[0],'السابقة',b[2]]:b,kick:'<p class="mut small">'+esc(txt('.qcount',p))+'</p>',nodes:[$('.wcard',p)],next:!last&&a[1]?'<a class="btn cta" href="'+a[1].getAttribute('href')+'">الكلمة التالية'+ic('next')+'</a>':'',init(root){if(c[0]>1&&a[0])$('.foot .line',root).setAttribute('href',a[0].getAttribute('href'))}})}
function speak(p,id){show({title:'تدريب النطق',cls:'speak',back:unitB(id),lead:esc(txt('p.muted',p)),nodes:REST(p,'.back,h1,h1+p.muted')})}
function skills(p,id){show({title:txt('h1',p)||'مهارات الوحدة',cls:'skills',back:unitB(id),nodes:REST(p,'.back,h1')})}

// ———— الربط ————
const VIEW=MATH?{lab:(p,k)=>k?labMath(p,k):labPage(),game,play:playPage,friends:playPage,teach,detective,village,board,sky,coach,basics}
 :{lab:(p,k,s)=>k?labEn(p,k,s):labPage(),play:playPage,adv:mission,detective:spot,basics,found,f:stage,listen:hub,speak:hub,w:word,s:speak,x:skills};
const bad={};let wait=0;
const has=h=>{const r=parse(h)[0];return Object.prototype.hasOwnProperty.call(VIEW,r)&&!bad[h]};
function open(soft){const h=location.hash,p=page(),[r,a]=parse(h);wait=0;if(!has(h)||!p||!p.firstElementChild)return;
 try{off();VIEW[r](p,a||'',soft);seen.takeRecords();if(!MATH&&$('#bl.qz'))app.replaceChildren(),seen.takeRecords()}
 catch(e){/* لا نترك الطالب بلا نشاط: تعود الصفحة الحالية كما هي */bad[h]=1;off();K.skin(false);dispatchEvent(new HashChangeEvent('hashchange'));setTimeout(()=>{throw e})}}
/* محرّك الإنجليزية يعيد رسم صفحته كلها مع كل خطوة، بلا تغيير في الرابط. */
const seen=new MutationObserver(()=>{const r=K.run();if(!wait&&r&&r.up===location.hash&&K.on())open(true)});if(!MATH)seen.observe(app,{childList:true});
return{match:has,open(){wait=1;const h=location.hash;setTimeout(()=>{if(location.hash===h)open(false)})}};
};
