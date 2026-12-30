/* «إنجازاتي» و«تقرير التعلّم» في الشكل الجديد: صفحة واحدة لكل المواد بدل صفحة في كل مادة.
   للعرض فقط: حساب من حفظ المواد (learner.js) والسجلّ (journal.js) وسجلّ التقرير bustan_report_v1 (report-log.js)، ولا يكتب شيئًا.
   بلا DOM، فتختبره tests/garden-progress.cjs. يستدعيه home.js (GARDEN.build وGARDEN.VIEWS) ويمرّر له أدوات الرسم H. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GARDEN_PROGRESS=api})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],int=v=>Number.isFinite(+v)&&+v>0?Math.floor(+v):0;
const json=v=>{if(typeof v!=='string')return obj(v);try{return obj(JSON.parse(v))}catch(e){return{}}};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/* ———————— الأوسمة ———————— */
/* ستة أوسمة، لكل وسام درجات. الوسام لا يضيع: السلسلة هي أطول سلسلة، لا الحالية. */
const MEDALS=[
 {id:'lessons',pic:'book',t:'الدروس',at:[1,10,25,50,100,200],w:['درس واحد','درسان','دروس','درسًا']},
 {id:'stars',pic:'star',t:'النجوم',at:[3,25,75,150,300,600],w:['نجمة واحدة','نجمتان','نجوم','نجمة']},
 {id:'streak',pic:'drop',t:'أيام متتالية',at:[2,3,7,14,30,60],w:['يوم واحد','يومان','أيام','يومًا']},
 {id:'full',pic:'check',t:'علامة كاملة',at:[1,5,15,40,80],w:['مرة واحدة','مرتان','مرات','مرة']},
 {id:'units',pic:'flag',t:'وحدات مكتملة',at:[1,3,8,16,32],w:['وحدة واحدة','وحدتان','وحدات','وحدة']},
 {id:'trees',pic:'tree',t:'أشجار مثمرة',at:[1,2,3,4],w:['شجرة واحدة','شجرتان','أشجار','شجرة']}
];
/* أوسمة كسبها الطفل في صفحات المواد السابقة ولا يغطّيها ما سبق: تبقى له بأسمائها. */
const POINTS={x100:'مئة نقطة',x1000:'ألف نقطة',lab:'مجرّب',q200:'مثابر'};
const OLD={
 g3:POINTS,core:POINTS,sec:POINTS,
 ui7m:{diag:'المستكشف',c10:'عشرة على عشرة',c50:'لا يتوقف',c200:'صاروخ',base:'الأساس متين',u1:'سيد الأعداد',u2:'سيد الأشكال',q5:'مختبِر',goal:'هدف اليوم',lab:'عالِم صغير',race:'سريع البرق',rev:'لا أكرر خطئي',dch:'بطل التحدي',t60:'ساعة تعلّم',p1000:'ألف نقطة',teach:'أستاذ زيتون',det:'عين المحقق',vill:'باني القرية',board:'بخط يدي',coach:'لماذا؟'},
 ui7e:{}
};
function oldMedals(code,f,s){
 if(f==='ui7e'){const x=obj(s.x),v=Object.assign({},s,x),out=[];
  if(s.place)out.push('المستكشف');if(Object.keys(obj(v.adv)).length)out.push('أول مغامرة');if(int(obj(v.det).n)>=5)out.push('محقّق ماهر');if(Object.keys(obj(v.labs)).length>=3)out.push('عالِم لغة صغير');if(int(obj(v.games).race)>=10)out.push('سريع البديهة');if(v.dch)out.push('هدف اليوم');return out}
 const names=Object.assign({},OLD[f]||{},code==='g8-math'?{u2:'سيد الجبر'}:{}),got=Array.isArray(s.ach)?s.ach:Object.keys(obj(s.ach)).filter(k=>s.ach[k]);
 return got.filter(k=>Object.prototype.hasOwnProperty.call(names,k)).map(k=>names[k]);
}
/* أطول سلسلة أيام في السجلّ (أيام أُكمل فيها درس، من كل الأجهزة). */
function longest(days){
 const on=Object.keys(obj(days)).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Object.values(obj(days[d])).some(c=>c&&c.lessons>0)).sort();let best=0,n=0,prev=null;
 for(const d of on){const [y,m,k]=d.split('-').map(Number),t=Date.UTC(y,m-1,k)/864e5;n=prev!=null&&t-prev===1?n+1:1;prev=t;if(n>best)best=n}
 return best;
}
const tier=(def,n)=>{const k=def.at.filter(x=>n>=x).length;return{k,of:def.at.length,next:def.at[k]||0,prev:k?def.at[k-1]:0}};
/* x: {L, sums, raws, index, outline, rows, j, st}: كل مواد الطفل (ولو من صف سابق)، فما أنجزه لا ينقص حين ينتقل إلى صف جديد. */
function awards(x,stage){
 const n={lessons:0,stars:int(x.st&&x.st.stars),streak:Math.max(int(x.st&&x.st.streak),longest(x.j&&x.j.days)),full:0,units:0,trees:0},old=[];
 for(const code of Object.keys(x.sums)){const s=x.sums[code],d=x.index[code];if(!d||!s.total)continue;
  const raw=x.L.parse(x.raws[code]),les=x.L.lessonStates(code,raw).lessons,o=x.outline&&x.outline[code],units={};
  n.lessons+=s.done;if(stage(s.done,s.total)===4)n.trees++;
  for(const [id] of d.l){const r=les[id];if(!r)continue;if(r.done&&r.score===100)n.full++;if(o&&id in o.of){const u=units[o.of[id]]||(units[o.of[id]]=[0,0]);u[1]++;if(r.done)u[0]++}}
  n.units+=Object.values(units).filter(u=>u[0]===u[1]).length;
  const got=Array.isArray(raw.ach)?raw.ach:Object.keys(obj(raw.ach)).filter(k=>raw.ach[k]);
  if(got.includes('st7')||got.includes('s7'))n.streak=Math.max(n.streak,7);else if(got.includes('st3')||got.includes('s3'))n.streak=Math.max(n.streak,3);
  if(!n.full&&(got.includes('p100')||got.includes('q100')))n.full=1;
  const names=oldMedals(code,d.f,raw);if(names.length)old.push({code,names});
 }
 return{medals:MEDALS.map(d=>Object.assign({id:d.id,pic:d.pic,t:d.t,w:d.w,n:n[d.id]},tier(d,n[d.id]))),old};
}

/* ———————— التقرير ———————— */
const PASS={g3:80,core:70,sec:70,ui7m:80,ui7e:80,early:80};
/* آخر سبعة أيام، اليوم آخرها. log: bustan_report_v1. rows: مواد الصف المفتوحة وحدها. */
function report(x,log,now){
 const t=new Date(now),days=Array.from({length:7},(_,i)=>new Date(t.getFullYear(),t.getMonth(),t.getDate()-6+i)),from=days[0].getTime(),keys=days.map(ymd),S=obj(json(log).subj);
 const ms=keys.map(()=>0),on=keys.map(()=>false),learned=[],help=[],wrong=[],subjects=[];let n=0,ok=0,lastAt=0,any=false;
 const mark=time=>{if(time>=from){const i=keys.indexOf(ymd(new Date(time)));if(i>=0)on[i]=true}};
 for(const r of x.rows){
  if(r.lock)continue;const d=x.index[r.code],s=x.sums[r.code];if(!d||!s)continue;
  const l=obj(S[r.code]),st=x.L.lessonStates(r.code,x.raws[r.code]).lessons,ev={};
  arr(x.j&&x.j.events).forEach(e=>{if(e&&e.type==='lesson_complete'&&e.subject===r.code&&e.t>=from)ev[e.lesson]=e.t});
  let wk=0;
  for(const row of d.l){const id=row[0],q=st[id];if(!q)continue;
   const at=Math.max(q.t||0,ev[id]||0),item={code:r.code,s:r.s,sub:r.full,id,t:row[1],score:q.score,stars:x.L.starsOf(q.done,q.score),at,href:x.L.lessonHref(r.code,id),unit:(/^((?:الوحدة|الدرس|Unit)\s[^:—]{1,18}?)\s*[:—]/.exec(String(d.u&&d.u[row[2]]||''))||[])[1]||''};
   if(q.done||q.score!=null)any=true;if(at>lastAt)lastAt=at;
   if(q.done&&at>=from){learned.push(item);wk++;mark(at)}
   if((!q.done||d.f==='early')&&q.score!=null&&q.score<(PASS[d.f]||70)){// الأول والثاني: الدرس يكتمل بأي نتيجة، فالضعيف منه يحتاج إلى مساعدة
    help.push(item);mark(at)}}
  keys.forEach((k,i)=>{const v=int(obj(l.days)[k]);ms[i]+=v;if(v>=6e4)on[i]=true;const a=arr(obj(l.dn)[k]);n+=int(a[0]);ok+=Math.min(int(a[0]),int(a[1]));if(int(a[0]))on[i]=true});
  Object.keys(obj(l.days)).forEach(k=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(k);if(m&&int(l.days[k]))lastAt=Math.max(lastAt,new Date(+m[1],m[2]-1,+m[3]).getTime())});
  const bad=arr(l.wrong).filter(w=>w&&typeof w==='object'&&typeof w.q==='string'&&w.q.trim()).map(w=>({code:r.code,s:r.s,sub:r.full,l:String(w.l||''),q:w.q.replace(/[\u200b-\u200d\u2060\ufeff]+$/,'').trim(),a:String(w.a||''),c:String(w.c||''),t:int(w.t)})).reverse();
  bad.forEach(w=>{if(w.t>=from)wrong.push(w);if(w.t>lastAt)lastAt=w.t});
  if(int(l.n)||int(l.ms))any=true;
  subjects.push({code:r.code,s:r.s,full:r.full,path:r.path,d:r.d,n:r.n,stage:r.stage,stars:s.stars,week:wk,ms:int(l.ms),answered:int(l.n),correct:Math.min(int(l.n),int(l.ok)),next:s.nextLesson,wrong:bad.slice(0,12)});
 }
 // أيام السجلّ (كل الأجهزة)
 keys.forEach((k,i)=>{if(Object.values(obj(obj(x.j&&x.j.days)[k])).some(c=>c&&(c.lessons>0||c.answers>0)))on[i]=true});
 learned.sort((a,b)=>b.at-a.at);help.sort((a,b)=>b.at-a.at);wrong.sort((a,b)=>b.t-a.t);
 const min=ms.map(v=>v>0?Math.max(1,Math.round(v/6e4)):0),idle=lastAt?Math.max(0,Math.round((new Date(t.getFullYear(),t.getMonth(),t.getDate())-new Date(new Date(lastAt).setHours(0,0,0,0)))/864e5)):null;
 return{days:days.map((d,i)=>({at:d.getTime(),dow:(d.getDay()+1)%7,min:min[i],on:on[i],today:i===6})),minutes:Math.round(ms.reduce((a,b)=>a+b,0)/6e4),active:on.filter(Boolean).length,answered:n,correct:ok,learned,help,wrong:wrong.slice(0,10),subjects,any,idle:any||lastAt?idle:null};
}

/* ———————— الرسم ———————— */
const MONTHS=['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
function draw(H){
 const {AR,esc,ic,li,tree,head,zay,plural,up,count,STAGE,DAYS,starsW,lessonsW,daysW,starRow,stage,locked}=H,W=(n,w)=>plural(n,...w),pc=n=>AR(n)+'٪';
 const time=m=>m<1?'':m<60?W(m,['دقيقة واحدة','دقيقتان','دقائق','دقيقة']):W(Math.floor(m/60),['ساعة','ساعتان','ساعات','ساعة'])+(m%60?' و'+W(m%60,['دقيقة','دقيقتان','دقائق','دقيقة']):'');
 const date=t=>{const d=new Date(t);return AR(d.getDate())+' '+MONTHS[d.getMonth()]};
 const toNext=r=>{if(r.stage===4)return'شجرتك مثمرة!';if(!r.d)return'أول درس ينبت البذرة.';let k=0;while(stage(r.d+k,r.n)===r.stage&&k<=r.n)k++;return`بعد ${plural(k,'درس واحد','درسين','دروس','درسًا')} تصير ${STAGE[r.stage+1]}.`};
 const medal=a=>{const top=a.k===a.of,w=a.next?Math.max(a.n?4:0,Math.round(a.n/a.next*100)):100;
  return `<li class="medal${a.k?' on':''}"><span class="md" aria-hidden="true">${ic(a.pic)}</span><div class="grow"><b>${a.t}</b><small>${a.n?W(a.n,a.w):'لم يبدأ بعد'}</small><span class="bar" aria-hidden="true"><i style="width:${w}%"></i></span><small class="nx">${top?'وصلت إلى أعلى درجة!':`${a.k?'الدرجة التالية':'أول وسام'} عند ${AR(a.next)}`}</small></div>${a.k?`<span class="chip deg"><span class="sr">الدرجة </span>${AR(a.k)}<span class="sr"> من ${AR(a.of)}</span></span>`:''}</li>`};
 function awardsView(m){
  const R=m.rows.filter(r=>!r.lock),A=m.awards(),got=A.medals.filter(a=>a.k).length,name=c=>{const r=m.rows.find(r=>r.code===c);return r?r.full:m.codeName(c)};
  return `${head('إنجازاتي',m.stars?'معك '+starsW(m.stars)+' من كل المواد.':'أول درس يعطيك أول نجمة.','basket')}${R.length?`<section class="card"><header><h2>أشجاري</h2></header><ul class="list">${R.map(r=>li('#'+r.code,r.s,`<b>${esc(r.full)}</b><small>${STAGE[r.stage]}، ${toNext(r)}</small>`,'',`<span class="pic">${tree(m,r.s,r.stage,1)}</span>`)).join('')}</ul></section>`:locked()}
<section class="card"><header class="row"><h2>أوسمتي</h2><span class="muted">${got?`${AR(got)} من ${AR(A.medals.length)}`:'أول درس يفتح أول وسام'}</span></header><ul class="medals">${A.medals.map(medal).join('')}</ul></section>${A.old.length?`<section class="card"><header><h2>أوسمة من موادي</h2></header>${A.old.map(o=>`<div class="olds"><h3>${esc(name(o.code))}</h3><p>${o.names.map(n=>`<span class="chip deg">${ic('cup')} ${n}</span>`).join(' ')}</p></div>`).join('')}</section>`:''}
<section class="card"><header><h2>كيف تكبر الشجرة</h2></header><ul class="grow5">${['لم تبدأ بعد','أول درس','١٥٪ من الدروس','٤٠٪ من الدروس','٧٠٪ من الدروس'].map((t,i)=>`<li>${tree(m,'math',i,1)}<b>${STAGE[i]}</b><small>${t}</small></li>`).join('')}</ul></section>`;
 }
 /* التقرير يخاطب الأهل. الجملة الأولى خطوة واحدة واضحة، ثم الأرقام. */
 const link=(r,t,cls)=>`<a class="btn ${cls||''}" data-code="${esc(r.code)}" href="${esc(up(r.href))}">${t} ${ic('next')}</a>`;
 function advice(R){
  const nx=R.subjects.filter(s=>s.next).sort((a,b)=>b.week-a.week||b.d-a.d)[0],next=nx&&{code:nx.code,href:nx.next.href,t:nx.next.title,sub:nx.full},L=r=>`«<bdi>${esc(r.t)}</bdi>» في ${esc(r.sub)}`;
  if(!R.any)return next?['ابدؤوا معًا بأول درس',`لم يبدأ طفلكم بعد. أول درس: ${L(next)}.`,link(next,'افتح الدرس')]:['لا دروس بعد','','' ];
  if(R.help.length){const w=R.help[0];return['راجعوا معه درسًا واحدًا',`نتيجته في ${L(w)} ${pc(w.score)}. إعادة الدرس معكم تساعده.`,link(w,'افتح الدرس')]}
  if(R.idle>=3&&next)return['حان وقت العودة',`آخر تعلّم كان قبل ${plural(R.idle,'يوم واحد','يومين','أيام','يومًا')}. درس قصير اليوم يكفي: ${L(next)}.`,link(next,'افتح الدرس')];
  if(!next)return['أتمّ كل الدروس!','راجعوا معه ما يحبّ من موادّه.',''];
  return['أداء جيّد، واصلوا',`الدرس التالي: ${L(next)}.`,link(next,'افتح الدرس')];
 }
 const N0=n=>n?AR(n):'<em class="z">صفر</em>';// الصفر العربي يشبه النقطة، فنكتبه كلمة
 const tile=(v,t,s)=>`<li><b>${v}</b><span>${t}</span>${s?`<small>${s}</small>`:''}</li>`;
 function chart(R){
  const top=Math.max(10,...R.days.map(d=>d.min));
  return `<ul class="bars">${R.days.map(d=>`<li class="${d.today?'now':''}"><span class="v" aria-hidden="true">${d.min?AR(d.min):''}</span><i aria-hidden="true" style="height:${d.min?Math.max(4,Math.round(d.min/top*100)):0}%"></i><span class="n">${DAYS[d.dow]}</span><span class="sr">: ${d.min?time(d.min):d.on?'تعلّم دون وقت مسجّل':'لا تعلّم'}</span></li>`).join('')}</ul>`;
 }
 const wrongList=L=>`<ul class="wrongs">${L.map(w=>`<li><p class="muted small">${esc(w.sub)}${w.l&&w.l!=='عام'?'، <bdi>'+esc(w.l)+'</bdi>':''}</p><p class="q" dir="auto">${esc(w.q)}</p><p class="small"><span class="no">إجابته: <bdi>${esc(w.a||'بلا نص')}</bdi></span>${w.c?` <span class="yes">الصحيح: <bdi>${esc(w.c)}</bdi></span>`:''}</p></li>`).join('')}</ul>`;
 const lessonItem=(x,more)=>li(up(x.href),x.s,`<b dir="auto">${esc(x.t)}</b><small>${esc(x.sub)}${x.unit?`، <bdi>${esc(x.unit)}</bdi>`:''}${more||''}</small>`,` data-code="${esc(x.code)}"`);
 const fold=(L,f,u)=>`<ul class="list">${L.slice(0,5).map(f).join('')}</ul>${L.length>5?`<details class="more" data-u="more-${u}"><summary>${plural(L.length-5,'درس واحد آخر','درسان آخران','دروس أخرى','درسًا آخر')} ${ic('down')}</summary><ul class="list">${L.slice(5,30).map(f).join('')}</ul></details>`:''}`;
 const lockCard=m=>m.pin?'':`<details class="card more noprint" data-u="pin"><summary><b>احموا التقرير برقم للأهل</b> ${ic('down')}</summary><p class="muted">يُطلب الرقم عند فتح التقرير على هذا الجهاز. قفل خفيف كي لا يدخل الأطفال بالخطأ.</p>${pinForm('new')}</details>`;
 const field=(id,t)=>`<label class="fld"><span>${t}</span><input id="${id}" type="password" inputmode="numeric" maxlength="6" autocomplete="off" required></label>`;
 const pinForm=k=>`<form class="pinf" data-pin="${k}" novalidate>${k==='new'?field('pin1','رقم من ٤ إلى ٦ أرقام')+field('pin2','أعيدوا كتابة الرقم'):field('pin1','الرقم')}<button class="btn sm">${k==='new'?'حفظ الرقم':'عرض التقرير'}</button><p class="msg" role="alert" id="pinmsg"></p></form>`;
 const gate=m=>`${head('تقرير التعلّم','هذه الصفحة للأهل.','teacher')}<section class="card"><header><h2>أدخلوا رقم الأهل</h2></header>${pinForm('ask')}<p class="muted small">${m.account?`نسيتم الرقم؟ التقرير موجود أيضًا في <a class="lnk" href="${H.ACCOUNT}">حساب العائلة</a>.`:'هو الرقم الذي اخترتموه على هذا الجهاز.'}</p></section>`;
 function reportView(m,code){
  if(m.gate)return gate(m);
  const R=m.report(),one=R.subjects.find(s=>s.code===code);if(one)return subjectReport(m,R,one);
  const who=[m.name,m.gname].filter(Boolean).map(esc).join('، '),title=head('تقرير التعلّم',who,'teacher');if(!R.subjects.length)return title+locked();
  const [h,p,b]=advice(R),span=`من ${date(R.days[0].at)} إلى ${date(R.days[6].at)}`;
  return `${title}<section class="card tip"><div class="grow"><h2>${h}</h2><p>${p}</p></div>${b}</section>
${R.any?`<section class="card"><header class="row"><h2>آخر سبعة أيام</h2><span class="muted">${span}</span></header><ul class="tiles">${tile(N0(R.learned.length),'دروس تعلّمها')}${tile(N0(R.active)+'<em> من ٧</em>','أيام تعلّم')}${R.minutes||!R.active?tile(N0(R.minutes),'دقائق تعلّم'):tile('—','دقائق تعلّم','لا وقت مسجّل')}${tile(R.answered?pc(Math.round(R.correct/R.answered*100)):'—','إجابات صحيحة',R.answered?'من '+W(R.answered,['سؤال واحد','سؤالين','أسئلة','سؤالًا']):'لا إجابات بعد')}</ul>${R.minutes?`<h3 class="cap">دقائق التعلّم كل يوم</h3>${chart(R)}`:''}</section>
<div class="two even"><section class="card"><header><h2>ما تعلّمه</h2></header>${R.learned.length?fold(R.learned,x=>lessonItem(x,`، ${starsW(x.stars)} من ثلاث`),'done'):`<p class="muted">لم يُكمل درسًا في آخر سبعة أيام.</p>`}</section><section class="card"><header><h2>يحتاج إلى مساعدة</h2></header>${R.help.length?fold(R.help,x=>lessonItem(x,`، أفضل نتيجة ${pc(x.score)}`),'help'):`<p class="muted">لا دروس متعثّرة الآن.</p>`}</section></div>
${R.wrong.length?`<details class="card more" data-u="wrong" open><summary><h2>أسئلة أخطأ فيها</h2> ${ic('down')}</summary>${wrongList(R.wrong)}</details>`:''}`:''}
<section class="card"><header><h2>المواد</h2></header><ul class="list">${R.subjects.map(s=>li('#report/'+s.code,s.s,`<b>${esc(s.full)}</b><small>${s.d?`${count(s)} درسًا`:'لم تبدأ بعد'}${s.answered?`، ${pc(Math.round(s.correct/s.answered*100))} إجابات صحيحة`:''}</small><span class="bar" aria-hidden="true"><i style="width:${s.d?Math.max(3,Math.round(s.d/s.n*100)):0}%"></i></span>`)).join('')}</ul></section>
<button type="button" class="btn line sm self noprint" data-print>${ic('task')} اطبعوا التقرير</button>${lockCard(m)}`;
 }
 function subjectReport(m,R,s){
  const p=m.page(s.code),help=R.help.filter(x=>x.code===s.code),tm=time(Math.round(s.ms/6e4));
  const row=l=>`<li><a class="les ${l.done?'done':l.again?'again':''}" data-code="${esc(s.code)}" href="${esc(up(l.href))}"><span class="mk">${ic(l.done?'check':l.again?'again':'book')}</span><span class="grow"><b dir="auto">${esc(l.t)}</b><small>${l.done?'مكتمل'+(l.score!=null?'، أفضل نتيجة '+pc(l.score):''):l.again?'لم يُتقن بعد، أفضل نتيجة '+pc(l.score):'لم يبدأ'}</small></span>${l.done?starRow(l.stars):''}</a></li>`;
  return `<p class="crumb"><a href="#report">تقرير التعلّم</a></p>${head(esc(s.full),[m.name,m.gname].filter(Boolean).map(esc).join('، '),'teacher')}<section class="card"><ul class="tiles">${tile(N0(s.d)+`<em> من ${AR(s.n)}</em>`,'دروس مكتملة')}${tile(N0(s.stars),'نجوم')}${tile(s.answered?pc(Math.round(s.correct/s.answered*100)):'—','إجابات صحيحة',s.answered?'':'لا إجابات بعد')}${tile(s.ms>=6e4?AR(Math.round(s.ms/6e4)):'—','دقائق تعلّم',tm&&s.ms>=36e5?tm:'')}</ul></section>
${help.length?`<section class="card"><header><h2>يحتاج إلى مساعدة</h2></header>${fold(help,x=>lessonItem(x,`، أفضل نتيجة ${pc(x.score)}`),'help')}</section>`:''}${s.wrong.length?`<details class="card more" data-u="wrong"><summary><h2>آخر الأسئلة التي أخطأ فيها</h2> ${ic('down')}</summary>${wrongList(s.wrong)}</details>`:''}
<section class="units" aria-labelledby="ut"><header><h2 id="ut">الدروس</h2></header>${p.flat?`<section class="card"><ol class="lessons">${p.groups.map(g=>row(g.les[0])).join('')}</ol></section>`:p.groups.map(g=>`<details class="card unitbox${g.d===g.les.length?' all':''}" data-u="${esc(g.k)}"><summary><span class="ring" style="--p:${Math.round(g.d/g.les.length*100)}">${g.d===g.les.length?ic('check'):g.d?`<i>${AR(g.d)}</i>`:''}</span><span class="grow">${g.no?`<small>${esc(g.no)}</small>`:''}<b role="heading" aria-level="3" dir="auto">${esc(g.t||g.no)}</b><small>${g.d?`${AR(g.d)} من ${AR(g.les.length)} دروس`:lessonsW(g.les.length)}</small></span>${ic('down')}</summary><ol class="lessons">${g.les.map(row).join('')}</ol></details>`).join('')}</section>
<p class="noprint"><a class="btn line sm" data-code="${esc(s.code)}" href="${esc(up(s.path))}#/report">الجدول الكامل وأدوات المادة</a></p>`;
 }
 return{awards:awardsView,report:reportView};
}
return{MEDALS,awards,longest,report,draw};
});
