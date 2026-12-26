'use strict';
// R7 N1, client side of the first link: when the server merges a device's imported copy with the account copy, sync.js takes the
// merged copy at once. It must not upload the device's own copy again with a PUT in the same round: that copy may carry an epoch
// from a «مسح» made while the device was not linked, and a PUT may let a fresh epoch replace the account copy.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),profiles=fs.readFileSync(path.join(root,'profiles.js'),'utf8'),syncSrc=fs.readFileSync(path.join(root,'sync.js'),'utf8');
let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++},eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
// a server that merges like SyncController: on import an epoch never replaces the account copy (the account's epoch is kept);
// a PUT with a larger epoch would replace it whole
function server(){const s={students:[],progress:{},log:[]};
 s.fetch=async(url,opt={})=>{const u=new URL(url),p=u.pathname.replace('/admin-api/api/',''),m=opt.method||'GET',body=opt.body?JSON.parse(opt.body):null;
  const json=(o,st=200)=>({ok:st<300,status:st,json:async()=>o});
  if(p==='site')return json({announcement:''});
  if(p==='session')return json({authenticated:true,csrf:'t',user:{name:'أم سامي',email:'p@x'},access:{allowed:true,kind:'trial',subjects:null},students:s.students,site:{announcement:''},urls:{account:'/a',subscribe:'/s'}});
  const mm=p.match(/^students\/(\d+)\/(progress|import)$/),store=s.progress[+mm[1]];
  if(body){const keys=Object.keys(body.items);s.log.push([m,mm[2],keys]);
   for(const [k,v] of Object.entries(body.items)){if(k==='bustan_grade')continue;const cur=store[k];
    if(!cur||k!=='abboud_math_v1'){if(!cur||v.updated>cur.updated)store[k]=v;continue}
    const a=JSON.parse(cur.value),b=JSON.parse(v.value),ea=+a.epoch||0,eb=+b.epoch||0;
    if(mm[2]==='progress'&&eb>ea){store[k]=v;continue}// a reset through PUT replaces the account copy
    if(ea>eb)continue;
    const out={...a,...b,points:Math.max(a.points||0,b.points||0),skills:{...(a.skills||{}),...(b.skills||{})}};if('epoch' in a)out.epoch=a.epoch;else delete out.epoch;
    store[k]={value:JSON.stringify(out),updated:Math.max(cur.updated,v.updated)}}}
  return json({items:store,rejected:[]})};
 return s}
function page(map,srv,pathname){
 const ls={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const doc={readyState:'complete',currentScript:{src:'https://bustankids.com/profiles.js'},head:{append(){}},body:{prepend(){},append(){}},querySelector:()=>null,getElementById:()=>null,createElement:()=>({style:{},setAttribute(){},append(){},querySelector:()=>({}),querySelectorAll:()=>[{focus(){}},{}],focus(){}}),addEventListener(){},visibilityState:'visible'};
 const c={console,URL,URLSearchParams,Uint8Array,TextEncoder,Date,Math,JSON,Promise,setTimeout,clearTimeout,setInterval:()=>0,localStorage:ls,document:doc,location:{protocol:'https:',pathname,search:'',href:'https://bustankids.com'+pathname},navigator:{onLine:true},fetch:srv.fetch,addEventListener(){}};
 c.window=c;c.crypto={getRandomValues:a=>a.map(()=>Math.random()*256|0)};vm.createContext(c);vm.runInContext(profiles,c);
 doc.currentScript={src:'https://bustankids.com/sync.js'};vm.runInContext(syncSrc,c);return c}
const tick=()=>new Promise(r=>setTimeout(r,30));
(async()=>{
 // the phone was used without an account; a parent pressed «مسح» there a few minutes ago, then signs in.
 // The account copy holds months of progress from the tablet.
 const acct={name:'سامي',points:900,skills:{P02:{status:'mastered'}}};
 const phone={name:'سامي',points:30,skills:{P01:{status:'learning'}},epoch:Date.now()-60000};
 const map=new Map([['abboud_math_v1',JSON.stringify(phone)]]),srv=server();
 srv.students.push({id:1,name:'سامي',grade:8,avatar:'idle',local_id:'p1'});srv.progress[1]={abboud_math_v1:{value:JSON.stringify(acct),updated:Date.now()-3600000}};
 map.set('bustan_sync','1');const c=page(map,srv,'/login.html');await tick();await c.BUSTAN_SYNC.run();
 const imp=srv.log.filter(([,kind,keys])=>kind==='import'&&keys.includes('abboud_math_v1')),put=srv.log.filter(([,kind,keys])=>kind==='progress'&&keys.includes('abboud_math_v1'));
 eq(imp.length,1,'the phone copy is imported once');
 eq(put.length,0,'and not uploaded again with a PUT (that upload would carry the fresh local epoch)');
 const srvCopy=JSON.parse(srv.progress[1].abboud_math_v1.value);
 eq([srvCopy.points,Object.keys(srvCopy.skills).sort(),'epoch' in srvCopy],[900,['P01','P02'],false],'the account copy keeps the tablet\'s progress');
 const mine=c.PROFILES.dataOf('p1','abboud_math_v1');
 eq([mine.points,Object.keys(mine.skills).sort(),'epoch' in mine],[900,['P01','P02'],false],'the phone takes the merged copy (without its old epoch)');
 const st=JSON.parse(map.get('bustan_sync_state'));ok(st.base.p1.abboud_math_v1,'marked as synced');
 const n=srv.log.length;await c.BUSTAN_SYNC.run();
 eq(srv.log.slice(n).filter(([,,keys])=>keys.includes('abboud_math_v1')).length,0,'nothing left to send for it');
 console.log('sync-import-merged: '+checks+' checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
