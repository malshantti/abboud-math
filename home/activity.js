/* المختبر والمغامرات والأساسيات بالشكل الجديد (المرحلة 18، الجزء الثاني): الصفوف الرابع والخامس والسابع، والعربية والعلوم للسادس والثامن.
   يطلبه profiles.js قبل lesson.js حين تكون تجربة الشكل الجديد مفتوحة عند المشرف فقط، ويشغّله lesson.js بعد وصول ملفات الشكل.
   - لا أنشطة هنا ولا أسئلة ولا تصحيح: صفحة النشاط الحالية تُبنى وتُشغَّل كما هي، ثم تُنقل قطعها نفسها (بأزرارها) إلى الشكل الجديد.
   - المغامرات التي هي أسئلة تُعرض في شاشة السؤال التي في lesson.js، بالحساب والمفاتيح نفسها.
   - هذا الملف يقرأ التقدّم فقط (S.done وS.seen)، ولا يكتب فيه شيئًا. */
window.BL_ACT=function(K){
'use strict';
const D=document,A=window.APP,S=A.S,R=A.R,{esc,ar}=A,{ic,h1,HOME,CODE,SUB,LES,G,$,$$}=K,U=window.UNITS||[],LAB=(window.LAB||{}).items||[],EN=SUB==='english';
Object.assign(K.I,{back:'M9 5l7 7-7 7',down:'m5 9 7 7 7-7',link:'M9 15l6-6M8 11l-2.5 2.500a3.500 3.500 0 0 0 5 5L13 16M11 8l2.500-2.500a3.500 3.500 0 0 1 5 5L16 13',clock:'M12 4a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 8v5l3 2M9.500 2h5',truth:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.500l3 3 5-6',
 pen:'M4 20l1-4.500L16.500 4a2 2 0 0 1 3 3L8 18.500zM14 6.500l3 3',mix:'M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c1.700 0 2.900-1.200 3.900-2.800M13.600 9.800C14.600 8.200 15.800 7 17.500 7H21M18.500 4.500 21 7l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500',flag:'M5 21V4M5 5c4-2.500 7 2.500 12 0v9c-5 2.500-8-2.500-12 0',order:'M4 6h9M4 12h9M4 18h9M18 5v14M15.500 16.500 18 19l2.500-2.500',
 cards:'M4 8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 3.500h9.500a2.500 2.500 0 0 1 2.500 2.500v10',abc:'M4 18 8 7l4 11M5.500 14.500h5M20 18v-7M20 14.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',home:'M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-6h4v6',ask:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.400-1.100.9-1.100 1.800M12 16.800v.1',
 users:'M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5.500a3.300 3.300 0 0 1 0 6.200M18 14.500c2.200.7 3.500 2.600 3.500 5.500',grid:'M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16',sound:'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',find:K.I.zoom});
const BASI={glossary:'abc',ideas:'star',safety:'check',units:'target',method:'order',haraka:'pen',kalima:'grid',shams:'star',jumla:'order',damir:'users',wasl:'link',taa:'pen',alif:'abc',hamza:'pen'};
const ADVI={match:'link',tf:'truth',calc:'target',review:'again',verses:'pen',irab:'pen',mixed:'mix',mission:'flag',race:'clock',labq:'lab',lang:'pen',order:'order',teach:'users',detective:'find',village:'home',pad:'pen',sky:'star',coach:'ask'};
const LABI={sim:'lab',acts:'book',cards:'cards',build:'order',spell:'abc',drill:'target',khatt:'pen',race:'clock',hamza:'pen',irab:'pen',imla:'check',sarf:'mix',sb:'order',tm:'clock',pm:'sound',sl:'abc'};
const page=()=>$('#app>.page'),ROOTS={lab:'المختبر',play:'المغامرات',basics:'الأساسيات'},item=id=>LAB.find(x=>x.id===id),lesson=id=>LES.find(l=>l.id===id)||LES.find(l=>l.sim===id);
const clean=s=>String(s).replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/\s*[\u2713\u2714]\s*/g,' ').replace(/\s*·\s*أفضل\s*[\d٠-٩]+٪/g,'').replace(/\s*·\s*[\u2605\u2606]+/g,'').trim();
const acts=n=>n===1?'نشاط واحد':n===2?'نشاطان':n%100>2&&n%100<11?ar(n)+' أنشطة':ar(n)+(n%100>10?' نشاطًا':' نشاط');

// ———— القوائم ————
/* حالة النشاط من التقدّم المحفوظ: جرّبه، أو أفضل نتيجة فيه. */
function state(href){const [r,id,sub]=href.replace(/^#\/?/,'').split('/').map(decodeURIComponent);
 if(r==='l'){const d=S.done['lab:'+id];return d==null&&!S.seen['lab:'+id]?null:{done:d>=70,pc:d>0&&d<100?d:0}}
 if(r==='adv'){if(sub&&/^(?:mission|race|labq|lang|order)$/.test(id)&&page())return null;const d=S.done['adv:'+id];return d==null?null:{done:d>=70,pc:d}}
 if(r==='b'){const d=S.done['b:'+id];return d==null?null:{done:d>=70,pc:d}}
 if(r==='vq'){const d=S.done['adv:village:'+id];return d==null?null:{done:d>=70,pc:d}}
 return null}
const iconOf=href=>{const [r,id,sub]=href.replace(/^#\/?/,'').split('/');if(r==='l'){const it=item(id);return it?LABI[it.k]||'grid':LABI[id]||(lesson(id)&&lesson(id).sim===id?'lab':'target')}if(r==='adv')return sub==='all'?'star':/^m-/.test(id)?'flag':ADVI[id]||'star';return r==='vq'?'home':r==='b'?BASI[id]||'star':'star'};
/* بطاقات الصفحة الحالية: العنوان والوصف كما هما. */
const tiles=box=>$$('.tile[href]',box).map(t=>({h:t.getAttribute('href'),t:clean($('b',t).innerHTML),s:clean(($('small',t)||{}).innerHTML||'').replace(/^(?:أفضل نتيجة: [\d٠-٩]+٪|لم تبدأ بعد)$/,'')}));
const row=(x,i)=>{const s=state(x.h);return '<li><a class="li" href="'+esc(x.h)+'"><span class="pic">'+ic(i||iconOf(x.h))+'</span><span class="grow"><b dir="auto">'+x.t+'</b>'+(x.s?'<small dir="auto">'+x.s+'</small>':'')+'</span>'+(s?'<span class="st'+(s.done?' ok':'')+'">'+(s.done?ic('check'):'')+(s.pc?'<span><span class="sr">أفضل نتيجة </span>'+ar(s.pc)+'٪</span>':'<span>جرّبته</span>')+'</span>':'')+ic('left')+'</a></li>'};
const list=xs=>'<section class="card"><ul class="list">'+xs.map(x=>row(x)).join('')+'</ul></section>';
const head=(t,p,z)=>'<header class="head"><div><h1 id="h" tabindex="-1">'+t+'</h1><p>'+p+'</p></div><img src="'+HOME+'img/zaytoun-'+z+'.webp" alt="" height="136"></header>';

/* أنشطة المختبر بترتيب الدروس، كل نشاط مع وحدته. */
function labs(){const t=D.createElement('template');t.innerHTML=R.lab();const at=h=>{const id=h.split('/').pop(),it=item(id),l=lesson(it?(it.les||[])[0]:id);return l?LES.indexOf(l):1e3};
 return tiles(t.content).map(x=>Object.assign(x,{at:at(x.h)})).map((x,i)=>[x,i]).sort((a,b)=>a[0].at-b[0].at||a[1]-b[1]).map(([x])=>{const l=LES[x.at];x.u=l&&l.u||null;return x})}
const POS={};
/* اسم الوحدة الإنجليزي يبقى بأرقامه واتجاهه: Unit 14 */
function name(t){return esc(t).replace(/^[A-Za-z][^\u0600-\u06ff—]*(?:—\s*[A-Za-z][^\u0600-\u06ff—]*)*/,m=>'<bdi dir="ltr">'+m.trim()+'</bdi>'+(/\s$/.test(m)?' ':''))}
function keep(){const h=location.hash,m={y:scrollY,o:$$('.unitbox',$('#bl')).map(d=>d.open)};POS[h]=m}
function restore(){const m=POS[location.hash];if(!m)return;delete POS[location.hash];$$('.unitbox',$('#bl')).forEach((d,i)=>{d.open=!!m.o[i]});setTimeout(()=>scrollTo(0,m.y),0)}
function openList(kind,html,p,z){K.page({title:ROOTS[kind],list:1,out:HOME+'#'+CODE,outName:'رجوع إلى صفحة المادة',html:head(ROOTS[kind],p,z)+html,cls:'lst'});restore()}
function labPage(){
 const xs=labs(),n=xs.filter(x=>state(x.h)).length,us=[...new Set(xs.map(x=>x.u))],group=xs.length>12&&us.length>1;let first=1;
 const unit=u=>{const v=xs.filter(x=>x.u===u),d=v.filter(x=>state(x.h)).length,open=first&&d<v.length;if(open)first=0;
  v.forEach(x=>{x.t=x.t.replace(/\s*—\s*الوحدة[^—]*$/,'');if(!item(x.h.split('/').pop())&&u&&x.s===esc(u.t))x.s='مسائل جديدة كل مرة'});
  return '<details class="card unitbox'+(d===v.length?' all':'')+'"'+(open?' open':'')+'><summary><span class="ring" style="--p:'+Math.round(d/v.length*100)+'">'+(d===v.length?ic('check'):d?'<i>'+ar(d)+'</i>':'')+'</span><span class="grow"><b role="heading" aria-level="2" dir="auto">'+(u?name(u.t):'أنشطة عامة')+'</b><small>'+(d===v.length?'جرّبتها كلها، '+acts(v.length):d?'جرّبت '+ar(d)+' من '+ar(v.length):acts(v.length))+'</small></span>'+ic('down')+'</summary><ul class="list lessons">'+v.map(x=>row(x)).join('')+'</ul></details>'};
 openList('lab',group?'<div class="units">'+us.map(unit).join('')+'</div>':list(xs),n?'جرّبت '+ar(n)+' من '+acts(xs.length)+'.':'جرّب الفكرة بيديك وشاهد ما يتغيّر. هنا '+acts(xs.length)+'.','lab')}
function playPage(){const p=page(),sel=$('#unit-scope',p),secs=$$('.grid',p).map(g=>tiles(g)).filter(x=>x.length);
 openList('play',(sel?'<label class="pick" for="unit-scope"><span>من أي وحدة نلعب؟</span></label>':'')+secs.map((x,i)=>(i?'<h2>'+(secs.length>1?'مغامرات أكثر':'')+'</h2>':'')+list(x)).join(''),'أسئلة وألعاب قصيرة من دروسك.','basket');
 if(sel)$('.pick',$('#bl')).append(sel)}
function basicsPage(){const p=page(),xs=tiles(p),f=$('section.card',p);if($('[data-foundation-option]',p))return round(p);
 openList('basics',list(xs),xs.some(x=>/glossary/.test(x.h))?'راجع كلمات المادة وأفكارها في مكان واحد.':'مهارات تحتاجها في كل وحدة. اختر مهارة وتدرّب عليها.','teacher');
 if(f){f.classList.add('from');f.removeAttribute('style');$$('.btn',f).forEach(b=>{b.className='btn line'});$('.lst .head',$('#bl')).after(f)}}
/* العربية للسادس والثامن، «من أين أبدأ؟»: جولة الصفحة الحالية نفسها، سؤالًا سؤالًا، بلا نقاط ولا حفظ. */
function round(p){const q=$('section.card',p),h=$('h2',p),c=$('#foundation-close',p),go=$('#foundation-check,#foundation-next',p),t=$('.track',p),ps=[...p.children].filter(x=>x.matches('p'));
 const g=go.closest('p');if(g)g.remove();q.className='hold foundation';
 K.page({title:h.textContent,out:HOME+'#'+CODE,outName:'رجوع إلى صفحة المادة',cls:'act k-round',html:h1(h.textContent)+'<p class="mut">'+ps[ps.length-1].innerHTML+'</p>',foot:' '});
 const root=$('#bl'),b=$('.body',root);if(t){t.className='track';b.append(t)}b.append(q);go.className='btn cta';c.className='btn line';c.textContent='كل المهارات';$('.foot>div',root).append(c,go);A.digits(root);const n=$('[role=status]',q)?go:null;if(n)n.focus({preventScroll:true})}

// ———— النشاط نفسه: القطع الحالية تُنقل بأزرارها ————
const BACK={l:['#/lab','كل الأنشطة','رجوع إلى المختبر'],adv:['#/play','كل المغامرات','رجوع إلى المغامرات'],b:['#/basics','الأساسيات','رجوع إلى الأساسيات']};
let eyes=null;
function tool(kind,id,sub){
 const p=page();if(!p)return;if($('.explore-hero',p))return kind==='l'?labPage():playPage();let [out,name,label]=BACK[kind];
 /* رجوع إلى حيث كان: نطاق الوحدة، أو قائمة وحدات المغامرة. */
 if(kind==='adv'){const b=$$('a[href^="#/play/"]',p).pop();if(sub&&/^(?:mission|race|labq|lang|order)$/.test(id))out='#/adv/'+id;else if(b)out=b.getAttribute('href')}
 const h=$('h2,h1',p),title=h?h.textContent.trim().replace(/\s*—\s*/,'، '):ROOTS.lab,rel=[],sec=new Set();
 $$('a[href^="#/u/"]',p).forEach(a=>{const w=a.closest('.card,p,div.mut');if(w&&/^\s*(?:مرتبط بـ|المختبر\s*·\s*مرتبط)/.test(w.textContent)){const l=lesson(a.getAttribute('href').slice(4));if(l&&!rel.includes(l))rel.push(l);sec.add(w)}});
 sec.forEach(x=>x.remove());if(h)h.remove();
 [...p.children].forEach(x=>{if(x.matches('a.mut.small,.explore-hero')||x.matches('div.mut.small')&&$('a[href^="#/"]',x)||x.matches('a.btn[href^="#/"]')||x.matches('.row')&&$('img[src*="zaytoun"]',x))x.remove()});
 $$('.row>a.btn[href^="#/"]:not(#nextw)',p).forEach(a=>a.remove());
 const notes=$$('.source-note',p);notes.forEach(x=>x.remove());
 $$('.grid',p).forEach(g=>{const xs=tiles(g);if(xs.length){const d=D.createElement('div');d.innerHTML=list(xs);g.replaceWith(d.firstChild)}});
 const it=kind==='l'?item(id):null,kd=it?it.k:id,k=kd==='race'?'race':kd,all=kind==='l'?labs():[],nx=all[all.findIndex(x=>x.h==='#/l/'+id)+1];
 const start=$('#go',p);if(start)start.remove();const go=$('#rgo,#rg',p),nodes=[...p.childNodes].filter(n=>n.nodeType===1||n.textContent.trim());
 const lead=nodes[0]&&nodes[0].nodeType===1&&nodes[0].matches('p.mut')?nodes.shift().innerHTML:'';
 if(kind==='adv'&&id==='sky')sky(nodes);
 K.page({title,out,outName:label,go:location.hash,cls:'act k-'+k,html:h1(esc(title))+(lead?'<p class="mut">'+lead+'</p>':'')+'<div class="hold"></div>'+related(rel)+notes.map(n=>'<p class="mut small">'+n.textContent.trim()+'</p>').join(''),
  foot:'<a class="btn line" href="'+out+'">'+name+'</a>'+(start?'<a class="btn cta" href="#/'+kind+'/'+id+'/q">'+(kind==='b'?'أتدرّب':'ابدأ')+ic('next')+'</a>':nx?'<a class="btn cta" href="'+esc(nx.h)+'">النشاط التالي'+ic('next')+'</a>':''),leave:()=>{if(eyes){eyes.disconnect();eyes=null}}});
 const root=$('#bl'),hold=$('.hold',root);hold.append(...nodes);
 const rq=$('#rq',hold);if(go&&rq&&!rq.textContent.trim())rq.textContent='اضغط «ابدأ» حين تكون جاهزًا.';
 if(go){const f=$('.foot>div',root),c=$('.cta',f);if(c)c.remove();go.className='btn cta';f.append(go)}
 A.digits(root);tidy(root);eyes=new MutationObserver(()=>{tidy(root);over(kind,id)});eyes.observe(hold,{childList:true,subtree:true,characterData:true})}
function related(ls){if(!ls.length)return'';const xs='<div class="more">'+ls.map(l=>'<a class="mo" href="#/u/'+l.id+'">'+ic('book')+'<span dir="auto">'+esc(l.t)+'</span>'+ic('left')+'</a>').join('')+'</div>';
 return ls.length<4?'<section class="card rev"><h2>من دروسك</h2>'+xs+'</section>':'<details class="card unitbox"><summary><span class="grow"><b role="heading" aria-level="2">من دروسك</b><small>'+lessons(ls.length)+'</small></span>'+ic('down')+'</summary><div class="in">'+xs+'</div></details>'}
/* الرموز المرسومة في نصوص الأنشطة تصير أيقونات الشكل الجديد. */
const SIGN=/[\u{1F50A}\u{23F1}\u{23FA}\u{23F9}\u{25B6}]\u{FE0F}?\s*/gu;
function tidy(root){const w=D.createTreeWalker(root,NodeFilter.SHOW_TEXT),xs=[];while(w.nextNode())if(w.currentNode.nodeValue.search(SIGN)>=0)xs.push(w.currentNode);
 xs.forEach(n=>{const say=n.nodeValue.includes('\u{1F50A}'),e=n.parentElement;n.nodeValue=n.nodeValue.replace(SIGN,'');if(say&&e){e.insertAdjacentHTML('afterbegin',ic('sound'));if(!e.textContent.trim())e.setAttribute('aria-label','استمع')}})}
/* انتهى اللعب: المشهد الأخير نفسه الذي في الدرس. النقاط حسبها النشاط، وهنا تُعرض فقط. */
function over(kind,id){const root=$('#bl');if(!root)return;const num=s=>s.replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).match(/\d+/g)||[],t=s=>{const e=$(s,root);return e?e.textContent.trim():''};
 const end=(top,r)=>{const o=BACK[kind],out=$('#bl-out',root).getAttribute('href');K.finale(Object.assign({title:$('.lt',root).dataset.lessonTitle,back:out,backName:o[1],go:location.hash},r),top)};
 if($('#mres .end',root)){const xp=+num(t('#mres .end b')).pop()||0;return end('طابقتها كلها!',{pc:Math.max(0,100-(50-xp)/5*15),xp})}
 let m=t('#rq');if(/^انتهى الوقت/.test(m)){const n=num(m),ok=+n[0]||0;return end('انتهى الوقت!',{stars:-1,xp:kind==='l'?ok*2:ok,note:n[1]!=null?'أجبت إجابة صحيحة عن '+ar(ok)+' من '+ar(n[1])+'.':'نقاط السباق: '+ar(ok)+'.'})}
 m=t('#dq');if(/^انتهى التدريب/.test(m)){const n=num(m),ok=+n[0]||0,all=+n[1]||1;return end('',{n:all,ok,pc:Math.round(ok/all*100)})}
 m=t('#cst');if(/^أحسنت/.test(m))return end('عرفت كل البطاقات!',{stars:-1})}

// ———— المغامرات الخاصة بالرابع، والأساسيات ————
/* سماء مهاراتي: كل درس نجمة باسمه كاملًا، ولمعانها كما حسبته الصفحة. */
function sky(nodes){const b=nodes.find(n=>n.nodeType===1&&$('a[href^="#/sq/"]',n));if(!b)return;const d=D.createElement('div');d.className='night';
 d.innerHTML=$$('a[href^="#/sq/"]',b).map(a=>{const o=+(($('div',a)||{style:{}}).style.opacity||.2);return '<a href="'+esc(a.getAttribute('href'))+'"><img src="'+HOME+'img/star.webp" alt="" width="134" height="132" style="opacity:'+Math.max(o,.28)+'"'+(o<.25?' class="off"':'')+'><span dir="auto">'+esc(a.title)+'</span></a>'}).join('');nodes[nodes.indexOf(b)]=d}
/* المعجم وخلاصة الفصل: وحدة وحدة بدل صفحة واحدة طويلة. */
function basics(id,auto){const p=page();if(!p)return;const go=$('#go',p);if(auto==='q'&&go)return go.click();
 if($('.explore-hero',p))return basicsPage();if(id!=='ideas'&&!(id==='glossary'&&$('.voc',p)))return tool('b',id);
 const h=$('h2',p),title=h?h.textContent.trim():ROOTS.basics,box=(u,n,b)=>'<details class="card unitbox"'+(n?'':' open')+'><summary><span class="grow"><b role="heading" aria-level="2" dir="auto">'+name(u.t)+'</b><small>'+b+'</small></span>'+ic('down')+'</summary><div class="in"></div></details>';
 const html=[],fill=[];
 if(id==='glossary'){const left=new Set($$('.voc>div',p)),key=x=>{const b=$('b',x).cloneNode(true);$$('button,svg',b).forEach(y=>y.remove());return b.textContent.trim()},by=new Map([...left].map(x=>[key(x),x])),d=D.createElement('div');
  U.forEach(u=>{const xs=[];LES.filter(l=>l.u===u).forEach(l=>(l.terms||[]).forEach(t=>{d.innerHTML=esc(t[0]);const x=by.get(d.textContent.trim());if(x&&left.has(x)){left.delete(x);xs.push(x)}}));if(xs.length){html.push(box(u,html.length,words(xs.length)));const v=D.createElement('div');v.className='voc';v.append(...xs);fill.push([v])}});
  if(left.size){html.push(box({t:'كلمات أخرى'},html.length,words(left.size)));const v=D.createElement('div');v.className='voc';v.append(...left);fill.push([v])}}
 else $$('.card',p).forEach((c,i)=>{const u=U[i];if(!u)return;const t=$('b',c);if(t)t.remove();html.push(box(u,html.length,lessons(u.les.length)));$$('a[href^="#/u/"]',c).forEach(a=>{const h3=D.createElement('h3');a.closest('p').replaceWith(h3);h3.append(a)});fill.push([...c.childNodes])});
 K.page({title,out:'#/basics',outName:'رجوع إلى الأساسيات',cls:'act b-'+id,html:h1(esc(title))+'<div class="units">'+html.join('')+'</div>',foot:'<a class="btn line" href="#/basics">الأساسيات</a>'+(go?'<a class="btn cta" href="#/b/'+id+'/q">'+(id==='glossary'?'أختبر نفسي':'صواب أم خطأ؟')+ic('next')+'</a>':'')});
 $$('.unitbox .in',$('#bl')).forEach((x,i)=>x.append(...fill[i]))}
const lessons=n=>n===1?'درس واحد':n===2?'درسان':n<11?ar(n)+' دروس':ar(n)+' درسًا';
const words=n=>n===1?'كلمة واحدة':n===2?'كلمتان':n%100>2&&n%100<11?ar(n)+' كلمات':ar(n)+(n%100>10?' كلمة':' كلمة');

// ———— الربط ————
/* الأسئلة: يناديه quiz (انظر profiles.js) بدل شاشة السؤال الحالية. العنوان في الرابط يبقى، فـ«جولة جديدة» تعيد تجهيز الأسئلة. */
window.BL_QUIZ=(qs,m)=>{if(!qs.length||!m)return false;const h=location.hash,d=D.createElement('div');d.innerHTML=m.title||'';
 const back=m.back||'#/play',find=q=>{const t=q._l||LES.find(l=>String(q.pre||'').includes('درس: '+esc(l.t)));return t?t.id:q.les};
 K.openQuiz({key:m.key,log:m.title,title:d.textContent.replace(/\s*[\u2605\u2606]+/g,'').replace(/\s*[—·]\s*/g,'، '),back,backName:/^#\/lab/.test(back)?'كل الأنشطة':/^#\/[bl]\//.test(back)?'رجوع':/village|sky/.test(back)?(/sky/.test(back)?'السماء':'القرية'):'كل المغامرات',out:back,outName:'خروج',go:m.key==='lab:imla'?'#/l/imla':h,make:()=>qs.map(q=>Object.assign({},q,{les:find(q)}))});return true};
const safe=f=>function(...a){try{f(...a)}catch(e){/* لا نترك الطالب بلا نشاط: تعود الصفحة الحالية كما هي */K.off();setTimeout(()=>{throw e});A.render()}};
const wait=()=>{const p=page();return !p||/^\s*(?:جارٍ|لحظة)/.test(p.textContent)},after=(r,f)=>{const old=R['after_'+r];R['after_'+r]=function(...a){if(old)old.apply(this,a);if(!K.on())return;K.skin(true);if(!wait())f(...a)}};
after('lab',safe(labPage));after('play',safe(playPage));after('basics',safe(basicsPage));after('b',safe(basics));
after('adv',safe((id,sub)=>tool('adv',id,sub)));
const L=R.after_l;R.after_l=function(id,auto){L.apply(this,arguments);if(!K.on()||$('#bl'))return;K.skin(true);const go=auto==='q'&&$('#go',page());if(go)return go.click();if(!wait())safe(()=>tool('l',id))()};
['vq','sq','imla'].forEach(r=>after(r,()=>{}));
D.addEventListener('click',e=>{if(K.on()&&$('#bl .lst')&&e.target.closest&&e.target.closest('#bl .li'))keep()});
if(/^#\/?imla/.test(location.hash))history.replaceState(history.state,'','#/l/imla');
};
