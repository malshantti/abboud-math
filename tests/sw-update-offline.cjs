/* فحص التحديث في صفحات المواد: انقطاع الشبكة أثناء r.update() لا يصير خطأ غير معالَج (كان يُسجَّل في «الأخطاء التلقائية»).
   نشغّل سكربت التسجيل كما هو في الصفحة مع عامل خدمة يفشل تحديثه، عند الفتح وعند العودة إلى التبويب. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
const pages=fs.readdirSync(root).filter(d=>/^g\d+$/.test(d)).flatMap(g=>fs.readdirSync(path.join(root,g)).map(s=>g+'/'+s+'/index.html')).filter(p=>fs.existsSync(path.join(root,p)));
const unhandled=[];process.on('unhandledRejection',e=>unhandled.push(e));
const settle=()=>new Promise(r=>setTimeout(r,10));
(async()=>{
 let n=0;
 for(const p of pages){
  const code=[...fs.readFileSync(path.join(root,p),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).filter(c=>/\.update\(\)/.test(c)&&/serviceWorker/.test(c));
  if(!code.length)continue;
  n++;
  let updates=0;const on={load:[],visibilitychange:[]};
  const add=(t,f)=>(on[t]=on[t]||[]).push(f);
  const serviceWorker={controller:null,addEventListener:add,register:()=>Promise.resolve({update:()=>{updates++;return Promise.reject(new TypeError('Failed to update a ServiceWorker'))}})};
  const document={hidden:false,addEventListener:add};
  const ctx=vm.createContext({navigator:{serviceWorker},document,location:{protocol:'https:',reload(){}},sessionStorage:{getItem:()=>null,setItem(){}},addEventListener:add});
  for(const c of code)vm.runInContext(c,ctx,{filename:p});
  on.load.forEach(f=>f());await settle();
  assert.equal(updates,1,p+': checks for an update when it opens');
  on.visibilitychange.forEach(f=>f());await settle();
  assert.equal(updates,2,p+': checks again when the child comes back to the tab');
  document.hidden=true;on.visibilitychange.forEach(f=>f());await settle();
  assert.equal(updates,2,p+': no check while the tab is hidden');
  assert.equal(unhandled.length,0,p+': a failed update check is not an unhandled error');
 }
 assert.ok(n>0,'found pages that check for updates');
 console.log('PASS sw-update-offline: '+n+' pages');
})().catch(e=>{console.error(e.message);process.exit(1)});
