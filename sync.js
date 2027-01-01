/* مزامنة التقدّم مع حساب العائلة (اختيارية).
   - دون تفعيل: لا تفعل شيئًا سوى عرض شريط الإعلان العام إن وُجد. يبقى الحفظ محليًا كما هو تمامًا.
   - بعد التفعيل (زر «افتح الموقع وزامن هذا الجهاز» في صفحة الحساب، أو ?sync=1): عند أول دخول تُستورد ملفات الطلاب
     وتقدّمهم المحلي إلى الخادم، ثم يُرفع كل تغيير لاحق. دون إنترنت يبقى كل شيء محليًا ويُزامَن عند عودة الاتصال.
   - لا تغيّر مفاتيح profiles.js؛ تقرأ عبر PROFILES.backup() وتكتب عبر PROFILES.restore() فقط، وفي صفحات الدخول فقط. */
(function(){
'use strict';
if(window.BUSTAN_SYNC)return;
const LS=window.localStorage,me=document.currentScript,root=new URL('./',me&&me.src||location.href);
const API=window.BUSTAN_API||new URL('admin-api/api/',root).href;
const K={roster:'bustan_roster',account:'bustan_account',on:'bustan_sync',state:'bustan_sync_state',access:'bustan_sync_access',dismiss:'bustan_banner_dismissed',trialDismiss:'bustan_trial_dismissed'};
const get=k=>{try{return LS.getItem(k)}catch(e){return null}},set=(k,v)=>{try{v==null?LS.removeItem(k):LS.setItem(k,v)}catch(e){}};
const J=(k,d)=>{try{const v=JSON.parse(get(k));return v==null?d:v}catch(e){return d}};
const web=/^https?:$/.test(location.protocol);
const subjectMatch=location.pathname.match(/\/(g\d+)\/([a-z]+)\//),subject=subjectMatch?subjectMatch[1]+'-'+subjectMatch[2]:null;
const entryPage=!subject;// السحب من الخادم يجري في صفحات الدخول فقط، قبل أن يقرأ موقع المادة حالته.
// حدود الخادم (SyncController::MAX_ITEMS و MAX_VALUE): ٤٠ مفتاحًا على الأكثر في الطلب الواحد، فنرسل على دفعات؛
// وقيمة أكبر من مليون بايت لا يحفظها الخادم، فتبقى محلية ومعلّقة ولا تُسحب فوقها نسخة الخادم الأقدم.
const SYNC_BATCH=40,MAX_VALUE=1000000;
const bytes=v=>{try{return typeof TextEncoder==='function'?new TextEncoder().encode(v).length:unescape(encodeURIComponent(v)).length}catch(e){return v.length*3}};
const batches=items=>{const ks=Object.keys(items),out=[];for(let i=0;i<ks.length;i+=SYNC_BATCH){const b={};ks.slice(i,i+SYNC_BATCH).forEach(k=>b[k]=items[k]);out.push(b)}return out};
// يرسل المفاتيح على دفعات؛ الرفض من كل الدفعات، والقيم من آخر ردّ (يحمل كل مفاتيح الطالب المحفوظة).
async function putAll(path,method,items){let res=null;const rejected=[];for(const b of batches(items)){res=await api(path,{method,body:{items:b}});(res.rejected||[]).forEach(k=>rejected.push(k))}return res&&{...res,rejected}}
const fnv=s=>{if(s==null)return'∅';let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return s.length+':'+h.toString(36)};
// الحساب إلزامي: صفحة اختيار الطالب تتحقق دائمًا من الحساب المرتبط بهذا الجهاز وتعرض أبناءه فقط.
if(web&&(new URLSearchParams(location.search).get('sync')==='1'||/\/login\.html$/.test(location.pathname)))set(K.on,'1');
const enabled=()=>get(K.on)==='1';
let csrf='',session=null,busy=null;

async function api(path,opt){
 opt=opt||{};const headers={'Accept':'application/json'};
 let ctl=null,timer=0;if(opt.timeout&&typeof AbortController==='function'){ctl=new AbortController();timer=setTimeout(()=>ctl.abort(),opt.timeout)}
 if(opt.body!==undefined){headers['Content-Type']='application/json';headers['X-CSRF-TOKEN']=csrf}
 const r=await fetch(API+path,{method:opt.method||(opt.body===undefined?'GET':'POST'),credentials:'same-origin',cache:'no-store',headers,body:opt.body===undefined?undefined:JSON.stringify(opt.body),keepalive:!!opt.keepalive,signal:ctl?ctl.signal:undefined}).finally(()=>timer&&clearTimeout(timer));
 if(r.status===401||r.status===419){session=null;let j=null;try{j=await r.json()}catch(e){}if(j&&j.revoked)kicked(j.message);throw Error('auth')}
 if(!r.ok){if(r.status>=500||r.status===413||r.status===422)try{window.dispatchEvent(new CustomEvent('bustan:problem',{detail:{k:'api',m:(opt.method||(opt.body===undefined?'GET':'POST'))+' '+path.replace(/\?.*$/,'').replace(/\d+/g,'#')+' '+r.status}}))}catch(e){}throw Error('http '+r.status)}
 return r.json();
}

// ---- شريط الإعلان (للجميع) ----
// قواعد التعلّم من لوحة الإدارة («المواد والتحفيز»): مواد مخفية، وإظهار الشارات، ومضاعف النقاط. تُحفظ محليًا لتعمل دون اتصال.
function applyRules(r){
 if(!r||typeof r!=='object')return;window.BUSTAN_RULES=r;
 const html=document.documentElement;html.classList.toggle('bk-no-badges',r.badges===false);
 if(r.badges===false&&!document.getElementById('bk-rules-css')){const st=document.createElement('style');st.id='bk-rules-css';st.textContent='.bk-no-badges .badges,.bk-no-badges .ach,.bk-no-badges .bk-sec-h:has(+.ach),.bk-no-badges .bk-sec-h:has(+.badges),.bk-no-badges .ach-sec,.bk-no-badges [data-bk-badges]{display:none!important}';(document.head||html).append(st)}
 const m=location.pathname.match(/\/g(\d{1,2})\/([a-z][a-z0-9]{1,19})\//);
 if(m&&Array.isArray(r.hidden)&&r.hidden.includes('g'+m[1]+'-'+m[2])){const show=()=>{if(document.getElementById('bustan-hidden'))return;reveal();const app=document.querySelector('#app');if(app)app.inert=true;
  const d=document.createElement('div');d.id='bustan-hidden';d.setAttribute('role','alertdialog');d.setAttribute('aria-modal','true');
  d.style.cssText='position:fixed;inset:0;z-index:10001;background:#fbf8ef;display:grid;place-items:center;padding:20px;direction:rtl';
  d.innerHTML='<div style="max-width:460px;background:#fff;border:2px solid #e2e7d9;border-radius:22px;padding:26px;text-align:center;font:17px/1.9 inherit;color:#29392b;box-shadow:0 5px 0 #e2e7d9"><h2 style="margin:0 0 6px;font-size:22px">هذه المادة غير متاحة حاليًا</h2><p style="margin:0 0 14px">أخفتها إدارة البستان مؤقتًا، وتقدّمك فيها محفوظ. اختر مادة أخرى من صفحة الدخول.</p><a href="'+new URL('./',root).href+'" style="display:inline-block;background:#6f9e23;color:#fff;border-radius:14px;padding:10px 22px;font-weight:800;text-decoration:none">العودة إلى المواد</a></div>';
  document.body.append(d)};document.body?show():addEventListener('DOMContentLoaded',show)}
 try{dispatchEvent(new CustomEvent('bustan-rules',{detail:r}))}catch(e){}
}
function rules(site){const r=site&&site.rules;if(!r||typeof r!=='object')return;const t=JSON.stringify(r);if(t!==get('bustan_rules'))set('bustan_rules',t);applyRules(r)}
// تُطبَّق النقاط عبر BK_XP في كل محرّك مادة: n × المضاعف (٠ يوقف النقاط الجديدة).
window.BK_XP=n=>{const r=window.BUSTAN_RULES,k=r&&typeof r.points==='number'&&r.points>=0&&r.points<=5?r.points:1;return Math.round((+n||0)*k)};
try{applyRules(JSON.parse(get('bustan_rules')||'null'))}catch(e){}
// مكتبة الوسائط: صور وأصوات استبدلتها الإدارة. الخريطة {الأصل: البديل} نسبيًا لجذر الموقع، وتُحفظ محليًا.
let MEDIA=null;const mediaFix=u=>{if(!MEDIA||!u||typeof u!=='string'||u.startsWith('data:')||u.startsWith('blob:'))return u;
 try{const a=new URL(u,location.href);if(a.origin!==root.origin||!a.pathname.startsWith(root.pathname))return u;const k=decodeURIComponent(a.pathname.slice(root.pathname.length));const v=MEDIA[k];return v?new URL(v,root).href:u}catch(e){return u}};
function mediaHooks(){if(window.__bkMedia)return;window.__bkMedia=1;
 const wrap=(P,prop)=>{const d=P&&Object.getOwnPropertyDescriptor(P,prop);if(!d||!d.set)return;Object.defineProperty(P,prop,{configurable:true,enumerable:d.enumerable,get:d.get,set(v){d.set.call(this,mediaFix(v))}})};
 wrap(window.HTMLImageElement&&HTMLImageElement.prototype,'src');wrap(window.HTMLMediaElement&&HTMLMediaElement.prototype,'src');wrap(window.HTMLSourceElement&&HTMLSourceElement.prototype,'src');
 const sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){return sa.call(this,n,(n==='src'||n==='href'&&this.tagName==='image')&&/^(IMG|AUDIO|SOURCE|VIDEO|image)$/.test(this.tagName)?mediaFix(v):v)};
 if(window.Audio){const A=window.Audio;const W=function(u){return arguments.length?new A(mediaFix(u)):new A()};W.prototype=A.prototype;try{Object.setPrototypeOf(W,A)}catch(e){}window.Audio=W}
 if(window.fetch){const f=window.fetch;window.fetch=function(i,o){return f.call(this,typeof i==='string'?mediaFix(i):i,o)}}
 const fix=n=>{if(n.nodeType!==1)return;const l=n.matches&&n.matches('img[src],audio[src],source[src],video[src]')?[n]:[];if(n.querySelectorAll)l.push(...n.querySelectorAll('img[src],audio[src],source[src],video[src]'));
  for(const e of l){const s=e.getAttribute('src'),t=mediaFix(s);if(t!==s){e.src=t;if(e.tagName==='SOURCE'&&e.parentNode&&e.parentNode.load)e.parentNode.load()}}};
 const go=()=>{fix(document.documentElement);new MutationObserver(ms=>{for(const m of ms){if(m.type==='attributes')fix(m.target);else m.addedNodes.forEach(fix)}}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['src']})};
 document.documentElement?go():addEventListener('DOMContentLoaded',go)}
function applyMedia(m){if(!m||typeof m!=='object'||Array.isArray(m)||!Object.keys(m).length){MEDIA=null;return}MEDIA=m;mediaHooks()}
function media(site){if(!site||!('media' in site))return;const m=site.media&&typeof site.media==='object'?site.media:{};const t=JSON.stringify(m);if(t!==(get('bustan_media')||'{}'))set('bustan_media',Object.keys(m).length?t:null);applyMedia(m)}
try{applyMedia(JSON.parse(get('bustan_media')||'null'))}catch(e){}
let FM=null;
function banner(site){
 rules(site);media(site);FM=site&&site.free_month||null;
 const text=site&&site.announcement;
 if(!text||get(K.dismiss)===fnv(text)||document.getElementById('bustan-banner'))return;
 const c=site.announcement_color||{},col=v=>/^#[0-9a-f]{3,8}$/i.test(v||'')?v:null;
 const b=document.createElement('div');b.id='bustan-banner';b.setAttribute('role','note');
 b.style.cssText='position:relative;z-index:9998;background:'+(col(c.bg)||'#fff4d6')+';border-bottom:2px solid '+(col(c.line)||'#f0d58a')+';color:'+(col(c.ink)||'#5a4000')+';padding:4px 52px 4px 12px;text-align:center;font:700 15px/1.6 inherit;direction:rtl';
 const t=document.createElement('span');t.textContent=text;b.append(t);
 if(/^https?:\/\//i.test(site.announcement_link||'')){const a=document.createElement('a');a.href=site.announcement_link;a.rel='noopener';a.textContent='التفاصيل';a.style.cssText='color:inherit;font-weight:800;margin-inline-start:8px;text-decoration:underline;display:inline-flex;align-items:center;min-height:44px;padding:0 8px';b.append(' ',a)}
 const x=document.createElement('button');x.type='button';x.setAttribute('aria-label','إخفاء الإعلان');x.textContent='×';
 x.style.cssText='position:absolute;inset-inline-start:8px;top:50%;transform:translateY(-50%);min-width:44px;min-height:44px;border:0;background:none;font-size:24px;color:inherit;cursor:pointer';
 x.onclick=()=>{set(K.dismiss,fnv(text));b.remove()};b.append(x);
 const home=()=>{const h=location.hash;b.hidden=!(h===''||h==='#'||h==='#/'||h==='#/home')};home();addEventListener('hashchange',home);
 document.body.prepend(b);
}

// ---- شارة الحساب في صفحة الدخول ----
function badge(){
 if(!entryPage||!/login\.html$|\/$/.test(location.pathname)||!document.querySelector('.login'))return;
 let a=document.getElementById('bustan-account');
 if(!a){a=document.createElement('a');a.id='bustan-account';a.style.cssText='position:fixed;z-index:9997;bottom:14px;inset-inline-start:14px;display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border-radius:999px;background:#fff;border:2px solid #e2e7d9;box-shadow:0 3px 0 #e2e7d9;color:#3e5729;font:700 15px/1.5 inherit;text-decoration:none';document.body.append(a)}
 if(session&&session.authenticated){a.textContent='متزامن مع حساب '+session.user.name;a.href=session.urls.account}
 else{a.textContent='حساب العائلة: احفظ التقدّم على الخادم';a.href=new URL('/account/login',root).href;a.onclick=()=>set(K.on,'1')}
}

// ---- قفل المادة غير المشترك فيها ----
function gate(access,urls){
 if(!subject||!access)return;
 if(access.kind==='staff'){previewBar();return}// المشرف يفتح كل الصفوف والمواد (معاينة المشرف من صفحة الدخول)
 const P=window.PROFILES,me=P&&P.current&&P.current(),[gc,sc]=subject.split('-'),g=+gc.slice(1);
 const ent=me&&P.roster&&P.roster()?P.entitlement(me.id,g,sc):(access.subjects==null?(access.allowed===false?'locked':'ok'):access.subjects.includes(subject)?'ok':'locked');
 if(ent==='ok')return;
 const show=()=>{if(document.getElementById('bustan-locked'))return;const app=document.querySelector('#app');if(app)app.inert=true;
  const d=document.createElement('div');d.id='bustan-locked';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','bustan-locked-t');
  d.style.cssText='position:fixed;inset:0;z-index:10000;background:#fbf8efee;display:grid;place-items:center;padding:20px;direction:rtl';
  d.innerHTML='<div style="max-width:460px;background:#fff;border:2px solid #e2e7d9;border-radius:22px;box-shadow:0 4px 0 #e2e7d9;padding:26px;text-align:center;font:17px/1.9 inherit;color:#29392b"><h2 id="bustan-locked-t" style="margin:0 0 8px;color:#3e5729"></h2><p style="margin:0 0 18px"></p><a style="display:inline-flex;align-items:center;min-height:48px;padding:10px 24px;border-radius:16px;background:#1f9d55;color:#fff;font-weight:700;text-decoration:none;box-shadow:0 4px 0 #13693a"></a><p style="margin:16px 0 0"><a style="color:#3e5729"></a></p></div>';
  const other=ent==='grade'||ent==='none',game=!other&&access.kind==='game';
  d.querySelector('h2').textContent=other?(ent==='grade'?'هذه المادة ليست من صف الطالب':'هذا الملف ليس من أبناء الحساب'):FM?'البستان مجاني حتى '+FM.until_ar:access.kind==='expired'?'انتهت الفترة التجريبية':'هذه المادة غير مشمولة باشتراكك';
  d.querySelector('p').textContent=other?'يحدّد الأهل صف كل طالب من صفحة الحساب، ويتعلّم الطالب مواد صفه فقط.':(FM?'اضغط «اشترك مجانًا لمدة شهر» لتفعيل جميع مواد الصف فورًا، دون أي دفع.':'تقدّم طفلك محفوظ ولن يضيع. اشترك في هذه المادة لمتابعة الدروس، والدفع عبر واتساب.');
  const [go,back]=d.querySelectorAll('a');go.textContent=other?'إدارة الأبناء':(FM?'اشترك مجانًا لمدة شهر':'اشترك');go.href=other?new URL('/account',root).href:urls.subscribe;back.textContent='العودة إلى البداية';back.href=new URL('login.html',root).href;
  if(game){d.querySelector('h2').textContent='حسابك للعبة «قريتي» بس';d.querySelector('p').textContent='دروس بستان الكاملة بتنفتح لما تبدأوا التجربة المجانية من صفحة الحساب. تمرين طفلك باللعبة محفوظ.';go.textContent='رجوع لقريتي';go.href=new URL('qaryati/',root).href;back.textContent='ابدأوا تجربة بستان';back.href=new URL('/account',root).href}
  document.body.append(d);go.focus()};
 document.body?show():addEventListener('DOMContentLoaded',show);
}

// ---- شريط معاينة المشرف: الملف المؤقت لا يُحفظ تقدّمه، ورابط لمادة أخرى ----
function previewBar(){const P=window.PROFILES,me=P&&P.current&&P.current();if(!me||me.id!=='padmin')return;
 const show=()=>{if(document.getElementById('bustan-preview'))return;const b=document.createElement('div');b.id='bustan-preview';b.setAttribute('role','note');
  b.style.cssText='position:relative;z-index:9998;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;background:#1f3524;color:#fff;padding:7px 12px;font:600 14px/1.6 inherit;direction:rtl';
  b.innerHTML='<span>معاينة المشرف: لا يُحفظ التقدّم</span><a style="color:#ffe48a;font-weight:700"></a>';
  const a=b.querySelector('a');a.textContent='مادة أخرى';a.href=new URL('login.html?switch=1',root).href;document.body.prepend(b)};
 document.body?show():addEventListener('DOMContentLoaded',show);
}

// ---- شريط الفترة التجريبية (صفحات الدروس فقط) ----
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
function daysText(n){if(n===1)return 'يوم واحد';if(n===2)return 'يومان';const m=n%100;return AR(n)+(m>=3&&m<=10?' أيام':m<=2?' يوم':' يومًا')}
function trialDays(a){if(!a||a.kind!=='trial')return 0;const t=Date.parse(a.ends_at);if(isFinite(t)){const ms=t-Date.now();return ms>0?Math.max(1,Math.ceil(ms/864e5)):0}return a.days_left>0?a.days_left:0}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
function trialBanner(access){
 const n=trialDays(access),old=document.getElementById('bustan-trial');if(old&&!n)old.remove();
 if(!subject||!n||get(K.trialDismiss)===today())return;
 const show=()=>{let b=document.getElementById('bustan-trial');if(!b){b=document.createElement('div');b.id='bustan-trial';b.setAttribute('role','note');
  b.style.cssText='position:relative;z-index:9998;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;background:#eef7e4;border-bottom:2px solid #cfe3b8;color:#3e5729;padding:8px 52px 8px 12px;font:700 15px/1.6 inherit;direction:rtl';
  b.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style="flex:none"><path d="M12 21c0-6 0-9 0-11" stroke="#1f9d55" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M12 12C12 7 8.5 4.5 4 5c0 5 3.5 7.5 8 7zM12 10c0-4 3-6.5 8-6.5 0 4.5-3 7-8 6.5z" fill="#58cc02"/></svg><span></span><a style="display:inline-flex;align-items:center;min-height:36px;padding:4px 16px;border-radius:12px;background:#1f9d55;color:#fff;text-decoration:none;box-shadow:0 3px 0 #13693a">اشترك</a><button type="button" aria-label="إخفاء اليوم" style="position:absolute;inset-inline-start:6px;top:50%;transform:translateY(-50%);width:44px;height:44px;border:0;background:none;color:inherit;cursor:pointer;display:grid;place-items:center"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>';
  b.querySelector('a').href=new URL('/account/subscribe',root).href;
  b.querySelector('button').onclick=()=>{set(K.trialDismiss,today());b.remove()};document.body.prepend(b)}
  b.querySelector('span').textContent=FM?'بستان التعلّم مجاني بالكامل حتى '+FM.until_ar:'تجربة مجانية: باقٍ لك '+daysText(n);if(FM)b.querySelector('a').textContent='حسابي'};
 document.body?show():addEventListener('DOMContentLoaded',show);
}

// ---- الدخول إلزامي قبل أي درس ----
// صفحة مادة دون حساب مسجَّل: تحويل إلى دخول/تسجيل الأهل ثم العودة إلى الصفحة نفسها.
// من سجّل الدخول من قبل على هذا الجهاز (bustan_account) يتابع دون إنترنت أو مع اتصال ضعيف؛ لا نُقفل إلا حين يؤكد الخادم أن الجلسة انتهت.
const loginUrl=()=>new URL('/account/login',root).href+'?return='+encodeURIComponent(location.href);
// ---- جهازان لكل حساب: الدخول من جهاز ثالث يغلق الجلسة على أقدم جهاز ----
const KICK='bustan_kicked',KICK_ACK='bustan_kick_ack',KICK_MSG='تم تسجيل الدخول إلى هذا الحساب من جهاز آخر، لذلك أُغلقت الجلسة هنا.';
function kicked(msg){
 set(K.account,null);set(K.access,null);set(K.roster,null);set(KICK,'1');// التقدّم المحلي يبقى محفوظًا؛ يُفتح بعد الدخول من جديد
 // أغلق المستخدم الإشعار سابقًا: يتابع كزائر غير مسجَّل (الدروس تبقى مقفلة) دون إعادة إظهاره
 if(get(KICK_ACK)){set(KICK,null);if(subject){requireLogin();return}try{dispatchEvent(new CustomEvent('bustan-roster'))}catch(e){}return}
 const show=()=>{reveal();const app=document.querySelector('#app,#main');if(app)app.inert=true;if(document.getElementById('bustan-kicked'))return;
  const d=document.createElement('div');d.id='bustan-kicked';d.setAttribute('role','alertdialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','bustan-kicked-t');d.setAttribute('aria-describedby','bustan-kicked-p');
  d.style.cssText='position:fixed;inset:0;z-index:10003;background:#fbf8efee;display:grid;place-items:center;padding:20px;direction:rtl;font-family:Cairo,Tahoma,sans-serif';
  d.innerHTML='<div style="width:100%;max-width:440px;background:#fff;border:2px solid #e2e7d9;border-radius:24px;box-shadow:0 5px 0 #e2e7d9;padding:28px 22px;text-align:center;color:#29392b;position:relative" data-box><button type="button" data-x aria-label="إغلاق" style="position:absolute;top:8px;inset-inline-start:8px;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:14px;background:#f2f5ec;color:#3e5729;font:700 26px/1 sans-serif;cursor:pointer">×</button><span style="display:inline-grid;place-items:center;width:64px;height:64px;border-radius:20px;background:#eaf1df;color:#4e6635;margin-bottom:10px"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M11 18.5h2"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/></svg></span><h2 id="bustan-kicked-t" style="margin:0 0 8px;font:800 23px/1.45 Baloo,Cairo,sans-serif;color:#3e5729">أُغلقت الجلسة على هذا الجهاز</h2><p id="bustan-kicked-p" style="margin:0 0 20px;font-size:17px;line-height:1.9"></p><a style="display:flex;align-items:center;justify-content:center;min-height:52px;padding:10px 24px;border-radius:16px;background:#6c854c;color:#fff;font:800 18px/1.4 Baloo,Cairo,sans-serif;text-decoration:none;box-shadow:0 4px 0 #4e6635">تسجيل الدخول مرة أخرى</a><p style="margin:14px 0 0;font-size:14px;color:#7b8479;line-height:1.8">تقدّم الطلاب محفوظ. يبقى الحساب مفتوحًا على جهازين في الوقت نفسه، والنجوم محفوظة في الحساب.</p></div>';
  d.querySelector('#bustan-kicked-p').textContent=msg||KICK_MSG;
  d.querySelector('a').href=entryPage?new URL('/account/login',root).href+'?return='+encodeURIComponent(new URL('login.html?sync=1',root).href):loginUrl();
  // إغلاق: الجهاز يعود زائرًا غير مسجَّل (نوقف وضع المزامنة) فتظهر الصفحة الرئيسية للزوّار، والدروس تبقى مقفلة
  const close=()=>{set(KICK,null);set(KICK_ACK,'1');set(K.on,null);removeEventListener('keydown',esc);d.remove();location.replace(new URL('./',root).href)};
  const esc=e=>{if(e.key==='Escape')close()};addEventListener('keydown',esc);
  d.querySelector('[data-x]').addEventListener('click',close);d.addEventListener('click',e=>{if(!e.target.closest('[data-box]'))close()});
  document.body.append(d);d.querySelector('a').focus()};
 document.body?show():addEventListener('DOMContentLoaded',show);
 try{dispatchEvent(new CustomEvent('bustan-roster'))}catch(e){}
}
// فحص دوري (كل دقيقة والصفحة مفتوحة، وعند العودة إليها): الجهاز الذي أُغلقت جلسته يُقفل عند أول اتصال.
let watching=false;
function watch(){if(watching)return;watching=true;
 const check=()=>{if(!navigator.onLine||document.visibilityState==='hidden'||document.getElementById('bustan-kicked'))return;
  api('session',{timeout:15000}).then(s=>{if(s.authenticated)return;if(s.revoked)kicked(s.message);else if(subject)requireLogin()}).catch(()=>{})};
 setInterval(check,60000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});addEventListener('online',check)}

// ---- وضع الضيف: أول درسين في كل مادة دون حساب، والتقدّم محفوظ على الجهاز ----
const GUEST='bustan_guest',GL='bustan_guest_lessons',GSEEN='bustan_guest_star_prompt';
// مسارات الدروس: محرّك الصفوف ٤ و٥ و٧ وعلوم السادس يفتح الدرس بـ #/u/ID (في إنجليزي السادس #/u/ صفحة وحدة لا درس، فلا تُحسب هناك).
const LESSON_RE=subject==='g6-english'?/^#\/(?:l|lesson|les|s|b|f|p)\/([^/?#]+)/:/^#\/(?:l|lesson|les|s|b|f|p|u)\/([^/?#]+)/,GUEST_FREE=2,GUEST_XP_CAP=40;
const regUrl=()=>new URL('/account/register',root).href+'?return='+encodeURIComponent(location.href);
function guestStars(){if(!subject)return 0;const [gc,sc]=subject.split('-');let n=0;
 for(let i=0;i<LS.length;i++){const k=LS.key(i);if(!k||/^bustan_p_/.test(k))continue;
  if(k===`bustan_${gc}_${sc}_v1`||(subject==='g8-math'&&k==='abboud_math_v1')){try{const v=JSON.parse(LS.getItem(k));if(v&&typeof v==='object')n+=(+v.stars||0)+(+v.xp||0)+(+v.points||0)}catch(e){}}}
 return n}
function guestBox(id,html,wall){if(document.getElementById(id))return;const d=document.createElement('div');d.id=id;d.setAttribute('role',wall?'alertdialog':'status');
 d.style.cssText=wall?'position:fixed;inset:0;z-index:10002;background:rgba(251,248,239,.97);display:grid;place-items:center;padding:20px;direction:rtl':'position:fixed;inset-inline:12px;bottom:14px;z-index:10002;direction:rtl;display:flex;justify-content:center';
 d.innerHTML='<div data-box style="position:relative;max-width:460px;background:#fff;border:2px solid #e2e7d9;border-radius:22px;padding:20px 22px;text-align:center;font:17px/1.8 inherit;color:#29392b;box-shadow:0 5px 0 #e2e7d9">'+(wall?'<button type="button" data-x aria-label="إغلاق" style="position:absolute;top:8px;inset-inline-start:8px;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:14px;background:#f2f5ec;color:#3e5729;font:700 26px/1 sans-serif;cursor:pointer">×</button>':'')+html+'</div>';
 const app=wall&&document.querySelector('#app');if(app)app.inert=true;(document.body||document.documentElement).append(d);
 if(wall){
  // إغلاق جدار الضيف: زر × وEscape والنقر خارج الصندوق وزر الرجوع، فلا يُحبس المستخدم.
  // الإغلاق لا يفتح الدرس: من صفحة درس مقفل يعود إلى الرئيسية، وكل محاولة جديدة تُظهر الجدار من جديد
  // (والمواد بلا روابط دروس يعود فيها الجدار عند الفحص التالي ما دام حدّ النقاط متجاوَزًا).
  const openedAt=location.hash;
  const esc=e=>{if(e.key==='Escape')close()};
  const onHash=()=>{if(location.hash!==openedAt)close()};
  const close=()=>{if(!document.getElementById(id))return;removeEventListener('keydown',esc);removeEventListener('hashchange',onHash);if(app){app.inert=false;try{app.focus({preventScroll:true})}catch(e){}}d.remove();try{if(location.hash===openedAt&&LESSON_RE.test(location.hash||''))location.hash='#/home'}catch(e){}};
  addEventListener('keydown',esc);addEventListener('hashchange',onHash);
  const x=d.querySelector('[data-x]');if(x){x.addEventListener('click',close);x.focus()}
  d.addEventListener('click',e=>{if(!e.target.closest('[data-box]'))close()});
 }
 return d}
const btn=(href,t,main)=>`<a href="${href}" style="display:inline-block;margin:6px 4px 0;padding:10px 18px;border-radius:14px;font-weight:800;text-decoration:none;${main?'background:#2f8f46;color:#fff':'background:#eef3e6;color:#29392b'}">${t}</a>`;
function guestWall(){guestBox('bustan-guest-wall','<h2 style="margin:0 0 6px;font-size:22px">أحسنت! جرّبت الدرسين المجانيين</h2><p style="margin:0 0 10px">أنشئ حسابًا مجانيًا لتكمل كل الدروس وتحفظ نجومك، دون بطاقة دفع.</p>'+btn(regUrl(),'سجّل مجانًا',1)+btn(loginUrl(),'عندي حساب'),true)}
function guestMode(){
 set(GUEST,'1');reveal();
 try{if(subject&&!LS.getItem('bustan_guest_note')){const n=guestBox('bustan-guest-note','<p style="margin:0 0 6px">أنت تتصفّح كضيف: درسان مجانيان في كل مادة، والتقدّم محفوظ على هذا الجهاز فقط.</p>'+btn(regUrl(),'أنشئ حسابًا مجانيًا لحفظه',1)+'<button type="button" id="bgn-x" style="margin:6px 4px 0;min-height:44px;padding:10px 18px;border-radius:14px;border:0;background:#eef3e6;color:#29392b;font-weight:800;font-size:15px;font-family:inherit">حسنًا</button>');if(n){n.style.bottom='calc(84px + env(safe-area-inset-bottom,0px))';try{const h=n.offsetHeight||110;document.body.style.paddingBottom=(84+h+16)+'px'}catch(e){}}const x=n&&n.querySelector('#bgn-x');if(x)x.onclick=()=>{LS.setItem('bustan_guest_note','1');try{document.body.style.paddingBottom=''}catch(e){}n.remove()}}}catch(e){}
 const rec=J(GL,{}),mine=Array.isArray(rec[subject])?rec[subject]:(rec[subject]=[]);const base=J(GL+'_xp0',{});
 if(base[subject]==null){base[subject]=guestStars();set(GL+'_xp0',JSON.stringify(base))}
 const check=()=>{const m=(location.hash||'').match(LESSON_RE);
  if(m){const id=m[1];if(!mine.includes(id)){if(mine.length>=GUEST_FREE){guestWall();return}mine.push(id);rec[subject]=mine;set(GL,JSON.stringify(rec))}}
  const st=guestStars();
  if(st>0&&!get(GSEEN)){set(GSEEN,'1');const d=guestBox('bustan-guest-star','<b>نجمة رائعة! ⭐</b> '+btn(regUrl(),'سجّل عشان تحفظ نجومك',1),false);if(d)setTimeout(()=>d.remove(),15000)}
  if(!mine.length&&st-base[subject]>=GUEST_XP_CAP)guestWall();// مادة بلا روابط دروس: حدّ تقريبي يعادل درسين
 };
 check();addEventListener('hashchange',check);setInterval(check,3000);
}
function reveal(){try{delete document.documentElement.dataset.gate}catch(e){}}
function requireLogin(){set(K.account,null);set(K.access,null);set(K.roster,null);location.replace(loginUrl())}
function offlineNotice(){
 const show=()=>{if(document.getElementById('bustan-signin'))return;reveal();const app=document.querySelector('#app');if(app)app.inert=true;
  const d=document.createElement('div');d.id='bustan-signin';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.style.cssText='position:fixed;inset:0;z-index:10000;background:#fbf8ef;display:grid;place-items:center;padding:20px;direction:rtl';
  d.innerHTML='<div style="max-width:460px;background:#fff;border:2px solid #e2e7d9;border-radius:22px;padding:26px;text-align:center;font:17px/1.9 inherit;color:#29392b"><h2 style="margin:0 0 8px;color:#3e5729">سجّل الدخول أولًا</h2><p style="margin:0 0 18px">يلزم الاتصال بالإنترنت مرة واحدة لتسجيل الدخول بحساب العائلة. بعدها تعمل الدروس على هذا الجهاز حتى دون إنترنت.</p><a style="display:inline-flex;align-items:center;min-height:48px;padding:10px 24px;border-radius:16px;background:#1f9d55;color:#fff;font-weight:700;text-decoration:none">تسجيل الدخول</a></div>';
  d.querySelector('a').href=loginUrl();document.body.append(d)};
 document.body?show():addEventListener('DOMContentLoaded',show);
 addEventListener('online',()=>location.reload(),{once:true});
}
// وضع الصيانة من لوحة الإدارة: يُعرض بدل الصفحة لغير المشرفين (الخادم لا يرسله للمشرفين).
function maintenance(site){
 const m=site&&site.maintenance;if(!m)return false;
 const show=()=>{if(document.getElementById('bustan-maint'))return;reveal();const app=document.querySelector('#app');if(app)app.inert=true;
  const d=document.createElement('div');d.id='bustan-maint';d.setAttribute('role','alertdialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','bustan-maint-t');
  d.style.cssText='position:fixed;inset:0;z-index:10001;background:#fbf8ef;display:grid;place-items:center;padding:20px;direction:rtl';
  d.innerHTML='<div style="max-width:480px;background:#fff;border:2px solid #e2e7d9;border-radius:22px;padding:26px;text-align:center;font:17px/1.9 inherit;color:#29392b;box-shadow:0 5px 0 #e2e7d9"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#6f9e23" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 005 5L21 13l-8 8-3-3 8-8-1.3-1.3a4 4 0 01-5-5l2.5 2.5 2-2z"/><path d="M3 21l6-6"/></svg><h2 id="bustan-maint-t" style="margin:6px 0 8px;color:#3e5729">البستان في صيانة مؤقتة</h2><p style="margin:0;white-space:pre-line"></p></div>';
  d.querySelector('p').textContent=m.message||'';document.body.append(d)};
 document.body?show():addEventListener('DOMContentLoaded',show);return true}
function remember(s){set(KICK,null);set(KICK_ACK,null);set(K.account,JSON.stringify({email:s.user.email,name:s.user.name,t:Date.now()}));set(K.on,'1')}
async function lessonGate(){
 const had=J(K.account,null);
 if(had)reveal();// جهاز سبق تسجيل الدخول عليه: الدرس يفتح فورًا ونتحقق في الخلفية
 if(!navigator.onLine){if(!had)guestMode();else{const c=J(K.access,null);if(c){gate(c,{subscribe:new URL('/account/subscribe',root).href});trialBanner(c)}}return false}
 try{session=await api('session',{timeout:had?15000:10000})}
 catch(e){if(had){const c=J(K.access,null);if(c){gate(c,{subscribe:new URL('/account/subscribe',root).href});trialBanner(c)}}else guestMode();return false}// شبكة ضعيفة أو خطأ خادم: لا إقفال لمن سجّل سابقًا
 csrf=session.csrf||'';banner(session.site);
 if(maintenance(session.site))return false;
 if(!session.authenticated){if(session.revoked||get(KICK))kicked(session.message);else if(had)requireLogin();else guestMode();return false}
 remember(session);set(K.access,JSON.stringify(session.access));reveal();gate(session.access,session.urls);trialBanner(session.access);watch();return true;
}

// ---- المزامنة ----
// كتابة ما رجع من الخادم. الطفل قد يحلّ سؤالًا أثناء انتظار الردّ: مفتاح لم يعد كما قُرئ قبل الطلب (seen) لا يُكتب فوقه،
// ويبقى معلّقًا فيُرفع في الجولة التالية ويدمجه الخادم. تعيد أسماء المفاتيح التي تُركت.
async function pullInto(P,p,items,seen){const opt={sync:true,expect:{[p.id]:seen}};await P.restore({app:'bustan-backup-v1',profiles:[p],data:{[p.id]:items}},opt);return new Set((opt.skipped||[]).map(x=>x.slice(p.id.length+1)))}
async function sync(){
 if(!enabled()||!web||!window.PROFILES||!navigator.onLine)return;
 const P=window.PROFILES;await P.ready;
 if(!session||!session.authenticated)return;
 let st=J(K.state,{});if(st.user!==session.user.email)st={user:session.user.email,map:{},base:{}};// عائلة أخرى على الجهاز نفسه: ربط جديد
 const save=()=>set(K.state,JSON.stringify(st));
 const servers=new Map(session.students.map(s=>[s.id,s]));
 let backup=P.backup();const local=backup.profiles;
 // ١) ملف محلي يعرفه الخادم (local_id) يُربط بطالبه ويُستورد تقدّمه. الملفات الأخرى لا تُرفع.
 for(const p of local){
  if(st.map[p.id]&&servers.has(st.map[p.id]))continue;
  const data=backup.data[p.id]||{};
  // لا يُنشأ طالب من الجهاز: يضيف الأهل أبناءه من صفحة الحساب. يُربط الملف المحلي فقط إن كان الخادم يعرفه.
  const s=session.students.find(x=>x.local_id===p.id);if(!s)continue;
  st.map[p.id]=s.id;st.base[p.id]={};
  const items={},now=Date.now();Object.entries(data).forEach(([k,v])=>{if(typeof v==='string'&&bytes(v)<=MAX_VALUE)items[k]={value:v,updated:now}});
  let res;try{res=await putAll('students/'+s.id+'/import','POST',items)}catch(e){if(e.message==='auth')throw e;continue}// يُعاد في الجولة التالية
  // الخادم دمج نسخة الجهاز مع نسخة الحساب: نأخذ المدمجة فورًا، فلا تُرفع النسخة المحلية القديمة (ومعها epoch قديم) مرة أخرى.
  const got={},refusedI=(res&&res.rejected)||[];
  Object.keys(items).forEach(k=>{const v=res&&res.items&&res.items[k];if(!v||typeof v.value!=='string'||refusedI.includes(k)||k==='bustan_grade')return;
   if(v.value===items[k].value)st.base[p.id][k]=fnv(v.value);else got[k]=v.value});
  if(Object.keys(got).length){try{const kept=await pullInto(P,p,got,data);Object.entries(got).forEach(([k,v])=>{if(!kept.has(k))st.base[p.id][k]=fnv(v)})}catch(e){}}
  save();
 }
 // ٢) قائمة الطلاب على هذا الجهاز تُستبدل بقائمة الخادم (لا دمج): كل طالب سجّله الأهل يصير له ملف هنا،
 //    والملفات المحلية غير المرتبطة بأي طالب لا تُحذف أبدًا: يبقى تقدّمها محفوظًا على الجهاز، وتُسجَّل في حالة المزامنة (st.unlinked)
 //    ليربطها الأهل لاحقًا بطالب من صفحة الحساب، ولا تُرفع إلى الخادم قبل ربطها.
 for(const [lid,sid] of Object.entries(st.map))if(!servers.has(sid)){delete st.map[lid];delete st.base[lid];if(st.rej)delete st.rej[lid]}
 const gData=entryPage&&get(GUEST)==='1'?guestProgress(P):null;let gUsed=false;
 if(entryPage){
  const bySid=new Map(Object.entries(st.map).map(([l,s])=>[s,l]));
  for(const s of servers.values()){
   let id=bySid.get(s.id);const have=id&&P.find(id);
   const data={};
   if(!have){
    try{const r=await api('students/'+s.id+'/progress');Object.entries(r.items||{}).forEach(([k,v])=>{if(typeof v.value==='string')data[k]=v.value})}catch(e){if(e.message==='auth')throw e}// يُنشأ الملف حتى لو تعذّر سحب التقدّم؛ يُسحب في الجولة التالية
    id=s.local_id&&/^p\w+$/.test(s.local_id)&&!P.find(s.local_id)?s.local_id:'ps'+s.id;
   }
   const gKeys=[];if(!have&&gData&&!gUsed){gUsed=true;Object.entries(gData).forEach(([k,v])=>{if(data[k]==null){data[k]=v;gKeys.push(k)}})}
   if(s.grade)data.bustan_grade=String(s.grade);
   const cur=P.find(id)||{},pin=s.pin&&s.pin.set?{pin:'srv:'+s.pin.v,salt:null}:{pin:cur.pin||null,salt:cur.salt||null};// الرقم السري الذي حدّده الأهل هو المرجع، ويُتحقّق منه في الخادم فقط (لا يصل الـhash إلى المتصفح)// الرقم السري الذي حدّده الأهل هو المرجع
   if(!have||cur.name!==s.name||cur.pin!==pin.pin||(s.grade&&String(P.dataOf(id,'bustan_grade'))!==data.bustan_grade))
    await P.restore({app:'bustan-backup-v1',profiles:[{id,name:s.name,avatar:s.avatar||cur.avatar||P.AVATARS[(s.id||1)%P.AVATARS.length],created:cur.created,...pin}],data:{[id]:data}});
   if(!have){st.map[id]=s.id;st.base[id]={};Object.entries(data).forEach(([k,v])=>{if(!gKeys.includes(k))st.base[id][k]=fnv(v)})}// مفاتيح الضيف تُرفع للخادم في الخطوة ٣
   save();
  }
 }
 const roster=Object.entries(st.map).map(([local,sid])=>{const s=servers.get(sid);return {sid,local,name:s.name,grade:s.grade||null,gender:s.gender==='b'||s.gender==='g'?s.gender:null,grade_name:s.grade_name||null,streak:+s.streak||0,streak_best:+s.streak_best||0,subjects:Array.isArray(s.subjects)?s.subjects.map(x=>x.name):null}});
 set(K.roster,JSON.stringify({email:session.user.email,access:session.access,students:roster,pin_on:session.pin_required===true,t:Date.now()}));save();
 if(gUsed){set(GUEST,null);set(GL,null);set(GL+'_xp0',null);set(GSEEN,null)}
 if(entryPage){st.unlinked=P.list().filter(p=>!st.map[p.id]&&p.id!=='pguest'&&Object.keys((backup.data||{})[p.id]||{}).length).map(p=>({id:p.id,name:p.name}));save()}
 try{if(typeof CustomEvent==='function')dispatchEvent(new CustomEvent('bustan-roster'))}catch(e){}
 // ٣) رفع ما تغيّر محليًا، وسحب ما تغيّر على الخادم (السحب في صفحات الدخول فقط).
 backup=P.backup();
 for(const [lid,sid] of Object.entries(st.map)){
  const p=P.find(lid);if(!p){delete st.map[lid];delete st.base[lid];if(st.rej)delete st.rej[lid];save();continue}
  const data=backup.data[lid]||{},base=st.base[lid]||(st.base[lid]={}),items={},now=Date.now();
  // وقت التغيير الحقيقي لكل مفتاح (أول مرة لاحظنا القيمة الجديدة)، لا وقت الرفع: جهاز كان بلا إنترنت لا يغلب تقدّمًا أحدث منه.
  const chg=(st.chg||(st.chg={}))[lid]||(st.chg[lid]={});
  // مفتاح رفضه الخادم (اشتراك لا يشمل المادة) لا يُعدّ مُزامَنًا: يبقى معلّقًا هنا، ولا يُعاد إرساله في كل جولة،
  // بل حين يتغيّر الاشتراك أو بعد ساعة، أو إن تغيّرت قيمته.
  const rej=(st.rej||(st.rej={}))[lid]||(st.rej[lid]={}),sig=JSON.stringify(session.access||null);
  const pending=k=>typeof data[k]==='string'&&base[k]!==fnv(data[k]);
  Object.entries(data).forEach(([k,v])=>{if(k!=='bustan_grade'&&typeof v==='string'&&base[k]!==fnv(v)){const h=fnv(v);if(!chg[k]||chg[k][0]!==h)chg[k]=[h,now];
   const r=rej[k];if(r&&r[0]===h&&r[1]===sig&&now-r[2]<3600000)return;
   if(bytes(v)>MAX_VALUE){rej[k]=[h,sig,now];return}// أكبر من حدّ الخادم: يبقى معلّقًا هنا (لا يُرفع ولا يُسحب فوقه)
   items[k]={value:v,updated:chg[k][1]}}});
  // السحب في كل الصفحات (صفحات المواد أيضًا، كل دقيقة على الأكثر) حتى يظهر تقدّم الجهاز الآخر
  const pullDue=entryPage||!st.pt||!st.pt[lid]||now-st.pt[lid]>60000;
  const res=Object.keys(items).length?await putAll('students/'+sid+'/progress','PUT',items):(pullDue?await api('students/'+sid+'/progress'):null);
  if(res)(st.pt||(st.pt={}))[lid]=now;
  if(!res)continue;
  const pull={},refused=res.rejected||[];
  // مفتاح أُرسل ولم يُرفض ولم يرجع في الردّ: لم يحفظه الخادم (خادم أقدم لا يعرف المفتاح). نعامله كالمرفوض، فلا يُرسل كل ٢٠ ثانية.
  Object.keys(items).forEach(k=>{if(!refused.includes(k)&&!(res.items&&res.items[k]))refused.push(k)});
  // رفضه الخادم (صف آخر أو مادة غير مشمولة): يبقى محليًا ومعلّقًا (لا يُعلَّم مُزامَنًا) ويُعاد حين يعود الاشتراك.
  refused.forEach(k=>{if(items[k])rej[k]=[fnv(items[k].value),sig,now]});
  Object.entries(res.items||{}).forEach(([k,v])=>{if(typeof v.value!=='string'||k==='bustan_grade')return;
   const sent=items[k]&&!refused.includes(k);
   if(sent&&items[k].value===v.value){base[k]=fnv(v.value);delete chg[k];delete rej[k];return}
   // الخادم دمج تقدّم الجهازين: نأخذ النسخة المدمجة. أو قيمة أحدث من جهاز آخر، بشرط ألّا يكون هنا تقدّم لم يُرسَل بعد.
   if(data[k]!==v.value&&(sent||(!pending(k)&&(v.updated||0)>=(chg[k]?chg[k][1]:0)))){pull[k]=v.value;delete rej[k]}});
  if(Object.keys(pull).length){const kept=await pullInto(P,p,pull,data);Object.entries(pull).forEach(([k,v])=>{if(kept.has(k))return;delete chg[k];base[k]=fnv(v)})}
  save();
 }
}
// تقدّم الضيف ينتقل إلى الطالب الجديد عند التسجيل، ومعه سجلّ المتعلّم (سلسلته ونجومه؛ خانات أجهزته تبقى صالحة).
function guestProgress(P){const out={},re=/^(?:bustan_g\d+_[a-z]+_v\d+|abboud_math_v1|bustan_report_v1|bustan_journal_v1)$/;const d=(P.backup().data||{}).pguest;
 if(d){Object.entries(d).forEach(([k,v])=>{if(re.test(k)&&typeof v==='string'&&v!=='null')out[k]=v})}
 else for(let i=0;i<LS.length;i++){const k=LS.key(i);if(k&&re.test(k)){const v=LS.getItem(k);if(v&&v!=='null')out[k]=v}}return Object.keys(out).length?out:null}
function run(){if(busy)return busy;busy=sync().catch(e=>{if(window.console)console.warn('bustan sync:',e&&e.message)}).finally(()=>{busy=null});return busy}

async function start(){
 if(!web)return;
 if(subject){if(!await lessonGate())return;badge();await run();setInterval(run,20000);addEventListener('online',run);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')run()});return}
 if(!enabled()){try{const s=await (await fetch(API+'site',{credentials:'same-origin'})).json();banner(s);maintenance(s)}catch(e){}badge();return}
 try{session=await api('session');csrf=session.csrf||'';banner(session.site);if(maintenance(session.site)){badge();return}
  if(session.authenticated){remember(session);set(K.access,JSON.stringify(session.access));gate(session.access,session.urls);watch()}
  else if(session.revoked||get(KICK)){kicked(session.message);badge();return}
  else{set(K.account,null);set(K.roster,null);set(K.access,null);try{dispatchEvent(new CustomEvent('bustan-roster'))}catch(e){}}// لا حساب مرتبط: صفحة الدخول تحوّل إلى تسجيل الدخول
 }catch(e){const cached=J(K.access,null);if(cached)gate(cached,{subscribe:new URL('/account/subscribe',root).href})}// دون إنترنت: آخر حالة معروفة
 badge();
 if(!session||!session.authenticated)return;
 await run();
 setInterval(run,20000);
 addEventListener('online',run);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')run()});
}
// رقم سري اختاره الطفل على هذا الجهاز: يُحفظ في الحساب ليعمل على أي جهاز (لا يستبدل رقمًا حدّده الأهل).
async function pushPin(localId,plain){try{const P=window.PROFILES;if(!P)return false;const p=P.find(localId),st=P.accountStudent(localId);if(!p||!st||!st.sid)return false;
 if(plain&&/^\d{4}$/.test(plain)){if(!csrf){session=await api('session',{timeout:10000});csrf=session.csrf||''}const r=await api('students/'+st.sid+'/pin',{body:{pin:plain},timeout:10000});return !!(r&&r.saved)}
 if(!p.pin||!/^sha256:/.test(p.pin))return false;
 if(!csrf){session=await api('session',{timeout:10000});csrf=session.csrf||''}
 const r=await api('students/'+st.sid+'/pin',{body:{salt:p.salt,hash:p.pin},timeout:10000});return !!(r&&r.saved)}catch(e){return false}}
// سؤال الإحماء: أول زيارة لكل مادة (الصفحة الرئيسية للمادة فقط) — سؤال سهل من محتوى الصف نفسه، يمكن تخطّيه، نافذة حوارية بإمكانية وصول كاملة
var WARM_Q={
 1:{math:['كم يساوي ٢ + ١ ؟',['٣','٥','٩'],0],arabic:['أيّ كلمة تبدأ بحرف الباء؟',['قمر','بيت','شمس'],1],english:['What colour is the sun?',['yellow','blue','green'],0],life:['بماذا نغسل أيدينا؟',['بالماء والصابون','بالرمل','بالحبر'],0]},
 2:{math:['كم يساوي ١٠ + ٥ ؟',['١٥','٥','١٠٥'],0],arabic:['ما جمع كلمة «كتاب»؟',['كُتُب','كاتب','مكتبة'],0],english:['Which one is an animal?',['cat','book','pen'],0],life:['أيّ هذه من وسائل النقل؟',['الحافلة','التفاحة','القلم'],0]},
 3:{math:['ما قيمة الرقم ٤ في العدد ٤٢٥؟',['٤٠٠','٤٠','٤'],0],arabic:['ما ضدّ كلمة «طويل»؟',['قصير','كبير','سريع'],0],english:['How many days are in a week?',['seven','three','ten'],0],science:['أيّ جزء من النبات يمتصّ الماء من التربة؟',['الجذر','الزهرة','الثمرة'],0]},
 4:{math:['أيّ عدد أكبر؟',['٩٠٠٠٠','٩٠٠٠','٩٠٠'],0],arabic:['ما مفرد كلمة «أشجار»؟',['شجرة','شجر','مشجّر'],0],english:['Choose the correct sentence:',['She is my friend.','She are my friend.','She am my friend.'],0],science:['أيّ غذاء يُعدّ من مجموعة الفواكه؟',['التفاح','الخبز','الجبن'],0]},
 5:{math:['أيّ عدد من هذه عدد زوجي؟',['١٤','١٥','١٧'],0],arabic:['ما الفعل في جملة «كتبَ الطالبُ الدرسَ»؟',['كتبَ','الطالبُ','الدرسَ'],0],english:['Choose the past of «play»:',['played','plaid','playing'],0],science:['ما العضو الذي يضخّ الدم في الجسم؟',['القلب','المعدة','الرئة'],0]},
 6:{math:['كم يساوي ٢ + ٣ × ٤ ؟',['١٤','٢٠','٢٤'],0],arabic:['ما نوع كلمة «في»؟',['حرف','فعل','اسم'],0],english:['I went to the beach ___ summer.',['last','next','tomorrow'],0],science:['أيّ ممّا يلي كائن حيّ؟',['شجرة الزيتون','الحجر','الماء'],0]},
 7:{math:['كم يساوي −٣ + ٥ ؟',['٢','−٨','٨'],0],arabic:['ما المبتدأ في جملة «السماءُ صافيةٌ»؟',['السماءُ','صافيةٌ','لا يوجد'],0],english:['Choose the greeting:',['Hello!','Goodbye pen','Table'],0],science:['أيّ ممّا يلي من خصائص الكائنات الحيّة؟',['النمو','الصدأ','الذوبان'],0]},
 8:{math:['أيّ عدد من هذه عدد نسبي؟',['٣ / ٤','√٢','π'],0],arabic:['ما إعراب «الطالبُ» في «نجحَ الطالبُ»؟',['فاعل مرفوع','مفعول به منصوب','مبتدأ مجرور'],0],english:['Choose the correct sentence:',['There are four people in my family.','There is four people in my family.','There am four people in my family.'],0],science:['ما الوحدة الأساسية لبناء الكائن الحي؟',['الخلية','النسيج','العضو'],0]}};
function warmUp(){try{
 const m=location.pathname.match(/\/g(\d)\/([a-z]+)\//);if(!m||document.getElementById('bWarm'))return;if(document.getElementById('bustan-guest-note')||document.getElementById('bustan-guest-wall')){if((warmUp.n=(warmUp.n||0)+1)<60)setTimeout(warmUp,1500);return}
 const h=location.hash||'';if(h&&!/^#\/?(home(\/\d+)?)?$/.test(h))return; // لا يحجب الروابط المباشرة للدروس
 const k='bustan_warm_g'+m[1]+'_'+m[2];if(localStorage.getItem(k))return;
 const G=WARM_Q[m[1]]||WARM_Q[1],q=G[m[2]]||G.math||WARM_Q[1].math;const en=m[2]==='english';
 const prev=document.activeElement;const d=document.createElement('div');d.id='bWarm';d.dir='rtl';
 d.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(15,40,25,.55);display:grid;place-items:center;font-family:Cairo,sans-serif;padding:16px';
 d.innerHTML='<div role="dialog" aria-modal="true" aria-labelledby="bWarmT" aria-describedby="bWarmQ" style="position:relative;background:#fff;color:#1d2b20;border-radius:22px;max-width:360px;width:100%;padding:22px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.25)"><button type="button" id="bWarmX" aria-label="إغلاق سؤال الإحماء" style="position:absolute;top:8px;inset-inline-start:8px;width:48px;height:48px;border:0;border-radius:50%;background:#eef5ef;color:#1d2b20;font:800 24px/1 Cairo,sans-serif;cursor:pointer">×</button><div id="bWarmT" style="font-size:16px;color:#2f6b3a;font-weight:700">سؤال الإحماء</div><div id="bWarmQ" style="font-size:22px;font-weight:800;margin:12px 0 16px"'+(en?' lang="en" dir="auto"':'')+'></div><div id="bWarmO" style="display:grid;gap:10px"></div><div id="bWarmM" role="status" aria-live="polite" style="margin-top:12px;min-height:24px;font-weight:700"></div><button type="button" id="bWarmS" style="margin-top:6px;min-height:48px;padding:8px 18px;border:2px solid #cfe3d3;border-radius:14px;background:#fff;color:#2f6b3a;font:700 17px Cairo,sans-serif;cursor:pointer">تخطَّ إلى الدروس</button></div>';
 d.querySelector('#bWarmQ').textContent=q[0];
 const close=()=>{document.removeEventListener('keydown',key,true);d.remove();try{prev&&prev.focus&&prev.focus()}catch(e){}};
 const skip=()=>{localStorage.setItem(k,'skip');close()};
 const key=e=>{if(!document.getElementById('bWarm'))return;if(e.key==='Escape'){e.preventDefault();skip();return}
  if(e.key==='Tab'){const f=[...d.querySelectorAll('button:not([disabled])')];if(!f.length)return;const a=f[0],z=f[f.length-1];
   if(e.shiftKey&&(document.activeElement===a||!d.contains(document.activeElement))){e.preventDefault();z.focus()}else if(!e.shiftKey&&(document.activeElement===z||!d.contains(document.activeElement))){e.preventDefault();a.focus()}}};
 d.querySelector('#bWarmX').onclick=skip;d.querySelector('#bWarmS').onclick=skip;
 const o=d.querySelector('#bWarmO');q[1].forEach((t,i)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.lang=en?'en':'ar';if(en)b.dir='ltr';
  b.style.cssText='font:700 20px Cairo,sans-serif;min-height:52px;padding:12px;border-radius:14px;border:2px solid #cfe3d3;background:#f3faf4;color:#1d2b20;cursor:pointer';
  b.onclick=()=>{const M=d.querySelector('#bWarmM');if(i!==q[2]){b.style.borderColor='#f59e0b';b.setAttribute('aria-disabled','true');M.textContent='ليست هذه الإجابة. فكّر مرة أخرى وجرّب خيارًا آخر';return}
   b.style.background='#d9f7df';b.style.borderColor='#22c55e';localStorage.setItem(k,String(Date.now()));
   
   M.innerHTML='<svg width="44" height="44" viewBox="0 0 24 24" aria-hidden="true"><path fill="#22c55e" d="M9 16.2l-3.5-3.5L4 14.2l5 5 11-11-1.5-1.5z"/></svg><br>أحسنت! هيّا إلى الدرس';const sb=d.querySelector('#bWarmS');if(sb)sb.hidden=true;setTimeout(close,1600)};o.appendChild(b)});
 // ترتيب عشوائي للخيارات حتى لا تكون الإجابة الأولى دائمًا
 [...o.children].sort(()=>Math.random()-.5).forEach(c=>o.appendChild(c));
 document.addEventListener('keydown',key,true);document.body.appendChild(d);setTimeout(()=>{try{o.firstChild.focus()}catch(e){}},50);
}catch(e){}}
setTimeout(warmUp,900);
// تنبيه مدرسة بستان: طالب مدرسة (سجّل الدخول برقم الصف) يرى شارة «واجباتي/اختبار جديد» في كل الصفحات. لا طلب شبكة لغير طلاب المدارس.
async function schoolBadge(){try{const slug=localStorage.getItem('bustan_school_kid');if(!slug||!/^[a-z0-9-]+$/.test(slug)||/\/(admin-api|account|teacher)(\/|$)/.test(location.pathname)||document.getElementById('bSchool'))return;
 const r=await fetch(new URL('admin-api/s/'+slug+'/me.json',root).href,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;const j=await r.json();
 if(!j.url){localStorage.removeItem('bustan_school_kid');return}if(!j.pending)return;
 const n=x=>String(x).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);const a=document.createElement('a');a.id='bSchool';a.href=j.url;a.dir='rtl';
 a.textContent=(j.soon?'اختبار يُغلق قريبًا':j.new?'اختبار جديد':'واجباتي')+' · '+n(j.pending);a.setAttribute('aria-label','واجباتي: '+n(j.pending)+' مهمّة');
 a.style.cssText='position:fixed;bottom:calc(84px + env(safe-area-inset-bottom));inset-inline-start:12px;z-index:9999;background:'+(j.soon?'#c2410c':'#1d5fa8')+';color:#fff;font:800 15px Cairo,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.25);text-decoration:none';
 document.body.appendChild(a)}catch(e){}}
setTimeout(schoolBadge,1500);
/* قراءة ولمس مريحان للأطفال: حد أدنى ١٤ بكسل للنص و٤٤ بكسل لأهداف اللمس في كل الصفوف. */
function comfort(){try{
 if(!document.getElementById('bustan-comfort')){const st=document.createElement('style');st.id='bustan-comfort';
  st.textContent='.skip-link:focus,.semester-tabs button,.hero-footnote a,a.text-link,.seg button,[role=tablist] button,button.active,summary{min-height:44px}a.text-link,.hero-footnote a{display:inline-flex;align-items:center}summary{display:flex;align-items:center}input[type=search],input[id$=course-search]{min-height:44px}.bc-has-lbl{display:inline-flex!important;align-items:center;gap:4px;width:auto!important;padding-inline:8px!important}.bc-lbl{font-size:14px;font-weight:800;line-height:1;white-space:nowrap}@media(max-width:430px){header.top .top-row{flex-wrap:wrap!important;row-gap:6px!important}header.top .brand{flex:1 0 auto!important;overflow:visible!important}}@media(max-width:600px){.bc-has-lbl{flex-direction:column;gap:2px;padding:3px 6px!important;min-width:44px;height:auto!important;min-height:44px}.bc-lbl{font-size:14px}}';
  document.head.appendChild(st)}
 const LB={'تبديل المستخدم':'الطفل','تبديل الطالب':'الطفل','تغيير الصف أو المادة':'الصف'};
 const labels=()=>{for(const a of document.querySelectorAll('a.switch-mini,a.mini,button.switch-mini,button.mini')){const t=LB[a.getAttribute('aria-label')];if(!t||a.querySelector('.bc-lbl'))continue;const sp=document.createElement('span');sp.className='bc-lbl';sp.setAttribute('aria-hidden','true');sp.textContent=t;a.appendChild(sp);a.classList.add('bc-has-lbl')}};
 let pend=false;const scan=()=>{pend=false;labels();const els=document.body.querySelectorAll('span,b,small,p,i,em,strong,bdi,a,button,label,figcaption,div,li,td,th,h6,footer');
  for(const e of els){if(e.dataset.bc)continue;const own=[].some.call(e.childNodes,n=>n.nodeType===3&&n.textContent.trim());if(!own)continue;
   if(e.closest('svg,.sr-only,.visually-hidden,.g1-sr,[aria-hidden="true"]'))continue;const fs=parseFloat(getComputedStyle(e).fontSize);
   if(fs>0&&fs<14){e.style.setProperty('font-size','14px','important');e.dataset.bc='1'}}};
 const q=()=>{if(pend)return;pend=true;(window.requestIdleCallback||setTimeout)(scan,{timeout:600})};
 q();new MutationObserver(q).observe(document.body,{childList:true,subtree:true});addEventListener('resize',q)}catch(e){}}
setTimeout(comfort,300);
/* تفاعل مبكر في الدروس (الصفوف ٤–٨): بطاقة قصيرة أعلى الدرس تعرض أول تمرين من كتاب الطالب وزرّ التدريب نفسه. لا محتوى جديد. */
function early(){try{const g=+((location.pathname.match(/\/g(\d)\//)||[])[1]||0);if(g<4||g>8)return;
 const run=()=>{if(!/^#\/?(u|lesson|l)\//.test(location.hash))return;if(document.getElementById('bustan-early'))return;
  const go=document.getElementById('go')||[...document.querySelectorAll('a.btn')].find(a=>a.textContent.trim()==='ابدأ التدريب');const h2=document.querySelector('#app h2, main h2');if(!go||!h2)return;
  if(go.getBoundingClientRect().top+scrollY<innerHeight*1.2)return;
  let bq=null;for(const c of document.querySelectorAll('#app .card, main .card')){const b=c.querySelector('b');if(b&&/^تمرين/.test(b.textContent.trim())&&c.querySelector('details')&&c.querySelector('.tag')){bq=c;break}}
  const box=document.createElement('section');box.id='bustan-early';box.className='card';box.setAttribute('aria-label','ابدأ بسؤال');
  box.style.cssText='border:2px solid var(--blue,var(--b,#1d5fa8));border-radius:14px;padding:12px;margin:10px 0;background:var(--blue-bg,var(--bl,#f2f7fd));color:var(--tx,#29392b)';
  box.innerHTML='<b style="display:block;margin-bottom:6px">'+(bq?'ابدأ بسؤال من كتابك':'جاهز؟ ابدأ بأسئلة الدرس')+'</b>';
  if(bq){const cl=bq.cloneNode(true);cl.removeAttribute('id');cl.style.cssText='margin:6px 0;box-shadow:none';box.appendChild(cl)}
  const act=[...document.querySelectorAll('h3')].find(x=>x.textContent.trim()==='نشاط');if(!bq&&act){const j=document.createElement('button');j.type='button';j.className='btn ghost';j.textContent='جرّب نشاط الكتاب';j.style.cssText='min-height:44px;margin:6px 0 0 8px';j.onclick=()=>act.scrollIntoView({behavior:'smooth',block:'start'});box.appendChild(j)}
  const bt=document.createElement('button');bt.type='button';bt.className='btn';bt.textContent='تمرّن على الدرس الآن';bt.style.cssText='min-height:44px;margin-top:6px';bt.onclick=()=>go.click();box.appendChild(bt);
  const nav=h2.nextElementSibling&&h2.nextElementSibling.matches('nav')?h2.nextElementSibling:h2;nav.after(box)};
 let t=0;const q=()=>{clearTimeout(t);t=setTimeout(run,250)};new MutationObserver(q).observe(document.body,{childList:true,subtree:true});addEventListener('hashchange',q);q()}catch(e){}}
setTimeout(early,400);
/* عدّادات الرأس (أيام متتالية، نقاط، قلوب): اسم مقروء ونصّ يظهر عند اللمس. */
function pills(){try{const lab=()=>{for(const p of document.querySelectorAll('header .pill[title]')){const v=p.textContent.trim();const l=p.getAttribute('title')+': '+v;if(p.getAttribute('aria-label')!==l){p.setAttribute('aria-label',l);p.setAttribute('role','img')}if(!p.dataset.tip){p.dataset.tip='1';p.addEventListener('click',()=>{let t=document.getElementById('bustan-tip');if(!t){t=document.createElement('div');t.id='bustan-tip';t.setAttribute('role','status');t.style.cssText='position:fixed;top:64px;inset-inline:0;margin:auto;width:max-content;max-width:90vw;z-index:10003;background:#29392b;color:#fff;font:800 15px Cairo,sans-serif;padding:8px 14px;border-radius:12px';document.body.appendChild(t)}t.textContent=p.getAttribute('aria-label');t.hidden=false;clearTimeout(t._h);t._h=setTimeout(()=>t.hidden=true,2200)})}}};
 lab();let pend=0;new MutationObserver(()=>{if(pend)return;pend=1;setTimeout(()=>{pend=0;lab()},400)}).observe(document.body,{childList:true,subtree:true,characterData:true})}catch(e){}}
setTimeout(pills,500);
// للملفات الصغيرة التي ترسل باسم الحساب (answers.js): بجلسته ورمز الحماية أنفسهما.
async function send(path,body,leaving){if(!enabled())throw Error('off');if(!session||!csrf){session=await api('session',{timeout:10000});csrf=session.csrf||''}
 if(!session.authenticated)throw Error('auth');return api(path,{body,keepalive:!!leaving,timeout:20000})}
window.BUSTAN_SYNC={run,send,enabled,daysText,pushPin,get:p=>api(p,{timeout:8000}),disable(){set(K.on,null);set(K.roster,null);set(K.state,null);set(K.access,null);set(K.account,null)}};
document.readyState==='loading'?addEventListener('DOMContentLoaded',start):start();
})();
