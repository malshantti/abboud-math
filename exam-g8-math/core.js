/* امتحان الرياضيات للصف الثامن: دوال صافية (بلا DOM ولا تخزين) تُختبر في tests/g8-math-exam.cjs.
   1) عرض الرياضيات (كسور وجذور وأسس) بـ HTML/CSS  2) توحيد ما يكتبه الطالب  3) تصحيح كل نوع جواب  4) الدرجات. */
(function(root){
'use strict';
var AR=/[\u0621-\u064A]/;
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
/* ---------- عرض الرياضيات ---------- */
function close(s,i){var d=0;for(var k=i;k<s.length;k++){if(s[k]==='{')d++;else if(s[k]==='}'){d--;if(!d)return k}}return s.length-1}
function splitBar(s){var d=0;for(var k=0;k<s.length;k++){var c=s[k];if(c==='{')d++;else if(c==='}')d--;else if(c==='|'&&!d)return[s.slice(0,k),s.slice(k+1)]}return null}
function body(s,i){ // جسم الجذر أو الأس بعد الرمز: {..} أو أرقام أو حرف واحد
 if(s[i]==='{'){var e=close(s,i);return{t:s.slice(i+1,e),n:e+1}}
 var m=/^[0-9.]+/.exec(s.slice(i));if(m)return{t:m[0],n:i+m[0].length};return{t:s[i]||'',n:i+1}}
function math(s){var o='',i=0;
 while(i<s.length){var c=s[i];
  if(c==='{'){var e=close(s,i),inner=s.slice(i+1,e),b=splitBar(inner);
   o+=b?'<span class="fr"><span class="fn">'+math(b[0])+'</span><span class="fd">'+math(b[1])+'</span></span>':math(inner);i=e+1}
  else if(c==='√'||c==='∛'){var r=body(s,i+1);o+='<span class="rt'+(r.t.indexOf('|')>-1?' tall':'')+'">'+(c==='∛'?'<sup class="ix">3</sup>':'')+'<span class="rs">√</span><span class="rb">'+math(r.t)+'</span></span>';i=r.n}
  else if(c==='^'){var p=body(s,i+1);o+='<sup>'+math(p.t)+'</sup>';i=p.n}
  else if(AR.test(c)){var j=i;while(j<s.length&&AR.test(s[j]))j++;o+='<i class="v">'+esc(s.slice(i,j))+'</i>';i=j}
  else{o+=esc(c);i++}}
 return o}
/* نص عادي مع مقاطع رياضية بين $ $ */
function html(s){return String(s).split('$').map(function(seg,k){return k%2?'<span class="mx" dir="ltr">'+math(seg)+'</span>':esc(seg)}).join('')}
var SUP={0:'⁰',1:'¹',2:'²',3:'³',4:'⁴',5:'⁵',6:'⁶',7:'⁷',8:'⁸',9:'⁹'};
function plainMath(s){var o='',i=0;
 while(i<s.length){var c=s[i];
  if(c==='{'){var e=close(s,i),inner=s.slice(i+1,e),b=splitBar(inner);
   if(b){var n=plainMath(b[0]),d=plainMath(b[1]);o+=(/^[\d−-]+$/.test(n)?n:'('+n+')')+'/'+(/^\d+$/.test(d)?d:'('+d+')')}else o+=plainMath(inner);i=e+1}
  else if(c==='√'||c==='∛'){var r=body(s,i+1),t=plainMath(r.t);o+=c+(/^[\w\u0621-\u064A.]+$/.test(t)?t:'('+t+')');i=r.n}
  else if(c==='^'){var p=body(s,i+1),t2=plainMath(p.t);o+=/^\d+$/.test(t2)?t2.replace(/\d/g,function(d){return SUP[d]}):'^'+t2;i=p.n}
  else{o+=c;i++}}
 return o}
function text(s){return String(s).split('$').map(function(seg,k){return k%2?plainMath(seg):seg}).join('')}
/* ---------- توحيد جواب الطالب ---------- */
var IND='٠١٢٣٤٥٦٧٨٩',IND2='۰۱۲۳۴۵۶۷۸۹',SUPD='⁰¹²³⁴⁵⁶⁷⁸⁹';
function norm(raw){var s=String(raw==null?'':raw);
 s=s.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u0640\uFEFF]/g,'');
 s=s.replace(/[٠-٩]/g,function(d){return IND.indexOf(d)}).replace(/[۰-۹]/g,function(d){return IND2.indexOf(d)});
 s=s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,function(d){return '^'+SUPD.indexOf(d)});
 s=s.replace(/\s+/g,'').replace(/[\u00A0\u202F]/g,'');
 s=s.replace(/[−–—‐‑‒﹣－]/g,'-').replace(/＋/g,'+');
 s=s.replace(/[٫،,]/g,'.').replace(/[÷∕⁄／]/g,'/').replace(/[×·⋅∙]/g,'*').replace(/\*\*/g,'^');
 s=s.replace(/[\uFEB1-\uFEB4]/g,'س').replace(/[xX]/g,'س');
 s=s.replace(/sqrt/gi,'√').replace(/√[\(\[\{](\d+)[\)\]\}]/g,'√$1');
 s=s.replace(/^=+/,'');
 return s}
function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){var t=a%b;a=b;b=t}return a}
/* يحوّل نصًّا مُوحَّدًا إلى {n,d,frac} أو null (عدد صحيح، عشري، أو كسر عادي) */
function parseRational(s){s=s.replace(/^\((.*)\)$/,'$1');var m;
 if((m=/^([+-]?)(\d+)\/(\d+)$/.exec(s))){var n=+m[2],d=+m[3];if(!d)return null;return{n:(m[1]==='-'?-1:1)*n,d:d,frac:true}}
 if((m=/^([+-]?)(\d*)(?:\.(\d*))?$/.exec(s))&&(m[2]||m[3])){var f=m[3]||'',den=Math.pow(10,f.length),num=+((m[2]||'0')+f);return{n:(m[1]==='-'?-1:1)*num,d:den,frac:false,dec:!!f}}
 return null}
/* جدول الأسس: {درجة: معامل} من نص مثل 3س^2-2س+1 ؛ null إذا لم يكن مقدارًا بمتغير س */
function parsePoly(s){s=s.replace(/^\((.*)\)$/,'$1');if(!s)return null;var out={},re=/([+-]?)([^+-]+)/g,m,used='';
 while((m=re.exec(s))){var sign=m[1]==='-'?-1:1,b=m[2],t=/^(\d+(?:\.\d+)?)?\*?(س)?(?:\^?(\d+))?$/.exec(b);if(!t)return null;used+=m[0];
  if(t[1]===undefined&&!t[2])return null;
  if(t[3]!==undefined&&!t[2])return null;
  var c=t[1]===undefined?1:parseFloat(t[1]),deg=t[2]?(t[3]===undefined?1:+t[3]):0;
  out[deg]=(out[deg]||0)+sign*c}
 if(used!==s)return null;
 for(var k in out)if(Math.abs(out[k])<1e-12)delete out[k];
 return out}
function samePoly(a,b){var ka=Object.keys(a),kb=Object.keys(b);if(ka.length!==kb.length)return false;
 for(var i=0;i<ka.length;i++){var y=b[ka[i]];if(y===undefined||!(Math.abs(y-a[ka[i]])<=1e-9))return false}return true}
/* يصحّح جواب سؤال قصير: يعيد {ok, why} حيث why مفتاح اختياري يشرح سبب الرفض: empty|form|simplify|wrong */
function gradeShort(key,raw){var s=norm(raw);
 if(!s)return{ok:false,why:'empty'};
 if(key.unit){s=s.replace(new RegExp('(?:'+key.unit+'|دنانير|ديناراً|دينارًا|دينارا)$'),'')}
 var k=key.kind,r;
 if(k==='frac'){r=parseRational(s);if(!r)return{ok:false,why:'form'};
  if(r.n*key.den!==key.num*r.d)return{ok:false,why:'wrong'};
  if(r.frac){if(r.n<0||gcd(r.n,r.d)!==1)return{ok:false,why:'simplify'};return{ok:true}}
  return key.decimal?{ok:true}:{ok:false,why:'form'}}
 if(k==='num'){r=parseRational(s);if(!r)return{ok:false,why:'form'};return r.n===key.v*r.d?{ok:true}:{ok:false,why:'wrong'}}
 if(k==='root'){var m=/^\+?(?:(\d+)\*?√(\d+)|√(\d+)\*(\d+)|√(\d+))$/.exec(s);if(!m)return{ok:false,why:'form'};
  var c=m[1]!==undefined?+m[1]:m[4]!==undefined?+m[4]:1,rad=+(m[2]||m[3]||m[5]);
  return c===key.c&&rad===key.r?{ok:true}:{ok:false,why:'wrong'}}
 if(k==='poly'){var p=parsePoly(s);if(!p)return{ok:false,why:'form'};return samePoly(p,key.terms)?{ok:true}:{ok:false,why:'wrong'}}
 return{ok:false,why:'form'}}
/* معاينة ما يكتبه الطالب بصيغة العرض الرياضي */
function previewMarkup(raw){var s=norm(raw);if(!s)return '';
 s=s.replace(/(\d+)\/(\d+)/g,'{$1|$2}').replace(/√(\d+)/g,'√{$1}').replace(/\^(\d+)/g,'^{$1}');
 return '$'+s.replace(/\*/g,'×').replace(/-/g,'−')+'$'}
/* ---------- تصحيح السؤال وجمع الدرجات ---------- */
function gradeOne(q,ans,opts){ // ans: فهرس البديل المعروض (mcq) أو true/false أو نص؛ opts: ترتيب الخلط الذي رآه الطالب
 if(ans===undefined||ans===null||ans==='')return{answered:false,ok:false,marks:0};
 if(q.type==='mcq'){var orig=opts?opts[ans]:ans;var ok=orig===q.a;return{answered:true,ok:ok,marks:ok?q.marks:0}}
 if(q.type==='tf'){var ok2=ans===q.a;return{answered:true,ok:ok2,marks:ok2?q.marks:0}}
 var g=gradeShort(q.key,ans);return{answered:!!norm(ans),ok:g.ok,why:g.why,marks:g.ok?q.marks:0}}
function score(questions,answers,orders){var tot=0,max=0,units={},lessons={},res=[];
 questions.forEach(function(q){var g=gradeOne(q,answers[q.n],orders&&orders[q.n]);res.push(g);tot+=g.marks;max+=q.marks;
  var u=units[q.unit]||(units[q.unit]={got:0,max:0,wrong:0,blank:0});u.got+=g.marks;u.max+=q.marks;if(!g.ok){if(g.answered)u.wrong++;else u.blank++}
  var l=lessons[q.lesson]||(lessons[q.lesson]={got:0,max:0});l.got+=g.marks;l.max+=q.marks});
 return{total:tot,max:max,pct:max?Math.round(100*tot/max):0,units:units,lessons:lessons,results:res}}
function shuffle(n,rnd){var a=[],i,j,t;for(i=0;i<n;i++)a.push(i);rnd=rnd||Math.random;for(i=n-1;i>0;i--){j=Math.floor(rnd()*(i+1));t=a[i];a[i]=a[j];a[j]=t}return a}
var X={html:html,text:text,math:math,norm:norm,parseRational:parseRational,parsePoly:parsePoly,gradeShort:gradeShort,gradeOne:gradeOne,score:score,shuffle:shuffle,previewMarkup:previewMarkup};
if(typeof module==='object'&&module.exports)module.exports=X;else root.G8Core=X;
})(typeof window!=='undefined'?window:this);
