// مهام المحاكاة (الرابع والخامس والسابع، العلوم): فوق كل محاكاة في المختبر مهمّة قصيرة تحتاج فهم الدرس، مثل «اجعل المحصّلة صفرًا».
// التعريفات في simmis-data.js (window.SIMMIS_DEF): لكل محاكاة قائمة {t: نص المهمّة, ok: root => تحقّق من حالة الأدوات, solve: خطوات الحل للاختبار, pick: اختيار يُتحقّق منه بزرّ}.
// كل مهمّة تبدأ والمحاكاة في حالتها الأولى، وتُحسب مرّة واحدة فقط. مهمّة الاختيار (pick) لا تُحسب إلا إذا كان أوّل «تحقّق» صحيحًا،
// حتى لا يجرّب الطفل كل الخيارات حتى تظهر «أحسنت». المهام المنجزة تُحفظ في S.misd['sim:اسم'] (أرقامها)، وعددها في S.mis.
(function(){
'use strict';
const A=window.APP;if(!A)return;
const ic=A.ic||(()=>''),AR=n=>A.ar?A.ar(n):String(n);
const D=()=>window.SIMMIS_DEF||{};
const $=s=>document.querySelector(s);
let cur=null;
const BOX='<section class="card" id="mis" role="region" aria-labelledby="misH" style="border:2px dashed var(--line);margin-bottom:12px"><h3 id="misH" style="margin:0;font-size:inherit">'+ic('target').replace('<svg ','<svg width="20" height="20" style="vertical-align:-4px;flex:none" ')+' مهمّتك</h3><p id="mist" aria-live="polite" style="margin:6px 0 4px;font-size:18px;font-weight:700"></p><p id="misr" class="small" role="status" aria-live="polite" style="min-height:1.6em;margin:0 0 6px"></p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="misc" hidden>تحقّق</button><button type="button" class="btn alt" id="misn">مهمّة أخرى</button></div></section>';
const has=it=>!!(it&&it.sim&&Array.isArray(D()[it.sim])&&D()[it.sim].length);
const safe=(m,root)=>{try{return !!m.ok(root)}catch(e){return false}};
const key=st=>'sim:'+st.it.sim;
const doneSet=st=>{const S=A.S||{};S.misd=S.misd||{};const a=Array.isArray(S.misd[key(st)])?S.misd[key(st)]:[];return new Set(a)};
const tally=st=>'أنجزت '+AR(doneSet(st).size)+' من '+AR(st.L.length)+' مهامّ في هذه المحاكاة.';
function ui(st,text,res,check){const t=$('#mist'),r=$('#misr'),c=$('#misc'),n=$('#misn');if(t){t.innerHTML=text;A.digits&&A.digits(t)}if(r){r.innerHTML=res||'';A.digits&&A.digits(r)}if(c)c.hidden=!check;if(n)n.textContent='مهمّة أخرى'}
// a new mission starts from the simulation's first state, so «now» in its text means the state the child sees
function reset(st){const M=window.SIMS&&window.SIMS[st.it.sim];if(!M||!st.root.isConnected)return;A.stopSim&&A.stopSim();st.root.innerHTML=M.html();if(M.init)M.init(st.root);A.digits&&A.digits(st.root)}
function next(st,fresh){if(!fresh)reset(st);const L=st.L,done=doneSet(st);
 if(done.size>=L.length&&!st.again){st.m=null;ui(st,'أنجزت كلّ المهامّ هنا.','يمكنك أن تجرّب المحاكاة بحرّية، أو أن تعيد المهامّ للتدرّب.');const n=$('#misn');if(n)n.textContent='أعد المهامّ';st.again=true;return}
 const order=[];for(let k=1;k<=L.length;k++)order.push((st.i+k)%L.length);
 let pickI=order.find(i=>!done.has(i)&&!safe(L[i],st.root));if(pickI===undefined)pickI=order.find(i=>!safe(L[i],st.root));
 if(pickI===undefined){st.m=null;ui(st,'غيّر شيئًا في المحاكاة، ثم اطلب مهمّة أخرى.');return}
 st.i=pickI;st.m=L[pickI];st.was=false;st.done=false;st.tried=false;
 ui(st,st.m.t,done.has(pickI)?'أنجزت هذه المهمّة من قبل؛ هذه للتدرّب.':'',!!st.m.pick)}
function credit(st){const S=A.S||{};const d=doneSet(st),first=!d.has(st.i);d.add(st.i);S.misd=S.misd||{};S.misd[key(st)]=[...d].sort((a,b)=>a-b);S.mis=S.mis||{};S.mis[key(st)]=d.size;
 if(first)A.save&&A.save();const c=$('#misc');if(c)c.hidden=true;
 const r=$('#misr');if(r){r.innerHTML='<b style="color:var(--ok-d)">أحسنت! تمّت المهمّة.</b> '+tally(st);A.digits&&A.digits(r)}const n=$('#misn');if(n)n.textContent=d.size>=st.L.length?'تابع':'المهمّة التالية'}
function check(st){if(cur!==st||!st.m||st.m.pick||st.done||!$('#mis'))return;const ok=safe(st.m,st.root),was=st.was;st.was=ok;if(!ok||was)return;st.done=true;credit(st)}
function pickCheck(st){if(cur!==st||!st.m||!st.m.pick||st.done)return;const ok=safe(st.m,st.root);
 if(ok&&!st.tried){st.done=true;credit(st);return}
 const r=$('#misr');if(!r)return;
 if(ok){st.done=true;r.innerHTML='صحيح الآن، لكنّ المهمّة تُحسب حين يكون أوّل تحقّق صحيحًا. جرّب مهمّة أخرى.';const c=$('#misc');if(c)c.hidden=true;return}
 st.tried=true;r.textContent='ليس بعد. فكّر في الدرس مرّة أخرى، ثم تحقّق.'}
function hook(it,root){cur=null;if(!has(it)||!root||!$('#mis'))return;const st={it,L:D()[it.sim],root,i:-1,m:null,was:false,done:false,tried:false,again:false};cur=st;
 const later=()=>setTimeout(()=>check(st),60);['input','change','click'].forEach(ev=>root.addEventListener(ev,later));
 const n=$('#misn');if(n)n.addEventListener('click',()=>{if(cur!==st)return;if(st.again&&n.textContent==='أعد المهامّ'){st.i=-1}next(st,false)});
 const c=$('#misc');if(c)c.addEventListener('click',()=>pickCheck(st));
 next(st,true)}
window.SIMMIS={box:it=>has(it)?BOX:'',hook,_cur:()=>cur};
})();
