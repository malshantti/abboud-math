/* Regression checks for the Arabic content fixes of 2026-12-16 (AI audit E):
   scan debris in the g6/g8 glossaries, split hamza words, «هَوَ»/«إلِى», the relative-pronoun bank,
   the «مائة» contradiction and the g4 hamza definitions.
   Run: node tests/arabic-content-fixes.cjs */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const load=(...files)=>{const w={};w.window=w;vm.createContext(w);files.forEach(f=>vm.runInContext(read(f),w,{filename:f}));return w};
let checks=0;
for(const g of ['g6','g8']){
 const U=load(g+'/arabic/content.js').UNITS,B=load(g+'/arabic/ar-banks.js').ARB;
 // Same rule as okVoc in ar.js: the word and meaning hold no brackets, digits or ﷺ, and the meaning has Arabic words.
 for(const u of U)for(const k of ['read','poem']){const s=u.sec[k];if(!s)continue;
  for(const v of s.voc||[]){checks++;const where=`${g} ${u.id} ${k} voc ${JSON.stringify(v)}`;
   assert.ok(v[0]&&v[1],'word and meaning present: '+where);
   assert.ok(!/[()﴾﴿\[\]0-9٠-٩ﷺ]/.test(v[0]+' '+v[1]),'no scan debris: '+where)}
  for(const p of [...(s.paras||[]),...(s.voc||[]).map(v=>v[1])]){checks++;
   assert.ok(!/[ء-يً-ْ][إآ] (?=[ء-ي])/.test(p),`${g} ${u.id}: hamza split from its word: ${p.slice(0,80)}`);
   assert.ok(!/(^|\s|و|ف)هَوَ(\s|$)/.test(p),`${g} ${u.id}: «هَوَ» should be «هُوَ»: ${p.slice(0,80)}`);
   assert.ok(!p.includes('إلِى'),`${g} ${u.id}: «إلِى» should be «إِلى»`)}}
 const ar=read(g+'/arabic/ar.js');assert.match(ar,/const okVoc=/,g+' ar.js filters glossary entries');
 assert.ok((ar.match(/okVoc\(/g)||[]).length>=3&&ar.includes('.filter(okVoc)'),g+' quiz pool, own-unit questions, glossary and matching all use okVoc');
 // The dual relative pronoun in the accusative/genitive (اللذَيْن) is correct Arabic: it may only be a distractor when the case is the nominative.
 for(const x of B.mawsul.filter(x=>x[0].includes('المثنّى'))){checks++;if(/اللذين|اللتين/.test(x[1].slice(1).join(' ').replace(/[ً-ْ]/g,'').replace(/ّ/g,'')))assert.match(x[0],/الرّفع/,g+' mawsul: '+x[0])}
 const mia=B.zaid.find(x=>/مائة|مِئَة/.test(x[0]));checks++;
 assert.ok(mia&&mia[1][0]==='الألف','«مائة»: the bank agrees with the lesson that its alif is written and not pronounced')}
{const U=load('g4/arabic/content.js').UNITS,all=U.flatMap(u=>u.les.flatMap(l=>l.bmc||[]));checks++;
 assert.ok(!all.some(b=>/الهمزة التي تُكتب ولا تُلفظ/.test(b[0])),'g4: hamzat al-wasl is not «written and not pronounced»');
 const wasl=all.find(b=>b[1][b[2]]==='همزة الوصل'&&/تُلفظ إذا بدأنا بها/.test(b[0]));assert.ok(wasl,'g4: hamzat al-wasl defined by its pronunciation at the start of speech')}
{const U=load('g5/arabic/content.js').UNITS,all=U.flatMap(u=>u.les.flatMap(l=>l.bmc||[]));checks++;
 assert.ok(!all.some(b=>/خالدًا بن/.test(b[0])),'g5: no «خالدًا بن الوليد»');
 for(const b of all.filter(b=>/تكوين جملة اسميّة/.test(b[0])&&/الرسّامة|الزهرة/.test(b[0])))assert.ok(!b[1].includes('صبور'),'g5: «صبور» fits a feminine subject too: '+b[0])}
console.log(`PASS arabic-content-fixes: ${checks} checks.`);
