'use strict';
// رياضيات الصفّ الثالث: درس «مراجعة» في آخر كلّ وحدة كما في كتاب الطالب (الجزء الأوّل ص ٢١، ٤٤، ٦٠، ٩٠، ١٠٦؛
// الجزء الثاني ص ٢١، ٥٦، ٧٦، ٩٣، ١١٧). تدريبه يأخذ أسئلته من دروس وحدته بالتساوي، ويُسجَّل باسمه،
// ويفتح زرّ «اقرأ الشرح» خطوة الدرس الذي جاء منه السؤال. اختبار الوحدة والمغامرات لا تكرّر أسئلته.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const AR=s=>String(s).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
function load(){
 const S={xp:0,streak:0,done:{},seen:{},days:{}},calls=[],els={};
 const el=id=>els[id]||(els[id]={id,onclick:null,hidden:false,innerHTML:''});
 const app={S,R:{},esc:String,ar:AR,ic:n=>'<i data-ic="'+n+'"></i>',quiz:(qs,o)=>calls.push({qs,o}),
  shuffle:a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a},
  pick:a=>a[Math.floor(Math.random()*a.length)],rnd:n=>Math.floor(Math.random()*n),save(){},$:s=>el(s),$$:()=>[],
  mastery:()=>({lessons:0,total:52}),today:()=>'2026-12-25',LV:['بذرة'],lvl:()=>({l:1,x:0,need:100})};
 const w={APP:app,CFG:{subject:'math'}};w.window=w;
 const c={window:w,localStorage:{getItem:()=>null},setTimeout:f=>f(),console};vm.createContext(c);
 for(const f of ['g3/math/content.js','g3/math/content-p2.js','g3/shared/loop.js','g3/math/math.js','g3/math/content-ex.js','g3/shared/g3.js'])vm.runInContext(read(f),c);
 return {G:w.G3,R:app.R,C:w.CFG,calls,el,S}}
const {G,R,C,calls,el,S}=load();
const PG={u1:21,u2:44,u3:60,u4:90,u5:106,u6:21,u7:56,u8:76,u9:93,u10:117};
const LES=new Map(G.units.flatMap(u=>u.les).map(l=>[l.id,l]));
let reviews=0,asked=0,steps=0;
for(const u of G.units){
 const last=u.les[u.les.length-1],rest=u.les.slice(0,-1);
 assert.ok(last.mix,u.id+': آخر درس في الوحدة درس مراجعة');reviews++;
 assert.equal(last.pg,PG[u.id],u.id+': صفحة المراجعة في الكتاب');
 assert.ok(last.t.startsWith('مراجعة: '),u.id+': عنوان المراجعة');
 assert.equal(JSON.stringify([...last.mix].sort()),JSON.stringify(rest.map(l=>l.id).sort()),u.id+': المراجعة تشمل كلّ دروس وحدتها');
 assert.ok(rest.every(l=>!l.mix),u.id+': مراجعة واحدة في الوحدة');
 assert.ok(last.goals.length&&last.steps.length>=2&&last.steps.every(s=>s.ck&&s.ck.ex),u.id+': خطوات بسؤال سريع وشرح');
 // التدريب: عشرة أسئلة من دروس الوحدة كلّها
 for(let run=0;run<30;run++){
  calls.length=0;R.u(last.id);R.after_u(last.id);el('#go').onclick();
  const {qs,o}=calls[0];assert.equal(o.key,last.id,'النتيجة تُسجَّل لدرس المراجعة');
  assert.equal(qs.length,10,last.id+': عشرة أسئلة');
  const src=new Set(qs.map(q=>q.sl));
  for(const q of qs){asked++;
   assert.equal(q.from,last.id,'السؤال يُسجَّل لدرس المراجعة');
   assert.ok(LES.has(q.sl)&&!LES.get(q.sl).mix,'السؤال من درس في الوحدة: '+q.sl);
   assert.ok(LES.get(q.sl).u===u,'السؤال من الوحدة نفسها');
   assert.ok(typeof q.ex==='string'&&q.ex.length>=8,last.id+': لكلّ سؤال شرح «'+q.q+'»');
   const st=C.stepOf(q);if(q.st>=0){assert.ok(st&&st.h,'زرّ الشرح يفتح خطوة');steps++}}
  if(last.mix.length<=10)assert.equal(src.size,last.mix.length,last.id+': سؤال على الأقلّ من كلّ درس');
  const keys=qs.map(q=>q.q+'|'+q.o[q.a]);assert.equal(new Set(keys).size,keys.length,last.id+': لا سؤال مكرّر')}
 // اختبار الوحدة لا يأخذ من المراجعة
 calls.length=0;R.test(u.id);const T=calls[0];
 assert.equal(T.o.key,'T:'+u.id);assert.ok(T.qs.every(q=>q.from!==last.id),u.id+': اختبار الوحدة بلا أسئلة المراجعة')}
assert.equal(reviews,10,'عشرة دروس مراجعة');
assert.equal(steps,asked,'كلّ سؤال له خطوة شرح في درسه');
// «نراجع»: السؤال الذي أخطأ فيه الطفل في درس المراجعة يعود أوّلًا (المخزون فيه كلّ أسئلة دروس الوحدة)
for(const u of G.units){const r=u.les[u.les.length-1];
 for(const sid of r.mix){const src=LES.get(sid);for(const q0 of (src.qs||[]).slice(0,3)){
  S.rv={[r.id]:{box:0,due:0,n:1,q:[q0.q]}};calls.length=0;R.home();R.after_home();el('#rvgo').onclick();
  const {qs,o}=calls[0];assert.equal(o.loop,'spaced');const hit=qs.find(q=>q.q===q0.q);
  assert.ok(hit,r.id+': الخطأ يعود في «نراجع» «'+q0.q+'»');assert.equal(hit.from,r.id);assert.equal(hit.sl,sid,'وزرّ الشرح يفتح درسه')}}}
S.rv={};
// رحلتي: المراجعة تظهر في خريطة الوحدة بعد دروسها
const home=R.home();for(const u of G.units)assert.ok(home.includes('href="#/u/'+u.les[u.les.length-1].id+'"'),u.id+' في الخريطة');
// فهرس الدروس وعدد الدروس للتقارير
const idx=read('learner-index.js');for(let i=1;i<=10;i++)assert.ok(idx.includes('["mr'+i+'","مراجعة: '),'mr'+i+' في learner-index.js');
assert.ok(read('backend/app/Support/Ar.php').includes("'bustan_g3_math_v1' => 52"),'Ar.php: ٥٢ درسًا');
console.log('g3-review-lessons ok',reviews,'reviews',asked,'questions',steps,'with a step');
