// محرّك دروس عامّ للصفوف الجديدة: الرحلة، الدرس (الأفكار، المفاهيم، أمثلة محلولة)، التدريب المولّد، المغامرات، الورشة.
(function(){
'use strict';
const A=window.APP,U=window.UNITS,C=window.CFG,MG=window.MG||{};
const {esc,ic,pick,shuffle,S,R,quiz}=A;
const ORDN=['الأولى','الثّانية','الثّالثة','الرّابعة','الخامسة','السّادسة','السّابعة','الثّامنة','التّاسعة','العاشرة','الحادية عشرة','الثّانية عشرة','الثّالثة عشرة','الرّابعة عشرة','الخامسة عشرة','السّادسة عشرة','السّابعة عشرة','الثّامنة عشرة','التّاسعة عشرة','العشرون'];const UNL=u=>{const n=parseInt(String((u&&u.id)||'').slice(1),10);return n>0?'الوحدة '+(ORDN[n-1]||n):''},UNP=(u,t)=>{const a=UNL(u);return a&&!/^\s*الوحدة\s/.test(t)?a+': '+t:t};
const LES=[];U.forEach(u=>u.les.forEach(l=>{l.u=u;LES.push(l)}));
C.sections=()=>LES.map(l=>({key:l.id,name:UNP(l.u,l.t),href:'#/u/'+l.id}));
const strip=s=>String(s).replace(/[\u064B-\u0652\u0640]/g,'').trim();
const uniqT=ts=>[...new Map(ts.map(t=>[strip(t[0]),t])).values()];

function distinct(ans,pool,n){const s=new Set([strip(ans)]),o=[];for(const x of shuffle(pool.slice())){if(!s.has(strip(x))){s.add(strip(x));o.push(x)}if(o.length===n)break}return o}
/* المشتّتات من مفاهيم الوحدة نفسها أوّلًا ثم من المادّة، وبلا إحالات الصفحات «(ص …)» في الخيارات فلا تكشف الإحالةُ الجواب أو الخطأ. */
const NOPG=s=>String(s).replace(/\s*\(ص\s[^)]*\)/g,'').trim();
function unitT(l){const u=l.u;return u&&u.les?uniqT(u.les.flatMap(x=>(x.terms||[]).map(t=>[t[0],FX(x,t[1])]))):[]}
function distinct2(ans,near,pool,n){const a=distinct(ans,near,n);return a.length>=n?a:a.concat(distinct(ans,pool.filter(x=>!a.some(y=>strip(y)===strip(x))),n-a.length))}
function termQs(l,n){const near=unitT(l);return shuffle(uniqT(l.terms||[])).slice(0,n).map((t,i)=>{const d=NOPG(FX(l,t[1]));return i%2?{q:'ما المقصود بـ«'+esc(t[0])+'»؟',o:[d,...distinct2(d,near.map(x=>NOPG(x[1])),ALLT.map(x=>NOPG(x[1])),3)],a:0,ex:t[0]+': '+FX(l,t[1])}:{q:'أيّ مفهوم يدلّ عليه التّعريف الآتي؟<br>'+esc(FX(l,t[1])),o:[t[0],...distinct2(t[0],near.map(x=>x[0]),ALLT.map(x=>x[0]),3)],a:0,ex:t[0]+': '+FX(l,t[1])}}).filter(q=>q.o.length>=3)}
function factQs(l,n){return shuffle((l.facts||[]).slice()).slice(0,n).map(f=>({q:'صواب أم خطأ؟<br>'+esc(FX(l,f[0])),o:['صواب','خطأ'],a:f[1]?0:1,keep:1,ex:f[1]?'العبارة صحيحة.':'العبارة غير صحيحة.'}))}
/* مولّدات الدرس: من المحتوى (l.gen) ومن mgen2.js (MG_EXTRA) حيث وُجد. بنك الأسئلة qbank.js (QBANK) كتبه Claude ولم يراجعه معلم بعد (2026-12-23). */
const MGX=window.MG_EXTRA||{},QB=window.QBANK||{};
const gens=l=>[...new Set((l.gen||[]).concat(MGX[l.id]||[]))].filter(k=>MG[k]);
function bankQs(l){return (QB[l.id]||[]).filter(x=>x&&x.q&&Array.isArray(x.o)&&x.o.length>=2&&Number.isInteger(x.a)&&x.a>=0&&x.a<x.o.length).map(x=>({q:esc(x.q),o:x.o.slice(),a:x.a,ex:x.ex||'',ai:1}))}
function genQs(l,n){const ks=gens(l),o=[];if(!ks.length)return o;for(let i=0;i<n;i++)o.push(MG[ks[i%ks.length]]());return o}
const P2=l=>!!l&&(l.part===2||(l.u&&l.u.part===2)||+l.pg>=1000);
const pageDigits=n=>String(n).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const printedPage=n=>String(n).replace(/[0-9٠-٩]+/g,p=>{const v=+pageDigits(p);return A.ar(v>=1000?v-1000:v)});
const PGL=(l,n)=>{const pages=String(n).match(/[0-9٠-٩]+/g)||[];return printedPage(n)+' ج'+A.ar(P2(l)||pages.some(p=>+pageDigits(p)>=1000)?2:1)};
const FX=(l,s)=>String(s).replace(/(^|[\s(«>])ص\s*([0-9٠-٩]+(?:\s*[–-]\s*[0-9٠-٩]+)?)(?:\s*ج\s*([12١٢]))?(?=$|[\s).،؛!؟»<])/g,(_,before,pages,part)=>before+'ص '+PGL(part?{part:+pageDigits(part)}:l,pages));
A.bookPage=PGL;A.bookText=FX;
const ALLT=uniqT(LES.flatMap(l=>(l.terms||[]).map(t=>[t[0],FX(l,t[1])])));
function bookQs(l){const E=(window.CFG||{}).subject==='english',W=t=>E?'<span class="ltr" dir="ltr">'+esc(t)+'</span>':esc(t);return (l.bmc||[]).map(b=>({img:b[4]||'',context:b[5]||null,html:E?1:0,q:W(FX(l,b[0]))+'<br><small class="mut">من أسئلة كتاب الطالب ص '+PGL(l,b[3])+'</small>',o:E?b[1].map(t=>W(FX(l,t))):b[1].map(t=>FX(l,t)),a:b[2],keep:b[1].length<3?0:0,ex:(b[5]&&b[5].feedback)||'الإجابة: '+FX(l,b[1][b[2]])+' (كتاب الطالب ص '+PGL(l,b[3])+')'}))}
/* اختبار الدرس يتجدّد في كل محاولة، فلا يُجتاز من الذاكرة: أسئلة الكتاب نصف الاختبار أو أكثر بقليل فقط (عيّنة عشوائية منها)،
   وأسئلة المولّدات بأعداد جديدة كل مرّة (دروس الرياضيات التي لها مولّدات)، ثم المفاهيم بالاتّجاهين والصواب والخطأ.
   وفي الجلسة نفسها تُقدَّم أسئلة الكتاب التي لم تظهر في المحاولة السابقة (LAST في الذاكرة فقط، لا يُحفظ).
   ما لا يكفي يُكمَل من الكتاب ثم من المولّدات، فطول الاختبار كما كان (١٠ إلى ١٤). دروس «الكتاب فقط» (bo) كما هي. */
const LAST=new Map(),qk=q=>String(q.q),okey=q=>strip(String(q.q).replace(/<[^>]*>/g,''))+'|'+q.o.map(o=>strip(o)).sort().join('|');
/* أسئلة مولّدة بلا تكرار داخل الاختبار، وبخيارات مختلفة: بعض المولّدات لها أسئلة قليلة ممكنة، فلا نأخذ أكثر من المختلف منها. */
function genU(l,k){const ks=gens(l),o=[],s=new Set();if(!ks.length)return o;for(let i=0;i<k*20&&o.length<k;i++){const q=MG[ks[i%ks.length]]();if(!q||!q.o||new Set(q.o.map(x=>strip(String(x)).replace(/<[^>]*>/g,'').replace(/[\s\u2066-\u2069\u200e\u200f]/g,''))).size!==q.o.length)continue;const key=okey(q);if(s.has(key))continue;s.add(key);o.push(q)}return o}
/* صواب أم خطأ لا يكرّر عبارةً موجودة في أسئلة الكتاب، فلا يكشف أحدهما الآخر. */
function freshFacts(l){const blob=(l.bmc||[]).map(b=>strip(FX(l,b[0]))+' '+b[1].map(t=>strip(FX(l,t))).join(' ')).concat((QB[l.id]||[]).map(x=>strip(x.q||'')+' '+(x.o||[]).map(t=>strip(t)).join(' '))).join(' ');return Object.assign(Object.create(l),{facts:(l.facts||[]).filter(f=>{const t=strip(FX(l,f[0])).replace(/[.،؛!؟]+$/,'');return t.length<8||!blob.includes(t)})})}
/* mark: اختبار الدرس فقط يسجّل ما عُرض من الكتاب في هذه الجلسة؛ اختبار الوحدة والمراجعات والفحوص لا تُحسب محاولة. */
function lesQs(l,mark){let bk=shuffle(bookQs(l));if(l.bo&&bk.length)return bk.slice(0,14);
 const seen=LAST.get(l.id)||new Set();bk=bk.filter(q=>!seen.has(qk(q))).concat(bk.filter(q=>seen.has(qk(q))));
 const g=gens(l).length,n=Math.max(10,Math.min(bk.length,14)),take=(a,k)=>a.splice(0,Math.max(0,k));
 const gn=g?genU(l,n):[],tf=shuffle(termQs(l,4).concat(factQs(freshFacts(l),4)));
 let qb=shuffle(bankQs(l));qb=qb.filter(q=>!seen.has(qk(q))).concat(qb.filter(q=>seen.has(qk(q))));
 /* الكتاب ٤٠٪ حين يوجد مولّد أو بنك، وإلا ٦٠٪؛ ثم المولّدات، ثم البنك، ثم المفاهيم والصواب والخطأ */
 const out=take(bk,Math.ceil(n*(g||qb.length?0.4:0.6))).concat(take(gn,Math.round(n*0.4))).concat(take(qb,Math.round(n*(g?0.2:0.4))));
 out.push(...take(tf,n-out.length));out.push(...take(qb,n-out.length));out.push(...take(bk,n-out.length));out.push(...take(gn,n-out.length));if(mark)LAST.set(l.id,new Set(out.map(qk)));
 return shuffle(out)}
A.gen={termQs,factQs,numQs:genQs,lesQs,bookQs,LES,NUM:Object.fromEntries(LES.map(l=>[l.id,gens(l)]))};
R.home=function(){return ''};
R.u=function(id){const l=LES.find(x=>x.id===id);if(!l)return R.home();S.seen[id]=1;A.save();const u=l.u;
 let h='<div class="mut small"><a href="#/home/'+(P2(l)?2:1)+'">رحلتي</a> / '+UNP(u,esc(u.t))+'</div><h2>'+esc(l.t)+'</h2><nav class="tabsec">'+u.les.map(x=>'<a href="#/u/'+x.id+'" class="'+(x.id===id?'on':'')+'">'+esc(x.t)+'</a>').join('')+'</nav>';
 h+='<div class="split"><div><div class="card"><div class="row" style="justify-content:space-between"><b>الأفكار الرّئيسة</b>'+(l.pg?'<span class="tag">كتاب الطالب ص '+PGL(l,l.pg)+'</span>':'')+'</div><ul class="pts">'+l.pts.map(p=>'<li>'+esc(FX(l,p))+'</li>').join('')+'</ul></div>'+
 ((l.terms||[]).length?'<div class="card"><b>المفاهيم</b><div class="voc">'+l.terms.map(t=>'<div><b style="font-family:Cairo;font-size:17px">'+esc(t[0])+'</b>'+esc(FX(l,t[1]))+'</div>').join('')+'</div></div>':'')+'</div><div>';
 if((l.ex||[]).length){h+='<b>أمثلة محلولة</b>';const P=s=>'<p'+(/^[^\u0621-\u064a]*[A-Za-z]/.test(s)?' style="direction:ltr;text-align:left"':'')+'>'+esc(s)+'</p>';/* الجملة الإنجليزية من اليسار إلى اليمين، فلا يقفز الفراغ إلى أولها */l.ex.forEach((e,i)=>{h+='<div class="card"><b>مثال '+A.ar(i+1)+'</b>'+P(FX(l,e[0]))+'<details><summary>اعرض الحل</summary>'+P(FX(l,e[1]))+'</details></div>'})}
 if(gens(l).length)h+='<a class="tile c2" href="#/l/'+l.id+'" style="margin:12px 0"><span class="ti">'+ic('target')+'</span><b>ورشة: تدريب متجدّد</b><small>مسائل جديدة في كل مرة على هذا الدرس</small></a>';
 if((l.bq||[]).length){h+='<b>من تمارين كتاب الطالب</b>';l.bq.forEach((e,i)=>{h+='<div class="card"><div class="row" style="justify-content:space-between"><b>تمرين '+A.ar(i+1)+'</b><span class="tag">ص '+PGL(l,e[2])+'</span></div><p>'+esc(FX(l,e[0]))+'</p><details><summary>اعرض الإجابة</summary><p>'+esc(FX(l,e[1]))+'</p></details></div>'})}
 h+='</div></div>';
 const leaves=(l.img||[]).map(p=>Array.isArray(p)?p:[p,'bookimg/p'+p+'.webp']); // رقم الصفحة، أو [رقمها، صورة وُضعت لها من لوحة الإدارة]
 if(leaves.length)h+='<div class="card"><div class="row" style="justify-content:space-between"><b>صفحات الدرس من كتاب الطالب</b><span class="tag">ص '+PGL(l,leaves[0][0]+'–'+leaves[leaves.length-1][0])+'</span></div><p class="mut small">اضغط على الصفحة لتكبيرها.</p><div class="bookrow">'+leaves.map(([p,src])=>'<figure class="book"><a href="'+src+'" target="_blank" rel="noopener"><img src="'+src+'" alt="صفحة '+PGL(l,p)+' من كتاب الطالب" loading="lazy" decoding="async"></a><figcaption>'+ic('book')+'كتاب الطالب ص '+PGL(l,p)+'</figcaption></figure>').join('')+'</div></div>';
 h+='<button class="btn big" id="go">'+ic('play')+' تمرّن على الدّرس</button>';return h};
R.after_u=id=>{const l=LES.find(x=>x.id===id);const g=A.$('#go');if(g)g.onclick=()=>quiz(lesQs(l,1),{key:id,title:l.t,back:'#/u/'+id})};
R.test=uid=>{const u=U.find(x=>x.id===uid);if(!u)return R.home();setTimeout(()=>{let q=[];u.les.forEach(l=>q=q.concat(lesQs(l).slice(0,4)));quiz(shuffle(q).slice(0,12),{key:'T:'+uid,title:'اختبار الوحدة: '+u.t,back:'#/home/'+u.part})},0);return '<p class="mut">جارٍ تحضير اختبار الوحدة…</p>'};
// ———— الأساسيّات ————
const BAS=[['glossary','معجم المفاهيم','كل مفاهيم الفصل في مكان واحد، مع اختبار سريع.'],['ideas','خلاصة الفصل','الأفكار الرئيسة لكل درس، للمراجعة قبل الاختبار.']];
R.basics=()=>'<h2>الأساسيّات</h2><div class="grid">'+BAS.map((b,i)=>'<a class="tile c'+i+'" href="#/b/'+b[0]+'"><span class="ti">'+ic(['book','star'][i])+'</span><b>'+b[1]+'</b><small>'+b[2]+'</small></a>').join('')+'</div>';
R.b=id=>{const b=BAS.find(x=>x[0]===id);if(!b)return R.basics();let h='<div class="mut small"><a href="#/basics">الأساسيّات</a></div><h2>'+b[1]+'</h2>';
 if(id==='glossary')return h+'<div class="voc">'+ALLT.map(t=>'<div><b style="font-family:Cairo;font-size:17px">'+esc(t[0])+'</b>'+esc(t[1])+'</div>').join('')+'</div><button class="btn big" id="go" style="margin-top:12px">'+ic('play')+' اختبر نفسك</button>';
 return h+U.map(u=>'<div class="card"><b>'+esc(u.t)+'</b>'+u.les.map(l=>'<p style="margin:.6em 0 .2em"><a href="#/u/'+l.id+'">'+esc(l.t)+'</a></p><ul class="pts">'+l.pts.map(p=>'<li>'+esc(FX(l,p))+'</li>').join('')+'</ul>').join('')+'</div>').join('')+'<button class="btn big" id="go">'+ic('play')+' صواب أم خطأ؟</button>'};
R.after_b=id=>{const g=A.$('#go');if(g)g.onclick=()=>{const q=id==='glossary'?shuffle(ALLT.slice()).slice(0,10).map(t=>({q:'أيّ مفهوم يدلّ عليه التّعريف الآتي؟<br>'+esc(t[1]),o:[t[0],...distinct(t[0],ALLT.map(x=>x[0]),3)],a:0})):shuffle(LES.flatMap(l=>factQs(l,1))).slice(0,10);quiz(q,{key:'b:'+id,title:'الأساسيّات',back:'#/b/'+id})}};
// ———— المغامرات ————
const ADV=[['match','مطابقة المفاهيم','صِل كلّ مفهوم بتعريفه.','puzzle'],['tf','سباق الحقائق','صواب أم خطأ؟ عبارات من دروسك.','bolt'],['calc','تحدّي المسائل','مسائل مولَّدة من دروس الوحدة.','target'],['review','مراجعة ذكيّة','أسئلة من الدّروس الّتي تحتاج إلى مراجعة.','leaf']];
R.play=()=>'<h2>المغامرات</h2><div class="grid">'+ADV.map((a,i)=>'<a class="tile c'+i+'" href="#/adv/'+a[0]+'"><span class="ti">'+ic(a[3])+'</span><b>'+a[1]+'</b><small>'+a[2]+'</small></a>').join('')+'</div>';
let MGm=null;
R.adv=(id,scope)=>{const us=A.scopeUnits(scope),lessons=LES.filter(l=>us.includes(l.u)),bank=uniqT(lessons.flatMap(l=>l.terms||[]));const back=scope==='all'||U.some(u=>u.id===scope)?scope:U[0].id;
 if(id==='match'){const pairs=shuffle(bank.filter(t=>t[1].length<80)).slice(0,5);if(pairs.length<2)return '<p>لا تتوافر مفاهيم كافية لهذا النشاط.</p><a class="btn" href="#/play/'+back+'">المغامرات</a>';MGm={pairs,scope:back,ok:0,miss:0,sel:null};
  return '<h2>مطابقة المفاهيم</h2><p>اختر المفهوم، ثم اختر تعريفه من العمود الآخر.</p><p id="mstatus" role="status" aria-live="polite">طابقت '+A.ar(0)+' من '+A.ar(pairs.length)+' أزواج.</p><p id="mfeedback" role="status" aria-live="polite">ابدأ باختيار مفهوم.</p><div class="row" style="align-items:flex-start"><div class="chips" style="flex-direction:column;flex:1">'+shuffle(pairs.map((p,i)=>i)).map(i=>'<button class="chip" aria-pressed="false" data-l="'+i+'">'+esc(pairs[i][0])+'</button>').join('')+'</div><div class="chips" style="flex-direction:column;flex:1.6">'+shuffle(pairs.map((p,i)=>i)).map(i=>'<button class="chip" style="font-weight:600;text-align:right" data-r="'+i+'">'+esc(pairs[i][1])+'</button>').join('')+'</div></div><div id="mres"></div><a class="btn alt" href="#/play/'+back+'">العودة إلى المغامرات</a>'}
 setTimeout(()=>{let q=[];if(id==='tf')lessons.forEach(l=>q=q.concat(factQs(l,2)));if(id==='calc')lessons.forEach(l=>q=q.concat(genQs(l,2)));
  if(id==='review'){Object.entries(S.done).filter(e=>e[1]<70).forEach(([k])=>{const l=lessons.find(x=>x.id===k);if(l)q=q.concat(lesQs(l).slice(0,3))});if(!q.length)lessons.forEach(l=>q=q.concat(lesQs(l).slice(0,2)))}
  if(!q.length){A.toast('لا تتوافر أسئلة من هذا النوع في الوحدة المختارة. اختر نشاطًا آخر.');location.hash='#/play/'+back;return}quiz(shuffle(q).slice(0,10),{key:'adv:'+id,title:(ADV.find(a=>a[0]===id)||[])[1]||'',back:'#/play/'+back})},0);return '<p class="mut">جارٍ التّحضير…</p>'};
R.after_adv=id=>{if(id!=='match'||!MGm)return;const M=MGm;const fb=t=>{A.$('#mfeedback').textContent=t};
 A.$$('[data-l]').forEach(b=>b.onclick=()=>{if(b.disabled)return;A.$$('[data-r]').forEach(x=>x.classList.remove('bad'));A.$$('[data-l]').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-pressed','false')});b.classList.add('on');b.setAttribute('aria-pressed','true');M.sel=+b.dataset.l;fb('اختر تعريف «'+M.pairs[M.sel][0]+'».')});
 A.$$('[data-r]').forEach(b=>b.onclick=()=>{if(b.disabled)return;if(M.sel==null){fb('اختر مفهومًا أولًا، ثم اختر تعريفه.');return}const l=A.$('[data-l="'+M.sel+'"]');
  if(+b.dataset.r===M.sel){[b,l].forEach(x=>{x.classList.add('ok');x.classList.remove('on');x.disabled=true});M.ok++;M.sel=null;A.$('#mstatus').textContent='طابقت '+A.ar(M.ok)+' من '+A.ar(M.pairs.length)+' أزواج.';fb(M.ok===M.pairs.length?'أحسنت! طابقت جميع الأزواج.':'تطابق صحيح. اختر مفهومًا آخر.');
   if(M.ok===M.pairs.length){const xp=Math.max(10,50-M.miss*5);A.addXP(xp);S.done['adv:match']=Math.max(S.done['adv:match']||0,Math.max(0,100-M.miss*15));A.save();A.$('#mres').innerHTML='<div class="card end"><b>أحسنت! +'+A.ar(xp)+' نقطة</b><div class="row" style="justify-content:center;margin-top:8px"><button class="btn" id="again2">جولة جديدة</button></div></div>';A.$('#again2').onclick=()=>A.render()}}
  else{M.miss++;b.classList.add('bad');fb('لم يتطابق المفهوم والتعريف. حاول مجددًا.')}})};
// ———— الورشة: تدريب متجدّد لكل درس فيه مولّد ————
const WL=LES.filter(l=>gens(l).length);
R.lab=()=>'<h2>الورشة</h2><p class="mut">'+(WL.length?'تدريب متجدّد: مسائل جديدة في كل جولة.':'تدرّب على مفاهيم كل درس.')+'</p><div class="grid">'+(WL.length?WL:LES).map((l,i)=>'<a class="tile c'+(i%5)+'" href="#/l/'+l.id+'"><span class="ti">'+ic(WL.length?'target':'book')+'</span><b>'+esc(l.t)+'</b><small>'+esc(l.u.t)+'</small></a>').join('')+'</div>';
R.l=id=>{const l=LES.find(x=>x.id===id);if(!l)return R.lab();S.seen['lab:'+id]=1;A.save();setTimeout(()=>{const q=gens(l).length?genQs(l,10):lesQs(l);quiz(shuffle(q),{key:'lab:'+id,title:'الورشة: '+l.t,back:'#/lab'})},0);return '<p class="mut">جارٍ التّحضير…</p>'};
})();
