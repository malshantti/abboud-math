// المختبر للصفوف ٤ و٥ و٧: أدوات تفاعلية مرتبطة بدروس كتاب الطالب. البيانات في labdata.js (window.LAB).
(function(){
'use strict';
const A=window.APP,C=window.CFG,L=window.LAB;if(!A||!L)return;
const {esc,ic,shuffle,S,R,quiz}=A;const NUMS=v=>{v=String(v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();const p=/[،؛;\s]/.test(v)?v.split(/[،؛;\s]+/):v.split(',');return p.map(s=>s.trim().replace(',','.')).filter(s=>s!==''&&!isNaN(+s)).map(Number)};/* القيم تُفصل بـ«،» أو بمسافة، والفاصلة داخل العدد كسر عشري (٢,٥) */
const G=A.gen||{};const LES=G.LES||[];
const AR=n=>A.ar?A.ar(n):String(n);
const oldL=R.l,oldLab=R.lab;
const EN=L.kind==='en';
S.labn=S.labn||{};
const byId=id=>(L.items||[]).find(x=>x.id===id);
const lesLink=ids=>(ids||[]).map(id=>{const l=LES.find(x=>x.id===id);return l?'<a class="tag" href="#/u/'+l.id+'">'+esc(l.t)+(l.pg?' (ص '+(l.pg%1000)+')':'')+'</a>':''}).join(' ');
const head=(it)=>'<div class="mut small"><a href="#/lab">المختبر</a></div><h2>'+esc(it.t)+'</h2>'+(it.d?'<p class="mut">'+esc(it.d)+'</p>':'')+(it.les&&it.les.length?'<p class="small">مرتبط بـ: '+lesLink(it.les)+'</p>':'');
const KIND={sc:'تجارب كتاب العلوم وأنشطته مرتّبة حسب الدروس: صفحة النشاط من الكتاب، ودفتر ملاحظاتك، وتوقّع ثم تحقّق.',ma:'أدوات تفاعلية لموضوعات كتاب الرياضيات: غيّر الأعداد وشاهد النتيجة فورًا.',ar:'مختبر اللغة: جمل وكلمات من نصوص كتاب العربية نرتّبها ونتدرّب عليها.',en:'مختبر اللغة الإنجليزية: جمل وكلمات من كتاب الطالب نرتّبها ونسمع نطقها.'};
const WL=LES.filter(l=>(l.gen||[]).length&&window.MG);
const GRP=[['sim','المحاكاة التفاعلية'],['drill','تدريبات الإملاء والقواعد'],['khatt','الخطّ']];const tiles=xs=>'<div class="grid">'+xs.map((it,i)=>'<a class="tile c'+(i%5)+'" href="#/l/'+it.id+'"><span class="ti">'+ic(it.ic||'lab')+'</span><b>'+esc(it.t)+'</b><small>'+esc(it.s||'')+'</small></a>').join('')+'</div>';
R.lab=()=>{let h='<h2>المختبر</h2><p class="mut">'+KIND[L.kind]+'</p>'+GRP.map(([k,n])=>{const xs=L.items.filter(x=>x.k===k);return xs.length?'<h3 style="margin-top:14px">'+n+'</h3>'+tiles(xs):''}).join('')+(L.items.some(x=>GRP.some(g=>g[0]===x.k))?'<h3 style="margin-top:14px">'+(L.kind==='sc'?'أنشطة الكتاب':'أدوات المختبر')+'</h3>':'')+'<div class="grid">'+L.items.filter(x=>!GRP.some(g=>g[0]===x.k)).map((it,i)=>'<a class="tile c'+(i%5)+'" href="#/l/'+it.id+'"><span class="ti">'+ic(it.ic||'lab')+'</span><b>'+esc(it.t)+'</b><small>'+esc(it.s||'')+'</small></a>').join('')+'</div>';
 if(WL.length)h+='<h3 style="margin-top:18px">الورشة: تدريب متجدّد</h3><div class="grid">'+WL.map((l,i)=>'<a class="tile c'+(i%5)+'" href="#/l/'+l.id+'"><span class="ti">'+ic('target')+'</span><b>'+esc(l.t)+'</b><small>'+esc(l.u.t)+'</small></a>').join('')+'</div>';
 return h};
let CUR=null;
R.l=id=>{const it=byId(id);if(!it){CUR=null;return oldL?oldL(id):R.lab()}CUR=it;S.seen['lab:'+id]=1;A.save();const f=T[it.k];return head(it)+(f&&MIS[it.k]?MISBOX:'')+(f?f.html(it):'')};
R.after_l=id=>{const it=byId(id);if(!it)return;const f=T[it.k];if(f&&f.init)f.init(it,A.$('#app'));if(f)misHook(it,A.$('#app'))};
const $=s=>A.$(s),$$=s=>A.$$(s);
const out=(sel,h)=>{const e=$(sel);if(e){e.innerHTML=h;A.digits&&A.digits(e)}};
const done=(id,v=100)=>{if(!id)return;S.done['lab:'+id]=Math.max(S.done['lab:'+id]||0,v);A.save()};
const rng=(id,lab,min,max,val,step)=>'<label class="lrow">'+lab+' <input type="range" id="'+id+'" min="'+min+'" max="'+max+'" value="'+val+'" step="'+(step||1)+'"> <b id="'+id+'v"></b></label>';
const num=(id,lab,val,w)=>'<label class="lrow">'+lab+' <input type="number" id="'+id+'" value="'+val+'" style="width:'+(w||110)+'px" class="ltr" inputmode="numeric"></label>';
const v=id=>{const e=$('#'+id);if(!e)return 0;const x=window.BUSTAN_ANS?window.BUSTAN_ANS.value(e.value):NaN;return isNaN(x)?+String(e.value).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)):x};
const bind=(ids,fn)=>{ids.forEach(i=>{const e=$('#'+i);if(e)e.oninput=fn});fn()};
const shw=(i,t)=>{const e=$('#'+i+'v');if(e)e.textContent=AR(t)};
/* مهمّة المختبر: هدف صغير يحقّقه الطفل بتحريك الأدوات، ثم مهمّة أخرى. */
const RI=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),GCD=(a,b)=>b?GCD(b,a%b):Math.abs(a);
const NB=n=>'<span dir="ltr">'+AR(n<0?'−'+(-n):n)+'</span>',FR=(p,q)=>q===1?NB(p):'<span dir="ltr">'+AR(p)+'/'+AR(q)+'</span>';
const PLC=['الآحاد','العشرات','المئات','الألوف','عشرات الألوف'];
const MIS={
 dec:()=>{const t=RI(5,95);return{s:'لوّن '+NB(t/100)+' من اللوحة.',ok:()=>v('n')===t}},
 place:()=>{const n=RI(5,7),p=RI(0,4),d=RI(1,9);return{s:'اكتب عددًا من '+AR(n)+' منازل، رقم '+PLC[p]+' فيه '+AR(d)+'.',ok:()=>{const x=String(Math.trunc(Math.abs(v('pn'))));return x.length===n&&x[x.length-1-p]===String(d)}}},
 mult:()=>{const a=RI(11,99),b=RI(2,30),p=a*b;return{s:'اختر عددين حاصل ضربهما '+NB(p)+'.',ok:()=>v('a')*v('b')===p}},
 angle:()=>{const k=RI(0,3);if(k<3){const t=[['حادّة',x=>x>0&&x<90],['قائمة',x=>x===90],['منفرجة',x=>x>90&&x<180]][k];return{s:'اجعل الزاوية '+t[0]+'.',ok:()=>t[1](v('t'))}}const t=RI(2,34)*5;return{s:'اجعل قياس الزاوية '+NB(t)+'°.',ok:()=>v('t')===t}},
 tri:()=>{const k=RI(0,2);if(k===0)return{s:'اجعل المثلث قائم الزاوية.',ok:()=>{const p=v('p'),q=v('q');return p===90||q===90||p+q===90}};if(k===1)return{s:'اجعل زوايا المثلث الثلاث متساوية.',ok:()=>v('p')===60&&v('q')===60};const t=RI(4,20)*5;return{s:'اجعل الزاوية الثالثة '+NB(t)+'°.',ok:()=>180-v('p')-v('q')===t}},
 rect:()=>{const w=RI(2,12),h=RI(1,w),A2=w*h,P=2*(w+h);return{s:'اصنع مستطيلًا: المساحة = '+NB(A2)+'، والمحيط = '+NB(P)+'.',ok:()=>v('w')*v('h')===A2&&2*(v('w')+v('h'))===P}},
 box:()=>{const x=RI(2,8),y=RI(1,6),z=RI(1,6),V=x*y*z;return{s:'ابنِ متوازي مستطيلات حجمه '+NB(V)+' مكعبًا صغيرًا.',ok:()=>v('x')*v('y')*v('z')===V}},
 intl:()=>{let t;do t=RI(-12,12);while(t===0);return{s:'اختر عددين مجموعهما '+NB(t)+'.',ok:()=>v('a')+v('b')===t}},
 coord:()=>{const Q=RI(0,3),f=[(x,y)=>x>0&&y>0,(x,y)=>x<0&&y>0,(x,y)=>x<0&&y<0,(x,y)=>x>0&&y<0][Q];return{s:'ضع النقطة في الربع '+['الأول','الثاني','الثالث','الرابع'][Q]+'.',ok:()=>f(v('x'),v('y'))}},
 frac:()=>({s:'اجعل الكسرين متساويين، بمقامين مختلفين.',ok:()=>v('a')*v('d')===v('b')*v('c')&&v('b')!==v('d')}),
 fmul:()=>{const a=RI(1,9),b=RI(1,9),c=RI(1,9),d=RI(1,9),g=GCD(a*c,b*d),p=a*c/g,q=b*d/g;return{s:'اجعل ناتج الضرب '+FR(p,q)+'.',ok:()=>v('a')*v('c')*q===v('b')*v('d')*p}}
};
const MISBOX='<div class="card" id="mis" style="border:2px dashed var(--line);margin-bottom:12px"><b>'+ic('target')+' مهمّتك</b><p id="mist" style="margin:6px 0 4px;font-size:18px;font-weight:700"></p><p id="misr" class="small" role="status" aria-live="polite" style="min-height:1.6em;margin:0 0 6px"></p><button type="button" class="btn alt" id="misn">مهمّة أخرى</button></div>';
let MK=null,MC=null;
const misChk=()=>{if(!MC||MC.done||!$('#mis'))return;let ok=false;try{ok=!!MC.ok()}catch(e){}if(!ok)return;MC.done=1;S.mis=S.mis||{};S.mis[MK]=(S.mis[MK]||0)+1;A.save();const r=$('#misr');if(r){r.innerHTML='<b style="color:var(--ok-d)">أحسنت! أنجزتَ المهمّة.</b> عدد المهام التي أنجزتها هنا: '+AR(S.mis[MK])+'.';}const n=$('#misn');if(n)n.textContent='المهمّة التالية'};
const misNew=()=>{const g=MIS[MK];if(!g||!$('#mis'))return;let m=g(),i=0;try{while(m.ok()&&i++<8)m=g()}catch(e){}MC=m;$('#mist').innerHTML=m.s;A.digits&&A.digits($('#mist'));const r=$('#misr');if(r)r.textContent='';const n=$('#misn');if(n)n.textContent='مهمّة أخرى'};
let misOn=false;
const misHook=(it,app)=>{MK=it.k;MC=null;if(!MIS[MK]||!$('#mis'))return;if(!misOn&&app){misOn=true;app.addEventListener('input',()=>setTimeout(misChk,0));app.addEventListener('change',()=>setTimeout(misChk,0));app.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#misn')){misNew();return}setTimeout(misChk,0)})}misNew()};

const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b]}return a};
const svg=(w,h,b)=>'<svg viewBox="0 0 '+w+' '+h+'" style="width:100%;max-width:'+w+'px;height:auto;display:block;margin:auto" role="img">'+b+'</svg>';
const box='<div class="card lab-out" id="o" role="status" aria-live="polite"></div>';
const T={};
// ———— العلوم: أنشطة الكتاب ————
T.acts={html:it=>{const l=LES.find(x=>x.id===it.les[0]);let h='';
  it.acts.forEach((a,i)=>{const nid=it.id+':'+a[0]+':'+a[1];h+='<div class="card"><div class="row" style="justify-content:space-between"><b>نشاط ('+AR(a[1])+')'+(a[2]?': '+esc(a[2]):'')+'</b><span class="tag">ص '+AR(a[0]%1000)+'</span></div>'+(a[3]?'<div class="bookrow">'+A.fig('p'+a[0]+'.webp',a[0]%1000,'',i===0)+'</div>':'')+'<details><summary>دفتر المختبر: أسجّل ملاحظاتي</summary><textarea data-n="'+esc(nid)+'" rows="3" style="width:100%" placeholder="ماذا لاحظت؟ ماذا أستنتج؟">'+esc(S.labn[nid]||'')+'</textarea><small class="mut">تُحفظ ملاحظاتك على هذا الجهاز.</small></details></div>'});
  if(l&&(l.facts||[]).length)h+='<div class="card"><b>أتوقّع ثمّ أتحقّق</b><p class="mut small">عبارات من الدرس: توقّع هل هي صحيحة، ثم تحقّق.</p><div id="pv"></div></div>';
  return h},
 init(it){$$('textarea[data-n]').forEach(t=>t.oninput=()=>{S.labn[t.dataset.n]=t.value.slice(0,1000);A.save()});
  const l=LES.find(x=>x.id===it.les[0]);if(!l||!$('#pv'))return;const F=shuffle((l.facts||[]).slice());let i=0,ok=0;
  const show=()=>{if(i>=F.length){out('#pv','<p><b>انتهت العبارات: '+AR(ok)+' من '+AR(F.length)+' توقّعات صحيحة.</b></p><button class="btn" id="pva">أعد</button>');done(it.id,Math.round(100*ok/F.length));$('#pva').onclick=()=>{i=0;ok=0;show()};return}
   out('#pv','<p>'+esc(F[i][0])+'</p><div class="row"><button class="btn" data-p="1">أتوقّع: صحيحة</button><button class="btn alt" data-p="0">أتوقّع: خاطئة</button></div><p id="pvr" role="status"></p>');
   $$('#pv [data-p]').forEach(b=>b.onclick=()=>{const g=+b.dataset.p===(F[i][1]?1:0);if(g)ok++;$$('#pv [data-p]').forEach(x=>x.disabled=true);out('#pvr',(g?'✔ توقّع صحيح. ':'✘ ليس كذلك. ')+'العبارة '+(F[i][1]?'صحيحة':'خاطئة')+'. <button class="btn alt" id="pvn">التالية</button>');$('#pvn').onclick=()=>{i++;show()}})};show()}};
// ———— بنّاء الجمل (عربي/إنجليزي) ————
T.build={html:()=>'<div class="card"><p class="mut small">اضغط الكلمات بالترتيب الصحيح لتكوين جملة من الكتاب.</p><div id="bs" class="row" style="min-height:48px;border-bottom:2px dashed #ccc;padding:6px;flex-wrap:wrap'+(EN?';direction:ltr':'')+'"></div><div id="bw" class="row" style="flex-wrap:wrap;margin-top:10px'+(EN?';direction:ltr':'')+'"></div><div class="row" style="margin-top:10px"><button class="btn alt" id="bu">تراجع</button><button class="btn" id="bc">تحقّق</button><button class="btn alt" id="bn">جملة أخرى</button></div><p id="br" role="status" aria-live="polite"></p><p class="mut small" id="bp"></p></div>',
 init(it){const Q=shuffle(it.data.slice());let i=0,pick=[],sc=0,tot=0;
  const draw=()=>{const s=Q[i%Q.length],w=s[0].split(/\s+/);const order=A.$('#bw').dataset.o?JSON.parse(A.$('#bw').dataset.o):null;
   const ix=order||shuffle(w.map((_,k)=>k));if(!order&&ix.every((k,j)=>k===j)&&w.length>1)ix.reverse();$('#bw').dataset.o=JSON.stringify(ix);
   $('#bw').innerHTML=ix.map(k=>'<button class="chip" data-k="'+k+'"'+(pick.includes(k)?' disabled':'')+(EN?' lang="en"':'')+'>'+esc(w[k])+'</button>').join('');
   $('#bs').innerHTML=pick.map(k=>'<span class="chip on"'+(EN?' lang="en"':'')+'>'+esc(w[k])+'</span>').join(' ');
   $('#bp').textContent='من كتاب الطالب ص '+AR(s[1]%1000);
   $$('#bw [data-k]').forEach(b=>b.onclick=()=>{pick.push(+b.dataset.k);draw()})};
  const next=()=>{i++;pick=[];delete $('#bw').dataset.o;$('#br').textContent='';draw()};
  $('#bu').onclick=()=>{pick.pop();draw()};$('#bn').onclick=next;
  $('#bc').onclick=()=>{const s=Q[i%Q.length],w=s[0].split(/\s+/);if(pick.length<w.length){$('#br').textContent='أكمل ترتيب الكلمات أولًا.';return}
   const got=pick.map(k=>w[k]).join(' ');tot++;if(got===s[0]){sc++;$('#br').innerHTML='✔ أحسنت! الجملة صحيحة.';A.addXP&&A.addXP(5);done(it.id,Math.round(100*sc/tot))}else{$('#br').innerHTML='✘ ليس الترتيب الصحيح. الجملة: <b'+(EN?' dir="ltr" lang="en"':'')+'>'+esc(s[0])+'</b>'}};
  draw()}};
// ———— بطاقات المفردات ————
const speak=t=>{try{const u=new SpeechSynthesisUtterance(t);u.lang='en-GB';u.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}};
T.cards={html:()=>'<div class="card" style="text-align:center"><p class="mut small" id="cn"></p><button id="cf" class="btn big" style="min-height:120px;width:100%;font-size:26px"></button><p class="mut small">اضغط البطاقة لقلبها.</p><div class="row" style="justify-content:center"><button class="btn alt" id="cs" '+(EN?'':'hidden')+'>'+ic('speaker')+' استمع</button><button class="btn alt" id="cr">أراجعها</button><button class="btn" id="ck">عرفتها</button></div><p id="cst" role="status"></p></div>',
 init(it){let D=shuffle(it.data.slice()),i=0,f=0,k=0;const draw=()=>{if(!D.length){out('#cst','أحسنت! عرفت كل البطاقات ('+AR(k)+').');$('#cf').textContent='✔';done(it.id);return}const c=D[i%D.length];$('#cf').innerHTML=f?'<span style="font-size:20px">'+esc(c[1])+'</span>':'<span'+(EN?' lang="en" dir="ltr"':'')+'>'+esc(c[0])+'</span>';out('#cn','بقي '+AR(D.length)+' بطاقة — ص '+AR(c[2]%1000))};
  $('#cf').onclick=()=>{f=1-f;draw()};$('#cs').onclick=()=>speak(D[i%D.length][0]);$('#cr').onclick=()=>{i++;f=0;draw()};$('#ck').onclick=()=>{D.splice(i%D.length,1);k++;f=0;draw()};draw()}};
// ———— التهجئة (إنجليزي) ————
T.spell={html:()=>'<div class="card" style="text-align:center"><p id="sm" style="font-size:22px"></p><button class="btn alt" id="ss">'+ic('speaker')+' استمع</button><div id="sa" class="row" style="justify-content:center;direction:ltr;min-height:44px;margin:10px 0;font-size:24px"></div><div id="sl" class="row" style="justify-content:center;direction:ltr;flex-wrap:wrap"></div><div class="row" style="justify-content:center;margin-top:8px"><button class="btn alt" id="su">تراجع</button><button class="btn alt" id="sn">كلمة أخرى</button></div><p id="sr" role="status" aria-live="polite"></p></div>',
 init(it){const Q=shuffle(it.data.slice());let i=0,p=[],ord;const draw=()=>{const w=Q[i%Q.length][0];out('#sm',esc(Q[i%Q.length][1]));$('#sa').textContent=p.map(k=>w[k]).join('');$('#sl').innerHTML=ord.map(k=>'<button class="chip" lang="en" data-k="'+k+'"'+(p.includes(k)?' disabled':'')+'>'+esc(w[k])+'</button>').join('');
   $$('#sl [data-k]').forEach(b=>b.onclick=()=>{p.push(+b.dataset.k);draw();if(p.length===w.length){if(p.map(k=>w[k]).join('')===w){$('#sr').textContent='✔ أحسنت!';speak(w);A.addXP&&A.addXP(3);done(it.id)}else $('#sr').textContent='✘ حاول مجددًا: '+w}})};
  const nw=()=>{const w=Q[i%Q.length][0];p=[];ord=shuffle([...w].map((_,k)=>k));$('#sr').textContent='';draw()};
  $('#ss').onclick=()=>speak(Q[i%Q.length][0]);$('#su').onclick=()=>{p.pop();draw()};$('#sn').onclick=()=>{i++;nw()};nw()}};
// ———— الرياضيات ————
const PV=['الآحاد','العشرات','المئات','الألوف','عشرات الألوف','مئات الألوف','الملايين','عشرات الملايين','مئات الملايين'];
T.place={html:()=>num('pn','اكتب عددًا (حتى ٩ منازل):',3456789,160)+'<div id="pt" style="overflow-x:auto"></div>'+box,
 init(){bind(['pn'],()=>{let n=Math.max(0,Math.floor(v('pn')));if(n>999999999)n=999999999;const d=String(n).split('').reverse();
  out('#pt','<table class="tbl" style="margin:auto;text-align:center"><tr>'+d.map((_,k)=>'<th>'+PV[k]+'</th>').reverse().join('')+'</tr><tr>'+d.map(x=>'<td style="font-size:24px"><b>'+x+'</b></td>').reverse().join('')+'</tr><tr>'+d.map((x,k)=>'<td class="small">'+(+x*10**k)+'</td>').reverse().join('')+'</tr></table>');
  out('#o','الصيغة الممتدّة: '+d.map((x,k)=>+x*10**k).reverse().filter(x=>x).join(' + ')+(n?'':'0'));done('place')})}};
const fbar=(n,d,y,col)=>{let b='';const w=600/d;for(let k=0;k<d;k++)b+='<rect x="'+(20+k*w)+'" y="'+y+'" width="'+w+'" height="36" fill="'+(k<n?col:'#fff')+'" stroke="#555"/>';return b};
T.frac={html:()=>'<div class="row">'+rng('a','بسط الكسر الأول',1,12,1)+rng('b','مقامه',1,12,2)+'</div><div class="row">'+rng('c','بسط الكسر الثاني',1,12,2)+rng('d','مقامه',1,12,4)+'</div><div id="fv"></div>'+box,
 init(){bind(['a','b','c','d'],()=>{let a=v('a'),b=v('b'),c=v('c'),d=v('d');if(a>b){a=b;$('#a').value=a}if(c>d){c=d;$('#c').value=c}['a','b','c','d'].forEach(k=>shw(k,{a,b,c,d}[k]));
  out('#fv',svg(640,100,fbar(a,b,6,'#7bb662')+fbar(c,d,56,'#e9a23b')));const x=a*d,y=c*b;const g1=gcd(a,b);
  out('#o','الكسر الأول '+a+'/'+b+'، الكسر الثاني '+c+'/'+d+'.<br>'+(x===y?'الكسران <b>متكافئان</b> ('+a+'×'+d+' = '+c+'×'+b+').':'الكسر '+(x>y?a+'/'+b:c+'/'+d)+' <b>أكبر</b>.')+'<br>أبسط صورة للكسر الأول: '+(a/g1)+'/'+(b/g1)+(b===d?'<br>المجموع: '+(a+c)+'/'+b+'، والفرق: '+Math.abs(a-c)+'/'+b:''));done('frac')})}};
T.fmul={html:()=>'<div class="row">'+rng('a','بسط الكسر الأول',1,9,2)+rng('b','مقامه',1,9,3)+'</div><div class="row">'+rng('c','بسط الكسر الثاني',1,9,3)+rng('d','مقامه',1,9,4)+'</div><div id="fv"></div>'+box,
 init(){bind(['a','b','c','d'],()=>{let a=v('a'),b=v('b'),c=v('c'),d=v('d');if(a>b){a=b;$('#a').value=a}if(c>d){c=d;$('#c').value=c}['a','b','c','d'].forEach(k=>shw(k,{a,b,c,d}[k]));
  let g='';const W=300,H=300;for(let i=0;i<b;i++)for(let j=0;j<d;j++){const inA=i<a,inC=j<c;g+='<rect x="'+(20+j*W/d)+'" y="'+(10+i*H/b)+'" width="'+W/d+'" height="'+H/b+'" fill="'+(inA&&inC?'#6a9c4a':inA?'#cfe6bf':inC?'#f7dcae':'#fff')+'" stroke="#555"/>'}
  out('#fv',svg(340,320,g));const n=a*c,m=b*d,k=gcd(n,m);out('#o','نموذج المساحة: الصفوف الملوّنة '+a+' من '+b+'، والأعمدة '+c+' من '+d+'.<br>'+a+'/'+b+' × '+c+'/'+d+' = '+n+'/'+m+(k>1?' = <b>'+(n/k)+'/'+(m/k)+'</b>':'')+'<br>قسمة: '+a+'/'+b+' ÷ '+c+'/'+d+' = '+a+'/'+b+' × '+d+'/'+c+' = '+(a*d)+'/'+(b*c));done('fmul')})}};
T.dec={html:()=>rng('n','عدد المربعات الملوّنة من ١٠٠',0,100,37)+'<div id="dv"></div>'+box,
 init(){bind(['n'],()=>{const n=v('n');shw('n',n);let g='';for(let k=0;k<100;k++)g+='<rect x="'+(10+(k%10)*28)+'" y="'+(10+Math.floor(k/10)*28)+'" width="28" height="28" fill="'+(k<n?'#4b8bbe':'#fff')+'" stroke="#999"/>';
  out('#dv',svg(300,300,g));out('#o','الجزء الملوّن = '+n+'/100 = <b>'+(n/100).toFixed(2)+'</b><br>'+Math.floor(n/10)+' أعشار و'+(n%10)+' أجزاء من مئة.');done('dec')})}};
T.mult={html:()=>'<div class="row">'+rng('a','العدد الأول',11,99,23)+rng('b','العدد الثاني',2,99,14)+'</div><div id="mv"></div>'+box,
 init(){bind(['a','b'],()=>{const a=v('a'),b=v('b');shw('a',a);shw('b',b);const a1=Math.floor(a/10)*10,a0=a%10,b1=Math.floor(b/10)*10,b0=b%10;
  const X=[a1,a0].filter(x=>x),Y=[b1,b0].filter(x=>x),sx=400/a,sy=260/Math.max(b,1);let g='',x=20;const parts=[];X.forEach(p=>{let y=10;Y.forEach(q=>{g+='<rect x="'+x+'" y="'+y+'" width="'+p*sx+'" height="'+q*sy+'" fill="'+['#cfe6bf','#f7dcae','#cde0f2','#f3c9c9'][parts.length]+'" stroke="#555"/><text x="'+(x+p*sx/2)+'" y="'+(y+q*sy/2+5)+'" text-anchor="middle" font-size="14">'+p+'×'+q+'</text>';parts.push(p*q);y+=q*sy});x+=p*sx});
  out('#mv',svg(440,280,g));out('#o','نموذج المساحة: '+a+' × '+b+' = '+parts.join(' + ')+' = <b>'+(a*b)+'</b>');done('mult')})}};
T.angle={html:()=>rng('t','قياس الزاوية (بالدرجات)',0,180,60)+'<div id="av"></div>'+box,
 init(){bind(['t'],()=>{const t=v('t');shw('t',t);const r=150,x=Math.cos(t*Math.PI/180),y=Math.sin(t*Math.PI/180);let tk='';for(let k=0;k<=180;k+=10){const c=Math.cos(k*Math.PI/180),s=Math.sin(k*Math.PI/180);tk+='<line x1="'+(200+c*(r-8))+'" y1="'+(180-s*(r-8))+'" x2="'+(200+c*r)+'" y2="'+(180-s*r)+'" stroke="#999"/>'}
  out('#av',svg(400,200,'<path d="M50 180 A150 150 0 0 1 350 180" fill="#f4f1e6" stroke="#999"/>'+tk+'<line x1="200" y1="180" x2="350" y2="180" stroke="#2f6f4f" stroke-width="4"/><line x1="200" y1="180" x2="'+(200+x*r)+'" y2="'+(180-y*r)+'" stroke="#c0392b" stroke-width="4"/><circle cx="200" cy="180" r="5"/>'));
  out('#o','الزاوية '+t+'° — '+(t===0?'صفرية':t<90?'<b>حادّة</b> (أقل من ٩٠°)':t===90?'<b>قائمة</b> (٩٠°)':t<180?'<b>منفرجة</b> (بين ٩٠° و١٨٠°)':'<b>مستقيمة</b> (١٨٠°)'));done('angle')})}};
T.tri={html:()=>'<div class="row">'+rng('p','الزاوية الأولى',10,160,60)+rng('q','الزاوية الثانية',10,160,60)+'</div><div id="tv"></div>'+box,
 init(){bind(['p','q'],()=>{let p=v('p'),q=v('q');if(p+q>170){q=170-p;$('#q').value=q}shw('p',p);shw('q',q);const r=180-p-q;const B=[60,220],Cc=[400,220];const tp=Math.tan(p*Math.PI/180),tq=Math.tan(q*Math.PI/180);const bx=340*tq/(tp+tq),hy=bx*tp;const s=Math.min(1,190/hy);
  out('#tv',svg(460,240,'<polygon points="'+B[0]+','+B[1]+' '+Cc[0]+','+Cc[1]+' '+(B[0]+bx)+','+(B[1]-hy*s)+'" fill="#e8f2df" stroke="#2f6f4f" stroke-width="3"/>'));
  const kind=(p===90||q===90||r===90)?'قائم الزاوية':(p>90||q>90||r>90)?'منفرج الزاوية':'حادّ الزوايا';const sides=(p===q&&q===r)?'متطابق الأضلاع':(p===q||q===r||p===r)?'متطابق الضلعين':'مختلف الأضلاع';
  out('#o','الزاوية الثالثة = ١٨٠ − ('+p+' + '+q+') = <b>'+r+'°</b><br>مجموع زوايا المثلث = ١٨٠°.<br>المثلث '+kind+'، و'+sides+'.'+(s<1?'<br><small class="mut">الرسم مصغّر رأسيًا ليتّسع.</small>':''));done('tri')})}};
T.rect={html:()=>'<div class="row">'+rng('w','الطول',1,15,6)+rng('h','العرض',1,12,4)+'</div><div id="rv"></div>'+box,
 init(){bind(['w','h'],()=>{const w=v('w'),h=v('h');shw('w',w);shw('h',h);let g='';for(let i=0;i<h;i++)for(let j=0;j<w;j++)g+='<rect x="'+(10+j*28)+'" y="'+(10+i*28)+'" width="28" height="28" fill="'+(w===h?'#f7dcae':'#cde0f2')+'" stroke="#777"/>';
  out('#rv',svg(440,350,g));out('#o',(w===h?'مربع':'مستطيل')+': المحيط = '+(w===h?'٤ × '+w:'٢ × ('+w+' + '+h+')')+' = <b>'+(2*(w+h))+'</b> وحدة طول<br>المساحة = '+w+' × '+h+' = <b>'+(w*h)+'</b> وحدة مربعة (عدد المربعات)');done('rect')})}};
T.box={html:()=>'<div class="row">'+rng('x','الطول',1,8,4)+rng('y','العرض',1,6,3)+rng('z','الارتفاع',1,6,2)+'</div><div id="bv"></div>'+box,
 init(){bind(['x','y','z'],()=>{const a=v('x'),b=v('y'),c=v('z');shw('x',a);shw('y',b);shw('z',c);const s=26,dx=13,dy=10;let g='';
  for(let k=0;k<c;k++)for(let j=b-1;j>=0;j--)for(let i=0;i<a;i++){const X=40+i*s+j*dx,Y=250-k*s-j*dy;g+='<polygon points="'+X+','+Y+' '+(X+s)+','+Y+' '+(X+s)+','+(Y-s)+' '+X+','+(Y-s)+'" fill="#cde0f2" stroke="#456"/><polygon points="'+X+','+(Y-s)+' '+(X+s)+','+(Y-s)+' '+(X+s+dx)+','+(Y-s-dy)+' '+(X+dx)+','+(Y-s-dy)+'" fill="#e6f0fa" stroke="#456"/><polygon points="'+(X+s)+','+Y+' '+(X+s+dx)+','+(Y-dy)+' '+(X+s+dx)+','+(Y-s-dy)+' '+(X+s)+','+(Y-s)+'" fill="#a9c6e3" stroke="#456"/>'}
  out('#bv',svg(380,270,g));out('#o','الحجم = الطول × العرض × الارتفاع = '+a+' × '+b+' × '+c+' = <b>'+(a*b*c)+'</b> وحدة مكعبة'+(a===b&&b===c?' (مكعب)':'')+'<br>المساحة الجانبية = محيط القاعدة × الارتفاع = '+(2*(a+b))+' × '+c+' = <b>'+(2*(a+b)*c)+'</b><br>المساحة الكلية = الجانبية + ٢ × مساحة القاعدة = '+(2*(a+b)*c)+' + '+(2*a*b)+' = <b>'+(2*(a*b+b*c+a*c))+'</b>');done('box')})}};
T.chance={html:()=>'<div class="row"><button class="btn" data-e="coin">قطعة نقد</button><button class="btn" data-e="die">حجر نرد</button><button class="btn" data-e="spin">قرص دوّار (٤ ألوان)</button></div><div class="row" style="margin-top:8px"><button class="btn alt" id="r1">جرّب مرة</button><button class="btn alt" id="r10">جرّب ١٠ مرات</button><button class="btn alt" id="r100">جرّب ١٠٠ مرة</button><button class="btn alt" id="rz">صفّر</button></div><div id="cv"></div>'+box,
 init(){const E={coin:['شعار','كتابة'],die:['1','2','3','4','5','6'],spin:['أحمر','أزرق','أخضر','أصفر']};let e='coin',c={},n=0,last='';
  const draw=()=>{const o=E[e];const mx=Math.max(1,...o.map(k=>c[k]||0));out('#cv',svg(600,200,o.map((k,i)=>{const h=150*(c[k]||0)/mx,w=560/o.length;return '<rect x="'+(20+i*w+8)+'" y="'+(170-h)+'" width="'+(w-16)+'" height="'+h+'" fill="#7bb662"/><text x="'+(20+i*w+w/2)+'" y="190" text-anchor="middle" font-size="15">'+k+' ('+(c[k]||0)+')</text>'}).join('')));
   out('#o','الفضاء العيني: {'+o.join('، ')+'} — عدد النواتج '+o.length+'.<br>'+(last?'آخر ناتج: <b>'+last+'</b>. ':'')+'عدد المحاولات: '+n+'.<br>كل ناتج له الفرصة نفسها، والتجربة عشوائية: لا نعرف الناتج قبل إجرائها.')};
  const roll=m=>{const o=E[e];for(let i=0;i<m;i++){last=o[Math.floor(Math.random()*o.length)];c[last]=(c[last]||0)+1;n++}draw();done('chance')};
  $$('[data-e]').forEach(b=>b.onclick=()=>{e=b.dataset.e;c={};n=0;last='';draw()});$('#r1').onclick=()=>roll(1);$('#r10').onclick=()=>roll(10);$('#r100').onclick=()=>roll(100);$('#rz').onclick=()=>{c={};n=0;last='';draw()};draw()}};
T.bars={html:()=>'<p class="mut small">افصل بين القيم بالفاصلة «،» أو بمسافة، وكذلك الأسماء. الفاصلة داخل العدد تعني كسرًا عشريًّا مثل ٢,٥.</p><label class="lrow">الأسماء <input id="bl" value="السبت، الأحد، الاثنين، الثلاثاء، الأربعاء" style="width:100%"></label><label class="lrow">القيم <input id="bq" value="4، 7، 3، 6، 5" class="ltr" style="width:100%"></label><div class="row"><button class="btn alt" data-m="bar">أعمدة</button><button class="btn alt" data-m="line">خطوط</button></div><div id="gv"></div>'+box,
 init(){let m='bar';const draw=()=>{const lb=$('#bl').value.split(/[,،]/).map(s=>s.trim()),q=NUMS($('#bq').value);const n=Math.min(lb.length,q.length,12);if(!n)return;const mx=Math.max(1,...q.slice(0,n)),w=540/n;let g='<line x1="40" y1="180" x2="590" y2="180" stroke="#333"/><line x1="40" y1="10" x2="40" y2="180" stroke="#333"/>',pts=[];
   for(let i=0;i<n;i++){const h=160*q[i]/mx,x=40+i*w+w/2;if(m==='bar')g+='<rect x="'+(x-w/3)+'" y="'+(180-h)+'" width="'+(2*w/3)+'" height="'+h+'" fill="#4b8bbe"/>';pts.push(x+','+(180-h));g+='<text x="'+x+'" y="198" text-anchor="middle" font-size="12">'+esc(lb[i])+'</text><text x="'+x+'" y="'+(174-h)+'" text-anchor="middle" font-size="12">'+q[i]+'</text>'}
   if(m==='line')g+='<polyline points="'+pts.join(' ')+'" fill="none" stroke="#c0392b" stroke-width="3"/>'+pts.map(p=>'<circle cx="'+p.split(',')[0]+'" cy="'+p.split(',')[1]+'" r="4" fill="#c0392b"/>').join('');
   out('#gv',svg(600,205,g));const s=q.slice(0,n);out('#o','أكبر قيمة: '+Math.max(...s)+' ('+esc(lb[s.indexOf(Math.max(...s))])+')، وأصغر قيمة: '+Math.min(...s)+'، والمجموع: '+s.reduce((a,b)=>a+b,0));done('bars')};
  ['bl','bq'].forEach(i=>$('#'+i).oninput=draw);$$('[data-m]').forEach(b=>b.onclick=()=>{m=b.dataset.m;draw()});draw()}};
const factor=n=>{const f=[];let d=2;while(n>1&&d*d<=n){while(n%d===0){f.push(d);n/=d}d++}if(n>1)f.push(n);return f};
T.prime={html:()=>'<div id="sv" style="direction:ltr"></div><p class="mut small">اضغط «الخطوة التالية» لشطب مضاعفات كل عدد أولي (غربال إراتوستينس).</p><div class="row"><button class="btn" id="st">الخطوة التالية</button><button class="btn alt" id="sz">من جديد</button></div>'+'<div class="row" style="margin-top:12px">'+num('fa','عدد أ',36)+num('fb','عدد ب',48)+'</div>'+box,
 init(){let cross={},ps=[],cur=1;const draw=()=>{let h='<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:3px;max-width:420px;margin:auto">';for(let k=1;k<=100;k++)h+='<span style="padding:4px;text-align:center;border-radius:6px;'+(k===1?'background:#eee;color:#999':ps.includes(k)?'background:#7bb662;color:#fff;font-weight:bold':cross[k]?'background:#f3c9c9;text-decoration:line-through':'background:#f7f4ea')+'">'+k+'</span>';out('#sv',h+'</div>')};
  $('#st').onclick=()=>{let p=cur+1;while(p<=100&&cross[p])p++;if(p>100){A.toast('اكتمل الغربال: الأعداد الخضراء أولية.');return}if(p*p>100){for(let k=p;k<=100;k++)if(!cross[k]&&!ps.includes(k))ps.push(k);cur=100;draw();done('prime');return}ps.push(p);for(let k=p*p;k<=100;k+=p)cross[k]=1;cur=p;draw()};
  $('#sz').onclick=()=>{cross={};ps=[];cur=1;draw()};draw();
  bind(['fa','fb'],()=>{const a=Math.max(2,Math.min(9999,Math.floor(v('fa'))||2)),b=Math.max(2,Math.min(9999,Math.floor(v('fb'))||2));const g=gcd(a,b);out('#o','تحليل '+a+' إلى عوامله الأولية: '+factor(a).join(' × ')+'<br>تحليل '+b+': '+factor(b).join(' × ')+'<br>العامل المشترك الأكبر (ع.م.أ) = <b>'+g+'</b><br>المضاعف المشترك الأصغر (م.م.أ) = <b>'+(a*b/g)+'</b>')})}};
T.intl={html:()=>'<div class="row">'+rng('a','العدد الأول',-10,10,-3)+rng('b','العدد الثاني',-10,10,5)+'</div><div class="row"><button class="btn alt" data-o="+">جمع</button><button class="btn alt" data-o="-">طرح</button></div><div id="nv"></div>'+box,
 init(){let op='+';const draw=()=>{const a=v('a'),b=v('b');shw('a',a);shw('b',b);const r=op==='+'?a+b:a-b,X=k=>320+k*14;let g='<line x1="20" y1="100" x2="620" y2="100" stroke="#333"/>';for(let k=-20;k<=20;k++)g+='<line x1="'+X(k)+'" y1="94" x2="'+X(k)+'" y2="106" stroke="#333"/>'+(k%5===0?'<text x="'+X(k)+'" y="124" text-anchor="middle" font-size="12" direction="ltr">'+k+'</text>':'');
   g+='<path d="M'+X(0)+' 100 Q'+X(a/2)+' 50 '+X(a)+' 100" fill="none" stroke="#4b8bbe" stroke-width="3"/><path d="M'+X(a)+' 100 Q'+X((a+r)/2)+' 30 '+X(r)+' 100" fill="none" stroke="#c0392b" stroke-width="3"/><circle cx="'+X(r)+'" cy="100" r="6" fill="#c0392b"/>';
   out('#nv',svg(640,140,g));out('#o','<span dir="ltr">('+a+') '+op+' ('+b+') = '+(op==='-'?'('+a+') + ('+(-b)+') = ':'')+'<b>'+r+'</b></span><br>القيمة المطلقة: |'+r+'| = '+Math.abs(r)+' (بُعد الناتج عن الصفر).');done('intl')};
  ['a','b'].forEach(i=>$('#'+i).oninput=draw);$$('[data-o]').forEach(b=>b.onclick=()=>{op=b.dataset.o;draw()});draw()}};
T.coord={html:()=>'<div class="row">'+rng('x','الإحداثي السيني س',-6,6,3)+rng('y','الإحداثي الصادي ص',-6,6,2)+'</div><div class="row"><button class="btn alt" data-t="0">النقطة فقط</button><button class="btn alt" data-t="x">انعكاس في محور السينات</button><button class="btn alt" data-t="y">انعكاس في محور الصادات</button><button class="btn alt" data-t="m">انسحاب (٢، −٣)</button></div><div id="kv"></div>'+box,
 init(){let t='0';const q=(x,y)=>x===0||y===0?'تقع على محور':x>0&&y>0?'الربع الأول':x<0&&y>0?'الربع الثاني':x<0?'الربع الثالث':'الربع الرابع';
  const draw=()=>{const x=v('x'),y=v('y');shw('x',x);shw('y',y);const P=(a,b)=>[200+a*25,200-b*25];let g='';for(let k=-7;k<=7;k++)g+='<line x1="'+(200+k*25)+'" y1="25" x2="'+(200+k*25)+'" y2="375" stroke="#eee"/><line x1="25" y1="'+(200+k*25)+'" x2="375" y2="'+(200+k*25)+'" stroke="#eee"/>';g+='<line x1="25" y1="200" x2="375" y2="200" stroke="#333"/><line x1="200" y1="25" x2="200" y2="375" stroke="#333"/><text x="380" y="205" font-size="14">س</text><text x="195" y="20" font-size="14">ص</text>';
   const p=P(x,y);g+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="7" fill="#4b8bbe"/><text x="'+(p[0]+8)+'" y="'+(p[1]-8)+'" font-size="13" direction="ltr">A('+x+','+y+')</text>';let r=null;
   if(t==='x')r=[x,-y];if(t==='y')r=[-x,y];if(t==='m')r=[x+2,y-3];if(r){const s=P(r[0],r[1]);g+='<circle cx="'+s[0]+'" cy="'+s[1]+'" r="7" fill="#c0392b"/><text x="'+(s[0]+8)+'" y="'+(s[1]-8)+'" font-size="13" direction="ltr">A\'('+r[0]+','+r[1]+')</text>'}
   out('#kv',svg(400,400,g));out('#o','النقطة <span dir="ltr">('+x+'، '+y+')</span> '+q(x,y)+'.'+(r?'<br>صورتها: <span dir="ltr">('+r[0]+'، '+r[1]+')</span> '+q(r[0],r[1])+'.':''));done('coord')};
  ['x','y'].forEach(i=>$('#'+i).oninput=draw);$$('[data-t]').forEach(b=>b.onclick=()=>{t=b.dataset.t;draw()});draw()}};
T.prop={html:()=>rng('k','ثابت التناسب',1,12,3)+'<div class="row"><button class="btn alt" data-p="d">تناسب طردي (ص = ك × س)</button><button class="btn alt" data-p="i">تناسب عكسي (س × ص = ك)</button></div><div id="pv2"></div>'+box,
 init(){let p='d';const draw=()=>{const k=v('k');shw('k',k);const xs=[1,2,3,4,6,12],ys=xs.map(x=>p==='d'?k*x:+(k/x).toFixed(2));const mx=Math.max(...ys);let g='<line x1="40" y1="220" x2="440" y2="220" stroke="#333"/><line x1="40" y1="20" x2="40" y2="220" stroke="#333"/>';
   const pts=xs.map((x,i)=>[40+x*32,220-190*ys[i]/mx]);g+='<polyline points="'+pts.map(q=>q.join(',')).join(' ')+'" fill="none" stroke="#4b8bbe" stroke-width="3"/>'+pts.map(q=>'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="4" fill="#c0392b"/>').join('');
   out('#pv2','<table class="tbl" style="margin:auto;text-align:center"><tr><th>س</th>'+xs.map(x=>'<td>'+x+'</td>').join('')+'</tr><tr><th>ص</th>'+ys.map(y=>'<td>'+y+'</td>').join('')+'</tr></table>'+svg(460,230,g));
   out('#o',p==='d'?'تناسب طردي: كلما زادت س زادت ص بالنسبة نفسها؛ ص ÷ س = <b>'+k+'</b> ثابت، والتمثيل خط مستقيم يمرّ بنقطة الأصل.':'تناسب عكسي: كلما زادت س نقصت ص؛ س × ص = <b>'+k+'</b> ثابت.');done('prop')};
  $('#k').oninput=draw;$$('[data-p]').forEach(b=>b.onclick=()=>{p=b.dataset.p;draw()});draw()}};
T.stats={html:()=>'<label class="lrow">القيم (افصل بينها بالفاصلة «،» أو بمسافة) <input id="sq" value="7، 3، 9، 3، 8، 5، 6" class="ltr" style="width:100%"></label>'+box,
 init(){const draw=()=>{const s=NUMS($('#sq').value);if(!s.length){out('#o','أدخل قيمًا عددية.');return}const o=s.slice().sort((a,b)=>a-b),n=o.length,sum=o.reduce((a,b)=>a+b,0);
   const med=n%2?o[(n-1)/2]:(o[n/2-1]+o[n/2])/2;const f={};o.forEach(x=>f[x]=(f[x]||0)+1);const mf=Math.max(...Object.values(f));const mode=mf>1?Object.keys(f).filter(k=>f[k]===mf).join('، '):'لا يوجد منوال';
   out('#o','القيم مرتّبة: <span dir="ltr">'+o.join(' ، ')+'</span><br>الوسط الحسابي = '+sum+' ÷ '+n+' = <b>'+(+(sum/n).toFixed(2))+'</b><br>الوسيط = <b>'+med+'</b>'+(n%2?' (القيمة الوسطى)':' (متوسط القيمتين الوسطيين)')+'<br>المنوال = <b>'+mode+'</b>');done('stats')};$('#sq').oninput=draw;draw()}};
T.sets={html:()=>'<label class="lrow">المجموعة أ <input id="sa2" value="1، 2، 3، 4، 5" class="ltr" style="width:100%"></label><label class="lrow">المجموعة ب <input id="sb2" value="4، 5، 6، 7" class="ltr" style="width:100%"></label><div id="vv"></div>'+box,
 init(){const P=x=>{x=x.trim();return [...new Set((/[،؛;\s]/.test(x)?x.split(/[،؛;\s]+/):x.split(',')).map(s=>s.trim()).filter(Boolean))]};const draw=()=>{const a=P($('#sa2').value),b=P($('#sb2').value),i=a.filter(x=>b.includes(x)),u=[...new Set(a.concat(b))],d1=a.filter(x=>!b.includes(x)),d2=b.filter(x=>!a.includes(x));
   out('#vv',svg(460,220,'<circle cx="180" cy="110" r="95" fill="rgba(75,139,190,.25)" stroke="#4b8bbe"/><circle cx="280" cy="110" r="95" fill="rgba(233,162,59,.25)" stroke="#e9a23b"/><text x="120" y="30" font-size="16">أ</text><text x="340" y="30" font-size="16">ب</text><text x="130" y="115" text-anchor="middle" font-size="15" direction="ltr">'+esc(d1.join('، '))+'</text><text x="230" y="115" text-anchor="middle" font-size="15" direction="ltr">'+esc(i.join('، '))+'</text><text x="330" y="115" text-anchor="middle" font-size="15" direction="ltr">'+esc(d2.join('، '))+'</text>'));
   const f=x=>'<span dir="ltr">{'+esc(x.join('، '))+'}</span>';out('#o','أ ∪ ب = '+f(u)+'<br>أ ∩ ب = '+(i.length?f(i):'∅')+'<br>أ − ب = '+(d1.length?f(d1):'∅')+'<br>ب − أ = '+(d2.length?f(d2):'∅')+'<br>عدد عناصر أ = '+a.length+'، وعدد عناصر ب = '+b.length);done('sets')};['sa2','sb2'].forEach(i=>$('#'+i).oninput=draw);draw()}};
T.eq={html:()=>'<p>المعادلة: <span dir="rtl"><b id="ef"></b></span></p><div class="row">'+rng('a','معامل س',1,9,3)+rng('b','الحد الثابت',-10,10,4)+rng('c','الطرف الأيمن',-20,30,19)+'</div><div id="ev"></div>'+box,
 init(){bind(['a','b','c'],()=>{const a=v('a'),b=v('b'),c=v('c');shw('a',a);shw('b',b);shw('c',c);$('#ef').textContent=a+'س '+(b<0?'− '+(-b):'+ '+b)+' = '+c;const x=(c-b)/a;const xs=Number.isInteger(x)?String(x):(c-b)+'/'+a+' ≈ '+x.toFixed(2);
  out('#ev',svg(500,150,'<polygon points="250,140 235,120 265,120" fill="#555"/><line x1="60" y1="115" x2="440" y2="115" stroke="#555" stroke-width="5"/><text x="150" y="100" text-anchor="middle" font-size="20" direction="rtl">'+a+'س '+(b<0?'− '+(-b):'+ '+b)+'</text><text x="350" y="100" text-anchor="middle" font-size="20" direction="rtl">'+c+'</text>'));
  out('#o','الميزان متّزن: ما نفعله بأحد الطرفين نفعله بالآخر.<br>١) '+(b<0?'نضيف '+(-b):'نطرح '+b)+' من الطرفين: <span dir="rtl">'+a+'س = '+(c-b)+'</span><br>٢) نقسم الطرفين على '+a+': <span dir="rtl">س = <b>'+xs+'</b></span><br>التحقق: <span dir="rtl">'+a+' × '+(Number.isInteger(x)?x:x.toFixed(2))+' '+(b<0?'− '+(-b):'+ '+b)+' = '+(+(a*x+b).toFixed(2))+'</span>');done('eq')})}};
T.pyr={html:()=>'<div class="row">'+rng('s','طول ضلع القاعدة',1,12,6)+rng('h','الارتفاع',1,12,4)+'</div><div id="yv"></div>'+box,
 init(){bind(['s','h'],()=>{const s=v('s'),h=v('h');shw('s',s);shw('h',h);const l=Math.sqrt(h*h+(s/2)**2),L=2*s*l,B=s*s,V=B*h/3;const k=14;
  out('#yv',svg(400,260,'<polygon points="'+(200-s*k/2)+',220 '+(200+s*k/2)+',220 '+(200+s*k/2+40)+',190 '+(200-s*k/2+40)+',190" fill="#e6f0fa" stroke="#456"/><line x1="'+(220)+'" y1="205" x2="220" y2="'+(205-h*14)+'" stroke="#c0392b" stroke-dasharray="4"/><polygon points="'+(200-s*k/2)+',220 '+(200+s*k/2)+',220 220,'+(205-h*14)+'" fill="rgba(123,182,98,.5)" stroke="#456"/><line x1="'+(200+s*k/2)+'" y1="220" x2="'+(200+s*k/2+40)+'" y2="190" stroke="#456"/><line x1="'+(200+s*k/2+40)+'" y1="190" x2="220" y2="'+(205-h*14)+'" stroke="#456"/>'));
  out('#o','مساحة القاعدة = '+s+'² = '+B+'<br>الارتفاع الجانبي = √('+h+'² + ('+s+'÷٢)²) ≈ '+l.toFixed(2)+'<br>المساحة الجانبية = ½ × محيط القاعدة × الارتفاع الجانبي ≈ <b>'+L.toFixed(2)+'</b><br>المساحة الكلية ≈ <b>'+(L+B).toFixed(2)+'</b><br>الحجم = ⅓ × مساحة القاعدة × الارتفاع = <b>'+(+V.toFixed(2))+'</b> وحدة مكعبة');done('pyr')})}};
const st=document.createElement('style');st.textContent='.lrow{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 8px}.lrow input[type=range]{flex:1;min-width:140px}.lab-out{line-height:1.9;font-size:17px}.chip{padding:8px 12px;border-radius:12px;border:1px solid #bbb;background:#fff;margin:3px;font-size:18px;cursor:pointer}.chip.on{background:#e8f2df}.chip[disabled]{opacity:.35}.tbl td,.tbl th{border:1px solid #ccc;padding:6px 10px}';document.head.appendChild(st);

// ———— محاكاة العلوم التفاعلية (sims.js) ————
T.sim={html:it=>{const M=window.SIMS&&window.SIMS[it.sim];return '<p class="source-note small mut">رسم تعليمي مبسّط؛ الحقائق والأمثلة من درس الكتاب.</p><div id="sim" class="card">'+(M?M.html():'<p>المحاكاة غير متاحة.</p>')+'</div>'},
 init:it=>{const M=window.SIMS&&window.SIMS[it.sim];if(M&&M.init){M.init(A.$('#sim'));A.digits&&A.digits(A.$('#sim'))}done(it.id,100)}};
// ———— تدريب لغوي من الكتاب: همزة، إملاء، إعراب ————
T.drill={html:it=>'<div class="card"><p class="mut small" id="dp"></p><div class="txt" id="dq" style="font-size:24px;font-weight:800;margin:10px 0;font-family:Naskh,Cairo"></div><div class="chips" id="dc" style="justify-content:center"></div><p id="dr" role="status" aria-live="polite"></p><div class="row"><button class="btn" id="dn">السؤال التالي</button></div></div>'+(it.rule?'<details class="card" style="margin-top:10px"><summary>القاعدة من الكتاب</summary><ul>'+it.rule.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ul></details>':''),
 init:it=>{const Q=shuffle(it.data.slice());let i=0,ok=0,ans=false;const show=()=>{if(i>=Q.length){$('#dq').textContent='انتهى التدريب: '+AR(ok)+' من '+AR(Q.length);$('#dc').innerHTML='';$('#dn').textContent='من جديد';done(it.id,Math.round(ok/Q.length*100));return}
  const q=Q[i];ans=false;$('#dp').textContent='السؤال '+AR(i+1)+' من '+AR(Q.length)+(q[4]?' · ص '+AR(q[4]%1000):'');$('#dq').textContent=q[0];const o=q[1].map((x,j)=>[x,j]);const oo=it.keep?o:shuffle(o);
  $('#dc').innerHTML=oo.map(([x,j])=>'<button class="chip" data-j="'+j+'" style="font-family:Naskh,Cairo;font-size:20px">'+esc(x)+'</button>').join('');$('#dr').textContent='';
  $$('#dc .chip').forEach(b=>b.onclick=()=>{if(ans)return;ans=true;const good=+b.dataset.j===q[2];if(good){ok++;A.addXP&&A.addXP(1)}b.classList.add(good?'ok':'bad');$$('#dc .chip').forEach(c=>{if(+c.dataset.j===q[2])c.classList.add('ok')});
   $('#dr').innerHTML=(good?'✓ صحيح. ':'✗ الصواب: <b>'+esc(q[1][q[2]])+'</b>. ')+(q[3]?esc(q[3]):'')})};
  $('#dn').onclick=()=>{if(i>=Q.length){Q.splice(0,Q.length,...shuffle(it.data.slice()));i=0;ok=0;$('#dn').textContent='السؤال التالي'}else i++;show()};show()}};
// ———— الخطّ: نكتب عبارات من الكتاب بخطّ النسخ ————
T.khatt={html:it=>'<p class="mut">اكتب فوق النموذج بإصبعك أو بالفأرة، محافظًا على قواعد خطّ النسخ: الحروف على السطر، والمسافات متساوية.</p><div class="chips" id="kc">'+it.data.map((x,j)=>'<button class="chip'+(j?'':' on')+'" data-j="'+j+'">'+esc(x[0].split(' ').slice(0,3).join(' '))+'…</button>').join('')+'</div><div class="card"><div class="txt" id="kt" style="font-family:Naskh,serif;font-size:30px;text-align:center"></div><canvas class="pad" width="900" height="300" style="width:100%;touch-action:none;background:#fffdf5;border:1px solid #ddd;border-radius:12px"></canvas><div class="row"><button class="btn alt" data-clear>امسح</button><span class="mut small" id="kp"></span></div></div>',
 init:it=>{const cv=A.$('canvas.pad');const x=cv.getContext('2d');let model='';const fit=t=>{const w=t.split(' ');let line=w.slice(0,4).join(' ');return line};
  const draw0=()=>{x.clearRect(0,0,900,300);x.fillStyle='#e7e2cf';let fs=130;x.font=fs+'px Naskh, serif';while(x.measureText(model).width>860&&fs>40){fs-=6;x.font=fs+'px Naskh, serif'}x.textAlign='center';x.textBaseline='middle';x.direction='rtl';x.fillText(model,450,160);x.strokeStyle='#efe9d6';x.beginPath();x.moveTo(30,215);x.lineTo(870,215);x.stroke()};
  const sel=j=>{const d=it.data[j];model=fit(d[0]);$('#kt').textContent=d[0];$('#kp').textContent=d[1]?'من الكتاب ص '+AR(d[1]%1000):'';draw0();done(it.id,100)};
  document.fonts&&document.fonts.load('130px Naskh').then(draw0);let on=false;const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*900/r.width,(e.clientY-r.top)*300/r.height]};
  cv.onpointerdown=e=>{on=true;cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);const[a,b]=pt(e);x.beginPath();x.moveTo(a,b);x.lineWidth=8;x.lineCap='round';x.strokeStyle='#4a5c30'};
  cv.onpointermove=e=>{if(!on)return;const[a,b]=pt(e);x.lineTo(a,b);x.stroke()};cv.onpointerup=()=>on=false;A.$('[data-clear]').onclick=draw0;
  $$('#kc .chip').forEach(b=>b.onclick=()=>{$$('#kc .chip').forEach(c=>c.classList.remove('on'));b.classList.add('on');sel(+b.dataset.j)});sel(0)}};
A.labT=T;
})();
