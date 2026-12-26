// مولّدات أسئلة الرياضيات ومختبر «أجرّب» للصفّ الثالث.
(function(){
'use strict';
const A=window.APP,G=window.G3,{ar,rnd,shuffle,esc}=A;
const r=(a,b)=>a+rnd(b-a+1);
// خيارات فريدة: الصحيح أوّلًا
function Q(q,good,bad,ex,bounds){const lo=bounds?bounds[0]:0,hi=bounds?bounds[1]:Infinity,valid=x=>!Number.isFinite(+x)||(+x>=lo&&+x<=hi);const o=[String(good)];bad.map(String).forEach(b=>{if(valid(b)&&!o.includes(b)&&o.length<4)o.push(b)});let k=1;while(o.length<3){const x=String((+good||0)+k*(k%2?1:-1)*(1+rnd(9)));if(valid(x)&&!o.includes(x))o.push(x);k++}return{q,o,a:0,ex}}
const PL=['آحاد','عشرات','مئات','آلاف','عشرات الآلاف'],PLD=['الآحاد','العشرات','المئات','الآلاف','عشرات الآلاف'];
// المعدود بعد «في»: الاثنان بالمثنّى المجرور («مثلّثين»)، ومن ٣ إلى ١٠ جمع.
const KN=(k,dual,plural)=>k===2?dual:k+' '+plural;
const digitsOf=n=>String(n).split('').reverse().map(Number);
// نسأل عن رقم غير صفري لا يتكرّر في العدد؛ وإن تكرّرت كلّ أرقامه نسمّي المنزلة صراحة، فلا يصحّ إلّا خيار واحد.
function placeQ(n){const d=digitsOf(n),once=d.map((x,k)=>k).filter(k=>d[k]&&d.filter(x=>x===d[k]).length===1),any=d.map((x,k)=>k).filter(k=>d[k]);
 const i=once.length?once[rnd(once.length)]:any[rnd(any.length)],v=d[i]*Math.pow(10,i);
 return Q('ما قيمة الرقم '+d[i]+(once.length?'':' الذي في منزلة '+PLD[i])+' في العدد '+n+'؟',v,[d[i]*Math.pow(10,(i+1)%d.length),d[i]*Math.pow(10,Math.max(0,i-1)),d[i]],'الرقم '+d[i]+' في منزلة '+PLD[i]+'، فقيمته '+v+'.')}
function expQ(n){const d=digitsOf(n);const parts=d.map((x,i)=>x*Math.pow(10,i)).filter(x=>x).reverse();const sw=String(n).split('');const k=rnd(sw.length-1);[sw[k],sw[k+1]]=[sw[k+1],sw[k]];
 return Q(parts.join(' + ')+' = ؟',n,[+sw.join(''),n+Math.pow(10,rnd(d.length)),Math.max(1,n-Math.pow(10,rnd(d.length)))],'نكتب رقم كلّ قيمة في منزلتها'+(d.includes(0)?'، والمنزلة الفارغة نكتب فيها 0':'')+': '+n+'.')}
function comparison(lo,hi){const a=r(lo,hi),delta=rnd(3)?(rnd(2)?1:-1)*Math.pow(10,rnd(String(a).length)):0;let b=a+delta;if(b<lo||b>hi)b=a-delta;return[a,b]}
function cmpQ(lo,hi){const [a,b]=comparison(lo,hi),s=a>b?'>':a<b?'<':'=';return{q:'أيّ إشارة نضع؟ '+a+' ◯ '+b,o:['>','<','='],a:['>','<','='].indexOf(s),keep:1,ex:cmpEx(a,b)}}
// شروح الأسئلة المولَّدة (ex): خطوة الحلّ بأعداد السؤال نفسه. الأرقام هنا لاتينيّة، ويحوّلها المحرّك إلى أرقام عربيّة في صندوق التصحيح.
const PLN=['الآحاد','العشرات','المئات','الآلاف','عشرات الآلاف'];
const hops=(step,k)=>Array.from({length:k},(_,i)=>step*(i+1)).join('، ');
// الجمع العموديّ منزلة منزلة من الآحاد، مع الحمل
function addEx(a,b){const x=digitsOf(a),y=digitsOf(b),n=Math.max(x.length,y.length),parts=[];let c=0;
 for(let i=0;i<n;i++){const u=x[i]||0,v=y[i],t=u+(v||0)+c;if(v==null&&!c){parts.push('وننزل '+u);continue}
  const e=[u,v,c?1:null].filter(z=>z!=null).join(' + ')+' = '+t;parts.push(t>9&&i<n-1?e+' نكتب '+t%10+' ونحمل 1':e);c=t>9?1:0}
 return 'نجمع من الآحاد: '+parts.join('، ')+'؛ فالناتج '+(a+b)+'.'}
// الطرح: منزلة منزلة إن لم يلزم استلاف، وإلّا أوّل استلاف ثمّ التحقّق بالجمع
function subEx(a,b){const x=digitsOf(a),y=digitsOf(b),r=a-b;let i=0;while(i<x.length&&x[i]>=(y[i]||0))i++;
 if(i===x.length)return 'نطرح من الآحاد: '+x.map((u,k)=>y[k]==null?'وننزل '+u:u+' − '+y[k]+' = '+(u-y[k])).join('، ')+'؛ فالناتج '+r+'.';
 return 'في '+PLN[i]+' '+x[i]+' أقلّ من '+y[i]+' فنستلف عشرة: '+(x[i]+10)+' − '+y[i]+' = '+(x[i]+10-y[i])+'، ونكمل فالناتج '+r+'. للتحقّق: '+r+' + '+b+' = '+a+'.'}
// المقارنة: أوّل منزلة يختلف فيها العددان من اليسار
function cmpEx(a,b){const x=digitsOf(a),y=digitsOf(b);if(x.length!==y.length)return 'العدد الأكثر أرقامًا هو الأكبر.';
 for(let i=x.length-1;i>=0;i--)if(x[i]!==y[i])return 'نقارن من المنزلة الكبرى: في '+PLN[i]+' '+x[i]+(x[i]>y[i]?' أكبر من ':' أصغر من ')+y[i]+'، لذا '+a+(x[i]>y[i]?' > ':' < ')+b+'.';
 return 'الأرقام متساوية في كلّ المنازل، فالعددان متساويان: '+a+' = '+b+'.'}
function extremeEx(w,o,big){if(w===o)return 'نقارن من المنزلة الكبرى؛ '+(big?'الأكبر ':'الأصغر ')+w+'.';const x=digitsOf(w),y=digitsOf(o);let i=x.length-1;while(x[i]===y[i])i--;
 return 'نقارن من المنزلة الكبرى: في '+PLN[i]+' رقم '+w+' هو '+x[i]+' ورقم '+o+' هو '+y[i]+'، ف'+(big?'الأكبر ':'الأصغر ')+w+'.'}
const GEN={
 read4(){const t=rnd(4);if(t===0){const n=r(1000,9998);return Q('ما العدد التالي للعدد '+n+'؟',n+1,[n-1,n+10,n+100],'العدد التالي أكبر بواحد: '+n+' + 1 = '+(n+1)+'.')}
  if(t===1){const n=r(1001,9999);return Q('ما العدد السابق للعدد '+n+'؟',n-1,[n+1,n-10,n-100],'العدد السابق أقلّ بواحد: '+n+' − 1 = '+(n-1)+'.')}
  if(t===2){const th=r(1,9),h=rnd(10),te=rnd(10),o=rnd(10),n=th*1000+h*100+te*10+o;return Q(th+' آلاف و'+h+' مئات و'+te+' عشرات و'+o+' آحاد = ؟',n,[o*1000+te*100+h*10+th,th*1000+te*100+h*10+o,n+1000],'نكتب الأرقام بترتيب المنازل من اليسار: الآلاف ثمّ المئات ثمّ العشرات ثمّ الآحاد: '+n+'.')}
  const n=r(1000,9999);return Q('كم رقمًا في العدد '+n+'؟','٤',['٣','٥','٢'],'كلّ عدد من 1000 إلى 9999 له 4 أرقام: آلاف ومئات وعشرات وآحاد.')},
 place4(){return rnd(2)?placeQ(r(1000,9999)):expQ(r(1000,9999))},
 place5(){return rnd(2)?placeQ(r(10000,99999)):expQ(r(10000,99999))},
 read5(){const t=rnd(3);if(t===0){const n=r(10000,99998);return Q('ما العدد التالي للعدد '+n+'؟',n+1,[n-1,n+10,n+1000],'العدد التالي أكبر بواحد: '+n+' + 1 = '+(n+1)+'.')}
  if(t===1)return placeQ(r(10000,99999));const n=r(10000,99999),d=digitsOf(n);return Q('ما الرقم في منزلة عشرات الآلاف في العدد '+n+'؟',d[4],[d[3],d[0],d[2]],'عشرات الآلاف أوّل منزلة من اليسار في العدد ذي الخمسة أرقام، ورقمها هنا '+d[4]+'.')},
 cmp4(){if(rnd(4)===0){const a=shuffle([r(1000,9999),r(1000,9999),r(1000,9999)]);const s=a.slice().sort((x,y)=>x-y);return Q('أيّ الأعداد هو الأكبر؟ '+a.join(' ، '),s[2],[s[0],s[1]],extremeEx(s[2],s[1],true),[1000,9999])}return cmpQ(1000,9999)},
 cmp5(){if(rnd(4)===0){const a=[r(10000,99999),r(10000,99999),r(10000,99999)];const s=a.slice().sort((x,y)=>x-y);return Q('أيّ الأعداد هو الأصغر؟ '+shuffle(a).join(' ، '),s[0],[s[1],s[2]],extremeEx(s[0],s[1],false),[10000,99999])}return cmpQ(10000,99999)},
 round(){const t=rnd(3),p=[10,100,1000][t],n=t===0?r(11,999):t===1?r(101,9999):r(1001,9999);const lo=Math.floor(n/p)*p,res=n-lo>=p/2?lo+p:lo;
  return Q('قرّب العدد '+n+' لأقرب '+['عشرة','مئة','ألف'][t]+':',res,[res===lo?lo+p:lo,n,res+p],'يقع '+n+' بين '+lo+' و'+(lo+p)+'. ننظر إلى رقم '+PLN[t]+': '+Math.floor(n/(p/10))%10+(res===lo?'، وهو أقلّ من 5، فنقرّب إلى ':'، وهو 5 أو أكثر، فنقرّب إلى ')+res+'.')},
 addNo(){let a,b;do{a=r(1000,8999);b=r(1000,8999)}while(digitsOf(a).some((d,i)=>d+digitsOf(b)[i]>9));return Q(a+' + '+b+' = ؟',a+b,[a+b+10,a+b-100,a+b+1],addEx(a,b))},
 addCarry(){let a,b;do{a=r(1000,7999);b=r(1000,1999)}while(!digitsOf(a).some((d,i)=>d+digitsOf(b)[i]>9)||a+b>9999);const s=a+b;
  const noCarry=+digitsOf(a).map((d,i)=>(d+digitsOf(b)[i])%10).reverse().join('');return Q(a+' + '+b+' = ؟',s,[noCarry,s+10,s-10],addEx(a,b))},
 subNo(){let a,b;do{a=r(2000,9999);b=r(1000,a-1)}while(digitsOf(a).some((d,i)=>d<(digitsOf(b)[i]||0)));return Q(a+' − '+b+' = ؟',a-b,[a-b+10,a-b-1,a-b+100],subEx(a,b))},
 subBorrow(){let a,b;do{a=r(2000,9999);b=r(1000,a-1)}while(!digitsOf(a).some((d,i)=>d<(digitsOf(b)[i]||0)));const s=a-b;
  const wrong=+digitsOf(a).map((d,i)=>Math.abs(d-(digitsOf(b)[i]||0))).reverse().join('');return Q(a+' − '+b+' = ؟',s,[wrong,s+10,s-10],subEx(a,b))} ,seg(){const k=r(2,9),t=rnd(2);return t?Q('كم طرفًا في '+KN(k,'قطعتين مستقيمتين','قطع مستقيمة')+'؟',2*k,[k,k+2,3*k],'لكلّ قطعة مستقيمة طرفان، فنعدّ بالقفز 2: '+hops(2,k)+'.'):Q('كم نقطة بداية في '+KN(k,'شعاعين','أشعّة')+'؟',k,[2*k,k+1,0],'لكلّ شعاع نقطة بداية واحدة، فعدد نقاط البداية يساوي عدد الأشعّة: '+k+'.')},
 ang(){const sh=[['المستطيل',4],['المربّع',4],['المثلّث',3]][rnd(3)],k=r(2,6);return rnd(2)?Q('كم زاوية في '+sh[0]+'؟',sh[1],[sh[1]+1,sh[1]-1,2],'لل'+sh[0].slice(2)+' '+sh[1]+' زوايا، بعدد أضلاعه ورؤوسه.'):Q('كم زاوية قائمة في '+KN(k,'مستطيلين','مستطيلات')+'؟',4*k,[3*k,k,4*k+4],'في كلّ مستطيل 4 زوايا قائمة، فنعدّ بالقفز 4: '+hops(4,k)+'.')},
 rect(){const a=r(5,20),b=r(2,a-1),t=rnd(3);if(t===0)return Q('مستطيل طوله '+a+' سم وعرضه '+b+' سم. كم طول الضلع المقابل للطول؟',a,[b,a+b,a-b],'كلّ ضلعين متقابلين في المستطيل متساويان، فالضلع المقابل للطول طوله '+a+' سم.');
  if(t===1){const s=r(2,15);return Q('مربّع طول ضلعه '+s+' سم. كم طول كل ضلع من أضلاعه الأخرى؟',s,[2*s,4*s,s+1],'أضلاع المربّع الأربعة متساوية، فكلّ ضلع طوله '+s+' سم.')}const k=r(2,8);return Q('كم رأسًا في '+KN(k,'مربّعين','مربّعات')+'؟',4*k,[3*k,2*k,4*k+1],'لكلّ مربّع 4 رؤوس، فنعدّ بالقفز 4: '+hops(4,k)+'.')},
 tri(){const k=r(2,9);return rnd(2)?Q('كم رأسًا في '+KN(k,'مثلّثين','مثلّثات')+'؟',3*k,[4*k,2*k,3*k+1],'لكلّ مثلّث 3 رؤوس، فنعدّ بالقفز 3: '+hops(3,k)+'.'):Q('كم ضلعًا في '+KN(k,'مثلّثين','مثلّثات')+'؟',3*k,[4*k,k+3,3*k-1],'لكلّ مثلّث 3 أضلاع، فنعدّ بالقفز 3: '+hops(3,k)+'.')},
 pict(){const v=[1,2,5,10][rnd(4)],n=r(2,8);return Q('في التمثيل بالصور: كلّ ● = '+v+'. عدد الرموز '+n+' ●. كم العدد كلّه؟',v*n,[n,v*n+v,v+n],v===1?'كلّ رمز يساوي 1، فالعدد يساوي عدد الرموز: '+n+'.':'كلّ رمز يساوي '+v+'، فنعدّ بالقفز '+v+' مع كلّ رمز: '+hops(v,n)+'.')},
 table(){const k=['التفّاح','البرتقال','الموز'],v=[r(5,30),r(5,30),r(5,30)],t=rnd(3);if(t===0)return Q('في الجدول: '+k.map((x,i)=>x+' '+v[i]).join('، ')+'. كم المجموع كلّه؟',v[0]+v[1]+v[2],[v[0]+v[1],v[0]+v[1]+v[2]+10,v[1]+v[2]],'نجمع الأعداد الثلاثة: '+v[0]+' + '+v[1]+' + '+v[2]+' = '+(v[0]+v[1]+v[2])+'.');
  const i=r(0,2),j=(i+1)%3;if(t===1)return Q('في الجدول: '+k.map((x,n)=>x+' '+v[n]).join('، ')+'. كم '+k[i]+' و'+k[j]+' معًا؟',v[i]+v[j],[Math.abs(v[i]-v[j]),v[i]+v[j]+1,v[i]+v[j]-10],'«معًا» تعني نجمع: '+v[i]+' + '+v[j]+' = '+(v[i]+v[j])+'.');
  const a=Math.max(v[i],v[j]),b=Math.min(v[i],v[j]);return Q('في الجدول: '+k[i]+' '+v[i]+'، '+k[j]+' '+v[j]+'. كم الفرق بينهما؟',a-b,[a+b,a-b+1,a-b+10],'الفرق = الأكبر − الأصغر: '+a+' − '+b+' = '+(a-b)+'.',[0,99])}};
// أسئلة ثابتة للهندسة والبيانات (من أنشطة الكتاب)
const QS={
 m1:[['أصغر عدد من أربعة أرقام:','١٠٠٠','٩٩٩','١٠٠'],['أكبر عدد من أربعة أرقام:','٩٩٩٩','٩٩٩','١٠٠٠٠'],['العدد ألفان وثلاثمئة وخمسة:','٢٣٠٥','٢٣٥٠','٢٠٣٥'],['عشر مئات تساوي:','ألفًا','مئة','عشرة آلاف']],
 m2:[['في العدد ٤٥٧٣ الرقم في منزلة المئات:','٥','٤','٧'],['قيمة الرقم ٤ في العدد ٤٥٧٣:','٤٠٠٠','٤٠٠','٤'],['٣٠٠٠ + ٢٠٠ + ٨٠ + ١ =','٣٢٨١','٣٨٢١','٣٠٢٨']],
 m3:[['نبدأ المقارنة بين عددين من أربعة أرقام من منزلة:','الآلاف','الآحاد','العشرات'],['العدد ٥٨٦٨ ◯ ٥٨٨٦، الإشارة:','<','>','='],['أكبر الأعداد: ٧٨٦٤ ، ٧٤٦٨ ، ٧٦٨٤','٧٨٦٤','٧٦٨٤','٧٤٦٨']],
 m4:[['إذا كان رقم الآحاد ٥ أو أكثر نقرّب العدد لأقرب عشرة:','إلى العشرة الأعلى','إلى العشرة الأدنى','لا نغيّره'],['تقريب ٦٨٨ لأقرب مئة:','٧٠٠','٦٠٠','٦٩٠'],['تقريب ١٥٨٧ لأقرب ألف:','٢٠٠٠','١٠٠٠','١٦٠٠']],
 m5:[['قطف مزارع ١٣٥ كغ زيتون في يوم و١٤٣ كغ في اليوم التالي. كم كغ قطف في اليومين؟ (ص ٢٧)','٢٧٨','٢٦٨','٢٨٨'],['نبدأ الجمع العموديّ من منزلة:','الآحاد','الآلاف','المئات']],
 m6:[['أنفق رجل ١٩٥ دينارًا وبقي معه ١٤٦ دينارًا. كم دينارًا كان معه؟ (ص ٣٤)','٣٤١','٢٤١','٣٣١'],['٥٨٦٨ + ٢١٤١ = ؟ (ص ٣٥)','٨٠٠٩','٧٩٩٩','٧٠٠٩']],
 m7:[['٧٨٦٤ − ٤٠٥٣ = ؟ (ص ٣٧)','٣٨١١','٣٨٢١','٣٧١١'],['نتحقّق من صحة الطرح بعملية:','الجمع','الطرح مرة أخرى','التقريب']],
 m8:[['قطع سالم ٦٨٨ مترًا وقطعت أمل ١٥٨٧ مترًا. كم مترًا قطعت أمل أكثر من سالم؟ (ص ٣٩)','٨٩٩','٩٠١','١١٠١'],['طول دجلة مع شط العرب ١٩٥١ كم، وطول شط العرب ١٩٠ كم. كم طول دجلة وحده؟ (ص ٤٠)','١٧٦١','١٨٦١','١٧٤١']],
 m9:[['أصغر عدد من خمسة أرقام:','١٠٠٠٠','٩٩٩٩','١٠٠٠'],['عشرة آلاف تساوي كم ألفًا؟','١٠','١٠٠','١']],
 m10:[['٤٠٠٠٠ + ٥٠٠٠ + ٣٠٠ + ٢٠ + ١ =','٤٥٣٢١','٤٠٥٣٢','٤٥٣٢٠'],['في العدد ٦٢٨٤٧ منزلة الرقم ٦:','عشرات الآلاف','الآلاف','المئات']],
 m11:[['٤٥٣٢١ ◯ ٤٥٢٣١، الإشارة:','>','<','='],['أصغر الأعداد: ٣٠٤٥٦ ، ٣٤٠٥٦ ، ٣٠٥٤٦','٣٠٤٥٦','٣٠٥٤٦','٣٤٠٥٦']],
 m12:[['شكل له طرفان:','القطعة المستقيمة','الشعاع','المستقيم'],['ينتج الشعاع من مدّ القطعة المستقيمة من:','أحد طرفيها','طرفيها معًا','وسطها'],['ينتج المستقيم من مدّ القطعة المستقيمة من:','طرفيها','أحد طرفيها','لا نمدّها'],['حافّة المسطرة مثال على:','قطعة مستقيمة','مستقيم','زاوية'],['شعاع الضوء من المصباح مثال على:','الشعاع','القطعة المستقيمة','المثلّث'],['القطعة المستقيمة أب هي نفسها:','ب أ','أ ج','ب ج'],['كم نقطة بداية للشعاع؟','واحدة','اثنتان','لا نقطة له'],['أيّ الأشكال لا بداية له ولا نهاية؟','المستقيم','الشعاع','القطعة المستقيمة'],['كم طرفًا للقطعة المستقيمة؟','٢','١','٠'],['أيّها يمكن قياس طوله بالمسطرة؟','القطعة المستقيمة','المستقيم','الشعاع']],
 m13:[['نقطة التقاء ضلعي الزاوية تسمّى:','الرأس','الضلع','الشعاع'],['زاوية الكتاب زاوية:','قائمة','حادّة','منفرجة'],['الزاوية الأصغر من القائمة:','حادّة','منفرجة','مستقيمة'],['الزاوية الأكبر من القائمة:','منفرجة','حادّة','قائمة'],['للزاوية ضلعان هما:','شعاعان','مستقيمان','مثلّثان'],['عقربا الساعة عند الساعة الثالثة يصنعان زاوية:','قائمة','حادّة','منفرجة'],['تتكوّن الزاوية من شعاعين لهما:','نقطة البداية نفسها','طول واحد فقط','نهايتان'],['زاوية حافّتي السبّورة المتجاورتين:','قائمة','حادّة','منفرجة'],['زاوية أصغر من زاوية الكتاب:','حادّة','منفرجة','قائمة'],['عقربا الساعة عند الساعة الواحدة يصنعان زاوية:','حادّة','قائمة','منفرجة']],
 m14:[['عدد رؤوس المستطيل:','٤','٣','٥'],['زوايا المستطيل كلّها:','قائمة','حادّة','منفرجة'],['في المستطيل كلّ ضلعين متقابلين:','متساويان','مختلفان','متقاطعان'],['شكل أضلاعه الأربعة متساوية وزواياه قائمة:','المربّع','المستطيل','المثلّث'],['مستطيل طول أحد ضلعيه ٧ وحدات. طول الضلع المقابل له:','٧ وحدات','٣ وحدات','١٤ وحدة'],['عدد أضلاع المربّع:','٤','٣','٦'],['عدد زوايا المربّع القائمة:','٤','٢','٣'],['مربّع طول ضلعه ٥ سم. طول كلّ ضلع من أضلاعه الأخرى:','٥ سم','١٠ سم','٢٠ سم'],['عدد أضلاع المستطيل:','٤','٣','٥'],['مستطيل طوله ٨ سم وعرضه ٣ سم. طول الضلع المقابل للعرض:','٣ سم','٨ سم','١١ سم']],
 m15:[['عدد رؤوس المثلّث:','٣','٤','٢'],['عدد زوايا المثلّث:','٣','٤','٦'],['شكل له ٣ أضلاع:','المثلّث','المربّع','المستطيل'],['يتكوّن المثلّث من:','٣ قطع مستقيمة','٤ قطع مستقيمة','شعاعين فقط'],['أيّ الأشكال ليس له زاوية قائمة دائمًا؟','المثلّث','المربّع','المستطيل'],['عدد أضلاع المثلّث:','٣','٤','٢'],['مثلّث وشكل رباعيّ. مجموع رؤوسهما:','٧','٦','٨'],['عدد أضلاع ٣ مثلّثات منفصلة:','٩','٦','١٢'],['للمثلّث زوايا عددها يساوي عدد:','أضلاعه','أضلاع المربّع','رؤوس المستطيل']],
 m16:[['في التمثيل بالصور: كلّ ● = حبّة. التفّاح ● ● ● ● . كم حبّة تفّاح؟','٤','٣','٥'],['شربت منى ٣ أكواب حليب وشرب عوني ٢. كم كوبًا شربا معًا؟','٥','٦','١'],['اشترى صيّاد ٩ كغ سردين و١٢ كغ بوري. أيّهما أكثر؟','البوري','السردين','متساويان'],['● ● ● للفراولة و ● ● ● ● ● للتفّاح. الفرق بينهما:','٢','٣','٨'],['التمثيل بالصور يساعدنا على:','مقارنة الأعداد بسرعة','الرسم فقط','حفظ الأسماء'],['كلّ ● = حبّة. الإجّاص ● ● ● ● . كم حبّة إجّاص؟','٤','٣','٨'],['تفّاح ٤ وإجّاص ٤ وفراولة ٣. أقلّ فاكهة:','الفراولة','التفّاح','الإجّاص'],['تفّاح ٤ وإجّاص ٤. أيّهما أكثر؟','متساويان','التفّاح','الإجّاص'],['كلّ ● = حبّة. ● ● ● ● ● ● كم حبّة؟','٦','٥','٧']],
 m17:[['في الجدول: بصريّة ٨، سمعيّة ١١، متعدّدة ٢٥. أكبر عدد:','متعدّدة','سمعيّة','بصريّة'],['مجموع مدارس البصريّة والسمعيّة:','١٩','١٨','٣٣'],['الجدول يتكوّن من:','صفوف وأعمدة','دوائر','أسهم فقط'],['الفرق بين ٢٥ و١١:','١٤','١٦','٣٦'],['نضع في الجدول عنوانًا لكلّ:','عمود','صورة','رقم'],['في الجدول: بصريّة ٨، سمعيّة ١١، متعدّدة ٢٥. أقلّ عدد:','بصريّة','سمعيّة','متعدّدة'],['مجموع المدارس كلّها (٨ و١١ و٢٥):','٤٤','٤٣','٣٦'],['الفرق بين السمعيّة ١١ والبصريّة ٨:','٣','٤','١٩'],['مجموع السمعيّة ١١ والمتعدّدة ٢٥:','٣٦','٣٥','١٤']]};
G.units.forEach(u=>u.les.forEach(l=>{if(QS[l.id])l.qs=QS[l.id].map(x=>({q:x[0],o:x.slice(1),a:0}))}));
const GK={m12:'seg',m13:'ang',m14:'rect',m15:'tri',m16:'pict',m17:'table'};G.units.forEach(u=>u.les.forEach(l=>{if(!l.gen&&GK[l.id])l.gen=GK[l.id]}));
// ———— المختبر ————
const BLOCK_PLACES=[['tt','عشرة آلاف','عشرات الآلاف',10000],['th','ألف','الآلاف',1000],['h','مئة','المئات',100],['t','عشرة','العشرات',10],['o','واحد','الآحاد',1]];
function blockPiece(type){
 let shape='';
 if(type==='tt')for(let row=0;row<2;row++)for(let col=0;col<5;col++){const x=3+col*9,y=9+row*17;shape+='<path d="M'+x+' '+(y+2)+'L'+(x+3.5)+' '+y+'L'+(x+7)+' '+(y+2)+'V'+(y+9)+'L'+(x+3.5)+' '+(y+11)+'L'+x+' '+(y+9)+'Z" fill="#a5c7dc" stroke="#39574c" stroke-width=".7"/><path d="M'+x+' '+(y+2)+'L'+(x+3.5)+' '+(y+4)+'L'+(x+7)+' '+(y+2)+'M'+(x+3.5)+' '+(y+4)+'V'+(y+11)+'" fill="none" stroke="#39574c" stroke-width=".5"/>'}
 if(type==='th')shape='<path d="M5 14L24 4L43 14V35L24 45L5 35Z" fill="#a5c7dc" stroke="#39574c" stroke-width="2"/><path d="M5 14L24 24L43 14M24 24V45" fill="none" stroke="#39574c" stroke-width="2"/>';
 if(type==='h'){shape='<rect x="5" y="5" width="38" height="38" fill="#e8c98d" stroke="#39574c" stroke-width="2"/>';for(let i=1;i<10;i++)shape+='<path d="M'+(5+i*3.8)+' 5V43M5 '+(5+i*3.8)+'H43" stroke="#ac8b52" stroke-width=".5"/>'}
 if(type==='t')for(let i=0;i<10;i++)shape+='<rect x="18" y="'+(3+i*4.2)+'" width="12" height="4.2" fill="#aec58a" stroke="#39574c" stroke-width=".7"/>';
 if(type==='o')shape='<rect x="16" y="16" width="16" height="16" rx="2" fill="#b69bc4" stroke="#39574c" stroke-width="2"/>';
 return '<svg class="g3-block-piece" viewBox="0 0 48 48" aria-hidden="true" focusable="false">'+shape+'</svg>';
}
function blocksLab(digits){const places=BLOCK_PLACES.slice(digits===5?0:1),max=digits===5?99999:9999,min=digits===5?10000:1000;
 return {t:digits===5?'أبني عددًا من خمسة أرقام':'أبني العدد بالقطع',d:digits===5?'أضيف عشرات الآلاف والآلاف والمئات والعشرات والآحاد، وأرى قيمة كل منزلة.':'أضيف آلافًا ومئات وعشرات وآحادًا وأرى العدد.',ic:'puzzle',
  html:()=>'<style>.g3-block-places{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;margin:16px 0}.g3-block-place{min-width:0;padding:10px;border:1px solid var(--line);border-radius:16px;background:var(--bg);text-align:center}.g3-block-place b,.g3-block-place small,.g3-block-place strong{display:block}.g3-block-place small{font-size:14px;margin:6px 0}.g3-block-place strong{font-size:16px}.g3-block-pieces{display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:3px;min-height:52px;margin:8px 0}.g3-block-piece{width:34px;height:34px;flex:none}</style><p class="mut">كل زر يضيف قطعة واحدة إلى منزلتها. أستعمل حتى تسع قطع في كل منزلة.</p><div class="ctl">'+places.map(x=>'<button class="chip big" data-add="'+x[3]+'" aria-label="أضف قطعة '+x[1]+'، قيمتها '+ar(x[3])+'">+ '+x[1]+'</button>').join('')+'</div><div class="g3-block-places" id="bst"></div><div class="readout" style="text-align:center;font-size:30px" id="bn" aria-live="polite">'+ar(0)+'</div><div class="mut small" id="bx"></div><div class="ctl"><button class="btn alt" id="bclr">امسح</button><button class="btn" id="bgoal">تحدٍّ: ابنِ عددًا</button></div><div class="readout" id="bmsg" aria-live="polite" hidden></div>',
  init(){let n=0,goal=0;const draw=()=>{const counts=places.map(x=>Math.floor(n/x[3])%10);
   A.$('#bst').innerHTML=places.map((x,i)=>'<section class="g3-block-place"><b>'+x[2]+'</b><small>قيمة القطعة: '+ar(x[3])+'</small><div class="g3-block-pieces" role="img" aria-label="'+x[2]+'، عدد القطع: '+ar(counts[i])+'">'+(counts[i]?blockPiece(x[0]).repeat(counts[i]):'<span class="mut">لا قطع</span>')+'</div><strong>عدد القطع: '+ar(counts[i])+'</strong></section>').join('');
   A.$('#bn').textContent=ar(n);A.$('#bx').textContent=places.map((x,i)=>x[2]+': '+ar(counts[i])).join('، ');
   const message=A.$('#bmsg');message.hidden=!goal;if(goal){if(n===goal){message.textContent='أحسنت! بنيت العدد '+ar(goal)+'.';A.addXP(10);goal=0}else message.textContent='ابنِ العدد '+ar(goal)}};
   A.$$('[data-add]').forEach(button=>button.onclick=()=>{const value=+button.dataset.add;if(n+value>max){A.toast('أقصى عدد في هذا النشاط هو '+ar(max)+'.');return}if(Math.floor(n/value)%10===9){A.toast('عشر قطع من هذه المنزلة تساوي قطعة واحدة من المنزلة التالية.');return}n+=value;draw()});
   A.$('#bclr').onclick=()=>{n=0;draw()};A.$('#bgoal').onclick=()=>{goal=r(min,max);n=0;draw()};draw()}
 };
}
const LAB={
 blocks:blocksLab(4),
 blocks5:blocksLab(5),
 compare:{t:'من الأكبر؟',d:'أختار الإشارة المناسبة بين عددين.',ic:'compass',html:(mode)=>'<div class="ctl" role="group" aria-label="مجال الأعداد">'+[['4','أربعة أرقام'],['5','خمسة أرقام']].map(([v,t])=>'<button class="chip'+(v===(mode==='5'?'5':'4')?' on':'')+'" data-compare-digits="'+v+'" aria-pressed="'+(v===(mode==='5'?'5':'4'))+'">'+t+'</button>').join('')+'</div><p class="mut" id="crange"></p><div class="readout" style="text-align:center;font-size:30px"><span id="ca"></span> ◯ <span id="cb"></span></div><div class="ctl">'+['>','<','='].map(s=>'<button class="chip big ltr" data-s="'+s+'">'+s+'</button>').join('')+'</div><div class="readout" id="cm" hidden></div><button class="btn alt" id="cn">عددان جديدان</button>',
  init(mode){let a,b,timer,digits=mode==='5'?5:4;A.stopSim=()=>clearTimeout(timer);const nw=()=>{const lo=digits===5?10000:1000,hi=digits===5?99999:9999;[a,b]=comparison(lo,hi);A.$('#ca').textContent=ar(a);A.$('#cb').textContent=ar(b);A.$('#crange').textContent='أقارن أعدادًا من '+(digits===5?'خمسة':'أربعة')+' أرقام، من '+ar(lo)+' إلى '+ar(hi)+'.';A.$('#cm').hidden=true};
   A.$$('[data-compare-digits]').forEach(x=>x.onclick=()=>{digits=+x.dataset.compareDigits;A.$$('[data-compare-digits]').forEach(b=>{b.classList.toggle('on',b===x);b.setAttribute('aria-pressed',String(b===x))});nw()});
   A.$$('[data-s]').forEach(x=>x.onclick=()=>{const s=a>b?'>':a<b?'<':'=';const m=A.$('#cm');m.hidden=false;if(x.dataset.s===s){m.textContent='صحيح!';A.addXP(5);clearTimeout(timer);timer=setTimeout(nw,800)}else m.textContent='قارن من المنزلة الكبرى أوّلًا.'});A.$('#cn').onclick=nw;nw()}},
 round:{t:'خطّ الأعداد والتقريب',d:'أحرّك العدد وأرى إلى أيّ عشرة أو مئة هو أقرب.',ic:'compass',html:()=>'<div class="ctl"><button class="chip on" data-p="10">لأقرب عشرة</button><button class="chip" data-p="100">لأقرب مئة</button><button class="chip" data-p="1000">لأقرب ألف</button></div><input type="range" id="rr" min="0" max="100" value="37" aria-label="العدد"><svg id="rsv" viewBox="0 0 340 70" width="100%" height="70"></svg><div class="readout" id="rt" style="text-align:center;font-size:24px"></div>',
  init(){let p=10;const base=()=>p===10?40:p===100?300:4000;const draw=()=>{const v=+A.$('#rr').value,lo=base(),n=lo+Math.round(v/100*p),res=n-lo>=p/2?lo+p:lo,x=20+300*(n-lo)/p;
    A.$('#rsv').innerHTML='<line x1="20" y1="35" x2="320" y2="35" stroke="#888" stroke-width="3"/><text x="20" y="65" text-anchor="middle" font-size="16">'+ar(lo)+'</text><text x="320" y="65" text-anchor="middle" font-size="16">'+ar(lo+p)+'</text><line x1="170" y1="25" x2="170" y2="45" stroke="#aaa" stroke-width="2"/><circle cx="'+x+'" cy="35" r="10" fill="#c98a2e"/><text x="'+x+'" y="18" text-anchor="middle" font-size="16" font-weight="800">'+ar(n)+'</text>';
    A.$('#rt').textContent=ar(n)+' ≈ '+ar(res)};A.$('#rr').oninput=draw;A.$$('[data-p]').forEach(b=>b.onclick=()=>{p=+b.dataset.p;A.$$('[data-p]').forEach(x=>x.classList.toggle('on',x===b));draw()});draw()}},
 column:{t:'الجمع والطرح العموديّ',d:'أحلّ خطوة خطوة من الآحاد إلى الآلاف.',ic:'quill',html:()=>'<div class="ctl"><button class="chip on" data-op="+">جمع</button><button class="chip" data-op="−">طرح</button></div><table class="ltr" style="margin:auto;font-size:30px;border-collapse:collapse" id="ct"></table><p class="mut" id="chint"></p><div class="ctl" id="cdig"></div><button class="btn alt" id="cnew">مسألة جديدة</button>',
  init(){let op='+',a,b,res,col,carry;const nw=()=>{if(op==='+'){a=r(1000,7999);b=r(1000,9999-a)}else{a=r(3000,9999);b=r(1000,a-1)}res=op==='+'?a+b:a-b;col=0;draw()};
   const draw=()=>{const rs=String(res).padStart(4,' ');A.$('#ct').innerHTML='<tr><td></td>'+String(a).split('').map(d=>'<td style="padding:2px 10px">'+ar(d)+'</td>').join('')+'</tr><tr><td>'+op+'</td>'+String(b).padStart(4,' ').split('').map(d=>'<td style="padding:2px 10px">'+ar(d.trim())+'</td>').join('')+'</tr><tr style="border-top:3px solid currentColor"><td></td>'+rs.split('').map((d,i)=>'<td style="padding:2px 10px;color:var(--pri)">'+(3-i<col?ar(d.trim()):'?')+'</td>').join('')+'</tr>';
    A.$('#chint').textContent=col<4?'ما رقم '+['الآحاد','العشرات','المئات','الآلاف'][col]+' في الناتج؟':'أحسنت! الناتج '+ar(res);A.$('#cdig').innerHTML=col<4?[0,1,2,3,4,5,6,7,8,9].map(d=>'<button class="chip big" data-d="'+d+'">'+ar(d)+'</button>').join(''):'';
    A.$$('[data-d]').forEach(x=>x.onclick=()=>{const want=Math.floor(res/Math.pow(10,col))%10;if(+x.dataset.d===want){col++;if(col===4)A.addXP(10);draw()}else{x.classList.add('bad');A.toast(op==='+'?'تذكّر الحمل من المنزلة السابقة.':'هل تحتاج إلى استلاف؟')}})};
   A.$$('[data-op]').forEach(x=>x.onclick=()=>{op=x.dataset.op;A.$$('[data-op]').forEach(y=>y.classList.toggle('on',y===x));nw()});A.$('#cnew').onclick=nw;nw()}},
 lines:{t:'قطعة أم شعاع أم مستقيم؟',d:'أمدّ القطعة المستقيمة من طرف أو من طرفين.',ic:'arrow',html:()=>'<svg id="lsv" viewBox="0 0 320 70" width="100%" height="70"></svg><div class="ctl"><button class="chip big" data-e="r">أمدّ من اليمين</button><button class="chip big" data-e="l">أمدّ من اليسار</button><button class="chip" data-e="0">ابدأ من جديد</button></div><div class="readout" id="lt" style="text-align:center;font-size:24px"></div>',
  init(){let L=0,Rr=0;const draw=()=>{A.$('#lsv').innerHTML='<line x1="'+(L?15:90)+'" y1="35" x2="'+(Rr?305:230)+'" y2="35" stroke="#2f7fb5" stroke-width="5"/>'+(L?'<path d="M15 25L0 35l15 10z" fill="#2f7fb5"/>':'<circle cx="90" cy="35" r="7" fill="#c98a2e"/>')+(Rr?'<path d="M305 25l15 10-15 10z" fill="#2f7fb5"/>':'<circle cx="230" cy="35" r="7" fill="#c98a2e"/>');A.$('#lt').textContent=L&&Rr?'مستقيم: لا بداية ولا نهاية':L||Rr?'شعاع: له نقطة بداية واحدة':'قطعة مستقيمة: لها طرفان'};
   A.$$('[data-e]').forEach(b=>b.onclick=()=>{const e=b.dataset.e;if(e==='0'){L=0;Rr=0}else if(e==='l')L=1;else Rr=1;draw()});draw()}},
 angle:{t:'أصنع زاوية',d:'أحرّك الضلع وأرى نوع الزاوية.',ic:'compass',html:()=>'<svg id="asv" viewBox="0 0 360 200" width="100%" height="180"></svg><input type="range" id="ang" min="10" max="170" value="60" aria-label="فتحة الزاوية"><div class="readout" id="at" style="text-align:center;font-size:24px"></div>',
  init(){const draw=()=>{const d=+A.$('#ang').value,rad=d*Math.PI/180,x=180+150*Math.cos(rad),y=175-150*Math.sin(rad);
    A.$('#asv').innerHTML='<path d="M180 175H330" stroke="#647b43" stroke-width="5"/><path d="M180 175L'+x.toFixed(1)+' '+y.toFixed(1)+'" stroke="#2f7fb5" stroke-width="5"/>'+(d===90?'<path d="M180 150h25v25" fill="none" stroke="#c98a2e" stroke-width="3"/>':'')+'<circle cx="180" cy="175" r="7" fill="#c98a2e"/>';
    A.$('#at').textContent=d===90?'زاوية قائمة':d<90?'زاوية حادّة':'زاوية منفرجة'};A.$('#ang').oninput=draw;draw()}}};
window.G3X={gen:GEN,labs:LAB};
})();
