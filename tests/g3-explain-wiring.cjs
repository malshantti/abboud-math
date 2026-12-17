'use strict';
// I3: ربط الشروح وعلامات الدمج في الصفّ الثالث بعد دمج فرق المحتوى (ex3) مع حلقة التعلّم (ll3).
// القسم ١ (دائمًا، بلا jsdom):
//  - شرح لكلّ بطاقة في «الأساسيّات» في المواد الأربع (b.ex، مفتاحه وجه البطاقة)، ولا مفتاح بلا بطاقة.
//  - g3.js يمرّر شرح البطاقة إلى اختبار «اختبر نفسك»، وعدّاد القلوب مخفيّ في الرأس (والقيمة المحفوظة باقية).
//  - علامات «نراجع» للدمج في الخادم: t على كلّ مدخل تغيّر، وrgone لكلّ مراجعة انتهت، والبيانات القديمة تُقرأ.
// القسم ٢ (إن وُجد jsdom عبر NODE_PATH؛ وإلّا SKIPPED، أو يفشل إن طُلب G3EX_REQUIRE_DOM=1):
//  - كلّ صفحات المواد الأربع بالمحتوى الحقيقيّ: الشرح يظهر في ملاحظة كلّ سؤال في اختبار الدرس (صحيحًا وخطأً)،
//    وفي «سؤال سريع» بعد الخطأ (مع الجواب) وبعد التصحيح، وفي اختبار «اختبر نفسك» لكلّ بطاقة.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const SUBJECTS=['math','arabic','english','science'];
let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m)},J=x=>x===undefined?x:JSON.parse(JSON.stringify(x)),eq=(a,b,m)=>{checks++;assert.deepEqual(J(a),J(b),m)};
const lctx={};lctx.window=lctx;vm.createContext(lctx);vm.runInContext(read('g3/shared/loop.js'),lctx);const P=lctx.G3LOOP;
const F=t=>P.fold(t).replace(/\s+/g,'');
const words=s=>s.trim().split(/\s+/).length;

// ———— ١.١ شروح الأساسيّات ————
// يحمّل ملفّات المحتوى كما في index.html (ما عدا المحرّك ومولّدات الرياضيّات التي تحتاج الصفحة).
function content(sub){const html=read('g3/'+sub+'/index.html'),ctx={console,G3ART:{picture:()=>''}};ctx.window=ctx;vm.createContext(ctx);
 for(const m of html.matchAll(/<script src="([^"?]+)/g)){const s=m[1];if(!/^content[\w-]*\.js$/.test(s))continue;vm.runInContext(read('g3/'+sub+'/'+s),ctx,{filename:s})}
 return ctx.G3}
const stats={};
for(const sub of SUBJECTS){const G=content(sub);let n=0;
 ok(Array.isArray(G.basics)&&G.basics.length>0,sub+' has basics');
 for(const b of G.basics){const fronts=new Set(b.cards.map(c=>c[0]));ok(fronts.size===b.cards.length,sub+'/'+b.id+' card fronts are unique (they key the explanations)');
  ok(b.ex&&typeof b.ex==='object',sub+'/'+b.id+' has explanations (b.ex)');
  for(const k of Object.keys(b.ex||{}))ok(fronts.has(k),sub+'/'+b.id+' explanation key matches a card: '+k);
  for(const c of b.cards){const e=b.ex&&b.ex[c[0]],at=sub+'/'+b.id+' «'+c[0]+'»';n++;
   ok(typeof e==='string'&&e.trim().length>8,at+' has an explanation');
   ok(!/[<>]/.test(e)&&!/^\s*الإجابة الصحيحة/.test(e)&&F(e)!==F(c[1])&&words(e)<=30,at+' explanation: plain text, not just the answer, ≤ 30 words');
   ok(/[؀-ۿ]/.test(e)&&!/\p{Extended_Pictographic}/u.test(e),at+' explanation is Arabic, no emoji');
   if(sub==='english')ok(/«[^»]*[A-Za-z][^»]*»/.test(e)&&e.includes('«'+c[0].split(' / ')[0]),at+' English explanation quotes the English form');
   if(sub==='science'||sub==='arabic')ok(!/[A-Za-z]/.test(e),at+' no Latin letters');
   if(sub==='math'){ok(!/[0-9]/.test(e),at+' math uses Arabic-Indic digits');
    for(const num of (c[1].match(/[0-9]+(\/[0-9]+)?/g)||[]))ok(F(e).includes(num.replace(/[0-9]/g,d=>d)),at+' explanation states the answer '+num)}}}
 stats[sub]=n}
// الحساب في شروح بطاقات الرياضيّات: كلّ «أ ∘ ب = ج» صحيح.
{const G=content('math'),bad=[];for(const b of G.basics)for(const c of b.cards){const e=P.fold(b.ex[c[0]]).replace(/−/g,'-').replace(/×/g,'*');
  for(const m of e.matchAll(/(?<![\d+\-*]\s*)((?:\d+\s*[+\-*]\s*)+\d+)\s*=\s*(\d+)/g)){const v=Function('return ('+m[1]+')')();if(v!==+m[2])bad.push(c[0]+': '+m[0])}}
 eq(bad,[],'every equation in the math card explanations is right');
 const facts={'+':(a,b)=>a+b,'−':(a,b)=>a-b,'×':(a,b)=>a*b};for(const b of G.basics)for(const c of b.cards){const m=c[0].match(/^(\d+) ([+−×]) (\d+)$/);if(m)ok(String(facts[m[2]](+m[1],+m[3]))===c[1],'math card key is right: '+c[0])}}
// العربيّة: المفاتيح نفسها التي يختبرها grade3-ar-explanations.cjs.
{const G=content('arabic');ok(G.basics.every(b=>b.ex),'arabic basics keep their explanations')}

// ———— ١.٢ الربط في g3.js وcore.js، والقلوب ————
{const g3=read('g3/shared/g3.js'),core=read('g3/shared/core.js'),css=read('g3/shared/g3.css');
 ok(/ex:\(b\.ex&&typeof b\.ex\[c\[0\]\]==='string'&&b\.ex\[c\[0\]\]\)\|\|''/.test(g3),'basics quiz items carry the card explanation');
 ok(core.includes("q.ex?'<p class=\"fbex\">'+esc(q.ex)"),'quiz feedback shows q.ex');
 ok(/const pill=hh\.closest\('\.pill'\);if\(pill\)pill\.hidden=true/.test(core),'header heart counter hidden');
 ok(/\.top \.pill\.hearts\{display:none!important\}/.test(css),'css hides the heart pill');
 ok(core.includes("hearts:5,hday:''")&&core.includes('S.hearts=5;S.hday=today()'),'stored hearts are kept as before (no data removed)');
 for(const sub of SUBJECTS)ok(read('g3/'+sub+'/index.html').includes('id="hhearts"'),sub+' header markup unchanged (hidden at run time)')}

// ———— ١.٣ علامات «نراجع» للدمج (t وrgone) ————
{const T0=new Date(2026,11,16,10,0).getTime(),DAY=864e5;
 const item=(idx,o)=>Object.assign({idx,back:false,q:'س'+idx,o:['a','b','c'],a:0},o);
 const run=(firsts,o)=>{const items=firsts.map((_,i)=>item(i,o&&o.item?o.item(i):{})),res=firsts.map(f=>({first:f}));return P.plan(o.S||{},Object.assign({items,res,now:T0},o))};
 eq(P.schedule(null,'weak',T0).t,T0,'schedule stamps the change time');
 let r=run([true,false],{mode:'lesson',key:'L',record:true});eq([r.next.rv.L.t,r.next.rgone],[T0,{}],'new review entry has t; rgone written (empty) to mark a marker-aware version');
 r=run([true,true],{mode:'spaced',S:{done:{L:90},ll:T0-DAY,rv:{L:{box:2,due:T0-1,n:3,t:T0-7*DAY}}},item:()=>({from:'L'})});
 eq([r.next.rv,r.next.rgone],[undefined,{L:T0}],'a finished review is recorded in rgone at its finish time');
 const S1={done:{L:85},ll:T0-DAY,rv:{L:{box:1,due:P.dayStart(T0,3),n:1,t:T0-DAY}},rgone:{X:T0-9*DAY}};
 r=run(Array(10).fill(true),{mode:'lesson',key:'L',record:true,S:S1});eq([r.next.rv.L,r.next.rgone],[S1.rv.L,S1.rgone],'an unchanged entry keeps its t; old removals are kept');
 const legacy={done:{L:85},rv:{L:{box:1,due:P.dayStart(T0,3),n:1}}};
 r=run(Array(10).fill(true),{mode:'lesson',key:'L',record:true,S:legacy});eq(r.next.rv.L,legacy.rv.L,'an unchanged entry from before the markers is not re-stamped');
 r=run([false],{mode:'mixed',S:{done:{A:60},ll:T0,rv:{A:{box:1,due:T0+DAY,n:1}}},item:()=>({from:'A'})});eq([r.next.rv.A.box,r.next.rv.A.t],[0,T0],'a changed entry gets the change time');
 // normalize
 const N=P.normalize({rv:{a:{box:0,due:T0,n:1,t:T0-DAY},b:{box:1,due:T0,n:1,t:T0-2*DAY},c:{box:1,due:T0,n:1},d:{box:0,due:T0,n:1,t:-5}},rgone:{b:T0-DAY,z:'x',y:0,w:T0}},T0);
 eq(N.rv,{a:{box:0,due:T0,n:1,t:T0-DAY},c:{box:1,due:T0,n:1},d:{box:0,due:T0,n:1}},'normalize keeps valid t, drops bad t, drops an entry finished after its last change');
 eq(N.rgone,{b:T0-DAY,w:T0},'normalize keeps only valid removal times');
 eq(P.normalize(N,T0+DAY),N,'normalize stays idempotent with markers');
 const old=P.normalize({done:{a:50},rv:{a:{box:0,due:T0,n:1}}},T0);ok(!('rgone' in old)&&!('t' in old.rv.a),'an old blob loads as it was: no markers invented on load');
 eq(P.normalize({rgone:{}},T0).rgone,{},'an empty rgone is kept (it marks a marker-aware version)');
 for(const bad of [{rgone:'x'},{rgone:[]},{rgone:null,rv:{a:{box:0,due:1,n:1,t:'1'}}}]){const n=P.normalize(bad,T0);ok(n&&typeof n.rgone==='object'&&!Array.isArray(n.rgone)&&(!n.rv||!('t' in n.rv.a)),'malformed markers load: '+JSON.stringify(bad))}
 // دورة كاملة: أسبوع من المراجعات حتّى التخرّج، ثمّ الدرس لا يعود إن عادت نسخة قديمة.
 let S={done:{},ll:T0},t=T0;const step=(firsts,mode)=>{const x=P.plan(S,{mode,key:mode==='lesson'?'L':null,record:mode==='lesson',items:firsts.map((_,i)=>item(i,{from:'L'})),res:firsts.map(f=>({first:f})),now:t});S=x.next;return x};
 step([true,false,false],'lesson');const stale=JSON.parse(JSON.stringify(S));
 for(const d of [1,3,7]){t+=d*DAY+1;step([true,true],'spaced')}
 ok(!S.rv&&S.rgone.L===t,'graduated after 1/3/7 days, removal recorded');ok(stale.rv.L.t<S.rgone.L,'the stale copy’s entry is older than the removal, so a merge drops it');
 eq(P.normalize(Object.assign({},stale,{rgone:S.rgone}),t).rv,undefined,'a stale entry with a later removal does not come back on load')}
console.log('ok: pure checks',checks,JSON.stringify({basicsCards:stats}));

// ———— القسم ٢: الصفحات الحقيقيّة في jsdom ————
let JSDOM;try{({JSDOM}=require('jsdom'))}catch(e){JSDOM=null}
if(!JSDOM){if(process.env.G3EX_REQUIRE_DOM==='1'){console.error('FAIL: jsdom required (G3EX_REQUIRE_DOM=1) but not found; set NODE_PATH');process.exit(1)}
 console.log('SKIPPED: jsdom drive (jsdom not resolvable; run with NODE_PATH=<dir>/node_modules)');process.exit(0)}
const PRAISE=/^\s*(أحسنت|رائع|ممتاز|إجابة صحيحة)/;
function boot(sub,saved){const html=read('g3/'+sub+'/index.html');
 const dom=new JSDOM(html.replace(/<script\b[\s\S]*?<\/script>/g,''),{url:'https://x.test/g3/'+sub+'/#/home',runScripts:'outside-only',pretendToBeVisual:true});const w=dom.window;
 let clock=new Date(2026,11,16,10,0).getTime();w.Date.now=()=>clock;w.Element.prototype.scrollIntoView=function(){};w.matchMedia=()=>({matches:false});w.scrollTo=()=>{};
 w.HTMLMediaElement.prototype.play=function(){return Promise.resolve()};w.HTMLMediaElement.prototype.pause=function(){};
 const store={value:saved==null?null:JSON.stringify(saved)},quizzes=[];
 w.PROFILES={readProgress:()=>store.value,writer:()=>v=>{store.value=v;return true},list:()=>[],hasParent:()=>true,dataOf:()=>null};
 const cfg=html.match(/<script>(window\.CFG=[\s\S]*?)<\/script>/);if(cfg)w.eval(cfg[1]);
 for(const m of html.matchAll(/<script src="([^"?]+)/g)){const s=m[1];if(/profiles\.js$/.test(s))continue;const f=path.join(root,'g3',sub,s);if(!fs.existsSync(f))continue;w.eval(fs.readFileSync(f,'utf8'));
  if(/loop\.js$/.test(s)){const L=w.G3LOOP,orig=L.pickQuiz;w.G3LOOP=Object.assign({},L,{pickQuiz:(...a)=>{const r=orig(...a);quizzes.push(r);return r}})}}
 w.document.dispatchEvent(new w.Event('DOMContentLoaded',{bubbles:true}));
 const $=s=>w.document.querySelector(s),$$=s=>[...w.document.querySelectorAll(s)],tick=()=>new Promise(r=>setTimeout(r,0));
 const click=(el,ms)=>{if(!el)throw new Error('no element to click');clock+=ms==null?1000:ms;el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}))};
 const go=async h=>{w.location.hash=h;await tick();await tick()};
 return {w,$,$$,click,go,tick,data:()=>JSON.parse(store.value||'{}'),lastQuiz:()=>quizzes[quizzes.length-1]||[]}}
(async()=>{const tally={quizShown:0,quizEx:0,stepChecks:0,basicsShown:0,basicsEx:0};
 // today's date in the engine's own format, so the stored hearts count as today's and must stay as they are
const TD=(d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate())(new Date());
for(const sub of SUBJECTS){const B=boot(sub,{xp:10,hearts:3,hday:TD,done:{},seen:{}}),{w,$,$$,click,go,data}=B;const G=w.G3,L=G.units.flatMap(u=>u.les);
  ok($('#hhearts')&&$('#hhearts').closest('.pill').hidden===true,sub+': heart counter hidden in the header');
  // «سؤال سريع»: الشرح بعد الخطأ الثاني مع الجواب، وبعد التصحيح من المحاولة الثانية، وبعد الصواب من أوّل مرّة.
  for(const l of L)for(let n=0;n<l.steps.length;n++){const ck=l.steps[n].ck;if(!ck)continue;const at=sub+' '+l.id+'/'+n,ex=w.G3LOOP.method(l,n);tally.stepChecks++;
   ok(typeof ck.ex==='string'&&ck.ex&&ex===ck.ex,at+' step check has its explanation from content-ex.js');
   await go('#/s/'+l.id+'/'+n);let chips=$$('[data-ck]'),wrong=chips.filter(c=>+c.dataset.ck!==ck.a),r=$('#ckr');
   click(wrong[0]);click(wrong[1]);ok(/الجواب الصحيح/.test(r.textContent)&&F(r.textContent).includes(F(ex))&&!PRAISE.test(r.textContent),at+' second miss: the answer AND the explanation');
   await go('#/home');await go('#/s/'+l.id+'/'+n);chips=$$('[data-ck]');wrong=chips.filter(c=>+c.dataset.ck!==ck.a);r=$('#ckr');
   click(wrong[0]);ok(!F(r.textContent).includes(F(ex))||F(ex).length<6,at+' first miss: a hint only, the explanation (which names the answer) waits');
   click(chips.find(c=>+c.dataset.ck===ck.a));ok(F(r.textContent).includes(F(ex))&&!PRAISE.test(r.textContent),at+' right after a miss: the explanation, no praise');
   await go('#/home');await go('#/s/'+l.id+'/'+n);click($$('[data-ck]').find(c=>+c.dataset.ck===ck.a));ok(F($('#ckr').textContent).includes(F(ex)),at+' right first time: the explanation')}
  // اختبار الدرس: كلّ سؤال (ثابت أو مولَّد) يعرض شرحه في الملاحظة، صحيحًا كان الجواب أو خطأً.
  let alt=0;
  for(const l of L){await go('#/u/'+l.id);click($('#go'));await B.tick();await B.tick();const items=B.lastQuiz();let guard=0;
   while($('#qq')&&guard++<40){const qt=F($('#qq').textContent),it=items.filter(x=>F(x.q)===qt);tally.quizShown++;
    const opts=$$('.opt');click(opts[(alt++)%opts.length]);click($('#qchk'));const fx=$('#fbx .fbex');
    ok(fx&&fx.textContent.trim().length>3,sub+' '+l.id+' quiz feedback shows an explanation: '+qt.slice(0,40));
    if(it.length)ok(it.some(x=>x.ex&&F(x.ex)===F(fx.textContent)),sub+' '+l.id+' the explanation is the question’s own');
    tally.quizEx++;click($('#qnext'));await B.tick();await B.tick()}}
  const d=data();eq([d.hearts,d.hday],[3,TD],sub+': stored hearts untouched after many misses');
  ok(d.rv&&Object.values(d.rv).every(e=>Number.isInteger(e.t))&&d.rgone&&typeof d.rgone==='object',sub+': review entries saved with t, and rgone saved');
  // «اختبر نفسك» في الأساسيّات: شرح البطاقة بعد كلّ إجابة.
  for(const b of G.basics){await go('#/b/'+b.id);click($('#go'));await B.tick();await B.tick();let guard=0;
   while($('#qq')&&guard++<12){const front=F($('#qq b').textContent),c=b.cards.find(x=>F(x[0])===front);tally.basicsShown++;
    ok(c,sub+'/'+b.id+' basics question names a card');const opts=$$('.opt');click(opts[(alt++)%opts.length]);click($('#qchk'));const fx=$('#fbx .fbex');
    ok(fx&&F(fx.textContent)===F(b.ex[c[0]]),sub+'/'+b.id+' «'+c[0]+'»: the card explanation is shown');tally.basicsEx++;
    click($('#qnext'));await B.tick();await B.tick()}
   ok($('#endh'),sub+'/'+b.id+' basics quiz finishes')}}
 const wantBasics=SUBJECTS.reduce((a,sub)=>a+content(sub).basics.reduce((x,b)=>x+Math.min(8,b.cards.length),0),0);
 ok(tally.quizShown>2000&&tally.stepChecks===198&&tally.basicsShown===wantBasics,'drove all lessons and basics ('+JSON.stringify(tally)+')');
 console.log('ok: jsdom drive',JSON.stringify(tally),'total checks',checks)})().catch(e=>{console.error(e);process.exit(1)});
