'use strict';
// Nothing a child earns is lost: (1) points and answers earned on two devices offline are added, never "the larger one wins";
// (2) an answer given while the server is slow is not overwritten by the reply; (3) two tabs, a reload of the engine state, a failed
// save and a reset count every point exactly once. Real profiles.js, sync.js and report-log.js against a small server whose counters
// follow backend ProgressMerge::counters() (the PHP side has its own tests: Unit/ProgressCountersTest).
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),profiles=read('profiles.js'),sync=read('sync.js'),reportLog=read('report-log.js');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a===undefined?a:JSON.parse(JSON.stringify(a)),b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++};
const isMap=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
// union, the larger number wins (as ProgressMerge::deep), then the per-device counters on top.
function deep(a,b){if(Array.isArray(a)&&Array.isArray(b)&&!(a.every(x=>typeof x==='number')&&b.every(x=>typeof x==='number')))return[...new Map([...a,...b].map(x=>[JSON.stringify(x),x])).values()];
 if(a&&b&&typeof a==='object'&&typeof b==='object'){const o=Array.isArray(a)?a.slice():{...a};for(const k of Object.keys(b))o[k]=k in o?deep(o[k],b[k]):b[k];return o}
 return typeof a==='number'&&typeof b==='number'?Math.max(a,b):b}
const at=(o,p)=>p.reduce((x,k)=>x==null?x:x[k],o),num=x=>typeof x==='number'?x:0;
function merge(x,y){const a=JSON.parse(x),b=JSON.parse(y),m=deep(a,b),ca=a.cnt||{},cb=b.cnt||{},cnt=deep(ca,cb);delete m.cnt;
 const walk=(o,p)=>{for(const k of Object.keys(o)){const q=[...p,k];if(typeof o[k]==='number'){const devs=Object.keys(cnt),s=c=>devs.reduce((t,d)=>t+num(at(c[d],q)),0);
   if(s(cnt))o[k]=Math.max(0,num(at(a,q))-s(ca),num(at(b,q))-s(cb))+s(cnt)}else if(o[k]&&typeof o[k]==='object')walk(o[k],q)}};
 walk(m,[]);if(Object.keys(cnt).length)m.cnt=cnt;return JSON.stringify(m)}
function server(grade){const s={grade,students:[{id:1,name:'ليلى',grade,avatar:'idle',local_id:null}],store:{},puts:0,slow:null};
 s.fetch=async(url,opt={})=>{const p=new URL(url).pathname.replace('/admin-api/api/',''),body=opt.body?JSON.parse(opt.body):null,json=(o,st=200)=>({ok:st<300,status:st,json:async()=>JSON.parse(JSON.stringify(o))});
  if(p==='site')return json({announcement:''});
  if(p==='session')return json({authenticated:true,csrf:'t',user:{name:'أ',email:'p@x'},access:{allowed:true,subjects:null},students:s.students,site:{},urls:{}});
  const rejected=[];if(body){s.puts++;for(const [k,v] of Object.entries(body.items)){if(k==='bustan_grade'){rejected.push(k);continue}const o=s.store[k];s.store[k]=o?{value:o.value===v.value?o.value:merge(o.value,v.value),updated:Math.max(o.updated,v.updated)}:v}}
  const reply=json({items:s.store,rejected});if(s.slow){const f=s.slow;s.slow=null;await f()}return reply};
 return s}
function device(srv){const map=new Map();return{map,net:true,fail:()=>false,
 page(pathname){const dev=this,ls={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>{if(dev.fail(k))throw Error('Quota');map.set(k,String(v))},removeItem:k=>map.delete(k)};
  const el=()=>({style:{},dataset:{},setAttribute(){},append(){},remove(){},replaceChildren(){},classList:{contains:()=>false}});
  const doc={title:'الرياضيات — بستان التعلّم',readyState:'complete',visibilityState:'visible',currentScript:{src:'https://bustankids.com/profiles.js'},head:{append(){}},documentElement:{dataset:{}},body:{prepend(){},append(){}},querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null,createElement:el,addEventListener(){}};
  const c={console,URL,URLSearchParams,Uint8Array,TextEncoder,Date,Math,JSON,Promise,WeakSet,Map,Set,setTimeout,clearTimeout,setInterval:()=>0,localStorage:ls,document:doc,location:{protocol:'https:',pathname,search:'',hash:'',href:'https://bustankids.com'+pathname,origin:'https://bustankids.com',reload(){},replace(){}},
   navigator:{get onLine(){return dev.net}},addEventListener(){},removeEventListener(){},dispatchEvent(){},CustomEvent:class{},MutationObserver:class{observe(){}},fetch:(u,o)=>dev.net?srv.fetch(u,o):Promise.reject(Error('offline'))};
  c.window=c;c.crypto={getRandomValues:a=>a.map((_,i)=>a[i]=Math.random()*256|0)};vm.createContext(c);vm.runInContext(profiles,c);
  doc.currentScript={src:'https://bustankids.com/sync.js'};vm.runInContext(sync,c);if(/\/g\d/.test(pathname))vm.runInContext(reportLog,c);return c}}}
const tick=(ms=20)=>new Promise(r=>setTimeout(r,ms));
const open=async(d,p='/login.html')=>{const c=d.page(p);await c.PROFILES.ready;await tick();await c.BUSTAN_SYNC.run();return c};
const strip=o=>{o=JSON.parse(o);delete o.cnt;return o};
// A minimal engine: reads its state once, as core.js does, and saves the whole object.
function engine(c,key,add){const S=JSON.parse(c.PROFILES.readProgress(key)||'{}'),w=c.PROFILES.writer(key);return{S,w,play:(...n)=>{add(S,...n);return w(JSON.stringify(S))}}}
const core=(S,n,o=1)=>{S.xp=(S.xp||0)+n;S.qs=(S.qs||0)+1;S.ok=(S.ok||0)+o;S.days=S.days||{};S.days['2026-12-26']=(S.days['2026-12-26']||0)+n;S.done=S.done||{}};

async function twoDevices(grade,subject,key,start,field,play){
 const srv=server(grade);srv.store[key]={value:JSON.stringify(start),updated:1};const url='/g'+grade+'/'+subject+'/',A=device(srv),B=device(srv);
 for(const d of [A,B]){d.map.set('bustan_sync','1');const c=await open(d);await c.PROFILES.login(c.PROFILES.list()[0].id)}
 const pages=[];for(const [d,times] of [[A,13],[B,13]]){d.net=false;const c=d.page(url);await c.PROFILES.ready;const e=engine(c,key,play);for(let i=0;i<times;i++)ok(await e.play(10));pages.push([d,c,e])}
 for(const [d,c] of pages){d.net=true;const p=d.page(url);await p.PROFILES.ready;await tick(40);await p.BUSTAN_SYNC.run()}
 const back=A.page(url);await back.PROFILES.ready;await tick();const st=JSON.parse(A.map.get('bustan_sync_state'));st.pt={};A.map.set('bustan_sync_state',JSON.stringify(st));await back.BUSTAN_SYNC.run();await tick();await back.BUSTAN_SYNC.run();
 const got=[srv.store[key].value,A.map.get(key),B.map.get(key)].map(v=>JSON.parse(v)[field]);
 eq(got,[start[field]+260,start[field]+260,start[field]+260],key+': both devices add up on the server, on A and on B');
 return{srv,A,B}}

(async()=>{
 // (1) two devices offline, then together — every engine family (the numbers of the audit: 380 + 130 + 130 = 640).
 const s4=await twoDevices(4,'math','bustan_g4_math_v1',{xp:380,qs:21,ok:20,days:{'2026-12-25':380},done:{U1L1:90}},'xp',core);
 const v4=JSON.parse(s4.srv.store.bustan_g4_math_v1.value);eq([v4.qs,v4.ok,v4.days],[47,46,{'2026-12-25':380,'2026-12-26':260}],'questions, correct answers and the day add up too');
 await twoDevices(3,'math','bustan_g3_math_v1',{xp:830,qs:1,ok:1,days:{},done:{}},'xp',core);
 await twoDevices(6,'math','bustan_g6_math_v1',{points:370,time:5,skills:{}},'points',(S,n)=>{S.points+=n;S.time+=5});
 await twoDevices(8,'math','abboud_math_v1',{points:370,time:5,skills:{}},'points',(S,n)=>{S.points+=n;S.time+=5});
 await twoDevices(6,'english','bustan_g6_english_v1',{xp:260,min:3,units:{}},'xp',(S,n)=>{S.xp+=n;S.min++});
 await twoDevices(8,'science','bustan_g8_science_v1',{xp:210,qs:0,ok:0,days:{},done:{}},'xp',core);
 // syncing again and again changes nothing
 {const {srv,A,B}=s4,b=srv.store.bustan_g4_math_v1.value;for(const d of [A,B,A]){const c=d.page('/g4/math/');await c.PROFILES.ready;await tick();const st=JSON.parse(d.map.get('bustan_sync_state'));st.pt={};d.map.set('bustan_sync_state',JSON.stringify(st));await c.BUSTAN_SYNC.run()}eq(srv.store.bustan_g4_math_v1.value,b,'more sync rounds add nothing')}

 // (2) the parents' report: 21 answers + 1 on each device = 23, by lesson and by day; the wrong answer given during a slow save stays.
 {const srv=server(4),rep={v:1,subj:{'g4-math':{ms:60000,n:21,ok:20,days:{},dn:{},lessons:{'الأعداد':{ms:60000,n:21,ok:20,last:1}},wrong:[]}},t:1};srv.store.bustan_report_v1={value:JSON.stringify(rep),updated:1};
  const A=device(srv),B=device(srv),pg={};for(const [n,d] of [['A',A],['B',B]]){d.map.set('bustan_sync','1');const c=await open(d);await c.PROFILES.login(c.PROFILES.list()[0].id);d.net=false;pg[n]=d.page('/g4/math/');await pg[n].PROFILES.ready;
   pg[n].BUSTAN_REPORT.record({},n==='A',{l:'الأعداد',q:'٢+٢ '+n,a:'٥',c:'٤'})}
  const day=Object.keys(JSON.parse(A.map.get('bustan_report_v1')).subj['g4-math'].dn)[0];
  A.net=true;await tick();let c=await open(A,'/g4/math/');B.net=true;c=B.page('/g4/math/');await c.PROFILES.ready;await tick(40);
  // the server is slow and the child answers while the page waits for the reply
  c.BUSTAN_REPORT.record({},false,{l:'الأعداد',q:'قبل الإرسال',a:'١',c:'٤'});
  srv.slow=async()=>{c.BUSTAN_REPORT.record({},false,{l:'الأعداد',q:'أثناء الانتظار',a:'٩',c:'٤'});await tick(60)};
  await c.BUSTAN_SYNC.run();let here=JSON.parse(B.map.get('bustan_report_v1')).subj['g4-math'];
  ok(here.wrong.some(w=>w.q==='أثناء الانتظار'),'the answer given while the server was slow is still in the report on this device');
  await c.BUSTAN_SYNC.run();await c.BUSTAN_SYNC.run();
  for(const [where,v] of [['server',srv.store.bustan_report_v1.value],['device',B.map.get('bustan_report_v1')]]){const r=JSON.parse(v).subj['g4-math'];
   eq([r.n,r.ok,r.lessons['الأعداد'].n,r.dn[day]],[25,21,25,[4,1]],where+': every answer counted once');
   eq(r.wrong.map(w=>w.q).sort(),['أثناء الانتظار','قبل الإرسال','٢+٢ B'].sort(),where+': every wrong answer kept')}}

 // (3) points earned while the reply is on its way: not overwritten, and the merged copy of the other device still arrives.
 {const srv=server(4),K='bustan_g4_math_v1',d=device(srv);srv.store[K]={value:JSON.stringify({xp:100,qs:10,ok:10,days:{},done:{}}),updated:1};d.map.set('bustan_sync','1');
  let c=await open(d);await c.PROFILES.login(c.PROFILES.list()[0].id);c=d.page('/g4/math/');await c.PROFILES.ready;await tick();const e=engine(c,K,core);
  await e.play(10);srv.store[K]={value:merge(srv.store[K].value,JSON.stringify({xp:150,qs:15,ok:15,days:{},done:{U1L2:80},cnt:{otherdev:{xp:50,qs:5,ok:5}}})),updated:Date.now()+9};
  srv.slow=async()=>{await e.play(10)};await c.BUSTAN_SYNC.run();eq(strip(d.map.get(K)).xp,120,'the point earned during the wait is kept');
  await c.BUSTAN_SYNC.run();eq([strip(d.map.get(K)).xp,strip(srv.store[K].value).xp],[170,170],'the next round merges both');
  // the open page still holds its old numbers; its next save adds only what it earned
  await e.play(10);eq(strip(d.map.get(K)).xp,180,'a page opened before the pull adds to the merged number');
  // an engine that re-reads storage tells the writer (writer.base), and even if it forgets nothing is counted twice
  Object.assign(e.S,JSON.parse(c.PROFILES.readProgress(K)));e.w.base(c.PROFILES.readProgress(K));await e.play(10);eq(strip(d.map.get(K)).xp,190,'after a reload with writer.base');
  const e2=engine(c,K,core);await e2.play(10);Object.assign(e.S,JSON.parse(c.PROFILES.readProgress(K)));await e.play(10);eq(strip(d.map.get(K)).xp,210,'after a reload without telling the writer')}

 // (4) two tabs of one child, a failed save, a reset.
 {const srv=server(4),K='bustan_g4_math_v1',d=device(srv);d.net=false;d.map.set('bustan_profiles',JSON.stringify([{id:'pA',name:'أ'}]));d.map.set('bustan_owner','pA');d.map.set('bustan_session',JSON.stringify({id:'pA',t:1}));d.map.set(K,JSON.stringify({xp:50,qs:5,ok:5,days:{},done:{}}));
  const c1=d.page('/g4/math/'),c2=d.page('/g4/math/');await c1.PROFILES.ready;await c2.PROFILES.ready;const t1=engine(c1,K,core),t2=engine(c2,K,core);
  await t1.play(10);await t2.play(10);await t1.play(10);eq(strip(d.map.get(K)).xp,80,'two tabs of the same child');eq(strip(c2.PROFILES.readProgress(K)).xp,80,'the other tab reads the saved number, not its own old draft');
  d.fail=k=>k.startsWith('bustan_p_pA__'+K);eq(await t1.play(10),false);eq(strip(c1.PROFILES.readProgress(K)).xp,90,'an unsaved point stays visible to the backup');eq(await t1.play(10),false);d.fail=()=>false;ok(await t1.play(10));eq(strip(d.map.get(K)).xp,110,'after a failed save the retry adds all of it, once');
  t1.play(10);t1.play(10);await t1.play(10);eq(strip(d.map.get(K)).xp,140,'three quick saves in one turn');
  const M='bustan_g6_math_v1',e=engine(c1,M,(S,n)=>{S.points=(S.points||0)+n});await e.play(40);eq(await e.w(JSON.stringify({points:0,epoch:5})),true);eq(JSON.parse(d.map.get(M)),{points:0,epoch:5},'«مسح» is saved as it is, without old shares');
  await e.w(JSON.stringify({points:900}),{whole:true});eq(JSON.parse(d.map.get(M)),{points:900},'a restored old file is saved as it is')}
 // other keys and broken values go through untouched
 {const c=device(server(1)).page('/login.html'),f=c.PROFILES.counted;eq(f('en_rate',null,null,'0.8'),'0.8');eq(f('bustan_g1_math_v1',null,null,'{"version":1,"rounds":2}'),'{"version":1,"rounds":2}');eq(f('bustan_g4_math_v1','x',null,'{"xp":1}'),'{"xp":1}');eq(f('bustan_g4_math_v1',null,null,'broken'),'broken')}
 console.log('PASS: progress-two-devices '+checks+' checks');
})().catch(e=>{console.error(e);process.exitCode=1});
