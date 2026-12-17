// الصفّ الثالث، الإنجليزيّة والعلوم: لكلّ سؤال «تدرّب» ولكلّ «سؤال سريع» شرح (ex) يظهر بعد الإجابة، من content-ex.js.
// يفشل إن بقي سؤال بلا شرح، أو بقي شرح لا يطابق نصّ سؤال وإجابته (بعد تعديل سؤال مثلًا)، أو لم يُحمَّل الملفّ في الصفحة وعامل الخدمة.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const txt=s=>String(s==null?'':s).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const version=s=>s.match(/const V='([^']+)'/)[1];
let total=0;
for(const sub of ['english','science']){
 const dir=path.join(root,'g3',sub),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
 const w={};w.window=w;vm.createContext(w);
 for(const f of (sub==='english'?['illustrations.js']:[]).concat(['content.js','content-p2.js','content-ex.js']))vm.runInContext(read(f),w,{filename:'g3/'+sub+'/'+f});
 const G=w.G3;
 assert.deepEqual(Array.from(G.exOrphans||['missing']),[],sub+': every explanation matches a question (lesson id + question text + answer)');
 let n=0;
 for(const u of G.units)for(const l of u.les){
  const qs=(l.qs||[]).concat(l.steps.filter(s=>s.ck).map(s=>s.ck));
  for(const q of qs){n++;const where=sub+' '+l.id+': '+txt(q.q)+' → '+txt(q.o[q.a]);
   assert.equal(typeof q.ex,'string',where+' has ex');
   const ex=q.ex.trim();assert.ok(ex.length>=10,where+' ex is not empty');
   assert.ok(ex.split(/\s+/).length<=30,where+' ex is short (≤30 words)');
   assert.ok(!/^الإجابة الصحيحة/.test(ex),where+' ex explains, not only restates');
   assert.ok(!/[<>]/.test(ex),where+' ex is plain text (core.js escapes it)');
   assert.ok(/[ء-ي]/.test(ex),where+' ex is in Arabic');
   assert.ok(!/\p{Extended_Pictographic}/u.test(ex),where+' no emoji');
   if(sub==='english')assert.ok(/[A-Za-z]/.test(ex),where+' quotes the English form');
   else assert.ok(!/[A-Za-z]/.test(ex),where+' science ex has no Latin text');
   // core.js يعرض نسخة من السؤال (Object.assign)، فيبقى الشرح معها.
   assert.equal(Object.assign({},q,{oo:[]}).ex,q.ex);
  }
 }
 assert.ok(n>=150,sub+' question count '+n);total+=n;
 // التحميل: بعد content-p2.js وقبل core.js، وفي قائمة عامل الخدمة بالإصدار نفسه.
 const html=read('index.html'),sw=read('sw.js');const m=html.match(/<script src="(content-ex\.js\?v=[^"]+)"><\/script>/);
 assert.ok(m,sub+' index.html loads content-ex.js');
 assert.ok(html.indexOf('"content-p2.js?v=')<html.indexOf(m[1])&&html.indexOf(m[1])<html.indexOf('"../shared/core.js?v='),sub+' content-ex.js loads after content-p2.js and before core.js');
 assert.ok(sw.includes('"'+m[1]+'"'),sub+' sw.js caches '+m[1]);
 const base=process.env.CACHE_BASE_REF||'origin/main';let old=null,oldSw=null;
 try{oldSw=cp.execFileSync('git',['show',base+':g3/'+sub+'/sw.js'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']})}catch(e){}
 try{old=cp.execFileSync('git',['show',base+':g3/'+sub+'/content-ex.js'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']})}catch(e){}
 if(oldSw&&(old===null||old.replace(/\r\n/g,'\n')!==read('content-ex.js').replace(/\r\n/g,'\n')))assert.notEqual(version(sw),version(oldSw),sub+' changed explanations need a new cache version');
}
console.log('PASS g3 explanations: '+total+' English and science questions have a matching ex, no orphans, loaded online and offline');
