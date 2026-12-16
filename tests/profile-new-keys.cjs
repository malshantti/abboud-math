// Run: node tests/profile-new-keys.cjs. The placement test (bk_mostawa_v1), the grade-8 exam result
// (g8exam:u1u2:v1:last) and the learning journal (bustan_journal_v1) became per-student keys.
// A value already on the device before that must not be lost: an owner keeps it on the next switch,
// and with no owner the first student to log in adopts it. Other keys keep their old behaviour.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../profiles.js'),'utf8');let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const profiles=JSON.stringify([{id:'pA',name:'طالب أ',avatar:'idle'},{id:'pB',name:'طالب ب',avatar:'read'}]);
function storage(initial){const m=new Map(Object.entries(initial));let tail=Promise.resolve();
 return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{m.set(k,String(v))},removeItem:k=>{m.delete(k)},key:i=>[...m.keys()][i],get length(){return m.size},locks:{request(n,fn){const p=tail.then(fn,fn);tail=p.catch(()=>{});return p}}}}
function load(ls){const c={localStorage:ls,navigator:{locks:ls.locks},crypto:crypto.webcrypto,console,Date,TextEncoder,Uint8Array,URL,Blob,setTimeout,clearTimeout,addEventListener(){}};c.window=c;vm.runInNewContext(source,c);return c.PROFILES}
const most='{"name":"سارة","grade":6,"history":[{"at":1,"code":"g6","level":"B"}]}',exam='{"date":5,"total":40,"pct":80}',jr='{"version":1,"days":{},"events":[],"last":null}';
async function main(){
 // 1) an owner exists: the device's values go to the owner, B starts empty, and come back on return
 let ls=storage({bustan_profiles:profiles,bustan_owner:'pA',bustan_session:JSON.stringify({id:'pA',t:1}),bk_mostawa_v1:most,'g8exam:u1u2:v1:last':exam,bustan_journal_v1:jr});
 let P=load(ls);await P.ready;
 for(const k of ['bk_mostawa_v1','g8exam:u1u2:v1:last','bustan_journal_v1'])eq(P.PER.includes(k),true,k+' is per student');
 eq(await P.login('pB'),true);
 eq([ls.getItem('bk_mostawa_v1'),ls.getItem('g8exam:u1u2:v1:last'),ls.getItem('bustan_journal_v1')],[null,null,null],'B does not see A\'s results');
 eq(P.backup().data.pA.bk_mostawa_v1,most);eq(P.backup().data.pA['g8exam:u1u2:v1:last'],exam);
 eq(await P.login('pA'),true);eq(ls.getItem('bk_mostawa_v1'),most);eq(ls.getItem('bustan_journal_v1'),jr);
 // the in-progress exam stays device-local (it is removed on completion; syncing it would bring it back)
 eq(P.PER.includes('g8exam:u1u2:v1'),false);
 // 2) no owner: the first login adopts the device's values, but never over the student's own copy
 ls=storage({bustan_profiles:profiles,bk_mostawa_v1:most,'g8exam:u1u2:v1:last':exam,bustan_p_pB__bustan_journal_v1:'{"version":1,"days":{"2026-12-01":{}},"events":[],"last":null}',bustan_journal_v1:jr,bustan_g6_math_v1:'{"points":3}'});
 P=load(ls);await P.ready;eq(await P.login('pB'),true);
 eq(ls.getItem('bk_mostawa_v1'),most,'placement result adopted');eq(ls.getItem('g8exam:u1u2:v1:last'),exam,'exam result adopted');
 eq(JSON.parse(ls.getItem('bustan_journal_v1')).days['2026-12-01'],{},'own journal wins');
 eq(ls.getItem('bustan_g6_math_v1'),null,'other keys unchanged: no adoption');
 eq(P.backup().data.pB.bk_mostawa_v1,most);
 console.log('profile-new-keys: '+checks+' checks passed');
}
main().catch(e=>{console.error(e);process.exitCode=1});
