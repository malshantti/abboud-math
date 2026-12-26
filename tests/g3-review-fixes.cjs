'use strict';
// الجولة الثانية لحلقة الصفّ الثالث (R9، R10): اختبار موجَّه لكلّ خلل وُجد في المراجعتين، يفشل على النسخة السابقة لإصلاحه.
// يعمل بلا jsdom (دوالّ loop.js النقيّة ومحتوى الصفّ الحقيقيّ في vm). اختبار «متابعة» في jsdom موجود في g3-learning-loop.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m)},J=x=>x===undefined?x:JSON.parse(JSON.stringify(x)),eq=(a,b,m)=>{checks++;assert.deepEqual(J(a),J(b),m)};
const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('g3/shared/loop.js'),ctx);const P=ctx.G3LOOP;
const T0=new Date(2026,11,16,10,0).getTime(),H=36e5,DAY=864e5;
function loadSubject(sub){const html=read('g3/'+sub+'/index.html');const srcs=[...html.matchAll(/<script src="([^"?]+)/g)].map(m=>m[1]).filter(s=>!s.startsWith('../')&&!/audio/.test(s));
 const c={console,Math};c.window=c;c.APP={ar:String,rnd:n=>Math.floor(Math.random()*n),shuffle:a=>a.slice(),esc:String,pick:a=>a[0],$:()=>null,$$:()=>[],R:{},S:{done:{},seen:{}}};vm.createContext(c);
 for(const s of srcs)vm.runInContext(read('g3/'+sub+'/'+s),c);return c.G3}
const G={};for(const sub of ['math','arabic','english','science'])G[sub]=loadSubject(sub);
const lesson=(sub,id)=>G[sub].units.flatMap(u=>u.les).find(l=>l.id===id);
const F=s=>P.fold(s).replace(/[^\p{L}\p{N}]+/gu,'');
// ما يعرضه زرّ «اقرأ الشرح مرّة أخرى» في الاختبار، كما في g3.js (tagQ ثمّ C.stepOf).
const panel=(sub,u,l,q)=>{let st=P.stepFor(l,q),from=l;if(st<0){const s=P.storyFor(u.les,q);if(s){st=s.st;from=u.les.find(x=>x.id===s.id)}}return st<0?null:from.steps[st]};

// R9 P1-1: سؤال الفهم في دروس القراءة يعيد القصّة، لا خطوة «اقرأ السؤال واختر الجواب.».
{let n=0;for(const u of G.arabic.units)for(const l of u.les){if(!/^a\d+r$/.test(l.id))continue;
  for(const q of l.qs||[]){n++;const s=panel('arabic',u,l,q),t=P.plain(s&&s.b);
   ok(s&&t.length>=80&&/class="ar-t"/.test(s.b)&&!/^اقرأ السؤال/.test(t),l.id+' «'+P.plain(q.q)+'»: the re-read panel shows the story ('+t.length+' characters)')}}
 ok(n>=150,'every reading-lesson quiz question checked ('+n+')');
 for(const sub of Object.keys(G))for(const u of G[sub].units)for(const l of u.les)for(const q of l.qs||[]){const s=panel(sub,u,l,q);
  if(s)ok(!P.thin(s),sub+' '+l.id+' «'+P.plain(q.q).slice(0,40)+'»: the panel is never an instruction-only step')}
 // a12v «صواب أم خطأ» عن قصّة a12r: يفتح قصّة الدرس السابق في الوحدة.
 const u=G.arabic.units.find(x=>x.les.some(l=>l.id==='a12v')),l=lesson('arabic','a12v');
 for(const q of l.qs.filter(x=>/صواب\/خطأ/.test(x.q))){const s=P.storyFor(u.les,q);eq(s&&s.id,'a12r',P.plain(q.q)+' → the a12r story')}
 // ولا قصّة غريبة لسؤال لا يتعلّق بها (حروف الجرّ في a26v): لا زرّ، ويبقى شرح الجواب.
 const u26=G.arabic.units.find(x=>x.les.some(l=>l.id==='a26v')),q26=lesson('arabic','a26v').qs.find(q=>/فدوى طوقان/.test(q.q));
 eq([P.stepFor(lesson('arabic','a26v'),q26),P.storyFor(u26.les,q26)],[-1,null],'a26v preposition item: no unrelated story panel');
 const g3=read('g3/shared/g3.js');ok(/storyFor\(l\.u\.les,q\)/.test(g3)&&/find\(q\.sl\|\|q\.from\)/.test(g3),'g3.js tags the unit story (sl) and C.stepOf opens it');
 ok(/sl:q\.sl/.test(read('g3/shared/core.js')),'«أعِد الأخطاء» keeps the story link');}

// R9 P1-2: اختبار jsdom يعرف السؤال بموضعه؛ أسئلة الصور بنصّ واحد لها أجوبة مختلفة.
{const e8=lesson('english','e8l'),dup=e8.qs.filter(q=>P.plain(q.q)==="What's the weather?");
 ok(dup.length>=2&&new Set(dup.map(q=>q.o[q.a])).size>=2,'e8l has picture questions whose visible text is the same and whose answers differ');
 const t=read('tests/g3-learning-loop.cjs');ok(!/answers\[qt\]/.test(t)&&/backs\.shift\(\)/.test(t),'the drive keys answers by quiz position, not by question text');}

// R9 P1-3: a17v «ذهب سليم بصحبة …»: المفتاح «لا» كما في الكتاب (ص ٢٢)، والعبارة والشرح يطابقان القصّة.
{const story=P.plain(lesson('arabic','a17r').steps[0].b),l=lesson('arabic','a17v');
 ok(F(story).includes(F('ذهب سليم وأخته عبير بصحبة والديهما إلى المشتل')),'the a17r story: Salim went with his sister and both parents');
 const q=l.qs.find(x=>/بصحبة/.test(x.q));eq([q.q,q.o[q.a]],['ذهب سليم بصحبة أمّه وحدها إلى المشتل.','لا'],'the statement says «with his mother alone», so «لا» is right');
 ok(F(q.ex).includes(F('ذهب سليم وأخته عبير بصحبة والديهما إلى المشتل'))&&/وحدها/.test(q.ex),'the explanation quotes the story and says why: not with his mother alone');
 ok(F(l.steps[0].b).includes(F('بصحبة أمّه وحدها')),'the lesson table shows the same statement');}

// R9 P1-4: «القريتان» في القرآن الكريم (الزخرف ٣١) مكّة والطائف.
{const l=lesson('arabic','a24v'),q=l.qs.find(x=>/القريتان/.test(x.q));
 ok(/مكّة والطائف/.test(q.q)&&!/المدينة/.test(q.q),'a24v: Makkah and Taif');eq(q.o[q.a],'اللتان','key kept: dual feminine');ok(/مثنّى مؤنّث/.test(q.ex),'grammar point kept');
 ok(!/مكّة والمدينة، هما القريتان/.test(read('g3/arabic/content-p2.js')+read('g3/arabic/content-ex.js')),'the wrong pair is gone from the content');}

// R10 P1-1 (/tmp/r10-tools/qzombie.cjs): تبويب قديم يصحّح سؤالًا خاطئًا فقط، فلا يغلب انتهاء المراجعة على جهاز آخر.
{const base={done:{m3:60},seen:{},log:[],ll:T0-30*DAY,rv:{m3:{box:2,due:T0,n:3,t:T0-7*DAY,q:['m3-q1']}},rgone:{}};
 const tab=P.normalize(J(base),T0);// تبويب على اللوح فُتح عند T0
 const phone=P.plan(P.normalize(J(base),T0+H),{mode:'spaced',items:[0,1,2].map(i=>({idx:i,from:'m3',q:'m3-q'+(i+1)})),res:[{first:true},{first:true},{first:true}],now:T0+H});
 ok(!phone.next.rv&&phone.next.rgone.m3===T0+H,'phone: m3 passes its last box and leaves the queue');
 const t2=P.plan(tab,{mode:'mixed',items:[{idx:0,from:'m3',q:'m3-q1'},{idx:1,from:'m1',q:'m1-q1'}],res:[{first:true},{first:true}],now:T0+2*H});
 eq(t2.next.rv.m3,{box:2,due:T0,n:3,t:T0-7*DAY},'stale tab: only q changed, so t stays');
 // الخادم: يُؤخذ المدخل بآخر t، والانتهاء الأحدث منه يغلبه (ProgressMerge::lessonQueue)؛ ثمّ يحمّل الهاتف النسخة المدموجة.
 const gone=Object.assign({},t2.next.rgone);for(const [k,v] of Object.entries(phone.next.rgone))gone[k]=Math.max(gone[k]||0,v);
 const merged=P.normalize(Object.assign({},t2.next,{rgone:gone}),T0+8*H);
 eq(P.dueList(merged,T0+8*H,['m1','m3']),[],'the finished review does not come back');
 // تغيير حقيقيّ في الجدول (خطأ جديد) ما زال يأخذ وقته.
 const t3=P.plan(tab,{mode:'mixed',items:[{idx:0,from:'m3',q:'m3-q2'},{idx:1,from:'m3',q:'m3-q1'}],res:[{first:false},{first:true}],now:T0+2*H,started:()=>true});
 eq([t3.next.rv.m3.box,t3.next.rv.m3.t],[0,T0+2*H],'a real schedule change is stamped now');}

// R10 P1-2 (/tmp/r10-tools/w10.cjs): إتقان ٧٠–٧٩ على جهاز بالنسخة القديمة بعد أن تحوّل جهاز آخر يبقى حين يتحدّث.
{const A=P.normalize({xp:0,done:{},seen:{},log:[]},T0);// الجهاز أ يحمّل الحلقة: ll=T0، ويرفعها إلى الحساب
 const B=Object.assign(J(A),{done:{m1:75},log:[{t:T0+DAY,k:'m1',n:'m1',pc:75}]});// الجهاز ب (النسخة القديمة) يسحبها ويسجّل ٧٥
 const N=P.normalize(B,T0+DAY+H);ok(N.ll===T0&&P.mastered(N,'m1')&&N.seen['ms:m1']===1,'B updates: the old-version 75 stays mastered');
 const own=P.normalize({done:{m2:75},seen:{},ll:T0,log:[{t:T0+DAY,k:'m2',n:'m2',pc:75,lp:1}]},T0+2*DAY);ok(!P.mastered(own,'m2'),'the loop\'s own 75 (lp:1) is not mastery');
 const rev=P.normalize({done:{m4:72},seen:{},ll:T0,log:[{t:T0+DAY,k:'m4',pc:72,review:true}]},T0+2*DAY);ok(!P.mastered(rev,'m4'),'a review-round log entry never grants mastery');
 // سجلّ ممتلئ (٢٠٠): نتيجة قديمة خرجت منه؛ ما لا يفسّره مدخل موسوم بالدرجة نفسها يبقى متقنًا، وما يفسّره لا.
 const full=Array.from({length:200},(_,i)=>({t:T0+i,k:'x'+(i%5),n:'',pc:50,lp:1}));full[199]={t:T0+199,k:'m6',n:'',pc:74,lp:1};
 const F2=P.normalize({done:{m5:73,m6:74},seen:{},ll:T0,log:full},T0+3*DAY);ok(P.mastered(F2,'m5')&&!P.mastered(F2,'m6'),'full log: an unexplained 73 is grandfathered, the loop\'s own 74 is not');
 const short=P.normalize({done:{m5:73},seen:{},ll:T0,log:[{t:T0,k:'x',pc:50,lp:1}]},T0+DAY);ok(!P.mastered(short,'m5'),'a log that is not full explains every result: no guess');
 ok(/if\(LP\)log\.lp=1/.test(read('g3/shared/core.js'))&&/k:'adv:race'[^}]*lp:1\}/.test(read('g3/shared/g3.js')),'the loop tags its own log entries (finish, the one-minute race)');}

// R9 P2-1: ll ≤ 0 يُعامَل كأنّه غير موجود (أوّل تحميل)، فنتيجة ٧٠–٧٩ قديمة لا تضيع.
{const N=P.normalize({done:{a:75},seen:{},ll:0,log:[]},T0);ok(P.mastered(N,'a')&&N.seen['ms:a']===1&&N.ll===T0,'ll:0 → grandfathered on first load');
 const M=P.normalize({done:{a:75},seen:{},ll:-5,log:[]},T0);ok(P.mastered(M,'a'),'ll:-5 → grandfathered');}

// R9 P2-2: مدخل يعود في الملّي ثانية نفسها التي انتهى فيها (أو بعد رجوع الساعة) لا يحذفه التحميل التالي.
{const S={done:{L:85},seen:{},ll:T0-DAY,rv:{L:{box:2,due:T0-1,n:3,t:T0-DAY}},rgone:{}};
 const it=(n,from)=>Array.from({length:n},(_,i)=>({idx:i,from,q:'q'+i}));
 const a=P.plan(S,{mode:'spaced',items:it(2,'L'),res:[{first:true},{first:true}],now:T0});ok(!a.next.rv&&a.next.rgone.L===T0,'passes the last box at T0');
 const b=P.plan(a.next,{mode:'mixed',items:it(2,'L'),res:[{first:false},{first:true}],now:T0,started:()=>true});ok(b.next.rv.L.t>b.next.rgone.L,'re-added in the same millisecond: t after the removal');
 eq(P.dueList(P.normalize(b.next,T0+2*DAY),T0+2*DAY),['L'],'…and it survives the next load');
 const c=P.plan(a.next,{mode:'mixed',items:it(1,'L'),res:[{first:false}],now:T0-H,started:()=>true});ok(c.next.rv.L.t>T0,'clock moved back: still after the removal');}

// R9 P2-7: تلميح «سؤال سريع» الأوّل لا يدلّ على الجواب وحده (s12: عنوان الخطوة «الجمل سفينة الصحراء» وجوابه «سفينة الصحراء»).
// تلميح يذكر الجواب مع خيار آخر («اللام الشمسيّة واللام القمريّة») لا يختار، فيبقى.
{let n=0;for(const sub of Object.keys(G))for(const l of G[sub].units.flatMap(u=>u.les))(l.steps||[]).forEach((s,i)=>{if(!s.ck)return;n++;const r=P.recall(l,i),o=s.ck.o,ans=o[s.ck.a],has=t=>F(t).length>=3&&F(r.hint).includes(F(t));
  ok(!(has(ans)&&!o.some((t,j)=>j!==s.ck.a&&has(t))),sub+' '+l.id+'/'+i+' first-miss hint does not point to the answer «'+P.plain(ans)+'» alone: '+r.hint)});
 ok(!/سفينة الصحراء/.test(P.recall(lesson('science','s12'),2).hint),'s12: the camel hint no longer says «سفينة الصحراء»');
 ok(n>=190,'all step checks ('+n+')');}

// R9 المحتوى: الضرب كما يقرؤه الكتاب (m21: «5 × 2 … ٥ اثنينات»؛ m22–m29: «٤ مجموعات في كلّ منها ٣ … = 4 × 3»): العامل الأوّل عدد المجموعات.
{const AR='٠١٢٣٤٥٦٧٨٩',ar=n=>String(n).replace(/\d/g,d=>AR[d]);let n=0;
 ok(/5 × 2 = 10/.test(P.plain(lesson('math','m21').steps[0].b))&&/٥ اثنينات/.test(lesson('math','m21').steps[0].b),'m21 reads 5 × 2 as five twos');
 for(let id=21;id<=29;id++){const l=lesson('math','m'+id);for(const q of (l.qs||[]).concat(l.steps.map(s=>s.ck).filter(Boolean))){const m=/^(\d) × (\d) = \?$/.exec(P.plain(q.q));if(!m)continue;const a=+m[1],b=+m[2];if(a<2||b<2)continue;n++;
  const groups=a===2?'مجموعتين في كلّ منهما '+ar(b):ar(a)+' مجموعات في كلّ منها '+ar(b);
  ok(q.ex.startsWith(ar(a)+' × '+ar(b)+' تعني '+groups),'m'+id+' '+a+' × '+b+': '+a+' groups of '+b+' — '+q.ex)}}
 ok(n>=70,'multiplication facts checked ('+n+')');
 const mul=G.math.basics.find(b=>b.id==='mul');for(const c of mul.cards){const m=/^(\d) × (\d)$/.exec(c[0]);ok(m&&mul.ex[c[0]].startsWith(ar(m[1])+' × '+ar(m[2])+' تعني '+ar(m[1])+' مجموعات'),'basics '+c[0]+': '+mul.ex[c[0]])}
 // m37: «طربوش» الحفلة في الدرس قبّعة مدبّبة؛ الشرح يقول ذلك، فلا يُفهم أنّ للطربوش التقليديّ المسطّح رأسًا.
 for(const q of lesson('math','m37').qs.concat(lesson('math','m37').steps.map(s=>s.ck).filter(Boolean)))if(/الطربوش/.test(q.q))ok(/الحفلة/.test(q.ex)&&/مدبّب/.test(q.ex),'m37 «'+q.q+'»: the party hat of the lesson — '+q.ex)}

// R9 المحتوى: شروح عربيّة وإنجليزيّة كانت تعيد الجواب أو تخطئ في المصطلح.
{const ab=G.arabic.basics;
 for(const [k,cue] of [['منح','أعطاه'],['فرحت','بالهديّة'],['طويلة','الزرافة'],['الدجاج','عرينًا'],['الأسد','قنًّا'],['الأغنام','سياج']]){
  const b=ab.find(x=>x.ex&&x.ex[k]!=null),e=b&&b.ex[k];ok(e&&e.includes(cue)&&e.trim().split(/\s+/).length>=8,'arabic basics «'+k+'» gives a cue, not just the answer: '+e)}
 const arx=read('g3/arabic/content-ex.js');for(const bad of ['للمتكلّمين الجماعة','كما مهندس','\'سعاد مؤنّث','\'هدى مؤنّث','اسم «جامعة النجاح»'])ok(!arx.includes(bad),'arabic wording fixed: '+bad);
 const en=lesson('english','e16l').qs.find(q=>q.q==='Nour lives in ___ .');ok(/London/.test(en.ex)&&/Britain/.test(en.ex)&&/Palestinian/.test(en.ex),'e16l: London and Britain are both ruled out, from «Nour is Palestinian»');
 const e15=lesson('english','e15l').qs.find(q=>/Hamzah/.test(q.q));ok(/المضارع البسيط/.test(e15.ex)&&!/الجملة البسيطة/.test(e15.ex),'e15l: present simple');
 const e5=G.english.units.flatMap(u=>u.les).flatMap(l=>l.qs||[]).find(q=>/It's an ___/.test(q.q));ok(/صوت متحرّك/.test(e5.ex)&&/a, e, i, o, u/.test(e5.ex),'an + vowel sound');}

console.log('ok: g3 review fixes (R9/R10 round 2)',checks,'checks');
