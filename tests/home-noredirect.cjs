'use strict';
// The public homepage stays on / even when a family account or student session is on the device.
// A signed-in visitor gets a button into /login.html or /?hub=1; picking a student still opens the subjects hub.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),landing=read('landing.js'),login=read('login.js');
let checks=0;

assert.doesNotMatch(html,/location\.replace\(['"]\/login\.html['"]\)/,'homepage never forces /login.html');
assert.match(html,/\(function\(\)\{var h=location\.hash\|\|'';if\(\/\^#\\\/\[a-z\]\/i\.test\(h\)\)\{location\.replace\('\/g8\/math\/'\+location\.search\+h\);\}\}\)\(\);/,'legacy #/lesson hash redirect stays');
assert.match(html,/\(\?:\^\|\[\?&\]\)hub\(\?:\[=&\]\|\$\)/,'flash-hide only when ?hub=1 is present');
// One exception, for the site admin only: the trial of the new student home, and only from ?hub=1 (tests/garden-home.cjs).
assert.doesNotMatch(html.replace("location.replace('/home/')",''),/bustan_account[\s\S]{0,300}location\.replace\(/,'bustan_account does not trigger a redirect');
const head=html.slice(0,html.indexOf('</head>')).match(/<script>([\s\S]*?)<\/script>/)[1];
for(const kind of ['staff','trial','paid','free','school'])for(const search of ['','?welcome=1','?change=1','?grade=4']){
 const store={bustan_garden:'1',bustan_account:'{"email":"a@b.test"}',bustan_roster:JSON.stringify({email:'a@b.test',access:{kind}}),bustan_session:'{"id":"p1"}',bustan_owner:'p1'},to=[];
 vm.runInNewContext(head,{location:{search,hash:'',replace:u=>to.push(u)},document:{documentElement:{dataset:{}}},localStorage:{getItem:k=>store[k]??null,setItem(){},removeItem(){}}});
 assert.deepEqual(to,[],kind+' account stays on /'+search);checks++;
}
checks+=4;

assert.match(login,/const HUB='\.\/\?hub=1'/);
assert.ok(login.includes("if(!n||n==='./'||n==='/')return HUB"));
checks+=2;

function el(href,text){return{href,textContent:text,innerHTML:text,attrs:{},style:{},removeAttribute(k){delete this.attrs[k]}}}
function runCtas(store){
 const header=el('/account/login','دخول'),ghost=el('/account/login','دخول'),main=el('/account/register','أنشئ حسابًا وابدأ'),sticky=el('/account/register','جرّب مجانًا'),foot=el('/account/login','دخول');
 main['data-fm']='x';main.attrs['data-fm']='x';
 const nodes={
  '#L-top a.L-btn[href*="login"]':header,
  '.L-hero-copy .L-cta a.L-btn-ghost':ghost,
  '.L-hero-copy .L-cta a.L-btn-main':main,
  '.L-sticky a.L-btn':sticky,
  '.L-foot a[href="/account/login"]':foot
 };
 const doc={getElementById:id=>id==='visitor-home'?null:null,querySelector:s=>nodes[s]||null,querySelectorAll:()=>[]};
 const c={document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],readyState:'complete',addEventListener(){}},
  localStorage:{getItem:()=>null},addEventListener(){},Audio:function(){},matchMedia:()=>({matches:true}),console,setTimeout,clearTimeout,URL,URLSearchParams,JSON};
 c.window=c;
 vm.createContext(c);vm.runInContext(landing,c);
 const ls={getItem:k=>Object.prototype.hasOwnProperty.call(store,k)?store[k]:null};
 c.window.__bustanApplyHomeAccountCtas(doc,ls);
 return{header,ghost,main,sticky,foot};
}

// Guests: buttons stay as authored.
let b=runCtas({});
assert.equal(b.header.href,'/account/login');assert.equal(b.header.textContent,'دخول');
assert.equal(b.main.href,'/account/register');
assert.equal(b.ghost.style.display,undefined,'guests keep the login button');
checks+=4;

// Family account, no student session: go to the student picker.
b=runCtas({bustan_account:JSON.stringify({email:'p@x'})});
for(const k of ['header','ghost','main','sticky','foot']){
 assert.equal(b[k].href,'/login.html',k+' href');
 assert.match(b[k].textContent||b[k].innerHTML,/دخول لحسابي/,k+' label');
}
assert.equal(b.main.attrs['data-fm'],undefined,'gift-month attrs stripped so fill() will not overwrite');
assert.equal(b.ghost.style.display,'none','duplicate ghost button hidden once it matches the main one');
checks+=11;

// Active student session: continue into the subjects hub.
const sess=JSON.stringify({id:'p1'});
b=runCtas({bustan_account:JSON.stringify({email:'p@x'}),bustan_session:sess,bustan_owner:'p1'});
for(const k of ['header','ghost','main','sticky','foot']){
 assert.equal(b[k].href,'/?hub=1',k+' hub href');
 assert.match(b[k].textContent||b[k].innerHTML,/متابعة التعلّم/,k+' hub label');
}
checks+=10;

// Pending or mismatched session is treated as account-only (picker), not the hub.
b=runCtas({bustan_account:'{}',bustan_session:JSON.stringify({id:'p1',pending:true}),bustan_owner:'p1'});
assert.equal(b.header.href,'/login.html');
b=runCtas({bustan_account:'{}',bustan_session:sess,bustan_owner:'other'});
assert.equal(b.header.href,'/login.html');
checks+=2;

console.log('PASS home-noredirect: '+checks+' checks');
