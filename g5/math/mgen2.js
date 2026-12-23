/* مولّدات أسئلة إضافية — رياضيات الصف الخامس، دروس الجزء الثاني التي لم يكن لها مولّد.
   AI-written (Claude), NOT teacher-reviewed. 2026-12-23. كُتبت آليًّا ولم يراجعها معلّم بعد.
   كل مولّد يعيد سؤالًا جديدًا بأعداد جديدة: {q, o:[…], a:0, ex}، مثل مولّدات mgen.js، والأرقام تُعرض بالهندية آليًّا.
   تُضاف المفاتيح إلى window.MG دون تغيير أيّ مفتاح موجود، وwindow.MG_EXTRA يربط كل درس بمفاتيحه الجديدة.
   الكسور العشرية تُكتب بالنقطة فتظهر بالفاصلة العشرية العربية (٫)؛ والحساب العشري يتمّ بأعداد صحيحة فلا أخطاء تقريب.
   نطاق الأعداد مأخوذ من أمثلة الدرس وأسئلة الكتاب فيه. */
(function(){
'use strict';
const MG=window.MG=window.MG||{};
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
const L=s=>'\u2066'+s+'\u2069';
const KEY=s=>String(s).replace(/[\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim(),BAD=/NaN|undefined|Infinity|null/;
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const mix=a=>a.slice().sort(()=>Math.random()-.5);
function T(q,ans,cands,ex,wrap){const s=new Set([KEY(ans)]),o=[String(ans)];for(const c of cands){if(c===null||c===undefined)continue;const t=String(c);if(BAD.test(t)||s.has(KEY(t)))continue;s.add(KEY(t));o.push(t);if(o.length===4)break}return{q,o:wrap?o.map(L):o,a:0,ex}}
function N(q,c,cands,ex,f){f=f||String;const ok=x=>Number.isInteger(x)&&x>=0&&x!==c;const l=cands.filter(ok);[1,-1,10,-10,2,-2,100].forEach(d=>l.push(c+d));return T(q,f(c),l.filter(ok).map(f),ex,1)}
function D(n,p){const neg=n<0;let s=String(Math.abs(n));if(p>0){s=s.padStart(p+1,'0');s=s.slice(0,-p)+'.'+s.slice(-p);s=s.replace(/0+$/,'').replace(/\.$/,'')}return(neg?'-':'')+s}
const P10=p=>10**p;
/* عدد عشري [n,p] = n ÷ 10^p. sh يحرّك الفاصلة k منازل (k موجبة = ضرب في 10^k). */
const S=x=>D(x[0],x[1]);
const sh=(x,k)=>x[1]-k>=0?[x[0],x[1]-k]:[x[0]*P10(k-x[1]),0];
const isInt=x=>Number.isInteger(x[0]/P10(x[1]));
/* كسور: [بسط، مقام] تُبسَّط وتُكتب عددًا كسريًّا عند الحاجة. */
const R=(n,d)=>{const g=gcd(n,d);return[n/g,d/g]},Ra=(a,b)=>R(a[0]*b[1]+b[0]*a[1],a[1]*b[1]),Rm=(a,b)=>R(a[0]*b[0],a[1]*b[1]),Rinv=a=>[a[1],a[0]];
const F=r=>{const[n,d]=R(r[0],r[1]);if(d===1)return String(n);if(n>d)return Math.floor(n/d)+' '+(n%d)+'/'+d;return n+'/'+d};
const MX=(w,n,d)=>[w*d+n,d],MXs=(w,n,d)=>w+' '+n+'/'+d;
function pf(dmax){const d=rnd(2,dmax);let n;do n=rnd(1,d-1);while(gcd(n,d)!==1);return[n,d]}
const G={},G0={};

// ——— الوحدة السادسة: ضرب الأعداد الكسرية وقسمتها (ص 4–28 ج2) ———
function FQ(q,ans,wr,ex){const A=F(ans);if(R(ans[0],ans[1])[1]>80)return null;return T(q,A,wr.filter(r=>r&&r[1]>0&&r[0]>0).map(F),ex+' الناتج: '+A+'.',1)}
const AS='أجد الناتج في أبسط صورة: ';
G.g5mixwhole=()=>{for(;;){const r=G0.g5mixwhole();if(r)return r}};
G0.g5mixwhole=()=>{const w=rnd(2,12),a=rnd(1,6),[n,d]=pf(pick([4,6,8,10,12])),m=MX(a,n,d),ans=R(w*m[0],d),first=Math.random()<.5;
 return FQ(AS+L(first?w+' × '+MXs(a,n,d):MXs(a,n,d)+' × '+w),ans,[[w*a*d+n,d],[w*a,1],Ra(ans,[1,1]),Rm(ans,[2,1])],'نحوّل العدد الكسريّ إلى كسر غير حقيقيّ: '+MXs(a,n,d)+' = '+m[0]+'/'+d+'، ثم نضرب العدد الصحيح في البسط ويبقى المقام: '+w+' × '+m[0]+' = '+w*m[0]+'، أي '+w*m[0]+'/'+d+'.')};
G.g5mixfrac=()=>{for(;;){const r=G0.g5mixfrac();if(r)return r}};
G0.g5mixfrac=()=>{const[p,q]=pf(9),a=rnd(1,5),[n,d]=pf(9),m=MX(a,n,d),ans=R(p*m[0],q*d),first=Math.random()<.5;
 return FQ(AS+L(first?p+'/'+q+' × '+MXs(a,n,d):MXs(a,n,d)+' × '+p+'/'+q),ans,[[p*a*d+n*q,q*d],[a*q*d+p*n,q*d],Ra(ans,[1,1]),[p+m[0],q+d]],'نحوّل العدد الكسريّ إلى كسر غير حقيقيّ: '+m[0]+'/'+d+'، ثم بسط × بسط ومقام × مقام: '+p+' × '+m[0]+' = '+p*m[0]+'، و'+q+' × '+d+' = '+q*d+'، ثم نبسّط.')};
G.g5mixmix=()=>{for(;;){const r=G0.g5mixmix();if(r)return r}};
G0.g5mixmix=()=>{const a=rnd(1,5),[b,c]=pf(9),d=rnd(1,5),[e,f]=pf(9),m1=MX(a,b,c),m2=MX(d,e,f),ans=R(m1[0]*m2[0],c*f);
 return FQ(AS+L(MXs(a,b,c)+' × '+MXs(d,e,f)),ans,[[a*d*c*f+b*e,c*f],[a*d,1],Ra(ans,[1,1]),Rm(ans,[2,1])],'لا نضرب الأعداد الصحيحة وحدها والكسور وحدها؛ نحوّل كلًّا منهما إلى كسر غير حقيقيّ: '+m1[0]+'/'+c+' × '+m2[0]+'/'+f+' = '+m1[0]*m2[0]+'/'+c*f+'، ثم نبسّط.')};
G.g5fracdivmix=()=>{for(;;){const r=G0.g5fracdivmix();if(r)return r}};
G0.g5fracdivmix=()=>{const[p,q]=pf(9),a=rnd(1,4),[n,d]=pf(9),m=MX(a,n,d),ans=R(p*d,q*m[0]);
 return FQ(AS+L(p+'/'+q+' ÷ '+MXs(a,n,d)),ans,[[p*m[0],q*d],Rinv(ans),Ra(ans,[1,1]),[p*m[0],q*d*2]],'نحوّل العدد الكسريّ إلى '+m[0]+'/'+d+'، ثم نضرب الكسر الأوّل في مقلوب الثاني: '+p+'/'+q+' × '+d+'/'+m[0]+' = '+p*d+'/'+q*m[0]+'، ثم نبسّط.')};
G.g5mixdivfrac=()=>{for(;;){const r=G0.g5mixdivfrac();if(r)return r}};
G0.g5mixdivfrac=()=>{const a=rnd(1,9),[n,d]=pf(9),[p,q]=pf(9),m=MX(a,n,d),ans=R(m[0]*q,d*p);
 return FQ(AS+L(MXs(a,n,d)+' ÷ '+p+'/'+q),ans,[[m[0]*p,d*q],Ra([a,1],R(n*q,d*p)),Rinv(ans),Ra(ans,[1,1])],'نحوّل العدد الكسريّ إلى '+m[0]+'/'+d+'، ثم نضرب في مقلوب المقسوم عليه: '+m[0]+'/'+d+' × '+q+'/'+p+' = '+m[0]*q+'/'+d*p+'، ثم نبسّط.')};
G.g5mixdivmix=()=>{for(;;){const r=G0.g5mixdivmix();if(r)return r}};
G0.g5mixdivmix=()=>{const a=rnd(1,12),[b,c]=pf(9),d=rnd(1,6),[e,f]=pf(9),m1=MX(a,b,c),m2=MX(d,e,f),ans=R(m1[0]*f,c*m2[0]);
 return FQ(AS+L(MXs(a,b,c)+' ÷ '+MXs(d,e,f)),ans,[[m1[0]*m2[0],c*f],Ra(R(a,d),R(b*f,c*e)),Rinv(ans),Ra(ans,[1,1])],'نحوّل العددين إلى كسرين غير حقيقيّين، ثم نضرب الأوّل في مقلوب الثاني: '+m1[0]+'/'+c+' × '+f+'/'+m2[0]+' = '+m1[0]*f+'/'+c*m2[0]+'، ثم نبسّط.')};

// ——— الوحدة السابعة: ضرب الأعداد العشرية وقسمتها (ص 30–57 ج2) ———
/* مشتّتات الفاصلة: نقلها منزلة يمينًا أو يسارًا، وعدّ منازل أحد العاملين فقط، وخطأ حمل في الآحاد. */
function DQ(q,ans,wr,ex){const A=S(ans);return T(q,A,wr.filter(Boolean).map(S),ex,1)}
const rd=(p,lo,hi)=>{let n;do n=rnd(Math.ceil(lo*P10(p)-1e-9),Math.floor(hi*P10(p)+1e-9));while(n%10===0);return[n,p]};
G.g5decwhole=()=>{if(Math.random()<.7){const a=rd(rnd(1,3),0.1,99),w=rnd(2,12),pr=[a[0]*w,a[1]];
  return DQ('أجد ناتج: '+L(Math.random()<.5?S(a)+' × '+w:w+' × '+S(a)),pr,[sh(pr,1),sh(pr,-1),[pr[0]+P10(pr[1]),pr[1]],[a[0]+w*P10(a[1]),a[1]]],'نضرب كما في الأعداد الصحيحة: '+a[0]+' × '+w+' = '+a[0]*w+'، ثم نضع الفاصلة بحيث يكون عدد المنازل العشريّة في الناتج مساويًا لعددها في العدد العشريّ ('+a[1]+'): '+S(pr)+'.')}
 const a=rd(rnd(1,3),1,99),k=rnd(1,3),pr=sh(a,k);
 return DQ('أجد ناتج: '+L(S(a)+' × '+P10(k)),pr,[sh(a,-k),sh(a,k-1),sh(a,k+1),a],'عند الضرب في '+P10(k)+' نحرّك الفاصلة '+MZ(k)+' إلى اليمين: '+S(pr)+'.')};
function mulDD(a,b){const pr=[a[0]*b[0],a[1]+b[1]],mx=Math.max(a[1],b[1]);
 return DQ('أجد ناتج: '+L(S(a)+' × '+S(b)),pr,[mx!==pr[1]?[pr[0],mx]:null,sh(pr,1),sh(pr,-1),[pr[0]+P10(pr[1]),pr[1]]],'نضرب كما في الأعداد الصحيحة: '+a[0]+' × '+b[0]+' = '+a[0]*b[0]+'، وعدد المنازل العشريّة في الناتج = '+a[1]+' + '+b[1]+' = '+pr[1]+': '+S(pr)+'.')}
G.g5decxfrac=()=>{const a=rd(rnd(1,2),1,99),b=rd(rnd(1,2),0.01,0.99);return Math.random()<.5?mulDD(a,b):mulDD(b,a)};
G.g5decxdec=()=>{const a=rd(rnd(1,2),1.1,99),b=rd(rnd(1,2),1.1,9.9);return mulDD(a,b)};
function divQ(dv,ds,qt,ex){return DQ('أجد ناتج: '+L(S(dv)+' ÷ '+S(ds)),qt,[sh(qt,1),sh(qt,-1),[qt[0]+P10(qt[1]),qt[1]],sh(qt,2)],ex)}
G.g5decdiv=()=>{const t=rnd(0,2);
 if(t===0){const w=rnd(2,9),qt=rd(rnd(1,2),0.1,20),dv=[qt[0]*w,qt[1]];return divQ(dv,[w,0],qt,'نقسم كما في الأعداد الصحيحة ونضع الفاصلة في الناتج فوق فاصلة المقسوم: '+S(dv)+' ÷ '+w+' = '+S(qt)+'، والتحقّق: '+S(qt)+' × '+w+' = '+S(dv)+'.')}
 if(t===1){const a=rd(rnd(1,2),1,99),k=rnd(1,3),qt=sh(a,-k);return divQ(a,[P10(k),0],qt,'عند القسمة على '+P10(k)+' نحرّك الفاصلة '+MZ(k)+' إلى اليسار: '+S(qt)+'.')}
 let m;do m=rnd(11,99);while(m%10===0);const st=10/gcd(m,10),q=st*rnd(Math.ceil(2/st),Math.floor(200/st)),dv=[m*q/10,0];
 return divQ(dv,[m,1],[q,0],'نضرب المقسوم والمقسوم عليه في 10 ليصبح المقسوم عليه عددًا صحيحًا: '+m*q+' ÷ '+m+' = '+q+'.')};
function divDec(lo,hi){let ds,qt,dv;do{ds=rd(rnd(1,2),lo,hi);qt=Math.random()<.7?[rnd(2,60),0]:rd(1,1.1,20);dv=[ds[0]*qt[0],ds[1]+qt[1]]}while(isInt(dv)&&Math.random()<.8);
 const k=ds[1];return divQ(dv,ds,qt,'نضرب المقسوم والمقسوم عليه في '+P10(k)+' ليصبح المقسوم عليه عددًا صحيحًا: '+S(sh(dv,k))+' ÷ '+ds[0]+' = '+S(qt)+'.')}
G.g5divfrac=()=>divDec(0.01,0.99);
G.g5divdec=()=>divDec(1.1,9.99);

// ——— الوحدة الثامنة: الهندسة والقياس (ص 60–85 ج2) ———
const DG=x=>x+'°';
G.g5quad=()=>{const t=rnd(0,2);
 if(t===0){let a,b,c,d;do{a=5*rnd(10,28);b=5*rnd(10,28);c=5*rnd(10,28);d=360-a-b-c}while(d<40||d>170);
  return N('شكل رباعيّ قياسات ثلاث من زواياه '+a+'° و'+b+'° و'+c+'°. ما قياس الزاوية الرابعة؟',d,[d+10,d-10,a+b+c-180,180-d,360-a-b],'مجموع قياسات زوايا الشكل الرباعيّ 360°: 360 − ('+a+' + '+b+' + '+c+') = '+d+'°.',DG)}
 if(t===1){let s,c,d;do{s=5*rnd(16,50);c=5*rnd(10,28);d=360-s-c}while(d<40||d>170);
  return N('شكل رباعيّ مجموع قياسي زاويتين فيه '+s+'°، وقياس الزاوية الثالثة '+c+'°. ما قياس الزاوية الرابعة؟',d,[360-s,d+10,s-c>0?s-c:null,180-c,d-10].filter(x=>x!==null),'360 − ('+s+' + '+c+') = '+d+'°.',DG)}
 const y=5*rnd(14,22),x=360-3*y;return N('شكل رباعيّ إحدى زواياه '+x+'°، وزواياه الثلاث الأخرى متساوية في القياس. ما قياس كلّ منها؟',y,[(360-x)/2,(180-x)>0?(180-x)/3:null,y+10,360-x].filter(v=>v!==null&&Number.isInteger(v)),'مجموع الزوايا الثلاث = 360 − '+x+' = '+(360-x)+'°، وقياس كلّ منها = '+(360-x)+' ÷ 3 = '+y+'°.',DG)};
G.g5rectsq=()=>{const t=rnd(0,3);
 if(t===0){const l=rnd(3,20),w=rnd(2,l-1),ar=Math.random()<.5;return ar?N('مستطيل طوله '+l+' سم وعرضه '+w+' سم. ما مساحته بالسنتيمتر المربّع؟',l*w,[2*(l+w),l+w,2*l*w],'مساحة المستطيل = الطول × العرض = '+l+' × '+w+' = '+l*w+' سم².'):N('مستطيل طوله '+l+' سم وعرضه '+w+' سم. ما محيطه بالسنتيمتر؟',2*(l+w),[l*w,l+w,2*l+w],'محيط المستطيل = 2 × (الطول + العرض) = 2 × ('+l+' + '+w+') = '+2*(l+w)+' سم.')}
 if(t===1){const s=rnd(3,15),ar=Math.random()<.5;return ar?N('مربّع طول ضلعه '+s+' سم. ما مساحته بالسنتيمتر المربّع؟',s*s,[4*s,2*s,s+s+s],'مساحة المربّع = طول الضلع × طول الضلع = '+s+' × '+s+' = '+s*s+' سم².'):N('مربّع طول ضلعه '+s+' سم. ما محيطه بالسنتيمتر؟',4*s,[s*s,2*s,s+4],'محيط المربّع = 4 × طول الضلع = 4 × '+s+' = '+4*s+' سم.')}
 if(t===2){const k=rnd(2,15),shp=pick(['مربّع','مستطيل']);return N(shp+' أ ب جـ د، طول قطره أ جـ = '+2*k+' سم، وم نقطة تقاطع القطرين. ما طول أ م بالسنتيمتر؟',k,[2*k,4*k,k%2?k+1:k/2],'قطرا ال'+shp+' ينصّف كلّ منهما الآخر، لذلك أ م = '+2*k+' ÷ 2 = '+k+' سم.')}
 const x=rnd(5,30),sh2=pick(['مربّع','مستطيل']);return N(sh2+' طول أحد قطريه '+x+' سم. ما طول قطره الآخر بالسنتيمتر؟',x,[2*x,x%2?x+1:x/2,x+2],'قطرا ال'+sh2+' متساويان في الطول، فطول القطر الآخر '+x+' سم.')};
G.g5vol=()=>{const t=rnd(0,2);
 if(t===0){const l=rnd(2,20),w=rnd(2,12),h=rnd(2,12),v=l*w*h;return N('متوازي مستطيلات طوله '+l+' سم، وعرضه '+w+' سم، وارتفاعه '+h+' سم. ما حجمه بالسنتيمتر المكعّب؟',v,[l*w,l+w+h,2*(l+w)*h,v+l*w],'حجم متوازي المستطيلات = الطول × العرض × الارتفاع = '+l+' × '+w+' × '+h+' = '+v+' سم³.')}
 if(t===1){const s=rnd(2,12),v=s*s*s;return N('مكعّب طول حرفه '+s+' سم. ما حجمه بالسنتيمتر المكعّب؟',v,[s*s,3*s,6*s*s,v-s],'حجم المكعّب = طول الحرف × طول الحرف × طول الحرف = '+s+' × '+s+' × '+s+' = '+v+' سم³.')}
 const e=rnd(2,5),x=rnd(2,10),y=rnd(2,10),z=rnd(2,8),n=x*y*z,V=n*e*e*e;
 return N('صندوق على شكل متوازي مستطيلات أبعاده من الداخل '+x*e+' سم و'+y*e+' سم و'+z*e+' سم. ما أكبر عدد من المكعّبات التي طول حرف كلّ منها '+e+' سم يمكن وضعها فيه؟',n,[V/e,V/(e*e),V,x*y],'نقسم كلّ بُعد على '+e+': '+x+' × '+y+' × '+z+' = '+n+(n<=10?' مكعّبات.':' مكعّبًا.')+' (أو: حجم الصندوق '+V+' ÷ حجم المكعّب '+e*e*e+'.)')};
const LEN=[['كم','م',3],['م','سم',2],['سم','ملم',1],['كم','سم',5]],MASS=[['كغم','غم',3],['طن','كغم',3]];
function conv(big,small,k,toSmall){const p=rnd(0,Math.min(3,k));let v;if(toSmall){v=p?[rnd(1,99)*P10(p)+rnd(1,P10(p)-1),p]:[rnd(2,60),0];if(k===5&&p>1)v=[rnd(2,60),0]}else{v=[rnd(11,9999),0];if(k===5)v=[rnd(1,9)*P10(5),0]}
 const r=toSmall?sh(v,k):sh(v,-k),f=P10(k);
 return DQ('أحوّل: '+S(v)+' '+(toSmall?big:small)+' = … '+(toSmall?small:big),r,[toSmall?sh(v,k-1):sh(v,-(k-1)),toSmall?sh(v,k+1):sh(v,-(k+1)),toSmall?sh(v,-k):sh(v,k)],'1 '+big+' = '+f+' '+small+'، '+(toSmall?'فنضرب في '+f+' (نحرّك الفاصلة '+MZ(k)+' إلى اليمين)':'فنقسم على '+f+' (نحرّك الفاصلة '+MZ(k)+' إلى اليسار)')+': '+S(r)+'.')}
const MZ=k=>k===1?'منزلة واحدة':k===2?'منزلتين':k+' منازل';
const hm=m=>Math.floor(m/60)+':'+String(m%60).padStart(2,'0');
G.g5units=()=>{const t=rnd(0,3);
 if(t===0){const u=pick(LEN);return conv(u[0],u[1],u[2],Math.random()<.5)}
 if(t===1){const u=pick(MASS);return conv(u[0],u[1],u[2],Math.random()<.5)}
 if(t===2){const h=rnd(3,9),m=pick([15,20,25,30,35,40,45,50]);return N('أحوّل: '+h+' ساعات و'+m+' دقيقة = … دقيقة',60*h+m,[100*h+m,60*h,h+m,60*(h+1)+m],'الساعة = 60 دقيقة: '+h+' × 60 + '+m+' = '+(60*h+m)+' دقيقة.')}
 const s=60*rnd(6,10)+5*rnd(1,11),d=5*rnd(3,19),e=s+d,naive=Math.floor(s/60)*60+((s%60)+d);
 const naiveS=Math.floor(s/60)+':'+((s%60)+d);return T('انطلقت حافلة الساعة '+L(hm(s))+'، واستغرقت رحلتها '+d+' دقيقة. متى وصلت؟',hm(e),[(s%60)+d>=60?naiveS:hm(e+60),hm(e-60),hm(e+10),hm(s+d+(d>=30?-30:30))],'نضيف الدقائق: '+(s%60)+' + '+d+' = '+((s%60)+d)+' دقيقة'+((s%60)+d>=60?'، وكلّ 60 دقيقة ساعة واحدة':'')+'، فتكون ساعة الوصول '+hm(e)+'.',1)};

// ——— الوحدة التاسعة: الاحتمالات (ص 89–100 ج2) ———
const COL=[['حمراء','أحمر'],['زرقاء','أزرق'],['بيضاء','أبيض'],['خضراء','أخضر'],['صفراء','أصفر'],['سوداء','أسود']];
const SET=a=>'{'+a.join('، ')+'}';
const WORDS=['قلم','شمس','قمر','جبل','بحر','وطن','كتاب','سلام','زيتون','مدرسة','بستان','عصفور'];
G.g5space=()=>{const t=rnd(0,2);
 if(t===0){const k=rnd(2,4),cs=mix(COL),box=cs.slice(0,k),ns=mix([3,4,5,6,7,8,9]).slice(0,k);
  return T('كيس فيه '+box.map((c,i)=>ns[i]+' كرات '+c[0]).join(' و')+'. نسحب كرة واحدة ونلاحظ لونها. ما الفضاء العينيّ لهذه التجربة؟',SET(box.map(c=>c[1])),[SET(ns),SET(box.slice(1).map(c=>c[1])),SET(box.map(c=>c[1]).concat([cs[k][1]])),SET(box.slice(0,-1).map(c=>c[1]))],'الفضاء العينيّ هو جميع النواتج الممكنة، أي ألوان الكرات الموجودة دون تكرار، لا أعدادها.')}
 if(t===1){const kind=rnd(0,2);let lim,els,desc;
  if(kind===0){lim=2*rnd(4,10)+1;els=[];for(let i=1;i<lim;i+=2)els.push(i);desc='الأعداد الفرديّة الأقلّ من '+lim}
  else if(kind===1){lim=rnd(10,30);els=[];for(let i=2;i<lim;i+=2)els.push(i);desc='الأعداد الزوجيّة الأقلّ من '+lim}
  else{lim=rnd(10,40);els=[];for(let i=3;i<lim;i+=3)els.push(i);desc='مضاعفات العدد 3 الأقلّ من '+lim}
  const n=els.length;return N('يدور مؤشّر على قرص مقسّم إلى أقسام متساوية كُتبت عليها '+desc+'، كلّ عدد على قسم. كم عدد عناصر الفضاء العينيّ؟',n,[lim,lim-1,n+1,n-1],'الفضاء العينيّ = '+SET(els)+'، وعدد عناصره '+n+'.')}
 const w=pick(WORDS),n=[...w].length;return N('نسحب بطاقة عشوائيًّا من بطاقات حروف كلمة «'+w+'»، كلّ حرف على بطاقة. كم عدد عناصر الفضاء العينيّ؟',n,[n+1,n-1,1,n+2],'حروف الكلمة مختلفة، فالفضاء العينيّ '+SET([...w])+' وعدد عناصره '+n+'.')};
const DIE=[1,2,3,4,5,6],isP=x=>[2,3,5].includes(x);
function evts(){const k=rnd(2,5),j=rnd(2,5);return[['ظهور عدد زوجيّ',x=>x%2===0],['ظهور عدد فرديّ',x=>x%2===1],['ظهور عدد أوّليّ',isP],['ظهور عدد من مضاعفات العدد 3',x=>x%3===0],['ظهور عدد أكبر من '+k,x=>x>k],['ظهور عدد أقلّ من '+j,x=>x<j],['ظهور عدد زوجيّ من مضاعفات العدد 3',x=>x%6===0],['ظهور عدد فرديّ أوّليّ',x=>x%2===1&&isP(x)],['ظهور عدد أكبر من أو يساوي '+k,x=>x>=k]]}
const IMP=['ظهور عدد أكبر من 6','ظهور عدد أقلّ من 1','ظهور العدد 7','ظهور عدد مكوّن من منزلتين','ظهور العدد 0'],CER=['ظهور عدد أقلّ من 7','ظهور عدد أكبر من 0','ظهور عدد من 1 إلى 6','ظهور عدد أصغر من 10'],SMP=()=>['ظهور العدد '+rnd(1,6),'ظهور عدد أكبر من 5','ظهور عدد أقلّ من 2','ظهور عدد زوجيّ أوّليّ','ظهور عدد فرديّ من مضاعفات العدد 3'];
const ET=['حادث مستحيل','حادث أكيد','حادث بسيط'];
G.g5event=()=>{const t=rnd(0,2);
 if(t===0){const E=evts(),i=rnd(0,E.length-1),e=E[i],set=DIE.filter(e[1]),key=s=>s.join(),others=[];
  const near=[DIE.filter(x=>e[1](x)||x===1),set.slice(1),set.length>1?set.slice(0,-1):DIE.filter(x=>!e[1](x)),DIE.filter(x=>!e[1](x))].concat(E.map(x=>DIE.filter(x[1])));
  for(const s of near)if(s.length&&key(s)!==key(set)&&!others.some(o=>key(o)===key(s)))others.push(s);
  return T('عند رمي حجر نرد مرّة واحدة، ما الحادث «'+e[0]+'»؟',SET(set),mix(others.slice(0,4)).concat(others.slice(4)).map(SET),'الحادث جزء من الفضاء العينيّ {1، 2، 3، 4، 5، 6}، ونأخذ منه الأعداد التي تحقّق الشرط: '+SET(set)+'.')}
 if(t===1){const k=rnd(0,2),ev=pick([IMP,CER,SMP()][k]);return T('عند رمي حجر نرد مرّة واحدة، ما نوع حادث «'+ev+'»؟',ET[k],ET.filter((_,j)=>j!==k),k===0?'لا يوجد في الفضاء العينيّ {1، 2، 3، 4، 5، 6} ناتج يحقّقه، فهو حادث مستحيل.':k===1?'جميع نواتج الفضاء العينيّ تحقّقه، فهو حادث أكيد.':'يحقّقه ناتج واحد فقط من الفضاء العينيّ، فهو حادث بسيط.')}
 const E=evts().filter(x=>DIE.filter(x[1]).length>0),e=pick(E),n=DIE.filter(e[1]).length;return N('عند رمي حجر نرد مرّة واحدة، كم عدد نواتج حادث «'+e[0]+'»؟',n,[6,n+1,n-1,6-n],'نواتج الحادث '+SET(DIE.filter(e[1]))+'، وعددها '+n+'.')};

for(const k of Object.keys(G))if(!(k in MG))MG[k]=G[k];
const U6=['g5mixwhole','g5mixfrac','g5mixmix','g5fracdivmix','g5mixdivfrac','g5mixdivmix'],U7=['g5decwhole','g5decxfrac','g5decxdec','g5decdiv','g5divfrac','g5divdec'];
window.MG_EXTRA=Object.assign(window.MG_EXTRA||{},{
 U6L1:['g5mixwhole'],U6L2:['g5mixfrac'],U6L3:['g5mixmix'],U6L4:['g5fracdivmix'],U6L5:['g5mixdivfrac'],U6L6:['g5mixdivmix'],U6L7:U6,
 U7L1:['g5decwhole'],U7L2:['g5decxfrac'],U7L3:['g5decxdec'],U7L4:['g5decdiv'],U7L5:['g5divfrac'],U7L6:['g5divdec'],U7L7:U7,
 U8L1:['g5quad'],U8L2:['g5rectsq'],U8L4:['g5vol'],U8L5:['g5units'],U8L6:['g5quad','g5rectsq','g5vol','g5units'],
 U9L2:['g5space'],U9L3:['g5event'],U9L4:['g5space','g5event']});
})();
