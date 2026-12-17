/* Place-value generators of grades 2 and 3 never offer two correct options.
   A question like «ما قيمة الرقم ٣ في العدد ٥٣١٣؟» has two right answers (٣٠٠ and ٣),
   so the asked digit must appear once, or the question must name its place.
   Run: node tests/unique-answer-generators.cjs */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const west=t=>String(t).replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632);
const RUNS=5000;let checks=0;
let seed=20261216;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const PLACE={'الآحاد':0,'العشرات':1,'المئات':2,'الآلاف':3,'عشرات الآلاف':4};

// One place-value question: return the single right value, or fail if the question allows two.
function rightValue(q,where){
 const m=west(q).match(/قيمة الرقم (\d)(?: الذي في منزلة (الآحاد|العشرات|المئات|الآلاف|عشرات الآلاف))? في العدد (\d+)/);
 if(!m)return null;
 const [,d,place,n]=m;assert.notEqual(d,'0','asked digit is not 0: '+where);
 const positions=[...n].map((c,k)=>c===d?n.length-1-k:-1).filter(k=>k>=0);
 assert.ok(positions.length>=1,'asked digit is in the number: '+where);
 if(place===undefined){assert.equal(positions.length,1,'asked digit appears exactly once: '+where);return String(+d*10**positions[0])}
 assert.ok(positions.includes(PLACE[place]),'named place holds the digit: '+where);return String(+d*10**PLACE[place])}

// ── Grade 3: g3/math/math.js generators (lessons m2, m9, m10 and the rest) ──
{const w={};w.window=w;
 w.APP={ar:x=>String(x),rnd:n=>Math.floor(rand()*n),shuffle:a=>a.slice().sort(()=>rand()-.5),esc:x=>x,$:()=>null,$$:()=>[]};
 vm.createContext(w);vm.runInContext(read('g3/math/content.js'),w);
 w.G3=w.G3||{units:(w.G3_COURSE||Object.values(w).find(v=>v&&v.units)).units};
 vm.runInContext(read('g3/math/math.js'),w);
 const GEN=w.G3X.gen;let placeQs=0;
 for(const name of Object.keys(GEN))for(let i=0;i<(['place4','place5','read5'].includes(name)?RUNS:500);i++){
  const q=GEN[name](),opts=q.o.map(o=>west(o)),where=`g3 ${name}: ${q.q} | ${q.o.join(' ; ')} | key ${q.o[q.a]}`;
  assert.equal(new Set(opts).size,opts.length,'options are distinct: '+where);
  const right=rightValue(q.q,where);
  if(right!==null){placeQs++;assert.equal(opts.filter(o=>o===right).length,1,'exactly one option is correct: '+where);assert.equal(opts[q.a],right,'key is the correct option: '+where)}
  const ten=west(q.q).match(/ما الرقم في منزلة عشرات الآلاف في العدد (\d+)/);
  if(ten){assert.equal(opts.filter(o=>o===ten[1][0]).length,1,'exactly one option is correct: '+where);assert.equal(opts[q.a],ten[1][0],where)}
  checks++}
 assert.ok(placeQs>RUNS,'place-value questions were generated: '+placeQs)}

// ── Grade 2: the seeded practice bank (g2/math/practice.js) and its valueOf generator ──
{const w={};w.window=w;vm.createContext(w);
 for(const f of ['content.js','foundations.js','practice.js'])vm.runInContext(read('g2/math/'+f),w,{filename:'g2/math/'+f});
 let seen=0;
 for(const u of w.G1_COURSE.units)for(const l of u.lessons)for(const t of l.tasks||[]){
  if(!t||!t.choices)continue;const where=`g2 ${l.id}: ${t.prompt} | ${t.choices.map(c=>c.label).join(' ; ')}`;
  const right=rightValue(t.prompt,where);if(right===null)continue;seen++;
  const opts=t.choices.map(c=>west(c.label));
  assert.equal(opts.filter(o=>o===right).length,1,'exactly one option is correct: '+where);
  assert.equal(opts[t.answer],right,'key is the correct option: '+where);checks++}
 assert.ok(seen>=5,'grade-two bank has place-value questions: '+seen);
 // Run the generator itself on many numbers, not only on the fixed seeds of the bank.
 const src=read('g2/math/practice.js'),grab=name=>{const m=src.match(new RegExp('\\n  const '+name+' = [\\s\\S]*?(?=\\n  (?:const |//))'));assert.ok(m,'found '+name);return m[0]};
 const g={};vm.createContext(g);
 vm.runInContext(['N','sym','mk','num','int','valueOf'].map(grab).join('')+'this.placeValueQ=valueOf;this.int=int;',g);
 for(let i=0;i<RUNS;i++){const n=i%2?g.int(rand,111,999):g.int(rand,21,98),t=g.placeValueQ(n,rand);if(!t)continue;
  const where=`g2 valueOf(${n}): ${t.prompt} | ${t.choices.map(c=>c.label).join(' ; ')}`,right=rightValue(t.prompt,where);
  assert.ok(right!==null,where);assert.equal(t.choices.filter(c=>west(c.label)===right).length,1,'exactly one option is correct: '+where);checks++}}
console.log(`PASS unique-answer-generators: ${checks} generated questions have one correct option.`);
