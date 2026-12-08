'use strict';
// G3 home page follows the grade 6 dashboard: the shared side panel (shell.js), a plain top bar, the next lesson over the
// garden picture, quick links, the units map, and the «قطاف اليوم» / «شجرتك تكبر» cards.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const AR=s=>String(s).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
function home(state,name){
 const S=Object.assign({xp:0,streak:0,done:{},seen:{},days:{}},state);
 const app={S,R:{},esc:String,ar:AR,ic:n=>'<i data-ic="'+n+'"></i>',quiz(){},shuffle:a=>a,pick:a=>a[0],save(){},$:()=>null,$$:()=>[],
  mastery:d=>({lessons:Object.values(d||{}).filter(x=>x>=70).length,total:60}),today:()=>'2026-12-8',LV:['بذرة','برعم','شتلة','غصن','شجيرة','شجرة','زيتونة','بستان'],
  lvl:()=>{let l=1,need=100,x=S.xp;while(x>=need){x-=need;l++;need=Math.round(need*1.25)}return{l,x,need}}};
 const c={window:{APP:app,CFG:{subject:'math'}},localStorage:{getItem:k=>k==='bustan_student_name'?name||'':null}};c.window.window=c.window;vm.createContext(c);
 vm.runInContext(read('g3/math/content.js'),c);vm.runInContext(read('g3/math/content-p2.js'),c);c.window.G3X={};
 vm.runInContext(read('g3/shared/g3.js'),c);return {html:app.R.home(),G:c.window.G3}}
// a new student: placement offered as a footnote, the first lesson to start, an empty ring
let {html,G}=home({},'سلمى');const L=G.units.flatMap(u=>u.les);
for(const k of ['class="g3-dash"','class="welcome-row"','class="dashboard-grid"','class="garden-hero"','class="quick-actions"','class="growth-column"','class="daily-card"','class="level-card"','id="g3-map"'])assert.ok(html.includes(k),'home has '+k);
assert.ok(html.includes('أهلًا سلمى'),'greets the student by name');
assert.ok(html.includes('src="../shared/img/zaytoun-garden-v2.webp"'));
assert.ok(html.includes('class="garden-cta" href="#/u/'+L[0].id+'">ابدأ الدرس'),'first lesson to start');
assert.ok(html.includes('class="hero-footnote" href="#/place"'),'placement test offered');
assert.ok(html.includes('الدرس التالي<em> · الوحدة الأولى</em>'),'unit part of the label can be dropped on narrow cards');
assert.ok(!html.includes('g3-place')&&!html.includes('class="card hero"'),'old hero and placement card removed');
assert.ok(html.includes('--progress:0deg')&&html.includes('بقي لك ٥٠ نقطة'));
assert.equal((html.match(/class="unit-band /g)||[]).length,G.units.length,'every unit on the map');
for(const h of ['#/basics','#/play','#/lab'])assert.ok(html.includes('class="quick-action" href="'+h+'"'));
// part way: the next lesson is the first one not mastered; today's points fill the ring; the level card counts up
const done={};done[L[0].id]=90;done[L[1].id]=40;
({html}=home({xp:130,streak:3,done,days:{'2026-12-8':25},seen:{place:'skip'}}));
assert.ok(html.includes('href="#/u/'+L[1].id+'">أكمل التعلّم'),'continues at the first unmastered lesson');
assert.ok(!html.includes('hero-footnote'),'no placement link after skipping it');
assert.ok(html.includes('--progress:180deg')&&html.includes('٢٥<span>/٥٠</span>'));
assert.ok(html.includes('بذرة · المستوى ٢')&&html.includes('٣٠ / ١٢٥')&&html.includes('rank-1.webp'));
assert.ok(/<b>٣<\/b><small>يوم متتالٍ<\/small>/.test(html)&&/<b>١<\/b><small>درسًا أتقنته<\/small>/.test(html));
// all mastered: a review instead of a lesson
const all={};L.forEach(l=>all[l.id]=100);({html}=home({done:all,days:{'2026-12-8':80}}));
assert.ok(html.includes('class="garden-cta" href="#/adv/review"')&&html.includes('حقّقت هدف اليوم')&&html.includes('--progress:360deg'));
// every subject page: shared side panel, plain top bar, versions in step with the service worker
for(const s of ['math','arabic','english','science']){const h=read('g3/'+s+'/index.html'),sw=read('g3/'+s+'/sw.js');
 assert.ok(h.includes('<div class="side-brand"><a href="#/home">بستان التعلّم</a></div>')&&!h.includes('<div class="side">'),s+' side panel from shell.js');
 assert.ok(h.includes('class="header-label"')&&h.includes('class="pill streak"')&&h.includes('class="pill gems"')&&h.includes('class="pill hearts"'),s+' top bar');
 for(const f of ['core.js','g3.js','g3.css']){const v=h.match(new RegExp('shared/'+f.replace('.','\\.')+'\\?v=([\\w-]+)'))[1];assert.ok(!['a11y13','20261104p2m','hdr1','meas1','col1','ui1'].includes(v),s+' '+f+' version bumped past the pre-dashboard one');assert.ok(sw.includes('../shared/'+f+'?v='+v),s+' sw '+f)}
 assert.ok(sw.includes('"../shared/img/zaytoun-garden-v2.webp"'),s+' garden picture precached')}
assert.ok(fs.existsSync(path.join(root,'g3/shared/img/zaytoun-garden-v2.webp')));
assert.ok(/window\.APP=\{[^}]*mastery,lvl,LV,today\}/.test(read('g3/shared/core.js')),'core exports level helpers');
const css=read('g3/shared/g3.css');
for(const k of ['.garden-hero{','.daily-ring{','.level-track{','.quick-action{','.tabs .side-brand','.top .pill.streak','.garden-copy .hero-label{font-size:14px;white-space:nowrap','@container (max-width:640px){.garden-copy .hero-label em{display:none}}'])assert.ok(css.includes(k),'css: '+k);
console.log('PASS: grade 3 home dashboard (4 subjects)');
