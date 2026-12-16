/* سؤال قبل الخروج من جولة أسئلة بدأت: نافذة صغيرة داخل الصفحة بدل window.confirm.
   BUSTAN_QUIT.ask({opener,onLeave,onStay,title,text}): زر «أكمل الأسئلة» هو الأول والمركَّز عليه،
   وEsc أو النقر خارج النافذة يعني البقاء، ويعود التركيز إلى الزر الذي فتحها.
   ما دامت مفتوحة لا يصل أي مفتاح إلى معالجات الصفحة (مثل Enter الذي يضغط «تحقّق» في الرياضيات)،
   والضغط بـEnter أو المسافة على الزر المركَّز عليه يبقى كما هو لأنه سلوك المتصفح الافتراضي.
   تستعمل <dialog> حين يدعمها المتصفح، وإلا نافذة role="alertdialog" تحبس التركيز بنفسها. */
(function(){
'use strict';
if(window.BUSTAN_QUIT)return;
const CSS='.bq-dlg{border:0;border-radius:18px;padding:22px 20px 18px;width:min(92vw,420px);max-width:100%;box-sizing:border-box;background:var(--card,#fff);color:var(--tx,#1f2b22);box-shadow:0 18px 50px #0006;font:inherit;text-align:center}'+
 '.bq-dlg::backdrop{background:#0009}.bq-dlg h2{font-size:21px;line-height:1.5;margin:0 0 8px;color:inherit}.bq-dlg p{font-size:17px;line-height:1.7;margin:0 0 18px;color:inherit}'+
 '.bq-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}.bq-row button{flex:1 1 140px;min-height:48px;border-radius:14px;font:inherit;font-size:17px;font-weight:800;cursor:pointer;padding:10px 16px;margin:0}'+
 '.bq-stay{background:#3f5a2a;color:#fff;border:2px solid #3f5a2a}.bq-leave{background:transparent;color:inherit;border:2px solid currentColor}'+
 '.bq-row button:focus-visible{outline:3px solid #1d5fa8!important;outline-offset:3px}[data-theme=dark] .bq-row button:focus-visible{outline-color:#8fc1ff!important}'+
 '.bq-wrap{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:#0009}';
// ما يضيع عند الخروج هو نتيجة الجولة فقط: النقاط والقلوب والمهارات تُحفظ بعد كل إجابة
const T={title:'نخرج من الجولة؟',text:'إذا خرجنا الآن فلن تُحسب نتيجة هذه الجولة.',stay:'أكمل الأسئلة',leave:'اخرج الآن'};
let open=null;
function style(){if(document.getElementById('bq-style'))return;const s=document.createElement('style');s.id='bq-style';s.textContent=CSS;document.head.appendChild(s)}
function ask(o){
 o=o||{};if(open)open.stay();style();
 const native=typeof HTMLDialogElement==='function'&&typeof HTMLDialogElement.prototype.showModal==='function';
 const box=document.createElement(native?'dialog':'div');box.className='bq-dlg';box.id='bq-dlg';
 box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','bq-t');box.setAttribute('aria-describedby','bq-d');
 const h=document.createElement('h2');h.id='bq-t';h.textContent=o.title||T.title;
 const p=document.createElement('p');p.id='bq-d';p.textContent=o.text||T.text;
 const row=document.createElement('div');row.className='bq-row';
 const stayB=document.createElement('button');stayB.type='button';stayB.className='bq-stay';stayB.textContent=T.stay;
 const leaveB=document.createElement('button');leaveB.type='button';leaveB.className='bq-leave';leaveB.textContent=T.leave;
 row.append(stayB,leaveB);box.append(h,p,row);
 const wrap=native?box:document.createElement('div');if(!native){wrap.className='bq-wrap';wrap.appendChild(box)}
 let done=false;
 const end=leave=>{if(done)return;done=true;open=null;
  if(native&&box.open)try{box.close()}catch(e){}wrap.remove();
  if(leave){if(o.onLeave)o.onLeave()}else{if(o.opener&&o.opener.isConnected&&o.opener.focus)o.opener.focus();if(o.onStay)o.onStay()}};
 // Esc يُبقي الطفل في الأسئلة؛ Tab يدور بين الزرّين فقط
 function key(e){if(e.type!=='keydown')return;
  if(e.key==='Escape'||e.key==='Esc'){e.preventDefault();end(false);return}
  if(e.key==='Tab'){const f=[stayB,leaveB],i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()}}
 stayB.addEventListener('click',()=>end(false));leaveB.addEventListener('click',()=>end(true));
 if(native){box.addEventListener('cancel',e=>{e.preventDefault();end(false)});box.addEventListener('click',e=>{if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)end(false)}})}
 else wrap.addEventListener('click',e=>{if(e.target===wrap)end(false)});
 document.body.appendChild(wrap);
 if(native)box.showModal();
 stayB.focus();
 open={stay:()=>end(false),leave:()=>end(true),el:box,key};return open}
// مستمع واحد على window في مرحلة الالتقاط، يُسجَّل عند تحميل الملف (قبل شيفرة الصفحة) فيسبق معالجاتها كلها.
// ما دامت النافذة مفتوحة يُوقَف انتشار كل مفتاح (دون preventDefault) فلا يصل Enter مثلًا إلى «تحقّق» خلفها،
// ويبقى تفعيل الزر المركَّز عليه بـEnter أو المسافة لأنه سلوك المتصفح الافتراضي.
['keydown','keypress','keyup'].forEach(t=>window.addEventListener(t,e=>{if(!open)return;e.stopImmediatePropagation();open.key(e)},true));
window.BUSTAN_QUIT={ask,isOpen:()=>!!open};
})();
