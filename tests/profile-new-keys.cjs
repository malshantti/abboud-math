// Run: node tests/profile-new-keys.cjs. The learning journal (bustan_journal_v1) became a per-student key.
// A journal already on the device before that must not be lost: an owner keeps it on the next switch,
// and with no owner the first student to log in adopts it. The placement test (bk_mostawa_v1) and the
// grade-8 exam result (g8exam:u1u2:v1:last) keep children's names and their pages promise they stay on
// the device (R5 P0-2): they stay device-wide, are never stashed into a student's slot, adopted or synced.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../profiles.js'),'utf8');let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const profiles=JSON.stringify([{id:'pA',name:'طالب أ',avatar:'idle'},{id:'pB',name:'طالب ب',avatar:'read'}]);
function storage(initial){const m=new Map(Object.entries(initial));let tail=Promise.resolve();
 return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{m.set(k,String(v))},removeItem:k=>{m.delete(k)},key:i=>[...m.keys()][i],get length(){return m.size},locks:{request(n,fn){const p=tail.then(fn,fn);tail=p.catch(()=>{});return p}}}}
function load(ls){const c={localStorage:ls,navigator:{locks:ls.locks},crypto:crypto.webcrypto,console,Date,TextEncoder,Uint8Array,URL,Blob,setTimeout,clearTimeout,addEventListener(){}};c.window=c;vm.runInNewContext(source,c);return c.PROFILES}
const most='{"name":"سارة","grade":6,"history":[{"at":1,"code":"g6","level":"B","name":"سارة"}]}',exam='{"date":5,"total":40,"pct":80,"name":"سارة"}',jr='{"version":1,"days":{},"events":[],"last":null}';
async function main(){
 // 1) an owner exists: the journal goes to the owner, B starts empty, and it comes back on return
 let ls=storage({bustan_profiles:profiles,bustan_owner:'pA',bustan_session:JSON.stringify({id:'pA',t:1}),bk_mostawa_v1:most,'g8exam:u1u2:v1:last':exam,bustan_journal_v1:jr});
 let P=load(ls);await P.ready;
 eq(P.PER.includes('bustan_journal_v1'),true,'journal is per student');
 for(const k of ['bk_mostawa_v1','g8exam:u1u2:v1:last','g8exam:u1u2:v1','bustan_device_v1'])eq(P.PER.includes(k),false,k+' stays on the device');
 eq(await P.login('pB'),true);
 eq(ls.getItem('bustan_journal_v1'),null,'B does not see A\'s journal');
 eq([ls.getItem('bk_mostawa_v1'),ls.getItem('g8exam:u1u2:v1:last')],[most,exam],'device-only results untouched by a switch');
 eq(P.backup().data.pA.bustan_journal_v1,jr);
 eq([P.backup().data.pA.bk_mostawa_v1,P.backup().data.pA['g8exam:u1u2:v1:last']],[undefined,undefined],'names never go into a student\'s backup or sync');
 eq([...ls.m.keys()].filter(k=>/^bustan_p_.*(mostawa|g8exam)/.test(k)),[],'no per-student slot for them');
 eq(await P.login('pA'),true);eq(ls.getItem('bustan_journal_v1'),jr);
 // 2) no owner: the first login adopts the device's journal, but never over the student's own copy
 ls=storage({bustan_profiles:profiles,bk_mostawa_v1:most,'g8exam:u1u2:v1:last':exam,bustan_journal_v1:jr,bustan_g6_math_v1:'{"points":3}'});
 P=load(ls);await P.ready;eq(await P.login('pB'),true);
 eq(ls.getItem('bustan_journal_v1'),jr,'journal adopted');
 eq(ls.getItem('bustan_g6_math_v1'),null,'other keys unchanged: no adoption');
 eq([ls.getItem('bk_mostawa_v1'),ls.getItem('g8exam:u1u2:v1:last')],[most,exam],'reading check and exam stay as they were');
 eq(P.backup().data.pB.bk_mostawa_v1,undefined);
 ls=storage({bustan_profiles:profiles,bustan_p_pB__bustan_journal_v1:'{"version":1,"days":{"2026-12-01":{}},"events":[],"last":null}',bustan_p_pB__store_v1:'1',bustan_journal_v1:jr});
 P=load(ls);await P.ready;eq(await P.login('pB'),true);
 eq(JSON.parse(ls.getItem('bustan_journal_v1')).days['2026-12-01'],{},'own journal wins');
 console.log('profile-new-keys: '+checks+' checks passed');
}
main().catch(e=>{console.error(e);process.exitCode=1});
