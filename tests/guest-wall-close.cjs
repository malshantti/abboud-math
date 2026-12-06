'use strict';
// The guest wall (after the two free lessons) can be closed with ×, Escape, a click outside or Back,
// but closing never opens the locked lesson: it returns to the subject home, and every new attempt
// shows the wall again. Subjects without lesson links (XP cap) get the wall back on the next check.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),sync=fs.readFileSync(path.join(root,'sync.js'),'utf8');

function page(map,{pathname='/g4/math/',hash=''}={}){
 const ls={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const json=o=>({ok:true,status:200,json:async()=>o});
 const fetch=async url=>{const p=new URL(url).pathname.replace('/admin-api/api/','');return json(p==='session'?{authenticated:false,site:{},urls:{}}:{})};
 const session=new Map(),listeners={},byId=new Map(),app={inert:false,focus(){}};
 const on=(t,f)=>(listeners[t]||(listeners[t]=[])).push(f),off=(t,f)=>{listeners[t]=(listeners[t]||[]).filter(x=>x!==f)};
 const el=()=>{const n={_id:'',style:{},dataset:{},attrs:{},handlers:{},innerHTML:'',offsetHeight:100,
  get id(){return this._id},set id(v){this._id=v;byId.set(v,this)},
  setAttribute(k,v){this.attrs[k]=v},append(){},focus(){},remove(){byId.delete(this._id)},
  addEventListener(t,f){this.handlers[t]=f},querySelectorAll:()=>[]};
  n.x={handlers:{},addEventListener(t,f){this.handlers[t]=f},focus(){}};
  n.querySelector=s=>s==='[data-x]'&&n.innerHTML.includes('data-x')?n.x:null;return n};
 const doc={readyState:'complete',documentElement:{dataset:{}},currentScript:{src:'https://bustankids.com/sync.js'},head:{append(){}},
  body:{style:{},prepend(){},append(){}},querySelector:s=>s==='#app'?app:null,getElementById:id=>byId.get(id)||null,createElement:el,addEventListener(){},visibilityState:'visible'};
 const loc={protocol:'https:',pathname,search:'',hash,get href(){return 'https://bustankids.com'+pathname+this.hash},replace(){},reload(){}};
 let tick=null;
 const c={console,URL,URLSearchParams,Date,Math,JSON,Promise,AbortController,setTimeout,clearTimeout,setInterval:f=>{tick=f;return 1},
  localStorage:ls,sessionStorage:{getItem:k=>session.has(k)?session.get(k):null,setItem:(k,v)=>session.set(k,String(v)),removeItem:k=>session.delete(k)},document:doc,location:loc,navigator:{onLine:true},fetch,
  addEventListener:on,removeEventListener:off};
 c.window=c;vm.createContext(c);vm.runInContext(sync,c);
 const fire=(t,e={})=>(listeners[t]||[]).slice().forEach(f=>f(e));
 const go=h=>{loc.hash=h;fire('hashchange')};
 return{wall:()=>byId.get('bustan-guest-wall')||null,app,loc,fire,go,check:()=>tick&&tick()}}
const wait=()=>new Promise(r=>setTimeout(r,40));

(async()=>{
 let checks=0;
 // Two free lessons already used in g4-math; the third lesson is locked.
 const map=new Map([['bustan_guest_lessons',JSON.stringify({'g4-math':['a','b']})],['bustan_guest_note','1']]);
 let p=page(map,{hash:'#/l/c'});await wait();
 assert.ok(p.wall(),'third lesson shows the wall');assert.equal(p.app.inert,true,'lesson behind the wall is inert');checks+=2;
 assert.ok(p.wall().innerHTML.includes('data-x'),'the wall has a close button');checks++;
 // Escape closes it and leaves the locked lesson for the subject home.
 p.fire('keydown',{key:'Escape'});
 assert.equal(p.wall(),null,'Escape closes the wall');assert.equal(p.app.inert,false,'page usable again');assert.equal(p.loc.hash,'#/home','back to the subject home, not the lesson');checks+=3;
 // Trying the locked lesson again shows the wall again: closing is not a way in.
 p.go('#/l/c');assert.ok(p.wall(),'locked lesson shows the wall again after closing');checks++;
 // The × button closes it the same way.
 p.wall().x.handlers.click();assert.equal(p.wall(),null);assert.equal(p.loc.hash,'#/home');checks+=2;
 // A click on the backdrop closes it; a click inside the box does not.
 p.go('#/l/d');const w=p.wall();assert.ok(w);
 w.handlers.click({target:{closest:s=>s==='[data-box]'?{}:null}});assert.ok(p.wall(),'click inside the box keeps it');
 w.handlers.click({target:{closest:()=>null}});assert.equal(p.wall(),null,'click outside closes it');assert.equal(p.loc.hash,'#/home');checks+=4;
 // Free lessons stay open.
 p.go('#/l/a');assert.equal(p.wall(),null,'an already-free lesson opens');checks++;

 // Subject without lesson links: past the XP cap the wall returns on the next periodic check after closing.
 const xp=new Map([['bustan_guest_note','1'],['bustan_guest_star_prompt','1'],['bustan_g4_science_v1',JSON.stringify({xp:0})]]);
 p=page(xp,{pathname:'/g4/science/',hash:'#/home'});await wait();
 assert.equal(p.wall(),null,'no wall before the cap');
 xp.set('bustan_g4_science_v1',JSON.stringify({xp:45}));p.check();
 assert.ok(p.wall(),'wall at the XP cap');p.fire('keydown',{key:'Escape'});assert.equal(p.wall(),null);
 p.check();assert.ok(p.wall(),'closing does not lift the XP cap');checks+=4;

 console.log('PASS guest wall close: '+checks+' checks');
})().catch(e=>{console.error(e);process.exitCode=1});
