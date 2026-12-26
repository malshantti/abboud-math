/* Phase 1: a question has exactly one right answer.
   1. Math generators of grades 4, 5, 7 (window.MG) and 6, 8 (window.genFor): run every generator many times and
      reject a question whose wrong option has the same value as the key (2/5 and 4/10, 1 and 1/1).
   2. English items that had a second correct option, and the grade 8 true/false statements.
   3. Arabic «أيّ مصطلح يطابق هذا التعريف؟» offers terms only.
   Run: node tests/one-right-answer.cjs */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const RUNS=1000;let checks=0;
const load=(files,extra)=>{const w=Object.assign({console,document:{addEventListener(){}}},extra);w.window=w;vm.createContext(w);for(const f of files)vm.runInContext(read(f),w,{filename:f});return w};

// ── value of an option: whole, decimal, fraction, mixed number, with an optional unit; null when it is not one number ──
const text=t=>String(t).replace(/<span class="frac"[^>]*><span[^>]*>(\d+)<\/span><span[^>]*>(\d+)<\/span><\/span>/g,'$1/$2').replace(/<[^>]+>/g,'')
 .replace(/[\u200e\u200f\u2066-\u2069]/g,'').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/−/g,'-').replace(/(\d)[٫,](\d)/g,'$1.$2').trim();
function value(t){const m=/^\(?([+-]?)(?:(\d+) )?(\d+(?:\.\d+)?)(?:\/(\d+))?\)?\s*(.*)$/.exec(text(t));if(!m||/[\d+×÷=()،:-]/.test(m[5])||(m[2]&&!m[4])||m[4]==='0')return null;
 return{v:(m[1]==='-'?-1:1)*(+(m[2]||0)+m[3]/(m[4]||1)),unit:m[5].trim()}}
assert.deepEqual([value('2/5').v,value('\u20671 1/2\u2069').v,value('−٣').v,value('(-7)').v,value('8 كم').unit,value('2 × 3')],[.4,1.5,-3,-7,'كم',null]);
// a question about the *form* of the answer may offer an equal value in another form
const FORM=/أبسط|بصورة كسر|صورة عدد كسري|كسرًا عشريًّا|غير حقيقي|يكافئ|مكافئ|أيّ كسر/;
const bad=new Map(),fail=(where,why)=>{const k=where.split(':')[0]+' — '+why;if(!bad.has(k))bad.set(k,where)};
function oneRight(q,opts,key,where){const k=value(opts[key]);checks++;const flat=opts.map(text);
 if(new Set(flat).size!==flat.length)fail(where,'two options read the same');
 if(!k||FORM.test(text(q)))return;
 opts.forEach((o,i)=>{if(i===key)return;const v=value(o);if(v&&v.unit===k.unit&&Math.abs(v.v-k.v)<1e-9)fail(where,'a wrong option equals the key')})}

for(const g of ['g4','g5','g7']){const w=load(['ar-count.js',g+'/math/mgen.js',g+'/math/mgen2.js'],{APP:new Proxy({},{get:()=>()=>''})});
 for(const k of Object.keys(w.MG))for(let i=0;i<RUNS;i++){let q;
  try{q=w.MG[k]()}catch(e){break}
  if(q&&q.o)oneRight(q.q,q.o,q.a,`${g} ${k}: ${text(q.q)} | ${q.o.map(text).join(' ; ')} | key ${text(q.o[q.a])}`)}}
for(const g of ['g6','g8']){const w=load(['ar-count.js',...['content.js','content5.js','gen.js','gen5.js'].map(f=>g+'/math/'+f)],{});
 for(const id of Object.keys(w.CONTENT))for(let i=0;i<RUNS/4;i++)for(const s of w.genFor(id,i).steps){if(!s.choices)continue;
  const key=s.choices.findIndex(c=>c.ok);assert.equal(s.choices.filter(c=>c.ok).length,1,`${g} ${id}: one key: ${s.q}`);
  oneRight(s.q,s.choices.map(c=>c.t),key,`${g} ${id}: ${s.q} | ${s.choices.map(c=>c.t).join(' ; ')} | key ${s.a}`)}}
assert.deepEqual([...bad].map(x=>x.join(' → ')),[]);

// ── English: the option that was also correct is gone ──
{const TWO=[['g4','I can’t find my shoe','bin',['kitchen','school']],['g4','Match and write: go ___','outdoors',['indoors']],['g4','Listen and match: winter','snowy, cold',['rainy, wet']],
  ['g5','The London Eye is a big wheel','bigger',['taller']],['g5','Complete: England is ___ than Palestine','cooler',['bigger']]];
 for(const [g,q,key,bad] of TWO){const w=load([g+'/english/content.js'],{});const seen=[];
  const walk=o=>{if(!o||typeof o!=='object')return;if(Array.isArray(o)&&typeof o[0]==='string'&&o[0].includes(q)&&Array.isArray(o[1]))seen.push(o);Object.values(o).forEach(walk)};walk(w.UNITS);
  assert.ok(seen.length,`${g} english still asks: ${q}`);
  for(const s of seen){checks++;assert.equal(s[1][s[2]],key,s[0]);assert.ok(s[1].length>=2);for(const b of bad)assert.ok(!s[1].includes(b),`${g} english: «${b}» is also correct in: ${s[0]}`)}}}
{const w=load(['g8/english/gen.js'],{});const gen=u=>w.GEN.G[u]();
 const NOT=[[/^Have you finished your homework ___/,'already'],[/^I have ___ finished/,'already'],[/^Is there ___ at the door/,'someone']];const hit=new Set();
 for(const u of ['U3','U5'])for(let i=0;i<RUNS*2;i++){const q=gen(u);checks++;for(const [re,b] of NOT)if(re.test(q.en)){hit.add(b+re);assert.ok(!q.opts.includes(b),`g8 english ${u}: «${b}» is also correct in: ${q.en}`)}}
 assert.equal(hit.size,NOT.length,'the three sentences are still asked')}
{const w=load(['g8/english/tasks.js'],{});let n=0;const T=[];const walk=o=>{if(!o||typeof o!=='object')return;if(Array.isArray(o.tf))o.tf.forEach(x=>{if(x.s)T.push([x,o])});Object.values(o).forEach(walk)};walk(w.EN_TASKS);
 for(const [x,set] of T){n++;checks++;const body=set.paras.join(' ');
  if(x.ok)assert.ok(body.includes(x.s.replace(/\.$/,'')),'a true statement is in the text: '+x.s);
  else{assert.ok(!body.includes(x.s),'a false statement is not in the text: '+x.s);assert.ok(!/^Some .*n't/.test(x.s),'«Some … n\'t» may be true beside «Some …»: '+x.s);
   assert.ok(!/n't \w+, not |wasn't very important, and/.test(x.s),'a false statement is good English: '+x.s)}}
 assert.ok(n>20,'true/false statements read: '+n)}

// ── Arabic: only a term can answer «which term» ──
for(const g of ['g6','g8']){const src=read(g+'/arabic/ar.js');
 const w=load([g+'/arabic/content.js'],{});const m=src.match(/const TERM=new Set\((\[[^\]]*\])/);assert.ok(m,g+' arabic has a list of terms');
 const strip=s=>String(s).replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').trim();
 const terms=new Set([...vm.runInNewContext(m[1])].map(strip));let used=0,rest=0;
 for(const u of w.UNITS)for(const k of ['grammar','balagha','imla'])for(const p of (u.sec[k]&&u.sec[k].pts)||[]){const x=/^([^:：]{2,40})[:：]\s*(.{8,})$/.exec(p);if(!x)continue;
  const t=strip(x[1]);if(!terms.has(t)){rest++;continue}used++;checks++;
  assert.doesNotMatch(t,/^(من |ويت|تتصل|علامات|علوم|معاني|اخوات|ينصب|يجزم|ترتيب|الفرق|اخطاء|تدريبات|بناء )/,`${g} arabic: «${x[1]}» is not a term`)}
 assert.ok(used>=8,`${g} arabic: terms found ${used}`);assert.ok(rest>0)}
console.log(`PASS one-right-answer: ${checks} questions have one right answer.`);
