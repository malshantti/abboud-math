/* الدرس الجديد للصفوف الأول والثاني والثالث (المرحلة 17). يطلبه profiles.js حين تكون تجربة الشكل الجديد مفتوحة عند المشرف فقط.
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

/* ———— الأول والثاني: الدرس نافذة #g1-lesson-dialog يعيد early.js رسم ما بداخلها مع كل شاشة ———— */
function early(){
 const d=$('#g1-lesson-dialog'),on=!!(d&&d.open);look(on);if(!on){before=null;return}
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
 if(fin&&!$('.be-scene',fin)){fin.prepend(scene());const up=grew();if(up)$('.be-scene',fin).after(up)}
}

/* ———— الثالث: صفحات #/u و#/s و#/quiz يرسمها core.js داخل #app ———— */
const T0=(D.currentScript&&D.currentScript.getAttribute('data-from')||'').match(/^#\/test\/(.+)$/);// اختبار الوحدة يبدّل العنوان إلى ‎#/quiz قبل وصول هذا الملف
let from=T0?{test:decodeURIComponent(T0[1])}:null,review=false;// from: الدرس الذي بدأت منه الأسئلة {id} أو اختبار الوحدة {test}
const lessons=()=>(window.G3&&G3.units||[]).reduce((a,u)=>a.concat(u.les),[]);
// من محتوى المادة نفسها: learner.js يصل بعد هذا الملف أحيانًا.
const lesson=id=>{for(const u of window.G3&&G3.units||[])for(const l of u.les)if(l.id===id)return l;return null},count=id=>((lesson(id)||{}).steps||[]).length,title=id=>(lesson(id)||{}).t||'';
function top(html){const t=el('div','ltop be-top');t.innerHTML='<a class="be-x" href="'+GARDEN+'" aria-label="خروج إلى البستان">'+X+'</a><div class="be-segs" aria-hidden="true">'+html+'</div>';return t}
const kick=t=>{const k=el('p','be-kick',icon());const s=el('span');s.textContent=t;k.append(s);return k};
function third(){
 const pg=app.firstElementChild,r=location.hash.replace(/^#\/?/,'').split('/');if(!pg)return;
 const id=decodeURIComponent(r[1]||''),end=$('#endh',pg),is=r[0]==='u'||r[0]==='s'||r[0]==='quiz';
 if(r[0]==='test')from={test:id};else if(r[0]==='u'||r[0]==='s'){if(!title(id)){from=null;return look(false)}from={id};review=false}else if(r[0]!=='quiz'){from=null;before=null}
 look(is||r[0]==='test');if(!is||pg.dataset.be)return;
 pg.dataset.be='1';if(before==null)before=stage();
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

const run=()=>{try{THIRD?third():early()}catch(e){look(false)}},css=D.createElement('link');
css.rel='stylesheet';css.href=HOME+'lesson-early.css?v='+V;
const ready=()=>{H.classList.remove('bl-wait');let n=0;const seen=()=>{if(getComputedStyle(app).visibility==='hidden'&&n++<40)return setTimeout(seen,60);app.classList.add('be-ready')};setTimeout(seen,90)};// تغيّر الصنف داخل الصفحة ينبّه problem.js ليضع زر البلاغ بعد أن ظهرت
css.onerror=ready;css.onload=()=>{run();new MutationObserver(run).observe(app,THIRD?{childList:true}:{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','aria-valuenow','aria-valuemax']});addEventListener('hashchange',()=>setTimeout(run,0));ready()};
D.head.append(css);window.BUSTAN_EARLY={segs,stage};
})();
