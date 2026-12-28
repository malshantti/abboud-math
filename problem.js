/* «أبلغ عن مشكلة» والأخطاء التلقائية. يُحمَّل من profiles.js بعد الصفحة، منفصلًا عنها: إن فشل هذا الملف لا يتأثّر الدرس.
   - زر واحد في رأس كل درس ومختبر وتحدٍّ. يُرفق معه: المادة والدرس ونصّ السؤال المفتوح واختيار الطالب والإصدار. لا اسم ولا بريد.
   - دون إنترنت ينتظر البلاغ على الجهاز (bk_pr_q) ويُرسل عند عودة الاتصال؛ رقم البلاغ يمنع تسجيله مرّتين.
   - الأخطاء التلقائية: خطأ برمجة، وملف مفقود، ودرس لا يفتح، وحفظ أو مزامنة لم تنجح. عشرة لكل زيارة على الأكثر، والمتشابه مرّة واحدة.
   - يُطفأ كلّه من لوحة الإدارة (rules.report) دون رفع ملفات. */
(function(){
'use strict';
try{
if(window.BUSTAN_PROBLEM||!/^https?:$/.test(location.protocol))return;
const D=document,me=D.currentScript?new URL(D.currentScript.src):new URL('../../problem.js',location.href),root=new URL('./',me).href,API=new URL('admin-api/api/',root).href;
if(/\/(admin|admin-api|teacher|account)(\/|$)/.test(location.pathname))return;
const V=me.searchParams.get('v')||'',M=location.pathname.match(/\/(g\d{1,2})\/([a-z]+)\//),CODE=M?M[1]+'-'+M[2]:null;
const LS=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v);return true}catch(e){return false}};
const J=(s,d)=>{try{const v=JSON.parse(s);return v==null?d:v}catch(e){return d}};
const clip=(s,n)=>String(s==null?'':s).replace(/\s+/g,' ').trim().slice(0,n);
// نصّ العنصر كما يقرؤه الطفل: الكسر المرسوم بسطًا فوق مقام يُكتب ٣/٤، ونهاية السطر مسافة، وبلا رموز الاتجاه.
const read=e=>{if(!e)return'';const c=e.cloneNode(true);c.querySelectorAll('.frac').forEach(f=>{if(f.children.length===2)f.textContent=f.children[0].textContent+'/'+f.children[1].textContent});c.querySelectorAll('br,small,p,div').forEach(x=>x.before(' '));c.querySelectorAll('svg,style').forEach(x=>x.remove());return c.textContent.replace(/[\u200b-\u200f\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim()};
const vis=e=>{if(!e||!e.isConnected)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'};
const $=(q,b)=>(b||D).querySelector(q),$$=(q,b)=>[...(b||D).querySelectorAll(q)];
const on=()=>{const r=window.BUSTAN_RULES||J(LS('bustan_rules'),null);return !(r&&r.report===false)};

// ---------- أين الطالب الآن: الدرس والسؤال ----------
const title=id=>{try{return id&&CODE&&window.LEARNER?LEARNER.lessonTitle(CODE,id):null}catch(e){return null}};
const parts=()=>{const m=String(location.hash||'').match(/^#\/([a-z_]+)(?:\/([^?#]*))?/i);if(!m)return{r:'home',a:''};let a=m[2]||'';try{a=decodeURIComponent(a)}catch(e){}return{r:m[1],a}};
// رقم الدرس من الرابط الحاليّ، في كل أشكال الروابط: #/u/U1L2، #/u/P1U1/taabir، #/lesson/P06، #/s/m1/2، #/practice/P06، #/home?l=…
function lessonNow(){
 const g=$('#g1-lesson-dialog[open]');if(g&&g.dataset.at)return g.dataset.at;
 try{const id=window.LEARNER&&CODE&&LEARNER.lessonFromHash(CODE,location.hash);if(id&&(!/^#\/home/.test(location.hash)||g))return id}catch(e){}
 const {a}=parts();if(!a)return null;const s=a.split('/');
 for(const x of [a,s.slice(0,2).join(':'),s[0]])if(title(x))return x;
 // درس ليس في فهرس العناوين (مثل درس التمارين العامة في الوحدة): رقمه كما هو في الرابط
 return /^#\/(u|b|lesson|practice|quiz)\//.test(location.hash)&&/^[\w.\-]{2,40}$/.test(s[0])?s[0]:null}
let last=lessonNow();
addEventListener('hashchange',()=>{last=lessonNow()||last});
// اسم الطالب لا يُرفق: ترحيب الرئيسية «أهلًا ليان…» ليس عنوان درس، واسمه في خانة جواب يُخفى.
const myName=()=>{try{const c=window.PROFILES&&PROFILES.current&&PROFILES.current();return String(c&&c['name']||'').split(/\s+/).filter(w=>w.length>1).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}catch(e){return[]}};
const hide=t=>{if(!t)return t;for(const w of myName())t=t.replace(new RegExp('(^|[^\\p{L}\\p{M}])'+w+'(?![\\p{L}\\p{M}])','gu'),'$1[اسم]');return t};
function heading(){for(const h of $$('#g1-activity-title,#app h1,#app h2,main h1,main h2'))if(vis(h)){const t=clip(read(h),160);if(t)return /^(أهلًا|أهلاً|أهلا|مرحبًا|مرحبا)(?!\p{L})/u.test(t)||hide(t)!==t?null:t}return null}
// في الاختبار الرابط #/quiz بلا رقم: الدرس هو آخر درس فُتح قبله. في المختبر والمغامرة: «lab/الاسم».
function place(){
 const {r,a}=parts();let id=lessonNow();if(!id&&/^(quiz|practice|review)$/.test(r)&&!a)id=last;
 const t=title(id);if(id)return{lesson:id,title:t||heading(),mode:r};
 return{lesson:a&&/^[\p{L}\p{N}_.:\-\/]{1,70}$/u.test(a)?r+'/'+a:null,title:r==='home'&&!$('#g1-lesson-dialog[open]')?null:heading(),mode:r}}
// كل محرّك يرسم السؤال بأسماء مختلفة: الحاوية، ثم نصّ السؤال، ثم الخيارات.
const SHAPES=[
 ['#g1-lesson-dialog[open]','.g1-step-text','[data-answer],.g1-tick'],
 ['.qz','.qq,.q','.opt,.choice'],
 ['.qcard-en','.qp,.adv-ar,.qen','.opt,.bline .tile-en,.oline.in'],
 ['.card,#app','.qrow .q,.q','.choice,.opt']];
const PICKED='.sel,.bad,.tried,.on,.g1-try,.g1-wrong,[aria-pressed=true],[aria-checked=true]';
const label=b=>clip((read(b)||b.getAttribute('aria-label')||($('img',b)||{}).alt||'').replace(/ — (الإجابة الصحيحة|اختيارك)/g,''),80);
function question(){
 for(const [box,q,o] of SHAPES)for(const b of $$(box)){
  const qs=$$(q,b).filter(vis);if(!qs.length)continue;
  const os=$$(o,b).filter(vis),inp=$$('input:not([type]),input[type=text],input[type=number],textarea',b).filter(e=>vis(e)&&e.value.trim())[0];
  if(!os.length&&box==='.card,#app')continue;
  const pick=os.filter(x=>x.matches(PICKED)),count=$('.qcount,.qkind,[data-step-caption],.mut.small',b)||$('.qcount');
  return{q:clip(qs.slice(0,3).map(read).join(' '),300)||null,options:clip(os.map(label).filter(Boolean).join(' | '),300)||null,
   choice:clip(pick.map(label).join(' | '),200)||null,answer:inp?hide(clip(inp.value,200)):null,step:count&&/\d|[٠-٩]/.test(count.textContent)?clip(count.textContent,60):null}}
 return{}}
const address=()=>{const p=new URLSearchParams(location.search).get('engine');return location.pathname+(p&&/^\w{1,6}$/.test(p)?'?engine='+p:'')+(/^#\/[\w\-.:\/%?=&\u0600-\u06ff]{1,120}$/.test(location.hash)?location.hash:'')};
function context(){
 const p=place(),q=CODE?question():{},st={...q,mode:p.mode,engine:$('.eng')?'2':null,theme:D.documentElement.dataset.theme||null,offline:navigator.onLine?null:'نعم'};
 Object.keys(st).forEach(k=>st[k]==null&&delete st[k]);
 let sid=null;try{const P=window.PROFILES,c=P&&P.current&&P.current(),s=c&&P.accountStudent&&P.accountStudent(c.id);sid=s&&s.sid||null}catch(e){}
 return{subject:CODE,lesson:p.lesson,title:p.title,page:address(),version:V,viewport:innerWidth+'x'+innerHeight,state:st,student:sid,from:'child'}}

// ---------- الإرسال والانتظار ----------
const QK='bk_pr_q',KEEP=14*864e5,MAXQ=5;
const queue=()=>{const a=J(LS(QK),[]);return Array.isArray(a)?a.filter(x=>x&&x.id&&Date.now()-x.at<KEEP):[]};
const store=a=>put(QK,a.length?JSON.stringify(a):null);
const rid=()=>{try{return crypto.randomUUID()}catch(e){let s='';for(let i=0;i<4;i++)s+=Math.random().toString(36).slice(2,10);return ('r-'+Date.now().toString(36)+'-'+s).slice(0,40)}};
const blobOf=u=>{const [h,b]=u.split(','),t=(h.match(/data:([^;]+)/)||[])[1]||'image/jpeg',s=atob(b),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new Blob([a],{type:t})};
// 'ok' وصل؛ 'bad' رفضه الخادم نهائيًا؛ 'later' لا اتصال أو الخادم مشغول، فيبقى في الانتظار.
async function post(r){
 if(!navigator.onLine)return{s:'later'};
 const f=new FormData();for(const k of ['id','category','body','website','subject','lesson','title','page','version','viewport','student','from'])if(r[k]!=null&&r[k]!=='')f.append(k,r[k]);
 f.append('state',JSON.stringify(r.state||{}));if(r.image)try{f.append('image',blobOf(r.image),'screen.'+(/webp/.test(r.image.slice(0,20))?'webp':'jpg'))}catch(e){}
 const c=typeof AbortController==='function'?new AbortController():null,t=setTimeout(()=>c&&c.abort(),25000);
 try{const x=await fetch(API+'report',{method:'POST',body:f,credentials:'same-origin',headers:{Accept:'application/json'},signal:c?c.signal:undefined});
  if(x.ok)return{s:'ok'};if(x.status===422||x.status===403||x.status===413){let m='';try{m=(await x.json()).message}catch(e){}return{s:'bad',m}}
  return{s:'later'}}catch(e){return{s:'later'}}finally{clearTimeout(t)}}
function enqueue(r){let a=queue().filter(x=>x.id!==r.id);a.push(r);a=a.slice(-MAXQ);if(store(a))return true;a.forEach(x=>delete x.image);return store(a)}// الذاكرة ممتلئة: البلاغ أهمّ من الصورة
let flushing=false;
async function flush(){if(flushing||!navigator.onLine||!on())return;flushing=true;
 try{for(const r of queue()){const x=await post(r);if(x.s==='later')break;store(queue().filter(y=>y.id!==r.id))}}finally{flushing=false}}
addEventListener('online',()=>{setTimeout(flush,1500);setTimeout(sendErrors,2500)});
setTimeout(flush,4000);

// ---------- الزر والنافذة ----------
const svg=(p,s)=>'<svg viewBox="0 0 24 24" width="'+(s||20)+'" height="'+(s||20)+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+p+'</svg>';
const FLAG='<path d="M5 21V4M5 4.5c4-2.5 8 2.5 14 0v9c-6 2.500-10-2.500-14 0"/>';
const CATS=[['answer','السؤال أو الجواب خطأ','<circle cx="12" cy="12" r="9"/><path d="M9.5 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.400-1 .9-1 1.700M12 17h.01"/>'],['typo','خطأ في الكتابة','<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>'],
 ['media','الصوت أو الصورة','<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/>'],['broken','الصفحة لا تعمل','<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>'],['other','شيء آخر','<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>']];
const CSS=`.bk-flag{flex:none;cursor:pointer}.bk-flag.bk-flag-q{display:grid;place-items:center;width:44px;height:44px;padding:0;margin-inline-start:8px;border-radius:14px;border:1.5px solid rgba(127,127,127,.35);background:transparent;color:inherit}
.g1-modal-head>.bk-flag-g{margin-inline:auto 14px}
@media(max-width:600px){.g1-head-tools:has(>.bk-flag-g){gap:8px;flex:none}.g1-head-tools:has(>.bk-flag-g)>.g1-say-toggle{flex:none;padding:4px 8px}}
@media(max-width:380px){.top .stats:has(>.bk-flag){gap:4px!important}}
@media(max-width:345px){.top .stats:has(>.bk-flag)>.pill[title="القلوب"]{display:none!important}}
@media(max-width:360px){.g1-head-tools:has(>.bk-flag-g){gap:5px}.g1-head-tools:has(>.bk-flag-g)>*{min-width:44px;width:44px;padding:0;justify-content:center}}
@media(max-width:420px){.g1-topbar .g1-actions:has(>.bk-flag){gap:4px!important;flex-shrink:0;max-width:calc(100% - 96px)}}
@media(max-width:360px){.g1-topbar .g1-actions:has(>.bk-flag){max-width:calc(100% - 38px)}}
.bk-flag:focus-visible{outline:3px solid #dca349;outline-offset:2px}
.bk-pr{position:fixed;inset:0;margin:auto;width:min(520px,calc(100vw - 20px));max-width:none;max-height:calc(100dvh - 20px);height:fit-content;box-sizing:border-box;padding:0;border:0;border-radius:24px;background:#fff;color:#293a2d;overflow:auto;direction:rtl;text-align:right;font:500 17px/1.7 Cairo,G1Cairo,Tahoma,sans-serif;box-shadow:0 16px 50px rgba(0,0,0,.3)}
.bk-pr::backdrop{background:rgba(20,30,22,.55)}.bk-pr *{box-sizing:border-box}.bk-pr form,.bk-pr .bk-pr-done{display:grid;gap:14px;padding:18px;margin:0}
.bk-pr h2{margin:0;font:700 23px/1.4 Baloo,G1Baloo,Cairo,sans-serif;color:inherit}.bk-pr-h{display:flex;align-items:center;justify-content:space-between;gap:10px}
.bk-pr-x{flex:none;width:44px;height:44px;border-radius:14px;border:1.5px solid #dfe5d6;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}
.bk-pr fieldset{border:0;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px;min-width:0}.bk-pr legend,.bk-pr .bk-pr-l{font-weight:700;padding:0;margin:0 0 6px;display:block}
.bk-pr-c{position:relative;display:flex;align-items:center;gap:8px;min-height:52px;padding:8px 12px;border:1.5px solid #dfe5d6;border-radius:16px;font-weight:600;line-height:1.4;cursor:pointer}.bk-pr-c svg{flex:none;color:#647b43}
.bk-pr-c input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}.bk-pr-c:has(input:checked){border-color:#647b43;background:#eef3e4;box-shadow:inset 0 0 0 1px #647b43}.bk-pr-c:has(input:focus-visible){outline:3px solid #dca349;outline-offset:2px}
.bk-pr textarea{display:block;width:100%;min-height:84px;padding:10px 12px;border:1.5px solid #cdd6c2;border-radius:14px;background:#fff;color:inherit;font:inherit;resize:vertical}.bk-pr textarea:focus-visible{outline:3px solid #dca349;outline-offset:1px}
.bk-pr-p{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.bk-pr-p label{position:relative;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px;border:1.5px dashed #a9b89a;border-radius:14px;font-weight:600;cursor:pointer}.bk-pr-p label:has(input:focus-visible){outline:3px solid #dca349;outline-offset:2px}
.bk-pr-p label input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.bk-pr-p img{width:64px;height:64px;object-fit:cover;border-radius:12px;border:1px solid #dfe5d6}.bk-pr-p button{min-height:44px;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;cursor:pointer}
.bk-pr small{display:block;font-size:14.5px;line-height:1.6;color:#5b6557}.bk-pr .bk-pr-e{margin:0;color:#a32a22;font-weight:700}.bk-pr .bk-pr-e:empty{display:none}
.bk-pr .bk-pr-go{min-height:52px;border:0;border-radius:16px;background:#5d7539;color:#fff;font:700 19px/1 Baloo,G1Baloo,Cairo,sans-serif;cursor:pointer}.bk-pr .bk-pr-go:disabled{opacity:.65;cursor:default}.bk-pr button:focus-visible{outline:3px solid #dca349;outline-offset:2px}
.bk-pr-w{position:absolute;top:0;inset-inline-start:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.bk-pr-done{text-align:center;justify-items:center}.bk-pr-done p{margin:0}.bk-pr-done svg{color:#5d7539}.bk-pr-done .bk-pr-go{width:100%}
@media(max-width:380px){.bk-pr fieldset{grid-template-columns:1fr}}
[data-theme=dark] .bk-pr{background:#1f2a23;color:#e9efe2}[data-theme=dark] .bk-pr-x,[data-theme=dark] .bk-pr-c,[data-theme=dark] .bk-pr textarea,[data-theme=dark] .bk-pr-p img{border-color:#46583f}[data-theme=dark] .bk-pr textarea{background:#17201a}
[data-theme=dark] .bk-pr-c svg,[data-theme=dark] .bk-pr-done svg{color:#b9d58f}[data-theme=dark] .bk-pr-c:has(input:checked){background:#2c3d26;border-color:#a9c77f;box-shadow:inset 0 0 0 1px #a9c77f}[data-theme=dark] .bk-pr small{color:#b6c1ad}[data-theme=dark] .bk-pr .bk-pr-e{color:#ffb4ab}[data-theme=dark] .bk-pr .bk-pr-go{background:#a9c77f;color:#142010}`;
let btn=null,dlg=null;
function style(){if($('#bk-pr-css'))return;const s=D.createElement('style');s.id='bk-pr-css';s.textContent=CSS;D.head.append(s)}
// الصورة تُصغَّر وتُرسم من جديد على الجهاز، فلا تخرج منه بيانات الموقع المخزّنة فيها.
async function shrink(file){
 const u=URL.createObjectURL(file);try{const i=new Image();i.src=u;await(i.decode?i.decode():new Promise((a,b)=>{i.onload=a;i.onerror=b}));
  for(const [m,q] of [[1600,.82],[1200,.75],[900,.65]]){const k=Math.min(1,m/Math.max(i.naturalWidth,i.naturalHeight)),c=D.createElement('canvas');c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));
   const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);let d=c.toDataURL('image/webp',q);if(!/^data:image\/webp/.test(d))d=c.toDataURL('image/jpeg',q);if(d.length<900000||m===900)return d}
 }finally{URL.revokeObjectURL(u)}}
function close(){if(!dlg)return;const d=dlg;dlg=null;try{d.close()}catch(e){}d.remove();if(btn&&btn.isConnected)try{btn.focus({preventScroll:true})}catch(e){}}
function open(){
 if(dlg)return;style();const ctx=context();let image=null,busy=false;
 const d=dlg=D.createElement('dialog');d.className='bk-pr';d.setAttribute('aria-labelledby','bk-pr-t');d.lang='ar';
 const what=ctx.title?'الدرس «<bdi></bdi>»'+(ctx.state.q?' والسؤال المفتوح':''):ctx.lesson?'رقم الدرس'+(ctx.state.q?' والسؤال المفتوح':''):'اسم الصفحة';
 d.innerHTML='<form novalidate><div class="bk-pr-h"><h2 id="bk-pr-t">أبلغ عن مشكلة</h2><button type="button" class="bk-pr-x" aria-label="إغلاق">'+svg('<path d="M6 6l12 12M18 6L6 18"/>')+'</button></div>'
  +'<fieldset><legend>ما المشكلة؟</legend>'+CATS.map(c=>'<label class="bk-pr-c"><input type="radio" name="category" value="'+c[0]+'">'+svg(c[2],24)+'<span>'+c[1]+'</span></label>').join('')+'</fieldset>'
  +'<label><span class="bk-pr-l">ماذا رأيت؟ (اختياري)</span><textarea name="body" maxlength="600" rows="3" dir="auto"></textarea></label>'
  +'<div class="bk-pr-p"><label>'+svg('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="1.6"/><path d="M4 18l5-4 3 2 4-4 4 4"/>')+'<span>أضف صورة (اختياري)</span><input type="file" accept="image/*"></label></div>'
  +'<div class="bk-pr-w" aria-hidden="true"><label>website<input name="website" tabindex="-1" autocomplete="off"></label></div>'
  +'<small>نرسل مع البلاغ '+what+'. لا نرسل اسمك.</small><p class="bk-pr-e" role="alert"></p><button class="bk-pr-go" type="submit">أرسل البلاغ</button></form>';
 const bd=$('bdi',d);if(bd)bd.textContent=ctx.title;
 const f=$('form',d),err=$('.bk-pr-e',d),go=$('.bk-pr-go',d),file=$('input[type=file]',d),pic=$('.bk-pr-p',d);
 // مفاتيح النافذة ونقراتها لا تصل إلى الدرس خلفها (Enter هناك يعني «تحقّق»).
 ['keydown','keyup','keypress','click','pointerdown','touchstart'].forEach(t=>d.addEventListener(t,e=>{e.stopPropagation();if(t==='click'&&e.target===d)close()}));
 d.addEventListener('cancel',e=>{e.preventDefault();close()});$('.bk-pr-x',d).onclick=close;f.addEventListener('change',()=>{err.textContent=''});
 const drop=()=>{image=null;file.value='';$$('img,button',pic).forEach(x=>x.remove())};
 file.onchange=async()=>{const x=file.files[0];drop();if(!x)return;busy=true;go.disabled=true;try{image=await shrink(x);const i=new Image();i.src=image;i.alt='الصورة المرفقة';const b=D.createElement('button');b.type='button';b.textContent='احذف الصورة';b.onclick=()=>{drop();file.focus()};pic.append(i,b)}catch(e){err.textContent='لم نستطع فتح هذه الصورة. جرّب صورة أخرى.'}busy=false;go.disabled=false};
 f.onsubmit=async e=>{e.preventDefault();if(busy)return;const c=f.elements.category.value;if(!c){err.textContent='اختر نوع المشكلة.';$('input[name=category]',d).focus();return}
  busy=true;go.disabled=true;go.textContent='نرسل البلاغ…';
  const r={id:rid(),at:Date.now(),category:c,body:f.elements.body.value.trim(),website:f.elements.website.value,...ctx,image};
  const x=await post(r);let saved=true;if(x.s==='later')saved=enqueue(r);
  if(x.s==='bad'||!saved){busy=false;go.disabled=false;go.textContent='أرسل البلاغ';err.textContent=x.m||(saved?'لم يصل البلاغ. حاول مرة أخرى.':'لا إنترنت الآن، ولا مكان لحفظ البلاغ على هذا الجهاز. حاول لاحقًا.');return}
  if(dlg!==d)return;
  d.innerHTML='<div class="bk-pr-done">'+svg(x.s==='ok'?'<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',56)+'<h2 id="bk-pr-t" tabindex="-1">'+(x.s==='ok'?'وصلنا بلاغك، شكرًا لك!':'حفظنا بلاغك')+'</h2><p>'+(x.s==='ok'?'سنراجعه ونصلح المشكلة.':'سيُرسل وحده حين يعمل الاتصال.')+'</p><button type="button" class="bk-pr-go">نكمل</button></div>';
  $('.bk-pr-go',d).onclick=close;$('h2',d).focus()};
 D.body.append(d);try{d.showModal()}catch(e){d.setAttribute('open','')}
 $('h2',d).tabIndex=-1;$('h2',d).focus({preventScroll:true})}
function button(){if(btn)return btn;btn=D.createElement('button');btn.type='button';btn.setAttribute('aria-label','أبلغ عن مشكلة');btn.title='أبلغ عن مشكلة';btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open()});return btn}
// مكان الزر: نافذة الدرس في الأول والثاني، ثم رأس الصفحة، ثم شريط الاختبار حين يختفي الرأس.
function host(){
 const g=$('#g1-lesson-dialog[open] .g1-modal-head .g1-close:not(.bk-flag)');if(g)return[g.parentNode,'g1-close bk-flag-g',g];
 const s=$('.top .stats');if(s&&vis(s)){const like=$('a.bc-has-lbl',s),t=$('#theme',s);return[s,like?like.className.replace(/\bbk-\S+/g,'').trim():'mini',t&&t.parentNode===s?t:null]}
 const a=$('.g1-topbar .g1-actions');if(a&&vis(a)){const t=$('.bk-theme',a);return[a,'bk-theme',t]}
 const q=$$('.qtop-en,.qtop,.ltop,.qz .qbar').find(vis);if(q)return[q,'bk-flag-q',null];
 return null}
function mount(){
 if(!CODE||!D.body)return;if(!on()){if(btn)btn.remove();if(dlg)close();return}
 if(dlg)return;const h=host();if(!h)return;const b=button(),[p,cls,before]=h,c='bk-flag '+cls;
 if(b.className!==c){style();b.className=c;b.innerHTML=svg(FLAG)+(/bc-has-lbl/.test(cls)?'<span class="bc-lbl" aria-hidden="true">بلاغ</span>':'')}
 if(b.parentNode!==p||(before&&b.nextSibling!==before&&before!==b))p.insertBefore(b,before===b?null:before)}
let raf=0;const tick=()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;try{mount()}catch(e){}})};
const start=()=>{tick();if(CODE)new MutationObserver(tick).observe(D.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','class']})};
D.body?start():addEventListener('DOMContentLoaded',start);
addEventListener('bustan-rules',tick);

// ---------- الأخطاء التلقائية ----------
const AUTO=!navigator.webdriver||!!window.BK_PR_TEST,EK='bk_pr_e',NK='bk_pr_n';// متصفّح الفحص الآليّ لا يملأ القائمة
const seen=new Set();let waiting=J(LS(EK),[]),timer=0;if(!Array.isArray(waiting))waiting=[];
const own=u=>{try{return new URL(u,location.href).origin===location.origin}catch(e){return false}};
const short=s=>String(s||'').split(location.origin).join('');
const fileV=s=>(String(s||'').match(/\.(?:js|css)\?v=([\w.\-]+)/)||[])[1]||null;
function sendErrors(){timer=0;if(!waiting.length)return;if(!navigator.onLine){put(EK,JSON.stringify(waiting.slice(0,10)));return}
 const j=JSON.stringify({v:V,items:waiting.splice(0,10)});put(EK,null);
 try{if(navigator.sendBeacon&&navigator.sendBeacon(API+'err',new Blob([j],{type:'text/plain'})))return}catch(e){}
 try{fetch(API+'err',{method:'POST',body:j,keepalive:true,credentials:'same-origin',headers:{'Content-Type':'text/plain'}}).catch(()=>{})}catch(e){}}
function note(k,m,s,v){
 if(!AUTO||!on())return;m=clip(short(m),300);const key=k+'|'+m.replace(/\d+/g,'#');if(!m||seen.has(key))return;seen.add(key);
 let n=0;try{n=+sessionStorage.getItem(NK)||0;if(n>=10)return;sessionStorage.setItem(NK,n+1)}catch(e){if(seen.size>10)return}
 waiting.push({k,m,s:s?short(s).slice(0,2000):null,v:v||fileV(s)||null,subject:CODE,lesson:CODE?place().lesson:null,page:address()});
 if(!timer)timer=setTimeout(sendErrors,4000)}
const NOISE=/^Script error|ResizeObserver loop|AbortError|NotAllowedError|play\(\) request|Failed to fetch|NetworkError|Load failed|network error|-extension:|Object Not Found Matching/i;
let firstError='';
function missing(url){// ملف لم يُحمَّل: نسأل عنه مرّة ثانية، فانقطاع لحظة عند طفل ليس ملفًا مفقودًا
 if(!url||!own(url)||/\/admin-api\//.test(url)||!navigator.onLine)return;const u=new URL(url,location.href),p=u.pathname;if(seen.has('?'+p))return;seen.add('?'+p);
 setTimeout(()=>{fetch(u.href,{method:'HEAD',cache:'no-store'}).then(r=>{if(r.status>=400)note('asset',r.status+' '+p,null,u.searchParams.get('v'))}).catch(()=>{})},1200)}
function caught(e){
 if(!e)return;const t=e.target;
 if(t&&t!==window&&t.tagName){missing(t.currentSrc||t.src||t.href);return}
 const x=e.type==='unhandledrejection'?e.reason:e.error,m=(x&&x.name&&x.message?x.name+': '+x.message:'')||e.message||(typeof x==='string'?x:'');
 const s=x&&x.stack||(e.filename?e.filename+':'+e.lineno+':'+e.colno:'');
 if(!m||NOISE.test(m)||(e.filename?!own(e.filename):s.indexOf(location.origin)<0))return;// إضافات المتصفّح والسكربتات المحقونة ليست منّا
 firstError=firstError||m;note('js',m,s)}
const early=window.BK_ERR;if(Array.isArray(early)){early.splice(0).forEach(e=>{try{caught(e)}catch(x){}});early.push=e=>{try{caught(e)}catch(x){}return 0}}
else['error','unhandledrejection'].forEach(t=>addEventListener(t,e=>{try{caught(e)}catch(x){}},true));
// الصوت وملفات التنسيق لا تصل إلى error دائمًا: حالة كل ملف من المتصفّح نفسه إن كان يعرفها.
try{new PerformanceObserver(l=>l.getEntries().forEach(r=>{if(r.responseStatus>=400&&!/fetch|xmlhttp|beacon/.test(r.initiatorType))missing(r.name)})).observe({type:'resource',buffered:true})}catch(e){}
// مشغّل صوت خارج الصفحة (new Audio) لا يصل خطؤه إلى النافذة: نستمع إليه عند أول تشغيل.
try{const MP=HTMLMediaElement.prototype,play=MP.play,known=new WeakSet();MP.play=function(){try{if(!known.has(this)){known.add(this);this.addEventListener('error',()=>{try{missing(this.currentSrc||this.src)}catch(e){}})}}catch(e){}return play.apply(this,arguments)}}catch(e){}
// الحفظ والمزامنة: profiles.js وsync.js يخبران بما فشل عندهما.
addEventListener('bustan:problem',e=>{const x=e&&e.detail||{};if(/^(save|api)$/.test(x.k))note(x.k,x.m)});
// درس لا يفتح: الصفحة ظاهرة والاتصال موجود، وبعد مهلة لا شيء مرسومًا، ولا نافذة دخول أو قفل فوقها.
function blank(){const a=$('#app');if(!a||D.documentElement.dataset.gate==='checking'||D.hidden||!navigator.onLine)return false;
 if($$('#bustan-hidden,#bustan-maint,#bustan-locked,[role=alertdialog]').some(vis))return false;
 return ![...a.children].some(c=>!c.matches('noscript,.boot-ph,.g1-notice,script,style')&&(c.textContent.trim().length>3||c.querySelector('svg,img,canvas')))}
let bt=0;const look=ms=>{clearTimeout(bt);bt=setTimeout(()=>{if(blank())note('open','لم تظهر الصفحة'+(firstError?': '+firstError:''))},ms)};
if(CODE){const go=()=>look(9000);D.readyState==='complete'?go():addEventListener('load',go);addEventListener('hashchange',()=>look(5000))}
if(waiting.length)timer=setTimeout(sendErrors,3000);
window.BUSTAN_PROBLEM={open,context,flush,question};
}catch(e){}
})();
