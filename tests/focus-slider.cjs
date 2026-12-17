'use strict';
// Keyboard focus and the grade 8 number-line slider (P1-7, P1-8).
// 1) every page family shows a visible :focus-visible ring on links, buttons, inputs, tabs, sliders and [tabindex];
//    no control removes its outline without a replacement.
// 2) the draggable number-line point is a real slider: name, min/max/now, Arabic value text, arrows, Page keys, Home/End.
// Run: node tests/focus-slider.cjs   (part 2 needs jsdom: NODE_PATH=/path/to/node_modules)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++};

// ---------- 1. focus rings (static) ----------
for(const d of ['g6/math','g8/math','g6/english','g8/english']){
 const z=read(d+'/zaytoun.css');
 for(const s of ['a','button','input','select','textarea','summary','[tabindex]','[role=button]','[role=slider]','[role=tab]'])
  ok(z.includes(s+':focus-visible'),`${d}/zaytoun.css: ${s} has a focus ring`);
 ok(/\[role=tab\]:focus-visible\{outline:3px solid var\(--focus,#1d5fa8\)/.test(z),d+' ring is 3px blue, not the gold accent');
 ok(/\[data-theme=dark\] :is\(a,button,summary,\[role=tab\]\):focus-visible\{outline-color:#8fc1ff!important\}/.test(z),d+' dark ring overrides the shared comfort.css ring');
 const st=read(d+'/style.css');
 // SVG controls draw their own ring because outline is not painted on SVG groups in every browser
 ok(/\.nl-marker\{[^}]*outline:none\}/.test(st)&&/\.nl-marker:focus-visible \.nl-knob\{stroke:/.test(st),d+' number-line point gets a stroke ring');
 ok(/\.star\{[^}]*outline:none\}/.test(st)&&/\.star:focus-visible \.hit\{stroke:/.test(st),d+' star map gets a stroke ring');
}
for(const f of ['g3/shared/core.css','g6/arabic/core.css','g8/arabic/core.css','g6/science/core.css','g8/science/core.css']){
 const c=read(f);ok(/(?:^|[}\n])\:focus-visible\{outline:3px solid var\(--focus,#1d5fa8\)/.test(c),f+' global ring');
 ok(/\[data-theme=dark\]\{--focus:#8fc1ff\}/.test(c),f+' light ring in dark theme');
 if(c.includes('.field input[type=password]{'))ok(c.includes('.field input[type=password]:focus-visible{outline:3px solid'),f+' password field keeps a ring');
}
for(const f of ['g1/shared/early.css','g2/shared/early.css'])ok(/\.g1-page :focus-visible\{outline:4px solid #9a5d12/.test(read(f)),f+' darker amber ring');
// outline:none / 0 is only allowed where something else shows focus
const allowed=/^(main:focus|main:focus,main:focus-visible|#app:focus|\.g1-step-text:focus:not\(:focus-visible\)|\.g3-recall:focus:not\(:focus-visible\)|\.nl-marker|\.star|\.field input\[type=password\])$/;
const files=['g1/shared/early.css','g2/shared/early.css','g3/shared/core.css','g3/shared/g3.css'];
for(const g of ['g6','g8'])for(const s of fs.readdirSync(path.join(root,g)))if(fs.statSync(path.join(root,g,s)).isDirectory())
 for(const f of fs.readdirSync(path.join(root,g,s)))if(f.endsWith('.css'))files.push(`${g}/${s}/${f}`);
for(const f of files){if(!fs.existsSync(path.join(root,f)))continue;
 for(const m of read(f).matchAll(/([^{}]+)\{[^}]*outline:\s*(?:none|0)\s*[;}]/g))ok(allowed.test(m[1].trim()),`${f}: "${m[1].trim()}" removes the focus outline`)}

// ---------- 2. number-line slider (jsdom) ----------
let jsdom;try{jsdom=require('jsdom')}catch(e){console.log(`focus-slider: ${checks} static checks passed (jsdom not installed; slider checks skipped)`);process.exit(0)}
const html=read('g8/math/index.html');ok(/<script src="numerals\.js[^"]*"><\/script>[\s\S]*<script src="lab\.js/.test(html),'g8 maths loads the Arabic numerals before the lab');
const w=new jsdom.JSDOM('<!doctype html><html lang="ar" dir="rtl"><body><div id="r"></div></body></html>',{runScripts:'outside-only',pretendToBeVisual:true}).window;
w.ICON=()=>'';w.eval(read('g8/math/numerals.js'));w.eval(read('g8/math/lab.js'));
const T=w.LAB.T.nl,r=w.document.getElementById('r');r.innerHTML=T.html();
const rewards=[];T.init(r,{reward:(n)=>rewards.push(n),miss(){}});
const m=r.querySelector('#nlm');
ok(m.getAttribute('role')==='slider'&&m.getAttribute('tabindex')==='0','point is a focusable slider');
ok(m.getAttribute('aria-label')==='النقطة على خط الأعداد','slider has an Arabic name');
ok(m.getAttribute('aria-describedby')==='nlq'&&r.querySelector('#nlq').textContent.length>0,'slider is described by the question');
assert.equal(m.getAttribute('aria-valuemin'),'-10');assert.equal(m.getAttribute('aria-valuemax'),'10');
const key=k=>{const e=new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true});m.dispatchEvent(e);return e.defaultPrevented};
const now=()=>+m.getAttribute('aria-valuenow'),tx=()=>m.getAttribute('transform');
ok(key('Home')&&now()===-10,'Home goes to −10');assert.equal(m.getAttribute('aria-valuetext'),'سالب ١٠');assert.equal(tx(),'translate(20,0)');
ok(key('ArrowRight')&&now()===-9,'ArrowRight adds one');ok(key('ArrowUp')&&now()===-8,'ArrowUp adds one');
ok(key('ArrowLeft')&&now()===-9,'ArrowLeft takes one');ok(key('ArrowDown')&&now()===-10,'ArrowDown takes one');
ok(key('ArrowLeft')&&now()===-10,'cannot go below −10');
ok(key('PageUp')&&now()===-5,'PageUp moves five');ok(key('PageUp')&&key('PageUp')&&now()===5,'PageUp again');
assert.equal(m.getAttribute('aria-valuetext'),'٥');ok(key('PageDown')&&now()===0,'PageDown moves five');assert.equal(m.getAttribute('aria-valuetext'),'صفر');
ok(key('End')&&now()===10,'End goes to 10');assert.equal(tx(),'translate(620,0)');ok(key('ArrowRight')&&now()===10,'cannot go above 10');
ok(!key('a')&&now()===10,'other keys are left to the page');
ok(r.querySelector('#nlmt').textContent==='10','visible label follows the value');
// answer by keyboard alone: the question says a and b, the answer is a + b
const q=r.querySelector('#nlq').textContent.replace(/−/g,'-'),start=+r.querySelector('#nlstart').getAttribute('cx');
const a=(start-20)/30-10;let b;const n=q.match(/احسب: (-?\d+) \+ \(?(-?\d+)\)?/);
if(n)b=+n[2];else{const k=q.match(/(ارتفعت|انخفضت|صعد|نزل) (\d+)/);b=(/ارتفعت|صعد/.test(k[1])?1:-1)*+k[2]}
key('Home');for(let i=-10;i<a+b;i++)key('ArrowRight');r.querySelector('#nlc').click();
ok(rewards.length===1,'keyboard-only answer is accepted ('+q+')');
console.log(`focus-slider: ${checks} checks passed`);
