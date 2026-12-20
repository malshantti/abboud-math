'use strict';
// P2-1: a key the server rejects (plan without that subject) is not marked as synced. It stays pending on the
// device, is not re-sent every round, is sent again when the plan changes, and a pull never overwrites
// progress that has not reached the server yet.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),profiles=fs.readFileSync(path.join(root,'profiles.js'),'utf8'),sync=fs.readFileSync(path.join(root,'sync.js'),'utf8');
function server(){const s={students:[],progress:{},calls:[],auth:true,next:1};
 s.fetch=async(url,opt={})=>{const u=new URL(url),p=u.pathname.replace('/admin-api/api/',''),m=opt.method||'GET',body=opt.body?JSON.parse(opt.body):null;s.calls.push(m+' '+p);
  const json=(o,st=200)=>({ok:st<300,status:st,json:async()=>o});
  if(p==='site')return json({announcement:''});
  if(p==='session')return json(s.auth?{authenticated:true,csrf:'t',user:{name:'أم سامي',email:'p@x'},access:s.access||{allowed:true,kind:'trial',subjects:null},students:s.students,site:{announcement:''},urls:{account:'/a',subscribe:'/s'}}:{authenticated:false,site:{},urls:{}});
  if(!s.auth)return json({},401);
  assert.equal(opt.headers['X-CSRF-TOKEN']||(m==='GET'?'t':''),'t');
  if(p==='students'){const f=s.students.find(x=>x.local_id===body.local_id);return f?json({student:f}):json({message:'no'},403)}
  const mm=p.match(/^students\/(\d+)\/(progress|import)$/),id=+mm[1],store=s.progress[id];
  const rejected=[];if(body)for(const [k,v] of Object.entries(body.items)){if(k==='bustan_grade'||(s.deny||[]).includes(k)){rejected.push(k);continue}if(!store[k]||v.updated>store[k].updated)store[k]=v}
  return json({items:store,rejected});};
 return s}
function page(map,srv,pathname,online=true){
 const ls={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const doc={readyState:'complete',currentScript:{src:'https://bustankids.com/profiles.js'},head:{append(){}},body:{prepend(){},append(){}},querySelector:()=>null,getElementById:()=>null,createElement:()=>({style:{},setAttribute(){},append(){},querySelector:()=>({}),querySelectorAll:()=>[{focus(){}},{}],focus(){}}),addEventListener(){},visibilityState:'visible'};
 const c={console,URL,URLSearchParams,Uint8Array,TextEncoder,Date,Math,JSON,Promise,setTimeout,clearTimeout,setInterval:()=>0,localStorage:ls,document:doc,location:{protocol:'https:',pathname,search:'',href:'https://bustankids.com'+pathname},navigator:{onLine:online},fetch:srv.fetch,addEventListener(){}};
 c.window=c;c.crypto={getRandomValues:a=>a.map(()=>Math.random()*256|0)};vm.createContext(c);vm.runInContext(profiles,c);
 doc.currentScript={src:'https://bustankids.com/sync.js'};vm.runInContext(sync,c);return c}
const tick=()=>new Promise(r=>setTimeout(r,30));
(async()=>{
 const map=new Map([['abboud_math_v1',JSON.stringify({name:'عبّود',points:10})]]),srv=server();
 srv.students.push({id:1,name:'عبّود',grade:8,avatar:'idle',local_id:'p1'});srv.progress[1]={};
 map.set('bustan_sync','1');let c=page(map,srv,'/login.html');await tick();await c.BUSTAN_SYNC.run();
 assert.equal(JSON.parse(srv.progress[1].abboud_math_v1.value).points,10,'imported');
 // the plan no longer covers g8 math: the server refuses the key
 srv.access={allowed:true,kind:'paid',subjects:['g8-science']};srv.deny=['abboud_math_v1'];
 c=page(map,srv,'/g8/math/');await tick();await c.PROFILES.ready;await c.PROFILES.login('p1');
 await c.PROFILES.writer('abboud_math_v1')(JSON.stringify({name:'عبّود',points:50}));await c.BUSTAN_SYNC.run();
 const puts=()=>srv.calls.filter(x=>x==='PUT students/1/progress').length;let n=puts();
 assert.ok(n>=1,'sent once');assert.equal(JSON.parse(srv.progress[1].abboud_math_v1.value).points,10,'server kept its copy');
 let st=JSON.parse(map.get('bustan_sync_state'));
 assert.notEqual(st.base.p1.abboud_math_v1,undefined,'base exists from the import');
 assert.ok(st.rej.p1.abboud_math_v1,'recorded as rejected, pending');
 await c.BUSTAN_SYNC.run();assert.equal(puts(),n,'not re-sent in a loop');
 // another device of the same account changes the key on the server meanwhile (newer time): a pull on the
 // entry page must not replace the unsent local 50
 srv.progress[1].abboud_math_v1={value:JSON.stringify({name:'عبّود',points:20}),updated:Date.now()+60000};
 c=page(map,srv,'/login.html');await tick();await c.BUSTAN_SYNC.run();
 assert.equal(c.PROFILES.dataOf('p1','abboud_math_v1').points,50,'pull does not overwrite unsent progress');
 // a new local change is sent at once (the value changed), and refused again
 n=puts();await c.PROFILES.writer('abboud_math_v1')(JSON.stringify({name:'عبّود',points:60}));await c.BUSTAN_SYNC.run();
 assert.equal(puts(),n+1,'changed value is tried again');assert.equal(c.PROFILES.dataOf('p1','abboud_math_v1').points,60);
 // the plan comes back: the pending key is sent without any local change, and then counts as synced
 srv.access={allowed:true,kind:'paid',subjects:['g8-science','g8-math']};srv.deny=[];
 n=puts();c=page(map,srv,'/login.html');await tick();await c.BUSTAN_SYNC.run();
 assert.equal(puts(),n+1,'re-sent when entitlement returns');
 // the test server keeps the newer time (the other device's): it answers with its own value, which the device takes
 // only because the key was really sent; the real server merges both instead (backend ProgressMergeTest)
 st=JSON.parse(map.get('bustan_sync_state'));assert.equal(st.rej.p1.abboud_math_v1,undefined,'no longer pending');
 // after an hour the same refused value is offered again even if nothing else changed
 srv.deny=['abboud_math_v1'];srv.access={allowed:true,kind:'paid',subjects:['g8-science']};
 c=page(map,srv,'/g8/math/');await tick();await c.PROFILES.ready;await c.PROFILES.login('p1');
 await c.PROFILES.writer('abboud_math_v1')(JSON.stringify({name:'عبّود',points:80}));await c.BUSTAN_SYNC.run();
 n=puts();await c.BUSTAN_SYNC.run();assert.equal(puts(),n,'still quiet within the hour');
 st=JSON.parse(map.get('bustan_sync_state'));st.rej.p1.abboud_math_v1[2]-=3600001;map.set('bustan_sync_state',JSON.stringify(st));
 await c.BUSTAN_SYNC.run();assert.equal(puts(),n+1,'retried after an hour');
 console.log('PASS: rejected keys stay pending, are retried when the plan returns or after an hour, and are never overwritten by a pull');
})().catch(e=>{console.error(e);process.exitCode=1});
