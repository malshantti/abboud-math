/* الدرس الجديد للصفوف الأول والثاني والثالث (المرحلة 17)، ومعه المختبر والمغامرات والأساسيات (المرحلة 18). يطلبه profiles.js حين تكون تجربة الشكل الجديد مفتوحة عند المشرف فقط.
   - شكل فقط: محرّكا الدرس (gN/shared/early.js للأول والثاني، وg3/shared للثالث) يرسمان الشاشات كما هي، ويصحّحان ويحفظان ويُسمِعان ويسجّلان وحدهما.
     هذا الملف يراقب الشاشة بعد رسمها، فيضيف الرأس والتذييل ومشهد النهاية. لا يكتب شيئًا في التخزين ولا يعرف الإجابة.
   - أسماء العناصر التي يقرؤها report-log.js وanswers.js وproblem.js وaudio.js باقية كلها. ‎.g1-progress تبقى في مكانها لأن early.js يحدّثها، ونقرأ منها.
   - الألوان والقياسات من home.css (نسخة منها في lesson-early.css، يحرسها tests/garden-early.cjs). ملف home.css نفسه لا يُحمَّل هنا لأنه يغيّر صور الدروس وجداولها. */
(function(){
'use strict';
const D=document,H=D.documentElement,P=location.pathname.match(/\/(g[123])\/([a-z]+)\//),app=D.querySelector('#app');if(!P||!app||window.BUSTAN_EARLY)return;
const ME=D.currentScript?D.currentScript.src:new URL('../../home/lesson-early.js',location.href).href,HOME=new URL('./',ME).href,V=(ME.match(/\?v=(\w+)/)||[])[1]||'',G=P[1],SUB=P[2],CODE=G+'-'+SUB,THIRD=G==='g3',GARDEN=HOME+'#'+CODE;
const $=(s,r)=>(r||D).querySelector(s),$$=(s,r)=>[...(r||D).querySelectorAll(s)],ar=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const el=(tag,cls,html)=>{const e=D.createElement(tag);if(cls)e.className=cls;if(html)e.innerHTML=html;return e};
const X='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const NEXT='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
const icon=()=>'<img src="'+HOME+'img/icon-'+SUB+'.webp" width="36" height="36" alt="">';
// أجزاء الشريط: full مكتملة، وpart نسبة الجزء الذي بعدها (مرحلة الأسئلة في الصف الثالث).
const segs=(n,full,last,part)=>Array.from({length:n},(_,i)=>'<i'+(last&&i===n-1?' class="q"':'')+'><b style="width:'+(i<full?100:last&&i===n-1?Math.round((part||0)*100):0)+'%"></b></i>').join('');

/* ———— الشجرة: القاعدة نفسها في home.js ———— */
const L=()=>window.LEARNER;
const stage=()=>{try{const s=L().summary(CODE),p=s.done/s.total;return !s.done||!s.total?0:p>=.7?4:p>=.4?3:p>=.15?2:1}catch(e){return 0}};
const GREW=['','نبتت البذرة!','صارت النبتة شتلة!','أزهرت الشجرة!','أثمرت الشجرة!'];
let before=null;// مرحلة الشجرة عند بدء الدرس
const scene=()=>{const g=stage(),n=H.dataset.theme==='dark'?'n':'d';return el('div','be-scene','<div class="be-hills"></div><img class="be-tree" src="'+HOME+'art/'+(g<2?'any-'+g:SUB+'-'+g)+'-'+n+'.webp" width="400" height="450" alt=""><img class="be-zay" src="'+HOME+'img/zaytoun-water.webp" width="262" height="420" alt=""><div class="be-turf"></div>')};
const grew=()=>{const g=stage(),up=before!=null&&g>before;before=g;return up?el('p','be-grew',GREW[g]):null};
const look=on=>H.classList.toggle('be',!!on);

/* ———— المختبر والمغامرات والأساسيات: رأس وراية وتذييل حول الصفحة الحالية نفسها ———— */
const BACK='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const ZAY={lab:'lab',play:'basket',basics:'teacher'};
const headbar=(t,href,label)=>{const b=el('div','ltop be-top','<a class="be-x" href="'+href+'" aria-label="'+label+'">'+BACK+'</a><b class="be-name"></b>');b.lastChild.textContent=t;return b};
const zay=(img,k)=>{img.src=HOME+'img/zaytoun-'+ZAY[k]+'.webp';img.alt='';img.removeAttribute('width');img.removeAttribute('height')};

/* ———— الأول والثاني: الدرس نافذة #g1-lesson-dialog يعيد early.js رسم ما بداخلها مع كل شاشة ———— */
function early(){
 const d=$('#g1-lesson-dialog'),on=!!(d&&d.open);if(!on){before=null;return pages()}look(true);
 const head=$('.g1-modal-head',d),body=$('.g1-modal-body',d),bar=$('.g1-progress',d),foot=$('.g1-actionbar',d),fin=$('.g1-finish',d);
 if(head&&body&&bar){
  if(before==null)before=stage();
  let s=$('.be-segs',head);
  if(!s){s=el('div','be-segs');s.setAttribute('aria-hidden','true');const t=$('#g1-activity-title',head),box=t&&t.parentNode;head.prepend(s);if(box&&box!==head){box.classList.add('be-kick');box.insertAdjacentHTML('afterbegin',icon());body.prepend(box)}}
  const n=+bar.getAttribute('aria-valuemax')||1,i=+bar.getAttribute('aria-valuenow')||0,k=n+'/'+i;if(s.dataset.k!==k){s.dataset.k=k;s.innerHTML=segs(n,i)}
 }
 if(foot){const empty=!$$('button',foot).some(b=>!b.hidden);if(foot.classList.contains('be-empty')!==empty)foot.classList.toggle('be-empty',empty)}
 // سهم «نكمل» مرسوم لليمين، والتالي في صفحة عربية لليسار.
 $$('.g1-actionbar svg:not(.be-flip),.g1-finish-actions svg:not(.be-flip)',d).forEach(s=>{if(/^<path d="m27 13 19 19-19 19M46 32H10"/.test(s.innerHTML))s.classList.add('be-flip')});
 if(fin&&!$('.be-scene',fin)){fin.prepend(scene());const up=grew(),k=route(),b=$('[data-action=finish]>span:last-child',fin);if(up)$('.be-scene',fin).after(up);if(k&&b)b.textContent=k==='play'?'كل المغامرات':'كل الأساسيات'}
}

const route=()=>{const w=$('.j-workspace',app);return w&&w.dataset.route in ZAY?w.dataset.route:''};
// اللوح يأخذ قياسه لحظة رسم الصفحة، قبل أن يصلها هذا الشكل، فنعيد قياسه وهو فارغ وإلا انزاح الخط عن الإصبع.
function refit(c){const x=c.getContext('2d'),r=c.getBoundingClientRect(),z=Math.min(2,devicePixelRatio||1),P=['strokeStyle','lineWidth','lineCap','lineJoin'],o=P.map(p=>x[p]);c.width=Math.max(1,Math.round(r.width*z));c.height=Math.max(1,Math.round(r.height*z));x.scale(z,z);P.forEach((p,i)=>{x[p]=o[i]})}
// مغامرة أو درس أساسيات انتهى: المحرّك يعود إلى رحلة المادة، فنعيده إلى القائمة التي جاء منها.
addEventListener('click',e=>{const k=!THIRD&&e.target.closest&&e.target.closest('#g1-lesson-dialog [data-action=finish]')&&route();if(k)setTimeout(()=>{if(location.hash==='#/home')location.replace('#/'+k)},0)},true);
function pages(){
 const ws=$('.j-workspace',app),k=ws&&ws.dataset.route,m=$('#main',app),act=!!m&&k in ZAY;look(act);if(!act||m.dataset.be)return;
 m.dataset.be=k;m.classList.add('be-act');const hero=$('.j-page-intro,.j-basics-hero',m),h=hero&&$('h1',hero),img=hero&&$('img',hero);
 if(hero){hero.classList.add('be-banner');if(img)zay(img,k)}
 const cards=$$('.j-adventure-card',m),pics=cards.map(c=>($('.j-adventure-image',c)||c).innerHTML);
 cards.forEach((c,i)=>{const box=$('.j-adventure-image',c),b=$('[data-action=adventure]',c),t=$('h2',c);
  if(box&&pics.filter(x=>x===pics[i]).length>1){const n=el('b','be-num');n.textContent=ar(i+1);box.prepend(n);box.classList.add('be-numbered')}// صورة مكرّرة لا تميّز الوحدة: رقمها أوضح
  if(b&&t)b.setAttribute('aria-label','ألعب الآن: '+t.textContent)});
 m.prepend(headbar(h?h.textContent:'',GARDEN,'رجوع إلى البستان'));const c=$('.g1-canvas',m);if(c)refit(c);
}

/* ———— الثالث: صفحات #/u و#/s و#/quiz يرسمها core.js داخل #app ———— */
const T0=(D.currentScript&&D.currentScript.getAttribute('data-from')||'').match(/^#\/test\/(.+)$/);// اختبار الوحدة يبدّل العنوان إلى ‎#/quiz قبل وصول هذا الملف
let from=T0?{test:decodeURIComponent(T0[1])}:null,review=false,ret=null;// from: الدرس الذي بدأت منه الأسئلة {id} أو اختبار الوحدة {test}
const lessons=()=>(window.G3&&G3.units||[]).reduce((a,u)=>a.concat(u.les),[]);
// من محتوى المادة نفسها: learner.js يصل بعد هذا الملف أحيانًا.
const lesson=id=>{for(const u of window.G3&&G3.units||[])for(const l of u.les)if(l.id===id)return l;return null},count=id=>((lesson(id)||{}).steps||[]).length,title=id=>(lesson(id)||{}).t||'';
function top(html){const t=el('div','ltop be-top');t.innerHTML='<a class="be-x" href="'+GARDEN+'" aria-label="خروج إلى البستان">'+X+'</a><div class="be-segs" aria-hidden="true">'+html+'</div>';return t}
const kick=t=>{const k=el('p','be-kick',icon());const s=el('span');s.textContent=t;k.append(s);return k};
const link=(cls,href,t,next)=>{const a=el('a',cls);a.href=href;a.textContent=t;if(next)a.insertAdjacentHTML('beforeend',NEXT);return a};
// ret: الدرس الذي فُتحت منه أداة المختبر، فنعود إليه.
function activity(pg,r,id){
 const k={lab:'lab',l:'lab',play:'play',adv:'play',basics:'basics',b:'basics'}[r[0]],h=$('h2',pg);if(!h)return;
 pg.classList.add('be-act');const crumb=$('.mut.small',pg),name=h.textContent,f=el('div','be-foot');if(crumb&&crumb!==h&&pg.firstElementChild===crumb)crumb.classList.add('be-gone');
 const all={lab:['#/lab','كل الأنشطة'],play:['#/play','كل المغامرات'],basics:['#/basics','كل الأساسيات']}[k];
 if(!k||r[0]===k||!$('.g3-cards,.g3-lab,.g3-match,#rgo',pg)){// القوائم، واختبار تحديد البداية
  if(k){const b=el('section','be-banner','<div></div><img>'),grid=$('.grid',pg);h.before(b);b.firstChild.append(h);zay(b.lastChild,k);if(grid)grid.classList.add('be-list')}
  pg.prepend(headbar(name,GARDEN,'رجوع إلى البستان'));return}
 const les=r[0]==='l'&&ret&&title(ret)?ret:null,up=les?['#/u/'+les,'رجوع إلى الدرس']:all;
 pg.prepend(headbar(name,up[0],up[1]));h.classList.add('be-sr');// الاسم في الرأس، ويبقى العنوان لقارئ الشاشة
 if(r[0]==='b'){const go=$('#go',pg);f.append(link('btn alt',...all));if(go)f.append(go)}
 else if(r[0]==='l'){const T=Object.keys((window.G3X||{}).labs||{}),n=T[T.indexOf(id)+1];
  if(les)f.append(link('btn',...up));else f.append(link(n?'btn alt':'btn',...all));if(n&&!les)f.append(link('btn','#/l/'+n,'النشاط التالي',true))}
 else{const go=$('#rgo',pg);f.append(link(go||id==='match'?'btn alt':'btn',...all));
  if(go){f.append(go);go.addEventListener('click',()=>pg.classList.add('be-on'))}
  if(id==='match'){const b=el('button','btn','جولة جديدة');b.type='button';b.onclick=()=>dispatchEvent(new HashChangeEvent('hashchange'));f.append(b)}}
 pg.append(f);
}
function third(){
 const pg=app.firstElementChild,r=location.hash.replace(/^#\/?/,'').split('/');if(!pg)return;
 const id=decodeURIComponent(r[1]||''),end=$('#endh',pg),is=r[0]==='u'||r[0]==='s'||r[0]==='quiz',act=/^(?:lab|l|play|adv|basics|b|place|placed)$/.test(r[0]);
 if(r[0]!=='l')ret=null;else if(from&&from.id)ret=from.id;
 if(r[0]==='test')from={test:id};else if(r[0]==='u'||r[0]==='s'){if(!title(id)){from=null;return look(false)}from={id};review=false}else if(r[0]!=='quiz'){from=null;before=null}
 look(is||act||r[0]==='test');if(!(is||act)||pg.dataset.be)return;
 pg.dataset.be='1';if(act)return activity(pg,r,id);if(before==null)before=stage();
 if(r[0]==='u'){
  const go=$('a.btn.big',pg),crumb=$('.mut.small',pg),h=$('h2',pg);if(!go||!h)return;
  if(crumb)crumb.classList.add('be-gone');const z=$('.hero img',pg);if(z)z.src=HOME+'img/zaytoun-teacher.webp';pg.prepend(kick('ماذا سنتعلّم؟'));
  const f=el('div','be-foot');f.append(go);pg.append(f);pg.prepend(top(segs(count(id)+2,0,true)));
 }else if(r[0]==='s'){
  const nav=$('.g3-nav',pg),crumb=$('.mut.small',pg),dots=$('.g3-dots',pg);if(!nav||!dots)return;
  if(crumb){const k=kick(title(id));k.setAttribute('data-lesson-title',title(id));crumb.replaceWith(k)}// اسم الدرس لسجلّ الإجابات (report-log.js)
  dots.classList.add('be-sr');nav.classList.add('be-foot');pg.append(nav);const last=nav.lastElementChild;if(last&&last.id!=='go')last.insertAdjacentHTML('beforeend',NEXT);
  pg.prepend(top(segs(dots.children.length+2,+(r[2]||0)+1,true)));
 }else if(end){
  const S=window.APP&&APP.S,log=S&&S.log[S.log.length-1],pc=log?log.pc:0,row=$$('.row',pg).pop(),again=$('#again',pg),f=el('div','be-foot'),A=lessons(),mine=from&&from.id&&!review,i=mine?A.findIndex(x=>x.id===from.id):-1,nx=A[i+1];
  pg.prepend(scene());const sc=$('.be-scene',pg),up=review?null:grew();
  if(mine&&L()){const st=L().starsOf(pc>=80,pc),p=el('p','be-stars',[1,2,3].map(k=>'<img src="'+HOME+'img/star.webp" width="134" height="132" alt=""'+(k>st?' class="off"':'')+'>').join(''));p.setAttribute('role','img');p.setAttribute('aria-label',ar(st)+' من ٣ نجوم');end.after(p)}
  if(up)sc.after(up);
  if(row){if(again){again.className='btn alt be-again';row.before(again)}
   if(from){const b=el('a','btn alt','البستان');b.href=GARDEN;f.append(b);
    if(from.id){const c=el('a','btn');if(pc>=80&&nx&&!review){c.href='#/u/'+nx.id;c.innerHTML='الدرس التالي'+NEXT}else{c.href='#/s/'+from.id+'/0';c.textContent='أعيد الدرس'}f.append(c)}else b.className='btn';row.remove()}
   else f.append(...row.children),row.remove();
   pg.append(f)}
  if(again)again.addEventListener('click',()=>{review=true},true);
 }else{
  const bar=$('.qbar',pg),q=$('#qx',pg);if(!bar||!q)return;pg.classList.add('be-q');
  if(from&&from.id&&!review){const s=el('div','be-segs',segs(count(from.id)+1,99));s.setAttribute('aria-hidden','true');bar.insertBefore(s,$('.track',bar))}
  const t=from&&from.id?title(from.id):from&&from.test?'اختبار الوحدة':'';if(t)bar.after(kick(t));
  // الخروج من أسئلة الدرس إلى البستان، بالسؤال نفسه قبل ترك جولة بدأت.
  if(from)q.onclick=()=>{const go=()=>{location.href=GARDEN};if(window.BUSTAN_QUIT&&($('#fb.show')||(+$('.track',bar).getAttribute('aria-valuenow')||0)>0))BUSTAN_QUIT.ask({opener:q,onLeave:go});else go()};
 }
}

let nudge=0;// بعد كل رسم: تغيير صنف بعد أن تستقر الصفحة، فيعيد problem.js وضع زر البلاغ في الرأس إن فاته
const run=()=>{try{THIRD?third():early()}catch(e){look(false)}clearTimeout(nudge);nudge=setTimeout(()=>app.classList.toggle('be-tick'),250)},css=D.createElement('link');
css.rel='stylesheet';css.href=HOME+'lesson-early.css?v='+V;
const ready=()=>{H.classList.remove('bl-wait');let n=0;const seen=()=>{if(getComputedStyle(app).visibility==='hidden'&&n++<40)return setTimeout(seen,60);app.classList.add('be-ready')};setTimeout(seen,90)};// تغيّر الصنف داخل الصفحة ينبّه problem.js ليضع زر البلاغ بعد أن ظهرت
css.onerror=ready;css.onload=()=>{run();new MutationObserver(run).observe(app,THIRD?{childList:true}:{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','aria-valuenow','aria-valuemax']});addEventListener('hashchange',()=>setTimeout(run,0));ready()};
D.head.append(css);window.BUSTAN_EARLY={segs,stage};
})();
