// Run: node tests/quiz-second-try.cjs. Grades 4–8: a first wrong pick on a question with 3+ choices gets one more try.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');let checks=0;
function load(grade,subject,saved={}){
 const dir=path.join(root,'g'+grade,subject),key='test-progress',store=new Map([[key,JSON.stringify(saved)]]),nodes=new Map();
 const node=()=>{const n={style:{},dataset:{},className:'',focus(){},click(){},insertAdjacentHTML(){},remove(){}};
  n.classList={contains:c=>n.className.split(' ').includes(c),add:c=>{n.className+=' '+c},remove:c=>{n.className=n.className.split(' ').filter(x=>x!==c).join(' ')},toggle(){}};return n};
 const get=s=>{if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)},opts=[node(),node(),node()];opts.forEach((n,i)=>n.dataset.i=String(i));
 let html='';Object.defineProperty(get('#app'),'innerHTML',{get:()=>html,set:s=>{html=s;get('#fb').className='fb'}});get('#app').firstChild=node();
 const cfg={grade,key,title:'اختبار',ap:'test'},w={CFG:cfg};
 const ctx={window:w,document:{querySelector:get,querySelectorAll:s=>s==='.opt'?opts:[],addEventListener(){},createElement:node,createTreeWalker:()=>({nextNode:()=>false}),body:{append(){}}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},NodeFilter:{SHOW_TEXT:4},addEventListener(){},Date,console,setTimeout:()=>0,cancelAnimationFrame(){},scrollTo(){},location:{hash:''},Blob,File:class{},URL:{createObjectURL(b){ctx.download=b;return 'blob:test'},revokeObjectURL(){}},navigator:{}};
 vm.createContext(ctx);
 for(const name of ['content.js','core.js',subject==='science'?'sc-gen.js':'ar-banks.js',subject==='science'?'sc.js':'ar.js'])vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),ctx,{filename:path.join(dir,name)});
 const A=w.APP;
 function answer(correct){opts[correct?0:1].onclick();get('#qchk').onclick();get('#qnext').onclick()}
 function start(key,answers){const meta={key,title:'اختبار الدرس',back:'#/home'},qs=answers.map((_,i)=>({q:'سؤال '+i,o:['صواب','خطأ'],a:0,keep:1}));A.quiz(qs,meta);A.render();answers.forEach(answer);return meta}
 return {A,w,cfg,get,html:()=>html,opts};
}
const ok=(c,m)=>{assert.ok(c,m);checks++};
for (const [grade,subject] of [[6,'arabic'],[8,'science']]) {
  const x=load(grade,subject,{}),A=x.A,key=x.cfg.sections()[0].key,tag='g'+grade+'/'+subject;
  const q3=(ex)=>({q:'س',o:['أ','ب','ج'],a:0,keep:1,ex});
  A.quiz([q3('الإجابة: أ (كتاب الطالب ص ١٠ ج١)'),q3('لأن أ هو الصحيح.')],{key,title:'ت',back:'#/home'});A.render();
  const h0=A.S.hearts;
  x.opts[1].onclick();x.get('#qchk').onclick();
  ok(x.get('#qtry').style.display==='block'&&/ليس بعد/.test(x.get('#qtry').textContent)&&!x.get('#fb').className.includes('show'),tag+': first wrong pick shows a try-again note above the choices, not the bottom panel');
  ok(A.S.hearts===h0&&A.S.qs===0,tag+': no heart lost and nothing counted yet');
  ok(x.opts[1].disabled===true&&x.opts[1].className.includes('tried')&&!x.opts[1].className.includes('bad'),tag+': the wrong choice is locked, marked tried (not bad, so the parent report counts the question once)');
  x.opts[1].onclick();ok(!x.opts[1].className.includes('sel'),tag+': the locked choice cannot be picked again');
  x.opts[0].onclick();x.get('#qchk').onclick();
  ok(/المحاولة الثانية/.test(x.get('#fbt').innerHTML)&&A.S.hearts===h0&&A.S.ok===0&&A.S.qs===1,tag+': right on the second try: praised, no heart lost, not counted as first-try right');
  ok(x.get('#fbx').innerHTML==='كتاب الطالب ص ١٠ ج١',tag+': a book answer note shows only its source, not the answer twice');
  x.get('#qnext').onclick();x.opts.forEach(o=>{o.disabled=false;o.className=''});
  x.opts[1].onclick();x.get('#qchk').onclick();x.opts[2].onclick();x.get('#qchk').onclick();
  ok(x.get('#qtry').style.display==='none'&&A.S.hearts===h0-1&&x.get('#fb').className.includes('bad')&&x.get('#fbx').innerHTML==='لأن أ هو الصحيح.',tag+': wrong twice: one heart, the answer and its reason');
  x.get('#qnext').onclick();
  const again=x.get('#again');ok(typeof again.onclick==='function',tag+': the end screen offers the review round');
  again.onclick();x.opts.forEach(o=>{o.disabled=false;o.className='';o.style={}});
  x.opts[0].onclick();x.get('#qchk').onclick();
  ok(!/المحاولة الثانية/.test(x.get('#fbt').innerHTML)&&x.get('#fb').className.includes('ok'),tag+': in the review round a first-try right answer is not called a second try');
  x.get('#qnext').onclick();x.opts.forEach(o=>{o.disabled=false;o.className='';o.style={}});
  x.opts[1].onclick();x.get('#qchk').onclick();
  ok(x.get('#qtry').style.display==='block'&&!x.get('#fb').className.includes('bad'),tag+': the review round gives a second try too');
  // Two-choice questions keep one try: tests/mastery-integrity.cjs drives them with real handlers.
}
console.log('quiz-second-try: '+checks+' checks passed');
