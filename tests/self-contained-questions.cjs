/* Bank questions are shuffled, so none may lean on «the previous question/table».
   «في الجدول السابق…» or «في المسألة نفسها…» shown first, or alone, cannot be solved.
   Run: node tests/self-contained-questions.cjs */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const DEPENDENT=/(?:في|من) (?:ال)?(?:جدول|مسألة|تجربة|صندوق|رسم|خيمة|بيانات|شكل فن)(?:ة)? (?:ال)?(?:سابق|نفس)|^و?هل لديه|في الجدول نفسه|في البيانات نفسها|في المسألة نفسها|في شكل فن نفسه/;
let checked=0;const bad=[];
for(const g of ['g4','g5','g7']){
 const w={};w.window=w;vm.createContext(w);vm.runInContext(fs.readFileSync(path.join(root,g,'math/content.js'),'utf8'),w);
 w.UNITS.forEach(u=>u.les.forEach((l,li)=>(l.bmc||[]).forEach((b,i)=>{checked++;if(DEPENDENT.test(b[0]))bad.push(`${g} ${u.id}L${li+1}.bmc[${i}]: ${b[0]}`)})));
}
assert.ok(checked>1000,'checked the banks: '+checked);
assert.deepEqual(bad,[],'questions that need another question or a table that is not shown:\n'+bad.join('\n'));
console.log(`PASS self-contained-questions: ${checked} bank questions stand on their own.`);
