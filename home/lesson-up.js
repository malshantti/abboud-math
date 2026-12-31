/* الدرس الجديد للصفين السادس والثامن (المرحلة 16): يصف لـ lesson.js محرّكات صفحات هذين الصفين. يطلبه profiles.js قبل lesson.js.
   - العربية والعلوم (core.js): الأجزاء من الصفحة الحالية، والحفظ في lesson.js كبقية الصفوف (S.done وS.log والنقاط).
   - الرياضيات والإنجليزية (app.js): الصفحة الحالية تبقى مخفية وتعمل كما هي. نقرأ سؤالها، ونضغط أزرارها بإجابة الطالب الأولى،
     فتصحّح هي وتحفظ (النقاط، والإتقان، ومراجعة الأخطاء، وسجلّ الإجابات) بلا أي نسخة ثانية من حسابها. لا كتابة في مفاتيح التقدّم هنا. */
(function(){
'use strict';
const M=location.pathname.match(/\/(g[68])\/(math|english|arabic|science)\//);if(!M||window.BL_UP)return;
const G=M[1],SUB=M[2],CODE=G+'-'+SUB,D=document,$=(s,r)=>(r||D).querySelector(s),$$=(s,r)=>[...(r||D).querySelectorAll(s)];
const ar=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]),latin=s=>String(s).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const chunk=(a,n)=>{const o=[];for(let i=0;i<a.length;i+=n)o.push(a.slice(i,i+n));return o};
const el=h=>{const t=D.createElement('template');t.innerHTML=h;return t.content.firstElementChild};
const SPK='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const page=()=>$('#app .page')||$('#app');
const figs=(r,s)=>$$(s,r).map(f=>{const i=$('img',f),c=$('figcaption',f);return{src:i.getAttribute('src'),cap:c?c.textContent.trim():i.alt||''}});
/* صفحات من الكتاب داخل الخطوة، لا خلف زر الكتاب، حين يكون الشرح نفسه في الصفحة. */
const pics=a=>'<div class="pages">'+a.map(x=>'<figure><a href="'+esc(x.src)+'" target="_blank" rel="noopener"><img src="'+esc(x.src)+'" alt="'+esc(x.cap)+'" loading="lazy" decoding="async"></a><figcaption>'+esc(x.cap)+'</figcaption></figure>').join('')+'</div>';
const UP=window.BL_UP={ui:null};

// ———— اكتمال الدروس كما يحسبه learner.js: للشجرة والنجوم في شاشة النهاية ————
const states=()=>{try{return LEARNER.lessonStates(CODE,LEARNER.read(CODE)).lessons}catch(e){return{}}};
UP.stage=()=>{const s=states(),n=UP.les.length,d=UP.les.filter(l=>s[l.id]&&s[l.id].done).length,p=n?d/n:0;return !d?0:p>=.7?4:p>=.4?3:p>=.15?2:1};
const starsOf=pc=>window.LEARNER&&LEARNER.starsOf?LEARNER.starsOf(pc>=80,pc):pc>=90?3:pc>=80?2:pc>0?1:0;
const goBtn=(h,t)=>'<a class="btn cta" href="'+h+'">'+t+UP.ui.ic('next')+'</a>';
/* نتيجة التدريب أو الاختبار في الرياضيات والإنجليزية. الإتقان ٨٠٪ في المادتين. */
function result(o,n,ok,xp,s0,was){
 const pc=Math.round(ok/n*100),l=o.les,nx=l&&!l.found&&UP.les[UP.les.indexOf(l)+1],now=UP.stage(),z={more:l&&!l.found?UP.more(l):[]};
 if(l)UP.ui.place(l.id);
 if(o.kind==='test'){z.stars=starsOf(pc);z.top=pc>=80?(l?'ممتاز! أتقنت الدرس':'ممتاز! نجحت في اختبار الوحدة'):pc>=50?'اقتربت، ونكمل معًا':'خطوة جيدة، ونكمل معًا';
  z.note=pc<80?(was>=80?'نتيجتك الأفضل '+ar(was)+'٪ محفوظة.':'النجاح من ٨٠٪. نتدرّب قليلًا، ثم نعيد الاختبار.'):was>pc?'نتيجتك الأفضل '+ar(was)+'٪ محفوظة.':'';
  z.next=pc>=80?(nx?goBtn(UP.href(nx),'الدرس التالي'):l&&l.found?goBtn('#/found','كل المراحل'):''):l?goBtn(UP.practice(l),'نتدرّب أولًا'):''}
 else{z.stars=-1;z.top=pc>=60?'أحسنت! أتممت التدريب':'أتممت التدريب، وكل محاولة تقرّبك';z.note=l&&!(states()[l.id]||{}).done?'بقي اختبار قصير من '+(SUB==='math'?'٨':'١٠')+' أسئلة، وبه يكتمل الدرس.':'';z.next=l?goBtn(UP.test(l),'إلى الاختبار'):''}
 return{n,pc,ok,xp,was:o.kind==='test'?was:0,grew:o.kind==='test'&&now>s0?now:0,z}}

// ———————————————— العربية ————————————————
if(SUB==='arabic'){
 const A=window.APP,ORD=['read','poem','grammar','balagha','imla','khatt','taabir'],SEC={read:'القِراءَة',poem:'النَّصُّ الشِّعْرِيّ',grammar:'القَواعِد',balagha:'البَلاغَة',imla:'الإِمْلاء',khatt:'الخَطّ',taabir:'التَّعْبير'};
 const name=u=>(u.made&&u.name)||(u.sec.read&&u.sec.read.t)||u.name||'';
 UP.les=[];(window.UNITS||[]).forEach(u=>{const v={id:u.id,t:name(u),raw:u,les:[]};ORD.forEach(k=>{const s=u.sec[k];if(!s)return;const l={id:u.id+':'+k,k,u:v,t:SEC[k],log:SEC[k]+' — '+v.t,h:s.t||SEC[k],pts:s.pts||[],terms:s.voc||[]};v.les.push(l);UP.les.push(l)})});
 const at=id=>UP.les.find(l=>l.id===id);
 UP.idOf=(id,k)=>{const f=at(id+':'+k)||UP.les.find(l=>l.u.id===id);return f?f.id:''};
 UP.href=l=>'#/u/'+l.id.replace(':','/');
 UP.questions=l=>A.gen.secQs(l.u.raw,l.k);
 UP.harvest=l=>{const p=page(),b=$('.split>div',p);return{l,t:l.h,pts:$$('.pts',b).slice(0,1).flatMap(u=>[...u.children].map(x=>x.innerHTML)),voc:$('.voc',b),ex:[],bq:[],acts:[],vis:null,book:figs(p,'.bookcol figure'),links:[],note:'',src:'',body:b,mark:!!$('#mark',p)||!UP.questions(l).length}};/* أربعة أقسام للمراجعة زرّها «تمرّن» بلا أسئلة خلفه، فتُنهى كقسم بلا أسئلة */
 /* قسم بلا أسئلة: الحساب نفسه في زر «أنهيت هذا القسم» بملف ar.js (٧٠، و١٥ نقطة مرة واحدة). */
 UP.mark=l=>{const S=A.S,first=S.done[l.id]==null,s0=S.xp;if(!(S.done[l.id]>=70))S.done[l.id]=70;if(first)A.addXP(15);else A.save();A.hdr();A.checkAch();
  const nx=UP.les[UP.les.indexOf(l)+1];return{n:0,pc:S.done[l.id],ok:0,xp:S.xp-s0,grew:0,z:{stars:-1,top:'أحسنت! أنهيت '+l.t,note:first?'':'هذا القسم مكتمل من قبل.',next:nx?goBtn(UP.href(nx),'القسم التالي'):''}}};
 UP.steps=(l,p)=>{
  const b=p.body,kick=l.t+(l.u.t&&l.u.t!==l.h?'، '+esc(l.u.t):''),o=[],x=s=>o.push(Object.assign({k:'x',kick},s)),book=p.book.length?pics(p.book):'';
  if(l.k==='read'){
   const ps=$$('.txt>p',b);let g=[],n=0;const gs=[];ps.forEach(y=>{const c=y.textContent.length;if(n&&n+c>1100){gs.push(g);g=[];n=0}g.push(y);n+=c});if(g.length)gs.push(g);
   if(!gs.length)x({g:'النص',h:esc(l.h),html:'<p>نقرأ هذا الدرس من صفحة الكتاب نفسها، بضبطها الكامل.</p>'+book});
   gs.forEach((q,i)=>x({g:'النص',h:i?esc(l.h)+' <small>('+ar(i+1)+' من '+ar(gs.length)+')</small>':esc(l.h),cls:'read',nodes:[Object.assign(D.createElement('div'),{className:'txt'})],init(r){$('.txt',r).append(...q)}}))}
  else if(l.k==='poem'){const v=$('.verse',b),f=$('.free',b);x({g:'النص',h:esc(l.h),cls:'read',nodes:v?[v.parentNode]:f?[f]:null,html:v||f?'':'<p>نقرأ هذه القصيدة من صفحات الكتاب كما كُتبت، بضبطها الكامل.</p>'+book})}
  else{
   x({g:'الفكرة',h:esc(l.h),html:(p.pts.length?'<ul class="idea pts">'+p.pts.map(t=>'<li>'+t+'</li>').join('')+'</ul>':'')});
   if(l.k==='khatt'){const c=$('.padw',b);if(c)x({g:'التدريب',kick:l.t,h:'اكتب فوق الحروف الباهتة',html:'<p class="mut">بإصبعك أو بالقلم، ثم قارن بنموذج الكتاب.</p>',nodes:[c]})}
   if(l.k==='taabir')x({g:'التدريب',kick:l.t,h:'قبل أن تكتب',html:'<ul class="idea pts"><li>أقرأ المطلوب في الكتاب جيدًا.</li><li>أرتّب أفكاري: مقدمة، وعرض، وخاتمة.</li><li>أستخدم علامات الترقيم في مواضعها.</li><li>أراجع الإملاء، ولا سيما الهمزات والتاء.</li></ul>'});
   if(book)x({g:'الكتاب',kick:l.t,h:'نقرأ من الكتاب',html:book})}
  if(p.voc&&p.voc.children.length)o.push({k:'terms',g:'المفردات'});
  return o};
}

// ———————————————— العلوم ————————————————
if(SUB==='science'){
 const A=window.APP;UP.les=A.gen.LES;UP.tests=1;
 UP.href=l=>'#/u/'+l.id;UP.questions=l=>A.gen.lesQs(l);
 UP.harvest=(l,base)=>{const p=page(),o=base(l);o.ex=[];o.bq=[];o.vis=null;o.book=figs(p,'.split figure');
  o.act=$$('.split>div',p).slice(1).flatMap(d=>[...d.children].filter(c=>c.matches('.card'))).map(c=>({t:$('b',c).textContent,pg:($('.tag',c)||{}).textContent||'',f:figs(c,'figure')}));return o};
 UP.steps=(l,p)=>{const o=[{k:'idea'}];
  if(p.voc&&p.voc.children.length)o.push({k:'terms'});
  if(l.sim)o.push({k:'x',g:'التجربة',kick:'من المختبر',h:'جرّب بنفسك',cls:'simb',html(){// صفحة المختبر الحالية تبني المحاكاة، ونأخذ منها اللوح وحده
    const t=el('<div>'+UP.ui.old.l(l.sim)+'</div>'),b=$('.lab',t),h=$('h2',t),n=$('.source-note',t);return b?'<p class="simn">'+esc(h?h.textContent:'')+'</p>'+b.outerHTML+(n?'<p class="mut small">'+esc(n.textContent)+'</p>':''):''},
   init(r){if($('#sim',r))UP.ui.old.al(l.sim)},leave(){if(A.stopSim)A.stopSim()}});
  if(p.act.length)o.push({k:'x',g:'الأنشطة',kick:'من كتاب الطالب',h:'أنشطة الكتاب وأشكاله',html:p.act.map(a=>'<section class="stage"><p class="prob">'+esc(a.t)+'</p><p class="mut small">كتاب الطالب '+esc(a.pg)+'</p>'+(a.f.length?pics(a.f):'')+'</section>').join('')});
  return o};
}

// ———————————————— الرياضيات ————————————————
if(SUB==='math'){
 const C=window.CURR,units=C.semesters.flatMap(s=>s.units),num=UP.latin=s=>+latin(s).replace(/[^\d]/g,'')||0;
 UP.les=units.flatMap(u=>{const v={id:u.id,t:u.title,les:[]};v.les=u.lessons.filter(l=>!l.review).map(l=>({id:l.id,t:l.title,u:v,raw:l}));return v.les});
 UP.les.forEach(l=>{const c=(window.CONTENT||{})[l.id]||{};l.pts=[c.t].concat(c.r||[]).filter(Boolean);l.terms=[]});
 const at=id=>UP.les.find(l=>l.id===id),dec=s=>{try{return decodeURIComponent(s)}catch(e){return s}};
 UP.app={esc,ar,pick:a=>a[Math.floor(Math.random()*a.length)],shuffle:mix,digits(){},hdr(){},say:()=>'',toast:t=>window.FX&&FX.toast(esc(t))};
 UP.href=l=>'#/lesson/'+l.id;UP.practice=l=>'#/practice/'+l.id;UP.test=l=>'#/quiz/'+l.id;
 UP.lessonOf=h=>{const m=h.match(/^#\/lesson\/([^/?#]+)/);return m&&at(dec(m[1]))};
 UP.more=l=>{const T=window.LAB&&LAB.T||{},c=(window.CONTENT||{})[l.id]||{},o=Object.entries(T).filter(([k,t])=>t.skills.includes(l.id)||(c.tools||[]).includes(k)).map(([k,t])=>({h:'#/lab/'+k,t:'المختبر: '+t.title}));if(c.vill)o.push({h:'#/village/'+c.vill,t:'فصل القرية المرتبط بالدرس'});return o};
 /* صوت الجملة: التسجيلات نفسها في narration.js، وزرّ عند كل جملة بدل قراءة الدرس كله. */
 let au=null,on=null;const hush=()=>{if(au){au.pause();au=null}if(on){on.classList.remove('playing');on=null}};
 const say=(l,k)=>{const N=window.MATH_NARR;return N&&(N.L[l.id]||[]).includes(k)?'<button type="button" class="say" data-nk="'+k+'" data-l="'+esc(l.id)+'" aria-label="استمع">'+SPK+'</button>':''};
 D.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#bl .say[data-nk]');if(!b)return;const same=b===on;hush();if(same)return;const N=MATH_NARR,k=b.dataset.l+'/'+b.dataset.nk;au=new Audio((N.at||{})[k]||N.base+k+'.mp3');on=b;b.classList.add('playing');au.onended=au.onerror=hush;const p=au.play();if(p&&p.catch)p.catch(hush)});
 UP.harvest=l=>{const p=page(),c=$('.teach',p),t=s=>{const e=$(s,p);return e?e.textContent.trim():''},pair=s=>c?$$(s,c).map(e=>{const b=$('b',e),q=b?b.innerHTML:'',r=e.cloneNode(true);if(r.firstChild)r.firstChild.remove();return{q,a:r.innerHTML,k:e.dataset.nk}}):[];
  const nr=$('#narr',p);if(nr)nr.remove();/* وإلا بدأت قراءة الدرس كله وحدها */
  const o={l,t:l.t,pts:[],voc:null,ex:pair('.ex[data-nk^=ex]'),err:pair('.ex.err'),bq:[],acts:[],vis:null,links:UP.more(l),note:'',src:''};
  o.goal=t('[data-nk=goal]');o.idea=c?($('[data-nk=idea]',c)||{}).innerHTML||'':'';o.rules=c?$$('.rule',c).map(e=>({t:e.innerHTML,k:e.dataset.nk})):[];o.act=c?($('[data-nk=act]',c)||{}).innerHTML||'':'';o.pg=c?t('.teach .pgref').replace(/^.*?:\s*/,''):'';o.fig=c?figs(c,'.bkfig figure'):[];o.book=[];
  if(!c)o.soon=$$('.card>.soon~ul>li',p).map(x=>x.innerHTML);
  const w=$$('.card',p).find(x=>/أخطاء شائعة/.test(($(':scope>h3',x)||{}).textContent||''));o.mis=w?$$('li',w).map(x=>x.innerHTML):[];
  const k=$$('.card.fb.bad a.chip',p);o.first=k.map(a=>'<a class="btn line sm" href="'+esc(a.getAttribute('href'))+'">'+esc(a.textContent.trim())+'</a>').join('');
  const v=$('.visual-lesson',p);if(v){o.vis=D.createElement('div');o.vis.append(v)}
  return o};
 UP.steps=(l,p)=>{const o=[],x=s=>o.push(Object.assign({k:'x',leave:hush},s)),un=esc(l.u.t.replace(/^الوحدة [^:]+:\s*/,'')),rv=(e,s)=>'<section class="stage"><p class="prob">'+e.q+'</p><details><summary>'+s+'</summary><div class="sol">'+e.a+' '+say(l,e.k)+'</div></details></section>';
  x({g:'الفكرة',kick:'الرياضيات، '+un,h:esc(l.t),html:(p.first?'<section class="hint"><b>يسهّل هذا الدرس أن تراجع قبله:</b><div class="rowb">'+p.first+'</div></section>':'')+(p.goal?'<p class="lead">'+esc(p.goal)+' '+say(l,'goal')+'</p>':'')+(p.idea?'<section class="card one"><p>'+p.idea+'</p>'+say(l,'idea')+'</section>':'')+(p.soon&&p.soon.length?'<ul class="idea pts">'+p.soon.map(t=>'<li>'+t+'</li>').join('')+'</ul>':'')+(p.fig.length?pics(p.fig):'')+(p.pg?'<p class="mut small">الكتاب المدرسي: '+esc(p.pg)+'</p>':'')});
  if(p.rules.length)x({g:'الفكرة',kick:'القاعدة',h:'القاعدة كما في الكتاب',html:'<ul class="idea pts">'+p.rules.map(r=>'<li>'+r.t+' '+say(l,r.k)+'</li>').join('')+'</ul>'});
  if(p.vis)o.push({k:'vis',g:'الشرح'});
  if(p.act)x({g:'الشرح',kick:'نشاط',h:'نشاط من الكتاب',html:'<section class="stage"><p>'+p.act+'</p>'+say(l,'act')+'</section>'});
  const gs=chunk(p.ex,3);gs.forEach((g,i)=>x({g:'الأمثلة',kick:'أمثلة محلولة'+(gs.length>1?'، '+ar(i+1)+' من '+ar(gs.length):''),h:'فكّر أولًا، ثم اكشف الحل',html:g.map(e=>rv(e,'اكشف الحل')).join('')}));
  if(p.err.length||p.mis.length)x({g:'الأمثلة',kick:'أناقش الخطأ',h:p.err.length?'أين الخطأ في هذا الحل؟':'أخطاء ننتبه لها',html:p.err.map(e=>rv(e,'اكشف الخطأ')).join('')+(p.mis.length?(p.err.length?'<h2>أخطاء شائعة في هذه الوحدة</h2>':'')+'<ul class="dots">'+p.mis.map(t=>'<li>'+t+'</li>').join('')+'</ul>':'')});
  return o};
 // المحرّك: renderItem في app.js يرسم السؤال في #pbox أو #qbox وزرّه في #checkbar.
 let o=null,N=0,okN=0,bad=false,qi=0,s0=0,was=0,xp0=0;
 const box=()=>$('#pbox')||$('#qbox'),chk=()=>$('#checkbar #chk'),idx=()=>Math.round(parseFloat(($('#lbar')||{style:{}}).style.width||0)*N/100);
 const rest=h=>{const i=h.indexOf('<br>');return i<0?'':h.slice(i+4)},plain=h=>{const d=D.createElement('div');d.innerHTML=h;return d.textContent.trim()};
 function read(){
  const b=box(),e=b&&$('.q',b);if(!e)return null;const c=e.cloneNode(true),im=$('img',c),k=$('.qkind',b),st=k&&latin(k.textContent).match(/خطوة (\d+) من (\d+)/);if(im)im.remove();
  return{q:c.innerHTML,html:1,img:im?im.getAttribute('src'):'',tip:!!$('#hintb',b),step:st?'، خطوة '+ar(st[1])+' من '+ar(st[2]):'',oo:$$('.choice',b).map(x=>({t:x.innerHTML,ok:false}))}}
 UP.drive={
  match(h){const m=h.match(/^#\/(practice|quiz)\/([^/?#]+)/);if(!m)return null;const id=dec(m[2]),l=at(id),u=units.find(x=>x.id===id);if(!l&&!(u&&m[1]==='quiz'))return null;
   return{kind:m[1]==='quiz'?'test':'practice',key:id,les:l,unit:u,free:m[1]!=='quiz',title:(l?(m[1]==='quiz'?'اختبار: ':'تدريب: ')+l.t:'اختبار الوحدة: '+u.title.replace(/^الوحدة [^:]+:\s*/,'')),parts:l?{l,book:[]}:null}},
  open(x){o=x;const k=x.unit?x.unit.lessons.filter(l=>!l.review).length:0;N=x.kind!=='test'?10:x.les?8:Math.min(16,Math.max(10,2*k));okN=0;bad=false;s0=UP.stage();const s=states()[x.key];was=s&&s.score||0;xp0=0;const q=read();if(!q)return null;qi=idx();return{q,qi,n:N}},
  answer(q,sel){const c=$$('.choice',box());if(!c[sel])return;c[sel].click();chk().click();c.forEach((y,i)=>{q.oo[i].ok=y.classList.contains('ok')});const h=$('#checkbar .sh-b').innerHTML;q.note='';
   if(q.oo[sel].ok)q.note=h;else{bad=true;const m=rest(h);q.note=m;const t=$('#hintb');if(t)t.click();q.whys=[plain(m),plain(($('#hintt .fb')||{}).innerHTML||'')]}
   q.after=()=>q.note?'<p>'+q.note+'</p>':''},
  tip(){const t=$('#hintb');if(t)t.click();return plain(($('#hintt .fb')||{}).innerHTML||'')},
  next(){chk().click();const d=$('.done-screen',box());
   if(d){if(!bad)okN++;const v=$$('.dstat b',d).map(x=>num(x.textContent));return{end:1,ok:okN,res:result(o,N,okN,v[0]||0,s0,was)}}
   const i=idx();if(i!==qi){if(!bad)okN++;bad=false;qi=i}return{q:read(),qi,ok:okN}}};
}

// ———————————————— الإنجليزية ————————————————
if(SUB==='english'){
 const E=window.ENC,EN=t=>'<span dir="ltr" lang="en">'+esc(t)+'</span>',AUB=(t,v,label)=>'<button class="au'+(label?' wide':'')+'" type="button" data-say="'+esc(t)+'"'+(v?' data-v="'+esc(v)+'"':'')+' aria-label="استمع: '+esc(t)+'">'+SPK+(label?'<span>'+label+'</span>':'')+'</button>';
 UP.les=E.units.map(u=>({id:u.id,t:u.title,u:{id:u.id,t:'الوحدة '+ar(u.n),les:[]},raw:u,pts:u.grammar.map(g=>g.ar||'').filter(Boolean),terms:u.vocab.map(w=>[w.en,w.ar])}));
 UP.les.forEach(l=>l.u.les.push(l));
 /* مراحل التأسيس: ليست من دروس الكتاب ولا تُحسب معها، لكن تدريبها واختبارها في الشاشة نفسها. */
 const fnd=(E.found||[]).map(f=>({id:f.id,t:f.ar,found:1,u:{id:'found',t:'التأسيس',les:[]},raw:f,pts:[],terms:(f.items||[]).filter(x=>x.ar).map(x=>[x.en,x.ar])}));fnd.forEach(f=>f.u.les.push(f));
 const at=id=>UP.les.find(l=>l.id===id),any=id=>at(id)||window.BL_ACTUP&&fnd.find(l=>l.id===id);
 const digits=r=>{const w=D.createTreeWalker(r,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest('.ltr,[dir=ltr],[lang=en],svg,input')||/[A-Za-z]/.test(n.nodeValue)?2:/\d/.test(n.nodeValue)?1:2}),a=[];while(w.nextNode())a.push(w.currentNode);a.forEach(n=>{n.nodeValue=ar(n.nodeValue)})};
 UP.app={esc,ar,pick:a=>a[Math.floor(Math.random()*a.length)],shuffle:mix,digits,hdr(){},say:()=>'',toast:t=>window.FX&&FX.toast(esc(t))};
 UP.href=l=>'#/u/'+l.id;UP.practice=l=>'#/p/'+l.id+'/mix';UP.test=l=>'#/q/'+l.id;
 UP.lessonOf=h=>{const m=h.match(/^#\/u\/([^/?#]+)/);return m&&at(m[1])};
 UP.more=l=>{const u=l.raw,o=[],a=(h,t)=>o.push({h,t});if((window.EN_TASKS||{})[l.id])a('#/x/'+l.id,'مهارات الوحدة من حصص الكتاب');a('#/p/'+l.id+'/listen','استمع واختر');a('#/p/'+l.id+'/spell','استمع واكتب');if(u.dialogues.length)a('#/p/'+l.id+'/order','رتّب الحوار');if(u.vocab.length)a('#/w/'+l.id+'/0','نطق الكلمات');if(u.vocab.length||u.sentences.length||u.dialogues.length)a('#/s/'+l.id,'نطق الجمل');return o};
 const speed=()=>{const r=AU.rate();return'<div class="speed" role="group" aria-label="سرعة الصوت"><button type="button" data-rate="1" class="'+(r>=1?'on':'')+'">سرعة عادية</button><button type="button" data-rate="0.75" class="'+(r<1?'on':'')+'">أبطأ</button></div>'};
 const hush=()=>{try{AU.stop()}catch(e){}};
 const all=(b,lines)=>{if(b.dataset.on){b.dataset.on='';hush();return}b.dataset.on=1;b.classList.add('playing');AU.playSeq(lines,{stopped:()=>!b.dataset.on}).then(()=>{b.dataset.on='';b.classList.remove('playing')})};
 UP.harvest=l=>{const p=$('#app'),c=re=>$$('.card',p).find(x=>{const h=$('h2',x);return h&&re.test(h.textContent)});
  return{l,t:l.t,pts:[],voc:null,ex:[],bq:[],acts:[],vis:null,links:UP.more(l),note:'',src:'',book:figs(p,'figure.bk'),words:$('#pv',p)?$$('.vlist>li',$('#pv',p).closest('.card')):[],dlg:$$('.dlg-en',p),txt:$$('.card.rd',p),sen:c(/جمل مهمة/),ev:c(/عبارات يومية/),gr:c(/القواعد/),pr:c(/النطق/),fn:$$('p.fn',p),off:$('#offl',p)}};
 UP.steps=(l,p)=>{const o=[],x=s=>o.push(Object.assign({k:'x',leave:hush},s)),u=l.raw,strip=n=>{const h=$('h2',n);if(h)h.remove();return n};
  x({g:'الوحدة',kick:'الإنجليزية، '+l.u.t,h:'<bdi dir="ltr" lang="en">'+esc(l.t)+'</bdi>',html:'<p class="mut small">'+'الكتاب <bdi dir="ltr" lang="en">'+G[1]+(u.sem===1?'A':'B')+'</bdi>'+(u.page?'، صفحة '+ar(esc(u.page)):'')+'</p>',nodes:p.fn.concat(p.off?[p.off]:[])});
  p.words.forEach(li=>{const a=$('.lp',li);if(a)a.remove()});
  const ws=chunk(p.words,6);ws.forEach((g,i)=>x({g:'الكلمات',kick:'كلمات الوحدة'+(ws.length>1?'، '+ar(i+1)+' من '+ar(ws.length):''),h:'اسمع الكلمة، ثم قلها',html:'<div class="tools"><button type="button" class="btn line sm" data-all>'+SPK+'استمع إلى الكل</button>'+speed()+'</div><ul class="vlist"></ul>',init(r){$('.vlist',r).append(...g);$('[data-all]',r).onclick=e=>all(e.currentTarget,u.vocab.slice(i*6,i*6+6).map(w=>({en:w.en})))}}));
  p.dlg.forEach((n,i)=>{const h=u.dialogues[i]&&u.dialogues[i].title;x({g:'الحوار',kick:'حوار',h:h?EN(h):'نستمع إلى الحوار',html:speed(),nodes:[strip(n)]})});
  p.txt.forEach((n,i)=>{const h=u.texts[i]&&u.texts[i].title;x({g:'النص',kick:'نص القراءة',h:h?EN(h):'نقرأ النص',html:speed(),nodes:[strip(n)]})});
  if(p.sen)x({g:'الجمل',kick:'جمل الوحدة',h:'جمل مهمة',html:speed(),nodes:[strip(p.sen)]});
  if(p.ev)x({g:'الجمل',kick:'جمل الوحدة',h:'عبارات يومية',html:speed(),nodes:[strip(p.ev)]});
  if(p.gr){const tags=$('.chips-en',p.gr),link=$('a.btn',p.gr);$$('.gr',p.gr).forEach((n,i)=>{const b=$('b',n),h=b?b.textContent:'القواعد',lt=/^[^\u0621-\u064A]*[A-Za-z]/.test(h);if(b)b.remove();x({g:'القواعد',kick:'القواعد',h:lt?EN(h):esc(h),nodes:(i||!tags?[]:[tags]).concat([n])})});if(link)link.remove()}
  if(p.pr)x({g:'القواعد',kick:'النطق',h:'نتدرّب على الصوت',html:speed(),nodes:[strip(p.pr)]});
  return o};
 // أسئلة الكتابة والترتيب: lesson.js يعرض w ويسأله عن الجواب.
 const norm=s=>String(s).toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim(),sp=s=>AU.norm(s).replace(/[^a-z0-9' ]/g,'').replace(/\s+/g,' ').trim();
 const typed=q=>()=>{let i=null;const w={answer:q.ans,
  html:()=>'<input class="spin" dir="ltr" lang="en" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="اكتب ما سمعته" placeholder="type here">'+(q.hint?'<p class="mut small">المعنى: '+esc(q.hint)+'</p>':''),
  mount(r,ready){i=$('input',r);i.oninput=()=>ready(!!i.value.trim());try{i.focus({preventScroll:true})}catch(e){}},value:()=>i.value,right:()=>sp(i.value)===sp(q.ans),again(){i.focus();i.select()},
  hint:()=>/\s/.test(q.ans.trim())?'<b>اسمعها مرة ثانية ببطء، ثم راجع كل كلمة.</b>':'<b>تبدأ الكلمة بالحرف <bdi dir="ltr" lang="en">'+esc(q.ans.trim()[0])+'</bdi>، وعدد حروفها '+ar(q.ans.replace(/[^A-Za-z]/g,'').length)+'.</b>',
  show(ok){i.disabled=true;i.classList.add(ok?'yes':'not')}};return w};
 const sorted=(q,kind)=>()=>{const items=kind==='build'?q.tiles.map(t=>({t})):q.lines.map(l=>({t:l.en,sp:l.sp})),deck=kind==='build'?items.map((_,i)=>i):(q.ord||mix(items.map((_,i)=>i))),picked=[];let r=null,ready=()=>{},lock=false;
  const btn=(i,on,k)=>'<button type="button" class="tl" dir="ltr" lang="en" data-'+(on?'k':'n')+'="'+(on?k:i)+'"'+(!on&&picked.includes(i)?' hidden':'')+'>'+(items[i].sp?'<b>'+esc(items[i].sp)+':</b> ':'')+esc(items[i].t)+'</button>';
  const draw=()=>{$('.ansl',r).innerHTML=picked.map((i,k)=>btn(i,1,k)).join('');$('.bank',r).innerHTML=deck.map(i=>btn(i)).join('');ready(picked.length===items.length);$$('.tl',r).forEach(b=>b.onclick=()=>{if(lock)return;if(b.dataset.k!=null)picked.splice(+b.dataset.k,1);else{const i=+b.dataset.n;picked.push(i);if(kind==='order')AU.play(items[i].t,{voice:items[i].sp})}draw()})};
  const text=()=>picked.map(i=>items[i].t).join(' '),right=()=>kind==='build'?norm(text())===norm(q.ans):picked.every((v,i)=>v===i);
  const good=()=>{let n=0;if(kind==='build'){const a=norm(q.ans).split(' '),b=norm(text()).split(' ');while(n<a.length&&a[n]===b[n])n++}else while(picked[n]===n)n++;return n};
  return{answer:kind==='build'?q.full||q.ans:'',html:()=>'<p class="mut small">اضغط على '+(kind==='build'?'الكلمات':'الجمل')+' بالترتيب. اضغط عليها مرة ثانية لترجع.</p><div class="ansl'+(kind==='order'?' col':'')+'" dir="ltr" role="group" aria-label="ترتيبك"></div><div class="bank'+(kind==='order'?' col':'')+'" dir="ltr" role="group" aria-label="'+(kind==='build'?'الكلمات':'الجمل')+'"></div>',
   mount(e,f){r=e;ready=f;draw()},value:()=>picked.slice(),right,again(){},
   hint(){const n=good(),w=kind==='build'?(q.full||q.ans).trim().split(/\s+/)[0].replace(/[^A-Za-z0-9’']+$/,''):'';return n?'<b>'+(kind==='build'?(n===1?'الكلمة الأولى في مكانها.':'أول '+ar(n)+' كلمات في مكانها.'):(n===1?'الجملة الأولى في مكانها.':'أول '+ar(n)+' جمل في مكانها.'))+' راجع ما بعدها.</b>':kind==='build'?'<b>تبدأ الجملة بالكلمة <bdi dir="ltr" lang="en">'+esc(w)+'</bdi>.</b>':'<b>اسمع الحوار مرة ثانية، وانتبه لمن يبدأ الكلام.</b>'},
   show(ok){lock=true;$$('.tl',r).forEach(b=>{b.disabled=true});$('.ansl',r).classList.add(ok?'yes':'not')}}};
 let o=null,s0=0,xp0=0,was=0;const old=s=>$('#app '+s),ses=()=>EN_APP.ses();
 function read(){
  const s=ses(),q=s&&s.qs[s.i];if(!q||!old('.qcard-en'))return null;const arA=/[\u0600-\u06FF]/.test(q.ans||''),pic=q.type==='pic',full=q.type==='order'?q.lines.map(l=>(l.sp?l.sp+': ':'')+l.en).join('\n'):pic?q.full:arA?(q.audio||q.en):(q.full||q.ans);
  const r={q:esc(q.prompt),les:at(q.u)?q.u:'',top:(q.audio?'<div class="tools">'+AUB(q.audio,'','استمع')+speed()+'</div>':'')+(q.type==='order'?'<div class="tools"><button type="button" class="btn line sm" data-dlg>'+SPK+'استمع إلى الحوار</button>'+speed()+'</div>':'')+(q.en?'<p class="qq qen" dir="ltr" lang="en">'+esc(q.en).replace('___','<span class="gap">_____</span>')+'</p>':''),raw:q};
  if(q.type==='spell')r.mk=typed(q);else if(q.type==='build'||q.type==='order')r.mk=sorted(q,q.type);
  if(r.mk){r.w=r.mk();r.oo=[]}
  else{r.dir=arA||pic?'':'ltr';r.html=pic?1:0;r.oo=q.opts.map((t,i)=>({ok:t===q.ans,t:pic?'<img src="bookimg/'+esc(t)+'" alt="" decoding="async">':t,l:pic?'الصورة '+ar(i+1):''}))}
  r.rev=(q.en?'<bdi dir="ltr" lang="en">'+esc(q.en).replace('___','_____')+'</bdi> ':'')+(pic?EN(q.full):arA?esc(q.ans):q.type==='order'?EN(full).replace(/\n/g,'<br>'):q.en&&q.full?EN(q.full):EN(q.ans));
  r.shown=arA?esc(q.ans):q.type==='order'?'':EN(full);
  r.after=ok=>'<div class="corr">'+(q.type==='order'?(ok?'':'<p dir="ltr" lang="en">'+esc(full).replace(/\n/g,'<br>')+'</p>'):AUB(q.type==='spell'?q.ans:full)+(ok||arA?EN(full)+(arA&&ok?' <b>= '+esc(q.ans)+'</b>':''):''))+'</div>'+(!ok&&r.typed?'<p>كتبت: '+EN(r.typed)+'</p>':'')+(!ok&&r.why2?'<p>'+esc(r.why2)+'</p>':'');
  return r}
 D.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#bl [data-dlg]');if(!b)return;const r=UP.ui.run(),q=r&&r.qs&&r.qs[r.qi];if(q&&q.raw)all(b,q.raw.lines.map(l=>({en:l.en,voice:l.sp})))});
 const MODE={mix:'تدريب',listen:'استماع',spell:'إملاء',order:'ترتيب الحوار',grammar:'قواعد'};
 UP.drive={
  match(h){const m=h.replace(/\?.*$/,'').match(/^#\/([pq])\/([^/]+)(?:\/(\w+))?$/),l=m&&any(m[2]);if(!l||m[1]==='p'&&m[3]&&!MODE[m[3]])return null;const t=m[1]==='q';return{kind:t?'test':'practice',key:l.id,les:l,title:(t?'اختبار: ':MODE[m[3]||'mix']+': ')+l.t,parts:{l,book:[]}}},
  open(x){o=x;s0=UP.stage();xp0=EN_APP.S().xp||0;const s=states()[x.key];was=s&&s.score||0;const q=read();return q&&{q,qi:ses().i,n:ses().qs.length}},
  answer(q,v){const t=q.raw.type,mine=$$('#bl .opt');
   mine.forEach(b=>b.classList.remove('opt'));/* answer في app.js يلوّن ويقفل كل .opt في الصفحة، فلا يصل إلى خياراتنا */
   if(t==='spell'){q.typed=v;old('#sp').value=v;old('#chk').click()}
   else if(t==='build'||t==='order'){v.forEach(i=>{const b=old((t==='build'?'.tile-en':'.oline')+':not(.in)[data-i="'+i+'"]');if(b)b.click()});if(t==='order')hush();old('#chk').click()}
   else{const g=q.raw.opts[v];q.why2=q.raw.why&&q.raw.why[g]||'';q.whys=[q.why2,q.raw.audio?'استمع مرة ثانية بالسرعة الأبطأ، وانتبه لأول صوت في الكلمة.':''];old('.opt[data-i="'+v+'"]').click()}
   mine.forEach(b=>b.classList.add('opt'))},
  tip:()=>'',
  next(){const s=ses();old('#nx').click();if(s.i<s.qs.length)return{q:read(),qi:s.i,ok:s.ok};return{end:1,ok:s.ok,res:result(o,s.qs.length,s.ok,(EN_APP.S().xp||0)-xp0,s0,was)}}};
}
})();
