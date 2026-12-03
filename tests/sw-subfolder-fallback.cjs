'use strict';
// A subfolder page (/kafala/, /mostawa/) must never be answered with the ROOT index.html when the network is slow or offline:
// the root page's scripts would then run under /kafala/ or /mostawa/ instead of the subfolder page.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const SCOPE='https://bustankids.com/';
function load(){const h={};const asked=[];
 const caches={open:async()=>({put:async()=>{},addAll:async()=>{}}),keys:async()=>[],delete:async()=>true,
  match:async(req)=>{const u=typeof req==='string'?req:req.url;asked.push(u);return u===SCOPE+'index.html'?{root:true,url:u}:(u.endsWith('/index.html')?{page:true,url:u}:undefined)}};
 const c={URL,Request:class{constructor(u){this.url=u}},Response:{error:()=>({error:true})},Promise,setTimeout,clearTimeout,console,caches,
  location:{origin:'https://bustankids.com'},fetch:()=>Promise.reject(new Error('offline')),clients:{claim:async()=>{}}};
 c.self={addEventListener:(t,f)=>{h[t]=f},registration:{scope:SCOPE,showNotification(){}},skipWaiting(){}};c.addEventListener=c.self.addEventListener;
 vm.createContext(c);vm.runInContext(sw,c);return {h,asked};}
async function nav(p){const {h,asked}=load();let res;const ev={request:{url:SCOPE+p,method:'GET',mode:'navigate'},respondWith:r=>{res=r},waitUntil(){}};
 h.fetch(ev);return {r:res&&await res,asked};}
(async()=>{
 for(const p of ['kafala/','kafala/?c=AbC','mostawa/','kafala/index.html','exam-g8-math/','exam-g8-math/?x=1']){const {r,asked}=await nav(p);
  assert.ok(r&&!r.root,p+' offline must not get the root index.html');
  assert.ok(!asked.includes(SCOPE+'index.html'),p+' never falls back to the root index.html');
  assert.equal(r.url,SCOPE+p.split('/')[0]+'/index.html',p+' falls back to its own page');}
 // An unknown subfolder page offline: its own folder index (if cached) and never the root page.
 {const {asked}=await nav('schools/x.html');assert.ok(!asked.includes(SCOPE+'index.html'),'other subfolders never get the root page');}
 // Root-level pages keep the root fallback.
 for(const p of ['','privacy.html']){const {r}=await nav(p);assert.ok(r&&r.root,(p||'/')+' offline still gets the root page');}
 // The root page's redirects are root-absolute, so even under a wrong URL they never resolve inside a subfolder.
 assert.doesNotMatch(html,/location\.replace\('\/login\.html'\)/);
 assert.match(html,/location\.replace\('\/g8\/math\/'/);
 assert.doesNotMatch(html,/location\.replace\('(?!\/|https?:)[^']*'/,'no relative location.replace in index.html');
 console.log('sw-subfolder-fallback ok');
})().catch(e=>{console.error(e);process.exit(1)});
