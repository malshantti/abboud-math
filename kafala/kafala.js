/* بستان الكفلاء (/kafala/): صفحة ثابتة تقرأ من /admin-api/api/public/kafala وترسل النموذج إلى /admin-api/api/kafala.
   بلا مكتبات، وكل شيء محمي بـ try/catch. لا بيانات وهمية: ما لا يأتي من الخادم لا يُعرض. */
(function(){
'use strict';
var me=document.currentScript,ROOT;try{ROOT=new URL('../',me&&me.src||location.href)}catch(e){ROOT=new URL('/',location.href)}
var API=new URL('admin-api/api/',ROOT).href,PAGE=new URL('kafala/',ROOT).href;
var $=function(s,el){return (el||document).querySelector(s)},$$=function(s,el){return [].slice.call((el||document).querySelectorAll(s))};
var AR='٠١٢٣٤٥٦٧٨٩';function ar(n){return String(n).replace(/[0-9]/g,function(d){return AR[d]})}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function track(e,m){try{window.BUSTAN_TRACK&&window.BUSTAN_TRACK.send(e,{p:'kafala',m:m||undefined})}catch(x){}}
function lsGet(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function getJSON(url,ms){return new Promise(function(res,rej){var done=false,ctl=window.AbortController?new AbortController():null,t=setTimeout(function(){if(!done){done=true;ctl&&ctl.abort();rej(new Error('timeout'))}},ms||15000);
 fetch(url,{credentials:'same-origin',headers:{Accept:'application/json'},signal:ctl?ctl.signal:undefined}).then(function(r){if(!r.ok)throw new Error('http '+r.status);return r.json()}).then(function(j){if(!done){done=true;clearTimeout(t);res(j)}},function(e){if(!done){done=true;clearTimeout(t);rej(e)}})})}
function retry(url){return getJSON(url).catch(function(){return new Promise(function(r){setTimeout(r,1500)}).then(function(){return getJSON(url,20000)})})}
function kids(n){n=+n||0;return n===1?'طفل واحد':n===2?'طفلان':n<=10?ar(n)+' أطفال':ar(n)+' طفلًا'}
function flag(cc){try{if(!cc||!/^[A-Z]{2}$/.test(cc)||cc==='XX')return '';return String.fromCodePoint(127397+cc.charCodeAt(0),127397+cc.charCodeAt(1))}catch(e){return ''}}

/* ---- رسومات الشجر (SVG) ---- */
function canopy(cx,cy,s,c1,c2){return '<g fill="'+c1+'"><ellipse cx="'+(cx-14*s)+'" cy="'+(cy+6*s)+'" rx="'+22*s+'" ry="'+14*s+'"/><ellipse cx="'+(cx+14*s)+'" cy="'+(cy+2*s)+'" rx="'+24*s+'" ry="'+16*s+'"/><ellipse cx="'+cx+'" cy="'+(cy-12*s)+'" rx="'+23*s+'" ry="'+15*s+'"/></g><g fill="'+c2+'" opacity=".55"><ellipse cx="'+(cx-4*s)+'" cy="'+(cy-16*s)+'" rx="'+11*s+'" ry="'+5*s+'"/><ellipse cx="'+(cx+16*s)+'" cy="'+(cy-2*s)+'" rx="'+10*s+'" ry="'+5*s+'"/></g><g fill="var(--k-gold)"><circle cx="'+(cx-10*s)+'" cy="'+(cy+8*s)+'" r="'+2.2*s+'"/><circle cx="'+(cx+12*s)+'" cy="'+(cy+4*s)+'" r="'+2*s+'"/><circle cx="'+(cx+4*s)+'" cy="'+(cy-10*s)+'" r="'+1.8*s+'"/></g>'}
function trunk(x,y,h,s){return '<path d="M'+(x-3*s)+' '+y+'c'+(-1*s)+' '+(-h*.4)+' '+(2*s)+' '+(-h*.7)+' '+(-2*s)+' '+(-h)+'h'+(5*s)+'c'+(2*s)+' '+(h*.3)+' '+(3*s)+' '+(h*.6)+' '+(3*s)+' '+h+'z" fill="var(--k-bark)"/>'}
var STAGES=['seed','sapling','olive','grove'];
function art(stage){var g='var(--k-leafc)',l='var(--k-leafl)',soil='<ellipse cx="60" cy="100" rx="46" ry="7" fill="var(--k-line)"/>';
 if(stage==='seed')return '<svg viewBox="0 0 120 110" aria-hidden="true">'+soil+'<ellipse cx="60" cy="96" rx="11" ry="7" fill="var(--k-bark)"/><path d="M60 92V74" stroke="var(--k-leafc)" stroke-width="3" stroke-linecap="round"/><path d="M60 78c-10 0-14-6-13-13 8 0 13 5 13 13zm0-2c0-9 5-13 13-13 1 8-5 13-13 13z" fill="'+g+'"/><circle cx="60" cy="96" r="2" fill="var(--k-gold)"/></svg>';
 if(stage==='sapling')return '<svg viewBox="0 0 120 110" aria-hidden="true">'+soil+'<path d="M60 100V58" stroke="var(--k-bark)" stroke-width="4" stroke-linecap="round"/><path d="M60 70c-14 0-21-9-19-20 12 0 19 8 19 20zm0-6c0-14 8-21 20-20 1 12-7 20-20 20zM60 56c-8-3-10-10-7-17 7 3 9 9 7 17z" fill="'+g+'"/><path d="M48 54c4 2 7 5 9 9" stroke="'+l+'" stroke-width="2" fill="none"/></svg>';
 if(stage==='grove')return '<svg viewBox="0 0 120 110" aria-hidden="true">'+soil+trunk(28,100,26,.8)+canopy(28,64,.62,g,l)+trunk(92,100,26,.8)+canopy(92,64,.62,g,l)+trunk(60,102,32,1)+canopy(60,58,.82,g,l)+'</svg>';
 return '<svg viewBox="0 0 120 110" aria-hidden="true">'+soil+trunk(60,102,36,1.1)+canopy(60,56,1,g,l)+'</svg>'}
function wallTree(k){var h=0;for(var i=0;i<(k||'').length;i++)h=(h*31+k.charCodeAt(i))>>>0;var s=.82+(h%5)*.04,greens=['var(--k-leafc)','#58743a','#6b8646','#4f6a33'];
 return '<svg viewBox="0 0 120 110" aria-hidden="true"><ellipse cx="60" cy="102" rx="34" ry="5" fill="var(--k-line)"/>'+trunk(60,102,34*s,1)+canopy(60,58+(1-s)*30,s,greens[h%4],'var(--k-leafl)')+'</svg>'}

/* ---- الحالة ---- */
var D=null,page=1,trees=[],tiers={},q;try{q=new URLSearchParams(location.search)}catch(e){q={get:function(){return null}}}

/* ---- الوضع الليلي ---- */
(function(){var b=$('#k-theme');if(!b)return;var root=document.documentElement;
 function dark(){var t=root.dataset.theme;return t?t==='dark':!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)}
 function sync(){b.setAttribute('aria-pressed',dark()?'true':'false');b.setAttribute('aria-label',dark()?'الوضع النهاري':'الوضع الليلي')}
 b.addEventListener('click',function(){var t=dark()?'light':'dark';root.dataset.theme=t;try{localStorage.setItem('abboud_theme',t)}catch(e){}sync()});sync()})();

/* ---- العرض من بيانات الخادم ---- */
function renderCounts(c){var el=$('#k-count');if(!el||!c)return;
 if(!c.trees){el.hidden=true;return}$('[data-c=trees]',el).textContent=ar(c.trees);$('[data-c=children]',el).textContent=ar(c.children||0);el.hidden=false}
function renderTiers(list){var box=$('#k-tiers'),chips=$('#k-tier-chips');tiers={};if(!box)return;
 if(!list||!list.length){box.innerHTML='<p class="k-note">لا توجد مستويات كفالة متاحة الآن. يمكنك دعم المنصة بمبلغ تختاره.</p>';chips.innerHTML='';return}
 box.innerHTML=list.map(function(t,i){tiers[t.key]=t;var st=STAGES.indexOf(t.key)>=0?t.key:STAGES[Math.min(i,3)];
  return '<article class="k-tier" data-tier="'+esc(t.key)+'">'+art(st)+'<h3>'+esc(t.name)+'</h3><p class="k-price"><b>'+ar(t.price)+'</b> '+esc(t.currency)+'</p>'+(t.seats?'<p class="k-seats">'+kids(t.seats)+'</p>':'')+'<p class="k-desc">'+esc(t.desc)+'</p><button class="k-btn k-btn-ghost" type="button" data-choose="'+esc(t.key)+'">اختر «'+esc(t.name)+'»</button></article>'}).join('');
 chips.innerHTML=list.map(function(t,i){return '<label><input type="radio" name="tier" value="'+esc(t.key)+'"'+(i===0?' checked':'')+'><span>'+esc(t.name)+'<small>'+ar(t.price)+' '+esc(t.currency)+(t.seats?'، '+kids(t.seats):'')+'</small></span></label>'}).join('')}
function renderCountries(map){var s=$('#k-country');if(!s||!map||s.options.length>1)return;Object.keys(map).forEach(function(cc){var o=document.createElement('option');o.value=cc;o.textContent=(flag(cc)?flag(cc)+' ':'')+map[cc];s.appendChild(o)})}
function treeCard(t){var b=document.createElement('button');b.type='button';b.className='k-tree';b.setAttribute('aria-label','شجرة '+t.name);
 b.innerHTML=wallTree(t.k)+'<span>'+esc(t.name)+'</span><i>'+(t.country?flag(t.country)+' ':'')+(t.ded==='memory'?'عن روح':t.ded==='gift'?'إهداء':t.type==='platform'?'دعم المنصة':'كفالة اشتراك')+'</i>';
 b.addEventListener('click',function(){openTree(t)});return b}
function renderWall(append){var w=$('#k-wall'),empty=$('#k-empty'),more=$('#k-more');if(!w)return;if(!append)w.innerHTML='';
 (append?append:trees).forEach(function(t){w.appendChild(treeCard(t))});
 empty.hidden=trees.length>0;w.hidden=trees.length===0;more.hidden=!(D&&D.has_more)}
var MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function month(ym){var m=/^(\d{4})-(\d{2})/.exec(ym||'');return m?MONTHS[+m[2]-1]+' '+ar(m[1]):''}
function openTree(t){var d=$('#k-dlg'),body=$('#dlg-body');if(!d)return;var cn=D&&D.countries&&t.country?D.countries[t.country]:'';
 body.innerHTML=wallTree(t.k).replace('<svg','<svg width="110" height="100"')+'<h3 id="dlg-name">'+esc(t.name)+'</h3>'+(cn?'<p class="k-meta">'+flag(t.country)+' '+esc(cn)+'</p>':'')+
  (t.ded!=='none'&&t.ded_name?'<p class="k-ded">'+(t.ded==='memory'?'عن روح ':'هدية لـ ')+esc(t.ded_name)+'</p>':'')+
  (t.msg?'<blockquote>«'+esc(t.msg)+'»</blockquote>':'')+'<p class="k-meta">'+(t.type==='platform'?'دعم منصة بستان التعلّم':'كفالة اشتراك'+(t.tier&&tiers[t.tier]?'، '+esc(tiers[t.tier].name):''))+(t.at?'، '+month(t.at):'')+'</p>';
 if(d.showModal){try{d.showModal()}catch(e){d.setAttribute('open','')}}else d.setAttribute('open','');$('#dlg-x').focus()}
(function(){var d=$('#k-dlg');if(!d)return;var close=function(){if(d.close)try{d.close()}catch(e){d.removeAttribute('open')}else d.removeAttribute('open')};
 $('#dlg-x').addEventListener('click',close);d.addEventListener('click',function(e){if(e.target===d)close()})})();
function renderBars(list){var sec=$('#where');if(!sec)return;if(!list||!list.length){sec.hidden=true;return}
 var rowH=64,W=640,h=list.length*rowH+8,out='<svg viewBox="0 0 '+W+' '+h+'" role="img" aria-label="'+esc(list.map(function(b){return b.label+' '+b.pct+'٪'}).join('، '))+'">';
 list.forEach(function(b,i){var y=i*rowH,w=Math.max(4,Math.round((W-8)*Math.min(100,b.pct)/100));
  out+='<text x="'+(W-4)+'" y="'+(y+22)+'" text-anchor="start" font-size="19" direction="rtl">'+esc(b.label)+'</text><text x="4" y="'+(y+22)+'" text-anchor="end" direction="rtl" font-size="19" fill="var(--k-gold-d)">'+ar(b.pct)+'٪</text>'+
  '<rect x="4" y="'+(y+32)+'" width="'+(W-8)+'" height="18" rx="9" fill="var(--k-cream-2)"/><rect x="'+(W-4-w)+'" y="'+(y+32)+'" width="'+w+'" height="18" rx="9" fill="url(#kbar)"/>'});
 out+='<defs><linearGradient id="kbar" x1="1" x2="0"><stop offset="0" stop-color="#c9a24a"/><stop offset="1" stop-color="#56703a"/></linearGradient></defs></svg>';$('#k-bars').innerHTML=out;sec.hidden=false}
function renderFaq(list){var sec=$('#faq');if(!sec)return;if(!list||!list.length){sec.hidden=true;return}
 $('#k-faq').innerHTML=list.map(function(f){return '<details><summary>'+esc(f.q)+'</summary><p>'+esc(f.a)+'</p></details>'}).join('');sec.hidden=false}
function wa(num,text){return 'https://wa.me/'+String(num||'972592945557').replace(/\D+/g,'')+(text?'?text='+encodeURIComponent(text):'')}
function render(){if(!D)return;renderCounts(D.counts);renderTiers(D.tiers);renderCountries(D.countries);var fs=$('#k-form-sub');if(fs&&D.payment_methods&&D.payment_methods.length)fs.textContent='بلا حساب. بعد الإرسال يظهر لك رمز الكفالة وطرق الدفع.';trees=D.trees||[];renderWall();renderBars(D.breakdown);renderFaq(D.faq);
 var c=$('#k-cur');if(c&&D.currency)c.textContent=D.currency;var w=$('#k-wa');if(w)w.href=wa(D.whatsapp,'السلام عليكم، عندي سؤال عن بستان الكفلاء 🌿');
 if(D.enabled===false){var f=$('#k-form');if(f){f.hidden=true;var p=document.createElement('p');p.className='k-note k-center';p.textContent='استقبال الكفالات متوقف مؤقتًا. يمكنك مراسلتنا عبر واتساب.';f.parentNode.insertBefore(p,f)}}
 syncType()}
function load(){retry(API+'public/kafala').then(function(j){D=j;render()},function(){var b=$('#k-tiers');if(b)b.innerHTML='<p class="k-note">تعذّر تحميل البيانات بسبب الاتصال. حدّث الصفحة بعد قليل.</p>';var e=$('#k-empty');if(e)e.hidden=true})}
$('#k-more')&&$('#k-more').addEventListener('click',function(){var b=this;b.disabled=true;getJSON(API+'public/kafala?page='+(page+1)).then(function(j){page=j.page||page+1;D.has_more=j.has_more;var add=j.trees||[];trees=trees.concat(add);renderWall(add)}).catch(function(){}).then(function(){b.disabled=false})});

/* ---- النموذج ---- */
var form=$('#k-form');
function syncType(){if(!form)return;var t=(form.querySelector('input[name=type]:checked')||{}).value||'student';$('#f-tier').hidden=t!=='student';$('#f-amount').hidden=t!=='platform';
 var ded=(form.querySelector('input[name=dedication_type]:checked')||{}).value||'none';$('#f-ded').hidden=ded==='none';
 var anon=$('#k-anon').checked;$('#k-name').disabled=anon}
function pick(type,tier){if(!form)return;var r=form.querySelector('input[name=type][value='+type+']');if(r)r.checked=true;
 if(tier){var c=form.querySelector('input[name=tier][value="'+tier+'"]');if(c)c.checked=true;$$('.k-tier').forEach(function(a){a.classList.toggle('is-on',a.dataset.tier===tier)})}syncType()}
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-choose],[data-pick]');if(!t)return;
 if(t.dataset.choose){e.preventDefault();pick('student',t.dataset.choose);track('kafala_tier_click',{tier:t.dataset.choose});var f=$('#form');f&&f.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});setTimeout(function(){var c=form.querySelector('input[name=tier]:checked');c&&c.focus({preventScroll:true})},500)}
 else pick(t.dataset.pick)});
if(form){form.addEventListener('change',function(e){syncType();if(e.target.name==='tier'){$$('.k-tier').forEach(function(a){a.classList.toggle('is-on',a.dataset.tier===e.target.value)});track('kafala_tier_click',{tier:e.target.value,where:'form'})}});
 var msg=$('#k-msg');msg.addEventListener('input',function(){$('#k-msg-n').textContent=ar(msg.value.length)});
 form.addEventListener('submit',function(e){e.preventDefault();submit()})}
function showErr(t,field){var el=$('#k-err');el.textContent=t;el.hidden=false;$$('.is-bad',form).forEach(function(x){x.classList.remove('is-bad')});
 if(field){var f=form.querySelector('[name="'+field+'"]');if(f){f.classList.add('is-bad');try{f.focus()}catch(e){}}}else el.scrollIntoView({block:'center'})}
function payload(){var fd=new FormData(form),o={};fd.forEach(function(v,k){o[k]=typeof v==='string'?v.trim():v});
 if(o.type!=='student')delete o.tier;if(o.type!=='platform')delete o.amount;o.anonymous=$('#k-anon').checked?1:0;o.consent_public=$('#k-consent').checked?1:0;
 if(o.anonymous)delete o.display_name;if(o.dedication_type==='none')delete o.dedication_name;return o}
var sending=false;
function submit(){if(sending)return;var o=payload();$('#k-err').hidden=true;
 if(o.type==='student'&&!o.tier)return showErr('اختر مستوى الكفالة.','tier');
 if(o.type==='platform'&&!/^[0-9٠-٩]+$/.test(o.amount||''))return showErr('اكتب المبلغ بالأرقام.','amount');
 if(!o.contact_phone&&!o.contact_email)return showErr('اكتب رقم واتساب أو بريدًا إلكترونيًا للتواصل.','contact_phone');
 if(o.dedication_type&&o.dedication_type!=='none'&&!o.dedication_name)return showErr('اكتب اسم من تُهدى إليه الكفالة.','dedication_name');
 var go=function(tok){o.ft=tok;sending=true;var b=$('#k-submit');b.disabled=true;b.textContent='نرسل…';
  fetch(API+'kafala',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(o)}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {s:r.status,j:j}})}).then(function(x){
   if(x.s===201){done(x.j);return}
   if(x.s===429)return showErr('أرسلت عدة مرات خلال وقت قصير. انتظر دقيقة ثم حاول مرة أخرى.');
   var f=x.j&&x.j.errors?Object.keys(x.j.errors)[0]:null;showErr((x.j&&x.j.message)||'تعذّر الإرسال. حاول مرة أخرى.',f);
   if(x.s===422&&/حدّث الصفحة|تمهّل/.test((x.j&&x.j.message)||''))getJSON(API+'public/kafala').then(function(j){if(j&&j.form_token)D.form_token=j.form_token}).catch(function(){})
  }).catch(function(){showErr('تعذّر الاتصال. تأكد من الإنترنت ثم أعد المحاولة.')}).then(function(){sending=false;b.disabled=false;b.textContent='أرسل واحصل على رمز الكفالة'})};
 if(D&&D.form_token)go(D.form_token);else retry(API+'public/kafala').then(function(j){D=j;render();go(j.form_token)},function(){showErr('تعذّر الاتصال. تأكد من الإنترنت ثم أعد المحاولة.')})}
function done(r){track('kafala_submit',{type:r.type,tier:r.tier&&r.tier.key||'',amount:r.amount});lsSet('bk_kafala_last',{code:r.code,amount:r.amount,currency:r.currency,at:Date.now()});
 form.hidden=true;var d=$('#k-done');$('#d-code').textContent=r.code;
 $('#d-sum').innerHTML=esc(r.type==='student'?'كفالة اشتراك'+(r.tier?' «'+r.tier.name+'» لـ'+kids(r.tier.seats):''):'دعم منصة بستان التعلّم')+'<br>المبلغ: '+ar(r.amount)+' '+esc(r.currency);
 var pm=r.payment_methods||[];$('#d-pay').innerHTML=pm.length?'<p class="k-sum">طرق الدفع:</p>'+pm.map(function(m){return '<article><h4>'+esc(m.title)+'</h4><p>'+esc(m.text)+'</p>'+(m.link?'<p><a href="'+esc(m.link)+'" target="_blank" rel="noopener">افتح صفحة الدفع</a></p>':'')+'</article>'}).join(''):'<p class="k-note">أرسل لنا الرمز عبر واتساب، ونرسل لك طريقة الدفع المناسبة لبلدك.</p>';
 var a=$('#d-wa');a.href=wa(r.whatsapp,r.wa_text);d.hidden=false;try{d.focus({preventScroll:true})}catch(e){}d.scrollIntoView({block:'start'})}
$('#d-wa')&&$('#d-wa').addEventListener('click',function(){track('kafala_wa',{where:'done'})});
$('#k-wa')&&$('#k-wa').addEventListener('click',function(){track('kafala_wa',{where:'contact'})});
$('#d-copy')&&$('#d-copy').addEventListener('click',function(){var t=$('#d-code').textContent,b=this;var ok=function(){b.textContent='نُسخ ✓';setTimeout(function(){b.textContent='انسخ'},1800)};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,function(){});else{var r=document.createRange();r.selectNodeContents($('#d-code'));var s=getSelection();s.removeAllRanges();s.addRange(r);try{document.execCommand('copy');ok()}catch(e){}}});

/* ---- شهادة الغرس (canvas) على /kafala/?c=<token> ---- */
var cert=q.get('c');
if(cert&&/^[A-Za-z0-9]{32}$/.test(cert)){var sec=$('#cert');sec.hidden=false;
 getJSON(API+'public/kafala/certificate/'+cert,20000).then(function(c){var f=document.fonts&&document.fonts.load?Promise.all([document.fonts.load('700 64px "IBM Plex Sans Arabic"','شهادة غرس'),document.fonts.load('600 30px Cairo','غرست'),document.fonts.load('700 30px Cairo','الرمز')]).catch(function(){}):Promise.resolve();
  return f.then(function(){drawCert(c)})}).catch(function(){$('#cert-msg').textContent='لم نجد هذه الشهادة. تأكد من الرابط كاملًا، أو راسلنا عبر واتساب.'});
 try{sec.scrollIntoView()}catch(e){}}
function fmtDate(s){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?ar(+m[3])+' '+MONTHS[+m[2]-1]+' '+ar(m[1]):''}
function drawCert(c){var cv=$('#cert-canvas'),x=cv.getContext('2d'),W=1200,H=850;$('#cert-msg').textContent='شكرًا لك. هذه شهادة غرس شجرتك في بستان التعلّم.';
 var gold='#c9a24a',goldD='#93732a',olive='#2f3d1f';
 var bg=x.createRadialGradient(W/2,H/2,100,W/2,H/2,700);bg.addColorStop(0,'#fffdf6');bg.addColorStop(1,'#f3ead3');x.fillStyle=bg;x.fillRect(0,0,W,H);
 x.strokeStyle=gold;x.lineWidth=8;x.strokeRect(26,26,W-52,H-52);x.lineWidth=2;x.strokeRect(46,46,W-92,H-92);x.strokeStyle=goldD;x.lineWidth=1;x.strokeRect(54,54,W-108,H-108);
 [[46,46],[W-46,46],[46,H-46],[W-46,H-46]].forEach(function(p){x.save();x.translate(p[0],p[1]);x.rotate(Math.PI/4);x.fillStyle=gold;x.fillRect(-13,-13,26,26);x.fillStyle='#fffdf6';x.fillRect(-6,-6,12,12);x.restore()});
 // شجرة زيتون
 x.save();x.translate(W/2,250);x.fillStyle='#5b4630';x.beginPath();x.moveTo(-9,0);x.bezierCurveTo(-12,-40,4,-60,-6,-96);x.lineTo(8,-96);x.bezierCurveTo(12,-60,4,-30,10,0);x.closePath();x.fill();
 [[-40,-112,58,36,'#5f7a3c'],[38,-122,62,40,'#56703a'],[0,-160,60,38,'#6b8646'],[-62,-148,34,24,'#56703a'],[66,-158,34,24,'#5f7a3c']].forEach(function(e){x.fillStyle=e[4];x.beginPath();x.ellipse(e[0],e[1],e[2],e[3],0,0,Math.PI*2);x.fill()});
 x.fillStyle=gold;[[-26,-104],[22,-114],[46,-150],[-48,-144],[6,-170]].forEach(function(p){x.beginPath();x.arc(p[0],p[1],5,0,Math.PI*2);x.fill()});
 x.fillStyle='rgba(91,70,48,.25)';x.beginPath();x.ellipse(0,4,90,9,0,0,Math.PI*2);x.fill();x.restore();
 x.direction='rtl';x.textAlign='center';x.textBaseline='alphabetic';
 x.fillStyle=olive;x.font='700 64px "IBM Plex Sans Arabic", Cairo, sans-serif';x.fillText('شهادة غرس',W/2,345);
 x.fillStyle='#5d6450';x.font='600 30px Cairo, sans-serif';x.fillText('غُرست في بستان التعلّم شجرة زيتون رمزية باسم',W/2,405);
 x.fillStyle=goldD;var name=c.name||'فاعل خير',fs=76;x.font='700 '+fs+'px "IBM Plex Sans Arabic", Cairo, sans-serif';while(x.measureText(name).width>W-260&&fs>40){fs-=4;x.font='700 '+fs+'px "IBM Plex Sans Arabic", Cairo, sans-serif'}x.fillText(name,W/2,505);
 x.strokeStyle=gold;x.lineWidth=2;x.beginPath();x.moveTo(W/2-220,535);x.lineTo(W/2+220,535);x.stroke();
 var y=590;if(c.dedication_type&&c.dedication_type!=='none'&&c.dedication_name){x.fillStyle=olive;x.font='700 34px Cairo, sans-serif';x.fillText((c.dedication_type==='memory'?'عن روح ':'هدية لـ ')+c.dedication_name,W/2,y);y+=56}
 x.fillStyle='#5d6450';x.font='600 28px Cairo, sans-serif';x.fillText(c.type==='student'?'كفالة اشتراك'+(c.tier?' — مستوى «'+c.tier+'»':'')+(c.seats?'، '+kids(c.seats)+(c.seats>1?' يتعلّمون':' يتعلّم'):''):'دعم منصة بستان التعلّم',W/2,y);
 x.font='700 26px Cairo, sans-serif';x.fillStyle=olive;x.textAlign='right';x.fillText('الرمز: '+(c.code||''),W-110,H-110);x.textAlign='left';x.fillText(fmtDate(c.date),110,H-110);
 x.textAlign='center';x.fillStyle=goldD;x.font='700 24px Cairo, sans-serif';x.direction='ltr';x.fillText('bustankids.com/kafala',W/2,H-110);
 $('#cert-acts').hidden=false;
 var file=null;cv.toBlob&&cv.toBlob(function(b){if(b)try{file=new File([b],'bustan-kafala-'+(c.code||'')+'.png',{type:'image/png'})}catch(e){file=null}},'image/png');
 $('#cert-dl').onclick=function(){var a=document.createElement('a');a.download='bustan-kafala-'+(c.code||'')+'.png';try{a.href=cv.toDataURL('image/png')}catch(e){return}document.body.appendChild(a);a.click();a.remove();track('kafala_certificate_share',{via:'download'})};
 var text='زرعتُ شجرة زيتون في بستان التعلّم 🌿 ازرع زيتونة… يتعلّم طفل';
 var waA=$('#cert-wa');waA.href='https://wa.me/?text='+encodeURIComponent(text+' '+PAGE);waA.addEventListener('click',function(){track('kafala_certificate_share',{via:'wa'})});
 $('#cert-share').onclick=function(){if(file&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:'شهادة غرس',text:text+' '+PAGE}).then(function(){track('kafala_certificate_share',{via:'file'})}).catch(function(){})}
  else if(navigator.share){navigator.share({title:'بستان الكفلاء',text:text,url:PAGE}).then(function(){track('kafala_certificate_share',{via:'link'})}).catch(function(){})}
  else{$('#cert-dl').click();waA.hidden=false}}}

load();
window.KAFALA={_data:function(){return D}};
})();
