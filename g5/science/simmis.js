// مهام المحاكاة (الرابع والخامس والسابع، العلوم): فوق كل محاكاة في المختبر مهمّة قصيرة تحتاج فهم الدرس، مثل «اجعل المحصّلة صفرًا».
// التعريفات في simmis-data.js (window.SIMMIS_DEF): لكل محاكاة قائمة {t: نص المهمّة, ok: root => تحقّق من حالة الأدوات, solve: خطوات الحل للاختبار}.
// تُحسب المهمّة عند انتقالها من غير منجزة إلى منجزة فقط، ويُحفظ عددها في S.mis['sim:'+اسم المحاكاة].
(function(){
'use strict';
const A=window.APP;if(!A)return;
const ic=A.ic||(()=>''),AR=n=>A.ar?A.ar(n):String(n);
const D=()=>window.SIMMIS_DEF||{};
const $=s=>document.querySelector(s);
let cur=null;
const BOX='<div class="card" id="mis" style="border:2px dashed var(--line);margin-bottom:12px"><b>'+ic('target')+' مهمّتك</b><p id="mist" style="margin:6px 0 4px;font-size:18px;font-weight:700"></p><p id="misr" class="small" role="status" aria-live="polite" style="min-height:1.6em;margin:0 0 6px"></p><button type="button" class="btn alt" id="misn">مهمّة أخرى</button></div>';
const has=it=>!!(it&&it.sim&&Array.isArray(D()[it.sim])&&D()[it.sim].length);
const safe=(m,root)=>{try{return !!m.ok(root)}catch(e){return false}};
function setText(st,html,res){const t=$('#mist'),r=$('#misr'),n=$('#misn');if(t){t.innerHTML=html;A.digits&&A.digits(t)}if(r)r.innerHTML=res||'';if(n)n.textContent='مهمّة أخرى'}
function next(st){const L=st.L;for(let k=1;k<=L.length;k++){const i=(st.i+k)%L.length;if(!safe(L[i],st.root)){st.i=i;st.m=L[i];st.was=false;st.done=false;setText(st,L[i].t);return}}
 st.m=null;setText(st,'غيّر شيئًا في المحاكاة، ثم اطلب مهمّة أخرى.')}
function check(st){if(cur!==st||!st.m||st.done||!$('#mis'))return;const ok=safe(st.m,st.root),was=st.was;st.was=ok;if(!ok||was)return;
 st.done=true;const S=A.S||{};S.mis=S.mis||{};const k='sim:'+st.it.sim;S.mis[k]=(S.mis[k]||0)+1;A.save&&A.save();
 const r=$('#misr');if(r){r.innerHTML='<b style="color:var(--ok-d)">أحسنت! تمّت المهمّة.</b> المهام المنجزة هنا: '+AR(S.mis[k])+'.';A.digits&&A.digits(r)}const n=$('#misn');if(n)n.textContent='المهمّة التالية'}
function hook(it,root){cur=null;if(!has(it)||!root||!$('#mis'))return;const st={it,L:D()[it.sim],root,i:-1,m:null,was:false,done:false};cur=st;
 const later=()=>setTimeout(()=>check(st),60);['input','change','click'].forEach(ev=>root.addEventListener(ev,later));
 const n=$('#misn');if(n)n.addEventListener('click',()=>{if(cur===st)next(st)});next(st)}
window.SIMMIS={box:it=>has(it)?BOX:'',hook,_cur:()=>cur};
})();
