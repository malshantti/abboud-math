/* Phase 1: a math line reads from right to left, as the textbooks print it.
   With a left-to-right wrapper «(12 − 4) ÷ 2 + 6» showed as «2 + 6 ÷ (4 − 12)», «−2س» as «2−س», and «(−8، 1)» as «(−1، 8)».
   Run: node tests/math-direction.cjs   (the fraction part needs jsdom, which CI installs) */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const RLI='\u2067',LRI='\u2066',PDI='\u2069';let checks=0;const ok=(c,m)=>{checks++;assert.ok(c,m)};

// ── grades 6 and 8: every line of the board, the teaching game and the detective game goes through mx() ──
for(const g of ['g6','g8']){
 const mtSrc=read(g+'/math/app.js').match(/const mt=s=>.*?;window\.MT=mt;/)[0],mxSrc=read(g+'/math/v4.js').match(/const mx=t=>`.*?`;/)[0];
 const w={esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')};w.window=w;vm.createContext(w);vm.runInContext(mtSrc+mxSrc+'window.mx=mx;',w);
 ok(w.mx('(12 − 4) ÷ 2 + 6')==='<span class="mx" dir="rtl">(12 − 4) ÷ 2 + 6</span>',g+': a line is right to left');
 ok(w.MT('−2س').startsWith('<bdi class="m" dir="rtl">−2</bdi>'),g+': the minus stays with its number');
 ok(/<bdi class="m" dir="ltr">√16<\/bdi>/.test(w.mx('الوتر = √16')),g+': a root keeps its own direction');
 for(const f of ['style.css','ui7.css'])for(const m of read(g+'/math/'+f).matchAll(/(?:^|[},])\s*(?:bdi)?\.mx?\s*\{([^}]*)\}/g))ok(!/direction\s*:/.test(m[1]),`${g}/math/${f}: CSS must not override the direction: ${m[0]}`);
 ok(/class="bl-in" dir="rtl"/.test(read(g+'/math/v4.js')),g+': the read-back field has the same order as the problem')}

// ── grades 4, 5, 7: generated expressions are isolated right to left; only a mixed number («٣ ٢/٥») is left to right ──
for(const g of ['g4','g5','g7']){const w={APP:new Proxy({},{get:()=>()=>''})};w.window=w;vm.createContext(w);for(const f of ['ar-count.js',g+'/math/mgen.js',g+'/math/mgen2.js'])vm.runInContext(read(f),w,{filename:f});
 let signed=0;
 for(const k of Object.keys(w.MG))for(let i=0;i<60;i++){let q;try{q=w.MG[k]()}catch(e){break}
  for(const s of [q.q,...q.o]){for(const m of String(s).matchAll(new RegExp(LRI+'([^'+PDI+RLI+LRI+']*)'+PDI,'g')))ok(/^\d+ (<span class="frac"|\d+\/\d+$)/.test(m[1]),`${g} ${k}: only a mixed number is left to right: ${m[1].slice(0,60)}`);
   if(new RegExp(RLI+'[^'+PDI+']*[-−(]').test(s))signed++}}
 ok(signed>200,`${g}: signed expressions were generated: ${signed}`)}

// ── English subjects: an English sentence starts at the left ──
// dir="auto" does not work in les.js: digits() puts every Latin run in <bdi>, and auto skips <bdi>, so it only sees the Arabic part
for(const g of ['g4','g5','g7']){const s=read(g+'/english/les.js');ok(s.includes('style="direction:ltr;text-align:left"'),g+': worked examples in English read from the left');ok(!/<p'[^;]*dir="auto"/.test(s),g+': no dir=auto on worked examples')}
ok(/\.qq,\.opt,\.chips \.chip,\.card li\{unicode-bidi:plaintext\}/.test(read('g3/english/en-audio.css').replace(/\s*([{},])\s*/g,'$1')),'g3: questions and options take the direction of their text');

// ── grades 4, 5, 7: a written fraction becomes a stacked one ──
let JSDOM=null;try{JSDOM=require('jsdom').JSDOM}catch(e){console.log('SKIP fraction part: jsdom is not installed')}
if(JSDOM)for(const g of ['g4','g5','g7']){const src=read(g+'/math/core.js');const w=new JSDOM('<div id="a" dir="rtl"></div>',{runScripts:'outside-only'}).window;
 w.eval(src.match(/const DIG=.*/)[0]+'\n'+src.slice(src.indexOf('function digits(root)'),src.indexOf('\n',src.indexOf('node.replaceWith(out)')))+'\nwindow.digits=digits;');
 const a=w.document.getElementById('a'),show=h=>{a.innerHTML=h;w.digits(a);w.digits(a);return a};
 const F=(n,d)=>`<span class="frac" role="math" aria-label="${n} على ${d}"><span>${n}</span><span>${d}</span></span>`;
 const is=(h,x)=>{checks++;assert.equal(show(h).innerHTML,x,g+': '+h)};
 is('الناتج: 1 1/24.',`الناتج: ${LRI}١ ${F('١','٢٤')}${PDI}.`);
 is('3/4 + 1/2 = 1 1/4',`${F('٣','٤')} + ${F('١','٢')} = ${LRI}١ ${F('١','٤')}${PDI}`);
 is('فالعدد 1 و4/8.',`فالعدد ١ و${F('٤','٨')}.`);
 is('كم/س، 3 / 5، 1/2/2026','كم/س، ٣ / ٥، ١/٢/٢٠٢٦');
 is('<div class="big-n">3/17</div>','<div class="big-n">٣/١٧</div>');
 is('<svg><text>1/2</text></svg>','<svg><text>١/٢</text></svg>');
 is('<span dir="ltr">1/2</span>','<span dir="ltr">1/2</span>')}
console.log(`PASS math-direction: ${checks} checks.`);
