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
for(const s of ['هل تريد الخروج الآن؟','أكمل الأسئلة','اخرج دون حفظ'])ok(qc.includes(s),'Arabic text: '+s);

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
 ok(d.getElementById(box.getAttribute('aria-labelledby')).textContent==='هل تريد الخروج الآن؟',tag+': labelled by its title');
 ok(/لن تُحفظ/.test(d.getElementById(box.getAttribute('aria-describedby')).textContent),tag+': described by the warning');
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
