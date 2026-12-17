// الصفّ الثالث، لغتنا الجميلة: لكلّ سؤال اختبار وسؤال «تحقّق» شرح قصير (q.ex) من g3/arabic/content-ex.js،
// وكلّ مفتاح في ملفّ الشروح يطابق سؤالًا موجودًا، حتى لا يضيع شرح بصمت إذا تغيّر نصّ سؤال.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'g3/arabic');
const ctx={};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['content.js','content-p2.js','content-ex.js'])vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f});
const G=ctx.G3,X=ctx.G3_AR_EX;
assert.ok(G&&X&&X.lessons&&X.basics,'content-ex.js exposes its maps');
const SEP=X.sep;
const words=s=>s.trim().split(/\s+/).length;
const checkEx=(where,e,answer)=>{
 assert.equal(typeof e,'string',where+': no explanation');
 assert.ok(e.trim().length>=10,where+': explanation too short');
 assert.ok(!/[<>]/.test(e),where+': explanation is shown as plain text, no HTML');
 assert.ok(!/^الإجابة الصحيحة/.test(e.trim()),where+': explanation must teach, not restate the answer');
 assert.notEqual(e.trim(),String(answer).trim(),where+': explanation only repeats the answer');
 assert.ok(words(e)<=32,where+': explanation longer than 32 words ('+words(e)+')');
};
// 1) كلّ سؤال له شرح
let nq=0,nck=0,long=0;const lessons=new Map();
for(const u of G.units)for(const l of u.les){
 lessons.set(l.id,l);
 assert.ok(!l.gen,l.id+': a question generator was added; give its questions an ex where they are built');
 for(const q of l.qs||[]){checkEx(l.id+' «'+q.q+'»',q.ex,q.o[q.a]);nq++;if(words(q.ex)>25)long++}
 for(const s of l.steps)if(s.ck){checkEx(l.id+' ck «'+s.ck.q+'»',s.ck.ex,s.ck.o[s.ck.a]);nck++}
}
assert.equal(G.units.length,30,'30 lessons in both parts');
assert.ok(nq>=580,'expected the full question bank, got '+nq);
// 2) كلّ مفتاح يطابق سؤالًا واحدًا بالضبط، ولا مفتاح يتيم
let nk=0;
for(const [id,m] of Object.entries(X.lessons)){
 const l=lessons.get(id);assert.ok(l,'explanations for a lesson that no longer exists: '+id);
 const all=(l.qs||[]).concat(l.steps.filter(s=>s.ck).map(s=>s.ck));
 const count={};for(const q of l.qs||[])count[q.q]=(count[q.q]||0)+1;
 for(const k of Object.keys(m)){nk++;
  const hits=all.filter(q=>q.q===k||q.q+SEP+q.o[q.a]===k);
  assert.ok(hits.length>0,id+': explanation key matches no question: «'+k+'»');
  const distinct=new Set(hits.map(q=>q.q+SEP+q.o[q.a]));
  assert.equal(distinct.size,1,id+': key matches more than one question, add «'+SEP.trim()+' answer»: «'+k+'»');
  if(!k.includes(SEP))assert.equal(count[k]||1,1,id+': repeated question text needs the answer in its key: «'+k+'»');
 }
}
for(const id of lessons.keys())assert.ok(X.lessons[id],'lesson without an explanation map: '+id);
// 3) بطاقات الأساسيّات: لكلّ بطاقة شرح، ولا شرح لبطاقة غير موجودة
let nb=0;
for(const b of G.basics){const m=X.basics[b.id];assert.ok(m,'basics without explanations: '+b.id);
 for(const c of b.cards){checkEx('basics '+b.id+' «'+c[0]+'»',m[c[0]],c[1]);nb++}
 for(const k of Object.keys(m))assert.ok(b.cards.some(c=>c[0]===k),'basics '+b.id+': orphan key «'+k+'»');}
for(const id of Object.keys(X.basics))assert.ok(G.basics.some(b=>b.id===id),'explanations for missing basics set '+id);
// 4) تصحيح سؤال الأضداد في الدرس 28: «حلوة» كانت مشتّتًا يصلح ضدًّا لـ«قبيحة» أيضًا
const q28=lessons.get('a28v').qs.find(q=>q.q==='ضدّ «قبيحة»:');
assert.ok(q28,'a28v antonym question present');
assert.equal(q28.o[q28.a],'جميلة');
assert.ok(!q28.o.includes('حلوة'),'«حلوة» is also an antonym of «قبيحة»; it must not be a wrong option');
// 5) الملفّ محمَّل بعد الجزأين ومحفوظ في عامل الخدمة
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),sw=fs.readFileSync(path.join(dir,'sw.js'),'utf8');
const at=f=>html.indexOf('"'+f+'?v=');
assert.ok(at('content-ex.js')>at('content-p2.js')&&at('content-p2.js')>at('content.js')&&at('content.js')>0,'content-ex.js loads after content.js and content-p2.js');
assert.ok(at('content-ex.js')<at('../shared/core.js'),'content-ex.js loads before the engine');
assert.ok(sw.includes('"content-ex.js?v='),'sw.js precaches content-ex.js');
console.log(`PASS grade3-ar-explanations: ${nq} questions + ${nck} checks + ${nb} cards explained, ${nk} keys all matched (${long} over 25 words)`);
