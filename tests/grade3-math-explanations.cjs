// رياضيات الصف الثالث: لكل سؤال ثابت (qs و«سؤال سريع» ck) ولكل سؤال مولَّد شرح ex يعلّم طريقة الحلّ،
// وكل شرح في g3/math/content-ex.js يطابق سؤالًا موجودًا (فلا يضيع شرح بصمت إذا عُدّل نصّ سؤال).
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'../g3/math'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
function load(withEx){const w={};w.window=w;
 w.APP={ar:x=>String(x),rnd:n=>Math.floor(Math.random()*n),shuffle:a=>a.slice().sort(()=>Math.random()-.5),esc:x=>x,$:()=>null,$$:()=>[]};
 vm.createContext(w);for(const f of ['content.js','content-p2.js','math.js'].concat(withEx?['content-ex.js']:[]))vm.runInContext(read(f),w);return w}
const w=load(true),{map,key}=w.G3_MATH_EX;
const DIG='٠١٢٣٤٥٦٧٨٩',norm=s=>String(s).replace(/[٠-٩]/g,c=>DIG.indexOf(c)),strip=s=>String(s).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
function checkEx(q,where){
 assert.ok(typeof q.ex==='string'&&q.ex.trim().length>=8,where+': لا شرح للسؤال «'+strip(q.q)+'»');
 assert.ok(!/^الإجابة الصحيحة/.test(q.ex),where+': الشرح يعيد الإجابة فقط');
 assert.notStrictEqual(strip(q.ex),strip(q.o[q.a]),where+': الشرح هو نصّ الإجابة نفسه');
 assert.ok(!/[<>]\s*\w+=|<\/?[a-z]/i.test(q.ex),where+': الشرح يُعرض نصًّا (esc) فلا يحوي HTML');
 const good=strip(q.o[q.a]);if(/^[\d٠-٩]+$/.test(good))assert.ok(norm(q.ex).includes(norm(good)),where+': الشرح لا يذكر الناتج '+good+' — '+q.ex);
}
// ١) كل سؤال ثابت له شرح، والحساب في الأسئلة الحسابية صحيح
let nStatic=0;const used=new Set();
for(const u of w.G3.units)for(const l of u.les){
 const items=(l.qs||[]).map((q,i)=>[q,l.id+' qs['+i+']']).concat((l.steps||[]).map((s,i)=>s.ck&&[s.ck,l.id+' step['+i+'].ck']).filter(Boolean));
 for(const [q,where] of items){nStatic++;checkEx(q,where);if(map[l.id]&&map[l.id][key(q.q)]!=null)used.add(l.id+'|'+key(q.q));
  const m=/^([٠-٩\d]+) ([+−×÷]) ([٠-٩\d]+) = [؟?]/.exec(strip(q.q));
  if(m){const a=+norm(m[1]),b=+norm(m[3]),r={'+':a+b,'−':a-b,'×':a*b,'÷':a/b}[m[2]];assert.strictEqual(+norm(strip(q.o[q.a])),r,where+' المفتاح');
   assert.ok(norm(q.ex).includes(String(r)),where+' الشرح لا يذكر الناتج الصحيح')}}}
assert.ok(nStatic>=320,'عدد الأسئلة الثابتة '+nStatic);
// ٢) لا شرح يتيم: كل مفتاح في content-ex.js يطابق سؤالًا في درسه، ولا يتعارض مع ex مكتوب في ملف المحتوى
const lessons=new Map(w.G3.units.flatMap(u=>u.les).map(l=>[l.id,l]));
for(const [id,m] of Object.entries(map)){assert.ok(lessons.has(id),'درس غير موجود في content-ex.js: '+id);
 for(const k of Object.keys(m)){assert.ok(used.has(id+'|'+k),'شرح يتيم في content-ex.js: '+id+' «'+k+'»');
  assert.ok(m[k].trim().length>=8,'شرح فارغ: '+id+' «'+k+'»')}}
// الأسئلة المتطابقة نصًّا في الدرس الواحد لها الإجابة نفسها (لأنها تتشارك الشرح)
for(const l of lessons.values()){const seen=new Map();for(const q of (l.qs||[]).concat((l.steps||[]).map(s=>s.ck).filter(Boolean))){const k=key(q.q),a=strip(q.o[q.a]);
 if(seen.has(k))assert.strictEqual(seen.get(k),a,l.id+': سؤالان بالنص نفسه وإجابتان مختلفتان «'+k+'»');seen.set(k,a)}}
// ٣) دون content-ex.js لا تتغيّر الأسئلة (الملف يضيف ex فقط)
const bare=load(false);
for(const u of bare.G3.units)for(const l of u.les){const l2=lessons.get(l.id);
 const sig=x=>JSON.stringify((x.qs||[]).map(q=>[q.q,q.o,q.a]));assert.strictEqual(sig(l2),sig(l),l.id+' تغيّرت الأسئلة')}
// ٤) كل سؤال مولَّد له شرح بأعداده، يذكر الإجابة الصحيحة
let nGen=0;
for(const [name,g] of Object.entries(w.G3X.gen))for(let i=0;i<1500;i++){const q=g();nGen++;checkEx(q,'gen.'+name);
 assert.ok(norm(q.ex).includes(norm(q.o[q.a])),'gen.'+name+': الشرح لا يذكر الإجابة '+q.o[q.a]+' — '+q.ex)}
// ٥) الصفحة تحمّل content-ex.js بعد math.js وقبل g3.js، وعامل الخدمة يحفظه
const html=read('index.html'),sw=read('sw.js'),pos=f=>html.indexOf('src="'+f);
assert.ok(pos('content-ex.js?v=')>pos('math.js?v=')&&pos('math.js?v=')>0,'content-ex.js بعد math.js');
assert.ok(pos('content-ex.js?v=')<pos('../shared/g3.js?v='),'content-ex.js قبل g3.js');
assert.ok(/"content-ex\.js\?v=[^"]+"/.test(sw),'content-ex.js في قائمة F');
console.log('grade3-math-explanations ok',nStatic,'static',nGen,'generated');
