'use strict';
// Leaving a quiz half-way asks first (P1-9): a small Arabic dialog in the page (not window.confirm),
// usable by keyboard and screen reader. Nothing is asked when no question has been answered yet.
// Run: node tests/quiz-exit-confirm.cjs   (behaviour checks need jsdom: NODE_PATH=/path/to/node_modules)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++};

// ---------- wiring (static) ----------
const CORE=['g3/shared/core.js','g6/arabic/core.js','g8/arabic/core.js','g6/science/core.js','g8/science/core.js'];
const coreLine="$('#qx').onclick=()=>{const go=()=>{Q=null;history.back()};if(window.BUSTAN_QUIT&&(Q.i>0||$('#fb').classList.contains('show')))BUSTAN_QUIT.ask({opener:$('#qx'),onLeave:go});else go()};";
for(const f of CORE)ok(read(f).includes(coreLine),f+': exit asks only once a question was answered or checked');
const MATH=['g6/math/app.js','g8/math/app.js'],EN=['g6/english/app.js','g8/english/app.js'];
for(const f of MATH){const s=read(f);ok(s.includes(`aria-label="إغلاق"\${h?' data-confirm=""':''}`),f+': quiz and daily exits are marked');
 ok(/route\(\)\{[^\n]*QA=QN=0/.test(s)||/function route\(\)\{[\s\S]{0,400}QA=QN=0/.test(s),f+': a new page resets the answered count')}
for(const f of EN)ok(read(f).includes(`<a class="back" href="\${s.mode==='place'?'#/home':back(s.id)}" aria-label="إنهاء">`),f+': exit has a name');
// every page that wires it loads the dialog before its app code, and caches it offline
const pages={'g3/math':'core.js','g3/arabic':'core.js','g3/english':'core.js','g3/science':'core.js','g6/arabic':'core.js','g8/arabic':'core.js','g6/science':'core.js','g8/science':'core.js','g6/math':'app.js','g8/math':'app.js','g6/english':'app.js','g8/english':'app.js'};
for(const [d,app] of Object.entries(pages)){const h=read(d+'/index.html'),sw=read(d+'/sw.js');const i=h.indexOf('quit-confirm.js'),j=h.search(new RegExp('<script src="[^"]*'+app.replace('.','\\.')));
 ok(i>0&&j>i,d+' loads quit-confirm.js before '+app);ok(/"\.\.\/\.\.\/quit-confirm\.js\?v=[^"]+"/.test(sw),d+' caches quit-confirm.js offline')}
const qc=read('quit-confirm.js');ok(!/\bconfirm\(/.test(qc.replace(/\/\*[\s\S]*?\*\//g,'')),'no window.confirm');
for(const s of ['نخرج من الجولة؟','إذا خرجنا الآن فلن تُحسب نتيجة هذه الجولة.','أكمل الأسئلة','اخرج الآن'])ok(qc.includes(s),'Arabic text: '+s);
// only the round's result is lost (points, hearts and skills are saved after each answer), so the dialog must not say answers are lost
ok(!/تُحفظ|دون حفظ|إجاباتك/.test(qc.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'')),'no promise that answers are thrown away');

let jsdom;try{jsdom=require('jsdom')}catch(e){console.log(`quiz-exit-confirm: ${checks} static checks passed (jsdom not installed; behaviour checks skipped)`);process.exit(0)}
const page=(body,native)=>{const w=new jsdom.JSDOM('<!doctype html><html lang="ar" dir="rtl"><head></head><body>'+body+'</body></html>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://example.test/g6/math/#/home'}).window;
 if(native){// jsdom has <dialog> but no showModal: give it a minimal one so the native path runs too
  w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')}}
 else delete w.HTMLDialogElement.prototype.showModal;
 w.eval(read('quit-confirm.js'));return w};
const key=(w,k,shift)=>{const e=new w.KeyboardEvent('keydown',{key:k,shiftKey:!!shift,bubbles:true,cancelable:true});w.document.activeElement.dispatchEvent(e);return e};

// ---------- the dialog itself ----------
for(const native of [false,true]){const tag=native?'native <dialog>':'fallback';
 const w=page('<button id="op">x</button>',native),d=w.document,op=d.getElementById('op');op.focus();
 let left=0,stayed=0;const ask=()=>w.BUSTAN_QUIT.ask({opener:op,onLeave:()=>left++,onStay:()=>stayed++});
 ask();const box=d.getElementById('bq-dlg');
 ok(box&&box.tagName===(native?'DIALOG':'DIV'),tag+': dialog shown');ok(w.BUSTAN_QUIT.isOpen(),tag+': open');
 ok(box.getAttribute('role')==='alertdialog'&&box.getAttribute('aria-modal')==='true',tag+': role and modal');
 ok(d.getElementById(box.getAttribute('aria-labelledby')).textContent==='نخرج من الجولة؟',tag+': labelled by its title');
 ok(/لن تُحسب نتيجة هذه الجولة/.test(d.getElementById(box.getAttribute('aria-describedby')).textContent),tag+': described by the warning');
 const [stay,leave]=box.querySelectorAll('button');ok(d.activeElement===stay&&stay.textContent==='أكمل الأسئلة',tag+': focus starts on "stay"');
 ok(stay.type==='button'&&leave.type==='button',tag+': real buttons');
 key(w,'Tab');ok(d.activeElement===leave,tag+': Tab moves to "leave"');key(w,'Tab');ok(d.activeElement===stay,tag+': Tab wraps inside the dialog');
 key(w,'Tab',true);ok(d.activeElement===leave,tag+': Shift+Tab wraps back');
 const e=key(w,'Escape');ok(e.defaultPrevented&&!d.getElementById('bq-dlg')&&!w.BUSTAN_QUIT.isOpen(),tag+': Esc closes');
 ok(left===0&&stayed===1&&d.activeElement===op,tag+': Esc stays and returns focus to the exit button');
 ask();d.querySelector('.bq-stay').click();ok(left===0&&stayed===2&&d.activeElement===op,tag+': "stay" keeps the quiz');
 ask();d.querySelector('.bq-leave').click();ok(left===1&&!d.getElementById('bq-dlg'),tag+': "leave" leaves');
 ask();if(!native){d.querySelector('.bq-wrap').click();ok(stayed===3&&left===1,tag+': click outside stays')}else d.querySelector('.bq-stay').click();
 ask();ask();ok(d.querySelectorAll('#bq-dlg').length===1,tag+': never two dialogs');d.querySelector('.bq-stay').click();
 // while open, no key reaches the page's own handlers (window or document, capture or bubble); the default action stays
 const seen=[];for(const t of ['keydown','keypress','keyup'])for(const cap of [false,true]){w.addEventListener(t,ev=>seen.push('w'+t),cap);d.addEventListener(t,ev=>seen.push('d'+t),cap)}
 ask();for(const b of d.querySelectorAll('.bq-row button'))for(const k of ['Enter',' ','a','ArrowDown'])for(const t of ['keydown','keypress','keyup']){b.focus();
  const ev=new w.KeyboardEvent(t,{key:k,bubbles:true,cancelable:true});b.dispatchEvent(ev);ok(!ev.defaultPrevented,tag+': '+t+' '+JSON.stringify(k)+' keeps its default (button activation)')}
 ok(seen.length===0&&w.BUSTAN_QUIT.isOpen(),tag+': no key reached the page while the dialog was open ('+seen.join()+')');
 d.querySelector('.bq-stay').focus();key(w,'Tab');ok(d.activeElement===d.querySelector('.bq-leave')&&seen.length===0,tag+': Tab still trapped, and hidden from the page');
 key(w,'Escape');ok(!w.BUSTAN_QUIT.isOpen()&&seen.length===0,tag+': Esc still closes, and is hidden from the page');
 key(w,'Enter');ok(seen.includes('dkeydown')&&seen.includes('wkeydown'),tag+': once closed, keys reach the page again');
 ok(d.querySelectorAll('#bq-style').length===1,tag+': style added once');
}

// ---------- grades 6/8 maths: the hand-written lesson top bar ----------
for(const f of MATH){const s=read(f);const part=s.slice(s.indexOf('// QA من QN'),s.indexOf('const mmss'));ok(part.length>100,f+' handler found');
 const w=page('<div id="app"></div>',false),d=w.document;w.$=q=>d.querySelector(q);w.eval(part.replace(/^let QA=0,QN=0;const setBar=/m,'var QA=0,QN=0;var setBar=')+';window.setBar=setBar;window.getQ=()=>[QA,QN];');
 d.getElementById('app').innerHTML='<div class="ltop"><a class="x" href="#/lesson/P01" data-confirm="">x</a><div class="lbar"><i id="lbar"></i></div></div><a class="x plain" href="#/home">x</a>';
 const x=d.querySelector('.ltop .x');const click=el=>{const e=new w.MouseEvent('click',{bubbles:true,cancelable:true});el.dispatchEvent(e);return e};
 w.setBar(0,8);let e=click(x);ok(!e.defaultPrevented&&!d.getElementById('bq-dlg'),f+': nothing answered, leaves at once');
 w.setBar(3,8);e=click(x);ok(e.defaultPrevented&&d.getElementById('bq-dlg'),f+': half-way, asks first');
 d.querySelector('.bq-stay').click();ok(w.location.hash==='#/home'&&d.activeElement===x,f+': stay keeps the quiz');
 click(x);d.querySelector('.bq-leave').click();ok(w.location.hash==='#/lesson/P01',f+': leave goes to the exit link');ok(w.getQ().join()==='0,0',f+': count reset after leaving');
 w.setBar(8,8);e=click(x);ok(!e.defaultPrevented&&!d.getElementById('bq-dlg'),f+': finished round, no question');
 w.setBar(3,8);e=click(d.querySelector('.x.plain'));ok(!e.defaultPrevented,f+': lesson pages (no data-confirm) never ask');
}

// ---------- grades 6/8 maths: Enter/Space in the dialog never reach the page's own Enter → «تحقّق» handler ----------
// Real quizRun + renderItem + the app's global keydown handler + the exit-X handler, in both dialog paths.
for(const f of MATH)for(const native of [false,true]){const s=read(f),tag=f+(native?' (native <dialog>)':' (fallback)');
 const enterLine=s.split('\n').find(l=>l.startsWith("document.addEventListener('keydown',e=>{if(e.key==='Enter'){const c=$('#chk')"));ok(enterLine,f+': global Enter handler found');
 const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,f+' slice '+a);return s.slice(i,j)};
 const src=[s.split('\n').find(l=>l.startsWith('function hearts(){')),s.split('\n').find(l=>l.startsWith('const getBar=')),enterLine,
  cut('function renderItem(','const ltop='),cut('const ltop=','function showDone('),cut('function quizRun(','// عند نفاد')].join('\n')
  .replace(/^let QA=0,QN=0;const setBar=/m,'var QA=0,QN=0;var setBar=');
 const w=page('<main id="app"></main>',native),d=w.document;let saves=0,reviews=0,graded=0;
 w.eval(`var S={hearts:3,hLost:Date.now(),points:0},PRAISE=['أحسنت'];var $=q=>document.querySelector(q),esc=x=>String(x),mt=esc,pick=a=>a[0],I=n=>'',
  FX={MASCOT:()=>'',mascot(){},toast(){}},save=()=>{window.__s++},addPts=n=>{S.points+=n},countCorrect=()=>{},noteMis=()=>{},addReview=()=>{window.__r++};window.__s=0;window.__r=0;
  window.genFor=()=>({steps:[{q:'٢ + ٢',a:'٤',choices:[{t:'٣',ok:false,m:'جمع'},{t:'٤',ok:true},{t:'٥',ok:false}]}]});`+src+';window.__ltop=ltop;window.__q=()=>[QA,S.hearts,S.points];window.__run=(box)=>quizRun(box,null,["P01"],4,()=>{},"test",true);');
 d.getElementById('app').innerHTML=w.__ltop('#/lesson/P01',true)+'<div id="qbox"></div>';
 const box=d.getElementById('qbox');w.__run(box);
 const pickChoice=i=>box.querySelectorAll('.choice')[i].click(),chk=()=>d.getElementById('chk'),press=(el,k)=>{for(const t of ['keydown','keypress','keyup']){const e=new w.KeyboardEvent(t,{key:k,bubbles:true,cancelable:true});el.dispatchEvent(e)}};
 // answer question 1 right, so leaving now would ask
 pickChoice(1);chk().click();chk().click();ok(w.__q()[0]===1&&w.__q()[1]===3,tag+': first answer recorded');
 // pick a WRONG answer on question 2, but do not check it yet: «تحقّق» is enabled
 pickChoice(0);ok(!chk().disabled,tag+': «تحقّق» enabled with an uncommitted wrong answer');
 const s0=w.__s,r0=w.__r,p0=w.__q()[2];
 d.querySelector('.ltop .x').click();ok(w.BUSTAN_QUIT.isOpen(),tag+': exit X opens the dialog half-way');
 for(const b of d.querySelectorAll('.bq-row button'))for(const k of ['Enter',' ']){b.focus();press(b,k);ok(!box.querySelector('.choice.bad')&&w.__r===r0&&w.__s===s0,tag+': '+JSON.stringify(k)+' on «'+b.textContent+'» did not check the answer behind the dialog')}
 ok(!box.querySelector('.choice.bad')&&!box.querySelector('.choice.ok')&&chk().textContent==='تحقّق',tag+': Enter/Space in the dialog did not grade the hidden answer');
 ok(w.__s===s0&&w.__r===r0&&w.__q()[2]===p0&&w.__q()[1]===3&&w.__q()[0]===1,tag+': nothing saved, no review entry, no points, hearts unchanged');
 ok(w.BUSTAN_QUIT.isOpen(),tag+': dialog still open');
 d.querySelector('.bq-stay').click();ok(!w.BUSTAN_QUIT.isOpen()&&d.activeElement===d.querySelector('.ltop .x'),tag+': "stay" closes and returns focus');
 // control: with the dialog closed the same Enter does check the answer, so the handler under test is live
 d.body.focus();press(d.body,'Enter');ok(box.querySelector('.choice.bad')&&w.__r===r0+1,tag+': with the dialog closed, Enter checks the answer (the handler is live)');press(d.activeElement,'Enter');ok(w.__q()[1]===2&&w.__s===s0+1,tag+': and the next Enter moves on, costing the heart only now');
}

// ---------- grades 6/8 English ----------
for(const f of EN){const s=read(f);const line=s.split('\n').find(l=>l.startsWith("document.addEventListener('click',e=>{const x=e.target.closest&&e.target.closest('.qtop-en .back')"));ok(line,f+' handler found');
 const w=page('<div class="qtop-en"><a class="back" href="#/unit/u1">x</a></div>',false),d=w.document;w.eval('var SES=null;'+line);
 const x=d.querySelector('.back'),click=()=>{const e=new w.MouseEvent('click',{bubbles:true,cancelable:true});x.dispatchEvent(e);return e};
 ok(!click().defaultPrevented,f+': no session, no question');
 w.eval('SES={qs:[1,2,3,4],i:0,res:[]}');ok(!click().defaultPrevented,f+': nothing answered, no question');
 w.eval('SES={qs:[1,2,3,4],i:1,res:[1]}');ok(click().defaultPrevented&&d.getElementById('bq-dlg'),f+': half-way, asks');
 d.querySelector('.bq-leave').click();ok(w.location.hash==='#/unit/u1',f+': leave follows the link');
 w.eval('SES={qs:[1,2],i:2,res:[1,1]}');ok(!click().defaultPrevented,f+': finished, no question');
}
console.log(`quiz-exit-confirm: ${checks} checks passed`);
