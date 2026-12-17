'use strict';
// WCAG AA contrast guard for the colour pairs fixed in P1-2 (grades 1–3, 6 and 8).
// Text under 24px (18.66px bold) needs 4.5:1; large text, icons and focus rings need 3:1.
// Part 1 (always): reads the palette variables straight from the CSS and checks the pairs.
// Part 2 (when jsdom is installed): loads each page's own stylesheets in order, renders the controls
// and measures the colours the cascade really gives them: light and dark theme, phone and desktop widths
// (jsdom ignores @media, so the blocks are unwrapped here), and the hover state of every probe.
// SVG text is measured by its fill against the fill of the knob or badge it sits on.
// Part 3 (jsdom): every @media rule and every state rule (:hover, :disabled, .on, .playing, .sel…) that sets a
// text colour in the stylesheets this work touched is turned into markup from its own selector and measured the
// same way. Pairs still below AA are listed in KNOWN with the reason; anything new, or worse, fails.
// Run: node tests/contrast.cjs   (jsdom: NODE_PATH=/path/to/node_modules)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return{r:parseInt(h.slice(0,2),16),g:parseInt(h.slice(2,4),16),b:parseInt(h.slice(4,6),16),a:1}};
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
const ratio=(a,b)=>{a=typeof a==='string'?hex(a):a;b=typeof b==='string'?hex(b):b;const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const AA=4.5,UI=3;let checks=0;
const need=(fg,bg,min,what)=>{const r=ratio(fg,bg);assert.ok(r>=min,`${what}: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}:1`);checks++};
// custom properties of one rule (":root" or "[data-theme=dark]") in a stylesheet
function vars(file,sel){const css=read(file),out={};const re=new RegExp(sel.replace(/[[\]()=]/g,'\\$&')+'\\{([^}]*)\\}','g');
 for(const m of css.matchAll(re))for(const d of m[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g))out[d[1]]=d[2];return out}

// ---------- 1. palette pairs (static) ----------
for(const dir of ['g6/math','g8/math','g6/english','g8/english']){
 const z=vars(dir+'/zaytoun.css',':root'),zd=vars(dir+'/zaytoun.css','[data-theme=dark]'),t=vars(dir+'/typography.css',':root');
 need('#ffffff',z.g,AA,dir+' white on primary green --g');
 need('#ffffff',z.b,AA,dir+' white on blue --b');
 need('#ffffff',z.p,AA,dir+' white on plum --p (rank and weekly cards)');
 for(const f of ['o','y','r'])need(z['on-warm'],z[f],AA,dir+' dark ink on warm fill --'+f);
 need(z['on-g'],z.g,AA,dir+' --on-g on --g');
 need(zd['on-g'],zd.g,AA,dir+' dark theme --on-g on --g');
 need(zd['on-b'],zd.b,AA,dir+' dark theme --on-b on --b');
 for(const bg of ['bg','bg2','card'])for(const k of ['mut','hint'])need(t[k],z[bg],AA,dir+' --'+k+' text on --'+bg);
 need(z.focus,z.bg,UI,dir+' focus ring on page');need(zd.focus,zd.bg,UI,dir+' dark focus ring on page');
 assert.match(read(dir+'/style.css'),/\.tag\{font-size:11px;background:#f59e0b;color:#1f2b22;/,dir+' amber tag uses dark ink');need('#1f2b22','#f59e0b',AA,dir+' tag');
}
for(const dir of ['g6/arabic','g8/arabic','g6/science','g8/science']){
 const e=vars(dir+'/explore.css',':root');
 need('#ffffff',e.g,AA,dir+' white on primary --g');
 for(const k of ['mut','hint'])for(const bg of ['bg','bg2','card'])need(e[k],e[bg],AA,dir+' --'+k+' on --'+bg);
}
for(const file of ['g3/shared/core.css','g6/arabic/core.css','g6/science/core.css','g8/arabic/core.css','g8/science/core.css']){
 const c=vars(file,':root'),css=read(file);
 assert.match(css,/\.btn\.acc,\[data-theme=dark\] \.btn\.acc\{color:#2d3320\}/,file+' dark ink on the gold accent button');need('#2d3320',c.acc,AA,file+' .btn.acc');
 need('#ffffff',c['ok-d'],AA,file+' feedback button (correct)');need('#ffffff',c['bad-d'],AA,file+' feedback button (wrong)');
 assert.match(css,/:focus-visible\{outline:3px solid var\(--focus,#1d5fa8\)/,file+' focus ring is blue, not the gold accent');
 need('#1d5fa8',c.bg,UI,file+' focus ring on page');need('#8fc1ff','#171a12',UI,file+' dark focus ring');
}
for(const file of ['g1/shared/early.css','g2/shared/early.css']){const m=read(file).match(/\.g1-page :focus-visible\{outline:4px solid (#[0-9a-f]{6})/);assert.ok(m,file+' focus ring');need(m[1],'#f7f8ed',UI,file+' focus ring on page');need(m[1],'#fffdf7',UI,file+' focus ring on paper')}

// ---------- 2. the cascade, measured in jsdom ----------
let jsdom;try{jsdom=require('jsdom')}catch(e){console.log(`contrast: ${checks} palette checks passed (jsdom not installed; cascade checks skipped)`);process.exit(0)}
const parse=c=>{const m=String(c).match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
const over=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
// jsdom applies no @media block and no :hover. Each block is unwrapped for the widths it serves ("phone" = max-width
// blocks, "desktop" = min-width blocks; prefers-color-scheme follows the theme; print is dropped), and :hover,
// :focus-visible, :focus and :active become classes that a probe can switch on.
const STATE={hover:'is-hover','focus-visible':'is-focus-visible',focus:'is-focus',active:'is-active'};
const VARIANTS=['phone','desktop'];
function media(css,theme,variant){let out='',i=0;for(;;){const k=css.indexOf('@media',i);if(k<0)return out+css.slice(i);out+=css.slice(i,k);
 const o=css.indexOf('{',k);let d=1,j=o+1;while(d&&j<css.length){if(css[j]==='{')d++;else if(css[j]==='}')d--;j++}
 const q=css.slice(k+6,o),inner=css.slice(o+1,j-1),scheme=q.match(/prefers-color-scheme:\s*(dark|light)/);
 const keep=/print/.test(q)?false:scheme?scheme[1]===theme:/max-width/.test(q)&&!/min-width/.test(q)?variant==='phone':/min-width/.test(q)?variant==='desktop':true;
 if(keep)out+=media(inner,theme,variant);i=j}}
const prep=(css,theme,variant)=>media(css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/@font-face\{[^}]*\}/g,'').replace(/@import[^;]*;/g,''),theme,variant)
 .replace(/:(hover|focus-visible|focus|active)\b(?![\w-])/g,(m,x)=>'.'+STATE[x]);
const sheets=dir=>[...read(dir+'/index.html').matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m=>path.join(dir,m[1]));
const pages={};
function page(dir,theme,variant){const key=dir+theme+variant;if(pages[key])return pages[key];
 const styles=sheets(dir).map(f=>'<style>'+prep(read(f),theme,variant)+'</style>').join('');
 const vc=new jsdom.VirtualConsole();// jsdom's CSS parser warns about selectors it does not know; they do not affect these rules
 return pages[key]=new jsdom.JSDOM('<!doctype html><html lang="ar" dir="rtl"'+(theme==='dark'?' data-theme="dark"':'')+'><head>'+styles+'</head><body><main id="app" class="page"></main></body></html>',{virtualConsole:vc}).window}
function bgOf(w,el){const layers=[];for(let e=el;e;e=e.parentElement){const cs=w.getComputedStyle(e);let c=parse(cs.backgroundColor);
  const g=(cs.backgroundImage||'').match(/^linear-gradient\((#[0-9a-f]{3,8}|rgba?\([^)]*\)),\s*\1\)$/i);if(g){const t=w.document.createElement('i');t.style.color=g[1];c=parse(t.style.color)||c}
  if(c&&c.a>0){layers.push(c);if(c.a>=1)break}}
 let b={r:255,g:255,b:255,a:1};for(let i=layers.length-1;i>=0;i--)b=over(layers[i],b);return b}
// text below 24px (18.66px bold) needs 4.5:1; probes marked U (icons, large text, UI parts) need 3:1
const large=cs=>{const px=parseFloat(cs.fontSize),wt=+cs.fontWeight||(cs.fontWeight==='bold'?700:400);return px>=24||(wt>=700&&px>=18.66)};
function measure(w,el,shape){const cs=w.getComputedStyle(el);
 if(shape){const fg=parse(cs.fill),sc=parse(w.getComputedStyle(shape).fill),bg=sc&&sc.a<1?over(sc,bgOf(w,shape)):sc;return{r:fg&&bg?ratio(over(fg,bg),bg):0,large:large(cs)}}
 const bg=bgOf(w,el);return{r:ratio(over(parse(cs.color),bg),bg),large:large(cs)}}
const T=AA,U=UI;
const ui7=[
 ['primary button','<a class="btn" data-m>ابدأ</a>',T],['gold button','<a class="btn gold" data-m>ابدأ</a>',T],['blue button','<a class="btn blue" data-m>ابدأ</a>',T],
 ['red button','<a class="btn red" data-m>ابدأ</a>',T],['secondary button','<a class="btn sec" data-m>ابدأ</a>',T],['ghost button','<a class="btn ghost" data-m>ابدأ</a>',T],
 ['disabled check button','<button class="btn off" disabled data-m>تحقّق</button>',T],
 ['wrong-answer bar button','<div class="checkbar bad"><div class="in"><button class="btn" data-m>متابعة</button></div></div>',T],
 ['right-answer bar button','<div class="checkbar ok"><div class="in"><button class="btn" data-m>متابعة</button></div></div>',T],
 ['wrong-answer bar title','<div class="checkbar bad"><div class="in"><div class="sheet"><span class="sh-ic"></span><div><div class="sh-t" data-m>الإجابة الصحيحة:</div></div></div></div></div>',T],
 ['wrong-answer bar answer','<div class="checkbar bad"><div class="in"><div class="sheet"><div><div class="sh-b"><b data-m>٤</b></div></div></div></div></div>',T],
 ['right-answer bar title','<div class="checkbar ok"><div class="in"><div class="sheet"><div><div class="sh-t" data-m>أحسنت!</div></div></div></div></div>',T],
 ['finished path node icon','<div class="path"><a class="pn done" style="--c:#58cc02;--cd:#58a700"><span class="disc" data-m>x</span></a></div>',U],
 ['notification badge','<a class="card tap tile"><em class="nbadge" data-m>3</em></a>',T],['wrong step badge','<span class="bl-st bad" data-m>3</span>',T],['right step badge','<span class="bl-st ok" data-m>3</span>',T],
 ['amber tag','<h2>عنوان <span class="tag" data-m>جديد</span></h2>',T],['dialogue bubble','<div class="dlg a"><div class="bub" data-m>مرحبًا</div></div>',T],
 ['rank card','<div class="rankcard"><b data-m>المستوى</b></div>',T],['weekly card','<div class="card weekly"><p data-m>نص</p></div>',T],
 ['tile icon','<a class="card tap tile"><span class="tile-ic" data-m>x</span></a>',U],['adventure icon','<a class="card"><span class="adv-ic" data-m>x</span></a>',U],
 ['dialogue avatar','<div class="dlg"><span class="dlg-av ab" data-m>أ</span></div>',T],
 ['hint text on page','<p style="color:var(--hint)" data-m>تلميح</p>',T],['hint text on card','<div class="card"><p style="color:var(--hint)" data-m>تلميح</p></div>',T],
 ['hint text on bg2','<div style="background:var(--bg2)"><p style="color:var(--hint)" data-m>تلميح</p></div>',T],
 ['muted text on page','<p class="muted" data-m>نص</p>',T],['muted text on card','<div class="card"><p class="muted" data-m>نص</p></div>',T],
 ['muted text on bg2','<div style="background:var(--bg2)"><p class="muted" data-m>نص</p></div>',T],
 ['lesson exit icon','<div class="ltop"><a class="x" data-m>x</a></div>',U],['streak count (off)','<span class="pill streak"><span class="flame off"></span><b data-m>0</b></span>',T],
 // review round 1 (R11 P1-1): the pairs it found outside the first probe list
 ['leaderboard "me" row','<ol class="lb"><li class="me" data-m>أنا</li></ol>',T],
 ['hearts count in the lesson bar','<div class="ltop"><span class="hearts" id="lh" data-m>٣</span></div>',T],
 ['hearts pill','<span class="pill hearts" data-m>٣</span>',T],['hearts pill count','<span class="pill hearts"><b data-m>٣</b></span>',T],
 ['wrong-answer feedback text','<div class="fb bad" data-m>الإجابة الصحيحة</div>',T],['wrong choice','<div class="choices"><button class="choice bad" data-m>٣</button></div>',T],
 ['right-answer feedback text','<div class="fb ok" data-m>صحيح</div>',T],['right choice','<div class="choices"><button class="choice ok" data-m>٣</button></div>',T],
 ['selected choice','<div class="choices"><button class="choice sel" data-m>٣</button></div>',T],['hint feedback','<div class="fb hint" data-m>تلميح</div>',T],
 ['book page reference','<span class="pgref" data-m>ص ٣</span>',T],['step number','<span class="st-num" data-m>١</span>',T],
 ['story banner title','<div class="banner"><div class="banner-t"><h2 data-m>قصة</h2></div></div>',T],['story banner line','<div class="banner"><div class="banner-t"><span data-m>قصة</span></div></div>',T],
];
const PROBES={
 'g6/math':ui7,
 'g8/math':[...ui7,['hint button','<div class="card"><button class="hintlink" data-m>تلميح</button></div>',T],['practice link','<a class="lv-practice" data-m>تدرّب</a>',T],
  ['next button','<div class="lv-nav"><button class="lv-next" data-m>التالي</button></div>',T],['stop narration','<button class="narr-stop" data-m>أوقف</button>',T],
  ['number-line knob value','<svg><circle r="17" class="nl-knob" data-s></circle><text class="nl-kt" data-m>٣</text></svg>',T]],
 'g6/english':[...ui7,['selected segment','<div class="seg"><button class="on" data-m>١</button></div>',T],['selected task tab','<div class="tk-tabs"><a class="on" data-m>قراءة</a></div>',T],['sentence number','<span class="sn1" data-m>1</span>',T],['selected speed','<div class="speed"><button class="on" data-m>عادي</button></div>',T],
  ['missed syllable','<span class="sy miss" data-m>ba</span>',T]],
 'g8/english':[...ui7,['missed syllable','<span class="sy miss" data-m>ba</span>',T]],
};
for(const d of ['g6/math','g8/math'])PROBES[d]=[...PROBES[d],['balance unknown box','<svg><rect width="24" height="24" class="b-x" data-s></rect><text class="b-xt" data-m>س</text></svg>',T],
 ...['untested','learning','mastered'].map(st=>['lesson row call to action ('+st+')',`<a class="lesson-row"><span class="lesson-cta lesson-cta-${st}" data-m>ابدأ</span></a>`,T])];
const core=[
 ['primary button','<button class="btn" data-m>تحقّق</button>',T],['gold accent button','<button class="btn acc" data-m>أعِد الأخطاء</button>',T],
 ['feedback button (correct)','<div class="fb show ok"><div class="in"><button class="btn ok" data-m>متابعة</button></div></div>',T],
 ['feedback button (wrong)','<div class="fb show bad"><div class="in"><button class="btn bad" data-m>متابعة</button></div></div>',T],
 ['feedback text (correct)','<div class="fb show ok"><div class="in"><b data-m>أحسنت</b></div></div>',T],['feedback text (wrong)','<div class="fb show bad"><div class="in"><b data-m>الإجابة</b></div></div>',T],
 ['plain button','<button class="btn alt" data-m>متابعة</button>',T],['muted text on page','<p class="mut" data-m>نص</p>',T],['muted text on card','<div class="card"><p class="mut" data-m>نص</p></div>',T],
 ['big score (large text)','<div class="card"><div class="big-n" data-m>٩٠٪</div></div>',U],['finished unit node icon','<div class="path"><a class="node done" data-m>x</a></div>',U],
 ['quiz exit icon','<div class="qz"><div class="qbar"><button class="x" data-m>x</button></div></div>',U],
 // review round 1 (R11 P1-1)
 ['selected chip','<div class="chips"><a class="chip on" data-m>الكل</a></div>',T],['selected section tab','<div class="tabsec"><a class="on" data-m>الدروس</a></div>',T],
 ['lesson node','<div class="path"><a class="node" data-m>١</a></div>',U],['unit band','<div class="unit-band" data-m><b>الوحدة</b></div>',T],['unit band link','<div class="unit-band"><a data-m>ابدأ</a></div>',T],
 ['listen button (idle)','<button class="say" data-m>x</button>',U],['listen button (playing)','<button class="say playing" data-m>x</button>',U],
 ['tag','<span class="tag" data-m>جديد</span>',T],['selected tab','<nav class="tabs"><a class="on" data-m>الرئيسية</a></nav>',T],
 ['selected option','<div class="opts"><button class="opt sel" data-m>نص</button></div>',T],['right option','<div class="opts"><button class="opt ok" data-m>نص</button></div>',T],['wrong option','<div class="opts"><button class="opt bad" data-m>نص</button></div>',T],
];
for(const d of ['g3/math','g3/arabic','g3/english','g3/science','g6/arabic','g6/science','g8/arabic','g8/science'])PROBES[d]=core;
const bad=[];let measured=0;
for(const [dir,list] of Object.entries(PROBES))for(const theme of ['light','dark'])for(const variant of VARIANTS){const w=page(dir,theme,variant),app=w.document.getElementById('app');
 for(const [name,html,min] of list){app.innerHTML=html;const el=app.querySelector('[data-m]'),shape=app.querySelector('[data-s]');
  for(const hover of [false,true]){if(hover){if(shape)break;for(let e=el;e&&e!==app;e=e.parentElement)e.classList.add('is-hover')}
   const {r}=measure(w,el,shape);measured++;if(!(r>=min))bad.push(`${dir} ${theme} ${variant}${hover?' hover':''} ${name}: ${r.toFixed(2)}:1 (needs ${min}:1)`)}}}
assert.deepEqual(bad,[],'contrast below WCAG AA:\n'+bad.join('\n'));

// ---------- 3. every @media rule and state rule in the touched stylesheets ----------
// Markup is built from the rule's own selector (tags, classes, ids, attributes, :disabled/:checked, descendant and
// child combinators; the leading [data-theme=dark] picks the theme). Rules that set only a background, pseudo-elements
// (::before/::after cannot be measured in jsdom) and selectors that cannot be built are counted as skipped.
const TOUCHED=['g3/shared/core.css','g6/arabic/core.css','g6/arabic/explore.css','g6/science/core.css','g6/science/explore.css','g8/arabic/core.css','g8/arabic/explore.css','g8/science/core.css','g8/science/explore.css',
 ...['g6/math','g8/math','g6/english','g8/english'].flatMap(d=>['style.css','ui7.css','zaytoun.css','typography.css'].map(f=>d+'/'+f)),'g6/math/lesson-visuals.css','g8/math/lesson-visuals.css','g6/math/units.css','g8/math/units.css','g6/english/en.css','g8/english/en.css'];
const SWEEP_DIRS=['g3/math','g6/arabic','g6/science','g8/arabic','g8/science','g6/math','g8/math','g6/english','g8/english'];
const STATE_RULE=/:(hover|focus|focus-visible|active|disabled|checked)\b|\[disabled\]|\.(on|playing|sel|active|selected|off|done|cur|current|ok|bad|hl|miss|me|wrong|right)\b/;
const topSplit=s=>{const out=[];let d=0,cur='';for(const c of s){if(c==='('||c==='[')d++;else if(c===')'||c===']')d--;if(c===','&&!d){out.push(cur.trim());cur=''}else cur+=c}if(cur.trim())out.push(cur.trim());return out};
function mediaSelectors(css){const set=new Set();css=css.replace(/\/\*[\s\S]*?\*\//g,'');let i=0;while((i=css.indexOf('@media',i))>=0){const o=css.indexOf('{',i);let d=1,j=o+1;while(d&&j<css.length){if(css[j]==='{')d++;else if(css[j]==='}')d--;j++}
 if(!/print/.test(css.slice(i,o)))for(const m of css.slice(o+1,j-1).matchAll(/([^{}@]+)\{([^{}]*)\}/g))topSplit(m[1]).forEach(x=>set.add(x));i=j}return set}
function build(sel){// one selector -> {html, theme} or {skip}
 let theme=null;const toks=[];let cur='',d=0;
 for(let i=0;i<sel.length;i++){const c=sel[i];if(c==='('||c==='[')d++;else if(c===')'||c===']')d--;
  if(!d&&/[\s>+~]/.test(c)){if(cur){toks.push(cur);cur=''}let comb=' ';while(i<sel.length&&/[\s>+~]/.test(sel[i])){if(sel[i]!==' ')comb=sel[i];i++}i--;toks.push({comb});continue}cur+=c}
 if(cur)toks.push(cur);
 const comps=toks.filter(t=>typeof t==='string'),combs=toks.filter(t=>typeof t!=='string').map(t=>t.comb);
 while(comps.length>1){const c0=comps[0];if(/^(html)?\[data-theme=["']?dark["']?\]$/.test(c0))theme='dark';else if(!/^(html|body|:root|main|#app|\.page)$/.test(c0))break;comps.shift();combs.shift()}
 if(/data-theme|::|:has\(|:not\([^)]*[ >]/.test(comps.join(' ')))return{skip:'not buildable'};
 const el=(c,inner,last)=>{const re=/^([a-zA-Z][\w-]*|\*)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:[~^$*|]?=["']?([^\]"']*)["']?)?\]|:([\w-]+)(\((?:[^()]|\([^()]*\))*\))?/g;
  let tag='',cls=[],id='',attrs=[],m,pos=0;while((m=re.exec(c))&&m.index===pos){pos=re.lastIndex;
   if(m[1])tag=m[1]==='*'?'':m[1];else if(m[2])cls.push(m[2]);else if(m[3])id=m[3];else if(m[4])attrs.push([m[4],m[5]||'']);else if(m[6]==='disabled'||m[6]==='checked')attrs.push([m[6],''])}
  if(pos!==c.length||/^(svg|text|tspan|circle|rect|path|g|line|ellipse|polygon)$/.test(tag))return null;tag=tag||'div';
  const at=(id?` id="${id}"`:'')+(cls.length?` class="${cls.join(' ')}"`:'')+attrs.map(([k,v])=>` ${k}="${v}"`).join('')+(last?' data-m':'');
  return /^(input|img|br|hr)$/.test(tag)?`<${tag}${at} value="نص">`:`<${tag}${at}>${inner}</${tag}>`};
 let html=el(comps[comps.length-1],'نص ١٢',true);if(!html)return{skip:'not buildable'};
 for(let k=comps.length-2;k>=0;k--){const sib=combs[k]==='+'||combs[k]==='~',h=el(comps[k],sib?'':html,false);if(!h)return{skip:'not buildable'};html=sib?'<div>'+h+html+'</div>':h}
 return{html,theme}}
// icon-only controls and glyphs (3:1, WCAG 1.4.11), recognised by the selector's last part
const ICON=/(?:\.[\w-]*-ic|\.ic|\.say|\.mini|\.lesson-mark|\.brand-symbol|\bi)(?:\.[\w-]+|\[[^\]]*\]|:[\w-]+)*$/;
// where a rule's element only ever appears inside a coloured parent that its selector does not name
const CONTEXT=[[/^\.(brand|mini)\b/,'<header class="top"><div class="top-row">','</div></header>']];
// still below AA after this work, with the reason (key: stylesheet name, selector, theme; value: [ratio measured here, reason])
const IMG='text over the home-page illustration (an <img> under a gradient); its real contrast depends on the picture, so it is measured here against the page and needs a visual check';
const KNOWN={
 'zaytoun.css .garden-copy h2 dark':[1.62,IMG],'zaytoun.css .garden-copy p dark':[2.8,IMG],'typography.css .garden-copy p dark':[2.8,IMG],
 'typography.css .world-copy p dark':[2.8,IMG],'typography.css .world-copy p light':[3.97,IMG],'typography.css .detective-copy p dark':[2.8,IMG],'typography.css .detective-copy p light':[3.16,IMG],
 'typography.css .hero-footnote dark':[2.8,IMG],'zaytoun.css .story-card p light':[3.85,IMG],'zaytoun.css .story-card p dark':[3.85,IMG],
 'zaytoun.css .story-tag light':[3.49,IMG],'zaytoun.css .story-tag dark':[1.18,IMG],'zaytoun.css .art-caption dark':[4.23,IMG],
 'typography.css .lab-spotlight p light':[2.94,IMG],'typography.css .lab-spotlight p dark':[2.94,IMG],'typography.css .experiment-name light':[3.14,IMG],
 'style.css .badge.on .medal-ic dark':[2.7,'drawn on the medal\'s own light inner circle (#fff7e0, 4.69:1 there) in both themes; measured here against the dark card'],
};
const sweep={measured:0,skipped:0,fail:[],known:new Set()};
for(const dir of SWEEP_DIRS){const own=sheets(dir).filter(f=>TOUCHED.includes(f.split(path.sep).join('/')));
 for(const theme of ['light','dark'])for(const variant of VARIANTS){const w=page(dir,theme,variant),app=w.document.getElementById('app');
  for(const f of own){const raw=read(f),inMedia=mediaSelectors(raw),css=prep(raw,theme,variant);
   for(const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)){if(!/(^|;)\s*color\s*:/.test(m[2]))continue;
    for(const sel of topSplit(m[1])){const orig=sel.replace(/\.is-(hover|focus-visible|focus|active)\b/g,(x,s)=>':'+s);
     if(!inMedia.has(orig)&&!STATE_RULE.test(orig))continue;
     const b=build(sel);if(b.skip){sweep.skipped++;continue}if(b.theme==='dark'&&theme!=='dark')continue;
     const ctx=CONTEXT.find(c=>c[0].test(orig));app.innerHTML=ctx?ctx[1]+b.html+ctx[2]:b.html;
     const el=app.querySelector('[data-m]');let hit=false;try{hit=el.matches(sel)}catch(e){}if(!hit){sweep.skipped++;continue}
     const {r,large:lg}=measure(w,el),min=lg||ICON.test(orig)?UI:AA;sweep.measured++;if(r>=min)continue;
     const key=path.basename(f)+' '+orig+' '+theme;if(KNOWN[key]&&r>=KNOWN[key][0]-0.01){sweep.known.add(key);continue}
     sweep.fail.push(`${f} ${variant} ${theme}: ${orig} ${r.toFixed(2)}:1 (needs ${min}:1)`)}}}}}
const fails=[...new Set(sweep.fail)];
assert.deepEqual(fails,[],'state or @media rules below WCAG AA:\n'+fails.join('\n'));
for(const k of Object.keys(KNOWN))assert.ok(sweep.known.has(k),'KNOWN entry no longer fails or no longer exists; remove it: '+k);
console.log(`contrast: ${checks} palette checks, ${measured} cascade measurements (phone and desktop, light and dark, with hover) and ${sweep.measured} state/@media rule measurements passed; ${Object.keys(KNOWN).length} known pairs listed with reasons; ${sweep.skipped} rule selectors could not be built`);
