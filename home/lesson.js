/* الدرس الجديد (المرحلتان 15 و16)، من الصف الرابع إلى الثامن. يطلبه profiles.js حين تكون تجربة الشكل الجديد مفتوحة عند المشرف فقط.
   - السادس والثامن: محرّكات صفحاتهما مختلفة، فيصفها lesson-up.js (BL_UP) لهذا الملف: من أين تُؤخذ خطوات الدرس، ومن يحفظ الإجابات.
   - لا محتوى هنا ولا أسئلة: صفحة الدرس الحالية تُبنى كما هي، ثم تُؤخذ أجزاؤها (الأفكار، المفاهيم، الأمثلة، الصور، الأنشطة) وتُعرض خطوة خطوة.
   - النتيجة تُحفظ في المفاتيح نفسها وبالحساب نفسه في core.js (finish): S.done وS.log وS.qs وS.ok والنقاط. لا قلوب هنا، وS.hearts لا يُلمس.
   - أسماء الأصناف qz وqbar وqq وopts وopt وsel وtried وok وbad وqchk يقرؤها report-log.js وanswers.js وproblem.js، فلا تُغيَّر.
   - bustan_place_v1: مكان الطالب في آخر درس فتحه، على هذا الجهاز فقط. ليس من مفاتيح التقدّم. */
(function(){
'use strict';
// بدون إنترنت قد لا تصل صورة زينة من home/: تختفي بدل رمز الصورة المكسورة.
document.addEventListener('error',e=>{const t=e.target;if(t&&t.tagName==='IMG'&&/\/home\/(?:img|art)\//.test(t.src))t.style.visibility='hidden'},true);
const UP=window.BL_UP||null,A=window.APP||UP&&UP.app,DRV=UP&&UP.drive||null;if(!A||window.BUSTAN_LESSON||!DRV&&!(A.R&&A.gen)||/\/g[68]\//.test(location.pathname)&&!(UP&&UP.les))return;
const D=document,H=D.documentElement,ME=D.currentScript?D.currentScript.src:new URL('../../home/lesson.js',location.href).href,HOME=new URL('./',ME).href;
const P=location.pathname.match(/\/(g\d)\/([a-z]+)\//);if(!P)return;
const G=P[1],SUB=P[2],CODE=G+'-'+SUB,S=A.S,R=A.R||{},LES=UP?UP.les:A.gen.LES,esc=A.esc,ar=A.ar;
const NAME={math:'الرياضيات',arabic:'اللغة العربية',english:'اللغة الإنجليزية',science:'العلوم والحياة'}[SUB]||'';
const $=(s,r)=>(r||D).querySelector(s),$$=(s,r)=>[...(r||D).querySelectorAll(s)];
const I={x:'M6 6l12 12M18 6 6 18',book:'M4 5c3-1.5 6-1 8 1v14c-2-2-5-2.5-8-1zM20 5c-3-1.5-6-1-8 1v14c2-2 5-2.5 8-1z',check:'m5 12.5 4.5 4.5L19 7.5',next:'M19 12H5M11 6l-6 6 6 6',left:'M15 5l-7 7 7 7',
 star:'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',again:'M20 12a8 8 0 1 1-2.5-5.8M20 4v4.5h-4.5',lab:'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',target:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',zoom:'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20M10.5 8v5M8 10.5h5'};
const ic=(n,c)=>'<svg class="ic'+(c?' '+c:'')+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+I[n]+'"/></svg>';
const mix=A.shuffle,NOTE=/<br\s*\/?>\s*<small class="mut">([\s\S]*?)<\/small>\s*$/;

// ———— الشكل: ملفا البستان مكان ملفات المادة ما دام الدرس مفتوحًا، ثم تعود كما كانت ————
const V=(ME.match(/[?&]v=([\w.-]+)/)||[])[1]||'';
const mine=[['home.css','h3'],['lesson.css',V]].concat(window.BL_ACT&&!DRV?[['activity.css',V]]:window.BL_ACTUP&&DRV?[['activity.css',V],['activity-up.css',V]]:[]).map(f=>{const l=D.createElement('link');l.rel='stylesheet';l.media='not all';l.href=HOME+f[0]+(f[1]?'?v='+f[1]:'');D.head.append(l);return l});
// سؤال «نخرج من الجولة؟» ليس في صفحات هذه الصفوف، فنطلبه هنا.
if(!window.BUSTAN_QUIT){const s=D.createElement('script');s.src=new URL('../quit-confirm.js?v=ax1',HOME).href;D.head.append(s)}
const ready=Promise.all(mine.map(l=>new Promise((ok,no)=>{l.onload=ok;l.onerror=no})));
let leave=null;const left=()=>{const f=leave;leave=null;if(f)f()};
function skin(on){
 if(!on)left();if(H.classList.contains('bl')===on&&!on)return;H.classList.toggle('bl',on);if(DRV){H.classList.toggle('bl-drv',on);if(!on&&root){root.remove();root=null}}
 if(on)dress(true);else queueMicrotask(()=>dress(H.classList.contains('bl')))}
// كل تبديل لـ media يعيد المتصفح به تحميل الملف. الانتقال بين صفحتين جديدتين يُطفئ الشكل ثم يعيده فورًا، فلا نبدّل إلا إن بقي مطفأ.
let worn=false;
function dress(on){if(on)$$('link[rel=stylesheet]').forEach(l=>{if(!mine.includes(l)&&!/lesson-visuals/.test(l.href)&&l.dataset.blm==null){l.dataset.blm=l.media||'all';l.media='not all'}});
 if(on===worn)return;worn=on;mine.forEach(l=>{l.media=on?'all':'not all'});if(!on)$$('link[data-blm]').forEach(l=>{l.media=l.dataset.blm;delete l.dataset.blm})}

// ———— أجزاء الدرس من صفحته الحالية ————
const digits=s=>String(s).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
function harvest(l){
 const page=$('#app .page')||$('#app'),o={l,t:l.t,pts:$$('.split .pts>li',page).map(x=>x.innerHTML),voc:$('.split .voc',page),ex:[],bq:[],acts:[],vis:null,book:[],links:[],note:'',src:''};
 const right=$$('.split>div',page)[1];let to=o.ex;
 if(right)for(const x of right.children){if(x.matches('b'))to=/تمارين كتاب/.test(x.textContent)?o.bq:o.ex;
  else if(x.matches('.card')){const d=$('details p',x),q=$(':scope>p',x),tag=$('.tag',x);if(d&&q)to.push({q:q.innerHTML,a:d.innerHTML,pg:tag?tag.textContent:''})}}
 $$('.bookrow figure',page).forEach(f=>{const a=$('a',f),c=$('figcaption',f);if(a)o.book.push({src:a.getAttribute('href'),cap:c?c.textContent.trim():''})});
 const links=new Map();$$('a[href^="#/l/"]',page).forEach(a=>{const b=$('b',a);if(b&&!links.has(a.getAttribute('href')))links.set(a.getAttribute('href'),b.textContent.trim())});
 o.links=[...links].map(([h,t])=>({h,t}));
 const v=$('.visual-lesson',page);if(v){o.vis=D.createElement('div');const s=$('.lv-src',page);o.vis.append(v);if(s)o.vis.append(s)}
 // «أجب ثم تحقّق» في تدريبات العربية تعيد الأمثلة المحلولة نفسها، وهي هنا خطوة قبلها.
 $$('.arx,.ent',page).forEach(x=>{$$('.arx-b[data-k=ex]',x).forEach(y=>y.remove());if($('.arx-b,.b',x)){$$('.arx-b>b',x).forEach((b,i)=>{b.innerHTML=b.innerHTML.replace(/^\s*[\d٠-٩]+\)/,ar(i+1)+')')});o.acts.push(x)}});
 const n=[...page.children].find(x=>x.matches('p.mut.small:not(.lv-src)'));if(n)o.note=n.textContent.trim();
 const s=$('.source-note',page);if(s)o.src=s.textContent.trim();
 return o}

// ———— مكان الطالب ————
const PK='bustan_place_v1',who=()=>{try{const c=window.PROFILES&&PROFILES.current&&PROFILES.current();return c&&c.id||'guest'}catch(e){return'guest'}};
function savePlace(){if(!run||run.mode!=='lesson')return;try{
 if(run.end||(!run.qs&&!run.i))return localStorage.removeItem(PK);
 const o={p:who(),c:CODE,id:run.key,t:Date.now(),i:run.i};if(run.qs)Object.assign(o,{qs:run.qs,qi:run.qi,ok:run.ok,wrong:run.wrong,review:run.review});localStorage.setItem(PK,JSON.stringify(o))}catch(e){}}
function place(id){try{const o=JSON.parse(localStorage.getItem(PK));if(o&&o.p===who()&&o.c===CODE&&o.id===id&&Date.now()-o.t<7*864e5&&(!o.qs||o.qs[o.qi]&&o.qs.every(q=>q&&q.q&&Array.isArray(q.oo)&&q.oo.some(x=>x.ok))))return o}catch(e){}return null}

// ———— التلميح: من كلام الدرس، ولا يحوي الجواب ————
const bare=s=>digits(String(s==null?'':s).replace(/<[^>]*>/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')).replace(/[\u064B-\u0652\u0640\u200b-\u200f\u2066-\u2069]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase();
const words=s=>bare(s).split(/[^\u0621-\u064Aa-z0-9]+/).map(w=>w.length>4?w.replace(/^(?:وال|بال|كال|فال|لل|ال)/,''):w).filter(w=>w.length>2||/^\d+$/.test(w));
const STOP=new Set(words('هذا هذه الذي التي ماذا كيف أين متى لماذا على إلى عن من في مع بين أو ثم كل بعض غير ليس كان الآتي الآتية أي أيّ عند هو هي the and what which choose write read'));
const answerOf=q=>q.w?q.w.answer:(q.oo.find(o=>o.ok)||{}).t;
function leaks(text,q){const a=bare(answerOf(q)).replace(/\(ص[^)]*\)/g,'').trim(),t=bare(text);if(!a)return false;
 const aw=words(a),tw=new Set(words(text));
 if(a.length<4||/^[\d.,\/\s]+$/.test(a)){if((' '+t.replace(/[.,](?!\d)/g,' ').replace(/[^\u0621-\u064Aa-z0-9<>=.,\/]+/g,' ')+' ').includes(' '+a+' '))return true}else if(t.includes(a.replace(/[.،؛!؟]+$/,'')))return true;
 return aw.length>0&&aw.filter(w=>tw.has(w)).length/aw.length>(aw.length<3?.5:.6)}
const plainTerms=l=>(l.u&&l.u.les||[l]).flatMap(x=>x.terms||[]);
function hintText(l,q){
 const seen=new Set(words(q.q).filter(w=>!STOP.has(w))),opts=new Set(q.oo.flatMap(o=>words(o.t)).filter(w=>!STOP.has(w)));
 const pts=(l.pts||[]).map(A.bookText?p=>A.bookText(l,p):String),terms=(l.terms||[]).map(t=>t[0]+': '+(A.bookText?A.bookText(l,t[1]):t[1]));let best=null,top=0;
 for(const t of pts.concat(SUB==='english'?[]:terms)){if(/^(?:تمارين|مراجعة|Unit \d)/.test(t)||leaks(t,q))continue;const w=new Set(words(t));let n=0;w.forEach(x=>{if(seen.has(x))n+=2;else if(opts.has(x))n+=.5});if(n>top){top=n;best=t}}
 if(best&&top>=2)return best;
 return SUB==='math'?pts.find(t=>!/^(?:تمارين|مراجعة)/.test(t)&&!leaks(t,q))||null:null}
/* عددان للمقارنة: المنازل تحت بعضها، وأول منزلة مختلفة مضاءة. */
function compare(q){if(UP||SUB!=='math'||!q.oo.every(o=>/^[<>=]$/.test(bare(o.t).trim())))return'';const n=bare(q.q).replace(NOTE,'').match(/\d{2,}/g)||[];if(n.length<2||/[.,\/]\d/.test(bare(q.q)))return'';
 const m=Math.max(n[0].length,n[1].length),a=n[0].padStart(m),b=n[1].padStart(m);let k=0;while(k<m&&a[k]===b[k])k++;
 const row=s=>'<div>'+[...s].map((c,j)=>'<i class="'+(c===' '?'no':j<k?'eq':j===k?'df':'')+'">'+(c===' '?'':ar(c))+'</i>').join('')+'</div>';
 return '<b>نقارن من اليسار، ونقف عند أول منزلة مختلفة</b><div class="pv" role="img" aria-label="العددان تحت بعضهما، وأول منزلة مختلفة مضاءة">'+row(a)+row(b)+'</div>'}
function meaning(l,q){if(SUB!=='english')return'';const a=bare(answerOf(q)).trim(),t=plainTerms(l).find(t=>bare(t[0]).trim()===a);if(!t||!/[a-z]/.test(a)||bare(q.q).includes(bare(t[1]).trim()))return'';return '<b>معنى الكلمة المطلوبة: '+esc(t[1])+'</b>'}
const pageOf=q=>{const m=digits((String(q.q).match(NOTE)||[])[1]||'').match(/ص\s*(\d+)(?:\s*ج\s*([12]))?/);return m?m[1]+'|'+(m[2]||''):''};
const bookAt=(b,k)=>b.findIndex(x=>{const m=digits(x.cap).match(/ص\s*(\d+)(?:\s*ج\s*([12]))?/);return m&&k===m[1]+'|'+(m[2]||'')});
function hint(l,q){
 const book=run.parts?run.parts.book:[],at=bookAt(book,pageOf(q)),n=(y=>y?'<b>انتبه</b><p>'+esc(y)+'</p>':'')((q.whys||[]).find(y=>y&&!leaks(y,q)))||(q.w?q.w.hint():'')||compare(q)||meaning(l,q)||(t=>t?'<b>تذكّر من الدرس</b><p'+(/^[^\u0621-\u064A]*[A-Za-z]/.test(t)?' dir="ltr"':'')+'>'+esc(t)+'</p>':'')(hintText(l,q));
 const open=book.length?'<button type="button" class="btn line sm" data-a="book"'+(at>=0?' data-pg="'+at+'"':'')+'>'+ic('book')+(at>=0?'افتح صفحة السؤال في الكتاب':'راجع صفحات الدرس')+'</button>':'';
 return n+(n?'':q.context?'<b>ارجع إلى النص أو الصورة مع السؤال، ثم اقرأ الخيارات الباقية.</b>':'<b>اقرأ السؤال مرة ثانية، وقارن الخيارات الباقية كلمة كلمة.</b>')+open}

// ———— الرسم ————
let run=null,root=null,first=true;
const lesson=id=>LES.find(x=>x.id===id),unitName=l=>{const u=l&&l.u;return u?String(u.t||''):''};
function shell(title){
 const app=$('#app');if(DRV&&root)root.remove();root=D.createElement('div');root.id='bl';root.className='qz'+(run.mode==='page'?' pg':'');root.dataset.band=G>'g5'?'upper':'middle';root.dataset.subject=SUB;root.dir='rtl';
 root.innerHTML='<header class="lt" data-lesson-title="'+esc(title)+'"><div class="qbar"><a class="ib" id="bl-out" href="'+(run.out||HOME+'#'+CODE)+'" aria-label="'+(run.outName||'خروج إلى صفحة المادة')+'">'+ic(run.mode==='page'&&run.list?'back':'x')+'</a>'+(run.mode==='page'?'<b class="ptl" dir="auto">'+esc(title)+'</b>':'<div class="segs" role="progressbar" aria-label="مكانك في الدرس" aria-valuemin="0"></div>')+(run.parts&&run.parts.book.length?'<button type="button" class="ib" data-a="book" aria-label="صفحات الدرس من الكتاب">'+ic('book')+'</button>':'')+'</div></header><main class="body"></main><footer class="foot"></footer>';
 if(DRV)app.after(root);else app.replaceChildren(root)}/* الرياضيات والإنجليزية في السادس والثامن: صفحتهما الحالية تبقى مخفية، فهي التي تصحّح وتحفظ */
function bar(){if(run.mode==='page')return;
 const g=[];if(!run.review)run.steps.forEach((s,i)=>{const n=s.g||GROUP[s.k];if(g.length&&g[g.length-1].n===n)g[g.length-1].b=i;else g.push({n,a:i,b:i})});
 const at=run.qs?run.steps.length:run.i,part=run.end?1:run.qs?run.qi/run.qs.length:0;let now='الأسئلة';
 const h=g.map(x=>{const f=at>x.b?1:at<x.a?0:(at-x.a+.5)/(x.b-x.a+1);if(at>=x.a&&at<=x.b)now=x.n;return '<i><b style="width:'+Math.round(f*100)+'%"></b></i>'}).join('')+'<i class="q"><b style="width:'+Math.round((run.qs?Math.max(part,.04):run.end?1:0)*100)+'%"></b></i>';
 const e=$('.segs',root),tot=run.steps.length+(run.qs?run.qs.length:1),v=run.qs?run.steps.length+(run.end?run.qs.length:run.qi):run.i;e.innerHTML=h;e.setAttribute('aria-valuemax',tot);e.setAttribute('aria-valuenow',v);e.setAttribute('aria-valuetext',run.end?'انتهى الدرس':run.qs?'سؤال '+ar(run.qi+1)+' من '+ar(run.qs.length):now)}
const GROUP={idea:'الفكرة',vis:'الفكرة',terms:'المفاهيم',act:'المفاهيم',ex:'الأمثلة',bq:'الأمثلة'};
const kick=(t,c)=>'<p class="kick'+(c?' '+c:'')+'"><img src="'+HOME+'img/icon-'+SUB+'.webp" alt="" width="36" height="36"><span>'+t+'</span></p>';
const h1=(t,c)=>'<h1 tabindex="-1" dir="auto"'+(c?' class="'+c+'"':'')+'>'+t+'</h1>';
function put(html,foot,cls){left();const b=$('.body',root);b.innerHTML=html;b.className='body'+(cls?' '+cls:'');footer(foot);bar();A.digits(root);scrollTo(0,0);const h=$('h1',b);if(h&&!first)try{h.focus({preventScroll:true})}catch(e){}first=false}
function footer(html,cls){const f=$('.foot',root);f.className='foot'+(cls?' '+cls:'');f.innerHTML='<div>'+html+'</div>'}
const nextBtn=(t,a)=>'<button type="button" class="btn cta" data-a="'+(a||'next')+'">'+(t||'التالي')+ic('next')+'</button>',backBtn='<button type="button" class="btn line" data-a="back">السابق</button>';
/* «(تمرين من الكتاب، ص 33)» في آخر النص تنزل سطرًا صغيرًا تحته. */
const tail=s=>{const m=String(s).match(/^([\s\S]*\S)\s*\(((?:تمرين|سؤال|مثال|نشاط)?[^()<>]*?ص\s*[\d٠-٩][^()<>]*)\)\s*$/);return m?[m[1],m[2].trim()]:[s,'']};
function draw(){
 if(run.end)return end();if(run.qs)return ask();
 const s=run.steps[run.i],p=run.parts,l=p.l,last=run.i===run.steps.length-1,go=nextBtn(last?'أبدأ الأسئلة':'التالي');
 const foot=(run.i?backBtn:last?'':'<button type="button" class="btn line" data-a="quiz">'+(DRV?'إلى الاختبار':'إلى الأسئلة')+'</button>')+(last&&p.mark?'<button type="button" class="btn cta" data-a="mark">'+ic('check')+'أنهيت هذا القسم</button>':last&&DRV?nextBtn('أبدأ التدريب'):go),from=run.from?'<button type="button" class="btn line sm self" data-a="top">'+ic('again')+'أبدأ الدرس من أوله</button>':'';run.from=0;
 if(s.k==='idea')put(kick(NAME+(unitName(l)?'، <bdi'+(/^[A-Za-z]/.test(unitName(l))?' dir="ltr"':'')+'>'+esc(unitName(l))+'</bdi>':''))+h1(esc(p.t))+(p.pts.length?'<ul class="idea pts">'+p.pts.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'')+(p.note?'<p class="mut small">'+esc(p.note)+'</p>':'')+(p.src&&!p.book.length?'<p class="mut small">'+esc(p.src)+'</p>':''),foot);
 if(s.k==='vis'){put(from+kick('نشاهد الفكرة')+h1('جرّب بنفسك')+'<div class="hold"></div>',foot);$('.hold',root).append(p.vis);const g=$('#lv-stage',p.vis),t=$('[data-lv-action=previous]',p.vis);if(g&&!g.firstChild&&t)t.click()}/* الرسم يبدأ حين يكون في الصفحة */
 if(s.k==='terms'){put(from+kick(SUB==='english'?'كلمات الدرس':'المفاهيم')+h1(SUB==='english'?'اسمع الكلمة، ثم قلها':'كلمات نحتاجها في هذا الدرس')+'<div class="hold"></div>',foot);$('.hold',root).append(p.voc)}
 if(s.k==='act'){put(from+kick('نشاط')+h1(SUB==='english'?'نستمع ونكتب':'نتدرّب على الكلمات')+'<div class="hold"></div>',foot);$('.hold',root).append(p.acts[s.n])}
 if(s.k==='ex'){const e=p.ex[s.n],q=tail(e.q),a=tail(e.a);put(from+kick('مثال '+ar(s.n+1)+' من '+ar(p.ex.length))+h1('فكّر أولًا، ثم اكشف الحل')+'<section class="stage"><p class="prob" dir="auto">'+q[0]+'</p>'+(q[1]?'<p class="mut small">'+q[1]+'</p>':'')+'<button type="button" class="btn line self" data-a="show" aria-expanded="false">اكشف الحل</button><div class="sol" role="status"></div></section>',foot);run.sol=a}
 if(s.k==='bq')put(from+kick('من كتاب الطالب')+h1('تمارين الكتاب')+'<p class="mut">حلّها في دفترك، ثم اكشف الإجابة لتتأكد.</p>'+p.bq.map((e,i)=>'<section class="stage"><p class="prob" dir="auto">'+e.q+'</p><p class="mut small">كتاب الطالب '+esc(e.pg)+'</p><details><summary>اكشف الإجابة</summary><p class="sol" dir="auto">'+e.a+'</p></details></section>').join(''),foot);
 if(s.k==='x'){put(from+kick(s.kick)+h1(s.h)+(typeof s.html==='function'?s.html():s.html||'')+(s.nodes?'<div class="hold"></div>':''),foot,s.cls);if(s.nodes)$('.hold',root).append(...s.nodes);if(s.init)s.init(root);leave=s.leave||null;A.digits(root)}
 savePlace()}
function questions(l){return UP?UP.questions(l):A.gen.lesQs(l,1)}
/* خلط الخيارات كما في quiz بملف core.js: ما وُسم keep يبقى بترتيبه. */
const deal=qs=>qs.map(q=>{if(q.mk)return Object.assign({},q,{w:q.mk(),oo:[]});if(q.oo)return Object.assign({},q,{oo:q.keep?q.oo:mix(q.oo)});const o=q.o.map((t,i)=>({t,ok:i===q.a}));return Object.assign({},q,{oo:q.keep?o:mix(o)})});
function begin(qs){if(!qs.length){A.toast('لا أسئلة متاحة هنا الآن.');return}run.qs=deal(qs);run.qi=0;run.ok=0;run.wrong=[];run.end=0;draw()}
const opt=(q,t)=>q.html?t:esc(t);
function context(q){
 const c=q.context;if(!c)return q.img?'<figure class="qimg"><button type="button" data-a="zoom" aria-label="كبّر صورة السؤال"><img src="'+esc(q.img)+'" alt="رسم السؤال من كتاب الطالب"><span>'+ic('zoom')+'كبّر الصورة</span></button></figure>':'';
 const dir=c.dir==='ltr'?'ltr':'rtl',src='كتاب الطالب ص '+ar(c.page%1000)+(c.page>=1000?' ج٢':' ج١');let b='';
 if(c.paragraphs)b='<div class="txt" dir="'+dir+'">'+c.paragraphs.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>';
 else if(c.rows)b='<div class="tb" dir="'+dir+'" tabindex="0" role="region" aria-label="'+esc(c.title)+'"><table><thead><tr>'+c.headers.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+c.rows.map(r=>'<tr>'+r.map((t,i)=>i?'<td>'+esc(t)+'</td>':'<th scope="row">'+esc(t)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
 else b='<figure class="qimg"><button type="button" data-a="zoom" aria-label="كبّر صورة السؤال"><img src="'+esc(q.img)+'" alt="'+esc(c.title)+'"><span>'+ic('zoom')+'كبّر الصورة</span></button></figure>';
 return '<section class="ctx" aria-label="'+esc(c.title)+'"><h2 dir="auto">'+esc(c.title)+'</h2>'+b+'<div class="csrc"><span class="mut small">'+src+'</span>'+(q.img&&(c.paragraphs||c.rows)?'<button type="button" class="btn line sm" data-a="zoom">'+ic('book')+'صفحة الكتاب</button>':'')+'</div></section>'}
function ask(){
 const q=run.qs[run.qi];run.sel=-1;run.tr=0;run.done=0;
 const src=(q.q.match(NOTE)||[])[0]||'',text=src?q.q.slice(0,q.q.length-src.length).replace(/\s*\((ص\s*[\d٠-٩][^()<>]*)\)/g,m=>'<span class="gone">'+m+'</span>'):q.q;
 const len=t=>bare(t).replace(/\s+/g,' ').trim().length,m=Math.max(0,...q.oo.map(o=>len(o.t))),n=q.oo.length,big=text.length&&len(text)>110?' long':'';
 const cls=/<(?:svg|img)/.test(q.oo.map(o=>o.t).join(''))?'two pic':m<=2&&n<5?'n'+n+' sign':m<=12&&n%2===0?'two':'';
 const from=run.from?'<button type="button" class="btn line sm self" data-a="top">'+ic('again')+'أبدأ الدرس من أوله</button>':'';run.from=0;
 put(from+kick((run.review?'نعيد: ':'')+'سؤال '+ar(run.qi+1)+' من '+ar(run.qs.length)+(q.step||''),'qcount')+(q.pre?'<p class="mut small">'+q.pre+'</p>':'')+'<h1 tabindex="-1" class="qq q'+big+'">'+text+(q.say?' '+A.say(q.say):'')+src+'</h1>'+(q.top||'')+context(q)+(q.tip?'<button type="button" class="btn line sm self" data-a="tip">تلميح</button>':'')+'<div id="qtry" role="status" aria-live="polite"></div>'+(q.w?'<div class="wq">'+q.w.html()+'</div>':'<div class="opts '+cls+'" role="group" aria-label="الخيارات">'+q.oo.map((o,i)=>'<button type="button" class="opt'+(q.arOpt?' ar':'')+'" data-i="'+i+'" aria-pressed="false"'+(q.dir?' dir="'+q.dir+'"':'')+(o.l?' aria-label="'+esc(o.l)+'"':'')+'>'+opt(q,o.t)+'</button>').join('')+'</div>'),checkBtn);
 if(q.w)q.w.mount($('.wq',root),on=>{const b=$('#qchk',root);if(b)b.disabled=!on});
 savePlace()}
const checkBtn='<button type="button" class="btn cta" id="qchk" data-a="check" disabled>تحقّق</button>';
const mark=(b,n)=>b.insertAdjacentHTML('beforeend',ic(n));
function check(){
 const q=run.qs[run.qi],w=q.w,b=$$('.opt',root),x=b[run.sel];if(!w&&!x||run.done)return;
 /* الإجابة الأولى وحدها تصل إلى محرّك الصفحة فيحفظها؛ المحاولة الثانية هنا للتعلّم. */
 if(run.drv&&!run.tr)run.drv.answer(q,w?w.value():run.sel);
 const ok=w?w.right():q.oo[run.sel].ok;
 if(!ok&&!run.tr&&(w||q.oo.length>2)){run.tr=1;if(w)w.again();else{x.classList.remove('sel');x.classList.add('tried');x.setAttribute('aria-pressed','false');x.disabled=true;mark(x,'x');run.sel=-1}
  const t=$('#qtry',root),l=q.les&&lesson(q.les)||run.parts&&run.parts.l||lesson(run.les)||{};t.className='hint';t.innerHTML='<div class="hh"><img src="'+HOME+'../assets/img/z-think.webp" alt="" width="52" height="52"><b>ليس بعد، جرّب مرة ثانية</b></div>'+hint(l,q);A.digits(t);footer(checkBtn);const tp=$('[data-a=tip]',root);if(tp)tp.remove();
  t.scrollIntoView({block:'center'});const n=b.find(y=>!y.disabled);if(n)try{n.focus({preventScroll:true})}catch(e){}return}
 const one=!run.tr;run.done=1;if(!DRV)S.qs++;if(ok&&one){run.ok++;if(!DRV)S.ok++}else run.wrong.push(run.qi);if(!DRV){A.save();A.hdr()}
 /* yes وnot بدل ok وbad حيث يصحّح محرّك الصفحة: report-log.js سجّل الإجابة من زرّه، فلا تُعدّ مرتين. */
 if(w)w.show(ok);b.forEach((y,i)=>{if(q.oo[i].ok){y.classList.add(DRV?'yes':'ok');mark(y,'check')}else if(i===run.sel){y.classList.add(DRV?'not':'bad');mark(y,'x')}});const tp=$('[data-a=tip]',root);if(tp)tp.remove();b.forEach(y=>{y.disabled=true});
 let ex=q.ex?String(q.ex):'';if(/^الإجابة\s*:/.test(ex))ex=(ex.match(/\(([^()]*)\)\s*\.?$/)||[])[1]||'';if(ok&&/^العبارة صحيحة\.?$/.test(ex))ex='';
 footer('<div class="msg"><img src="'+HOME+'../assets/img/z-'+(ok?'celebrate':'encourage')+'.webp" alt="" width="64" height="64"><div role="status"><b>'+(ok?(one?A.pick(['أحسنت!','إجابة صحيحة','رائع، تابع']):'أحسنت، وجدتها في المحاولة الثانية.'):'الإجابة الصحيحة: '+(q.shown||opt(q,answerOf(q))))+'</b>'+(ex?'<p>'+esc(ex)+'</p>':'')+(q.after?q.after(ok):'')+'</div></div><button type="button" class="btn cta" id="qnext" data-a="go">متابعة'+ic('next')+'</button>',ok?'good':'miss');A.digits($('.foot',root));
 const good=$('.opt.ok,.opt.yes,.wq',root),gap=good?good.getBoundingClientRect().bottom+16-$('.foot',root).getBoundingClientRect().top:0;if(gap>0)scrollBy(0,gap);$('#qnext',root).focus({preventScroll:true})}
function advance(){
 if(run.drv){const n=run.drv.next();run.ok=n.ok;if(n.end){run.end=1;run.res=n.res;savePlace();return draw()}run.qi=n.qi;run.qs[n.qi]=n.q;return draw()}
 run.qi++;if(run.qi<run.qs.length)return draw();finish()}
/* الحساب نفسه في finish بملف core.js. */
const stage=()=>{if(DRV)return UP.stage();const n=LES.length,d=LES.filter(l=>(S.done[l.id]||0)>=70).length,p=n?d/n:0;return !d?0:p>=.7?4:p>=.4?3:p>=.15?2:1};
function finish(){
 if(DRV){const n=run.qs.length,pc=Math.round(run.ok/n*100);run.end=1;run.res={n,pc,ok:run.ok,xp:0,z:run.z};return draw()}/* إعادة الأخطاء: تدريب فقط */
 const n=run.qs.length,pc=Math.round(run.ok/n*100),xp=run.ok*10+(pc===100?20:0),was=S.done[run.key],s0=stage();run.end=1;
 A.addXP(xp);if(run.key&&!run.review)S.done[run.key]=Math.max(S.done[run.key]||0,pc);
 const log={t:Date.now(),k:run.key||'',n:run.log||run.title||'',pc};if(run.review)log.review=true;S.log.push(log);if(S.log.length>200)S.log.shift();A.save();A.hdr();A.checkAch();
 if(UP&&run.key&&!run.review)try{dispatchEvent(new CustomEvent('bustan:learn',{detail:{type:'quiz_result',subject:CODE,lesson:run.key,score:pc}}))}catch(e){}/* كما في core.js للصفين */
 run.res={n,pc,ok:run.ok,xp:window.BK_XP?BK_XP(xp):xp,was,grew:stage()>s0?stage():0};savePlace();draw()}
const href=l=>UP?UP.href(l):'#/u/'+l.id;
const GREW=['','نبتت البذرة!','صارت النبتة شتلة!','أزهرت الشجرة!','أثمرت الشجرة!'];
const text=(q,t)=>{const d=D.createElement('div');d.innerHTML=opt(q,t);$$('.frac',d).forEach(f=>{if(f.children.length===2)f.textContent=f.children[0].textContent+'/'+f.children[1].textContent});return d.innerHTML};
function end(){
 const r=run.res,z=r.z||{},st=z.stars!=null?z.stars:window.LEARNER&&LEARNER.starsOf?LEARNER.starsOf(r.pc>=70,r.pc):r.pc>=90?3:r.pc>=70?2:r.pc>0?1:0,g=stage(),dn=H.dataset.theme==='dark'?'n':'d',l=run.mode!=='quiz'?run.parts&&run.parts.l||null:null,nx=l?LES[LES.indexOf(l)+1]:null,rv=run.review;
 const more=rv?[]:z.more||(l?run.parts.links:[]);
 const top=!rv&&z.top?z.top:rv?'أعدت أسئلتك':r.pc>=90?'ممتاز! أتقنت '+(l?'الدرس':'التدريب'):r.pc>=70?'أحسنت! أتممت '+(l?'الدرس':'التدريب'):'خطوة جيدة، ونكمل معًا';
 put('<section class="scene"><div class="hills"></div><img class="tree" src="'+HOME+'art/'+(g<2?'any-'+g:SUB+'-'+g)+'-'+dn+'.webp" width="400" height="450" alt=""><img class="zay" src="'+HOME+'img/zaytoun-water.webp" alt="" width="262" height="420"><div class="turf"></div></section>'+h1(r.grew&&!rv?GREW[r.grew]:top)+
  (rv||z.stars===-1?'':'<p class="bigst" role="img" aria-label="'+ar(st)+' من ٣ نجوم">'+[1,2,3].map(i=>'<img src="'+HOME+'img/star.webp" width="134" height="132" alt=""'+(i>st?' class="off"':'')+'>').join('')+'</p>')+(!r.n?'':'<p class="res"><b>'+ar(r.ok)+' من '+ar(r.n)+'</b> من أول محاولة'+(r.xp>0?'، و<b>'+ar(r.xp)+'</b> نقطة':'')+'</p>')+
  (rv?'<p class="mut">هذه إعادة للتدريب، ونتيجة الدرس تبقى كما هي.</p>':z.note?'<p class="mut">'+z.note+'</p>':r.was>r.pc?'<p class="mut">نتيجتك الأفضل '+ar(r.was)+'٪ محفوظة.</p>':l&&r.pc<70?'<p class="mut">راجع الأسئلة، ثم أعد الدرس ليكتمل.</p>':'')+
  (run.wrong.length?'<section class="card rev"><h2>نراجعها معًا</h2><ul>'+run.wrong.map(i=>{const q=run.qs[i];return '<li><p>'+String(q.q).replace(NOTE,'').replace(/\s*\(ص\s*[\d٠-٩][^()<>]*\)/g,'').replace(/<br\s*\/?>/g,' ')+'</p><p class="ans">'+(q.rev||text(q,answerOf(q)))+'</p></li>'}).join('')+'</ul><button type="button" class="btn line self" data-a="redo">'+ic('again')+'أعيد هذه الأسئلة</button></section>':'')+
  (more.length?'<section class="card rev"><h2>تدريب إضافي</h2><div class="more">'+more.map(x=>'<a class="mo" href="'+x.h+'">'+ic(l&&x.h==='#/l/'+l.id?'target':/^#\/u\//.test(x.h)?'book':'lab')+'<span>'+esc(l&&x.h==='#/l/'+l.id?'مسائل جديدة على هذا الدرس':x.t.replace(/^جرّب في المختبر:\s*/,'المختبر: '))+'</span>'+ic('left')+'</a>').join('')+'</div></section>':''),
  '<a class="btn line" href="'+run.back+'">'+(run.backName||'البستان')+'</a>'+(z.next&&!rv?z.next:nx&&r.pc>=70&&!DRV?'<a class="btn cta" href="'+href(nx)+'">الدرس التالي'+ic('next')+'</a>':l?'<button type="button" class="btn cta" data-a="again">'+ic('again')+'أعيد الدرس</button>':'<button type="button" class="btn cta" data-a="again">'+ic('again')+'جولة جديدة</button>'),'fin')}

// ———— النوافذ ————
let sheet=null;
function dialog(title,html){close();const from=D.activeElement,d=sheet=D.createElement('dialog');d.className='sheet bls';d.setAttribute('aria-labelledby','bl-dt');d.dir='rtl';
 d.innerHTML='<div class="in"><div class="dh"><h2 id="bl-dt" tabindex="-1">'+title+'</h2><button type="button" class="ib" data-a="close" aria-label="إغلاق">'+ic('x')+'</button></div>'+html+'</div>';D.body.append(d);A.digits(d);
 d.addEventListener('close',()=>{d.remove();if(sheet===d)sheet=null;if(from&&from.isConnected)try{from.focus({preventScroll:true})}catch(e){}});d.addEventListener('click',e=>{if(e.target===d)close()});d.showModal();$('h2',d).focus();return d}
function close(){if(sheet)sheet.close()}
function openBook(at){const p=run.parts;if(!p)return;const d=dialog('صفحات الدرس من الكتاب',p.book.map(x=>'<figure><a href="'+esc(x.src)+'" target="_blank" rel="noopener"><img src="'+esc(x.src)+'" alt="'+esc(x.cap)+'" width="600" height="800" decoding="async"></a><figcaption>'+esc(x.cap)+'</figcaption></figure>').join('')+'<p class="mut small">اضغط على الصفحة لتكبيرها. '+esc(p.src)+'</p>');
 if(at>0){const f=$$('figure',d)[at];if(f)d.scrollTop=f.offsetTop-76}}
function zoom(){const q=run.qs&&run.qs[run.qi];if(q&&q.img)dialog('من كتاب الطالب','<div class="wide" tabindex="0" role="region" aria-label="صورة السؤال المكبّرة"><img src="'+esc(q.img)+'" alt="'+esc(q.context&&q.context.title||'رسم السؤال من كتاب الطالب')+'"></div>')}

// ———— الأزرار ————
D.addEventListener('click',e=>{
 if(!H.classList.contains('bl')||!run||!e.target.closest)return;
 const o=run.qs&&e.target.closest('#bl .opt[data-i]');if(o){if(o.disabled||run.done)return;$$('.opt',root).forEach(x=>{x.classList.toggle('sel',x===o);x.setAttribute('aria-pressed',x===o)});run.sel=+o.dataset.i;$('#qchk',root).disabled=false;return}
 const out=e.target.closest('#bl-out');if(out){// درس: المكان محفوظ. تدريب أو اختبار وحدة: لا مكان محفوظًا، فنسأل.
  if(run.mode!=='lesson'&&!run.free&&run.qs&&!run.end&&(run.qi||run.done)&&window.BUSTAN_QUIT){e.preventDefault();BUSTAN_QUIT.ask({opener:out,onLeave:()=>{location.href=out.href}})}return}
 const b=e.target.closest('#bl [data-a],.bls [data-a]');if(!b||b.disabled)return;const a=b.dataset.a;
 if(a==='next'){if(run.i<run.steps.length-1){run.i++;draw()}else if(DRV)location.hash=UP.practice(run.parts.l);else begin(questions(run.parts.l))}
 else if(a==='mark'){run.res=UP.mark(run.parts.l);run.wrong=[];run.end=1;savePlace();draw()}
 else if(a==='tip'){const t=$('#qtry',root);t.className='hint';t.innerHTML='<b>'+esc(run.drv.tip())+'</b>';A.digits(t);b.remove()}
 else if(a==='back'){run.i--;draw()}
 else if(a==='quiz'){if(DRV)location.hash=UP.test(run.parts.l);else begin(questions(run.parts.l))}
 else if(a==='again'&&run.go){if(location.hash===run.go)dispatchEvent(new HashChangeEvent('hashchange'));else location.hash=run.go}
 else if(a==='top'||a==='again'){if(run.mode==='lesson'){run.i=0;run.qs=null;run.end=0;run.review=0;draw()}else{run.review=0;begin(run.make())}}
 else if(a==='check')check();
 else if(a==='go'){if(run.done)advance()}
 else if(a==='show'){const s=$('.sol',root);s.innerHTML='<p dir="auto">'+run.sol[0]+'</p>'+(run.sol[1]?'<p class="mut small">'+run.sol[1]+'</p>':'');A.digits(s);b.remove();const f=$('.foot',root).getBoundingClientRect().top,g=s.getBoundingClientRect().bottom+16-f;if(g>0)scrollBy(0,g)}
 else if(a==='redo'){const w=run.wrong.map(i=>run.qs[i]);run.review=1;run.drv=null;run.z=run.res.z;begin(w)}
 else if(a==='book')openBook(b.dataset.pg==null?-1:+b.dataset.pg);
 else if(a==='zoom')zoom();else if(a==='close')close()});

// ———— الروابط: الدرس، وورشته، واختبار الوحدة. ما عداها يبقى كما هو ————
function openLesson(id){const l=lesson(id),p=UP?UP.harvest(l,harvest):harvest(l),steps=UP?UP.steps(l,p):[{k:'idea'}];
 if(UP);else{if(p.vis)steps.push({k:'vis'});if(p.voc&&p.voc.children.length)steps.push({k:'terms'});p.acts.forEach((x,n)=>steps.push({k:'act',n}));p.ex.forEach((x,n)=>steps.push({k:'ex',n}));if(p.bq.length)steps.push({k:'bq'})}
 run={mode:'lesson',key:id,title:l.log||l.t,parts:p,steps,i:0,back:HOME+'#'+CODE};const at=place(id);
 if(at){run.i=Math.min(at.i||0,steps.length-1);run.from=1;if(at.qs)Object.assign(run,{qs:at.qs,qi:at.qi,ok:at.ok||0,wrong:at.wrong||[],review:at.review||0})}
 first=true;skin(true);shell(l.t);draw()}
function openQuiz(o){run=Object.assign({mode:'quiz',steps:[],i:0,parts:null},o);first=true;skin(true);shell(o.title);const q=o.make();if(!q.length){A.toast('لا أسئلة متاحة هنا الآن.');location.href=HOME+'#'+CODE;return}begin(q)}
const oldU=R.after_u,oldL=R.l,oldAL=R.after_l,oldT=R.test,oldAT=R.after_test,LV='<p class="mut">لحظة…</p>',units=window.UNITS||[];
R.after_u=function(id,k){const r=oldU?oldU.apply(this,arguments):undefined;if(UP&&UP.idOf)id=UP.idOf(id,k);if(lesson(id))openLesson(id);else skin(false);return r};
const isShop=id=>!!lesson(id)&&!(window.LAB&&LAB.items||[]).some(x=>x.id===id);
R.l=function(id){if(UP||!isShop(id))return oldL.apply(this,arguments);S.seen['lab:'+id]=1;A.save();return LV};
R.after_l=function(id){if(UP||!isShop(id)){skin(false);return oldAL&&oldAL.apply(this,arguments)}const l=lesson(id),n=(A.gen.NUM[id]||[]).length;
 const lab=ACT&&run&&(run.list||run.back==='#/lab');openQuiz({key:'lab:'+id,title:'الورشة: '+l.t,les:id,back:lab?'#/lab':'#/u/'+id,backName:lab?'كل الأنشطة':'الدرس',make:()=>mix(n?A.gen.numQs(l,10):A.gen.lesQs(l))})};
if(oldT)R.test=function(uid){return units.some(u=>u.id===uid)?LV:oldT.apply(this,arguments)};
if(oldT)R.after_test=function(uid){const u=units.find(x=>x.id===uid);if(!u){skin(false);return oldAT&&oldAT.apply(this,arguments)}
 openQuiz({key:'T:'+uid,title:'اختبار الوحدة: '+u.t,back:HOME+'#'+CODE,make:()=>{let q=[];u.les.forEach(l=>q=q.concat(A.gen.lesQs(l).slice(0,4).map(x=>Object.assign({les:l.id},x))));return mix(q).slice(0,12)}})};
const LINKS=/^#\/?(?:u|l|test)\//,MORE=/^#\/?(?:lab|play|basics|b|adv|vq|sq|imla)(?:\/|$)/,MINE={test:h=>LINKS.test(h)||ACT&&MORE.test(h)};
/* المختبر والمغامرات والأساسيات (activity.js، وactivity-up.js لمحرّكات الرياضيات والإنجليزية): تعمل فوق هذه القطع نفسها. */
let ACT=0;
function openPage(o){const soft=o.soft&&run&&run.mode==='page'&&root;run=Object.assign({mode:'page',steps:[],i:0,parts:null},o);if(!soft){first=true;skin(true);shell(o.title)}put(o.html,o.foot||'',o.cls);if(!o.foot)$('.foot',root).remove();leave=o.leave||null}
function finale(o,top){run=Object.assign({mode:'quiz',steps:[],i:1,parts:null,wrong:[],end:1,out:o.back},o);run.res={n:o.n||0,ok:o.ok||0,pc:o.pc||0,xp:o.pts||(o.xp&&window.BK_XP?BK_XP(o.xp):o.xp||0),z:top||o.stars!=null||o.note?{top,stars:o.stars,note:o.note,more:o.more}:null};first=true;shell(o.title);draw()}
if(!DRV)addEventListener('hashchange',()=>{close();if(!MINE.test(location.hash)){skin(false);run=null}});
/* محرّك الصفحة رسم صفحته قبل أن يصل الحدث إلى هنا؛ أسئلته يجهّزها في setTimeout، فننتظر دورنا بعده. */
function follow(){close();const h=location.hash,l=UP.lessonOf(h);if(l)return openLesson(l.id);if(ACT&&ACT.match(h))return ACT.open();const o=DRV.match(h);if(!o){skin(false);run=null;return}
 setTimeout(()=>{if(location.hash!==h)return;const f=DRV.open(o);if(!f){skin(false);run=null;return}
  run=Object.assign({mode:'drive',drv:DRV,steps:[],i:0,qi:f.qi,ok:0,wrong:[],review:0,end:0,go:h,back:HOME+'#'+CODE},o);run.qs=Array(f.n);run.qs[f.qi]=f.q;first=true;skin(true);shell(o.title);draw()})}
if(DRV){addEventListener('hashchange',()=>{if(H.classList.contains('bl-ok'))follow()});
 /* زرّ Enter يعمل على زرّنا وحده: محرّك الرياضيات يضغط زرّه المخفي مع كل Enter. */
 addEventListener('keydown',e=>{if(e.key!=='Enter'||!H.classList.contains('bl')||run&&run.mode==='page'||!e.target.closest||!e.target.closest('#bl,.bls'))return;e.stopPropagation();const b=$('#qchk');if(e.target.matches('input:not([type=range])')&&b&&!b.disabled){e.preventDefault();check()}},true)}
if(UP)UP.ui={old:{l:oldL,al:oldAL},ic,h1,kick,esc,HOME,CODE,digits:x=>A.digits(x),run:()=>run,place:id=>{try{const o=JSON.parse(localStorage.getItem(PK));if(o&&o.c===CODE&&o.id===id)localStorage.removeItem(PK)}catch(e){}}};
window.BUSTAN_LESSON={hint,leaks,compare,harvest,get run(){return run}};
/* BL_TO: رابط ورشة أو اختبار وحدة أجّله profiles.js حتى يصل هذا الملف. */
const show=()=>{const to=window.BL_TO;window.BL_TO='';if(to)history.replaceState(history.state,'',to);if(DRV){if(H.classList.contains('bl-ok'))follow()}else if(to||MINE.test(location.hash)&&H.classList.contains('bl-ok'))A.render();H.classList.remove('bl-wait')};
ready.then(()=>{H.classList.add('bl-ok');if(window.BL_ACT&&!DRV){ACT=1;BL_ACT({I,ic,h1,HOME,CODE,SUB,LES,G,$,$$,skin,openQuiz,page:openPage,finale,on:()=>ACT,off:()=>{ACT=0;window.BL_QUIZ=null;skin(false);run=null}})}if(window.BL_ACTUP&&DRV)ACT=BL_ACTUP({I,ic,h1,HOME,CODE,SUB,LES,G,ar,esc,$,$$,skin,page:openPage,finale,digits:A.digits,run:()=>run,on:()=>H.classList.contains('bl')});show()},()=>{R.after_u=oldU;R.l=oldL;R.after_l=oldAL;R.test=oldT;R.after_test=oldAT;show()});
})();
