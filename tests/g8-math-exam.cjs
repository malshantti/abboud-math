/* امتحان رياضيات الصف الثامن (الوحدة 1 و2) على /exam-g8-math/: عدد الأسئلة والدرجات، صحة كل جواب بحساب مستقل،
   تصحيح كل سؤال قصير بصيغ مختلفة (أرقام عربية ومسافات)، خلط البدائل، عرض الرياضيات، عدم تحميل sync.js/profiles.js، وأمان عامل الخدمة.
   تشغيل واجهة المتصفح الكاملة اختياري: G8_E2E=1 node tests/g8-math-exam.cjs */
'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'exam-g8-math');
const Q=require('../exam-g8-math/questions.js'),C=require('../exam-g8-math/core.js'),QS=Q.questions;
let n=0;const ok=(c,m)=>{assert(c,m);n++};const eq=(a,b,m)=>{assert.deepStrictEqual(a,b,m);n++};
const num=s=>Function('"use strict";return ('+String(s).replace(/−/g,'-').replace(/÷/g,'/')+')')();
/* 1) البنية والدرجات */
eq(QS.length,24,'24 questions');QS.forEach((q,i)=>eq(q.n,i+1,'numbered in order '+(i+1)));
const by=t=>QS.filter(q=>q.type===t);eq(by('mcq').length,14,'14 mcq');eq(by('tf').length,5,'5 tf');eq(by('short').length,5,'5 short');
const sum=a=>a.reduce((s,q)=>s+q.marks,0);
eq(sum(by('mcq')),28,'mcq 28');eq(sum(by('tf')),10,'tf 10');eq(sum(by('short')),12,'short 12');eq(sum(QS),50,'total 50');eq(Q.total,50,'declared 50');eq(Q.minutes,45,'45 minutes');
eq(sum(QS.filter(q=>q.unit===1)),32,'unit 1 marks');eq(sum(QS.filter(q=>q.unit===2)),18,'unit 2 marks');
eq(QS.filter(q=>q.unit===1).length,16,'unit 1 count');eq(QS.filter(q=>q.unit===2).length,8,'unit 2 count');
QS.forEach(q=>{ok(Q.lessons[q.lesson],'lesson title '+q.lesson);eq(q.unit,+q.lesson[0],'unit matches lesson '+q.n);ok(q.why&&q.why.length>10,'explanation '+q.n);ok(Q.sections[q.type],'section')});
for(const l of Object.keys(Q.lessons))ok(QS.some(q=>q.lesson===l),'every lesson covered: '+l);
eq(Object.keys(Q.lessons).length,13,'13 lessons of unit 1 and 2 (without general exercises)');
/* 2) صحة كل جواب بحساب مستقل */
const fr=(a,b)=>a/b,eps=1e-12,close=(a,b)=>Math.abs(a-b)<eps;
const only=(opts,pred,idx,m)=>{const hits=opts.map((o,i)=>pred(o)?i:-1).filter(i=>i>=0);eq(hits,[idx],m)};
const O=n=>QS[n-1].opts.map(o=>C.text(o).replace(/\s*\(.*$/,'').replace(/^\$|\$$/g,'').trim());
// Q1: العدد العشري الدوري فقط نسبي
eq(QS[0].a,2,'Q1 repeating decimal is the rational one');
only(QS[1].opts,o=>close(num(C.text(o)),0.6),QS[1].a,'Q2 √(36/100)=3/5 unique');ok(close(Math.sqrt(36/100),0.6),'Q2 value');
only(QS[2].opts,o=>close(num(C.text(o)),Math.cbrt(-64)),QS[2].a,'Q3 ∛-64=-4 unique');eq(Math.cbrt(-64),-4,'Q3');
only(QS[3].opts,o=>num(C.text(o).replace(/=/g,'==')),QS[3].a,'Q4 only one true comparison');ok(-5/6<-3/4,'Q4 value');
only(QS[4].opts,o=>close(num(C.text(o)),-1/2+5/6),QS[4].a,'Q5 unique');ok(close(-1/2+5/6,1/3),'Q5');
only(QS[5].opts,o=>close(num(C.text(o)),(-8/9)/(4/3)),QS[5].a,'Q6 unique');ok(close((-8/9)/(4/3),-2/3),'Q6');
only(QS[6].opts,o=>close(num(C.text(o))*(-5/7),1),QS[6].a,'Q7 reciprocal product 1');
{const rad=(x)=>{const r=Math.round(Math.sqrt(x));return r*r!==x};ok(rad(18)&&!rad(81),'Q8 18 not perfect square, 81 is');eq(QS[7].a,2,'Q8 √18');eq(0.125,1/8,'Q8 0.125 rational')}
{// Q9: √48=4√3 وهو الأبسط؛ 2√12 مساوٍ لكنه غير مبسّط
 const vals=QS[8].opts.map(o=>{const m=/^\$?(\d+)√\{?(\d+)\}?\$?$/.exec(o);return[+m[1],+m[2]]});
 const eqv=vals.map(([c,r])=>close(c*Math.sqrt(r),Math.sqrt(48)));eq(eqv,[true,false,false,true],'Q9 two equal values');
 const sf=r=>{for(let k=2;k*k<=r;k++)if(r%k===0)return false;return true};eq(vals.map(([c,r])=>sf(r)),[true,true,true,false],'Q9 only 2√12 not simplified');eq(QS[8].a,0,'Q9 answer is 4√3')}
// الجبر: مقارنة قيم المقدار عند عدة قيم لـ س
const toJS=t=>t.replace(/−/g,'-').replace(/س/g,'x').replace(/²/g,'**2').replace(/³/g,'**3').replace(/⁴/g,'**4').replace(/(\d|\)|x(?:\*\*\d)?)(?=\(|x)/g,'$1*');
const ev=(t,x)=>Function('x','return ('+toJS(t)+')')(x);const XS=[-3,-1,0,2,5,7];
const same=(a,b)=>XS.every(x=>close(ev(a,x),ev(b,x)));
const opt=(q)=>q.opts.map(o=>C.text(o));
eq(opt(QS[9]).map(o=>same(o,'(7س²-2س+5)-(3س²+4س-2)')),[true,false,false,false],'Q10');
eq(opt(QS[10]).map(o=>same(o,'(س+4)(س-6)')),[true,false,false,false],'Q11');
eq(opt(QS[11]).map(o=>same(o,'12س³-18س²')),[true,true,false,true],'Q12 value-equal options (only one is complete)');
{const gcdOf=(a,b)=>b?gcdOf(b,a%b):a;eq(gcdOf(12,18),6,'Q12 gcd of coefficients');eq(QS[11].a,0,'Q12 6س²(2س−3) is the complete factorisation');
 ok(C.text(QS[11].opts[0]).startsWith('6س²('),'Q12 correct option has gcd 6س²');
 // الخيار ب: 6س(2س²−3س) ما زال فيه عامل مشترك س، والخيار د: 3س²(4س−6) ما زال فيه 2
 ok(same('6س(2س²-3س)','12س³-18س²')&&same('3س²(4س-6)','12س³-18س²'),'Q12 incomplete options equal in value')}
eq(opt(QS[12]).map(o=>same(o,'س²+3س-10')),[true,false,false,false],'Q13');
eq(opt(QS[13]).map(o=>same(o,'25س²-49')),[true,false,false,false],'Q14');
// صح/خطأ
eq(QS[14].a,true,'Q15');ok(close(Math.sqrt(9+16),5)&&close(Math.sqrt(9)+Math.sqrt(16),7),'Q16 values 5 vs 7');eq(QS[15].a,false,'Q16');
ok(Math.abs(22/7-Math.PI)>1e-3,'Q17 22/7 is not pi');eq(QS[16].a,false,'Q17');eq(QS[17].a,true,'Q18');
ok(4*1*16-0<0||(0*0-4*1*16)<0,'Q19 x²+16 has negative discriminant');eq(QS[18].a,false,'Q19');
// القصيرة
{const gcd=(a,b)=>b?gcd(b,a%b):a;const k=QS[19].key;eq([k.num,k.den],[3,5],'Q20 key');ok(close(0.6,3/5)&&gcd(3,5)===1,'Q20');
 const k2=QS[20].key;ok(close(7/8-1/4,5/8)&&gcd(5,8)===1,'Q21');eq([k2.num,k2.den],[5,8],'Q21 key');
 eq(QS[21].key,{kind:'root',c:6,r:7},'Q22 key');eq(2+5-1,6,'Q22 sum of coefficients');
 eq(QS[22].key.v,2*9-5*3+1,'Q23 value');eq(QS[22].key.v,4,'Q23 =4');
 const t=QS[23].key.terms;ok(XS.filter(x=>x).every(x=>close((15*x**4-10*x**3+5*x**2)/(5*x**2),t[2]*x*x+t[1]*x+t[0])),'Q24 division');eq(t,{2:3,1:-2,0:1},'Q24 key')}
/* 3) تصحيح الأسئلة القصيرة: صيغ مقبولة ومرفوضة */
const g=(q,a)=>C.gradeShort(QS[q-1].key,a);
const yes=(q,list)=>list.forEach(a=>ok(g(q,a).ok,`Q${q} should accept «${a}» (${JSON.stringify(g(q,a))})`));
const no=(q,list)=>list.forEach(a=>ok(!g(q,a).ok,`Q${q} should reject «${a}»`));
yes(20,['3/5','٣/٥',' 3 / 5 ','3÷5','٣⁄٥','=3/5','3/5\u200f','+3/5','\u200f٣ / ٥','۳/۵','3\u00A0/\u00A05']);
no(20,['6/10','0.6','٠٫٦','','   ','3','5/3','-3/5','3/6','abc','3/0','6/10 ']);
eq(g(20,'6/10').why,'simplify','Q20 hint to simplify');eq(g(20,'0.6').why,'form','Q20 decimal is not the requested form');eq(g(20,'').why,'empty','Q20 empty');
yes(21,['5/8','٥/٨','0.625','٠٫٦٢٥','0,625','٠،٦٢٥','5/8 دينار','5/8دينار','٥ / ٨ دينار','0.625 دينار','.625']);
no(21,['10/16','5/9','0.62','1/8','دينار','5/8 س','-5/8','8/5','0.6250001']);
yes(22,['6√7','6 √ 7','٦√٧','6*√7','6×√7','6√(7)','6sqrt7','6SQRT(7)','+6√7','√7*6','6·√7','6√{7}',' ٦ √ ( ٧ ) ','6 × √ 7']);
no(22,['6√8','7√6','√7','6','12√7','6√7+1','6√77','6√','√','6√7√7','٦٧','6x7','5√7']);
yes(23,['4','٤','4.0','+4',' 4 ','4.00','٤٫٠','=4','4/1','\u200f4']);
no(23,['3','-4','4س','40','٤٤','','  ','5','4.5','س','2/3']);
yes(24,['3س²-2س+1','3س^2-2س+1','3x^2-2x+1','٣س²−٢س+١','1−2س+3س²','-2س+3س^2+1','3 س ² − 2 س + 1','(3س²-2س+1)','3*س^2-2*س+1','3س**2-2س+1','3س2-2س+1','3X²-2X+1','+3س²-2س+1','3س²-2س+1\u200f','س²+س²+س²-2س+1','3س²−2س+١']);
no(24,['3س²+2س+1','3س²-2س','3س-2س+1','3س²−2س−1','15س⁴−10س³+5س²','','3س²-2س+1=0','3س²-2س+1س','2س²-2س+1','3س²-س+1','3س³-2س+1','3س²-2س+2','س^','^2','3س²-2س+1+']);
// تقبل نفس القيمة بترتيب مختلف ولا تقبل الأخطاء الرمزية
ok(!g(24,'3س²-2س+1,').ok,'trailing junk rejected, never throws');
/* 4) التصحيح والخلط والدرجات */
const ident=QS.map((q,i)=>q.type==='mcq'?[0,1,2,3]:null);
const right=(orders)=>{const a={};QS.forEach(q=>{if(q.type==='mcq')a[q.n]=orders[q.n].indexOf(q.a);else if(q.type==='tf')a[q.n]=q.a;else a[q.n]={20:'٣/٥',21:'0.625 دينار',22:'6 √ 7',23:'٤',24:'3س²−2س+1'}[q.n]});return a};
{const ords={};QS.forEach(q=>{if(q.type==='mcq')ords[q.n]=C.shuffle(4)});const S=C.score(QS,right(ords),ords);eq(S.total,50,'all right with shuffled options = 50');eq(S.pct,100,'100%');eq(S.units[1],{got:32,max:32,wrong:0,blank:0},'unit 1 full');eq(S.units[2],{got:18,max:18,wrong:0,blank:0},'unit 2 full');eq(Object.keys(S.lessons).length,13,'13 lessons');ok(Object.values(S.lessons).every(l=>l.got===l.max),'every lesson full')}
{const S=C.score(QS,{},{});eq(S.total,0,'empty = 0');eq(S.units[1].blank,16,'16 blank in unit 1');eq(S.units[2].blank,8,'8 blank in unit 2');ok(S.results.every(r=>!r.answered&&!r.ok),'unanswered')}
QS.forEach(q=>{const ords={};QS.forEach(x=>{if(x.type==='mcq')ords[x.n]=C.shuffle(4)});const full=right(ords);const only1={};only1[q.n]=full[q.n];const S=C.score(QS,only1,ords);eq(S.total,q.marks,'only Q'+q.n+' right = '+q.marks);
 // خطأ في هذا السؤال فقط
 const bad=Object.assign({},full);if(q.type==='mcq')bad[q.n]=(ords[q.n].indexOf(q.a)+1)%4;else if(q.type==='tf')bad[q.n]=!q.a;else bad[q.n]='999';
 eq(C.score(QS,bad,ords).total,50-q.marks,'only Q'+q.n+' wrong = '+(50-q.marks))});
// المفتاح الصحيح لا يتبع الموضع: أي موضع للجواب الصحيح يُحسب صحيحًا، وغيره خطأ
{const ord=[2,0,3,1],q=QS[1];eq(C.gradeOne(q,ord.indexOf(q.a),ord).ok,true,'correct at shuffled position');eq(C.gradeOne(q,(ord.indexOf(q.a)+1)%4,ord).ok,false,'other position wrong');eq(C.gradeOne(q,undefined,ord).answered,false,'no answer')}
// الخلط: يعطي تبديلة صحيحة، والجواب الصحيح لا يبقى دائمًا في الموضع الأول
{const seen=[0,0,0,0];for(let i=0;i<400;i++){const p=C.shuffle(4);eq([...p].sort().join(''),'0123','permutation');seen[p.indexOf(0)]++}ok(seen.every(c=>c>40),'each position gets the correct answer sometimes: '+seen);
 let s=1;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};eq(C.shuffle(4,rnd),C.shuffle(4,(()=>{let t=1;return()=>{t=(t*16807)%2147483647;return t/2147483647}})()),'deterministic with seeded rnd')}
// جميع المسائل المصحَّحة آليًا: كل البدائل مختلفة وبينها جواب صحيح واحد
by('mcq').forEach(q=>{eq(new Set(q.opts).size,4,'Q'+q.n+' 4 distinct options');ok(q.a>=0&&q.a<4,'a in range')});
/* 5) عرض الرياضيات */
QS.forEach(q=>{const parts=[q.q,q.why,q.show].concat(q.opts||[]).filter(Boolean);parts.forEach(s=>{
 eq((s.match(/\$/g)||[]).length%2,0,'balanced $ in Q'+q.n+': '+s);const h=C.html(s),t=C.text(s);
 ok(!/[{}|^]/.test(h.replace(/<[^>]*>/g,'')),'no raw markup left in html Q'+q.n+': '+h);ok(!/[{}|^]/.test(t.replace(/\^/g,'')),'no raw markup in text Q'+q.n+': '+t);ok(!/undefined|NaN/.test(h),'no undefined');
 ok(!/<(?!\/?(?:span|sup|i)\b)/.test(h),'only math tags')})});
ok(/class="fr"/.test(C.html('$ {3|5} $'))&&/class="fn">3</.test(C.html('${3|5}$')),'fraction rendering');
ok(/class="rt"/.test(C.html('$√{7}$'))&&/class="rb">7</.test(C.html('$√{7}$')),'root rendering');
ok(/<sup>2<\/sup>/.test(C.html('$س^{2}$'))&&/<i class="v">س<\/i>/.test(C.html('$س^{2}$')),'power and letter rendering');
ok(/class="ix">3</.test(C.html('$∛{−64}$')),'cube root index');
ok(!C.html('<b>x</b> $1<2$').includes('<b>'),'html escaped');
eq(C.text('قيمة $√{{36|100}}$'),'قيمة √(36/100)','plain text of root of fraction');eq(C.text('$س^{2} − 1$'),'س² − 1','superscript plain');eq(C.text('$−{5|7}$'),'−5/7','fraction plain');
eq(C.previewMarkup('3/5'),'${3|5}$','preview fraction');eq(C.previewMarkup('٦√٧'),'$6√{7}$','preview root');eq(C.previewMarkup('3س²-2س+1'),'$3س^{2}−2س+1$','preview poly');eq(C.previewMarkup(''),'','empty preview');
// لا تظهر الرموز الخام ^ أو / أو ** في نصوص الأسئلة المعروضة
QS.forEach(q=>ok(!/\*\*|\\frac|sqrt/.test(C.html(q.q)),'no ascii math in Q'+q.n));
/* 6) الملفات: بلا sync.js/profiles.js ولا شبكة ولا مكتبات خارجية، وبصياغة «الأهل» */
const files=['index.html','exam.css','exam.js','core.js','questions.js'],txt={};files.forEach(f=>{txt[f]=fs.readFileSync(path.join(dir,f),'utf8')});
const html=txt['index.html'];
ok(!/sync\.js|profiles\.js|track\.js|login\.html|tour\.js|shell\.js/.test(html),'index.html loads no sync.js/profiles.js/track.js and has no login link');
for(const f of files)ok(!/sync\.js|profiles\.js|login\.html/.test(txt[f]),'no auth/sync reference in '+f);
for(const m of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g))ok(!/^(?:https?:)?\/\//.test(m[1]),'script is local: '+m[1]);
for(const m of html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g))ok(!/^(?:https?:)?\/\//.test(m[1]),'css is local: '+m[1]);
ok(!/@import|url\(\s*['"]?https?:/.test(txt['exam.css']),'css has no remote imports');
ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|speechSynthesis|eval\(|new Function/.test(txt['exam.js']+txt['core.js']),'no network, tts or eval in the code (nothing is sent anywhere)');
ok(!/ولي الأمر|أولياء الأمور|ولي أمر/.test(Object.values(txt).join('\n')),'say «الأهل», never «ولي الأمر»');
ok(/الأهل/.test(txt['exam.js']),'mentions الأهل');
for(const m of html.matchAll(/(?:src|href)="(\.\.\/[^"?#]+|[^"?#:]+\.(?:js|css|png|webp|svg))(?:\?[^"]*)?"/g)){const f=path.join(dir,m[1]);ok(fs.existsSync(f),'file exists: '+m[1])}
for(const m of txt['exam.css'].matchAll(/url\(([^)]+)\)/g)){const f=path.join(dir,m[1].replace(/['"]/g,''));ok(fs.existsSync(f),'font exists: '+m[1])}
for(const m of txt['exam.js'].matchAll(/(?:src|href)="(\.\.\/[^"#'+]+)"/g)){ok(fs.existsSync(path.join(dir,m[1])),'exam.js link exists: '+m[1])}
ok(fs.existsSync(path.join(root,'g8/math/index.html')),'lessons CTA target exists');ok(/\.\.\/g8\/math\//.test(txt['exam.js']),'CTA to /g8/math/');
ok(/#\/unit\/U1/.test(txt['questions.js'])&&/#\/unit\/U2/.test(txt['questions.js']),'unit review links');
ok(fs.existsSync(path.join(root,'assets/brand/og-image.png')),'og image exists');
ok(/<link rel="canonical" href="https:\/\/bustankids\.com\/exam-g8-math\/">/.test(html)&&/<title>[^<]{20,}/.test(html)&&/<meta name="description" content="[^"]{60,}/.test(html)&&/property="og:image"/.test(html),'title, description, canonical, og');
ok(!/noindex/.test(html),'page is indexable');ok(/name="viewport"/.test(html)&&/dir="rtl"/.test(html),'rtl viewport');
ok(/min-height:5[0-9]px|min-height:48px/.test(txt['exam.css'])&&/prefers-color-scheme:dark/.test(txt['exam.css'])&&/prefers-reduced-motion/.test(txt['exam.css']),'touch targets, dark mode, reduced motion');
// الحجم الكلي بدون الخطوط والصور صغير
{const total=files.reduce((s,f)=>s+Buffer.byteLength(txt[f]),0);ok(total<90*1024,'page code under 90KB: '+total)}
// الخصوصية: الحالة تُحفظ بـ localStorage مع try/catch فقط
ok(/try\{[^}]*localStorage/.test(txt['exam.js'])&&!/document\.cookie|sessionStorage/.test(txt['exam.js']),'localStorage inside try/catch only');
/* 7) الخريطة والكاش وعامل الخدمة */
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8'),sm=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
ok(sm.includes('<loc>https://bustankids.com/exam-g8-math/</loc>'),'sitemap lists the exam');ok(/-exam1(?:-|')/.test(sw)&&/\|exam-g8-math\)/.test(sw),'sw.js bumped and knows the exam folder');
{const SCOPE='https://bustankids.com/';const h={};const asked=[];
 const caches={open:async()=>({put:async()=>{},addAll:async()=>{}}),keys:async()=>[],delete:async()=>true,match:async(req)=>{const u=typeof req==='string'?req:req.url;asked.push(u);return u===SCOPE+'index.html'?{root:true,url:u}:(u.endsWith('/index.html')?{page:true,url:u}:undefined)}};
 const c={URL,Request:class{constructor(u){this.url=u}},Response:{error:()=>({error:true})},Promise,setTimeout,clearTimeout,console,caches,location:{origin:'https://bustankids.com'},fetch:()=>Promise.reject(new Error('offline')),clients:{claim:async()=>{}}};
 c.self={addEventListener:(t,f)=>{h[t]=f},registration:{scope:SCOPE,showNotification(){}},skipWaiting(){}};c.addEventListener=c.self.addEventListener;vm.createContext(c);vm.runInContext(sw,c);
 (async()=>{for(const p of ['exam-g8-math/','exam-g8-math/?x=1','exam-g8-math/index.html']){let res;h.fetch({request:{url:SCOPE+p,method:'GET',mode:'navigate'},respondWith:r=>{res=r},waitUntil(){}});const r=await res;
  assert(r&&!r.root,p+' offline never gets the root page (which would redirect to login)');assert(!asked.includes(SCOPE+'index.html'),p+' never asks for root index.html');assert.strictEqual(r.url,SCOPE+'exam-g8-math/index.html',p+' falls back to its own page')}
  console.log('g8-math-exam ok ('+n+' checks + sw offline)');
  if(process.env.G8_E2E)await e2e();
 })().catch(e=>{console.error(e);process.exit(1)});}
async function e2e(){let pw;try{pw=require('playwright')}catch(e){console.log('e2e skipped: no playwright');return}
 const chrome='/usr/bin/google-chrome';const http=require('http');
 const srv=http.createServer((req,res)=>{let u=decodeURIComponent(req.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end()}
  const ext=path.extname(f);res.writeHead(200,{'content-type':{'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png'}[ext]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}).listen(0);
 const port=srv.address().port;const b=await pw.chromium.launch(fs.existsSync(chrome)?{executablePath:chrome}:{});const reqs=[];let m=0;
 const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ar'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>reqs.push(r.url()));
 await p.goto(`http://localhost:${port}/exam-g8-math/`,{waitUntil:'domcontentloaded'});await p.fill('#nm','سلمى');await p.click('#go');
 for(let i=0;i<24;i++){const q=QS[i];await p.waitForSelector('#qc');
  if(q.type==='mcq'){const ord=await p.evaluate(k=>JSON.parse(localStorage.getItem('g8exam:u1u2:v1')).orders[k],q.n);await p.locator('input[name=o]').nth(ord.indexOf(q.a)).check({force:true})}
  else if(q.type==='tf')await p.locator('input[name=o]').nth(q.a?0:1).check({force:true});
  else{await p.fill('#ans','');for(const k of ({20:['3','/','5'],21:['5','/','8'],22:['6','√','7'],23:['4'],24:['3','س','²','−','2','س','+','1']})[q.n])await p.click(`[data-k="${k}"]`);}
  await p.click('#next');m++}
 await p.click('#doFin');await p.waitForSelector('.x-big');const t=await p.textContent('.x-big');assert(/50/.test(t),'e2e full marks: '+t);
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.strictEqual(overflow,0,'no horizontal scroll');
 assert(reqs.every(u=>u.startsWith(`http://localhost:${port}/`)||u.startsWith('data:')),'e2e: no external requests');assert(!reqs.some(u=>/sync\.js|profiles\.js/.test(u)),'e2e: no sync/profiles request');assert.deepStrictEqual(errs,[],'e2e: no page errors');
 await b.close();srv.close();console.log('e2e ok: 24 questions answered via UI keypad, score 50/50, no external requests')}
