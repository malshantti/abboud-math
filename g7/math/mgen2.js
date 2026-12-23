/* مولّدات أسئلة إضافية — رياضيات الصف السابع، الجزء الثاني: المجموعات (الوحدة الخامسة) والجبر (الوحدة السادسة).
   AI-written (Claude), NOT teacher-reviewed. 2026-12-23. كُتبت آليًّا ولم يراجعها معلّم بعد.
   كل مولّد يعيد سؤالًا جديدًا بأعداد جديدة: {q, o:[…], a:0, ex}، مثل مولّدات mgen.js، والأرقام تُعرض بالهندية آليًّا.
   تُضاف المفاتيح إلى window.MG دون تغيير أيّ مفتاح موجود، وwindow.MG_EXTRA يربط كل درس بمفاتيحه الجديدة.
   المجموعات والمقادير تُكتب كما في الدرس نفسه: {1، 2، 3}، و3س + 5، والعدد السالب -4. */
(function(){
'use strict';
const MG=window.MG=window.MG||{};
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
const L=s=>'\u2066'+s+'\u2069';
const KEY=s=>String(s).replace(/[\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim(),BAD=/NaN|undefined|Infinity|null/;
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const mix=a=>a.slice().sort(()=>Math.random()-.5);
function T(q,ans,cands,ex,wrap){const s=new Set([KEY(ans)]),o=[String(ans)];for(const c of cands){if(c===null||c===undefined)continue;const t=String(c);if(BAD.test(t)||s.has(KEY(t)))continue;s.add(KEY(t));o.push(t);if(o.length===4)break}return{q,o:wrap?o.map(L):o,a:0,ex}}
/* NI: جواب عدد صحيح قد يكون سالبًا. */
function NI(q,c,cands,ex,pos){const ok=x=>Number.isInteger(x)&&x!==c&&(!pos||x>=0);const l=cands.filter(ok);[1,-1,2,-2,10,-c].forEach(d=>l.push(d===-c?-c:c+d));return T(q,String(c),l.filter(ok).map(String),ex,1)}
const NP=(q,c,cands,ex)=>NI(q,c,cands,ex,1);
/* المجموعات: عناصر مختلفة؛ نصّ المجموعة كما في الدرس، والخالية Ø. */
const SET=a=>a.length?'{'+a.join('، ')+'}':'Ø';
const skey=a=>[...new Set(a)].sort((x,y)=>String(x)<String(y)?-1:1).join('|');
/* ST: الجواب مجموعة؛ تُستبعد المشتّتات المساوية له كمجموعة (الترتيب لا يهمّ). */
function ST(q,ans,cands,ex){const k=skey(ans),seen=new Set([k]),o=[];for(const c of cands){if(!c)continue;const kc=skey(c);if(seen.has(kc))continue;seen.add(kc);o.push(SET(c))}return T(q,SET(ans),o,ex)}
const range=(a,b)=>{const r=[];for(let i=a;i<=b;i++)r.push(i);return r};
const uniq=a=>[...new Set(a)];
const G={};

// ——— الوحدة الخامسة: المجموعات (ص 5–39 ج2) ———
G.g7setlist=()=>{const t=rnd(0,4);
 if(t===0){let k,a,b,els;do{k=rnd(2,5);a=Math.random()<.6?k*rnd(1,5):rnd(1,20);b=a+rnd(8,20);els=range(a+1,b-1).filter(x=>x%k===0)}while(els.length<2||els.length>9);
  const incl=range(a,b).filter(x=>x%k===0);
  return ST('س = {أ: أ عدد محصور بين '+a+' و'+b+'، وأ يقبل القسمة على '+k+'}. أعبّر عن س بذكر جميع عناصرها.',els,[incl,els.slice(0,-1),els.map(x=>x+1),range(a+1,b-1).filter(x=>x%k===1)],'«محصور بين '+a+' و'+b+'» يعني أكبر من '+a+' وأصغر من '+b+'، فلا ندخل '+a+' ولا '+b+'، ونأخذ مضاعفات '+k+' فقط.')}
 if(t===1){const m=-rnd(1,9),n=rnd(1,9),c=n-m+1;return NP('ص = {ب: ب عدد صحيح، '+m+' ≤ ب ≤ '+n+'}. كم عدد عناصر ص؟',c,[n-m,n-m+2,n+m+1,c-2],'العناصر من '+m+' إلى '+n+' ومنها الصفر: '+SET(range(m,n))+'، وعددها '+c+'.')}
 if(t===2){let s='';const pool=mix(range(0,9)).slice(0,rnd(3,6));while(s.length<8)s+=pick(pool);if(s[0]==='0')s=pool.find(x=>x)+s.slice(1);const d=uniq([...s]).length;
  return NP('ع = مجموعة أرقام العدد '+L(s)+'. كم عدد عناصر ع؟',d,[s.length,d+1,d-1],'لا نكرّر العنصر في المجموعة: ع = '+SET(uniq([...s]))+'، وعدد عناصرها '+d+'.')}
 if(t===3){const n=pick([6,8,10,12,14,15,16,18,20,21,22,24,26,27,28,30,32,36]),f=range(1,n).filter(x=>n%x===0),pr=f.filter(x=>x>1&&range(2,x-1).every(y=>x%y));
  return ST('ما مجموعة عوامل العدد '+n+'؟',f,[f.slice(1,-1),pr,[n,2*n,3*n],f.filter((_,i)=>i!==1)],'عوامل '+n+' هي الأعداد التي يقبل '+n+' القسمة عليها دون باقٍ، ومنها 1 و'+n+' نفسه: '+SET(f)+'.')}
 const m=rnd(10,23),ps=range(2,m).filter(x=>range(2,x-1).every(y=>x%y)),od=range(1,m).filter(x=>x%2);
 return ST('أ = {هـ: هـ عدد طبيعيّ أوّليّ، هـ ≤ '+m+'}. أعبّر عن أ بذكر جميع عناصرها.',ps,[od,[1].concat(ps),ps.slice(1),ps.slice(0,-1)],'العدد الأوّليّ له عاملان فقط: 1 ونفسه؛ فالعدد 1 ليس أوّليًّا، والعدد 2 أوّليّ: '+SET(ps)+'.')};
const pickSet=(n,lo,hi)=>mix(range(lo,hi)).slice(0,n);
G.g7member=()=>{const t=rnd(0,3),S=pickSet(6,-5,15),out=range(-5,15).filter(x=>!S.includes(x)),x=pick(S),z=pick(out);
 if(t===0){const a=pick(S.filter(v=>v!==x)),tru=[x+' ∈ س',z+' ∉ س',SET([x,a])+' ⊆ س'],fal=[z+' ∈ س',x+' ∉ س',SET([x,z])+' ⊆ س'],i=rnd(0,2);
  return T('إذا كانت س = '+SET(S)+'، فأيّ العبارات الآتية صحيحة؟',tru[i],mix(fal),'∈ و∉ بين عنصر ومجموعة، و⊆ بين مجموعة ومجموعة: '+tru[i]+' صحيحة.')}
 if(t===1){const k=rnd(0,2);if(k===0)return T('أضع الرمز المناسب: '+x+' ....... '+SET(S),'∈',['∉','⊆'],x+' عنصر من عناصر المجموعة، فهو ينتمي إليها.');
  if(k===1)return T('أضع الرمز المناسب: '+z+' ....... '+SET(S),'∉',['∈','⊆'],z+' ليس من عناصر المجموعة، فهو لا ينتمي إليها.');
  const sub=mix(S).slice(0,2);return T('أضع الرمز المناسب: '+SET(sub)+' ....... '+SET(S),'⊆',['∈','⊄'],'كلّ عنصر من عناصر '+SET(sub)+' ينتمي إلى المجموعة الثانية، فهي محتواة فيها؛ و∈ تُستخدم للعنصر لا للمجموعة.')}
 if(t===2){const k=rnd(2,12),n=pick([12,18,20,24,30,36,40,48,60]),c=pick([['مجموعة مضاعفات العدد '+k,1],['مجموعة قواسم العدد '+n,0],['مجموعة الأعداد الأوّليّة',1],['مجموعة الأعداد الفرديّة الأصغر من '+(2*k+1),0],['مجموعة الأعداد الزوجيّة الأكبر من '+k,1]]);
  return T('هل '+c[0]+' منتهية أم غير منتهية؟',c[1]?'غير منتهية':'منتهية',[c[1]?'منتهية':'غير منتهية','خالية'],c[1]?'لا نستطيع عدّ عناصرها مهما عددنا، فهي غير منتهية.':'نستطيع عدّ جميع عناصرها، فهي منتهية.')}
 const m=2*rnd(5,15);return NP('كم عدد عناصر مجموعة الأعداد الفرديّة الأصغر من '+m+'؟',m/2,[m,m/2-1,m-1,m/2+1],'العناصر '+SET(range(1,m-1).filter(v=>v%2))+'، وعددها '+m/2+'.')};
const WORDS=[['علم',3],['قلم',3],['وطن',3],['بحر',3],['كتاب',4],['علمي',4],['سلام',4],['زيتون',5]];
G.g7subsets=()=>{const t=rnd(0,2);let n,desc;
 if(t===0){n=rnd(1,5);desc='س = '+SET(pickSet(n,-3,20))}
 else if(t===1){let s='';const pool=mix(range(1,9)).slice(0,rnd(2,5));while(s.length<7)s+=pick(pool);n=uniq([...s]).length;desc='س = {هـ: هـ أحد أرقام العدد '+L(s)+'}'}
 else{const w=pick(WORDS);n=w[1];desc='س = {ع: ع أحد أحرف كلمة «'+w[0]+'»}'}
 return NP('كم عدد المجموعات الجزئيّة للمجموعة '+desc+'؟',2**n,[2*n,n*n,2**(n-1),n+1,2**n-1],'عدد عناصر س = '+n+'، وعدد المجموعات الجزئيّة = 2 أس '+n+' = '+2**n+' (ومنها Ø و س نفسها).')};
G.g7setcomp=()=>{const t=rnd(0,2);
 if(t<2){const m=rnd(8,12),K=range(1,m),opts=[['هـ من قواسم العدد '+(m-m%2),x=>(m-m%2)%x===0],['هـ عدد فرديّ',x=>x%2===1],['هـ عدد زوجيّ',x=>x%2===0],['هـ من مضاعفات العدد 3',x=>x%3===0],['هـ عدد أوّليّ',x=>x>1&&range(2,x-1).every(y=>x%y)]],o=pick(opts),S=K.filter(o[1]),C=K.filter(x=>!o[1](x));
  const q='ك = {1، 2، …، '+m+'}، س = {هـ: '+o[0]+'، هـ ∈ ك}. ';
  if(t===0)return ST(q+'أجد سَ (متمّمة س).',C,[S,K,C.slice(1),C.concat([S[0]])],'سَ هي عناصر ك غير الموجودة في س: س = '+SET(S)+'، إذن سَ = '+SET(C)+'.');
  return NP(q+'كم عدد عناصر سَ؟',C.length,[S.length,m,C.length+1,C.length-1],'عدد عناصر سَ = عدد عناصر ك − عدد عناصر س = '+m+' − '+S.length+' = '+C.length+'.')}
 const K=pickSet(rnd(5,7),-9,9).sort((a,b)=>a-b),S=mix(K).slice(0,rnd(2,3)),C=K.filter(x=>!S.includes(x));
 return ST('ك = '+SET(K)+'، س = '+SET(S)+'. أجد سَ.',C,[S,K,C.slice(1),C.concat([S[0]])],'نحذف من ك عناصر س: سَ = '+SET(C)+'.')};
const asc=a=>a.slice().sort((x,y)=>x-y);
function twoSets(){const ov=rnd(0,3),U=mix(range(1,12)),I=U.slice(0,ov),A=asc(I.concat(U.slice(ov,ov+rnd(2,3)))),B=asc(I.concat(U.slice(ov+3,ov+3+rnd(2,3))));return[A,B]}
G.g7setops=()=>{const[A,B]=twoSets(),I=A.filter(x=>B.includes(x)),Un=asc(uniq(A.concat(B))),sd=Un.filter(x=>!I.includes(x)),q='س = '+SET(A)+'، ص = '+SET(B)+'. ';
 if(Math.random()<.5)return ST(q+'أجد س ∪ ص.',Un,[I,sd,A,Un.slice(1)],'الاتّحاد: كلّ عناصر المجموعتين معًا دون تكرار العنصر المشترك: '+SET(Un)+'.');
 return ST(q+'أجد س ∩ ص.',I,[Un,sd,I.length?I.slice(1):[A[0]],A],'التقاطع: العناصر المشتركة بين المجموعتين فقط: '+SET(I)+(I.length?'':' (المجموعتان منفصلتان)')+'.')};
G.g7setdiff=()=>{if(Math.random()<.6){const[A,B]=twoSets(),I=A.filter(x=>B.includes(x)),ab=A.filter(x=>!B.includes(x)),ba=B.filter(x=>!A.includes(x)),f=Math.random()<.5;
  return ST('س = '+SET(A)+'، ص = '+SET(B)+'. أجد '+(f?'س − ص':'ص − س')+'.',f?ab:ba,[f?ba:ab,I,f?A:B,asc(uniq(A.concat(B)))],(f?'س − ص: عناصر س التي لا تنتمي إلى ص':'ص − س: عناصر ص التي لا تنتمي إلى س')+'، أي نحذف العناصر المشتركة: '+SET(f?ab:ba)+'.')}
 let T0,C,A,B;do{T0=rnd(20,40);C=rnd(2,10);A=C+rnd(2,12);B=C+rnd(2,12)}while(A+B-C>T0-1);const k=rnd(0,3),q='في صفّ '+T0+' طالبًا، نجح '+A+' منهم في العلوم، و'+B+' في الرياضيّات، و'+C+' في المبحثين معًا. ';
 if(k===0)return NP(q+'كم طالبًا نجح في العلوم فقط؟',A-C,[A,A+C,B-C,T0-A],'نجح في العلوم فقط = '+A+' − '+C+' = '+(A-C)+'.');
 if(k===1)return NP(q+'كم طالبًا نجح في الرياضيّات فقط؟',B-C,[B,B+C,A-C,T0-B],'نجح في الرياضيّات فقط = '+B+' − '+C+' = '+(B-C)+'.');
 if(k===2)return NP(q+'كم طالبًا لم ينجح في أيّ من المبحثين؟',T0-(A+B-C),[T0-A-B,T0-(A+B),T0-C,A+B-C],'الناجحون في مبحث واحد على الأقلّ = '+A+' + '+B+' − '+C+' = '+(A+B-C)+'، والباقون '+T0+' − '+(A+B-C)+' = '+(T0-(A+B-C))+'.');
 return NP(q+'كم طالبًا نجح في مبحث واحد على الأقلّ؟',A+B-C,[A+B,A+B-2*C,T0-C,A+B+C],'نجمع الناجحين في كلّ مبحث ونطرح المشتركين مرّة لأنّهم عُدّوا مرّتين: '+A+' + '+B+' − '+C+' = '+(A+B-C)+'.')};

// ——— الوحدة السادسة: الجبر (ص 41–63 ج2) ———
const VARS=['س','ص','ع','ل','م','ب'];
/* trm/poly: حدود جبريّة [المعامل، الجزء الحرفيّ]؛ المعامل 1 لا يُكتب، والسالب في أوّل المقدار يُكتب بإشارة -. */
const trm=(c,m,first)=>{const a=Math.abs(c),body=m?(a===1?'':a)+m:String(a);return first?(c<0?'-':'')+body:(c<0?' − ':' + ')+body};
const poly=ts=>ts.filter(t=>t[0]!==0).map((t,i)=>trm(t[0],t[1],i===0)).join('')||'0';
const nz=(a,b)=>{let x;do x=rnd(a,b);while(x===0);return x};
const pr=n=>n<0?'('+n+')':String(n);
const two=()=>{const v=mix(VARS);return[v[0],v[1]]};
G.g7eval=()=>{const t=rnd(0,2),[x,y]=two();
 if(t===0){const a=nz(-9,9),b=nz(-9,9),c=Math.random()<.5?rnd(-9,9):0,X=nz(-6,6),Y=nz(-6,6),v=a*X+b*Y+c;
  return NI('ما القيمة العدديّة للمقدار '+poly([[a,x],[b,y],[c,'']])+' عندما '+x+' = '+L(X)+'، '+y+' = '+L(Y)+'؟',v,[a*X-b*Y+c,-v,a*Math.abs(X)+b*Math.abs(Y)+c,a+X+b+Y+c],'نعوّض: ('+a+' × '+pr(X)+') + ('+b+' × '+pr(Y)+')'+(c?' + '+pr(c):'')+' = '+(a*X)+' + '+pr(b*Y)+(c?' + '+pr(c):'')+' = '+v+'.')}
 if(t===1){const X=nz(-6,6),Y=nz(-6,6),k=rnd(1,5),v=X*X-k*Y;
  return NI('ما القيمة العدديّة للمقدار '+poly([[1,x+'²'],[-k,y]])+' عندما '+x+' = '+L(X)+'، '+y+' = '+L(Y)+'؟',v,[-X*X-k*Y,2*X-k*Y,X*X+k*Y,X*X-k*Y*Y].filter(z=>z!==v),x+'² = '+pr(X)+' × '+pr(X)+' = '+X*X+(X<0?' (مربّع العدد السالب موجب)':'')+'، ثم '+X*X+' − ('+k+' × '+pr(Y)+') = '+v+'.')}
 const a=nz(-9,9),X=nz(-6,6),Y=nz(-6,6),v=a*X*Y;
 return NI('ما القيمة العدديّة للمقدار '+poly([[a,x+' '+y]])+' عندما '+x+' = '+L(X)+'، '+y+' = '+L(Y)+'؟',v,[-v,a+X+Y,a*X+Y,a*(X+Y)],'نضرب: '+a+' × '+pr(X)+' × '+pr(Y)+' = '+v+'، مع تطبيق قاعدة الإشارات في الضرب.')};
G.g7simplify=()=>{const t=rnd(0,4),[x,y]=two();
 if(t===0){const a=rnd(2,9),b=rnd(1,9),minus=Math.random()<.5&&a!==b,k=minus?a-b:a+b,c=nz(-9,9);
  const q=poly([[a,x]])+(minus?' − ':' + ')+(b===1?'':b)+x+(c<0?' − ':' + ')+Math.abs(c);
  return T('أكتب المقدار في أبسط صورة: '+q,poly([[k,x],[c,'']]),[poly([[k,x+'²'],[c,'']]),poly([[k+c,x]]),poly([[a*b,x],[c,'']]),minus?poly([[a+b,x],[c,'']]):poly([[a,x],[c,'']])],'نجمع الحدود المتشابهة فقط بجمع معاملاتها ويبقى المتغيّر كما هو: '+a+(minus?' − ':' + ')+b+' = '+k+'، والعدد الثابت '+c+' يبقى كما هو.')}
 if(t===1){const a=nz(-9,9),b=nz(-9,9);if(Math.abs(a)===1||Math.abs(b)===1)return G.g7simplify();const same=Math.random()<.3,m=same?x+'²':x+' '+y;
  return T('أجد الناتج: '+poly([[a,x]])+' × '+(b<0?'(':'')+poly([[b,same?x:y]])+(b<0?')':''),poly([[a*b,m]]),[poly([[a+b||a-b,m]]),poly([[a*b,x]]),poly([[-a*b,m]]),same?poly([[2*a*b,x]]):poly([[a*b,y]])],'نضرب المعاملات معًا: '+a+' × '+pr(b)+' = '+a*b+'، ثم نضرب المتغيّرات: '+(same?x+' × '+x+' = '+x+'²':x+' × '+y+' = '+x+' '+y)+'.')}
 if(t===2){const a=rnd(2,9),b=nz(-9,9);return T('أجد مفكوك: '+a+'('+poly([[1,x],[b,'']])+')',poly([[a,x],[a*b,'']]),[poly([[a,x],[b,'']]),poly([[1,x],[a*b,'']]),poly([[a,x],[-a*b,'']]),poly([[a+b,x]])],'نوزّع الضرب على الجمع: '+a+' × '+x+' + '+a+' × '+pr(b)+' = '+poly([[a,x],[a*b,'']])+'.')}
 if(t===3){const g=rnd(2,6);let m,n;do{m=rnd(1,6);n=rnd(1,6)}while(m===n||gcd(m,n)!==1);const sq=Math.random()<.5,A=sq?[g*m,x+'²']:[g*m,x+' '+y],B=sq?[g*n,x]:[g*n,y],ans=sq?poly([[g,x]]):poly([[g,y]]);
  return T('ما العامل المشترك الأكبر للحدّين '+poly([A])+' ، '+poly([B])+'؟',ans,[String(g),poly([[g,A[1]]]),poly([[g*m*n,sq?x:y]]),poly([[Math.max(g*m,g*n),sq?x:y]])],'ع.م.أ للمعاملين '+g*m+' و'+g*n+' هو '+g+'، والمتغيّر المشترك بأصغر أسّ هو '+(sq?x:y)+'، لذلك ع.م.أ = '+ans+'.')}
 const b=nz(-6,6),k=nz(-6,6);if(Math.abs(b)===1)return G.g7simplify();const a=b*k;
 return T('أجد الناتج: '+poly([[a,x+' '+y]])+' ÷ '+(b<0?'(':'')+poly([[b,y]])+(b<0?')':''),poly([[k,x]]),[poly([[-k,x]]),poly([[k,x+' '+y]]),poly([[a-b,x]]),poly([[a*b,x]])],'نقسم المعامل على المعامل: '+a+' ÷ '+pr(b)+' = '+k+'، والجزء الحرفيّ: '+x+' '+y+' ÷ '+y+' = '+x+'.')};
const eq=(l,r)=>l+' = '+r;
G.g7lin1=()=>{const t=rnd(0,4),v=pick(VARS);
 if(t===0){const a=rnd(2,9),X=nz(-12,12),b=a*X;return NI('أحلّ المعادلة: '+eq(poly([[a,v]]),b)+'. ما قيمة '+v+'؟',X,[b-a,b*a,-X,b+a],'نقسم الطرفين على '+a+': '+v+' = '+b+' ÷ '+a+' = '+X+'.')}
 if(t===1){const b=rnd(1,30),X=rnd(-10,30),c=X+b;return NI('أحلّ المعادلة: '+eq(poly([[1,v],[b,'']]),c)+'. ما قيمة '+v+'؟',X,[c+b,b-c,-X],'نضيف المعكوس الجمعيّ للعدد '+b+' إلى الطرفين: '+v+' = '+c+' − '+b+' = '+X+'.')}
 if(t===2){const b=rnd(1,30),X=rnd(-10,30),c=X-b;return NI('أحلّ المعادلة: '+eq(poly([[1,v],[-b,'']]),c)+'. ما قيمة '+v+'؟',X,[c-b,b-c,-X],'نضيف '+b+' إلى الطرفين: '+v+' = '+c+' + '+b+' = '+X+'.')}
 const a=rnd(2,9),X=t===4?rnd(2,12):nz(-9,12),b=t===4?rnd(1,20):nz(-20,20),c=a*X+b;
 if(t===4)return NP('ضُرب عدد في '+a+'، وأُضيف إلى الناتج '+b+'، فكان الناتج '+c+'. ما العدد؟',X,[(c+b)%a===0?(c+b)/a:null,c-b,Math.floor(c/a),X+1].filter(z=>z!==null),'نكتب المعادلة '+a+'س + '+b+' = '+c+'، ثم '+a+'س = '+(c-b)+'، إذن س = '+X+'.');
 return NI('أحلّ المعادلة: '+eq(poly([[a,v],[b,'']]),c)+'. ما قيمة '+v+'؟',X,[(c+b)%a===0?(c+b)/a:null,c-b,-X,X+1].filter(z=>z!==null),'نطرح '+b+' من الطرفين: '+a+v+' = '+(c-b)+'، ثم نقسم على '+a+': '+v+' = '+X+'.')};
const MTH={2:'مثلَي',3:'ثلاثة أمثال',4:'أربعة أمثال',5:'خمسة أمثال'};
G.g7lin2=()=>{const v=pick(VARS);
 if(Math.random()<.7){let a,c;do{a=rnd(1,9);c=rnd(1,9)}while(a===c);const X=nz(-6,12),b=nz(-20,20),d=(a-c)*X+b;
  return NI('أحلّ المعادلة: '+eq(poly([[a,v],[b,'']]),poly([[c,v],[d,'']]))+'. ما قيمة '+v+'؟',X,[(d-b)%(a+c)===0?(d-b)/(a+c):null,(d+b)%(a-c)===0?(d+b)/(a-c):null,-X,d-b,X+1].filter(z=>z!==null),'نجمع الحدود المتشابهة في طرف واحد: '+poly([[a,v]])+' − '+poly([[c,v]])+' = '+d+' − '+pr(b)+'، أي '+poly([[a-c,v]])+' = '+(d-b)+(a-c===1?'.':'، إذن '+v+' = '+X+'.'))}
 const k=rnd(2,5),sm=rnd(5,40),S=sm*(k+1),big=Math.random()<.5;
 return NP('عدد يساوي '+MTH[k]+' عدد آخر، ومجموع العددين '+S+'. ما العدد '+(big?'الأكبر':'الأصغر')+'؟',big?k*sm:sm,[big?sm:k*sm,S/k,S/2,S-k],'نفرض العدد الأصغر س، فالأكبر '+k+'س، و س + '+k+'س = '+S+'، أي '+(k+1)+'س = '+S+'، إذن س = '+sm+' والأكبر '+k*sm+'.')};

for(const k of Object.keys(G))if(!(k in MG))MG[k]=G[k];
const U5=['g7setlist','g7member','g7subsets','g7setcomp','g7setops','g7setdiff'],U6=['g7eval','g7simplify','g7lin1','g7lin2'];
window.MG_EXTRA=Object.assign(window.MG_EXTRA||{},{
 U5L1:['g7setlist'],U5L2:['g7member'],U5L3:['g7subsets'],U5L4:['g7setcomp'],U5L5:['g7setops'],U5L6:['g7setdiff'],U5L7:U5,
 U6L1:['g7eval'],U6L2:['g7simplify'],U6L3:['g7lin1'],U6L4:['g7lin2'],U6L5:U6});
})();
