/* «فحص زيتون للقراءة»: دوال تقييم صافية (بلا DOM ولا تخزين) تُختبر في tests/mostawa.cjs.
   النظرة البسيطة للقراءة (Gough & Tunmer 1986): الفهم = الفكّ × فهم اللغة. سلّم المستويات من TaRL. */
(function(root){
'use strict';
/* حدود قابلة للتعديل */
var STRONG=0.7,WEAK=0.5,PASS=0.7;
var W_A2=0.5,W_A3=1,W_A4=1;            // وزن المقاطع أقل في الفكّ
var STOP_RUN=3,STOP_FIRST=4;           // قاعدة التوقف (مثل EGRA)
var PASSAGE_LOW=0.5,PASSAGE_HIGH=0.8;  // اختيار نص القراءة الجهرية
var RETEST_DAYS=28;
/* answers: مصفوفة true/false بترتيب الإجابة. يتوقف القسم بعد 3 أخطاء متتالية أو صفر صحيح في أول 4. */
function shouldStop(answers){var n=answers.length;if(n>=STOP_RUN){var run=true;for(var i=n-STOP_RUN;i<n;i++)if(answers[i])run=false;if(run)return true;}
 if(n>=STOP_FIRST){for(var j=0;j<STOP_FIRST;j++)if(answers[j])return false;return true;}return false;}
/* نسبة القسم من عدد بنوده الكلي: البنود التي لم تُعرض بسبب التوقف تُحسب غير صحيحة. */
function ratio(answers,total){if(!total)return 0;var c=0;for(var i=0;i<answers.length;i++)if(answers[i])c++;return Math.min(1,c/total);}
/* s = {A1,A2,A3,A4,A5} نسب بين 0 و1؛ A4 المتخطّى يُعطى 0. */
function decoding(s){var w=W_A2+W_A3+W_A4;return ((s.A2||0)*W_A2+(s.A3||0)*W_A3+(s.A4||0)*W_A4)/w;}
function comprehension(s){return s.A5||0;}
function skipA4(s){return (s.A1||0)<WEAK&&(s.A2||0)<WEAK;}
/* البصمة */
function profile(dec,comp){var dS=dec>=STRONG,dW=dec<WEAK,cS=comp>=STRONG,cW=comp<WEAK;
 if(dS&&cS)return {key:'fluent'};
 if(dW&&cS)return {key:'decode'};
 if(dS&&cW)return {key:'comp'};
 if(dW&&cW)return {key:'foundation'};
 return {key:'growing',weakest:dec<=comp?'dec':'comp'};}
/* اختيار نص الجزء B: 0 للأول، 1 للثاني، 2 للثالث */
function passageIndex(dec){return dec<PASSAGE_LOW?0:dec<=PASSAGE_HIGH?1:2;}
/* كلمة صحيحة بالدقيقة: (الكلمات التي وصلها − الأخطاء) ÷ الزمن بالدقائق. */
function wcpm(reached,errors,seconds){reached=+reached||0;errors=+errors||0;seconds=+seconds||0;if(reached<=0||seconds<=0)return 0;
 var c=Math.max(0,reached-Math.min(errors,reached));return Math.round(c/(seconds/60));}
/* زمن الحساب (قاعدة EGRA): الزمن الفعلي فقط إذا وصل الطفل إلى آخر كلمة في النص قبل نهاية الدقيقة.
   إن توقّف الطفل أو ضغط الأهل «انتهى» قبل آخر النص، نحسب على الدقيقة كاملة حتى لا تتضخّم السرعة. */
function readSeconds(reached,len,seconds){reached=+reached||0;len=+len||0;seconds=+seconds||0;
 if(len>0&&reached>=len&&seconds>0)return Math.min(60,seconds);return 60;}
/* دقة القراءة الجهرية من طول النص */
function passageScore(reached,errors,len){if(!len||reached<=0)return 0;return Math.max(0,reached-Math.min(errors,reached))/len;}
/* مستوى TaRL = أعلى درجة نجح فيها (≥70%): 0 لم يبدأ، 1 حروف، 2 مقاطع، 3 كلمات، 4 فقرة، 5 قصة.
   r = {A1,A2,A3,A4,A5, passage:{level:1..3, score}} */
function level(r){var p=r.passage||{},L=0;
 if((r.A1||0)>=PASS)L=1;
 if((r.A2||0)>=PASS)L=2;
 if((((r.A3||0)+(r.A4||0))/2)>=PASS)L=3;
 if(p.level&&(p.score||0)>=PASS)L=4;
 if(p.level===3&&(p.score||0)>=PASS&&(r.A5||0)>=PASS)L=5;
 return L;}
/* خطة الأسبوعين من الخريطة في items.js */
function planKey(prof,lvl){if(lvl<=1)return 'foundation';if(prof.key==='growing')return 'growing-'+prof.weakest;return prof.key;}
function weeksKey(prof,lvl){if(lvl<=1||prof.key==='foundation')return 'both';if(prof.key==='fluent')return 'fluent';if(prof.key==='decode'||(prof.key==='growing'&&prof.weakest==='dec'))return 'dec';return 'comp';}
function plan(M,prof,lvl,minutes){var m=[10,20,30].indexOf(+minutes)>=0?+minutes:10;
 return {key:planKey(prof,lvl),links:(M.plan[planKey(prof,lvl)]||[]).slice(0,3),daily:M.daily[m],weeks:M.weeks[weeksKey(prof,lvl)],minutes:m};}
/* رمز الفحص: 4 محارف بلا محارف ملتبسة (O/0، I/1) */
var ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(rand){rand=rand||Math.random;var s='';for(var i=0;i<4;i++)s+=ALPHA.charAt(Math.floor(rand()*ALPHA.length)%ALPHA.length);return s;}
function daysBetween(a,b){return Math.floor((b-a)/864e5);}
function dueRetest(lastAt,now){return !!lastAt&&daysBetween(lastAt,now)>=RETEST_DAYS;}
/* نتيجة كاملة من الإجابات الخام */
function evaluate(raw,M){var t={A1:M.A1.length,A2:M.A2.length,A3:M.A3.length,A4:M.A4.length,A5:M.A5.reduce(function(n,s){return n+s.qs.length},0)},s={};
 Object.keys(t).forEach(function(k){s[k]=raw.skipped&&raw.skipped[k]?0:ratio(raw.answers[k]||[],t[k]);});
 var dec=decoding(s),comp=comprehension(s),b=raw.B||{},pl=M.B[b.index||0],len=pl?pl.text.split(/\s+/).length:0;
 var ps=passageScore(b.reached,b.errors,len),lvl=level({A1:s.A1,A2:s.A2,A3:s.A3,A4:s.A4,A5:s.A5,passage:{level:b.reached>0&&pl?pl.level:0,score:ps}});
 var prof=profile(dec,comp);
 return {sections:s,dec:dec,comp:comp,profile:prof,level:lvl,wcpm:wcpm(b.reached,b.errors,readSeconds(b.reached,len,b.seconds)),passage:{id:pl&&pl.id,score:ps}};}
var api={STRONG:STRONG,WEAK:WEAK,PASS:PASS,RETEST_DAYS:RETEST_DAYS,shouldStop:shouldStop,ratio:ratio,decoding:decoding,comprehension:comprehension,skipA4:skipA4,profile:profile,passageIndex:passageIndex,wcpm:wcpm,readSeconds:readSeconds,passageScore:passageScore,level:level,plan:plan,planKey:planKey,code:code,dueRetest:dueRetest,daysBetween:daysBetween,evaluate:evaluate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(root)root.MOSTAWA_SCORE=api;
})(typeof window!=='undefined'?window:null);
