'use strict';
// WCAG AA contrast guard for the colour pairs fixed in P1-2 (grades 1–3, 6 and 8).
// Text under 24px (18.66px bold) needs 4.5:1; large text, icons and focus rings need 3:1.
// Part 1 (always): reads the palette variables straight from the CSS and checks the pairs.
// Part 2 (when jsdom is installed): loads each page's own stylesheets in order, renders the controls
// and measures the colours the cascade really gives them, in the light and the dark theme.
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
function page(dir,theme){const html=read(dir+'/index.html');
 const css=[...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m=>path.join(dir,m[1]));
 const styles=css.map(f=>'<style>'+read(f).replace(/@font-face\{[^}]*\}/g,'').replace(/@import[^;]*;/g,'')+'</style>').join('');
 const vc=new jsdom.VirtualConsole();// jsdom's CSS parser warns about selectors it does not know; they do not affect these rules
 return new jsdom.JSDOM('<!doctype html><html lang="ar" dir="rtl"'+(theme==='dark'?' data-theme="dark"':'')+'><head>'+styles+'</head><body><main id="app" class="page"></main></body></html>',{virtualConsole:vc}).window}
function bgOf(w,el){const layers=[];for(let e=el;e;e=e.parentElement){const cs=w.getComputedStyle(e);let c=parse(cs.backgroundColor);
  const g=(cs.backgroundImage||'').match(/^linear-gradient\((#[0-9a-f]{3,8}|rgba?\([^)]*\)),\s*\1\)$/i);if(g){const t=w.document.createElement('i');t.style.color=g[1];c=parse(t.style.color)||c}
  if(c&&c.a>0){layers.push(c);if(c.a>=1)break}}
 let b={r:255,g:255,b:255,a:1};for(let i=layers.length-1;i>=0;i--)b=over(layers[i],b);return b}
const T=AA,U=UI;
const ui7=[
 ['primary button','<a class="btn" data-m>ابدأ</a>',T],['gold button','<a class="btn gold" data-m>ابدأ</a>',T],['blue button','<a class="btn blue" data-m>ابدأ</a>',T],
 ['red button','<a class="btn red" data-m>ابدأ</a>',T],['secondary button','<a class="btn sec" data-m>ابدأ</a>',T],['ghost button','<a class="btn ghost" data-m>ابدأ</a>',T],
 ['wrong-answer bar button','<div class="checkbar bad"><div class="in"><button class="btn" data-m>متابعة</button></div></div>',T],
 ['right-answer bar button','<div class="checkbar ok"><div class="in"><button class="btn" data-m>متابعة</button></div></div>',T],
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
];
const PROBES={
 'g6/math':ui7,'g8/math':[...ui7,['hint button','<div class="card"><button class="hintlink" data-m>تلميح</button></div>',T],['practice link','<a class="lv-practice" data-m>تدرّب</a>',T],
  ['next button','<div class="lv-nav"><button class="lv-next" data-m>التالي</button></div>',T],['stop narration','<button class="narr-stop" data-m>أوقف</button>',T]],
 'g6/english':[...ui7,['selected segment','<div class="seg"><button class="on" data-m>١</button></div>',T],['selected task tab','<div class="tk-tabs"><a class="on" data-m>قراءة</a></div>',T],['sentence number','<span class="sn1" data-m>1</span>',T],['selected speed','<div class="speed"><button class="on" data-m>عادي</button></div>',T]],
 'g8/english':ui7,
};
const core=[
 ['primary button','<button class="btn" data-m>تحقّق</button>',T],['gold accent button','<button class="btn acc" data-m>أعِد الأخطاء</button>',T],
 ['feedback button (correct)','<div class="fb show ok"><div class="in"><button class="btn ok" data-m>متابعة</button></div></div>',T],
 ['feedback button (wrong)','<div class="fb show bad"><div class="in"><button class="btn bad" data-m>متابعة</button></div></div>',T],
 ['feedback text (correct)','<div class="fb show ok"><div class="in"><b data-m>أحسنت</b></div></div>',T],['feedback text (wrong)','<div class="fb show bad"><div class="in"><b data-m>الإجابة</b></div></div>',T],
 ['plain button','<button class="btn alt" data-m>متابعة</button>',T],['muted text on page','<p class="mut" data-m>نص</p>',T],['muted text on card','<div class="card"><p class="mut" data-m>نص</p></div>',T],
 ['big score (large text)','<div class="card"><div class="big-n" data-m>٩٠٪</div></div>',U],['finished unit node icon','<div class="path"><a class="node done" data-m>x</a></div>',U],
 ['quiz exit icon','<div class="qz"><div class="qbar"><button class="x" data-m>x</button></div></div>',U],
];
for(const d of ['g3/math','g3/arabic','g3/english','g3/science','g6/arabic','g6/science','g8/arabic','g8/science'])PROBES[d]=core;
const bad=[];let measured=0;
for(const [dir,list] of Object.entries(PROBES))for(const theme of ['light','dark']){const w=page(dir,theme),app=w.document.getElementById('app');
 for(const [name,html,min] of list){app.innerHTML=html;const el=app.querySelector('[data-m]'),bg=bgOf(w,el),fg=over(parse(w.getComputedStyle(el).color),bg),r=ratio(fg,bg);measured++;
  if(r<min)bad.push(`${dir} ${theme} ${name}: ${r.toFixed(2)}:1 (needs ${min}:1)`)}}
assert.deepEqual(bad,[],'contrast below WCAG AA:\n'+bad.join('\n'));
console.log(`contrast: ${checks} palette checks and ${measured} cascade measurements passed`);
