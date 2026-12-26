'use strict';
// R5 P1-5, P1-6, P1-7: sync.js against the server's limits and against a server that does not store a key.
// - Requests carry at most SYNC_BATCH keys (the server refuses a larger request as a whole with 422, forever).
// - A key the server neither refused nor returned (an older server that does not know it) is not re-sent every 20 s.
// - A value larger than the server's limit is not sent, and an older server copy is never pulled over it.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),profiles=fs.readFileSync(path.join(root,'profiles.js'),'utf8');
let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++},eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
function server(limit){const s={students:[],progress:{},calls:[],puts:[],drop:[],next:1};
 s.fetch=async(url,opt={})=>{const u=new URL(url),p=u.pathname.replace('/admin-api/api/',''),m=opt.method||'GET',body=opt.body?JSON.parse(opt.body):null;s.calls.push(m+' '+p);
  const json=(o,st=200)=>({ok:st<300,status:st,json:async()=>o});
  if(p==='site')return json({announcement:''});
  if(p==='session')return json({authenticated:true,csrf:'t',user:{name:'أم سامي',email:'p@x'},access:{allowed:true,kind:'trial',subjects:null},students:s.students,site:{announcement:''},urls:{account:'/a',subscribe:'/s'}});
  const mm=p.match(/^students\/(\d+)\/(progress|import)$/),id=+mm[1],store=s.progress[id];
  if(body){const n=Object.keys(body.items).length;s.puts.push(Object.keys(body.items));if(n>limit)return json({message:'too many'},422)}
  // like SyncController on production today: an unknown key is skipped silently (not rejected, not stored, not returned),
  // and a value over the size limit is skipped silently too (the stored copy is returned)
  const rejected=[];if(body)for(const [k,v] of Object.entries(body.items)){if(k==='bustan_grade'){rejected.push(k);continue}
   if(s.drop.includes(k)||Buffer.byteLength(v.value)>1000000)continue;if(!store[k]||v.updated>store[k].updated)store[k]=v}
  return json({items:store,rejected});};
 return s}
function page(map,srv,pathname,src){
 const ls={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const doc={readyState:'complete',currentScript:{src:'https://bustankids.com/profiles.js'},head:{append(){}},body:{prepend(){},append(){}},querySelector:()=>null,getElementById:()=>null,createElement:()=>({style:{},setAttribute(){},append(){},querySelector:()=>({}),querySelectorAll:()=>[{focus(){}},{}],focus(){}}),addEventListener(){},visibilityState:'visible'};
 const c={console,URL,URLSearchParams,Uint8Array,TextEncoder,Date,Math,JSON,Promise,setTimeout,clearTimeout,setInterval:()=>0,localStorage:ls,document:doc,location:{protocol:'https:',pathname,search:'',href:'https://bustankids.com'+pathname},navigator:{onLine:true},fetch:srv.fetch,addEventListener(){}};
 c.window=c;c.crypto={getRandomValues:a=>a.map(()=>Math.random()*256|0)};vm.createContext(c);vm.runInContext(profiles,c);
 doc.currentScript={src:'https://bustankids.com/sync.js'};vm.runInContext(src,c);return c}
const tick=()=>new Promise(r=>setTimeout(r,30));
const syncSrc=fs.readFileSync(path.join(root,'sync.js'),'utf8');
(async()=>{
 // 1) batches: run sync.js with a small batch size against a server that refuses more than that many keys
 {const src=syncSrc.replace(/SYNC_BATCH=\d+/,'SYNC_BATCH=7');ok(src!==syncSrc,'sync.js has SYNC_BATCH');
  const map=new Map(),srv=server(7);srv.students.push({id:1,name:'سامي',grade:8,avatar:'idle',local_id:'p1'});srv.progress[1]={};
  map.set('bustan_sync','1');let c=page(map,srv,'/login.html',src);await tick();await c.PROFILES.ready;
  const keys=[...c.PROFILES.PER].filter(k=>k!=='bustan_grade');ok(keys.length>7,'more keys than one batch');
  await c.PROFILES.create('سامي','idle','1234');// a local profile; the server knows it by local_id
  const id=c.PROFILES.current().id;srv.students[0].local_id=id;
  keys.forEach((k,i)=>map.set(k,JSON.stringify({v:i})));
  await c.BUSTAN_SYNC.run();
  ok(srv.puts.length>=Math.ceil(keys.length/7),'sent in several requests: '+srv.puts.length);
  ok(srv.puts.every(b=>b.length<=7),'no request over the limit (no 422)');
  eq(Object.keys(srv.progress[1]).sort(),[...keys].sort(),'every key reached the server');
  const st=JSON.parse(map.get('bustan_sync_state'));
  eq([...keys].filter(k=>!st.base[id][k]),[],'every key is marked as synced');
  const n=srv.puts.length;await c.BUSTAN_SYNC.run();eq(srv.puts.length,n,'nothing left to send');}
 // 2) an older server that does not know bustan_journal_v1 (site deployed before the backend): sent once, then quiet
 {const map=new Map([['abboud_math_v1',JSON.stringify({name:'عبّود',points:10})]]),srv=server(40);
  srv.students.push({id:1,name:'عبّود',grade:8,avatar:'idle',local_id:'p1'});srv.progress[1]={};srv.drop=['bustan_journal_v1'];
  map.set('bustan_sync','1');let c=page(map,srv,'/login.html',syncSrc);await tick();await c.BUSTAN_SYNC.run();
  c=page(map,srv,'/g8/math/',syncSrc);await tick();await c.PROFILES.ready;await c.PROFILES.login('p1');
  const jr=JSON.stringify({version:1,days:{},events:[{t:1,dev:'d1',type:'lesson_open',subject:'g8-math',lesson:'U1',score:null,stars:null}],last:null});
  const n0=srv.puts.length;await c.PROFILES.writer('bustan_journal_v1')(jr);
  const sends=()=>srv.puts.filter(b=>b.includes('bustan_journal_v1')).length;
  await c.BUSTAN_SYNC.run();eq(sends(),1,'sent once');
  for(let i=0;i<5;i++)await c.BUSTAN_SYNC.run();
  eq(sends(),1,'not re-sent every round (was a PUT every 20 s)');
  eq(srv.puts.length-n0,1,'no other PUTs either: the page goes back to pulling');
  const st=JSON.parse(map.get('bustan_sync_state'));ok(st.rej.p1.bustan_journal_v1,'kept pending with the hourly back-off');
  eq(c.PROFILES.dataOf('p1','bustan_journal_v1').events.length,1,'local journal kept');}
 // 3) a value over the server's size limit: not sent, and the older server copy is never pulled over it
 {const map=new Map([['abboud_math_v1',JSON.stringify({name:'عبّود',points:10})]]),srv=server(40);
  srv.students.push({id:1,name:'عبّود',grade:8,avatar:'idle',local_id:'p1'});srv.progress[1]={};
  map.set('bustan_sync','1');let c=page(map,srv,'/login.html',syncSrc);await tick();await c.BUSTAN_SYNC.run();
  eq(JSON.parse(srv.progress[1].abboud_math_v1.value).points,10,'imported');
  c=page(map,srv,'/g8/math/',syncSrc);await tick();await c.PROFILES.ready;await c.PROFILES.login('p1');
  const big=JSON.stringify({name:'عبّود',points:99,quizzes:Array.from({length:16000},(_,i)=>({id:'U1',date:'2026-12-01T09:00:00.000Z',score:i%100,n:10}))});
  ok(Buffer.byteLength(big)>1000000,'value over 1 MB');
  await c.PROFILES.writer('abboud_math_v1')(big);const n=srv.puts.length;
  await c.BUSTAN_SYNC.run();
  eq(srv.puts.slice(n).filter(b=>b.includes('abboud_math_v1')).length,0,'not sent (the server would drop it)');
  eq(c.PROFILES.dataOf('p1','abboud_math_v1').points,99,'local progress kept');
  // another device saved a newer copy on the server meanwhile: the entry page must not pull it over the unsent local value
  srv.progress[1].abboud_math_v1={value:JSON.stringify({name:'عبّود',points:20}),updated:Date.now()+60000};
  c=page(map,srv,'/login.html',syncSrc);await tick();await c.BUSTAN_SYNC.run();
  eq(c.PROFILES.dataOf('p1','abboud_math_v1').points,99,'the server copy does not replace progress it could not store');}
 console.log('sync-batches-and-drops: '+checks+' checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
