{
'use strict';
/* LIVE: صفحة /qaryati/ في بستان (index.html يجهّز window.BUSTAN_LIVE بعد التحقّق من الحساب والصف).
   في هذا الوضع الموارد والمباني من تقدّم رياضيات الثالث الحقيقي (village.js)، والدروس تفتح في صفحة المادة نفسها،
   ولا شيء يزيد الحجار غير الدروس المتقنة والمراجعات. بلا BUSTAN_LIVE تشتغل اللعبة نموذجًا كما كانت. */
const LIVE=!!(window.BUSTAN_LIVE&&window.VILLAGE);
/* خطاب الطفل: النصوص مكتوبة لبنت («اكبسي»، «ربحتِ»). للولد بتتحوّل بكلمات معروفة بس، مش بقاعدة عامّة، عشان «عربي» و«قريتي» ما يتغيّروا. */
const GXW=Object.fromEntries('ابدئي:ابدأ ابني:ابنِ اجمعي:اجمع احذفي:احذف اختاري:اختار ارجعي:ارجع استلفي:استلف اسحبي:اسحب اسقي:اسقِ اسمعي:اسمع اضبطي:اضبط اضربي:اضرب اطرحي:اطرح اقرئي:اقرأ اقسمي:اقسم اكبسي:اكبس اكتبي:اكتب العبي:العب انجحي:انجح تعالي:تعال جاوبي:جاوب جرّبي:جرّب حطّي:حطّ حلّي:حلّ خذي:خذ خدي:خد خلّصي:خلّص دوّري:دوّر راجعي:راجع ربّعي:ربّع رتّبي:رتّب رمّمي:رمّم روحي:روح زيدي:زيد ساعدي:ساعد ساهمي:ساهم شوفي:شوف صلّحي:صلّح صوّتي:صوّت طوّري:طوّر عدّي:عدّ عوّضي:عوّض فكّري:فكّر كبّري:كبّر كمّلي:كمّل نظّفي:نظّف تمرّني:تمرّن تحقّقي:تحقّق تتقدّمي:تتقدّم تتقني:تتقن تجرّبي:تجرّب تحتاجي:تحتاج تحلّي:تحلّ تخلّصي:تخلّص تصبحي:تصبح تعدّي:تعدّ تنسي:تنسى تبعتي:تبعت تتنقّلي:تتنقّل تشوفي:تشوف تمرّني:تمرّن تلعبي:تلعب ابعتيلها:ابعتلها ابعتي:ابعت إنتِ:إنتَ'.split(' ').map(x=>x.split(':')));
const GXR=new RegExp('(^|[^\u0621-\u0652])(و|ف|ب|ل|لت|بت)?('+Object.keys(GXW).sort((a,b)=>b.length-a.length).join('|')+')(?![\u0621-\u0652])','g');
const BOY=()=>LIVE?!!window.BUSTAN_LIVE.boy:!!(typeof S!=='undefined'&&S&&S.kid&&S.kid.boy);
const GXC=new Map();
const gxRaw=t=>t.replace(GXR,(m,a,p,w)=>a+(p||'')+GXW[w]).replace(/([\u0621-\u064A\u0651])تِ(?![\u0621-\u0652])/g,'$1ت').replace(/كِ(?![\u0621-\u0652])/g,'ك');
const gx=t=>{if(typeof t!=='string'||!t)return t;if(!LIVE&&typeof S!=='undefined'&&S&&S.kid&&S.kid.name&&t.includes('ليان'))t=t.replace(/ليان/g,S.kid.name);if(!BOY())return t;let v=GXC.get(t);if(v===undefined){v=gxRaw(t);if(GXC.size>3000)GXC.clear();GXC.set(t,v)}return v};
const VR=LIVE?window.VILLAGE.RULES:null,VG=LIVE?window.VILLAGE.G(window.BUSTAN_LIVE.grade):null,GAME=LIVE&&!!window.BUSTAN_LIVE.game;let VS=null;
const liveRead=()=>{const L=window.BUSTAN_LIVE;VS=window.VILLAGE.state(L.progress(),L.ledger(),Date.now(),L.grade,L.log());return VS};
/* =========================================================
   قريتي — Canvas game. World = 1600×900 units (base art).
   ========================================================= */
const W=1600,H=900;
const $=id=>document.getElementById(id);
const DG='٠١٢٣٤٥٦٧٨٩',ar=n=>String(n).replace(/\d/g,d=>DG[d]);
const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const rnd=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=R(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
const E={
  outBack:t=>{const c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)},
  outElastic:t=>t<=0?0:t>=1?1:Math.pow(2,-10*t)*Math.sin((t*10-.75)*(2*Math.PI/3))+1,
  inOut:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,
  out:t=>1-Math.pow(1-t,3),
  in:t=>t*t*t};
/* سهولة الوصول: «خط أكبر» للورقة والأسئلة، و«حركة أقل» (بدون مطر وحركات كبيرة)، محفوظين على الجهاز. */
const A11Y=(()=>{try{return JSON.parse(localStorage.getItem('qaryati_a11y')||'{}')||{}}catch(e){return{}}})();
let RM=(matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)||!!A11Y.calm;
(()=>{const st=document.createElement('style');st.textContent='html.qbig .sheet{font-size:118%}html.qbig .sheet .mcq button{font-size:24px;min-height:64px}html.qbig .sheet .keys button{font-size:26px}html.qbig .sheet .story{font-size:21px;line-height:1.75}.a11y{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.a11y button{flex:1;min-height:44px;border-radius:12px;border:2px solid var(--line);background:var(--card2);font:inherit;font-weight:800}.a11y button[aria-pressed=true]{background:#6f9e23;color:#fff;border-color:#6f9e23}.errs{font-size:13px;opacity:.8;margin:10px 0 0;text-align:center}.errs button{font:inherit;font-weight:800;border:0;background:none;color:#b8162e;text-decoration:underline;padding:4px}';document.head.appendChild(st);if(A11Y.big)document.documentElement.classList.add('qbig')})();
const QA=window.__qaManual===true;
let LOW=/[?&]low=1/.test(location.search);
/* سجل أعطال صغير بالجهاز (آخر ٢٠، مكرّر بيزيد عدّاده): للتجربة، العيلة بتنسخه من «كيف بتشتغل» وبتبعته. ما بيطلع لبرّا الجهاز لحاله. */
const ERRK='qaryati_errlog';
const errList=()=>{try{const L=JSON.parse(localStorage.getItem(ERRK)||'[]');return Array.isArray(L)?L:[]}catch(e){return[]}};
const errRec=(m,at)=>{try{const L=errList(),s=String(m||'?').slice(0,160),a=String(at||'').slice(0,90),o=L.find(x=>x.m===s&&x.a===a);if(o){o.c=(o.c||1)+1;o.t=Date.now()}else{L.push({m:s,a,c:1,t:Date.now()});while(L.length>20)L.shift()}localStorage.setItem(ERRK,JSON.stringify(L))}catch(e){}};
addEventListener('error',e=>{if(e&&e.message)errRec(e.message,String(e.filename||'').split('/').pop().split('?')[0]+':'+(e.lineno||0))});
addEventListener('unhandledrejection',e=>{const r=e&&e.reason;errRec('promise: '+((r&&r.message)||r),'')});
let lastIn=0;addEventListener('pointerdown',()=>{lastIn=performance.now()},true);addEventListener('keydown',()=>{lastIn=performance.now()},true);
const FONT='"Baloo Bhaijaan 2",Tahoma,sans-serif';
const IMGP=n=>`img/${n}.webp`;
const plus=n=>ar(n)+'+';
const frac=(a,b)=>`<span class="frac"><span>${ar(a)}</span><span>${ar(b)}</span></span>`;

/* ---------------- data ---------------- */
const RES={stone:{n:'حجر',s:'رياضيات'},water:{n:'مي',s:'علوم'},olive:{n:'زيتون',s:'عربي'},stamp:{n:'طوابع',s:'إنجليزي'}};
const RK=['stone','water','olive','stamp'];
/* x,y bottom centre, w width (world units) */
const B={
school:{n:'برج المدرسة',res:'stone',ch:'clock',sub:'رياضيات: الساعة',x:558.4,y:225.9,w:248},
observatory:{n:'المرصد',res:'water',ch:'science',sub:'علوم',x:1033.6,y:225.9,w:216},
library:{n:'المكتبة',res:'olive',ch:'arabic',sub:'عربي',x:408,y:325.8,w:232},
post_office:{n:'البريد',res:'stamp',ch:'english',sub:'إنجليزي',x:1196.8,y:325.8,w:216},
well:{n:'البير',res:'water',ch:'science',sub:'علوم',x:300.8,y:459,w:176},
shop:{n:'دكان أم خليل',res:'stone',ch:'sub',sub:'رياضيات: الطرح',x:1296,y:459,w:232},
olive_press:{n:'معصرة الزيتون',res:'stone',ch:'mul',sub:'رياضيات: الضرب',x:425.6,y:592.2,w:232},
taboon:{n:'الطابون',res:'stone',ch:'pv',sub:'رياضيات: القيمة المنزلية',x:1174.4,y:592.2,w:200},
canal:{n:'قناة الحقل',res:'water',ch:'frac',sub:'رياضيات: الكسور',x:612.8,y:666,w:232},
guesthouse:{n:'المضافة',res:'olive',ch:null,sub:'بيت التحالف',x:984,y:666,w:248},
/* town & city (placeholder sprites from the village set) */
t_market:{n:'سوق البلدة',spr:'shop',sc:1,res:'stone',ch:'pct',sub:'رياضيات: النسبة المئوية',x:560,y:238,w:170},
t_library:{n:'مكتبة البلدة',spr:'library',sc:1,res:'olive',ch:'arabic2',sub:'عربي: القواعد',x:548,y:430,w:160},
t_workshop:{n:'ورشة النجّار',spr:'olive_press',sc:1,res:'stone',ch:'area',sub:'رياضيات: المساحة',x:600,y:588,w:170},
t_clinic:{n:'العيادة',spr:'post_office',sc:1,res:'water',ch:'science2',sub:'علوم: جسم الإنسان',x:1118,y:300,w:150},
t_lab:{n:'مختبر البلدة',spr:'observatory',sc:1,res:'water',ch:'science2',sub:'علوم',x:1088,y:566,w:150},
c_hall:{n:'البلدية',spr:'school',sc:1,st:'city',res:'stone',ch:'eq',sub:'رياضيات: المعادلات',x:1012,y:690,w:180},
c_station:{n:'محطة الباص',spr:'guesthouse',sc:1,st:'city',res:'stone',ch:'spd',sub:'رياضيات: السرعة والزمن',x:650,y:842,w:180},
c_port:{n:'الميناء',spr:'canal',sc:1,st:'city',res:'stamp',ch:'english2',sub:'إنجليزي',x:1000,y:880,w:160}};
['olive_press','taboon','canal','guesthouse'].forEach(k=>B[k].hk=1);
const AK=Object.keys(B),KEYS=AK.filter(k=>!B[k].sc),TK=AK.filter(k=>B[k].sc);
const sp=k=>B[k].spr||k;
const cost=(k,l)=>{if(LIVE)return{[VS.buildings[k].res]:VR.cost[Math.min(l,VR.cost.length-1)]};const c={stone:25*(l+1)};const r=B[k].res;c[r]=(c[r]||0)+20*(l+1);return c};
const canPay=c=>Object.entries(c).every(([k,v])=>S.res[k]>=v);
const inStage=k=>B[k].sc?(S.stage==='city'||(S.stage==='town'&&!B[k].st)):(S.stage!=='hakoura'||!!B[k].hk);
const ACT=()=>(scene==='town'?TK:KEYS).filter(inStage);
const totalLv=()=>AK.reduce((a,k)=>a+(inStage(k)?S.lv[k]:0),0);

let S;
const fresh=()=>({res:{stone:85,water:40,olive:35,stamp:20},lv:{school:0,observatory:0,library:1,post_office:0,well:1,shop:1,olive_press:1,taboon:1,canal:2,guesthouse:1,t_market:1,t_library:1,t_workshop:0,t_clinic:1,t_lab:1,c_hall:1,c_station:0,c_port:1},broken:{},goal:840,helped:0,duels:0,rx:{},skip:0,race:132,mute:0,night:0,seen:0,season:'',req:null,
 stage:'village',day:30,care:{library:28,well:26,shop:29,olive_press:22,taboon:27,canal:30,guesthouse:29,t_market:29,t_library:25,t_clinic:28,t_lab:30,c_hall:29,c_port:27},
 inv:{},stars:{},unlocked:{},market:0,earns:0,project:'bridge',bay:300,awneh:0,awnehDone:0,wellFill:30,wellFull:0,gifts:0,salmaFixed:0,duelLog:null,feed:[],guests:0});
try{const j=JSON.parse(localStorage.getItem('qaryati-v5')||'null');if(j&&j.lv){const f=fresh();S={...f,...j,lv:{...f.lv,...j.lv},care:{...f.care,...j.care}}}}catch(e){}
S=S||fresh();
const PREF='qaryati_prefs_v1';
const monthSeason=()=>{const m=new Date().getMonth()+1;return m===10||m===11?'harvest':m===12||m<=2?'winter':m<=4?'spring':m<=6?'threshing':''};
const liveS=old=>{const st=liveRead();let p={};try{p=JSON.parse(localStorage.getItem(PREF)||'{}')||{}}catch(e){}const lv={},broken={},stars={};
  for(const k of KEYS){const b=st.buildings[k];lv[k]=b?b.lv:0;stars[k]=b?b.stars:0;if(b&&b.lv&&b.cond===3)broken[k]=1}
  return Object.assign(fresh(),old||{},{res:Object.assign({},st.balance),lv,broken,stars,mute:p.mute?1:0,night:p.night?1:0,seen:1,stage:st.stage,season:monthSeason(),inv:{},unlocked:{post_office:st.market?1:0},market:st.market?1:0,helped:1,salmaFixed:1})};
const SJN={math:'رياضيات',science:'علوم',life:'تربية حياتية',arabic:'عربي',english:'إنجليزي'};
const grpOf=k=>{const v=VS&&VS.buildings[k];return v&&v.subj?VG.subjects[v.subj].units[v.unit]:null};
if(LIVE){S=liveS();for(const k of KEYS){const v=VS.buildings[k];B[k].res=v.res;if(v.subj){const u=grpOf(k);B[k].sub=SJN[v.subj]+': '+u.title.split('، ')[0];B[k].ch=B[k].ch||'pv'}}}
const save=()=>{if(LIVE){try{localStorage.setItem(PREF,JSON.stringify({mute:S.mute,night:S.night}))}catch(e){}return}try{localStorage.setItem('qaryati-v5',JSON.stringify(S))}catch(e){}};
window.claude?.hot?.snapshot?.(()=>S);
const say=t=>{$('live').textContent=t};

/* ---------------- images ---------------- */
const IM={},NIGHT={};
const ALL=['village_base','village_base_night','alliance_map','panel_wood','button_green','banner_ribbon',
 ...RK.map(k=>'icon_'+k),'icon_star','zaytoun_mascot','zaytoun_cheer','zaytoun_think','zaytoun_sad',
 ...KEYS.flatMap(k=>[k+'_lv1',k+'_lv3',k+'_ruined'])];
const mkc=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const loadImg=n=>new Promise(r=>{if(IM[n])return r(IM[n]);const i=new Image();i.decoding='async';i.onload=()=>{IM[n]=i;r(i)};i.onerror=()=>r(null);i.src=IMGP(n)});
const nightOf=n=>{if(NIGHT[n])return NIGHT[n];const i=IM[n];if(!i)return null;const c=mkc(i.width,i.height),x=c.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='source-atop';x.fillStyle='rgba(18,26,70,.5)';x.fillRect(0,0,c.width,c.height);NIGHT[n]=c;return c};
const sprName=k=>{const s=sp(k);return S.broken[k]?s+'_ruined':S.lv[k]>=3?s+'_lv3':S.lv[k]===2&&IM[s+'_lv2']?s+'_lv2':s+'_lv1'};
/* graded decay: dust after 3 days, cracks after 7, ruin after 21 */
const ageOf=k=>LIVE?(VS.buildings[k]?VS.buildings[k].overdue:0):S.day-(S.care[k]??S.day);
const condOf=k=>LIVE?(!S.lv[k]?0:S.broken[k]?3:VS.buildings[k]?Math.min(2,VS.buildings[k].cond):0):!S.lv[k]||!B[k].ch?0:S.broken[k]?3:(a=>a>=21?3:a>=7?2:a>=3?1:0)(ageOf(k));
const wornOf=(nm,c)=>{const art=nm.replace(/_(lv1|lv2|lv3)$/,'')+(c===1?'_dusty':'_cracked');if(IM[art])return art;const key=nm+'~'+c;if(IM[key])return key;const i=IM[nm];if(!i)return nm;const cw=i.width,chh=i.height,cc=mkc(cw,chh),x=cc.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='source-atop';
  x.fillStyle=c===1?'rgba(150,118,72,.30)':'rgba(118,88,56,.42)';x.fillRect(0,0,cw,chh);let s=nm.length*97+c*13;const r=()=>{s=(s*9301+49297)%233280;return s/233280};
  x.fillStyle='rgba(90,70,45,.35)';for(let n=0;n<170;n++){x.beginPath();x.arc(r()*cw,chh*.2+r()*chh*.78,(1+r()*2.5)*cw/500,0,7);x.fill()}
  x.strokeStyle='rgba(255,255,255,.6)';x.lineWidth=Math.max(1,cw/320);const wx=cw*.2,wy=chh*.4,L=cw*.13;for(let a=0;a<6;a++){x.beginPath();x.moveTo(wx,wy);x.lineTo(wx+Math.cos(-a*.32+.2)*L,wy+Math.sin(-a*.32+.2)*L);x.stroke()}
  for(let q=1;q<=3;q++){x.beginPath();for(let a=0;a<6;a++){const rr2=L*q/3.4,px=wx+Math.cos(-a*.32+.2)*rr2,py=wy+Math.sin(-a*.32+.2)*rr2;a?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}
  if(c>=2){x.strokeStyle='rgba(48,30,14,.85)';x.lineWidth=Math.max(2,cw/130);x.lineJoin='round';x.lineCap='round';for(let n=0;n<4;n++){let px=cw*(.22+r()*.56),py=chh*(.34+r()*.28);x.beginPath();x.moveTo(px,py);for(let q=0;q<5;q++){px+=(r()-.5)*cw*.1;py+=chh*.045+r()*chh*.04;x.lineTo(px,py)}x.stroke()}
    x.fillStyle='rgba(60,40,20,.55)';for(let n=0;n<6;n++)x.fillRect(cw*(.2+r()*.6),chh*(.42+r()*.4),cw*.045,chh*.028)}
  IM[key]=cc;return key};

/* prerendered soft sprites */
let CLOUD=[],TOON=[],GLOW,PUFF,SPARK;
const prerender=()=>{
  const cloud=(seed,dark)=>{const c=mkc(360,170),x=c.getContext('2d');let s=seed;const r=()=>{s=(s*9301+49297)%233280;return s/233280};
    for(let i=0;i<9;i++){const cx=60+r()*240,cy=70+r()*45,rr=38+r()*44,g=x.createRadialGradient(cx,cy,0,cx,cy,rr);
      g.addColorStop(0,dark?'rgba(20,40,10,.55)':'rgba(255,255,255,.95)');g.addColorStop(.6,dark?'rgba(20,40,10,.3)':'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,rr,0,7);x.fill()}return c};
  CLOUD=[1,2,3].map(s=>({w:cloud(s*77,0),s:cloud(s*77,1)}));
  TOON=[0,1,2].map(v=>{const c=mkc(420,240),x=c.getContext('2d');const C=[[90,150,62],[160,108,78],[252,100,84],[330,142,64],[210,160,74],[130,170,52],[300,178,52],[60,182,40],[372,180,38]].map(([a,b,r])=>[a+(v-1)*8,b+(v===2?6:0),r*(v===1?1.05:1)]);
    x.fillStyle='#cfdcec';C.forEach(([a,b,r])=>{x.beginPath();x.arc(a,b+12,r,0,7);x.fill()});x.fillStyle='#fff';C.forEach(([a,b,r])=>{x.beginPath();x.arc(a,b,r,0,7);x.fill()});
    x.fillStyle='rgba(255,255,255,.9)';x.fillStyle='#f2f6fb';C.forEach(([a,b,r])=>{x.beginPath();x.arc(a+r*.15,b+r*.35,r*.55,0,7);x.fill()});return c});
  GLOW=mkc(128,128);{const x=GLOW.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,220,140,1)');g.addColorStop(.25,'rgba(255,190,90,.55)');g.addColorStop(1,'rgba(255,160,60,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}
  PUFF=mkc(64,64);{const x=PUFF.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.5,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}
  SPARK=mkc(48,48);{const x=SPARK.getContext('2d');x.translate(24,24);x.fillStyle='#fff7c2';x.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?5:22;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.fill();const g=x.createRadialGradient(0,0,0,0,0,14);g.addColorStop(0,'rgba(255,240,170,.9)');g.addColorStop(1,'rgba(255,200,60,0)');x.fillStyle=g;x.beginPath();x.arc(0,0,14,0,7);x.fill()}};

/* ---------------- audio ---------------- */
let AC=null,MG=null,NOISE=null;
const au=()=>{if(S.mute)return null;try{if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();MG=AC.createGain();MG.gain.value=.7;MG.connect(AC.destination);
  const b=AC.createBuffer(1,AC.sampleRate*.6,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;NOISE=b}
  if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}};
const tone=(f,t=0,d=.15,type='sine',v=.15,f2=null)=>{const a=au();if(!a)return;const o=a.createOscillator(),g=a.createGain(),s=a.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,s);if(f2)o.frequency.exponentialRampToValueAtTime(f2,s+d);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+.012);g.gain.exponentialRampToValueAtTime(.0008,s+d);o.connect(g).connect(MG);o.start(s);o.stop(s+d+.05)};
const noise=(t=0,d=.2,v=.2,freq=800,q=.7,type='lowpass')=>{const a=au();if(!a||!NOISE)return;const s=a.currentTime+t,src=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();src.buffer=NOISE;fl.type=type;fl.frequency.value=freq;fl.Q.value=q;g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.001,s+d);src.connect(fl).connect(g).connect(MG);src.start(s);src.stop(s+d+.02)};
const SFX={
 tap:()=>tone(520,0,.09,'sine',.18,880),
 ui:()=>tone(700,0,.07,'triangle',.12,1000),
 open:()=>{noise(0,.18,.12,1800,1,'bandpass');tone(400,0,.14,'sine',.1,700)},
 close:()=>{noise(0,.12,.08,1200,1,'bandpass');tone(600,0,.1,'sine',.08,350)},
 coin:i=>{const f=1050+(i||0)*55;tone(f,0,.09,'triangle',.11);tone(f*1.5,.05,.12,'sine',.07)},
 tick:()=>tone(1500,0,.03,'square',.03),
 hammer:()=>{noise(0,.07,.25,2600,2,'bandpass');tone(170,0,.1,'sine',.25,90)},
 pop:()=>{tone(300,0,.12,'sine',.22,900);noise(0,.15,.1,3000,1,'highpass')},
 build:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,i*.08,.32,'triangle',.13));tone(262,0,.5,'sine',.08);noise(.3,.4,.04,5000,.6,'highpass')},
 fanfare:()=>{[[523,0],[659,.12],[784,.24],[1047,.4],[988,.56],[1047,.68]].forEach(([f,t])=>{tone(f,t,.3,'square',.05);tone(f,t,.4,'triangle',.12)});noise(.4,.6,.05,6000,.5,'highpass')},
 wrong:()=>{tone(240,0,.18,'square',.06,200);tone(180,.14,.26,'square',.06,150)},
 right:()=>{[784,988,1175].forEach((f,i)=>tone(f,i*.07,.22,'triangle',.13));tone(2349,.2,.35,'sine',.03)},
 crumble:()=>{noise(0,.9,.35,500,.8);tone(110,0,.5,'sine',.3,40);noise(.25,.5,.2,1500,1,'bandpass')},
 whoosh:()=>noise(0,.45,.14,900,.6,'bandpass'),
 chirp:()=>{const b=rnd(2400,3400);for(let i=0;i<R(2,4);i++)tone(b,i*.09,.06,'sine',.025,b*1.35)},
 cricket:()=>{for(let i=0;i<3;i++)tone(4200,i*.05,.03,'sine',.012)},
 deny:()=>{tone(200,0,.12,'sawtooth',.05);tone(160,.1,.15,'sawtooth',.05)},
 chime:()=>{[1319,1568,2093].forEach((f,i)=>{tone(f,i*.09,.5,'sine',.07);tone(f*2,i*.09,.25,'sine',.02)})},
 rooster:()=>{tone(520,0,.14,'sawtooth',.018,760);tone(760,.14,.22,'sawtooth',.02,820);tone(820,.36,.5,'sawtooth',.018,560)},
 bleat:()=>{const b=rnd(330,420);for(let i=0;i<5;i++)tone(b+(i%2?18:0),i*.07,.09,'sawtooth',.014)},
 water:()=>{for(let i=0;i<4;i++)noise(i*.11,.12,.05,rnd(900,1600),4,'bandpass')},
 far:()=>{for(let i=0;i<3;i++){noise(i*.32,.05,.05,2400,2,'bandpass');tone(150,i*.32,.06,'sine',.04,90)}},
 laugh:()=>{const b=rnd(700,900);for(let i=0;i<4;i++)tone(b-i*30,i*.11,.08,'triangle',.02,b-i*30+120)}};
/* أصوات القرية: عصافير بالنهار، زيز بالليل، ومرّات ديك، خاروف، مي، دقّ بعيد، أو ولاد بيضحكوا. */
const ambient=night=>{if(night)return SFX.cricket();const r=Math.random();if(r<.5)SFX.chirp();else if(r<.6)SFX.rooster();else if(r<.72)SFX.bleat();else if(r<.84)SFX.water();else if(r<.93)SFX.far();else SFX.laugh()};
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};

/* ---------------- canvas & camera ---------------- */
const cv=$('game'),ctx=cv.getContext('2d');
let vw=390,vh=844,dpr=1,ST=0,SB=0;
const cams={village:{x:806,y:440,z:1},alliance:{x:800,y:450,z:1},town:{x:800,y:450,z:1}};
let scene='village',cam=cams.village;
const zMin=()=>Math.max(vw/W,Math.min(vh/H,vw/W*1.9));
const zCover=()=>Math.max(vw/W,vh/H);
const zMax=()=>Math.max(zMin()*2.4,2.1);
const zStart=()=>Math.max(zMin(),Math.min(zCover(),vh/1250));
const bounds=(c,z=c.z)=>{const hw=vw/2/z,hh=vh/2/z,pt=(ST+100)/z,pb=(SB+96)/z;let y0=hh-pt,y1=H-hh+pb;if(y0>y1)y0=y1=(y0+y1)/2;return{x0:hw>=W/2?W/2:hw,x1:hw>=W/2?W/2:W-hw,y0,y1}};
const resize=()=>{vw=innerWidth||390;vh=innerHeight||844;dpr=Math.min(LOW?1:2,window.devicePixelRatio||1);cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);
  const sf=$('safe');if(sf&&getComputedStyle){const cs=getComputedStyle(sf);ST=parseFloat(cs.paddingTop)||0;SB=parseFloat(cs.paddingBottom)||0}
  for(const c of Object.values(cams)){c.z=clamp(c.z,zMin(),zMax());const b=bounds(c);c.x=clamp(c.x,b.x0,b.x1);c.y=clamp(c.y,b.y0,b.y1)}};
const w2s=(x,y,c=cam)=>[(x-c.x)*c.z+vw/2,(y-c.y)*c.z+vh/2];
const s2w=(x,y,c=cam)=>[(x-vw/2)/c.z+c.x,(y-vh/2)/c.z+c.y];
let camAnim=null;
const camTo=(x,y,z,dur=.7,ease=E.inOut)=>{z=clamp(z??cam.z,zMin(),zMax());const b=bounds(cam,z);camAnim={c:cam,f:{x:cam.x,y:cam.y,z:cam.z},t:{x:clamp(x,b.x0,b.x1),y:clamp(y,b.y0,b.y1),z},k:0,d:RM?.01:dur,e:ease};cam.vx=cam.vy=0};
let shakeA=0;const shake=a=>{if(!RM)shakeA=Math.max(shakeA,a)};

/* ---------------- world: living things ---------------- */
const TREES=[[785,235,150,95,322],[285,170,62,52,225],[150,485,75,55,560],[1300,150,68,50,215],[1465,395,72,55,460],[1415,520,70,55,592],[710,65,85,60,150],[1350,790,80,55,872],[40,800,60,70,890]].map(([cx,cy,rx,ry,ay],i)=>({cx,cy,rx,ry,ay,ph:i*1.7,c:null}));
const cutTrees=()=>{const img=IM.village_base,k=img.width/W;for(const t of TREES){const pad=8,x0=t.cx-t.rx-pad,y0=t.cy-t.ry-pad,w=(t.rx+pad)*2,h=t.ay-y0;
  const c=mkc(Math.round(w*k),Math.round(h*k)),x=c.getContext('2d');x.drawImage(img,x0*k,y0*k,w*k,h*k,0,0,c.width,c.height);
  x.globalCompositeOperation='destination-in';const g=x.createRadialGradient(c.width/2,(t.cy-y0)*k,0,c.width/2,(t.cy-y0)*k,Math.max(t.rx,t.ry)*k);g.addColorStop(0,'#000');g.addColorStop(.82,'#000');g.addColorStop(1,'rgba(0,0,0,0)');
  x.save();x.translate(c.width/2,(t.cy-y0)*k);x.scale(1,t.ry/t.rx);x.translate(-c.width/2,-(t.cy-y0)*k);x.fillStyle=g;x.fillRect(0,-c.height,c.width,c.height*3);x.restore();
  t.c=c;t.x0=x0;t.y0=y0;t.w=w;t.h=h;
  if(IM.village_base_night){const n=mkc(c.width,c.height),nx=n.getContext('2d');nx.drawImage(IM.village_base_night,x0*k,y0*k,w*k,h*k,0,0,c.width,c.height);nx.globalCompositeOperation='destination-in';nx.drawImage(c,0,0);t.n=n}}};
const STREAM=(()=>{const p=[[-20,745],[150,790],[300,808],[500,828],[700,840],[850,846],[1000,832],[1200,814],[1350,792],[1500,748],[1620,712]];const seg=[];let L=0;for(let i=0;i<p.length-1;i++){const [a,b]=[p[i],p[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);seg.push({a,b,l,s:L});L+=l}return{seg,L}})();
const RIVER=(()=>{const p=[[935,195],[925,260],[905,330],[880,420],[862,520],[842,620],[822,720],[832,820],[852,910]];const seg=[];let L=0;for(let i=0;i<p.length-1;i++){const [a,b]=[p[i],p[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);seg.push({a,b,l,s:L});L+=l}return{seg,L}})();
const along=(P,s)=>{s=((s%P.L)+P.L)%P.L;for(const g of P.seg)if(s<=g.s+g.l){const t=(s-g.s)/g.l;return[lerp(g.a[0],g.b[0],t),lerp(g.a[1],g.b[1],t),(g.b[0]-g.a[0])/g.l,(g.b[1]-g.a[1])/g.l]}const g=P.seg[P.seg.length-1];return[g.b[0],g.b[1],1,0]};
const mkStreaks=(n,P,hw)=>Array.from({length:n},()=>({s:rnd(0,P.L),o:rnd(-1,1)*hw,v:rnd(28,52),l:rnd(8,18),ph:rnd(0,7)}));
const streaks={village:mkStreaks(70,STREAM,16),alliance:mkStreaks(60,RIVER,20)};
const clouds={village:[0,1,2,0,1].map((k,i)=>({k,x:rnd(-300,1600),y:rnd(-60,260),s:rnd(.9,1.6),v:rnd(9,16)})),alliance:[0,1,2,1].map(k=>({k,x:rnd(-300,1600),y:rnd(-40,500),s:rnd(1,1.7),v:rnd(9,15)}))};
streaks.town=streaks.alliance;clouds.town=clouds.alliance;
const birds=Array.from({length:5},(_,i)=>({x:rnd(-400,1200),y:rnd(30,200),v:rnd(45,70),ph:rnd(0,7),s:rnd(.8,1.2),g:i<3?0:1}));
const flies=Array.from({length:22},()=>({x:rnd(60,1540),y:rnd(120,780),ph:rnd(0,7),sp:rnd(.4,1)}));
const LAMPS=[[700,652],[900,652],[806,390],[540,402],[1072,402],[806,560]];
/* ناس رايحين جايين بين الساحة والمباني اللي انبنت، وكل ما تكبر القرية بيزيدوا (لحد ٦). */
const ERR=[],ERRC=['w','m','k','w2','k2','m2','mg'],CARRY={taboon:'bread',well:'jar',canal:'jar',olive_press:'oil',shop:'box',post_office:'letter',library:'book',school:'book'};
const errTick=dt=>{const built=ACT().filter(k=>S.lv[k]&&!S.broken[k]&&!B[k].sc),tot=built.reduce((a,k)=>a+S.lv[k],0),want=LOW?Math.min(2,built.length):Math.min(6,built.length?1+Math.floor(tot/3):0);
  while(ERR.length>want)ERR.pop();
  if(ERR.length<want&&Math.random()<dt*.5){const k=built[Math.floor(Math.random()*built.length)],b=B[k];ERR.push({c:ERRC[Math.floor(Math.random()*ERRC.length)],k,ax:PLAZA.x+rnd(-60,60),ay:PLAZA.y+rnd(-20,30),bx:b.x+rnd(-18,18),by:b.y+14,t:0,dur:rnd(7,12),back:0,x:0,y:0,face:1,walk:0,th:Math.random()*6})}
  for(let i=ERR.length-1;i>=0;i--){const p=ERR[i];if(!S.lv[p.k]||!inStage(p.k)){ERR.splice(i,1);continue}p.t+=dt/p.dur;if(p.t>=1){if(p.back){ERR.splice(i,1);continue}p.back=1;p.t=0;p.wait=rnd(.8,2)}
    if(p.wait>0){p.wait-=dt;p.t=0;p.walk=0;continue}const e=p.t<.5?2*p.t*p.t:1-Math.pow(-2*p.t+2,2)/2,[x0,y0,x1,y1]=p.back?[p.bx,p.by,p.ax,p.ay]:[p.ax,p.ay,p.bx,p.by];
    const nx=x0+(x1-x0)*e,ny=y0+(y1-y0)*e-Math.sin(e*Math.PI)*24;if(Math.abs(nx-p.x)>.01)p.face=nx>p.x?1:-1;p.x=nx;p.y=ny;p.walk+=dt*10}};
const drawCarry=p=>{const it=p.back?CARRY[p.k]:null;if(!it)return;const s=1.35*(p.c[0]==='k'?.78:1);ctx.save();ctx.translate(p.x,p.y-41*s);
  if(it==='jar'){ctx.fillStyle='#b8693a';ctx.beginPath();ctx.ellipse(0,0,5,6,0,0,7);ctx.fill();ctx.fillRect(-2,-9,4,4)}
  else if(it==='bread'){ctx.fillStyle='#8a5a2b';ctx.fillRect(-8,-2,16,5);ctx.fillStyle='#e6b36a';ctx.beginPath();ctx.ellipse(-3,-3,5,3,0,0,7);ctx.ellipse(4,-3,5,3,0,0,7);ctx.fill()}
  else if(it==='oil'){ctx.fillStyle='#6b8a2b';ctx.fillRect(-4,-8,8,12);ctx.fillStyle='#e0a91c';ctx.fillRect(-2,-11,4,3)}
  else{ctx.fillStyle=it==='letter'?'#fff6e2':it==='book'?'#24364f':'#c9a36a';ctx.fillRect(-6,-5,12,9);ctx.strokeStyle='#2b1d0e';ctx.lineWidth=1;ctx.strokeRect(-6,-5,12,9)}ctx.restore()};
const PEOPLE=[{c:'w',th:0,sp:.11,r:1},{c:'m',th:2.1,sp:-.09,r:.92},{c:'k',th:4,sp:.24,r:.85},{c:'w2',th:3,sp:-.12,r:1.04},{c:'k2',th:5.2,sp:.2,r:.8},{c:'m2',th:1,sp:.08,r:.97}].map(p=>({...p,x:0,y:0,face:1,walk:0,stop:0}));
const PLAZA={x:806,y:404,rx:262,ry:142};
const Z={x:870,y:470,tx:870,ty:470,face:-1,pose:'mascot',poseT:0,hop:0,wait:2,walk:0,busy:0,jump:0,bub:null};

/* ---------------- particles & fx ---------------- */
const P=[];        // world particles
const SP=[];       // screen particles
const FLY=[];      // flying icons (screen)
const FT=[];       // floating text (world)
const RIP=[];      // fountain ripples
const WX=[];       // weather (screen)
const PCAP=arr=>arr===WX?(LOW?220:600):arr===SP?(LOW?120:260):(LOW?160:420);
const part=(o,arr=P)=>{if(arr.length>=PCAP(arr))return;arr.push({x:0,y:0,vx:0,vy:0,g:0,life:1,age:0,sz:10,rot:0,vr:0,fade:1,...o})};
const dust=(x,y,n=10,sc=1)=>{for(let i=0;i<n;i++)part({type:'puff',x:x+rnd(-40,40)*sc,y:y+rnd(-6,4),vx:rnd(-40,40)*sc,vy:rnd(-30,-6),life:rnd(.7,1.3),sz:rnd(26,46)*sc,col:'rgba(214,190,150,'})};
const sparkles=(x,y,n=16,sp=220)=>{for(let i=0;i<n;i++){const a=rnd(0,7),v=rnd(60,sp);part({type:'spark',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-80,g:240,life:rnd(.6,1.1),sz:rnd(14,30),rot:rnd(0,7),vr:rnd(-6,6)})}};
const chunks=(x,y,w)=>{for(let i=0;i<22;i++)part({type:'chunk',x:x+rnd(-w/2.5,w/2.5),y:y-rnd(10,w*.6),vx:rnd(-120,120),vy:rnd(-260,-60),g:620,life:rnd(.9,1.4),sz:rnd(5,12),rot:rnd(0,7),vr:rnd(-9,9),col:['#d9c7a0','#b9a47c','#8a6a3b','#e6d7b2'][R(0,3)],floor:y+rnd(-4,10)})};
const confetti=()=>{const C=['#b8162e','#2f7d3a','#111','#fff','#e0a91c'];for(let i=0;i<(RM?20:130);i++)part({type:'conf',x:rnd(0,vw),y:rnd(-vh*.6,-10),vx:rnd(-40,40),vy:rnd(80,220),g:60,life:rnd(2.4,3.6),sz:rnd(6,11),rot:rnd(0,7),vr:rnd(-8,8),col:C[R(0,4)],sw:rnd(0,7)},SP)};
const floatTxt=(x,y,t,col='#fff')=>{if(FT.length>=40)FT.shift();FT.push({x,y,t,col,age:0})};

/* ---------------- buildings state ---------------- */
const BS={};AK.forEach(k=>BS[k]={bt:9,bA:0,pop:9,state:null,st:0,dur:0,sel:0,shk:0,next:null});
const bounceB=(k,a=.14)=>{BS[k].bt=0;BS[k].bA=a};
const bSize=k=>{const im=IM[sprName(k)]||IM[sp(k)+'_lv1'];const w=B[k].w*(S.lv[k]===2?1.08:1);return [w,im?w*im.height/im.width:w]};

/* ---------------- HUD state ---------------- */
const shown={};RK.forEach(k=>shown[k]=S.res[k]);let shownLv=totalLv();
const pend={stone:0,water:0,olive:0,stamp:0};let pendLv=0;const chipPop={};let lvPop=0;
let hud={chips:{},badge:null,dock:[],top:[]};
let menu=null;      // radial menu
let reward=null;    // reward overlay
let wipe=null;      // cloud transition
let toast=null;     // top toast
let hint={hand:!S.seen,drag:!S.seen,t:0};
let pressed=null;   // ui id pressed
let UI=[];          // hit regions rebuilt each frame
let T=0,last=0,chirpT=3,started=false,busy=0;

/* ---------------- text helpers ---------------- */
const font=(s,w=800)=>`${w} ${s}px ${FONT}`;
const txt=(s,x,y,{size=16,w=800,col='#fff',stroke=null,sw=4,align='center',base='middle',rtl=true,c=ctx}={})=>{s=gx(s);c.font=font(size,w);c.textAlign=align;c.textBaseline=base;try{c.direction=rtl?'rtl':'ltr'}catch(e){}if(stroke){c.lineJoin='round';c.lineWidth=sw;c.strokeStyle=stroke;c.strokeText(s,x,y)}c.fillStyle=col;c.fillText(s,x,y)};
const wrap=(s,maxW,size,w=700)=>{ctx.font=font(size,w);const words=s.split(' '),lines=[];let cur='';for(const wd of words){const t=cur?cur+' '+wd:wd;if(ctx.measureText(t).width>maxW&&cur){lines.push(cur);cur=wd}else cur=t}if(cur)lines.push(cur);return lines};
const rr=(x,y,w,h,r,c=ctx)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()};
const nine=(img,x,y,w,h,s,d)=>{if(!img)return;const iw=img.width,ih=img.height;const sx=[0,s,iw-s,iw],sy=[0,s,ih-s,ih],dx=[x,x+d,x+w-d,x+w],dy=[y,y+d,y+h-d,y+h];for(let i=0;i<3;i++)for(let j=0;j<3;j++){const sw=sx[i+1]-sx[i],sh=sy[j+1]-sy[j],dw=dx[i+1]-dx[i],dh=dy[j+1]-dy[j];if(sw>0&&sh>0&&dw>0&&dh>0)ctx.drawImage(img,sx[i],sy[j],sw,sh,dx[i],dy[j],dw,dh)}};
const woodPill=(x,y,w,h,r=h/2)=>{ctx.save();ctx.fillStyle='rgba(40,22,6,.35)';rr(x,y+3,w,h,r);ctx.fill();const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#a8733f');g.addColorStop(.5,'#8a5a2b');g.addColorStop(1,'#6b421c');ctx.fillStyle=g;rr(x,y,w,h,r);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#f2cf8a';ctx.stroke();ctx.restore()};
const creamPill=(x,y,w,h,r=h/2,brd='#8a5a2b')=>{ctx.save();ctx.fillStyle='rgba(40,22,6,.3)';rr(x,y+3,w,h,r);ctx.fill();ctx.fillStyle='#fff6e2';rr(x,y,w,h,r);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=brd;ctx.stroke();ctx.restore()};
const drawImgC=(n,x,y,h,a=1)=>{const i=IM[n];if(!i)return;const w=h*i.width/i.height;ctx.globalAlpha=a;ctx.drawImage(i,x-w/2,y-h/2,w,h);ctx.globalAlpha=1};
const ui=(o)=>UI.push(o);
const pScale=id=>pressed===id?.9:1;


/* vector icons (no emoji: same look on every device) */
const icon=(name,sz,col='#fff6e2')=>{ctx.save();const k=sz/24;ctx.scale(k,k);ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=2.6;
  if(name==='sound'||name==='mute'){ctx.beginPath();ctx.moveTo(-9,-4);ctx.lineTo(-4,-4);ctx.lineTo(2,-9);ctx.lineTo(2,9);ctx.lineTo(-4,4);ctx.lineTo(-9,4);ctx.closePath();ctx.fill();
    if(name==='sound'){ctx.beginPath();ctx.arc(3,0,5,-.9,.9);ctx.stroke();ctx.beginPath();ctx.arc(3,0,9.5,-.9,.9);ctx.stroke()}else{ctx.beginPath();ctx.moveTo(6,-5);ctx.lineTo(12,5);ctx.moveTo(12,-5);ctx.lineTo(6,5);ctx.stroke()}}
  else if(name==='family'){ctx.beginPath();ctx.arc(-5,-6,4,0,7);ctx.arc(6,-3,3.2,0,7);ctx.fill();ctx.beginPath();ctx.moveTo(-12,11);ctx.quadraticCurveTo(-12,-1,-5,-1);ctx.quadraticCurveTo(2,-1,2,11);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(1,11);ctx.quadraticCurveTo(1,2,6,2);ctx.quadraticCurveTo(12,2,12,11);ctx.closePath();ctx.fill()}
  else if(name==='moon'){ctx.save();ctx.beginPath();ctx.rect(-14,-14,28,28);ctx.arc(5,-4,8,0,7,true);ctx.clip();ctx.beginPath();ctx.arc(0,0,9,0,7);ctx.fill();ctx.restore();ctx.fillStyle='#ffe58a';ctx.beginPath();ctx.arc(7,6,1.4,0,7);ctx.arc(9,-7,1,0,7);ctx.fill()}
  else if(name==='sun'){ctx.fillStyle='#ffd34d';ctx.beginPath();ctx.arc(0,0,6,0,7);ctx.fill();ctx.strokeStyle='#ffd34d';for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*9,Math.sin(a)*9);ctx.lineTo(Math.cos(a)*12,Math.sin(a)*12);ctx.stroke()}}
  else if(name==='hourglass'){ctx.strokeStyle='#5e3b17';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-8,-11);ctx.lineTo(8,-11);ctx.moveTo(-8,11);ctx.lineTo(8,11);ctx.stroke();ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-6,-11);ctx.quadraticCurveTo(-6,-2,0,0);ctx.quadraticCurveTo(-6,2,-6,11);ctx.moveTo(6,-11);ctx.quadraticCurveTo(6,-2,0,0);ctx.quadraticCurveTo(6,2,6,11);ctx.stroke();
    const f=(T*.5)%1;ctx.fillStyle='#e0a91c';ctx.beginPath();ctx.moveTo(-4.5*(1-f),-8+8*f);ctx.lineTo(4.5*(1-f),-8+8*f);ctx.lineTo(0,-1);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(-5,10);ctx.lineTo(5,10);ctx.lineTo(0,10-7*f);ctx.closePath();ctx.fill()}
  else if(name==='help'){ctx.strokeStyle='#5e3b17';ctx.lineWidth=3.4;ctx.beginPath();ctx.arc(0,-4,6,Math.PI*1.05,Math.PI*2.3);ctx.quadraticCurveTo(0,1,0,4);ctx.stroke();ctx.fillStyle='#5e3b17';ctx.beginPath();ctx.arc(0,10,2.2,0,7);ctx.fill()}
  else if(name==='scroll'){ctx.fillStyle='#f3e4c2';ctx.strokeStyle='#5e3b17';ctx.lineWidth=2;ctx.beginPath();ctx.rect(-8,-10,16,20);ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(0,-10,9,2.6,0,0,7);ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(0,10,9,2.6,0,0,7);ctx.fill();ctx.stroke();ctx.lineWidth=1.6;for(let i=-5;i<=4;i+=3){ctx.beginPath();ctx.moveTo(-5,i);ctx.lineTo(5,i);ctx.stroke()}}
  else if(name==='hand'){ctx.fillStyle='#fff';ctx.strokeStyle='#2b1d0e';ctx.lineWidth=1.8;ctx.beginPath();rr(-3,-14,7,17,3.5);ctx.fill();ctx.stroke();ctx.beginPath();rr(-8,0,17,14,6);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-3,3);ctx.lineTo(-3,6);ctx.moveTo(1.5,3);ctx.lineTo(1.5,6);ctx.moveTo(5.5,3);ctx.lineTo(5.5,6);ctx.stroke();ctx.fillStyle='#b8162e';ctx.fillRect(-7,13,15,4)}
  else if(name==='season'){const se=S.season||'';if(se==='harvest'){ctx.fillStyle='#6b7a2a';ctx.beginPath();ctx.ellipse(-3,2,6,8,-.3,0,7);ctx.fill();ctx.fillStyle='#4a3b5c';ctx.beginPath();ctx.ellipse(5,4,5,7,.3,0,7);ctx.fill();ctx.fillStyle='#8fbf4a';ctx.beginPath();ctx.ellipse(2,-8,8,3,-.5,0,7);ctx.fill()}
    else if(se==='winter'){ctx.fillStyle='#e8eef7';ctx.beginPath();ctx.arc(-4,-3,6,0,7);ctx.arc(3,-5,7,0,7);ctx.arc(8,-1,5,0,7);ctx.fill();ctx.strokeStyle='#8ecbff';ctx.lineWidth=2.4;for(const x of [-5,1,7]){ctx.beginPath();ctx.moveTo(x,5);ctx.lineTo(x-2,11);ctx.stroke()}}
    else if(se==='spring'){for(let i=0;i<5;i++){const a=i*Math.PI*2/5;ctx.fillStyle='#ffd1e0';ctx.beginPath();ctx.ellipse(Math.cos(a)*5.5,Math.sin(a)*5.5,4.5,3.2,a,0,7);ctx.fill()}ctx.fillStyle='#e0a91c';ctx.beginPath();ctx.arc(0,0,3,0,7);ctx.fill()}
    else if(se==='threshing'){ctx.strokeStyle='#f6d77a';ctx.lineWidth=2.2;for(const a of [-.35,0,.35]){ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(0,11);ctx.lineTo(0,-6);ctx.stroke();ctx.fillStyle='#f6d77a';for(let j=0;j<4;j++){ctx.beginPath();ctx.ellipse(-2.2,-6-j*3.2,1.8,2.8,-.5,0,7);ctx.ellipse(2.2,-6-j*3.2,1.8,2.8,.5,0,7);ctx.fill()}ctx.restore()}}
    else if(se==='wedding'){ctx.fillStyle='#b8162e';ctx.beginPath();ctx.moveTo(0,10);ctx.bezierCurveTo(-14,0,-9,-11,0,-4);ctx.bezierCurveTo(9,-11,14,0,0,10);ctx.fill();ctx.fillStyle='#ffe58a';ctx.beginPath();ctx.arc(-9,-9,1.6,0,7);ctx.arc(9,-10,1.3,0,7);ctx.fill()}
    else{ctx.fillStyle='#8fbf4a';ctx.beginPath();ctx.moveTo(-8,8);ctx.quadraticCurveTo(-8,-8,9,-9);ctx.quadraticCurveTo(8,8,-8,8);ctx.fill();ctx.strokeStyle='#3f6b1a';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(-8,8);ctx.lineTo(5,-5);ctx.stroke()}}
  else if(name==='drag'){ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(12,0);ctx.moveTo(-8,-4);ctx.lineTo(-12,0);ctx.lineTo(-8,4);ctx.moveTo(8,-4);ctx.lineTo(12,0);ctx.lineTo(8,4);ctx.stroke()}
  ctx.restore()};
/* ---------------- Zaytoun speech ---------------- */
const speak=(t,o={})=>{t=gx(t);if(o.actT)o.actT=gx(o.actT);if(scene!=='village'){Z.bub=null;return toastMsg(t,Math.min(4,Math.max(2.4,t.length*.06)))}Z.bub={t,age:0,dur:o.dur||Math.max(3.5,t.length*.09),act:o.act||null,actT:o.actT||''};if(o.pose)setPose(o.pose,o.poseDur||2.5);say(t)};
const setPose=(p,d=2)=>{Z.pose=p;Z.poseT=d;if(p==='cheer'){Z.jump=0}};
const zGo=(x,y)=>{Z.tx=x;Z.ty=y;Z.wait=0};
const idleLine=()=>{if(scene!=='village')return;const A=ACT();const br=A.find(k=>S.broken[k]);if(br)return speak(`يا ساتر! ${B[br].n} خرب، صار له ٣ أسابيع بدون مراجعة.`,{pose:'sad',act:()=>openMenu(br),actT:'يلا نصلّح'});
  const cr=A.find(k=>B[k].ch&&condOf(k)===2);if(cr)return speak(`${B[cr].n} بلّش يتشقّق. رمّميه بدرس مراجعة قبل ما يخرب.`,{pose:'think',act:()=>openMenu(cr),actT:'يلا نرمّم'});
  const du=A.find(k=>B[k].ch&&condOf(k)===1);if(du)return speak(`${B[du].n} عليه غبار. مراجعة صغيرة بتلمّعه.`,{pose:'mascot',act:()=>openMenu(du),actT:'يلا ننظّف'});
  const e=A.find(k=>!S.lv[k]&&!locked(k));speak(e?`في أرض فاضية بتستنّى ${B[e].n}. اكبسي على الإشارة الحمرا.`:'قريتك كاملة! طوّري المباني لمستوى ٣ عشان يرفرف العلم.',{pose:'mascot'})};
const locked=k=>k==='post_office'&&!S.unlocked.post_office;

/* ---------------- radial menu ---------------- */
const openMenu=k=>{if(busy)return;if(tut&&tut.step===0){tut.k=k;tutNext()}else if(tut&&tut.step===2)tut.k=k;if(LIVE)return liveMenu(k);const b=B[k],l=S.lv[k],items=[],cnd=condOf(k);
  if(locked(k)){SFX.deny();bounceB(k);speak('هالأرض مسكّرة. بتنفتح بيوم السوق: انجحي باختبار وحدة بأي مبنى.',{pose:'think'});return toastMsg('بتنفتح بيوم السوق')}
  if(S.broken[k])items.push({id:'repair',label:'صلّحي',icon:'icon_star',main:1});
  else if(!l)items.push({id:'build',label:'ابني',icon:'icon_stone',cost:cost(k,0),main:1});
  else{if(b.ch){if(cnd===1)items.push({id:'clean',label:'نظّفي',icon:'icon_water',main:1,sub:plus(15)});else if(cnd===2)items.push({id:'mend',label:'رمّمي',icon:'icon_stone',main:1,sub:plus(15)});else items.push({id:'earn',label:'درس',icon:'icon_'+b.res,sub:plus(30)})}
       if(k==='guesthouse'){items.push({id:'decor',label:'زينة',icon:'icon_star'});if(guest&&guest.ph==='in')items.push({id:'guest',label:'الضيف',icon:'icon_olive',main:1});items.push({id:'ally',label:'التحالف',icon:'icon_star'})}
       if(b.ch&&cnd<2)items.push({id:'test',label:'اختبار',icon:'icon_star',sub:S.stars[k]?'★'.repeat(S.stars[k]):''});
       if(/^science/.test(b.ch||''))items.push({id:'lab',label:'مختبر',icon:'icon_water'});
       if(cnd<2){if(l<3)items.push({id:'up',label:'طوّري',icon:'icon_star',cost:cost(k,l),main:items.every(i=>!i.main)?1:0});
       else items.push({id:'max',label:'أعلى مستوى',icon:'icon_star'})}}
  items.push({id:'info',label:'معلومات',icon:null});
  items.forEach(it=>it.ok=!it.cost||canPay(it.cost));
  menu={k,items,t:0,closing:0};BS[k].sel=1;Z.bub=null;bounceB(k);SFX.open();buzz(8);
  const [w,h]=bSize(k);const [sx,sy]=w2s(b.x,b.y-h*.6);
  if(sy<ST+190||sy>vh-230||sx<70||sx>vw-70)camTo(b.x,b.y-h*.35+60/cam.z,cam.z,.55,E.out);
  if(hint.hand){hint.hand=false;S.seen=1;save()}};
const closeMenu=()=>{if(menu&&!menu.closing){menu.closing=1;menu.t=0;BS[menu.k].sel=0}};
const menuAct=id=>{const k=menu.k;SFX.ui();if(id==='decor'){closeMenu();return decorSheet()}if(LIVE&&liveAct(k,id))return;
  if(id==='info'){closeMenu();return info(k)}
  if(id==='earn'){closeMenu();return lesson(k,'earn')}
  if(id==='repair'){closeMenu();return lesson(k,'repair')}
  if(id==='clean'||id==='mend'){closeMenu();return lesson(k,id)}
  if(id==='test'){closeMenu();return unitTest(k)}
  if(id==='lab'){closeMenu();return labSheet(k)}
  if(id==='guest'){closeMenu();return guestStory()}
  if(id==='ally'){closeMenu();return goScene('alliance')}
  if(id==='max'){closeMenu();return speak(`${B[k].n} بأعلى مستوى، والعلم بيرفرف فوقه!`,{pose:'cheer'})}
  if(id==='up'||id==='build'){const c=cost(k,S.lv[k]);if(!canPay(c)){SFX.deny();buzz([10,40,10]);const it=menu.items.find(i=>i.id===id);it.shk=.5;
      const miss=Object.entries(c).find(([r,v])=>S.res[r]<v)[0];toastMsg(`ناقصك ${RES[miss].n}! حلّي درس ${RES[miss].s}`);speak(`ناقصنا ${RES[miss].n}. كل درس ${RES[miss].s} بيعطينا ${ar(30)}.`,{pose:'think'});return}
    closeMenu();upgrade(k)}};


/* ---------------- LIVE: menu actions on the real lessons ---------------- */
const LH=(code,id)=>window.LEARNER&&window.LEARNER.lessonHref?window.LEARNER.lessonHref(code,id):null;
const codeOf=sj=>VG.subjects[sj]?VG.subjects[sj].code:null;
const HOME=LIVE?window.BUSTAN_LIVE.home:'';
const leave=(href,msg)=>{if(!href)return;SFX.whoosh();toastMsg(msg||'رايحين عالدرس…',1.4);setTimeout(()=>{try{location.href=href}catch(e){}},QA?0:650);if(window.BUSTAN_LIVE&&window.BUSTAN_LIVE.went)window.BUSTAN_LIVE.went(href)};
const unitOf=grpOf,resN=r=>RES[r].n;
const liveMenu=k=>{const b=B[k],v=VS.buildings[k]||{},l=S.lv[k],items=[],cnd=condOf(k),u=grpOf(k),ic='icon_'+v.res;
  if(v.locked&&!l){SFX.deny();bounceB(k);speak('هالأرض بتنفتح بيوم السوق: لما تتقني أول درس مراجعة لوحدة، أو تخلّصي تمرين وحدة كاملة.',{pose:'think'});return toastMsg('بتنفتح بيوم السوق')}
  if(l&&(S.broken[k]||cnd))items.push({id:'review',label:S.broken[k]?'صلّحي':cnd===2?'رمّمي':'نظّفي',icon:S.broken[k]?'icon_star':ic,main:1});
  if(u&&v.next&&!GAME)items.push({id:'earn',label:'درس',icon:ic,sub:plus(VR.earn.lesson),main:items.length?0:1});
  if(u&&window.QARYATI_Q&&window.QARYATI_Q.has(window.BUSTAN_LIVE.grade,v.subj))items.push({id:'practice',label:'تمرين',icon:ic,sub:plus(VR.earn.practice.first),main:items.length?0:1});
  if(l<VR.cost.length)items.push({id:l?'up':'build',label:l?'طوّري':'ابني',icon:l?'icon_star':ic,cost:cost(k,l),main:items.every(i=>!i.main)?1:0,lock:!v.open});
  else items.push({id:'max',label:'أعلى مستوى',icon:'icon_star'});
  if(k==='guesthouse')items.push({id:'decor',label:'زينة',icon:'icon_star'});
  items.push({id:'info',label:'معلومات',icon:null});
  items.forEach(it=>it.ok=(!it.cost||canPay(it.cost))&&!it.lock);
  menu={k,items,t:0,closing:0};BS[k].sel=1;Z.bub=null;bounceB(k);SFX.open();buzz(8);
  const [w,h]=bSize(k);const [sx,sy]=w2s(b.x,b.y-h*.6);if(sy<ST+190||sy>vh-230||sx<70||sx>vw-70)camTo(b.x,b.y-h*.35+60/cam.z,cam.z,.55,E.out)};
const needText=(k,lv)=>{const r=VR.buildings[k],v=VS.buildings[k],st=VR.earn.practice.step;
  if(Array.isArray(r.total))return `بدّك ${ar(r.total[lv-1])} خطوات بكل المواد: كل درس متقن خطوة، وكل ${ar(st)} أجوبة صح من أول مرة بالتمرين خطوة.`;
  const u=grpOf(k),U=VS.subjects[v.subj][v.unit],n=Math.max(1,Math.ceil(VR.unlock[lv-1]*Math.min(U.n,VR.unlockCap)));
  return `بدّك ${ar(n)} ${n===1?'خطوة':'خطوات'} بـ«${u.title.split('، ')[0]}» (${SJN[v.subj]})، وإنتِ عملتِ ${ar(U.m)}. ${GAME?'':'كل درس متقن خطوة، و'}كل ${ar(st)} أجوبة صح من أول مرة بالتمرين خطوة.`};
const liveAct=(k,id)=>{const v=VS.buildings[k]||{};
  if(id==='practice'){closeMenu();practiceSheet(k);return true}
  if(id==='earn'){closeMenu();const code=codeOf(v.subj);if(!v.next)return leave(LH(code)),true;return leave(LH(code,v.next),'رايحين على درس '+SJN[v.subj]),true}
  if(id==='review'){closeMenu();speak(`${B[k].n} بيرجع نظيف لما تخلّصي «نراجع» بصفحة المادة.`,{pose:'think',act:()=>leave(v.subj==='math'?HOME:LH(codeOf(v.subj)),'رايحين على «نراجع»'),actT:'روحي راجعي',dur:7});return true}
  if(id==='up'||id==='build'){const l=S.lv[k],r=v.res;if(!v.open){SFX.deny();buzz([10,40,10]);toastMsg('لسا مسكّر');speak(needText(k,l+1),{pose:'think'});return true}
    if(S.res[r]<cost(k,l)[r]){SFX.deny();toastMsg(`ناقصك ${resN(r)}! تمرّني ${SJN[v.subj]||''}`);speak(`${resN(r)} بييجي من ${SJN[v.subj]||'الرياضيات'}: كل جواب صح من أول مرة بالتمرين ${ar(VR.earn.practice.first)}، لحد ${ar(VR.earn.practice.daily)} باليوم${GAME?'':`، وكل درس متقن ${ar(VR.earn.lesson)}`}.`,{pose:'think'});return true}
    const L=window.BUSTAN_LIVE,res=window.VILLAGE.build(L.progress(),L.ledger(),k,Date.now(),L.device(),L.grade,L.log());
    if(res.error){SFX.deny();toastMsg(res.error==='locked'?'لسا مسكّر':'ناقصك '+resN(r));return true}
    closeMenu();L.write(res.ledger).then(ok=>{if(!ok)toastMsg('ما انحفظ البناء. جرّبي كمان مرة.')});upgrade(k);return true}
  return false};
const liveRefresh=()=>{if(!LIVE)return;const N=liveS(S);for(const r of RK){S.res[r]=N.res[r];shown[r]=Math.min(shown[r],S.res[r])}if(!busy){S.lv=N.lv;S.broken=N.broken}S.stars=N.stars;S.unlocked=N.unlocked;S.market=N.market};
/* what was earned since the last visit flies in from the fountain, once, resource by resource */
const liveWelcome=()=>{pjLoad(1);badgeCheck(true);{const sm=seasonMission(),fk='qaryati_sm_'+window.BUSTAN_LIVE.who+'_'+dayOf(Date.now());let had=false;try{had=localStorage.getItem(fk)==='1'}catch(e){}/* أول يوم الترحيب أهم: المهمة بتستنّى للزيارة الجاية. */if(!sm.done&&!had&&tutDone()){try{localStorage.setItem(fk,'1')}catch(e){}setTimeout(()=>toastMsg(`مهمة الموسم «${sm.n}»: ${ar(sm.have)} من ${ar(sm.k)}`,3),QA?0:4000)}}let any=0;RK.forEach((r,i)=>{const gain=VS.earned[r]-(VS.seen[r]||0);if(gain<=0)return;any=1;pend[r]+=gain;shown[r]=S.res[r]-gain;const [sx,sy]=w2s(806,400);
    setTimeout(()=>flyIcons(Math.min(9,Math.max(4,Math.round(gain/8))),'icon_'+r,[sx,sy],()=>chipPos(r),gain,f=>{pend[r]-=f.v;chipPop[r]=1;SFX.coin(f.i)},{d:.8,delay:.3}),QA?0:i*500);
    setTimeout(()=>toastMsg(`ربحتِ ${ar(gain)} ${resN(r)} من ${GAME?'تمرينك':'دروسك وتمرينك'}!`,2.4),QA?0:600+i*900)});
  if(any)window.BUSTAN_LIVE.write(window.VILLAGE.seenEarned(window.BUSTAN_LIVE.ledger(),VS.earned));
  if(VS.market&&!liveFlag('market')){liveFlag('market',1);setTimeout(()=>marketDay(),QA?0:2600)}};
const liveFlag=(k,v)=>{const id='qaryati_'+k+'_'+(window.BUSTAN_LIVE.who||'');try{if(v){localStorage.setItem(id,'1');return true}return localStorage.getItem(id)==='1'}catch(e){return false}};
/* تمرين جوا اللعبة: سؤال من مادة المبنى ووحداته (questions.js). كل سؤال بيخلص بينكتب بسجل التعلّم، ومنه الموارد وتقرير الأهل.
   - بعد غلطتين: بيبيّن الجواب الصح وليش، وما بيعطي موارد (ما في ربح بالتخمين)، والجواب بينحسب بالتقرير.
   - آخر ١٢ سؤال ما بيرجعوا، و«اسمعي» بيقرا السؤال (ولحاله للصف الأول والثاني). */
const RECENT=[],recent=new Set(),seenQ=id=>{if(!id||recent.has(id))return;RECENT.push(id);recent.add(id);if(RECENT.length>12)recent.delete(RECENT.shift())};
const kidGrade=()=>LIVE?window.BUSTAN_LIVE.grade:((S.kid&&S.kid.grade)||3);
const strip=h=>String(h||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const voiceFor=en=>{try{const vs=speechSynthesis.getVoices();return vs.find(v=>en?/^en/i.test(v.lang):/^ar/i.test(v.lang))||null}catch(e){return null}};
const canSay=en=>typeof speechSynthesis!=='undefined'&&!!voiceFor(en);
const sayQ=q=>{try{speechSynthesis.cancel();const en=!!q.ltr,v=voiceFor(en);if(!v)return;if(q.listen){const u=new SpeechSynthesisUtterance(q.listen);u.voice=v;u.lang=v.lang;u.rate=.8;speechSynthesis.speak(u);return}const t=gx(strip(q.story))+(q.opts?(en?'. ':'. الخيارات: ')+q.opts.map(strip).join(en?', ':'، '):'');const u=new SpeechSynthesisUtterance(t);u.voice=v;u.lang=v.lang;u.rate=en?.85:.9;speechSynthesis.speak(u)}catch(e){}};
try{speechSynthesis.getVoices();speechSynthesis.onvoiceschanged=()=>{}}catch(e){}
(()=>{const st=document.createElement('style');st.textContent='.say{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:4px 12px;border-radius:999px;border:2px solid var(--line);background:var(--card2);font:inherit;font-weight:800;font-size:15px;cursor:pointer}.say svg{width:18px;height:18px}.mcq button.ok{background:#e7f3d4;border-color:#6f9e23;color:#2f4a08}.mcq button.no{opacity:.55;text-decoration:line-through}.dots{display:flex;gap:6px;justify-content:center;margin:2px 0 6px}.dots i{width:12px;height:12px;border-radius:50%;background:var(--line)}.dots i.g{background:#6f9e23}.dots i.b{background:#e0a91c}.dots i.c{outline:3px solid #c9541f}';document.head.appendChild(st)})();
const SAYB='<button class="say" id="sayq" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>اسمعي</button>';
/* c = {title, img, meta, q, sj, u, res, left, onAnswer(n,add,ms)→Promise, after(add,n)} */
const askSheet=c=>{const q=c.q,Q=window.QARYATI_Q,t0=Date.now();if(QA)window.__lastQ=q;seenQ(q.id);let n=0,pick=null,kp=null,done=0;
  const say=canSay(q.ltr)?SAYB:'';
  sheet(c.title,c.img,`<div class="meta">${c.dots||''}${c.meta||''}${say}</div>`,q.story,'<button class="go" id="pq">تحقّقي</button>');
  const box=$('sh-b'),fb=$('sh-f');if(say){$('sayq').onclick=()=>{SFX.ui();sayQ(q)};if((kidGrade()<=2||q.listen)&&!QA)setTimeout(()=>sayQ(q),350)}
  if(q.opts){box.innerHTML=`<div class="mcq" ${q.ltr?'dir="ltr"':''}>${q.opts.map((o,i)=>`<button data-i="${i}">${o}</button>`).join('')}</div>`;box.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{if(done)return;box.querySelectorAll('button').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');pick=+b.dataset.i;SFX.tick()})}
  else{kp=keypad(q.digits);box.appendChild(kp.el)}
  const finish=add=>{done=1;$('pq').disabled=true;c.onAnswer(n,add,Date.now()-t0).then(()=>{goalCheck();badgeCheck();if(!n)pjLoad(1);return 0}).then(()=>setTimeout(()=>{closeSheet(true);c.after(add,n)},QA?0:(n>=2?0:800)))};
  $('pq').onclick=()=>{if(done)return;if(n>=2)return finish(0);const val=q.opts?pick:kp.val();if(val==null||val===''){fb.className='fb bad';fb.textContent=gx('جاوبي أول.');return}
    if(!Q.check(q,val)){n++;SFX.wrong();buzz([12,40,12]);const sh=$('sheet');sh.classList.remove('shake');void sh.offsetWidth;sh.classList.add('shake');
      if(n>=2){fb.className='fb bad';fb.innerHTML=`<img src="${IMGP('zaytoun_think')}" alt=""><span>الجواب الصح: <b ${q.ltr?'dir="ltr"':''}>${q.answer!=null?q.answer:ar(q.ans)}</b>. ${gx(q.hint)}</span>`;
        if(q.opts)box.querySelectorAll('[data-i]').forEach(b=>b.classList.add(+b.dataset.i===q.ans?'ok':'no'));$('pq').textContent=gx('فهمت، كمّلي');return}
      fb.className='fb bad';fb.innerHTML=`<img src="${IMGP('zaytoun_think')}" alt=""><span>${gx(q.hint)} ${gx('جرّبي كمان مرة.')}</span>`;return}
    const P=LIVE?VR.earn.practice:{first:10,later:5},add=Math.min(n?P.later:P.first,c.left);SFX.right();buzz(15);
    fb.className='fb good';fb.innerHTML=`<img src="${IMGP('zaytoun_cheer')}" alt="">${add?'صح! '+plus(add)+' '+resN(c.res):gx('صح! '+resN(c.res)+' اليوم خلص، بس الجواب بينحسب بالتقرير')}`;finish(add)}};
const liveAnswer=(sj,u,q)=>(n,add,ms)=>window.BUSTAN_LIVE.answer({s:sj,u,sk:q.sk,n,ms}).then(ok=>{if(ok===false){errRec('answer not saved','live');if(!ansWarn){ansWarn=true;toastMsg('ما انحفظ الجواب على الجهاز. ممكن تكون المساحة مليانة.',3)}}liveRead();liveRefresh()});let ansWarn=false;
/* سجل الأسئلة كما هو بالجهاز: بالموقع من bustan_village_log_v1، وبالنموذج من أسئلة اللعبة. */
const allQ=()=>LIVE?window.VILLAGE.logNormalize(window.BUSTAN_LIVE.log()).q.filter(e=>e.g===window.BUSTAN_LIVE.grade):(S.log||[]).map(e=>({t:e.t,n:e.n,sk:e.sk,s:/^arabic/.test(e.sk)?'arabic':/^english/.test(e.sk)?'english':/^science/.test(e.sk)?'science':'math'})).concat((S.qlog||[]).map(e=>({t:e.t,n:e.n,sk:e.sk,s:e.s,u:e.u})));
/* التمرين بيركّز على الضعيف: نص المرّات سؤال من أضعف مهارة بهالمبنى (أقل من ٧٠٪ صح من أول مرة بآخر ٨). */
const weakIn=(sj,u)=>{const by={};allQ().filter(e=>(e.s||'math')===sj&&e.u===u).forEach(e=>(by[e.sk]=by[e.sk]||[]).push(e));let w=null,wp=.7;
  for(const [sk,a] of Object.entries(by)){const l=a.slice(-8);if(l.length<3)continue;const p=l.filter(e=>!e.n).length/l.length;if(p<wp){wp=p;w=sk}}return w};
/* أرقام أسهل لمهارة الطفل فيها أقل من ٥٠٪ صح من أول مرة بآخر ٦ أجوبة (رياضيات بس). لما يتحسّن، بترجع الأرقام العادية. */
const needsEasy=sk=>{if(!sk)return false;const l=allQ().filter(e=>e.sk===sk).slice(-6);return l.length>=4&&l.filter(e=>!e.n).length/l.length<.5};
/* أيام ورا بعض: يوم فيه ٥ أجوبة أو أكثر بيكمّل السلسلة. هدف اليوم ٥ أسئلة بأي مادة. */
const GOAL=5,dayOf=t=>Math.floor(t/864e5);
const streakInfo=()=>{const c={};allQ().forEach(e=>{const d=dayOf(e.t);c[d]=(c[d]||0)+1});const t=dayOf(Date.now()),today=c[t]||0;let d=today>=GOAL?t:t-1,n=0;while((c[d]||0)>=GOAL){n++;d--}return{days:n,today,done:today>=GOAL}};
/* مهمة الموسم: كل موسم إله مادة وعدد أجوبة صح من أول مرة، من أول الموسم. */
const SEASON_M={harvest:{n:'موسم الزيتون',s:'arabic',alt:'life',k:30,m:10},winter:{n:'مي الشتا',s:'science',alt:'life',k:30,m:12},spring:{n:'لوز الربيع',s:'english',alt:'math',k:30,m:3},threshing:{n:'البيدر',s:'math',alt:'math',k:40,m:5},'':{n:'صيف القرية',s:'',alt:'',k:30,m:7}};
const SUBJ_OF=()=>LIVE?Object.keys(VG.subjects):(S.stage==='hakoura'?['math','life']:['math','science','arabic','english']);
const seasonMission=()=>{const se=monthSeason(),M=SEASON_M[se],now=new Date(),y=now.getFullYear(),mo=now.getMonth()+1,start=new Date(mo<M.m&&M.m>6?y-1:y,M.m-1,1).getTime();
  const sj=M.s&&SUBJ_OF().includes(M.s)?M.s:M.s?M.alt:'',n=allQ().filter(e=>e.t>=start&&!e.n&&(!sj||(e.s||'math')===sj)).length;
  return{id:'season_'+(se||'summer')+'_'+new Date(start).getFullYear(),n:M.n,sj,k:M.k,have:Math.min(n,M.k),done:n>=M.k}};
/* أوسمة: كلها بتنحسب من السجل والقرية، فبتضل نفسها على كل الأجهزة. */
const bestStreak=()=>{const c={};allQ().forEach(e=>{const d=dayOf(e.t);c[d]=(c[d]||0)+1});const ds=Object.keys(c).map(Number).filter(d=>c[d]>=GOAL).sort((a,b)=>a-b);let b=0,r=0,p=null;for(const d of ds){r=p!==null&&d===p+1?r+1:1;b=Math.max(b,r);p=d}return b};
const badges=()=>{const q=allQ(),ok=q.filter(e=>!e.n).length,subs=SUBJ_OF(),by={},sk={};q.forEach(e=>{if(!e.n){const d=dayOf(e.t);(by[d]=by[d]||new Set()).add(e.s||'math')}(sk[e.sk]=sk[e.sk]||[]).push(e)});
  const sm=seasonMission(),pj=LIVE&&PJ?liveFlag('pj'+PJ.week):false;
  return [
    {id:'build1',n:'أول بناء',d:'بنيتِ أول مبنى.',on:KEYS.some(k=>S.lv[k]>(k==='guesthouse'?1:0))},
    {id:'ok50',n:'٥٠ جواب صح',d:'٥٠ جواب صح من أول مرة.',on:ok>=50,p:[ok,50]},
    {id:'ok200',n:'٢٠٠ جواب صح',d:'٢٠٠ جواب صح من أول مرة.',on:ok>=200,p:[ok,200]},
    {id:'streak7',n:'أسبوع ورا بعض',d:'٧ أيام ورا بعض بهدف اليوم.',on:bestStreak()>=7,p:[bestStreak(),7]},
    {id:'allsub',n:'كل المواد بيوم',d:'جواب صح بكل مواد صفّك بنفس اليوم.',on:Object.values(by).some(x=>subs.every(s=>x.has(s)))},
    {id:'master',n:'مهارة متقنة',d:'٩ من آخر ١٠ أسئلة بمهارة صح من أول مرة.',on:Object.values(sk).some(a=>a.length>=10&&a.slice(-10).filter(e=>!e.n).length>=9)},
    {id:'decor4',n:'قرية مزيّنة',d:'٤ قطع زينة بالقرية.',on:decorOwned().length>=4,p:[decorOwned().length,4]},
    {id:sm.id,n:sm.n,d:`${ar(sm.k)} جواب صح من أول مرة${sm.sj?' بال'+({math:'رياضيات',science:'علوم',life:'تربية الحياتية',arabic:'عربي',english:'إنجليزي'}[sm.sj]):''} هالموسم.`,on:sm.done,p:[sm.have,sm.k],season:1},
    ...(LIVE&&PJ?[{id:'pj',n:PJ.kind==='class'?'مشروع الصف':'مشروع العيلة',d:'خلّصتوا مشروع أسبوع مع بعض.',on:!!pj||PJ.done}]:[])]};
const badgeKey=()=>'qaryati_badges_'+(LIVE?window.BUSTAN_LIVE.who:'demo');
const badgeCheck=quiet=>{let seen=null;try{seen=JSON.parse(localStorage.getItem(badgeKey())||'null')}catch(e){}const on=badges().filter(b=>b.on).map(b=>b.id);
  if(!Array.isArray(seen)){try{localStorage.setItem(badgeKey(),JSON.stringify(on))}catch(e){}return}const neu=on.filter(id=>!seen.includes(id));if(!neu.length)return;
  try{localStorage.setItem(badgeKey(),JSON.stringify(seen.concat(neu)))}catch(e){}if(quiet)return;const b=badges().find(x=>x.id===neu[0]);setTimeout(()=>{SFX.fanfare();chipPop.streak=1;toastMsg('وسام جديد: '+b.n+'!',3)},QA?0:2200)};
const badgeSheet=()=>{const B0=badges(),si=streakInfo();
  sheet('أوسمتي',IMGP('zaytoun_cheer'),`<div class="meta"><span class="pill">${ar(B0.filter(b=>b.on).length)} من ${ar(B0.length)}</span><span class="pill">${ar(si.days)} ${si.days===1?'يوم':'أيام'} ورا بعض</span><span class="pill">هدف اليوم ${ar(Math.min(si.today,GOAL))} من ${ar(GOAL)}</span></div>`,'',
    `<div class="rows">${B0.map(b=>`<div class="rrow" style="${b.on?'':'opacity:.55'}"><div><b>${b.season?'مهمة الموسم: ':''}${b.n}</b><small>${b.d}</small></div>${b.p&&!b.on?`<span class="rp">${ar(Math.min(b.p[0],b.p[1]))} من ${ar(b.p[1])}</span>`:''}${b.on?'<b class="up">عندك</b>':''}</div>`).join('')}</div><button class="go" id="okb">تمام</button>`);$('okb').onclick=()=>closeSheet()};
const goalKey=()=>'qaryati_goal_'+(LIVE?window.BUSTAN_LIVE.who:'demo')+'_'+dayOf(Date.now());
const goalCheck=()=>{const s=streakInfo();let had=false;try{had=localStorage.getItem(goalKey())==='1'}catch(e){}if(!s.done||had)return;try{localStorage.setItem(goalKey(),'1')}catch(e){}
  setTimeout(()=>{SFX.fanfare();chipPop.streak=1;toastMsg(s.days>1?`هدف اليوم خلص! ${ar(s.days)} أيام ورا بعض.`:'هدف اليوم خلص! بكرا كمّلي السلسلة.',3)},QA?0:1400)};
const practiceSheet=k=>{const v=VS.buildings[k],sj=v.subj,u=v.unit,res=v.res,wk=Math.random()<.5?weakIn(sj,u):null,ez=needsEasy(wk),q0=window.QARYATI_Q.make(window.BUSTAN_LIVE.grade,sj,u,null,{avoid:recent,focus:wk,easy:ez,listen:sj==='english'&&canSay(true)&&Math.random()<.35}),q=q0&&!ez&&sj==='math'&&needsEasy(q0.sk)?window.QARYATI_Q.make(window.BUSTAN_LIVE.grade,sj,u,null,{avoid:recent,focus:q0.sk,easy:true}):q0;if(!q)return toastMsg('ما في أسئلة لهالمادة لسا');cur={k,mode:'practice'};
  const left=Math.max(0,VR.earn.practice.daily-(VS.today[sj]||0)),U0=VS.subjects[sj][u],before=U0?U0.m:0;
  askSheet({title:'تمرين: '+B[k].n,img:IMGP(S.lv[k]?sprName(k):sp(k)+'_lv1'),meta:`<span class="pill">${SJN[sj]}</span><span class="pill">${left?plus(Math.min(VR.earn.practice.first,left))+' '+resN(res):resN(res)+' اليوم خلص'}</span>`,q,res,left,
    onAnswer:liveAnswer(sj,u,q),after:(add,n)=>{if(add)earnFx(k,add,res);const U=VS.subjects[sj][u],now=U?U.m:0;
      if(now>before)setTimeout(()=>toastMsg(`خطوة جديدة بـ${B[k].n}!`,2.4),QA?0:1200);
      if(VS.market&&!liveFlag('market')){liveFlag('market',1);setTimeout(()=>marketDay(),QA?0:2200)}
      if(tut&&tut.step===1&&n<2)tutNext();
      setTimeout(()=>speak(n>=2?'ولا يهمّك، هيك منتعلّم. بدّك سؤال كمان؟':add?'برافو! بدّك سؤال كمان؟':resN(res)+' اليوم خلص. بكرا بيرجع.',{act:()=>practiceSheet(k),actT:'سؤال كمان',dur:6}),QA?0:900)}})};
/* «مراجعة ذكية»: ٥ أسئلة مخلوطة من المواد. أوّلها المهارات اللي غلطت فيها أكثر، وبعدها اللي صار إلها زمان ما انسألت (المراجعة المتباعدة).
   بتعطي موارد كل مادة عادي، ومرة باليوم بتضوّي بالزر. */
/* هدف الأهل: مهارة بيختاروها من التقرير، وبتطلع بسؤالين من كل «مراجعة ذكية» لحد ما يغيّروها. */
const goalSk=()=>LIVE?((VS&&VS.goal&&VS.goal.sk)||''):(S.goal||'');
const goalName=()=>{const g=goalSk(),K=LIVE?VR.skills:(window.QARYATI_Q?window.QARYATI_Q.SKILLS:{});return g&&K[g]?K[g].n:''};
const setGoalTo=sk=>{if(LIVE){const L=window.BUSTAN_LIVE,led=window.VILLAGE.setGoal(L.ledger(),sk,Date.now());L.write(led).then(()=>{liveRead()});VS.goal=led.goal}else{S.goal=sk||'';save()}};
const goalHTML=(cands,names)=>{const g=goalSk(),nm=goalName();return `<h3 class="rh">هدف للأسبوع</h3><p class="note" style="margin:0 0 6px">${nm?`الهدف هلأ: «${nm}». بيطلع بسؤالين من كل «مراجعة ذكية».`:'اختاروا مهارة يركّز عليها طفلكم، وبتطلع بسؤالين من كل «مراجعة ذكية».'}</p><div class="a11y">${cands.slice(0,4).map(k=>`<button type="button" data-g="${k}" aria-pressed="${k===g}">${names(k)}</button>`).join('')}${g?'<button type="button" data-g="">بدون هدف</button>':''}</div>`};
const goalBind=re=>{$('sh-a').querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{SFX.ui();setGoalTo(b.dataset.g);toastMsg(b.dataset.g?'انحفظ الهدف':'انلغى الهدف',1.6);setTimeout(re,QA?0:150)})};
const smartItems=(logQ,grade,shownOk)=>{const Q=window.QARYATI_Q,now=Date.now(),by={};logQ.filter(e=>e.g===grade).forEach(e=>(by[e.sk]=by[e.sk]||[]).push(e));
  const sc=Object.entries(by).map(([sk,a])=>{const l=a.slice(-10),miss=l.filter(e=>e.n>0).length/l.length,age=(now-a[a.length-1].t)/864e5,last=a[a.length-1];return{sk,s:miss*2+Math.min(age,14)/7,u:last.u,sj:last.s||'math'}}).sort((a,b)=>b.s-a.s);
  const out=[],used=new Set(),gk=goalSk(),gp=gk&&window.QARYATI_Q.placeOf(grade,gk);if(gp&&shownOk(gp[0],gp[0]==='math'?gp[1]:(sc.find(x=>x.sk===gk)||{u:0}).u)){const gu=gp[0]==='math'?gp[1]:(sc.find(x=>x.sk===gk)||{u:0}).u;out.push({sk:gk,sj:gp[0],u:gu,goal:1},{sk:gk,sj:gp[0],u:gu,goal:1});used.add(gk)}
  for(const x of sc){if(out.length>=(gp?4:3))break;if(used.has(x.sk))continue;const p=Q.placeOf(grade,x.sk);if(!p||!shownOk(p[0],p[0]==='math'?p[1]:x.u))continue;out.push({sk:x.sk,sj:p[0],u:p[0]==='math'?p[1]:x.u});used.add(x.sk)}
  const subs=['math','science','life','arabic','english'].filter(s=>Q.has(grade,s)&&Q.groups(grade,s));let i=0;
  while(out.length<5&&i<40){i++;const cnt=s=>out.filter(x=>x.sj===s).length,sj=subs.slice().sort((a,b)=>cnt(a)-cnt(b)||Math.random()-.5)[0],ng=sj==='math'?Q.groups(grade,'math'):LIVE&&VG.subjects[sj]?VG.subjects[sj].units.length:1,u=Math.floor(Math.random()*ng);if(shownOk(sj,u))out.push({sj,u,sk:null})}
  for(let a=out.length-1;a>0;a--){const b=Math.floor(Math.random()*(a+1));[out[a],out[b]]=[out[b],out[a]]}return out};
const smartKey=()=>'qaryati_smart_'+(LIVE?window.BUSTAN_LIVE.who:'demo')+'_'+new Date().toISOString().slice(0,10);
const smartDone=()=>{try{return localStorage.getItem(smartKey())==='1'}catch(e){return false}};
const bOf=(sj,u)=>KEYS.find(k=>LIVE?VS.buildings[k]&&VS.buildings[k].subj===sj&&VS.buildings[k].unit===u:false)||null;
const smartReview=()=>{const Q=window.QARYATI_Q;if(!Q)return;const g=kidGrade();
  const lg=LIVE?window.VILLAGE.logNormalize(window.BUSTAN_LIVE.log()).q:(S.qlog||[]);
  const ok=(sj,u)=>LIVE?!!(bOf(sj,u)&&VS.buildings[bOf(sj,u)].shown):true;
  const items=smartItems(lg,g,ok);if(!items.length)return toastMsg('ما في أسئلة لهالصف لسا');const res=[];
  const step=i=>{if(i>=items.length)return smartEnd(res);const it=items[i],q=Q.make(g,it.sj,it.u,null,{focus:it.sk,avoid:recent,easy:needsEasy(it.sk),listen:it.sj==='english'&&canSay(true)&&Math.random()<.35});if(!q)return step(i+1);
    const r=LIVE?RES_OF[it.sj]:(RES_OF[it.sj]||'stone'),left=LIVE?Math.max(0,VR.earn.practice.daily-(VS.today[it.sj]||0)):99;
    const dots='<div class="dots" aria-hidden="true">'+items.map((_,j)=>`<i class="${j<i?(res[j]===0?'g':'b'):j===i?'c':''}"></i>`).join('')+'</div>';
    askSheet({title:`مراجعة ذكية ${ar(i+1)} من ${ar(items.length)}`,img:IMGP('zaytoun_mascot'),dots,meta:`<span class="pill">${SJN[it.sj]}</span>${it.goal?'<span class="pill">هدف الأهل</span>':it.sk?'<span class="pill">من أخطاء قديمة</span>':''}`,q,res:r,left,
      onAnswer:LIVE?liveAnswer(it.sj,it.u,q):(n,add,ms)=>{S.qlog=(S.qlog||[]).concat([{t:Date.now(),g,s:it.sj,u:it.u,sk:q.sk,n}]).slice(-400);if(add)S.res[r]+=add;save();return Promise.resolve()},
      after:(add,n)=>{res.push(n);if(add){const k=bOf(it.sj,it.u);if(k)earnFx(k,add,r);else chipPop[r]=1}setTimeout(()=>step(i+1),QA?0:450)}})};
  SFX.open();step(0)};
const RES_OF={math:'stone',science:'water',life:'water',arabic:'olive',english:'stamp'};
const smartEnd=res=>{try{localStorage.setItem(smartKey(),'1')}catch(e){}const ok=res.filter(n=>n===0).length,st=ok>=5?3:ok>=4?2:ok>=3?1:0;SFX[st>=2?'fanfare':'build']();
  sheet('المراجعة خلصت',IMGP(st?'zaytoun_cheer':'zaytoun_mascot'),`<div class="meta"><span class="pill">${ar(ok)} من ${ar(res.length)} صح من أول مرة</span></div>`,
    `<div class="stars">${[0,1,2].map(j=>`<img src="${IMGP('icon_star')}" alt="" style="${j<st?'':'filter:grayscale(1);opacity:.35'}">`).join('')}</div>`+gx(st>=2?'شغل ممتاز! المراجعة كل يوم بتخلّي المعلومة تثبت.':'كل غلطة هلأ بتصير أسهل المرة الجاية. بكرا في مراجعة جديدة.'),'<button class="go" id="dn">تمام</button>');$('dn').onclick=()=>closeSheet()};
/* تقرير الأهل: من سجل الأسئلة بس (village.js report)، ورا سؤال حساب للأهل. */
const parentGateLive=()=>{const a=R(12,19),b=R(3,8);sheet('للأهل',IMGP('zaytoun_mascot'),'<div class="meta"><span class="pill">تقرير التعلّم</span></div>',`هالصفحة للأهل. حلّوا السؤال لتفتحوها:<span class="eqn">${ar(a)} × ${ar(b)}</span>`,'<button class="go" id="pg">افتحوا التقرير</button>');
  const k=keypad(3);$('sh-b').appendChild(k.el);$('pg').onclick=()=>{if(k.val()===a*b){SFX.right();parentReportLive()}else{SFX.wrong();$('sh-f').className='fb bad';$('sh-f').textContent='الجواب مش صح. جرّبوا كمان مرة.'}}};
const parentReportLive=()=>{const L=window.BUSTAN_LIVE,d=window.VILLAGE.report(L.log(),Date.now(),L.grade),nm=L.name||'طفلكم',SK=VR.skills,by={};d.skills.forEach(r=>by[r.sk]=r);
  const cnt=n=>ar(n)+' '+(n>=3&&n<=10?'أسئلة':'سؤال'),bar=v=>`<span class="rbar"><i style="width:${Math.max(4,v)}%"></i></span>`,arr=t=>t>0?'<b class="up">↑ تحسّن</b>':t<0?'<b class="dn">↓ تراجع</b>':'';
  const said=[];
  if(d.questions)said.push(`هالأسبوع: ${ar(d.days)} ${d.days===1?'يوم':'أيام'} لعب، و${cnt(d.questions)}، ${ar(d.first)}٪ منها صح من أول محاولة.`);
  const sj=Object.entries(d.subjects||{}).map(([s,c])=>`${SJN[s]} ${ar(c)}`);if(sj.length>1)said.push(`الأسئلة: ${sj.join('، ')}.`);
  if(d.up)said.push(`تحسّن واضح بـ«${SK[d.up].n}»: من ${ar(by[d.up].old)}٪ لـ${ar(by[d.up].neu)}٪ صح من أول مرة.`);
  if(d.best)said.push(`أقوى مهارة: «${SK[d.best].n}» (${ar(by[d.best].p)}٪).`);
  if(d.weak)said.push(`بتحتاج تدريب: «${SK[d.weak].n}».`);
  if(goalSk()&&by[goalSk()])said.push(`هدفكم «${SK[goalSk()].n}»: ${ar(by[goalSk()].p)}٪ صح من أول مرة${by[goalSk()].trend>0?'، وعم يتحسّن':''}.`);
  const cta=d.weak||(d.skills[0]&&d.skills[0].sk),cs=cta?SK[cta]:null,code=cs?codeOf(cs.subj):null,grp=cs&&cs.u!=null&&VS.subjects[cs.subj]?VS.subjects[cs.subj][cs.u]:null,lessonId=grp?grp.next:null;
  sheet(`تقرير ${nm}`,IMGP('zaytoun_cheer'),`<div class="meta"><span class="pill">آخر ٧ أيام</span><span class="pill">الصف ${ar(L.grade)}</span><span class="pill">${GAME?'اللعبة بس، مجانًا':'مشترك ببستان'}</span></div>`,
    d.enough?said.join(' '):`لسا ما في أسئلة كفاية لتقرير: ${cnt(d.total)} لحد هلأ. التقرير بيصير مفيد بعد ٨ أسئلة.`,
    `<div class="rsum"><div><b>${ar(d.days)}</b>أيام لعب</div><div><b>${ar(d.questions)}</b>سؤال</div><div><b>${ar(d.first)}٪</b>صح من أول مرة</div><div><b>${ar(d.minutes)}</b>دقيقة</div></div>
    ${d.skills.length?`<h3 class="rh">المهارات</h3><div class="rows">${d.skills.slice(0,10).map(r=>`<div class="rrow"><div><b>${r.name}</b><small>${r.subject} · ${cnt(r.n)}</small></div>${bar(r.p)}<span class="rp">${ar(r.p)}٪</span>${arr(r.trend)}</div>`).join('')}</div>`:''}
    ${cs&&code?`<div class="rcta"><img src="${IMGP('school_lv3')}" alt=""><div><b>${GAME?`«${cs.n}» إلها دروس كاملة ببستان`:`افتحوا دروس «${cs.n}» ببستان`}</b><small>${GAME?'دروس بالصوت والرسم حسب المنهاج الفلسطيني. بتقدروا تبدأوا تجربة بستان المجانية من صفحة الحساب.':'الدرس بيعطي موارد للقرية كمان.'}</small></div></div><button class="go" id="rgo">${GAME?'افتحوا صفحة الحساب':'افتحوا الدرس'}</button>`:''}
    ${goalHTML([...d.skills.filter(r=>r.p<80).sort((a,b)=>a.p-b.p),...d.skills.filter(r=>r.p>=80)].map(r=>r.sk).concat(goalSk()&&!d.skills.some(r=>r.sk===goalSk())?[goalSk()]:[]),k=>SK[k]?SK[k].n:k)}
    <p class="note">الأرقام من أسئلة اللعبة بس، مش علامة مدرسة. بيوصلكم ملخّص كل أسبوع على الإيميل، وبتقدروا توقفوه من صفحة الحساب. ما في إعلانات، وما بنشارك بيانات طفلكم مع حدا.</p>`);
  goalBind(parentReportLive);
  const g=$('rgo');if(g)g.onclick=()=>{closeSheet();GAME?leave(L.account,'رايحين على صفحة الحساب'):leave(lessonId?LH(code,lessonId):LH(code))}};
/* ---------------- sequences ---------------- */
const chipPos=r=>{const c=hud.chips[r];return c?[c.ix,c.iy]:[vw/2,40]};
const flyIcons=(n,img,from,to,amount,onEach,opts={})=>{const per=Math.floor(amount/n),extra=amount-per*n;for(let i=0;i<n;i++){const a=rnd(0,Math.PI*2),r=rnd(10,46);
  FLY.push({img,x0:from[0],y0:from[1],bx:from[0]+Math.cos(a)*r,by:from[1]+Math.sin(a)*r-20,to,t:-(opts.stagger??.06)*i-(opts.delay||0),d:opts.d||.75,v:per+(i<extra?1:0),i,onEach,sz:opts.sz||34})}};
const earnFx=(k,amount,r)=>{const b=B[k],[w,h]=bSize(k);const [sx,sy]=w2s(b.x,b.y-h*.55);pend[r]+=amount;floatTxt(b.x,b.y-h-10,plus(amount)+' '+RES[r].n);
  sparkles(b.x,b.y-h*.5,12,160);bounceB(k,.18);
  flyIcons(Math.min(9,Math.max(4,Math.round(amount/4))),'icon_'+r,[sx,sy],()=>chipPos(r),amount,(f)=>{pend[r]-=f.v;chipPop[r]=1;SFX.coin(f.i);buzz(4)},{d:.7})};
const spendFx=(k,c,done)=>{const b=B[k],[w,h]=bSize(k);let left=0;Object.entries(c).forEach(([r,v],j)=>{shown[r]=S.res[r]+v;S.res[r]-=v;left++;
  const [fx,fy]=chipPos(r);FLY.push(...[]);flyIcons(5,'icon_'+r,[fx,fy],()=>w2s(b.x,b.y-h*.45),0,f=>{SFX.tick();if(f.i===4&&--left===0)done&&done()},{delay:j*.15,d:.55,sz:28})})};
const upgrade=k=>{if(tut&&tut.step===2)setTimeout(tutNext,QA?0:2200);const c=cost(k,S.lv[k]);busy=1;{const b=B[k];camTo(b.x,b.y-90,Math.max(cam.z,zStart()),.6)}zGo(B[k].x+(B[k].x<806?60:-60),B[k].y+26);
  spendFx(k,c,()=>{const s=BS[k];s.state='build';s.st=0;s.dur=RM?.6:2.2;s.next='up'});save()};
const finishBuild=k=>{const s=BS[k];const wasNew=!S.lv[k];
  if(s.next==='mend'){S.care[k]=S.day;S.res[B[k].res]+=15;s.state=null;s.pop=.25;save();const b=B[k],[w,h]=bSize(k);sparkles(b.x,b.y-h*.5,20,240);dust(b.x,b.y,8);SFX.build();buzz(15);earnFx(k,15,B[k].res);busy=0;toastMsg(`${b.n} انرمّم!`);setPose('cheer',2.5);Z.jump=1;return}
  if(s.next==='up'){S.lv[k]++;S.care[k]=S.day;if(LIVE)setTimeout(liveRefresh,0);}else if(s.next==='repair'){delete S.broken[k];S.care[k]=S.day;S.res[B[k].res]+=10;}
  s.state=null;s.pop=0;save();const b=B[k],[w,h]=bSize(k);sparkles(b.x,b.y-h*.5,26,300);dust(b.x,b.y,10);SFX.pop();SFX.build();shake(4);buzz(20);
  const [sx,sy]=w2s(b.x,b.y-h*.6);
  if(s.next==='up'){pendLv+=1;FLY.push({img:'icon_star',x0:sx,y0:sy,bx:sx,by:sy-80,to:()=>hud.badge?[hud.badge.ix,hud.badge.iy]:[40,90],t:-.35,d:.8,v:1,i:0,sz:44,onEach:()=>{pendLv-=1;lvPop=1;SFX.coin(6)}})}
  else earnFx(k,10,B[k].res);
  setPose('cheer',3);Z.jump=1;
  setTimeout(()=>{busy=0;showReward(k,s.next==='repair'?'رجع يشتغل!':wasNew?'بناء جديد!':'مستوى جديد!',s.next==='repair'?`${b.n} تصلّح، وصار أقوى من أول.`:wasNew?`بنيتِ ${b.n}! هلأ فيكِ تحلّي دروسه.`:`${b.n} صار مستوى ${ar(S.lv[k])}${S.lv[k]===3?'، والعلم الأخضر بيرفرف!':'.'}`);},QA?0:900)};
const crumble=k=>{const s=BS[k];s.state='crumble';s.st=0;s.dur=RM?.3:.75;busy=1;SFX.whoosh()};
const doCrumble=k=>{S.broken[k]=1;save();const b=B[k],[w,h]=bSize(k);chunks(b.x,b.y,w);dust(b.x,b.y,16,1.2);SFX.crumble();shake(9);buzz([30,30,60]);BS[k].bt=0;BS[k].bA=-.22;BS[k].state=null;busy=0;
  setPose('sad',4);zGo(b.x+(b.x<806?70:-70),b.y+30);setTimeout(()=>speak(`يا ساتر! ${b.n} خرب، صار له ٣ أسابيع بدون مراجعة. سؤال واحد وبيرجع.`,{pose:'sad',act:()=>openMenu(k),actT:'يلا نصلّح',dur:7}),QA?0:500)};
const skipTime=()=>{if(busy)return;closeMenu();const ks=ACT().filter(k=>S.lv[k]&&B[k].ch);const before={};ks.forEach(k=>before[k]=condOf(k));S.day+=4;S.skip++;save();
  toastMsg('مرّ ٤ أيام…');SFX.whoosh();if(S.season==='winter')fillWell(10);
  const ch=ks.filter(k=>condOf(k)>before[k]).sort((a,b)=>condOf(b)-condOf(a));
  if(!ch.length)return setTimeout(()=>{if(scene!=='village')return;const w=ks.filter(k=>condOf(k)>0).length;w?idleLine():speak('ولا مبنى تغيّر. المباني اللي راجعتِ دروسها بتضل نظيفة.',{pose:'cheer'})},QA?0:700);
  const k=ch[0],b=B[k],[w,h]=bSize(k);camTo(b.x,b.y-h*.4,Math.max(cam.z,zStart()*1.2),.8);
  ch.forEach((kk,i)=>{const c=condOf(kk);setTimeout(()=>{if(c>=3)crumble(kk);else wornFx(kk,c,i===0)},QA?0:900+i*380)})};
const wornFx=(k,c,talk)=>{const b=B[k],[w,h]=bSize(k);dust(b.x,b.y-h*.3,c===2?16:10,c===2?1.1:.8);bounceB(k,c===2?-.16:-.08);
  if(c===2){for(let i=0;i<8;i++)part({type:'chunk',x:b.x+rnd(-w/3,w/3),y:b.y-rnd(10,h*.6),vx:rnd(-80,80),vy:rnd(-160,-40),g:620,life:rnd(.8,1.2),sz:rnd(4,8),rot:rnd(0,7),vr:rnd(-9,9),col:'#cdb88d',floor:b.y+rnd(-4,8)});shake(4);buzz([20,30,20]);tone(140,0,.25,'triangle',.12);noise(0,.3,.18,500)}else{noise(0,.25,.12,1600,.7,'bandpass')}
  if(talk&&scene==='village'){setPose(c===2?'sad':'think',3);speak(c===2?`${b.n} بلّش يتشقّق! رمّميه بدرس مراجعة قبل ما يخرب.`:`${b.n} عليه غبار. مراجعة صغيرة بتلمّعه.`,{act:()=>openMenu(k),actT:c===2?'يلا نرمّم':'يلا ننظّف',dur:6})}else if(talk)toastMsg(c===2?`${b.n} بلّش يتشقّق`:`${b.n} عليه غبار`)};
const showReward=(k,title,sub,o={})=>{reward={k,title,sub,t:0,out:0,...o};confetti();SFX.fanfare();buzz([20,40,20])};
const toastMsg=(t,d=2.2)=>{t=gx(t);toast={t,age:0,d};say(t)};

/* ---------------- scenes ---------------- */
const goScene=s=>{if(wipe||s===scene)return;closeMenu();vilTip=null;SFX.whoosh();wipe={t:0,d:RM?.2:1.15,swap:()=>{scene=s;cam=cams[s];if(s!=='village'&&!cam.init){cam.init=1;cam.z=zStart();cam.x=s==='town'?620:480;cam.y=s==='town'?470:520;resize()}}}};
const VIL=[{id:'me',n:'ليان',x:317,y:648,c:'#b8162e',lv:()=>totalLv()},{id:'omar',n:'عمر',x:317,y:108,c:'#3f7fbf',lv:()=>14},{id:'rami',n:'رامي',x:300,y:279,c:'#7a5ea8',lv:()=>12},{id:'yousef',n:'يوسف',x:350,y:450,c:'#d07a2c',lv:()=>11},{id:'salma',n:'سلمى',x:1317,y:144,c:'#b7a12f',lv:()=>9},{id:'huda',n:'هدى',x:1366,y:360,c:'#2f8a6a',lv:()=>16},{id:'nour',n:'نور',x:1250,y:612,c:'#c0558a',lv:()=>13}];
const BRIDGE={x:880,y:405};
let vilTip=null,caravan=null;
const contribute=()=>{if(busy)return;const id=S.project,p=PRJ[id],r=p.res,PT=id==='bayader'?BAY:BRIDGE;if(scene!=='alliance'){goScene('alliance');return setTimeout(contribute,QA?0:1300)}
  if(S.res[r]<20){SFX.deny();return toastMsg(`ناقصك ${RES[r].n}! حلّي درس ${RES[r].s}`)}
  if(S[p.key]>=p.goal)return toastMsg(p.done);busy=1;const [fx,fy]=chipPos(r);shown[r]=S.res[r];S.res[r]-=20;save();camTo(PT.x,PT.y+40,cam.z,.5);
  flyIcons(6,'icon_'+r,[fx,fy],()=>w2s(PT.x,PT.y),20,(f)=>{S[p.key]=Math.min(p.goal,S[p.key]+f.v);SFX.coin(f.i);if(f.i===5){save();busy=0;sparkles(PT.x,PT.y,14,180);S.race+=2;
    if(S[p.key]>=p.goal){addFeed('me',`الصف خلّص ${p.n}!`);showReward(null,p.done,`تحالف الزيتونة خلّص ${p.n} مع بعض.`,{img:id==='bayader'?'icon_olive':'icon_stone'})}else toastMsg(`ساهمتِ بـ${ar(20)} ${RES[r].n} لـ${p.n}!`)}},{d:.8,delay:.05,stagger:.09})};

/* ---------------- input ---------------- */
const ptr=new Map();let gest=null,lastTap={t:0,x:0,y:0},vel={x:0,y:0};
const hitUI=(x,y)=>{for(let i=UI.length-1;i>=0;i--){const u=UI[i];if(u.r?Math.hypot(x-u.x,y-u.y)<=u.r:(x>=u.x&&x<=u.x+u.w&&y>=u.y&&y<=u.y+u.h))return u}return null};
const sheetOpen=()=>$('sheet').classList.contains('open');
const down=(id,x,y)=>{au();if(sheetOpen())return;ptr.set(id,{x,y,x0:x,y0:y,t0:T});
  if(ptr.size===1){const u=hitUI(x,y);if(u){gest={type:'ui',u};pressed=u.id;return}
    if(reward||wipe){gest={type:'none'};return}
    gest={type:'pan',moved:false,lx:x,ly:y,lt:T};camAnim=null;cam.vx=cam.vy=0;vel={x:0,y:0}}
  else if(ptr.size===2&&gest&&gest.type!=='ui'&&!reward){const [a,b]=[...ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;gest={type:'pinch',d0:d,z0:cam.z,wm:s2w(mx,my),moved:true};camAnim=null}};
const move=(id,x,y)=>{const p=ptr.get(id);if(!p)return;p.x=x;p.y=y;if(!gest)return;
  if(gest.type==='ui'){const u=hitUI(x,y);pressed=u&&u.id===gest.u.id?u.id:null;return}
  if(gest.type==='pan'){const dx=x-gest.lx,dy=y-gest.ly;if(!gest.moved&&Math.hypot(x-p.x0,y-p.y0)>9){gest.moved=true;cv.classList.add('grab');if(hint.drag){hint.drag=false}}
    if(gest.moved){const b=bounds(cam);let nx=cam.x-dx/cam.z,ny=cam.y-dy/cam.z;const res=(v,a,bb)=>v<a?a-(a-v)*.45:v>bb?bb+(v-bb)*.45:v;
      if((nx<b.x0&&dx>0)||(nx>b.x1&&dx<0))nx=cam.x-dx*.35/cam.z;if((ny<b.y0&&dy>0)||(ny>b.y1&&dy<0))ny=cam.y-dy*.35/cam.z;
      cam.x=nx;cam.y=ny;const dt=Math.max(.008,T-gest.lt);vel={x:lerp(vel.x,-dx/cam.z/dt,.5),y:lerp(vel.y,-dy/cam.z/dt,.5)}}
    gest.lx=x;gest.ly=y;gest.lt=T;return}
  if(gest.type==='pinch'&&ptr.size>=2){const [a,b]=[...ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    let z=gest.z0*d/gest.d0;const lo=zMin(),hi=zMax();if(z<lo)z=lo-(lo-z)*.3;if(z>hi)z=hi+(z-hi)*.3;cam.z=z;cam.x=gest.wm[0]-(mx-vw/2)/z;cam.y=gest.wm[1]-(my-vh/2)/z}};
const up=(id,x,y)=>{const p=ptr.get(id);ptr.delete(id);if(!gest)return;
  if(gest.type==='ui'){const u=hitUI(x,y);pressed=null;if(u&&u.id===gest.u.id){u.fn();buzz(6)}gest=null;return}
  if(gest.type==='pinch'){if(ptr.size===1){const [q]=[...ptr.values()];gest={type:'pan',moved:true,lx:q.x,ly:q.y,lt:T}}else gest=null;return}
  if(gest.type==='pan'){cv.classList.remove('grab');if(!gest.moved&&p&&T-p.t0<.45){tapWorld(x,y)}else if(T-gest.lt<.08){cam.vx=clamp(vel.x,-2600,2600);cam.vy=clamp(vel.y,-2600,2600)}}
  gest=null};
const wheel=(x,y,dy)=>{if(sheetOpen()||reward)return;camAnim=null;const wm=s2w(x,y);const z=clamp(cam.z*Math.exp(-dy*.0016),zMin(),zMax());cam.z=z;cam.x=wm[0]-(x-vw/2)/z;cam.y=wm[1]-(y-vh/2)/z;const b=bounds(cam);cam.x=clamp(cam.x,b.x0,b.x1);cam.y=clamp(cam.y,b.y0,b.y1)};
const pickB=(wx,wy)=>{const order=ACT().sort((a,b)=>B[b].y-B[a].y);
  for(const k of order){const b=B[k];if(!S.lv[k]){if(Math.abs(wx-b.x)<70&&Math.abs(wy-(b.y-46))<48)return{t:'b',k};continue}const [w,h]=bSize(k);if(Math.abs(wx-b.x)<w*.42&&wy<b.y+4&&wy>b.y-h*.92)return{t:'b',k}}return null};
const pickWorld=(x,y)=>{const [wx,wy]=s2w(x,y);
  if(scene==='village'){const zs=Z;const zh=78;if(Math.abs(wx-zs.x)<26&&wy<zs.y+4&&wy>zs.y-zh)return{t:'z'};
    if(cart&&Math.abs(wx-cart.x)<60&&wy<cart.y+6&&wy>cart.y-70)return{t:'cart'};
    for(const i of Object.keys(INV)){if(!S.inv[i])continue;const v=INV[i];if(Math.abs(wx-v.x)<v.hw&&wy<v.y+8&&wy>v.y-v.hh)return{t:'inv',i}}
    const hb=pickB(wx,wy);if(hb)return hb;
    if(S.stage==='hakoura'&&((wx-HK.x)/HK.rx)**2+((wy-HK.y)/HK.ry)**2>1)return{t:'fog'}}
  else if(scene==='town'){const hb=pickB(wx,wy);if(hb)return hb;const v=VIL[0];if(Math.hypot(wx-v.x,wy-(v.y-30))<110)return{t:'home'}}
  else{for(const v of VIL)if(Math.hypot(wx-v.x,wy-(v.y-30))<95)return{t:'v',v};if(Math.hypot(wx-BRIDGE.x,wy-BRIDGE.y)<90)return{t:'bridge'};if(Math.hypot(wx-BAY.x,(wy-BAY.y)*1.6)<90)return{t:'bay'}}
  return{t:'ground',wx,wy}};
const tapWorld=(x,y)=>{if(reward||wipe||busy&&scene!=='alliance')return;const h=pickWorld(x,y);
  if(menu&&!(h.t==='b'&&h.k===menu.k)){closeMenu();SFX.close();if(h.t==='ground')return}
  if(h.t==='b'){if(menu&&menu.k===h.k){closeMenu();return}SFX.tap();openMenu(h.k);return}
  if(h.t==='z'){Z.jump=1;setPose('cheer',1.6);SFX.pop();const tips=['كل درس بيعطي مورد مادته: الرياضيات حجر، والعلوم مي.','المبنى اللي ما بنراجع درسه بيخرب، بس بيتصلّح بسؤال وحدة.','كبّري بإصبعين، واسحبي لتشوفي كل القرية.','بالليل بيضووا الفوانيس. جرّبي زر القمر فوق.','بالتحالف بنبني جسر مع كل الصف.'];speak(tips[R(0,tips.length-1)]);return}
  if(h.t==='v'){const v=h.v;SFX.tap();vilTip={v,age:0};if(v.id==='me')return goScene('village');return}
  if(h.t==='bridge'){SFX.tap();vilTip={v:{id:'bridge',x:BRIDGE.x,y:BRIDGE.y+50,n:''},age:0};return}
  if(h.t==='bay'){SFX.tap();vilTip={v:{id:'bay',x:BAY.x,y:BAY.y+40,n:''},age:0};return}
  if(h.t==='home'){SFX.tap();return goScene('village')}
  if(h.t==='cart'){SFX.tap();toastMsg(cart.ph==='out'?'القافلة راجعة لبلدها':`قافلة من ${cart.from}`);return}
  if(h.t==='inv'){SFX.tap();INVS[h.i].pop=.3;const v=INV[h.i];if(h.i==='sundial'){const d=new Date(),hh=d.getHours()%12||12;return speak(`الظل واقف قريب من الساعة ${ar(hh)}. ${v.eff}`,{pose:'cheer'})}return speak(`${v.n}: ${v.eff}`,{pose:'cheer'})}
  if(h.t==='fog'){SFX.deny();return toastMsg('هالأرض بتنفتح لما الحاكورة تصير قرية (الصف الثالث)',2.6)}
  // ground: double tap zoom
  if(T-lastTap.t<.32&&Math.hypot(x-lastTap.x,y-lastTap.y)<40){const [wx,wy]=s2w(x,y);const z=cam.z<zMax()*.7?Math.min(zMax(),cam.z*1.9):zStart();camTo(wx,wy,z,.45,E.out);SFX.whoosh();lastTap.t=0;return}
  lastTap={t:T,x,y};vilTip=null;part({type:'ring',x:h.wx,y:h.wy,life:.45,sz:20})};
cv.addEventListener('pointerdown',e=>{e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}down(e.pointerId,e.clientX,e.clientY)});
cv.addEventListener('pointermove',e=>{if(ptr.has(e.pointerId)){e.preventDefault();move(e.pointerId,e.clientX,e.clientY)}});
cv.addEventListener('pointerup',e=>up(e.pointerId,e.clientX,e.clientY));
cv.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);gest=null;pressed=null});
cv.addEventListener('wheel',e=>{e.preventDefault();wheel(e.clientX,e.clientY,e.ctrlKey?e.deltaY*4:e.deltaY)},{passive:false});
['gesturestart','gesturechange','gestureend'].forEach(n=>document.addEventListener(n,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{if(!e.target.closest||!e.target.closest('.sheet'))e.preventDefault()},{passive:false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('resize',resize);
addEventListener('keydown',e=>{if(e.key==='Escape'){if(sheetOpen())closeSheet();else closeMenu()}});

/* ---------------- update ---------------- */
const stepB=(k,dt)=>{const s=BS[k];s.bt+=dt;s.pop+=dt;
      if(s.state==='build'){s.st+=dt;const pr=s.st/s.dur;const hc=Math.floor(s.st/.28);if(hc!==s.hc){s.hc=hc;SFX.hammer();shake(1.4);const b=B[k];dust(b.x+rnd(-50,50),b.y,2,.6)}if(pr>=1)finishBuild(k)}
      if(s.state==='crumble'){s.st+=dt;if(Math.random()<dt*20){const b=B[k];dust(b.x+rnd(-60,60),b.y,1,.7)}if(s.st>=s.dur)doCrumble(k)}
      if(S.lv[k]&&!S.broken[k]&&k==='taboon'&&Math.random()<dt*3){const b=B[k],[w,h]=bSize(k);part({type:'smoke',x:b.x+w*.12+rnd(-4,4),y:b.y-h*.88,vx:rnd(4,14),vy:rnd(-26,-16),life:rnd(2.4,3.4),sz:rnd(14,22)})}
      if(S.broken[k]&&s.state!=='crumble'&&Math.random()<dt*1.4){const b=B[k],[w,h]=bSize(k);part({type:'smoke',dark:1,x:b.x+rnd(-w*.25,w*.25),y:b.y-h*.4,vx:rnd(-4,4),vy:rnd(-18,-10),life:rnd(1.6,2.4),sz:rnd(12,20)})}};

const update=dt=>{T+=dt;seasonUpdate(dt);if(reqPop)reqPop=Math.max(0,reqPop-dt*2);
  // camera
  if(camAnim){const a=camAnim;a.k=Math.min(1,a.k+dt/a.d);const e=a.e(a.k);a.c.x=lerp(a.f.x,a.t.x,e);a.c.y=lerp(a.f.y,a.t.y,e);a.c.z=lerp(a.f.z,a.t.z,e);if(a.k>=1)camAnim=null}
  else if(!gest||gest.type==='ui'||gest.type==='none'){
    if(cam.vx||cam.vy){cam.x+=cam.vx*dt;cam.y+=cam.vy*dt;const f=Math.pow(.006,dt);cam.vx*=f;cam.vy*=f;if(Math.hypot(cam.vx,cam.vy)<6)cam.vx=cam.vy=0}
    const lo=zMin(),hi=zMax();if(cam.z<lo)cam.z=lerp(cam.z,lo,1-Math.pow(.0005,dt));if(cam.z>hi)cam.z=lerp(cam.z,hi,1-Math.pow(.0005,dt));
    const b=bounds(cam),k=1-Math.pow(.00008,dt);if(cam.x<b.x0){cam.x=lerp(cam.x,b.x0,k);cam.vx=0}if(cam.x>b.x1){cam.x=lerp(cam.x,b.x1,k);cam.vx=0}if(cam.y<b.y0){cam.y=lerp(cam.y,b.y0,k);cam.vy=0}if(cam.y>b.y1){cam.y=lerp(cam.y,b.y1,k);cam.vy=0}}
  shakeA*=Math.pow(.002,dt);if(shakeA<.1)shakeA=0;
  // night
  nightK=lerp(nightK,S.night?1:0,1-Math.pow(.25,dt));
  // world things
  const sc=scene;
  for(const s of streaks[sc]){s.s+=s.v*dt}
  for(const c of clouds[sc]){c.x+=c.v*dt;if(c.x>W+200){c.x=-500;c.y=rnd(-30,sc==='village'?420:500)}}
  for(const b of birds){b.x+=b.v*dt;b.ph+=dt*9;if(b.x>W+120){b.x=rnd(-600,-120);b.y=rnd(30,220)}}
  if(sc==='village'){
    if(!busy)errTick(dt);
    for(const p of PEOPLE){if(p.stop>0){p.stop-=dt;p.walk=0}else{p.th+=p.sp*dt;p.walk+=dt*(Math.abs(p.sp)>.15?14:9);if(Math.random()<dt*.06)p.stop=rnd(1.2,3)}
      const wd=S.season==='wedding'?.6:1;if(wd<1){p.th+=p.sp*dt*1.6;p.stop=0}
      const nx=PLAZA.x+Math.cos(p.th)*PLAZA.rx*p.r*wd,ny=PLAZA.y+Math.sin(p.th)*PLAZA.ry*p.r*wd+(wd<1?40:0);if(Math.abs(nx-p.x)>.01)p.face=nx>p.x?1:-1;p.x=nx;p.y=ny}
    // Zaytoun
    Z.poseT-=dt;if(Z.poseT<=0&&Z.pose!=='mascot'&&!(Z.bub&&Z.bub.act))Z.pose='mascot';
    const dx=Z.tx-Z.x,dy=Z.ty-Z.y,d=Math.hypot(dx,dy);
    if(d>3){const sp=Z.pose==='cheer'?70:58;Z.x+=dx/d*Math.min(d,sp*dt);Z.y+=dy/d*Math.min(d,sp*dt);Z.face=dx>0?1:-1;Z.walk+=dt*10}
    else{Z.walk=0;Z.wait-=dt;if(Z.wait<=0&&!busy&&!(Z.bub&&Z.bub.act)){const a=rnd(0,7),r=rnd(.35,.9);Z.tx=PLAZA.x+Math.cos(a)*PLAZA.rx*r;Z.ty=PLAZA.y+Math.sin(a)*PLAZA.ry*r+30;if(Math.hypot(Z.tx-808,Z.ty-452)<85)Z.ty+=90;Z.wait=rnd(3,7)}}
    if(Z.jump>0)Z.jump=Math.max(0,Z.jump-dt*1.6);
    if(Z.bub){Z.bub.age+=dt;if(Z.bub.age>Z.bub.dur)Z.bub=null}
    // fountain
    if(Math.random()<dt*(LOW?10:28))part({type:'drop',x:806+rnd(-2,2),y:406,vx:rnd(-9,9),vy:rnd(-10,8),g:380,life:.5,sz:rnd(1.6,2.8)});
    if(Math.random()<dt*1.6)RIP.length<60&&RIP.push({x:808+rnd(-4,4),y:452,age:0});
    // buildings
    for(const k of ACT())stepB(k,dt);
    for(const i in INVS){const v=INVS[i];v.pop+=dt;if(v.st==='build'){v.t+=dt;const hc=Math.floor(v.t/.28);if(hc!==v.hc){v.hc=hc;SFX.hammer();shake(1.2);dust(INV[i].x+rnd(-30,30),INV[i].y,2,.5)}if(v.t>=(RM?.5:1.7))finishInv(i)}}
    storyUpdate(dt);
    // ambience
    chirpT-=dt;if(chirpT<=0&&started){chirpT=rnd(4,9);ambient(nightK>.5)}
    // wind leaves
    if(Math.random()<dt*.5){const t=TREES[R(0,TREES.length-1)];part({type:'leaf',x:t.cx+rnd(-t.rx,t.rx)*.6,y:t.cy,vx:rnd(10,30),vy:rnd(8,20),life:rnd(3,5),sz:rnd(5,8),rot:rnd(0,7),vr:rnd(-2,2),sw:rnd(0,7)})}}
  if(sc==='town')for(const k of ACT())stepB(k,dt);
  fogK=S.stage==='hakoura'?Math.min(1,fogK+dt/.6):Math.max(0,fogK-dt/(RM?.2:2.2));
  if(caravan){caravan.t+=dt/caravan.d;if(caravan.t>=1){const c=caravan;caravan=null;c.done()}}
  if(vilTip){vilTip.age+=dt;if(vilTip.age>5)vilTip=null}
  // particles
  const step=(arr)=>{for(let i=arr.length-1;i>=0;i--){const p=arr[i];p.age+=dt;if(p.age>=p.life){arr.splice(i,1);continue}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
    if(p.type==='drop'&&p.y>450){arr.splice(i,1);continue}
    if((p.type==='chunk'||p.type==='olive')&&p.y>p.floor){p.y=p.floor;p.vy*=-.35;p.vx*=.6;p.vr*=.5}
    if(p.type==='puff'||p.type==='smoke'){p.vx*=Math.pow(.4,dt);p.vy*=Math.pow(.6,dt)}
    if(p.type==='rain'&&p.y>vh){arr.splice(i,1);continue}
    if(p.type==='fw'){p.vx*=Math.pow(.3,dt);p.vy*=Math.pow(.3,dt)}
    if(p.type==='leaf'||p.type==='conf'||p.type==='petal'||p.type==='chaff'){p.sw+=dt*3;p.x+=Math.sin(p.sw)*(p.type==='conf'?30:18)*dt}}};
  step(P);step(SP);step(WX);if(!S.season||scene!=='village')WX.length=0;
  for(let i=RIP.length-1;i>=0;i--){RIP[i].age+=dt;if(RIP[i].age>1.3)RIP.splice(i,1)}
  for(let i=FT.length-1;i>=0;i--){FT[i].age+=dt;if(FT[i].age>1.6)FT.splice(i,1)}
  for(let i=FLY.length-1;i>=0;i--){const f=FLY[i];f.t+=dt;if(f.t>=f.d){FLY.splice(i,1);f.onEach&&f.onEach(f)}}
  // hud counters
  for(const r of RK){const tgt=S.res[r]-pend[r];if(shown[r]!==tgt){const d=tgt-shown[r],st=Math.sign(d)*Math.max(1,Math.abs(d)*Math.min(1,dt*9));const nv=Math.abs(st)>=Math.abs(d)?tgt:shown[r]+st;if(Math.round(nv)!==Math.round(shown[r]))chipPop[r]=Math.max(chipPop[r]||0,.5);shown[r]=nv}
    if(chipPop[r])chipPop[r]=Math.max(0,chipPop[r]-dt*3)}if(pjPop)pjPop=Math.max(0,pjPop-dt*2);if(chipPop.streak)chipPop.streak=Math.max(0,chipPop.streak-dt*2);
  const tl=totalLv()-pendLv;if(shownLv!==tl)shownLv=tl;if(lvPop)lvPop=Math.max(0,lvPop-dt*2.5);
  if(menu){menu.t+=dt;for(const it of menu.items)if(it.shk)it.shk=Math.max(0,it.shk-dt);if(menu.closing&&menu.t>.22)menu=null}
  if(reward){reward.t+=dt;if(reward.out&&reward.t>.3){reward=null;idleLine()}}
  if(wipe){wipe.t+=dt/wipe.d;if(wipe.t>=.5&&wipe.swap){wipe.swap();wipe.swap=null}if(wipe.t>=1)wipe=null}
  if(toast){toast.age+=dt;if(toast.age>toast.d)toast=null}
  hint.t+=dt};
let nightK=S.night?1:0;

/* ---------------- render: world ---------------- */
const drawBackdrop=()=>{const g=ctx.createLinearGradient(0,0,0,vh);if(scene==='village'){g.addColorStop(0,lerpC([255,236,180],[28,40,84],nightK));g.addColorStop(.5,lerpC([157,196,106],[40,66,52],nightK));g.addColorStop(1,lerpC([96,140,62],[24,40,34],nightK))}else{g.addColorStop(0,'#cfe9ff');g.addColorStop(.4,'#9cc46a');g.addColorStop(1,'#6f9a45')}ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh)};
const lerpC=(a,b,t)=>`rgb(${a.map((v,i)=>Math.round(lerp(v,b[i],t))).join(',')})`;
const drawWater=(P,arr,hw,alpha)=>{ctx.save();ctx.lineCap='round';for(const s of arr){const [x,y,tx,ty]=along(P,s.s);const nx=-ty,ny=tx;const px=x+nx*s.o,py=y+ny*s.o;const a=(.35+.35*Math.sin(T*3+s.ph))*alpha;ctx.strokeStyle=`rgba(255,255,255,${a})`;ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(px-tx*s.l/2,py-ty*s.l/2);ctx.lineTo(px+tx*s.l/2,py+ty*s.l/2);ctx.stroke();
  if(Math.sin(T*5+s.ph*3)>.96){ctx.globalAlpha=alpha;ctx.drawImage(SPARK,px-7,py-7,14,14);ctx.globalAlpha=1}}ctx.restore()};
const drawPerson=(p)=>{const s=1,x=p.x,y=p.y,sw=Math.sin(p.walk)*(p.walk?1:0);ctx.save();ctx.translate(x,y);ctx.scale(p.face,1);
  ctx.fillStyle='rgba(30,20,0,.25)';ctx.beginPath();ctx.ellipse(0,0,9,3.2,0,0,7);ctx.fill();
  const kid=p.c[0]==='k',hgt=(kid?.78:1)*1.35;ctx.scale(hgt,hgt);const bob=Math.abs(Math.sin(p.walk))*1.6+(S.season==='wedding'&&!p.g?Math.abs(Math.sin(T*7+p.th*3))*5:0);ctx.translate(0,-bob);
  ctx.lineCap='round';ctx.strokeStyle='#3b2a1a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-2,-10);ctx.lineTo(-2+sw*4,0);ctx.moveTo(2,-10);ctx.lineTo(2-sw*4,0);ctx.stroke();
  const body={w:'#7a1d2b',w2:'#24364f',m:'#efe6d2',m2:'#6b5a44',k:'#3f7fbf',k2:'#d07a2c',mg:'#2f5d50'}[p.c];
  ctx.fillStyle=body;ctx.strokeStyle='#2b1d0e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-5,-26);ctx.lineTo(5,-26);ctx.lineTo(p.c[0]==='w'?8:6.5,-8);ctx.lineTo(p.c[0]==='w'?-8:-6.5,-8);ctx.closePath();ctx.fill();ctx.stroke();
  if(p.c[0]==='w'){ctx.fillStyle='#e0a91c';ctx.fillRect(-7,-12,14,2.4);ctx.fillStyle='#b8162e';ctx.fillRect(-2,-25,4,10)}
  ctx.strokeStyle=body;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-4,-24);ctx.lineTo(-6-sw*3,-15);ctx.moveTo(4,-24);ctx.lineTo(6+sw*3,-15);ctx.stroke();
  ctx.fillStyle='#c98e5e';ctx.beginPath();ctx.arc(0,-30.5,5,0,7);ctx.fill();ctx.strokeStyle='#2b1d0e';ctx.lineWidth=1;ctx.stroke();
  if(p.c[0]==='w'){ctx.fillStyle=p.c==='w'?'#fff':'#e8d9b5';ctx.beginPath();ctx.arc(0,-31.5,6,Math.PI*.85,Math.PI*2.15);ctx.lineTo(4,-24);ctx.lineTo(-4,-24);ctx.closePath();ctx.fill()}
  if(p.c[0]==='m'){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-31.5,6,Math.PI,0);ctx.lineTo(6,-27);ctx.lineTo(-6,-27);ctx.fill();ctx.fillStyle='#b8162e';for(let i=-4;i<=4;i+=3)ctx.fillRect(i,-36,1.5,7);ctx.fillStyle='#111';ctx.fillRect(-6,-34.5,12,2)}
  if(p.c[0]==='k'){ctx.fillStyle='#2b1d0e';ctx.beginPath();ctx.arc(0,-32,5.2,Math.PI,0);ctx.fill()}
  ctx.restore()};
const drawZ=()=>{const pn='zaytoun_'+Z.pose,im=IM[pn];if(!im)return;const h=78,w=h*im.width/im.height;const hop=Z.walk?Math.abs(Math.sin(Z.walk))*7:Math.sin(T*2.2)*1.5;const jmp=Z.jump>0?Math.sin(Z.jump*Math.PI)*36:0;
  const sq=Z.walk?1+Math.sin(Z.walk*2)*.04:1+Math.sin(T*2.2)*.02;
  ctx.fillStyle='rgba(30,20,0,.28)';ctx.beginPath();ctx.ellipse(Z.x,Z.y,w*.32*(1-jmp/120),6,0,0,7);ctx.fill();
  ctx.save();ctx.translate(Z.x,Z.y-hop-jmp);ctx.scale(Z.face<0?-1:1,1);ctx.scale(2-sq,sq);ctx.drawImage(im,-w/2,-h,w,h);
  if(nightK>.01){ctx.globalAlpha=nightK*.5;ctx.drawImage(nightOf(pn)||im,-w/2,-h,w,h);ctx.globalAlpha=1}ctx.restore()};
const drawBuilding=(k)=>{const b=B[k],s=BS[k],l=S.lv[k];
  if(!l&&s.state!=='build'){// empty plot
    if(locked(k))return drawLocked(b);
    const py=b.y-46,bob=Math.sin(T*3+b.x)*4;ctx.save();ctx.fillStyle='rgba(255,240,200,'+(.18+.12*Math.sin(T*3))+')';ctx.beginPath();ctx.ellipse(b.x,py,74,42,0,0,7);ctx.fill();
    ctx.translate(b.x,py-18+bob);ctx.fillStyle='rgba(40,20,0,.3)';ctx.beginPath();ctx.arc(0,4,21,0,7);ctx.fill();const g=ctx.createLinearGradient(0,-20,0,20);g.addColorStop(0,'#e23b55');g.addColorStop(1,'#a3112a');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,20,0,7);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff6e2';ctx.stroke();
    ctx.fillStyle='#fff';ctx.fillRect(-9,-2.5,18,5);ctx.fillRect(-2.5,-9,5,18);ctx.restore();
    creamLabel(b.x,py+20,b.n,13);if(s.sel)selRing(b.x,py+10,80);return}
  const [w,h]=bSize(k);let nm=sprName(k),im=IM[nm];if(!im){nm=sp(k)+'_lv1';im=IM[nm]}if(!im)return;
  const cnd=S.broken[k]?0:Math.min(2,condOf(k));if(cnd&&s.state!=='build'){nm=wornOf(nm,cnd);im=IM[nm]}
  let sx=1,sy=1,ox=0;
  if(s.bt<1.2){const e=Math.exp(-6*s.bt)*Math.cos(18*s.bt)*s.bA;sy=1-e;sx=1+e*.6}
  if(s.pop<.9){const e=E.outElastic(Math.min(1,s.pop/.8));sx*=.35+.65*e;sy*=.2+.8*e}
  if(s.state==='crumble'){ox=Math.sin(T*70)*4*(s.st/s.dur);sy*=1-.05*(s.st/s.dur)}
  if(!s.state&&!S.broken[k])sy*=1+Math.sin(T*1.6+b.x)*.004;
  // shadow
  ctx.fillStyle='rgba(30,20,0,.22)';ctx.beginPath();ctx.ellipse(b.x+6,b.y-4,w*.42,14,0,0,7);ctx.fill();
  if(s.sel)selRing(b.x,b.y-10,w*.5);
  const building=s.state==='build';
  ctx.save();ctx.translate(b.x+ox,b.y);ctx.scale(sx,sy);
  if(!(building&&!l)){ctx.globalAlpha=building?.55:1;ctx.drawImage(im,-w/2,-h,w,h);if(nightK>.01){ctx.globalAlpha=nightK*(building?.55:1);ctx.drawImage(nightOf(nm),-w/2,-h,w,h)}ctx.globalAlpha=1}
  ctx.restore();
  if(building)drawScaffold(b.x,b.y,w*.86,(l?h:w*.75)*.95,s.st/s.dur);
  // level badge
  if(!building&&s.pop>.5){const bx=b.x+w*.34,by=b.y-h*.86;ctx.save();ctx.translate(bx,by);const p=s.pop<1.2?E.outBack(Math.min(1,(s.pop-.5)/.5)):1;ctx.scale(p,p);ctx.fillStyle='rgba(40,20,0,.3)';ctx.beginPath();ctx.arc(0,2,15,0,7);ctx.fill();ctx.fillStyle='#fff6e2';ctx.beginPath();ctx.arc(0,0,14,0,7);ctx.fill();ctx.lineWidth=3.5;ctx.strokeStyle='#e0a91c';ctx.stroke();txt(ar(l),0,1,{size:17,col:'#2b1d0e'});ctx.restore()}
  if(S.stars[k]&&!building)drawSign(b.x-w*.4,b.y-2,S.stars[k]);
  if(B[k].sc&&!building)creamLabel(b.x,b.y+16,b.n,13);
  if(cnd&&!building&&!S.broken[k]){const by=b.y-h*.98+Math.sin(T*3.4+b.x)*4;const t=cnd===1?'عليه غبار':'متشقّق';ctx.save();ctx.translate(b.x,by);ctx.font=font(13);const tw=ctx.measureText(t).width+26;ctx.fillStyle='rgba(40,20,0,.3)';rr(-tw/2,-12,tw,26,13);ctx.fill();ctx.fillStyle=cnd===1?'#c98a1c':'#d0531f';rr(-tw/2,-14,tw,26,13);ctx.fill();ctx.lineWidth=2.2;ctx.strokeStyle='#fff6e2';ctx.stroke();txt(t,0,-1,{size:13,col:'#fff'});ctx.restore()}
  if(S.broken[k]&&!building){const by=b.y-h*.98+Math.sin(T*4)*5;ctx.save();ctx.translate(b.x,by);ctx.fillStyle='rgba(40,0,0,.3)';rr(-44,-14,88,30,15);ctx.fill();ctx.fillStyle='#b8162e';rr(-44,-16,88,30,15);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#fff6e2';ctx.stroke();txt('! للتصليح',0,-1,{size:14,col:'#fff'});ctx.restore()}};
const drawSign=(x,y,n)=>{ctx.save();ctx.translate(x,y);ctx.fillStyle='#5e3b17';ctx.fillRect(-2.5,-30,5,30);ctx.fillStyle='rgba(40,20,0,.3)';rr(-31,-50,62,24,6);ctx.fill();const g=ctx.createLinearGradient(0,-52,0,-28);g.addColorStop(0,'#c08a4f');g.addColorStop(1,'#8a5a2b');ctx.fillStyle=g;rr(-31,-52,62,24,6);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#f2cf8a';ctx.stroke();
  const st=IM.icon_star;for(let i=0;i<3;i++){ctx.globalAlpha=i<n?1:.25;if(st)ctx.drawImage(st,-27+i*18,-50,18,18*st.height/st.width);}ctx.globalAlpha=1;ctx.restore()};
const drawLocked=b=>{const py=b.y-46;ctx.save();ctx.fillStyle='rgba(60,40,20,.18)';ctx.beginPath();ctx.ellipse(b.x,py,80,44,0,0,7);ctx.fill();ctx.strokeStyle='#6b421c';ctx.lineCap='round';
  for(let i=0;i<9;i++){const a=Math.PI*(.05+i*.9/8),x=b.x+Math.cos(a+Math.PI)*76,y=py+Math.sin(a+Math.PI)*-40+6;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-26);ctx.stroke()}
  ctx.lineWidth=4;ctx.strokeStyle='#8a5a2b';for(const o of [-18,-8]){ctx.beginPath();for(let i=0;i<=20;i++){const a=Math.PI*(.05+i*.9/20),x=b.x+Math.cos(a+Math.PI)*76,y=py+Math.sin(a+Math.PI)*-40+6+o;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
  const bob=Math.sin(T*2.5)*3;ctx.translate(b.x,py-26+bob);ctx.fillStyle='rgba(40,20,0,.3)';rr(-17,-6,34,30,6);ctx.fill();ctx.strokeStyle='#5e3b17';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,-8,10,Math.PI,0);ctx.stroke();ctx.fillStyle='#e0a91c';rr(-17,-8,34,28,6);ctx.fill();ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle='#5e3b17';ctx.beginPath();ctx.arc(0,3,4,0,7);ctx.fill();ctx.fillRect(-2,4,4,8);ctx.restore();
  creamLabel(b.x,py+22,'بتنفتح بيوم السوق',13)};
const selRing=(x,y,r)=>{ctx.save();const a=.55+.3*Math.sin(T*6);ctx.strokeStyle=`rgba(255,214,90,${a})`;ctx.lineWidth=5;ctx.setLineDash([14,9]);ctx.lineDashOffset=-T*30;ctx.beginPath();ctx.ellipse(x,y,r,r*.34,0,0,7);ctx.stroke();ctx.restore()};
const creamLabel=(x,y,t,size=13)=>{ctx.font=font(size);const w=ctx.measureText(t).width+18;ctx.save();ctx.fillStyle='rgba(40,20,0,.3)';rr(x-w/2,y-size*.9+2,w,size*1.8,9);ctx.fill();ctx.fillStyle='#fff6e2';rr(x-w/2,y-size*.9,w,size*1.8,9);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#8a5a2b';ctx.stroke();txt(t,x,y+1,{size,col:'#2b1d0e'});ctx.restore()};
const drawScaffold=(x,y,w,h,pr)=>{ctx.save();ctx.lineCap='round';const n=4,vis=Math.min(1,pr*1.6);const top=y-h*vis;
  ctx.strokeStyle='#5e3b17';ctx.lineWidth=7;for(let i=0;i<n;i++){const px=x-w/2+i*w/(n-1);ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(px,top);ctx.stroke()}
  ctx.strokeStyle='#b07a3f';ctx.lineWidth=4.5;for(let i=0;i<n;i++){const px=x-w/2+i*w/(n-1);ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(px,top);ctx.stroke()}
  for(let j=1;j<=3;j++){const py=y-h*j/3.3;if(py<top)break;ctx.strokeStyle='#5e3b17';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(x-w/2-8,py);ctx.lineTo(x+w/2+8,py);ctx.stroke();ctx.strokeStyle='#d9a45f';ctx.lineWidth=6;ctx.stroke();
    ctx.strokeStyle='rgba(94,59,23,.8)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-w/2,py);ctx.lineTo(x-w/6,py+h/3.3);ctx.moveTo(x+w/2,py);ctx.lineTo(x+w/6,py+h/3.3);ctx.stroke()}
  ctx.restore();
  // progress ring (screen-size)
  const [sx,sy]=w2s(x,y-h-30);ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(sx,sy);ctx.fillStyle='rgba(40,20,0,.35)';ctx.beginPath();ctx.arc(0,3,25,0,7);ctx.fill();ctx.fillStyle='#fff6e2';ctx.beginPath();ctx.arc(0,0,24,0,7);ctx.fill();
  ctx.strokeStyle='#e5d3a8';ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,0,18,0,7);ctx.stroke();ctx.strokeStyle='#4c8a2a';ctx.beginPath();ctx.arc(0,0,18,-Math.PI/2,-Math.PI/2+Math.PI*2*pr);ctx.stroke();
  ctx.rotate(Math.sin(T*22)*.5-.3);ctx.fillStyle='#6b421c';ctx.fillRect(-2,-4,4,14);ctx.fillStyle='#8a8f99';ctx.fillRect(-8,-9,16,7);ctx.restore()};
const drawWorldVillage=()=>{const img=IM.village_base;ctx.drawImage(img,0,0,W,H);if(nightK>.01&&IM.village_base_night){ctx.globalAlpha=nightK;ctx.drawImage(IM.village_base_night,0,0,W,H);ctx.globalAlpha=1}
  drawWater(STREAM,streaks.village,16,1-nightK*.5);
  // fountain ripples
  ctx.save();for(const r of RIP){const k=r.age/1.3;ctx.strokeStyle=`rgba(255,255,255,${.6*(1-k)})`;ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(r.x,r.y,6+k*44,(6+k*44)*.3,0,0,7);ctx.stroke()}ctx.restore();
  // cloud shadows on ground
  if(!LOW)for(const c of clouds.village){const cl=CLOUD[c.k];ctx.globalAlpha=.16*(1-nightK);ctx.drawImage(cl.s,c.x+90,c.y+190,360*c.s,170*c.s)}ctx.globalAlpha=1;
  // depth sorted
  const items=[];ACT().forEach(k=>items.push({y:S.lv[k]||BS[k].state==='build'?B[k].y:B[k].y-46,f:()=>drawBuilding(k)}));
  Object.keys(INV).forEach(i=>{if(S.inv[i]||INVS[i].st)items.push({y:INV[i].y,f:()=>drawInv(i)})});
  if(S.market&&S.stage!=='hakoura')STALLS.forEach((p,i)=>items.push({y:p[1],f:()=>drawStall(p[0],p[1],i)}));
  if(S.season==='threshing')HAY.forEach(p=>items.push({y:p[1],f:()=>drawHay(p[0],p[1],p[2])}));
  if(cart)items.push({y:cart.y,f:drawCart});if(guest&&guest.ph!=='in')items.push({y:guest.y,f:()=>drawPerson(guest)});
  if(!LOW)TREES.forEach(t=>items.push({y:t.ay,f:()=>drawTree(t)}));
  drawDecor(items);PEOPLE.forEach(p=>items.push({y:p.y,f:()=>drawPerson(p)}));ERR.forEach(p=>{if(!p.wait||p.wait<=0)items.push({y:p.y,f:()=>{drawPerson(p);drawCarry(p)}})});items.push({y:Z.y,f:drawZ});
  items.sort((a,b)=>a.y-b.y).forEach(i=>i.f());
  if(LOW&&S.season==='spring')TREES.forEach(t=>blossom(t,0,0));
  if(S.season==='wedding'||(S.market&&MK.t<40&&S.stage!=='hakoura'))drawBunting();
  if(S.season==='winter'&&S.lv.well&&inStage('well'))drawGauge();
  if(guest&&guest.ph==='in'){const b=B.guesthouse,[w,h]=bSize('guesthouse');const y=b.y-h-14+Math.sin(T*5)*6;ctx.save();ctx.translate(b.x,y);ctx.fillStyle='rgba(40,20,0,.3)';ctx.beginPath();ctx.arc(0,3,19,0,7);ctx.fill();ctx.fillStyle='#2f7d3a';ctx.beginPath();ctx.arc(0,0,18,0,7);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff6e2';ctx.stroke();txt('!',0,1,{size:24,col:'#fff'});ctx.restore()}
  drawParticles(P);
  // night lights
  if(nightK>.02){ctx.save();ctx.globalCompositeOperation='lighter';LAMPS.forEach(([x,y],i)=>{const on=clamp((nightK-.15-i*.08)*3,0,1);if(!on)return;const f=.85+.15*Math.sin(T*9+i*2)+.05*Math.sin(T*23+i);const r=60*on*f;ctx.globalAlpha=on;ctx.drawImage(GLOW,x-r,y-r,r*2,r*2)});
    ACT().forEach((k,i)=>{if(!S.lv[k]||S.broken[k])return;const on=clamp((nightK-.3-i*.05)*3,0,1);if(!on)return;const b=B[k],[w,h]=bSize(k);const r=w*.42*(.9+.1*Math.sin(T*7+i));ctx.globalAlpha=on*.85;ctx.drawImage(GLOW,b.x-r,b.y-h*.42-r,r*2,r*2)});
    for(const f of flies){const x=f.x+Math.sin(T*f.sp+f.ph)*30,y=f.y+Math.cos(T*f.sp*1.3+f.ph)*18,a=nightK*(.5+.5*Math.sin(T*3+f.ph));ctx.globalAlpha=a;ctx.drawImage(GLOW,x-9,y-9,18,18)}
    ctx.restore()}
  if(fogK>0)drawFog();
  drawClouds(clouds.village);drawBirds();drawFT()};
const drawTree=t=>{if(!t.c)return;const sw=Math.sin(T*1.1+t.ph)*.014+Math.sin(T*2.7+t.ph*2)*.006+gust();ctx.save();ctx.translate(t.cx,t.ay);ctx.transform(1,0,sw,1,0,0);ctx.drawImage(t.c,t.x0-t.cx,t.y0-t.ay,t.w,t.h);if(nightK>.01&&t.n){ctx.globalAlpha=nightK;ctx.drawImage(t.n,t.x0-t.cx,t.y0-t.ay,t.w,t.h)}ctx.globalAlpha=1;if(S.season==='spring')blossom(t,t.cx,t.ay);ctx.restore()};
const blossom=(t,ox,oy)=>{if(!t.bp){let s=Math.round(t.cx*7+t.cy);const r=()=>{s=(s*9301+49297)%233280;return s/233280};t.bp=Array.from({length:Math.round(t.rx*t.ry/120)+12},()=>{const a=r()*7,d=Math.sqrt(r());return[t.cx+Math.cos(a)*t.rx*.82*d,t.cy+Math.sin(a)*t.ry*.72*d-6,2.6+r()*2.8,r()<.4]})}
  for(const [x,y,q,w] of t.bp){ctx.fillStyle=w?'#fff7fa':'#ffbfd5';ctx.beginPath();ctx.arc(x-ox,y-oy,q,0,7);ctx.fill()}};
const gust=()=>{const g=Math.sin(T*.23)*Math.sin(T*.37);return g>.6?(g-.6)*.05*Math.sin(T*3.1):0};
const drawClouds=arr=>{for(const c of arr){const cl=CLOUD[c.k];ctx.globalAlpha=(.2+.06*Math.sin(T*.3+c.x*.01))*(1-nightK*.55);ctx.drawImage(cl.w,c.x,c.y,360*c.s,170*c.s)}ctx.globalAlpha=1};
const drawBirds=()=>{ctx.save();ctx.strokeStyle=nightK>.5?'rgba(220,220,255,.5)':'#3b2a1a';ctx.lineWidth=2.4;ctx.lineCap='round';ctx.lineJoin='round';for(const b of birds){const f=Math.sin(b.ph)*7*b.s;const x=b.x,y=b.y+Math.sin(b.ph*.2)*6;ctx.beginPath();ctx.moveTo(x-11*b.s,y-f);ctx.quadraticCurveTo(x-5*b.s,y-f*.3-2,x,y);ctx.quadraticCurveTo(x+5*b.s,y-f*.3-2,x+11*b.s,y-f);ctx.stroke()}ctx.restore()};
const drawFT=()=>{for(const f of FT){const k=f.age/1.6;const y=f.y-E.out(Math.min(1,k*1.4))*60;ctx.globalAlpha=k>.7?1-(k-.7)/.3:1;const sc=k<.15?E.outBack(k/.15):1;ctx.save();ctx.translate(f.x,y);ctx.scale(sc/cam.z,sc/cam.z);txt(f.t,0,0,{size:26,col:'#fff7c2',stroke:'#5e3b17',sw:6});ctx.restore();ctx.globalAlpha=1}};
const drawParticles=arr=>{for(const p of arr){const k=p.age/p.life;
  if(p.type==='drop'){ctx.fillStyle='rgba(220,245,255,.9)';ctx.beginPath();ctx.arc(p.x,p.y,p.sz,0,7);ctx.fill()}
  else if(p.type==='puff'){ctx.globalAlpha=(1-k)*.75;const s=p.sz*(.6+k*.9);ctx.drawImage(PUFF,p.x-s/2,p.y-s/2,s,s);ctx.globalAlpha=1}
  else if(p.type==='smoke'){ctx.globalAlpha=(k<.15?k/.15:1-k)*(p.dark?.5:.55);const s=p.sz*(.6+k*1.6);if(p.dark){ctx.fillStyle='rgba(70,60,50,1)';ctx.beginPath();ctx.arc(p.x,p.y,s/3,0,7);ctx.fill()}else ctx.drawImage(PUFF,p.x-s/2,p.y-s/2,s,s);ctx.globalAlpha=1}
  else if(p.type==='spark'){ctx.globalAlpha=1-k;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);const s=p.sz*(1-k*.4);ctx.drawImage(SPARK,-s/2,-s/2,s,s);ctx.restore();ctx.globalAlpha=1}
  else if(p.type==='chunk'){ctx.globalAlpha=k>.8?(1-k)/.2:1;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.fillStyle=p.col;ctx.fillRect(-p.sz/2,-p.sz/2,p.sz,p.sz*.75);ctx.strokeStyle='rgba(60,40,20,.6)';ctx.lineWidth=1;ctx.strokeRect(-p.sz/2,-p.sz/2,p.sz,p.sz*.75);ctx.restore();ctx.globalAlpha=1}
  else if(p.type==='leaf'){ctx.globalAlpha=k>.8?(1-k)/.2:1;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot+Math.sin(p.sw)*.8);ctx.fillStyle='#7d9a4a';ctx.beginPath();ctx.ellipse(0,0,p.sz,p.sz*.35,0,0,7);ctx.fill();ctx.restore();ctx.globalAlpha=1}
  else if(p.type==='rain'){ctx.strokeStyle='rgba(225,238,255,.8)';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+p.vx*.02,p.y+p.sz);ctx.stroke()}
  else if(p.type==='petal'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot+Math.sin(p.sw)*.8);ctx.globalAlpha=k>.85?(1-k)/.15:1;ctx.fillStyle='#ffd1e0';ctx.beginPath();ctx.ellipse(0,0,p.sz,p.sz*.6,0,0,7);ctx.fill();ctx.fillStyle='#ff9ebd';ctx.beginPath();ctx.ellipse(-p.sz*.3,0,p.sz*.3,p.sz*.2,0,0,7);ctx.fill();ctx.restore();ctx.globalAlpha=1}
  else if(p.type==='chaff'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=(k<.1?k/.1:1-k)*.9;ctx.fillStyle='#f1d27a';ctx.fillRect(-p.sz,-.8,p.sz*2,1.6);ctx.restore();ctx.globalAlpha=1}
  else if(p.type==='fw'){ctx.globalAlpha=1-k;ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(p.x,p.y,p.sz*(1-k*.5),0,7);ctx.fill();if(!LOW){ctx.globalAlpha=(1-k)*.35;ctx.beginPath();ctx.arc(p.x,p.y,p.sz*3,0,7);ctx.fill()}ctx.globalAlpha=1}
  else if(p.type==='olive'){ctx.globalAlpha=k>.8?(1-k)/.2:1;ctx.fillStyle=p.col;ctx.beginPath();ctx.ellipse(p.x,p.y,p.sz,p.sz*1.25,0,0,7);ctx.fill();ctx.globalAlpha=1}
  else if(p.type==='ring'){ctx.strokeStyle=`rgba(255,255,255,${.8*(1-k)})`;ctx.lineWidth=3/cam.z;ctx.beginPath();ctx.ellipse(p.x,p.y,(p.sz+k*30)/cam.z,(p.sz+k*30)*.45/cam.z,0,0,7);ctx.stroke()}
  else if(p.type==='conf'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.scale(1,Math.cos(p.sw*2));ctx.globalAlpha=k>.85?(1-k)/.15:1;ctx.fillStyle=p.col;ctx.fillRect(-p.sz/2,-p.sz/4,p.sz,p.sz/2);if(p.col==='#fff'){ctx.strokeStyle='#ccc';ctx.lineWidth=.6;ctx.strokeRect(-p.sz/2,-p.sz/4,p.sz,p.sz/2)}ctx.restore();ctx.globalAlpha=1}}};

/* alliance world */
const drawWorldAlliance=()=>{ctx.drawImage(IM.alliance_map,0,0,W,H);drawWater(RIVER,streaks.alliance,24,1);
  // waterfall
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2;for(let i=0;i<10;i++){const x=948+i*4.5,o=(T*160+i*37)%60;ctx.beginPath();ctx.moveTo(x,235+o);ctx.lineTo(x,235+o+14);ctx.stroke()}ctx.restore();
  for(const c of clouds.alliance){const cl=CLOUD[c.k];ctx.globalAlpha=.14;ctx.drawImage(cl.s,c.x+90,c.y+200,360*c.s,170*c.s)}ctx.globalAlpha=1;
  // alliance lines
  const me=VIL[0],PT=S.project==='bayader'?BAY:BRIDGE;ctx.save();ctx.setLineDash([10,12]);ctx.lineDashOffset=-T*40;ctx.lineWidth=4;ctx.strokeStyle='rgba(255,236,170,.85)';for(const v of VIL.slice(1)){ctx.beginPath();ctx.moveTo(v.x,v.y-30);ctx.quadraticCurveTo((v.x+PT.x)/2,(v.y+PT.y)/2-40,PT.x,PT.y);ctx.stroke()}
  ctx.strokeStyle='rgba(255,214,90,1)';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(me.x,me.y-30);ctx.quadraticCurveTo((me.x+PT.x)/2,(me.y+PT.y)/2-40,PT.x,PT.y);ctx.stroke();ctx.restore();
  drawBayader();
  // bridge progress: stone blocks fill the gap
  const pr=Math.min(1,(S.goal-600)/600);ctx.save();for(let i=0;i<8;i++){if(i/8>=pr)break;const x=800+i*16,y=420+Math.sin(i/7*Math.PI)*-16;ctx.fillStyle='#e6d7b2';ctx.fillRect(x,y,15,12);ctx.strokeStyle='#8a6a3b';ctx.lineWidth=1.5;ctx.strokeRect(x,y,15,12)}ctx.restore();
  for(const v of VIL)drawFlag(v);
  drawBridgeChip();drawProjChip('bayader',BAY.x,BAY.y-82);drawParticles(P);if(caravan)drawCaravan();drawClouds(clouds.alliance);drawBirds()};
const drawFlag=v=>{const x=v.x,y=v.y-110,me=v.id==='me';ctx.save();if(me){ctx.strokeStyle=`rgba(255,214,90,${.6+.3*Math.sin(T*5)})`;ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(v.x,v.y+20,150,60,0,0,7);ctx.stroke()}
  ctx.strokeStyle='#5e3b17';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-70);ctx.stroke();ctx.fillStyle=v.c;ctx.beginPath();ctx.moveTo(x,y-70);for(let i=0;i<=10;i++){const t=i/10;ctx.lineTo(x+t*54,y-70+Math.sin(T*5-t*4)*4*t)}for(let i=10;i>=0;i--){const t=i/10;ctx.lineTo(x+t*54,y-40+Math.sin(T*5-t*4)*4*t)}ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=2;ctx.stroke();ctx.restore();
  ctx.save();ctx.translate(x,y+12);ctx.scale(1/cam.z*1.1,1/cam.z*1.1);const t=me?(scene==='town'?'حيّك القديم':'قريتك'):'قرية '+v.n;ctx.font=font(15);const w=ctx.measureText(t).width+40;ctx.fillStyle='rgba(40,20,0,.3)';rr(-w/2,-12,w,28,14);ctx.fill();ctx.fillStyle=me?'#b8162e':'#fff6e2';rr(-w/2,-14,w,28,14);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=me?'#fff6e2':'#8a5a2b';ctx.stroke();txt(t,9,0,{size:15,col:me?'#fff':'#2b1d0e'});ctx.fillStyle='#fff6e2';ctx.beginPath();ctx.arc(-w/2+4,0,14,0,7);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#e0a91c';ctx.stroke();txt(ar(v.lv()),-w/2+4,1,{size:14,col:'#2b1d0e'});
  if(v.id==='salma'&&!S.salmaFixed&&scene==='alliance'){const by=-60+Math.sin(T*5)*6;ctx.fillStyle='#b8162e';ctx.beginPath();ctx.arc(30,by,16,0,7);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();txt('!',30,by+1,{size:22,col:'#fff'})}ctx.restore()};
const drawBridgeChip=()=>drawProjChip('bridge',BRIDGE.x,BRIDGE.y-70);
const drawProjChip=(id,x,y)=>{const p=PRJ[id],v=S[p.key],on=S.project===id;ctx.save();ctx.translate(x,y);ctx.scale(1.1/cam.z,1.1/cam.z);const w=180,h=54;if(on){ctx.fillStyle=`rgba(255,214,90,${.5+.3*Math.sin(T*4)})`;rr(-w/2-6,-h/2-6,w+12,h+12,18);ctx.fill()}ctx.fillStyle='rgba(40,20,0,.3)';rr(-w/2,-h/2+4,w,h,14);ctx.fill();ctx.fillStyle='#fff6e2';rr(-w/2,-h/2,w,h,14);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=on?'#e0a91c':'#8a5a2b';ctx.stroke();
  txt(v>=p.goal?p.done:p.n,0,-11,{size:15,col:'#2b1d0e'});ctx.fillStyle='#e2cc9c';rr(-w/2+14,4,w-28,13,6.5);ctx.fill();ctx.fillStyle=on?'#4c8a2a':'#9aa07a';rr(-w/2+14,4,(w-28)*Math.min(1,v/p.goal),13,6.5);ctx.fill();txt(ar(v)+' / '+ar(p.goal),0,11,{size:11,col:'#fff',stroke:'#2b1d0e',sw:3,rtl:false});
  if(on){ctx.fillStyle='#b8162e';rr(-46,-h/2-16,92,20,10);ctx.fill();txt('مشروع الأسبوع',0,-h/2-6,{size:11.5,col:'#fff'})}ctx.restore()};
const drawCaravan=()=>{const c=caravan,t=E.inOut(c.t);const a=c.a,b=c.b,mx=(a.x+b.x)/2,my=Math.min(a.y,b.y)-160;const q=(u)=>[(1-u)*(1-u)*a.x+2*(1-u)*u*mx+u*u*b.x,(1-u)*(1-u)*(a.y-40)+2*(1-u)*u*my+u*u*(b.y-40)];
  ctx.save();ctx.setLineDash([6,10]);ctx.strokeStyle='rgba(120,200,255,.9)';ctx.lineWidth=5;ctx.beginPath();for(let u=0;u<=t;u+=.02){const [x,y]=q(u);u?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();ctx.restore();
  const [x,y]=q(t);const im=IM[c.icon||'icon_water'];if(im){const h=54;ctx.drawImage(im,x-h*im.width/im.height/2,y-h/2+Math.sin(T*12)*3,h*im.width/im.height,h)}if(Math.random()<.5)part({type:'drop',x:x+rnd(-8,8),y:y+10,vx:rnd(-20,20),vy:0,g:200,life:.5,sz:2.4})};

/* ---------------- render: HUD (screen space, css px) ---------------- */
const drawHUD=()=>{UI=[];const top=ST+8;
  // resource chips (RTL: first on the right)
  const HR=LIVE?(VS.stage==='hakoura'?['stone','water']:RK):RK,gap=6,n=HR.length,cw=LIVE&&n<3?Math.min(140,vw*.36):Math.min(104,(vw-20-gap*(n-1))/n),ch=40;let x=vw-10-cw;
  HR.forEach(r=>{const pop=chipPop[r]||0,sc=1+pop*.18;ctx.save();ctx.translate(x+cw/2,top+ch/2);ctx.scale(sc,sc);ctx.translate(-cw/2,-ch/2);woodPill(0,0,cw,ch);
    const ic=IM['icon_'+r];if(ic){const ih=38;ctx.drawImage(ic,cw-ih*ic.width/ic.height+6,-2,ih*ic.width/ic.height,ih)}
    txt(ar(Math.round(shown[r])),(cw-30)/2,ch/2+1,{size:19,col:'#fff',stroke:'#3d250d',sw:4.5});ctx.restore();
    hud.chips[r]={x,y:top,w:cw,h:ch,ix:x+cw-14,iy:top+ch/2};ui({id:'chip-'+r,x,y:top,w:cw,h:ch,fn:()=>{SFX.ui();toastMsg(`${RES[r].n}: بيجي من دروس ${RES[r].s}`)}});x-=cw+gap});
  // badge (right) + buttons (left)
  const by=top+ch+10,bh=40;{const t=STG[S.stage].n+' '+(LIVE?(window.BUSTAN_LIVE.name||'').slice(0,14):kidName()),lvT=ar(Math.round(shownLv));ctx.font=font(16);const tw=ctx.measureText(t).width;const bw=tw+68;const bx=vw-10-bw;const sc=1+lvPop*.15;
    ctx.save();ctx.translate(bx+bw/2,by+bh/2);ctx.scale(sc,sc);ctx.translate(-bw/2,-bh/2);creamPill(0,0,bw,bh,bh/2,'#8a5a2b');txt(t,bw-14,bh/2+1,{size:16,col:'#2b1d0e',align:'right'});
    ctx.fillStyle='#e0a91c';ctx.beginPath();ctx.arc(22,bh/2,17,0,7);ctx.fill();const st=IM.icon_star;if(st)ctx.drawImage(st,4,2,36,36);txt(lvT,22,bh/2+2,{size:15,col:'#5a1a12',stroke:'#fff6e2',sw:3});ctx.restore();
    hud.badge={ix:bx+22,iy:by+bh/2};ui({id:'badge',x:bx,y:by,w:bw,h:bh,fn:()=>{SFX.ui();LIVE?badgeSheet():stageSheet()}})}
  roundBtn(10+20,by+20,20,'mute',()=>{S.mute=S.mute?0:1;save();if(!S.mute)SFX.ui();toastMsg(S.mute?'الصوت مسكّر':'الصوت شغّال',1.2)},S.mute?'mute':'sound');
  roundBtn(10+20+48,by+20,20,'night',()=>{S.night=S.night?0:1;save();SFX.whoosh();toastMsg(S.night?'تصبحي على خير يا قرية!':'صباح الخير!',1.6);if(S.night&&scene==='village')setTimeout(()=>SFX.cricket(),900)},S.night?'sun':'moon');
  if(!LIVE)roundBtn(10+20+144,by+20,20,'parent',()=>{SFX.ui();parentGate()},'family');
  {const si=streakInfo(),sx=LIVE?10+96:10+192,sw=Math.min(74,(hud.badge?hud.badge.ix-22:vw)-10-sx),sc=1+(chipPop.streak||0)*.18;if(sw>=44){ctx.save();ctx.translate(sx+sw/2,by+20);ctx.scale(sc,sc);creamPill(-sw/2,-20,sw,40,20,si.done?'#c9541f':'#8a5a2b');
    const st=IM.icon_star;if(st){ctx.globalAlpha=si.done?1:.45;ctx.drawImage(st,-sw/2+4,-16,32,32);ctx.globalAlpha=1}txt(ar(si.days),sw/2-18,1,{size:17,col:'#2b1d0e'});
    if(!si.done){ctx.fillStyle='#e6d6b8';rr(-sw/2+10,13,sw-20,4,2);ctx.fill();ctx.fillStyle='#6f9e23';rr(-sw/2+10,13,(sw-20)*Math.min(1,si.today/GOAL),4,2);ctx.fill()}ctx.restore();
    ui({id:'streak',x:sx,y:by,w:sw,h:40,fn:()=>{SFX.ui();badgeSheet()}})}}
  if(!LIVE)roundBtn(10+20+96,by+20,20,'season',()=>{const L=SEASON_ORDER;S.season=L[(L.indexOf(S.season||'')+1)%L.length];save();SFX.whoosh();seasonStart()},'season');
  if(!LIVE)drawRequest(by+bh+10);else drawProject(by+bh+10);if(!LIVE)drawSeasonChip(by+bh+10+(scene==='village'&&ensureReq()?58:0));
  // dock
  const dh=84,dy=vh-SB-dh-6,dw=Math.min(vw-12,520),dx=(vw-dw)/2;ctx.save();ctx.globalAlpha=.97;nine(IM.panel_wood,dx,dy,dw,dh+10,150,30);ctx.restore();
  const big=S.stage==='town'||S.stage==='city';
  const anyDue=LIVE&&KEYS.some(k=>S.lv[k]&&(condOf(k)||S.broken[k])),todayHref=LIVE&&window.BUSTAN_LIVE.next&&window.BUSTAN_LIVE.next();
  const canP=k=>VS.buildings[k]&&VS.buildings[k].subj&&VS.buildings[k].shown&&!VS.buildings[k].locked,pk=LIVE&&(KEYS.find(k=>canP(k)&&(VS.today[VS.buildings[k].subj]||0)<VR.earn.practice.daily&&!S.lv[k])||KEYS.find(k=>canP(k)&&(VS.today[VS.buildings[k].subj]||0)<VR.earn.practice.daily)||KEYS.find(canP));
  const items=LIVE&&GAME?[
    {id:'d-practice',l:'مراجعة ذكية',img:'icon_star',fn:smartReview,glow:!smartDone()},
    {id:'d-report',l:'للأهل',ic:'family',fn:parentGateLive},
    {id:'d-bustan',l:'دروس بستان',img:'school_lv3',fn:()=>leave(window.BUSTAN_LIVE.account,'رايحين على صفحة الحساب')},
    {id:'d-how',l:'كيف بتشتغل',ic:'help',fn:howSheet}]:LIVE?[
    {id:'d-learn',l:'درس اليوم',img:'icon_star',fn:()=>todayHref?leave(todayHref):toastMsg('خلّصتِ كل دروس الرياضيات! راجعي اللي بيحتاج'),glow:!anyDue},
    {id:'d-review',l:VG.subjects.math.family==='g3'&&anyDue?'نراجع':'مراجعة ذكية',img:'icon_stone',fn:()=>VG.subjects.math.family==='g3'&&anyDue?leave(HOME,'رايحين على «نراجع»'):smartReview(),glow:anyDue||!smartDone()},
    {id:'d-report',l:'للأهل',ic:'family',fn:parentGateLive},
    {id:'d-how',l:'كيف بتشتغل',ic:'help',fn:howSheet}]:scene==='village'?[
    {id:'d-ally',l:'التحالف',img:'guesthouse_lv3',fn:()=>goScene('alliance')},
    ...(big?[{id:'d-town',l:S.stage==='city'?'المدينة':'البلدة',img:'shop_lv3',fn:()=>goScene('town')}]:[]),
    {id:'d-smart',l:'مراجعة ذكية',img:'icon_star',fn:smartReview,glow:!smartDone()},
    {id:'d-learn',l:'درس سريع',img:'icon_stone',fn:quickLesson},
    {id:'d-how',l:'كيف بتشتغل',ic:'help',fn:howSheet}]:scene==='town'?[
    {id:'d-home',l:'قريتي',img:'well_lv3',fn:()=>goScene('village')},
    {id:'d-learn',l:'درس سريع',img:'icon_star',fn:quickLesson,glow:1},
    {id:'d-skip',l:'قدّم الزمن',ic:'hourglass',fn:skipTime},
    {id:'d-ally',l:'التحالف',img:'guesthouse_lv3',fn:()=>goScene('alliance')}]:[
    {id:'d-home',l:'قريتي',img:'well_lv3',fn:()=>goScene('village')},
    {id:'d-proj',l:'المشروع',img:'icon_'+PRJ[S.project].res,fn:projSheet,glow:S[PRJ[S.project].key]<PRJ[S.project].goal},
    {id:'d-help',l:'هدية',img:'icon_olive',fn:giftSheet,dis:S.helped},
    {id:'d-duel',l:'مبارزة',img:'icon_star',fn:duel},
    {id:'d-news',l:'الأخبار',ic:'scroll',fn:feedSheet}];
  const slot=(dw-24)/items.length;items.forEach((it,i)=>{const cx=dx+dw-12-slot*(i+.5),cy=dy+dh/2-6;const r=Math.min(25,slot*.32);const sc=pScale(it.id);ctx.save();ctx.translate(cx,cy);ctx.scale(sc,sc);ctx.globalAlpha=it.dis?.45:1;
    if(it.glow){const a=.35+.25*Math.sin(T*4);ctx.fillStyle=`rgba(255,226,120,${a})`;ctx.beginPath();ctx.arc(0,0,r+7,0,7);ctx.fill()}
    ctx.fillStyle='rgba(40,20,0,.35)';ctx.beginPath();ctx.arc(0,3,r,0,7);ctx.fill();const g=ctx.createLinearGradient(0,-r,0,r);g.addColorStop(0,'#fffaf0');g.addColorStop(1,'#efd9a8');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#5e3b17';ctx.stroke();
    if(it.img&&IM[it.img]){const im=IM[it.img],h=r*1.5,w=h*im.width/im.height,s=Math.min(1,r*1.7/w);ctx.drawImage(im,-w*s/2,-h*s/2,w*s,h*s)}else if(it.ic)icon(it.ic,r*1.15,it.ic==='family'?'#6b421c':undefined);
    txt(it.l,0,r+13,{size:items.length>4?12:13,col:'#fff6e2',stroke:'#3d250d',sw:4});ctx.restore();ui({id:it.id,x:cx,y:cy+6,r:Math.max(r+12,30),fn:()=>{if(it.dis)return toastMsg(S.salmaFixed?'سلمى صلّحت البير. هديتك شجّعتها!':'هديتك وصلت، وسلمى بتشتغل على درسها.');SFX.ui();it.fn()}})})};
const roundBtn=(x,y,r,id,fn,em)=>{const sc=pScale(id);ctx.save();ctx.translate(x,y);ctx.scale(sc,sc);ctx.fillStyle='rgba(40,20,0,.35)';ctx.beginPath();ctx.arc(0,3,r,0,7);ctx.fill();const g=ctx.createLinearGradient(0,-r,0,r);g.addColorStop(0,'#a8733f');g.addColorStop(1,'#6b421c');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#f2cf8a';ctx.stroke();icon(em,r*1.1);ctx.restore();ui({id,x,y,r:r+6,fn})};

/* radial menu (screen space) */
const drawMenu=()=>{if(!menu)return;const k=menu.k,b=B[k];const [w,h]=S.lv[k]?bSize(k):[160,60];const topY=S.lv[k]?b.y-h*.75:b.y-60;let [cx,cy]=w2s(b.x,topY);cx=clamp(cx,92,vw-92);cy=clamp(cy,ST+228,vh-SB-200);
  const n=menu.items.length,R0=n>=5?100:84,spread=n<=2?62:n===3?54:n===4?46:40;const kk=menu.closing?1-E.in(Math.min(1,menu.t/.2)):1;
  // name banner
  const l=S.lv[k];const title=b.n+(l?'، مستوى '+ar(l):'');const ba=menu.closing?kk:E.outBack(Math.min(1,menu.t/.25));ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,ba));ctx.translate(cx,cy+(n>=5?36:18));ctx.scale(ba,ba);ctx.font=font(15);const tw=ctx.measureText(title).width+28;
  ctx.fillStyle='rgba(40,20,0,.35)';rr(-tw/2,-14,tw,30,15);ctx.fill();ctx.fillStyle='#5e3b17';rr(-tw/2,-16,tw,30,15);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#f2cf8a';ctx.stroke();txt(title,0,-1,{size:15,col:'#fff6e2'});ctx.restore();
  menu.items.forEach((it,i)=>{const a=(-90+(i-(n-1)/2)*spread)*Math.PI/180;const tt=menu.closing?kk:E.outBack(clamp((menu.t-i*.05)/.3,0,1));if(tt<=0)return;
    const x=cx+Math.cos(a)*R0*tt+(it.shk?Math.sin(it.shk*60)*6:0),y=cy+Math.sin(a)*R0*tt-8;const r=31,sc=pScale('m-'+it.id)*Math.max(.01,tt);
    ctx.save();ctx.translate(x,y);ctx.scale(sc,sc);ctx.fillStyle='rgba(40,20,0,.4)';ctx.beginPath();ctx.arc(0,4,r,0,7);ctx.fill();
    const g=ctx.createLinearGradient(0,-r,0,r);if(it.main&&it.ok!==false){g.addColorStop(0,'#8fd45f');g.addColorStop(1,'#3f7d22')}else if(it.id==='repair'){g.addColorStop(0,'#e23b55');g.addColorStop(1,'#a3112a')}else{g.addColorStop(0,'#fffaf0');g.addColorStop(1,'#efd9a8')}
    if(it.id==='repair'){g.addColorStop(0,'#e23b55')}ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();ctx.lineWidth=3.5;ctx.strokeStyle=it.ok===false?'#8a8a8a':'#5e3b17';ctx.stroke();
    if(it.ok===false){ctx.globalAlpha=.55}
    if(it.icon&&IM[it.icon]){const im=IM[it.icon],hh=r*1.15,ww=hh*im.width/im.height;ctx.drawImage(im,-ww/2,-hh/2-(it.id==='up'?4:0),ww,hh)}else txt('i',0,2,{size:28,col:'#5e3b17',rtl:false});
    if(it.id==='up'||it.id==='build'){ctx.fillStyle='#fff';ctx.strokeStyle='#2b5e14';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-r+2);ctx.lineTo(9,-r+12);ctx.lineTo(4,-r+12);ctx.lineTo(4,-r+20);ctx.lineTo(-4,-r+20);ctx.lineTo(-4,-r+12);ctx.lineTo(-9,-r+12);ctx.closePath();ctx.fill();ctx.stroke()}
    ctx.globalAlpha=1;
    txt(it.label,0,r+12,{size:14,col:'#fff',stroke:'#2b1d0e',sw:4.5});
    if(it.sub)txt(it.sub,r*.55,-r*.6,{size:13,col:'#fff7c2',stroke:'#2b1d0e',sw:4});
    if(it.cost){const ent=Object.entries(it.cost);let cx2=-(ent.length*44)/2+22;ent.forEach(([rk,v])=>{const ok=S.res[rk]>=v;const ic=IM['icon_'+rk];ctx.fillStyle=ok?'rgba(255,246,226,.95)':'rgba(255,220,220,.97)';rr(cx2-21,r+22,42,20,10);ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=ok?'#8a5a2b':'#b8162e';ctx.stroke();if(ic)ctx.drawImage(ic,cx2+4,r+23,18*ic.width/ic.height,18);txt(ar(v),cx2-7,r+33,{size:12,col:ok?'#2b1d0e':'#b8162e'});cx2+=44})}
    ctx.restore();ui({id:'m-'+it.id,x,y,r:r+8,fn:()=>menuAct(it.id)})})};
/* speech bubble */
const drawBubble=()=>{if(!Z.bub||scene!=='village')return;const bub=Z.bub;const [zx,zy]=w2s(Z.x,Z.y-82);const a=bub.age<.25?E.outBack(bub.age/.25):bub.age>bub.dur-.3?Math.max(0,(bub.dur-bub.age)/.3):1;
  const maxW=Math.min(250,vw*.64),lines=wrap(bub.t,maxW-28,15,700);ctx.font=font(15,700);const tw=Math.max(...lines.map(l=>ctx.measureText(l).width));const bw=Math.max(tw+30,bub.act?130:0),lh=22,bh=lines.length*lh+18+(bub.act?44:0);
  let bx=clamp(zx-bw/2,8,vw-bw-8),byy=zy-bh-14,flip=false;const mby=ST+166+(chipOn()?50:0);
  /* شاشة قصيرة: إذا ما في مكان فوق زيتون، الفقاعة بتنزل تحت رجليه وذيلها لفوق، بدل ما تغطّيه وذيلها يقطع الكلام. */
  if(byy<mby){const fy=w2s(Z.x,Z.y+6)[1]+16;if(fy+bh<vh-150){byy=fy;flip=true}else byy=mby}
  ctx.save();ctx.translate(zx,zy);ctx.scale(a,a);ctx.translate(-zx,-zy);ctx.globalAlpha=Math.min(1,a);
  ctx.fillStyle='rgba(40,20,0,.3)';rr(bx,byy+4,bw,bh,16);ctx.fill();ctx.fillStyle='#fff6e2';rr(bx,byy,bw,bh,16);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#8a5a2b';ctx.stroke();
  const tx=clamp(zx,bx+20,bx+bw-20);if(flip){ctx.beginPath();ctx.moveTo(tx-9,byy+1.5);ctx.lineTo(tx,byy-13);ctx.lineTo(tx+9,byy+1.5);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#fff6e2';ctx.fillRect(tx-7.5,byy,15,4)}else if(zy-2>byy+bh){ctx.beginPath();ctx.moveTo(tx-9,byy+bh-1.5);ctx.lineTo(tx,Math.min(zy-2,byy+bh+13));ctx.lineTo(tx+9,byy+bh-1.5);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#fff6e2';ctx.fillRect(tx-7.5,byy+bh-4,15,4)}
  lines.forEach((l,i)=>txt(l,bx+bw-15,byy+16+i*lh,{size:15,w:700,col:'#2b1d0e',align:'right'}));
  if(bub.act){const w=bw-30,x=bx+15,y=byy+bh-46;const sc=pScale('bub');ctx.save();ctx.translate(x+w/2,y+19);ctx.scale(sc,sc);if(IM.button_green)ctx.drawImage(IM.button_green,-w/2,-19,w,38);txt(bub.actT,0,1,{size:15,col:'#fff',stroke:'#1f3a0c',sw:3});ctx.restore();ui({id:'bub',x,y,w,h:38,fn:()=>{const f=bub.act;Z.bub=null;SFX.ui();f()}})}
  ctx.restore()};
/* village tip (alliance) */
const drawVilTip=()=>{if(!vilTip||scene!=='alliance')return;const v=vilTip.v;const [sx,sy]=w2s(v.x,v.y-150);const a=Math.min(1,E.outBack(Math.min(1,vilTip.age/.25)));
  let t,act=null,actT='';if(v.id==='bridge'||v.id==='bay'){const id=v.id==='bay'?'bayader':'bridge',p=PRJ[id];t=`${p.n}: ${ar(S[p.key])} من ${ar(p.goal)} ${RES[p.res].n}. ${S.project===id?'هاد مشروع الأسبوع.':'الصف ممكن يختاره الأسبوع هاد.'}`;act=projSheet;actT=S.project===id?`ساهمي بـ${ar(20)} ${RES[p.res].n}`:'شوفي المشاريع'}
  else if(v.id==='salma'&&!S.salmaFixed){t=S.helped?'هديتك وصلت، وسلمى بتحلّ درس العلوم لتصلّح البير.':`قرية سلمى بمستوى ${ar(v.lv())}، والبير عندها خرب!`;if(!S.helped){act=giftSheet;actT='ابعتيلها هدية'}}
  else if(v.id==='omar'){t=S.duelLog&&S.duelLog.wk===wk()?`لعبتِ مبارزة هالأسبوع: إنتِ ${ar(S.duelLog.me)} وعمر ${ar(S.duelLog.op)}.`:`عمر لعب مبارزة الضرب هالأسبوع. العبي نفس أسئلته!`;act=duel;actT='مبارزة'}
  else t=`قرية ${v.n} بمستوى ${ar(v.lv())}.`;
  const bw=Math.min(240,vw*.66),lines=wrap(t,bw-28,15,700),bh=lines.length*22+18+(act?46:0);const bx=clamp(sx-bw/2,8,vw-bw-8),byy=clamp(sy-bh,ST+104,vh-SB-bh-110);
  ctx.save();ctx.globalAlpha=a;ctx.translate(sx,byy+bh);ctx.scale(a,a);ctx.translate(-sx,-(byy+bh));ctx.fillStyle='rgba(40,20,0,.3)';rr(bx,byy+4,bw,bh,16);ctx.fill();ctx.fillStyle='#fff6e2';rr(bx,byy,bw,bh,16);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#8a5a2b';ctx.stroke();
  lines.forEach((l,i)=>txt(l,bx+bw-15,byy+16+i*22,{size:15,w:700,col:'#2b1d0e',align:'right'}));
  if(act){const w=bw-30,x=bx+15,y=byy+bh-46;if(IM.button_green)ctx.drawImage(IM.button_green,x,y,w,38);txt(actT,x+w/2,y+20,{size:15,col:'#fff',stroke:'#1f3a0c',sw:3});ui({id:'tip',x,y,w,h:38,fn:()=>{vilTip=null;SFX.ui();act()}})}ctx.restore()};
/* reward overlay */
const drawReward=()=>{if(!reward)return;const r=reward;const fa=r.out?1-Math.min(1,r.t/.3):Math.min(1,r.t/.25);ctx.save();ctx.globalAlpha=fa;ctx.fillStyle='rgba(26,14,4,.72)';ctx.fillRect(0,0,vw,vh);
  const cx=vw/2,cy=vh*.44;ctx.save();ctx.translate(cx,cy);ctx.rotate(T*.35);for(let i=0;i<14;i++){ctx.rotate(Math.PI/7);ctx.fillStyle='rgba(255,214,90,.16)';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-40,-vh);ctx.lineTo(40,-vh);ctx.closePath();ctx.fill()}ctx.restore();
  const g=ctx.createRadialGradient(cx,cy,0,cx,cy,180);g.addColorStop(0,'rgba(255,230,150,.55)');g.addColorStop(1,'rgba(255,200,80,0)');ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh);
  const im=r.draw?null:r.img?IM[r.img]:r.k?IM[sprName(r.k)]:IM.icon_stone;const s=E.outElastic(Math.min(1,r.t/.9));
  if(r.draw){const hh=Math.min(vh*.3,vw*.62);ctx.save();ctx.translate(cx,cy+hh/2);const ks=(r.draw==='market'?120:210);ctx.scale(s*hh/ks,s*hh/ks);if(r.draw==='market')drawStall(0,0,0,1);else INVD[r.draw]();ctx.restore()}
  if(im){const hh=Math.min(vh*.3,vw*.62)*(r.k||r.img?1:.6),ww=hh*im.width/im.height;ctx.save();ctx.translate(cx,cy+hh/2);ctx.scale(s,s*(1+Math.sin(T*3)*.015));ctx.drawImage(im,-ww/2,-hh,ww,hh);ctx.restore()}
  const rb=IM.banner_ribbon,bs=E.outBack(clamp((r.t-.15)/.4,0,1));if(rb){const bw=Math.min(vw*.92,420),bh=bw*rb.height/rb.width;ctx.save();ctx.translate(cx,cy-vh*.2);ctx.scale(bs,bs);ctx.drawImage(rb,-bw/2,-bh/2,bw,bh);txt(r.title,0,-bh*.06,{size:Math.min(30,bw*.075),col:'#5a1a12'});ctx.restore()}
  const btnY=vh-SB-110;const lines=wrap(r.sub,Math.min(vw*.84,400),18,700);lines.forEach((l,i)=>txt(l,cx,cy+vh*.17+i*25,{size:18,w:700,col:'#fff6e2',stroke:'#2b1d0e',sw:4}));
  const zs=E.outBack(clamp((r.t-.35)/.4,0,1)),zim=IM.zaytoun_cheer;if(zim){const zh=Math.min(120,vh*.14),zw=zh*zim.width/zim.height,jy=Math.abs(Math.sin(T*6))*12;ctx.save();ctx.translate(cx-Math.min(vw*.36,170),btnY-zh*.35-jy);ctx.scale(zs,zs);ctx.drawImage(zim,-zw/2,-zh/2,zw,zh);ctx.restore()}
  const bw=Math.min(240,vw*.6),bs2=E.outBack(clamp((r.t-.6)/.35,0,1))*pScale('rw');if(IM.button_green&&bs2>0){ctx.save();ctx.translate(cx,btnY+28);ctx.scale(bs2*(1+Math.sin(T*4)*.03),bs2);ctx.drawImage(IM.button_green,-bw/2,-28,bw,56);txt('كمّلي',0,1,{size:22,col:'#fff',stroke:'#1f3a0c',sw:4});ctx.restore()}
  drawParticles(SP);ctx.restore();
  if(r.t>.6&&!r.out)ui({id:'rw',x:0,y:0,w:vw,h:vh,fn:()=>{reward.out=1;reward.t=0;SFX.close()}})};
/* cloud wipe */
const PUFFS=Array.from({length:36},(_,i)=>({u:(i%6)/5+rnd(-.05,.05),v:Math.floor(i/6)/5.4+rnd(-.03,.03)-.04,s:rnd(.95,1.3),k:i%3})).sort((a,b)=>a.v-b.v);
const drawWipe=(cover)=>{if(cover<=0)return;ctx.save();for(const p of PUFFS){const dir=p.u<.5?-1:1;const off=(1-E.inOut(cover))*(vw*1.1)*dir;const sz=Math.max(vw*.75,vh*.42)*p.s;const x=p.u*vw-sz*.55+off,y=p.v*vh-sz*.32;ctx.drawImage(TOON[p.k],x,y,sz*1.1,sz*.63)}
  ctx.globalAlpha=clamp((cover-.9)/.1,0,1);ctx.fillStyle='#fff';ctx.fillRect(0,0,vw,vh);ctx.restore()};
const drawToast=()=>{if(!toast)return;const t=toast,k=t.age,a=k<.3?E.outBack(k/.3):k>t.d-.3?Math.max(0,(t.d-k)/.3):1;const y=ST+(scene==='village'?168+(chipOn()?50:0):108)+(1-Math.min(1,a))*-30;ctx.save();ctx.globalAlpha=Math.min(1,a);ctx.font=font(16);const w=Math.min(vw-30,ctx.measureText(t.t).width+40);
  ctx.fillStyle='rgba(40,20,0,.35)';rr(vw/2-w/2,y+3,w,38,19);ctx.fill();ctx.fillStyle='#5e3b17';rr(vw/2-w/2,y,w,38,19);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#f2cf8a';ctx.stroke();txt(t.t,vw/2,y+20,{size:16,col:'#fff6e2'});ctx.restore()};
/* «مشروع الصف» (بالموقع): كل الصف، أو الإخوة بالعيلة، بيبنوا مشروع واحد بالأسبوع من أجوبتهم الصح من أول مرة. من الخادم، أعداد بس. */
let PJ=null,pjAt=0,pjPop=0;
const pjLoad=(force)=>{const L=LIVE&&window.BUSTAN_LIVE;if(!L||!L.project||Date.now()-pjAt<(force?10000:45000))return;pjAt=Date.now();
  L.project().then(j=>{if(!j||!j.enabled||j.kind==='none'){PJ=null;return}const was=PJ;PJ=j;if(was&&j.total>was.total)pjPop=1;
    if(j.done&&!liveFlag('pj'+j.week)){liveFlag('pj'+j.week,1);setTimeout(()=>{SFX.fanfare();toastMsg(`${j.kind==='class'?'الصف':'العيلة'} خلّص «${j.title}»!`,3)},QA?0:900)}}).catch(()=>{})};
const drawProject=y=>{if(!PJ||scene!=='village'||!started)return;const w=Math.min(250,vw-20),x=vw-10-w,h=50,sc=1+pjPop*.1;
  ctx.save();ctx.translate(x+w/2,y+h/2);ctx.scale(sc,sc);ctx.translate(-w/2,-h/2);creamPill(0,0,w,h,14,PJ.done?'#4c8a2a':'#24364f');
  txt(PJ.done?`${PJ.kind==='class'?'مشروع الصف':'مشروع العيلة'}: خلص!`:(PJ.kind==='class'?'مشروع الصف':'مشروع العيلة'),w-12,15,{size:12.5,col:PJ.done?'#2f7d3a':'#24364f',align:'right'});
  txt(PJ.title,w-12,34,{size:15,col:'#2b1d0e',align:'right'});txt(`${ar(PJ.total)} من ${ar(PJ.goal)}`,45,17,{size:12.5,col:'#2b1d0e'});
  ctx.fillStyle='#e6d6b8';rr(10,30,70,8,4);ctx.fill();ctx.fillStyle='#6f9e23';rr(10,30,70*Math.min(1,PJ.total/Math.max(1,PJ.goal)),8,4);ctx.fill();ctx.restore();
  ui({id:'pj',x,y,w,h,fn:()=>{SFX.ui();projectLive()}})};
const projectLive=()=>{if(!PJ)return;const who=PJ.kind==='class'?`كل صف «${PJ.name}»`:'إخوتك وإنتِ',days=Math.max(0,Math.ceil((PJ.ends-Date.now())/864e5));
  sheet(PJ.title,IMGP('guesthouse_lv3'),`<div class="meta"><span class="pill">${PJ.kind==='class'?'مشروع الصف':'مشروع العيلة'}</span><span class="pill">${ar(PJ.members)} ${PJ.members<=10?'أولاد':'ولد'}</span><span class="pill">${days?'ضايل '+ar(days)+(days===1?' يوم':' أيام'):'آخر يوم'}</span></div>`,
    `${who} بتبنوا «${PJ.title}» هالأسبوع. كل جواب صح من أول مرة بأي مادة بيحط حجر فيه، ولكل واحد لحد ${ar(2*PJ.goal/PJ.members)} حجر، عشان الكل يشارك.`,
    `<div class="rsum"><div><b>${ar(PJ.total)}</b>من ${ar(PJ.goal)}</div><div><b>${ar(PJ.mine)}</b>حطّيتِ إنتِ</div></div>${PJ.duel?`<h3 class="rh">تحدّي ودّي مع صف ثاني</h3><p class="story" style="margin:0 0 6px">صف ثاني من نفس صفّكم: معدّلكم <b>${ar(String(PJ.duel.mine).replace(".","٫"))}</b> جواب صح لكل طالب، ومعدّلهم <b>${ar(String(PJ.duel.them).replace(".","٫"))}</b>. ${PJ.duel.mine>PJ.duel.them?'إنتو متقدّمين!':PJ.duel.mine<PJ.duel.them?'كل جواب صح بيقرّبكم.':'متعادلين!'}</p>`:''}<p class="note">منشوف الأعداد بس: ما حدا بيشوف أسماء أو أجوبة غيره.</p><button class="go" id="okb">${PJ.done?'برافو علينا!':'يلا نكمّل'}</button>`);$('okb').onclick=()=>{closeSheet();if(!PJ.done)smartReview()}};
/* الحاكورة أول مرة: الكاميرا بتمرق على الأراضي الأربعة، عشان صغار الأول والثاني يشوفوهم كلهم. */
const hkDone=()=>LIVE?liveFlag('hktour'):!!S.hkTour;
const hkTour=()=>{if(S.stage!=='hakoura'||hkDone()||busy)return false;if(LIVE)liveFlag('hktour',1);else{S.hkTour=1;save()}busy=1;const ks=['olive_press','canal','guesthouse','taboon'].filter(k=>B[k]),z=zStart();let i=0;
  const next=()=>{if(i>=ks.length){camTo(806,470,z,1,E.inOut);setTimeout(()=>{busy=0;tutStart()},QA?0:1100);return}const k=ks[i++],b=B[k],v=LIVE&&VS.buildings[k];camTo(b.x,b.y-60,z*1.15,.9,E.inOut);
    setTimeout(()=>{bounceB(k);SFX.pop();toastMsg(b.n+(v&&v.subj?': '+SJN[v.subj]:''),1.5)},QA?0:800);setTimeout(next,QA?0:1900)};next();return true};
/* أول مرة: ثلاث خطوات قصيرة (مبنى، سؤال، بناء). الخطوة بتخلص لما الطفل يعملها، وفي زر تخطّي. */
let tut=null;
const tutDone=()=>LIVE?liveFlag('tut'):!!S.tutDone;
const tutStart=force=>{if((QA&&!force)||tut||tutDone())return;const ok=k=>LIVE?VS.buildings[k]&&VS.buildings[k].subj&&VS.buildings[k].shown&&!VS.buildings[k].locked:B[k].ch&&!locked(k)&&S.lv[k]&&!S.broken[k];
  const d=k=>Math.hypot(B[k].x-806,B[k].y-500),k=ACT().filter(ok).sort((a,b)=>d(a)-d(b))[0]||ACT().find(k=>B[k].ch)||'taboon';tut={step:0,k,t:0}};
const tutEnd=()=>{tut=null;if(LIVE)liveFlag('tut',1);else{S.tutDone=1;save()}};
const tutNext=()=>{if(!tut)return;tut.step++;tut.t=0;SFX.chime?SFX.chime():SFX.ui();if(tut.step>=3){tutEnd();setTimeout(()=>{setPose('cheer',2);Z.jump=1;speak('برافو! هيك بتكبر القرية: أسئلة، موارد، بناء.',{dur:4.5})},QA?0:700)}};
const tutText=()=>{const n=B[tut.k].n;return tut.step===0?`اكبسي على ${n}`:tut.step===1?(LIVE?'اكبسي «تمرين» وجاوبي صح':'اكبسي «درس» وجاوبي صح'):'هلأ اكبسي «ابني» أو «طوّري» بالموارد'};
const drawTut=()=>{if(!tut||scene!=='village'||reward||wipe||sheetOpen())return;tut.t+=1/60;const t=tutText(),y=vh-SB-84-6-58;ctx.font=font(15);const tw=Math.min(vw-40,ctx.measureText(gx(t)).width+120),x=(vw-tw)/2;
  const a=Math.min(1,tut.t*3);ctx.save();ctx.globalAlpha=a;creamPill(x,y,tw,46,23,'#c9541f');
  ctx.fillStyle='#c9541f';ctx.beginPath();ctx.arc(x+tw-24,y+23,15,0,7);ctx.fill();txt(ar(tut.step+1)+'/٣',x+tw-24,y+24,{size:12,col:'#fff'});
  txt(t,x+tw-46,y+24,{size:15,col:'#2b1d0e',align:'right'});txt('تخطّي',x+34,y+24,{size:13,col:'#8a5a2b'});ctx.restore();
  ui({id:'tut-skip',x,y,w:70,h:46,fn:()=>{SFX.ui();tutEnd();toastMsg('تمام، بتلاقي «كيف بتشتغل» تحت',2)}});
  if(tut.step!==1&&!menu&&!busy){const b=B[tut.k],[w,h]=bSize(tut.k),[sx,sy]=w2s(b.x,b.y-h*.9);const bob=Math.sin(tut.t*6)*8;ctx.save();ctx.fillStyle='#c9541f';ctx.strokeStyle='#fff6e2';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(sx,sy+bob);ctx.lineTo(sx-16,sy-22+bob);ctx.lineTo(sx-6,sy-22+bob);ctx.lineTo(sx-6,sy-44+bob);ctx.lineTo(sx+6,sy-44+bob);ctx.lineTo(sx+6,sy-22+bob);ctx.lineTo(sx+16,sy-22+bob);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()}};
const drawHints=()=>{if(scene!=='village'||busy||reward||menu||wipe||tut)return;if(hint.hand&&hint.t>3.2){const k=ACT().find(k=>S.lv[k]&&B[k].ch&&!S.broken[k]&&(()=>{const [x,y]=w2s(B[k].x,B[k].y-60);return x>40&&x<vw-40&&y>ST+150&&y<vh-200})())||'canal';const b=B[k];const [x,y]=w2s(b.x,b.y-50);const p=(hint.t*1.4)%1;const pr=p<.3?p/.3:1;
  ctx.save();ctx.globalAlpha=.9;ctx.strokeStyle=`rgba(255,255,255,${1-p})`;ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,10+p*30,0,7);ctx.stroke();ctx.translate(x+10,y+26-pr*10);ctx.rotate(-.35);icon('hand',44);ctx.restore()}
  if(hint.drag&&hint.t>6&&hint.t<14){const a=Math.min(1,(hint.t-6)/.4)*(hint.t>13.6?(14-hint.t)/.4:1);const x=vw/2+Math.sin(hint.t*2.5)*60,y=vh*.62;ctx.save();ctx.globalAlpha=a;ctx.font=font(15);const t='اسحبي لتتنقّلي، وكبّري بإصبعين';const w=ctx.measureText(t).width+30;ctx.fillStyle='rgba(40,20,0,.55)';rr(vw/2-w/2,y+34,w,32,16);ctx.fill();txt(t,vw/2,y+50,{size:15,col:'#fff'});ctx.translate(x,y);icon('hand',44);ctx.translate(0,-36);icon('drag',34);ctx.restore()}};
/* flying icons */
const drawFly=()=>{for(const f of FLY){if(f.t<0)continue;const k=Math.min(1,f.t/f.d),e=E.inOut(k);const to=typeof f.to==='function'?f.to():f.to;const mx=(f.bx+to[0])/2+(to[0]>f.bx?-60:60),my=Math.min(f.by,to[1])-90;
  const x=(1-e)*(1-e)*f.bx+2*(1-e)*e*mx+e*e*to[0],y=(1-e)*(1-e)*f.by+2*(1-e)*e*my+e*e*to[1];const im=IM[f.img];if(!im)continue;const s=f.sz*(k<.15?E.outBack(k/.15):1-.35*k);const w=s*im.width/im.height;
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(k*9+f.i)*.3);ctx.drawImage(im,-w/2,-s/2,w,s);ctx.restore();if(Math.random()<.35)part({type:'spark',x,y,vx:0,vy:0,g:0,life:.35,sz:12,rot:rnd(0,7),vr:3},SP)}};

/* ---------------- frame ---------------- */
const render=()=>{ctx.setTransform(dpr,0,0,dpr,0,0);drawBackdrop();if(!started)return;
  const sx=shakeA?rnd(-shakeA,shakeA):0,sy=shakeA?rnd(-shakeA,shakeA):0;
  ctx.setTransform(dpr*cam.z,0,0,dpr*cam.z,dpr*(vw/2-cam.x*cam.z+sx),dpr*(vh/2-cam.y*cam.z+sy));
  if(scene==='village')drawWorldVillage();else if(scene==='town')drawWorldTown();else drawWorldAlliance();
  // sunset tint
  ctx.setTransform(dpr,0,0,dpr,0,0);const st=Math.sin(Math.PI*nightK);if(scene==='village'&&st>.02){ctx.save();ctx.globalCompositeOperation='overlay';ctx.fillStyle=`rgba(255,120,40,${st*.35})`;ctx.fillRect(0,0,vw,vh);ctx.restore()}
  seasonTint();if(scene==='town'&&S.stage==='city'){ctx.save();ctx.globalCompositeOperation='soft-light';const g=ctx.createLinearGradient(0,0,0,vh);g.addColorStop(0,'rgba(120,60,160,.55)');g.addColorStop(1,'rgba(255,140,60,.55)');ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh);ctx.restore()}
  // vignette
  const vg=ctx.createRadialGradient(vw/2,vh/2,Math.min(vw,vh)*.45,vw/2,vh/2,Math.max(vw,vh)*.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(30,15,0,.28)');ctx.fillStyle=vg;ctx.fillRect(0,0,vw,vh);
  drawHints();drawHUD();drawTut();drawBubble();drawVilTip();drawMenu();drawFly();if(!reward)drawParticles(SP);drawToast();drawReward();
  if(wipe){const c=wipe.t<.5?wipe.t/.5:1-(wipe.t-.5)/.5;drawWipe(c)}
  if(intro>0)drawWipe(intro)};
let intro=1;
/* seasons (demo of the calendar idea) */
const SEASONS={'':'الأيام العادية',harvest:'موسم قطف الزيتون',winter:'الشتا',spring:'الربيع: اللوز مزهر',threshing:'الحصاد والبيدر',wedding:'عرس القرية، آخر السنة'};
const SEASON_ORDER=['','harvest','winter','spring','threshing','wedding'];let wedBeat=0,fwT=0;
const seasonStart=()=>{const se=S.season||'';WX.length=0;toastMsg(SEASONS[se],2.4);
  if(se==='wedding'&&!S.night){S.night=1;save()}
  if(se==='harvest')speak('إجا موسم القطف! كل الصف بيعمل عونة ليعبّوا المعصرة.',{pose:'cheer',dur:4.5});
  else if(se==='winter')speak('بالشتا البير بيتعبّى. دروس العلوم بتعطي مي أكثر.',{pose:'mascot',dur:4.5});
  else if(se==='spring')speak('اللوز زهّر! وقت نزرع الحاكورة.',{pose:'cheer',dur:4});
  else if(se==='threshing')speak('إجا الحصاد! القمح انكوّم عالبيدر، والهوا بيطيّر التبن.',{pose:'cheer',dur:4.5});
  else if(se==='wedding')speak('عرس القرية! آخر السنة كل الصف بيحتفل باللي بناه. يلا دبكة!',{pose:'cheer',dur:5});
  if(se==='harvest'&&!S.awnehDone)S.awneh=Math.max(S.awneh||0,260);if(se==='winter'){S.wellFull=0;S.wellFill=Math.min(S.wellFill||30,40)}save()};
const seasonUpdate=dt=>{const se=S.season||'';if(!se||scene!=='village')return;const k=RM?.08:LOW?.4:1;
  if(se==='winter'){for(let i=0;i<dt*320*k;i++)part({type:'rain',x:rnd(-40,vw+40),y:rnd(-60,-10),vx:-60,vy:rnd(620,780),life:1.6,sz:rnd(10,16)},WX);if(Math.random()<dt*6*k){const [x,y]=s2w(rnd(0,vw),rnd(vh*.2,vh*.85));RIP.length<60&&RIP.push({x,y,age:0,g:1})}}
  if(se==='spring')for(let i=0;i<dt*16*k;i++)part({type:'petal',x:rnd(-20,vw),y:rnd(-30,vh*.5),vx:rnd(10,40),vy:rnd(30,60),life:9,sz:rnd(6,10),rot:rnd(0,7),vr:rnd(-3,3),sw:rnd(0,7)},WX);
  if(se==='harvest'&&!S.awnehDone){S.awneh=Math.min(495,(S.awneh||0)+dt*1.5)}
  if(se==='winter'&&!S.wellFull)fillWell(dt*(S.inv.rain?1.6:.8));
  if(se==='threshing')for(let i=0;i<dt*40*k;i++)part({type:'chaff',x:rnd(-30,vw*.7),y:rnd(vh*.15,vh*.9),vx:rnd(60,140),vy:rnd(-20,15),life:rnd(1.5,3),sz:rnd(3,6),rot:rnd(0,7),vr:rnd(-5,5),sw:rnd(0,7)},WX);
  if(se==='wedding'){fwT-=dt;if(fwT<=0){fwT=rnd(1,2);const x=rnd(vw*.15,vw*.85),y=rnd(ST+190,vh*.42),C=['#ff4d6d','#7CFC8A','#fff4a8','#8ecbff'][R(0,3)];for(let i=0;i<(LOW?16:34);i++){const a=i/(LOW?16:34)*Math.PI*2,v=rnd(110,170);part({type:'fw',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:90,life:rnd(1,1.5),sz:rnd(2.2,3.6),col:C},WX)}tone(80,0,.35,'sine',.1);noise(0,.4,.12,300)}
    wedBeat-=dt;if(wedBeat<=0){wedBeat=.6;const b=Math.round(T/.6)%4;if(b===0||b===2)tone(92,0,.16,'sine',.13);else noise(0,.06,.07,2600,1,'highpass')}}
  if(se==='harvest')for(let i=0;i<dt*18*k;i++){const t=TREES[R(0,TREES.length-1)];part({type:'olive',x:t.cx+rnd(-t.rx,t.rx)*.7,y:t.cy+rnd(-t.ry*.6,t.ry*.4),vx:rnd(-10,10),vy:rnd(-20,0),g:260,life:2.2,sz:rnd(4.5,6.5),floor:t.ay+rnd(0,14),col:Math.random()<.5?'#4a3b5c':'#6b7a2a'})}};
const seasonTint=()=>{const se=S.season||'';if(!se||scene!=='village')return;ctx.save();
  if(se==='winter'){ctx.globalCompositeOperation='multiply';ctx.fillStyle='rgba(150,170,205,.8)';ctx.fillRect(0,0,vw,vh);ctx.globalCompositeOperation='source-over';const g=ctx.createLinearGradient(0,0,0,vh*.45);g.addColorStop(0,'rgba(70,80,100,.45)');g.addColorStop(1,'rgba(70,80,100,0)');ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh*.45)}
  else if(se==='harvest'){ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(255,150,40,.75)';ctx.fillRect(0,0,vw,vh)}
  else if(se==='spring'){ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(255,170,210,.6)';ctx.fillRect(0,0,vw,vh)}
  else if(se==='threshing'){ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(255,205,80,.7)';ctx.fillRect(0,0,vw,vh)}
  else if(se==='wedding'){ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(255,120,150,.35)';ctx.fillRect(0,0,vw,vh)}ctx.restore();drawParticles(WX)};
/* daily request (طلب اليوم) */
const WHO={shop:'أم خليل',olive_press:'أبو سالم',taboon:'الخالة سعاد',canal:'عمّو حسن',library:'الأستاذة ليلى',well:'جدّو',observatory:'الفلكي سامي',post_office:'ساعي البريد',school:'المديرة'};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const ensureReq=()=>{if(S.req&&S.req.day===today()&&S.lv[S.req.k]&&!S.broken[S.req.k]&&inStage(S.req.k)&&!B[S.req.k].sc)return S.req;if(scene!=='village')return null;const c=ACT().filter(k=>B[k].ch&&S.lv[k]&&!S.broken[k]);if(!c.length)return null;S.req={k:c[(new Date().getDate())%c.length],day:today(),done:0};save();return S.req};
let reqPop=0;
const drawRequest=y=>{if(scene!=='village'||!started)return;const q=ensureReq();if(!q)return;const w=Math.min(250,vw-20),x=vw-10-w,h=50,sc=pScale('req')*(1+reqPop*.1);
  ctx.save();ctx.translate(x+w/2,y+h/2);ctx.scale(sc,sc);ctx.translate(-w/2,-h/2);creamPill(0,0,w,h,14,q.done?'#4c8a2a':'#b8162e');
  const im=IM[sprName(q.k)];if(im){const ih=40,iw=ih*im.width/im.height;ctx.drawImage(im,w-iw-6,5,Math.min(iw,48),ih*Math.min(1,48/iw))}
  txt(q.done?'طلب اليوم: خلص!':'طلب اليوم',w-62,16,{size:12.5,col:q.done?'#2f7d3a':'#b8162e',align:'right'});
  txt(`${WHO[q.k]}: درس ${subOf(q.k).replace('رياضيات: ','')}`,w-62,35,{size:14,col:'#2b1d0e',align:'right'});
  if(!q.done){ctx.fillStyle='#e0a91c';rr(8,5,62,19,9.5);ctx.fill();txt(plus(10)+' بونص',39,15,{size:11.5,col:'#3d250d'})}else{ctx.strokeStyle='#4c8a2a';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(18,25);ctx.lineTo(26,33);ctx.lineTo(42,15);ctx.stroke()}
  ctx.restore();if(!q.done)ui({id:'req',x,y,w,h,fn:()=>{const b=B[q.k];camTo(b.x,b.y-80,cam.z,.5);setTimeout(()=>lesson(q.k,'earn'),QA?0:450)}})};
let running=true,perf={n:0,sum:0,done:false},playT=0,brk=false,fErrM='',fErrT=0;
const frame=now=>{if(!running)return;const raw=last?(now-last)/1000:.016,dt=Math.min(.05,raw);last=now;
  if(started&&!perf.done&&intro<=0&&!QA){perf.n++;perf.sum+=raw;if(perf.n>=150){perf.done=true;if(perf.sum/perf.n>.026&&!LOW){LOW=true;resize();toastMsg('شغّلت الوضع الخفيف عشان جوالك',2)}}}
  if(started&&!QA&&now-lastIn<120000){playT+=Math.min(raw,.25);if(playT>2400&&!brk){brk=true;toastMsg('صار إلك ٤٠ دقيقة باللعب. شو رأيك باستراحة صغيرة؟',4)}}
  /* عطل بإطار واحد ما بيجمّد اللعبة: بينسجل (مرة كل ٥ ثواني لنفس الرسالة) والإطار الجاي بيكمّل. */
  try{if(started){update(dt);if(intro>0){intro=Math.max(0,intro-dt/1.3)}}render()}catch(e){if(QA)throw e;const m=String(e&&e.message);if(m!==fErrM||now-fErrT>5000){fErrM=m;fErrT=now;errRec(m,'frame '+String((e&&e.stack)||'').split('\n')[1]?.trim().slice(0,80))}try{ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}catch(_){}}
  if(!QA)requestAnimationFrame(frame)};
addEventListener('pageshow',e=>{if(LIVE&&e.persisted){liveRefresh();liveWelcome()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){running=false;try{AC&&AC.suspend()}catch(e){}}else if(!running){running=true;last=0;try{AC&&!S.mute&&AC.resume()}catch(e){}if(!QA)requestAnimationFrame(frame)}});

/* ---------------- HTML sheets (lessons etc.) ---------------- */
let cur=null;
const sheet=(t,img,meta,story,acts)=>{$('sh-t').textContent=t;$('sh-img').src=img;$('sh-m').innerHTML=meta||'';$('sh-s').innerHTML=story||'';$('sh-b').innerHTML='';$('sh-f').innerHTML='';$('sh-f').className='fb';$('sh-a').innerHTML=acts||'';$('sheet').scrollTop=0;$('sheet').classList.add('open');$('veil').classList.add('open');SFX.open();setTimeout(()=>{try{$('close').focus({preventScroll:true})}catch(e){}},350)};
/* النصوص جوّا الورقة بتتحوّل كمان (أسئلة، تلميحات، أزرار)، مرّة لكل تغيير. */
const gxNode=root=>{if(!BOY())return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const v=gx(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v}};
try{new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')gxNode(m.target.parentNode||m.target);else m.addedNodes.forEach(x=>x.nodeType===3?gxNode(x.parentNode):x.nodeType===1&&gxNode(x))}}).observe($('sheet'),{subtree:true,childList:true,characterData:true})}catch(e){}
const closeSheet=(quiet)=>{if(!sheetOpen())return;if(Z.pose==='think')Z.poseT=0;$('sheet').classList.remove('open');$('veil').classList.remove('open');if(cur&&cur.timer)clearInterval(cur.timer);cur=null;if(!quiet)SFX.close()};
$('close').onclick=()=>closeSheet();$('veil').onclick=()=>closeSheet();
const ico=k=>`<img src="${IMGP('icon_'+k)}" alt="">`;
const costHtml=c=>`<div class="cost">${Object.entries(c).map(([k,v])=>`<span class="${S.res[k]<v?'no':''}">${ico(k)}${ar(v)}</span>`).join('')}</div>`;
const info=k=>{if(LIVE)return infoLive(k);const b=B[k],l=S.lv[k],cnd=condOf(k);sheet(b.n,IMGP(l?sprName(k):sp(k)+'_lv1'),`<div class="meta"><span class="pill">${l?'مستوى '+ar(l):'أرض فاضية'}</span><span class="pill">${subOf(k)}</span>${l&&b.ch?`<span class="pill">${['نظيف','عليه غبار','متشقّق','خربان'][cnd]}، آخر مراجعة قبل ${ar(ageOf(k))} يوم</span>`:''}${b.ch?`<span class="pill">بيعطي ${RES[b.res].n}</span>`:''}</div>`,
  B[k].sc&&!S.broken[k]?`بناية ${S.stage==='city'?'المدينة':'البلدة'}: دروسها للصفوف الأعلى، وبتعطي ${RES[b.res].n}.`:k==='guesthouse'?'هون بيجتمع تحالف الصف. كل ما تطوّريها بيكبر عدد المشاريع اللي بتقدروا تعملوها مع بعض.':S.broken[k]?'المبنى خرب لأنه درسه ما انراجع ٣ أسابيع. سؤال مراجعة واحد بيرجّعه.':cnd===2?'المبنى متشقّق لأنه درسه ما انراجع أسبوع. رمّميه بدرس مراجعة قبل ما يخرب.':cnd===1?'عليه غبار لأنه صار له ٣ أيام بدون مراجعة. سؤال صغير بيلمّعه.':l?`كل درس بتحلّيه هون بيعطيكِ ${ar(30)} ${RES[b.res].n}.`:`الأرض جاهزة. اجمعي الموارد وابني ${b.n}.`,
  `${l<3?`<p class="story" style="margin:0 0 6px">${l?'التطوير لمستوى '+ar(l+1):'البناء'} بيحتاج:</p>${costHtml(cost(k,l))}`:''}<button class="go" id="okb">تمام</button>`);$('okb').onclick=()=>closeSheet()};
const infoLive=k=>{const b=B[k],l=S.lv[k],v=VS.buildings[k]||{},r=VR.buildings[k],U=v.subj?VS.subjects[v.subj][v.unit]:null,u=grpOf(k),cnd=condOf(k);
  sheet(b.n,IMGP(l?sprName(k):sp(k)+'_lv1'),`<div class="meta"><span class="pill">${l?'مستوى '+ar(l):'أرض فاضية'}</span>${v.subj?`<span class="pill">${SJN[v.subj]}</span>`:''}${U?`<span class="pill">خطوات ${ar(U.m)} من ${ar(Math.min(U.n,VR.unlockCap))}</span>`:''}${v.stars?`<span class="pill">${ar(v.stars)} نجوم</span>`:''}</div>`,
  S.broken[k]?`المبنى خرب لأنه مراجعته متأخّرة ${ar(v.overdue)} يوم. «نراجع» بترجّعه.`:cnd===2?`متشقّق: المراجعة متأخّرة ${ar(v.overdue)} أيام.`:cnd===1?`عليه غبار: المراجعة متأخّرة ${ar(v.overdue)} أيام.`
   :!v.subj?'هون بيجتمع الصف. بيكبر مع كل خطوة بكل المواد.':`${b.n} بيكبر من ${SJN[v.subj]}: «${u.title}». كل جواب صح بالتمرين بيعطي ${resN(v.res)}${GAME?'':'، وكل درس متقن كمان'}.`,
  `${l<VR.cost.length?`<p class="story" style="margin:0 0 6px">${l?'التطوير لمستوى '+ar(l+1):'البناء'} بيحتاج ${ar(VR.cost[l])} ${resN(v.res)}، و${v.open?'هو مفتوح هلأ.':needText(k,l+1)}</p>`:''}<button class="go" id="okb">تمام</button>`);$('okb').onclick=()=>closeSheet()};
const keypad=max=>{let v='';const el=document.createElement('div');el.innerHTML=`<div class="disp">؟</div><div class="keys">${[1,2,3,4,5,6,7,8,9,0].map(n=>`<button data-k="${n}">${ar(n)}</button>`).join('')}</div><div class="keys" style="grid-template-columns:1fr;margin-top:6px"><button class="del" data-k="d">امسح رقم</button></div>`;
  el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(k==='d')v=v.slice(0,-1);else if(v.length<max)v+=k;el.querySelector('.disp').textContent=v?ar(v):'؟';tone(600,0,.05,'triangle',.06)});return {el,val:()=>+v||0,clear:()=>{v='';el.querySelector('.disp').textContent='؟'}}};
const MCQ={
arabic:[['ما جمع كلمة «كتاب»؟',['كُتُب','كاتِب','مَكتَب']],['أيّ كلمة فيها «ال» شمسية؟',['الشَّمس','القَمَر','البَيت']],['ما ضدّ كلمة «طويل»؟',['قصير','كبير','بعيد']],['اختاري الكلمة المكتوبة صح:',['مدرسة','مدرسه','مدراسة']]],
english:[['Which word means «زيتون»?',['olive','apple','orange']],['Which word means «بير»?',['well','wall','bell']],['What color is the sky?',['blue','red','green']],['How many legs does a cat have?',['four','two','six']]],
science:[['المي بتغلي عند كم درجة؟',['١٠٠ درجة','٥٠ درجة','٠ درجة']],['المي لما تتجمّد بتصير…',['ثلج','بخار','رمل']],['شو بيحتاج النبات ليعيش؟',['مي وضوء وهوا','حجارة بس','عتمة']],['الشمس بتطلع من…',['الشرق','الغرب','الشمال']]]};
const C={
pv:{gen:r=>({n:S.stage==='hakoura'?(r?R(11,99):45):r?R(1,9)*1000+R(0,9)*100+R(0,9)*10+R(1,9):2345}),story:p=>`الطابون بيخبز <b>${ar(p.n)}</b> رغيف بالشهر. ابني العدد بالقطع.`,
  mount(box,p){const d=[0,0,0,0],L=['آلاف','مئات','عشرات','آحاد'],K=['k1000','k100','k10','k1'];box.innerHTML=`<div class="pv">${L.map((l,i)=>`<div class="col"><b>${l}</b><div class="bl ${K[i]}" id="bl${i}"></div><button class="pb" data-i="${i}" data-s="1" aria-label="زد ${l}">+</button><div class="d" id="d${i}">٠</div><button class="pb" data-i="${i}" data-s="-1" aria-label="أنقص ${l}">−</button></div>`).join('')}</div><p class="big" id="pvn">٠</p>`;
  const up=()=>{d.forEach((x,i)=>{box.querySelector('#d'+i).textContent=ar(x);box.querySelector('#bl'+i).innerHTML='<i></i>'.repeat(x)});box.querySelector('#pvn').textContent=ar(d[0]*1000+d[1]*100+d[2]*10+d[3])};
  box.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;d[i]=Math.max(0,Math.min(9,d[i]+ +b.dataset.s));up();tone(400+i*120,0,.1,'triangle',.07)});this.v=()=>d.slice();up()},
  ok(p){const t=String(p.n).padStart(4,'0').split('').map(Number);return this.v().every((x,i)=>x===t[i])},
  hint(p){const t=String(p.n).padStart(4,'0').split('').map(Number),v=this.v(),L=['الآلاف','المئات','العشرات','الآحاد'],i=v.findIndex((x,i)=>x!==t[i]);return `شوفي خانة ${L[i]}: العدد ${ar(p.n)} فيه ${ar(t[i])}، وإنتِ حاطّة ${ar(v[i])}.`}},
frac:{gen:r=>{if(S.stage==='hakoura'){const n=[2,4][R(0,1)];return{n,k:n/2}}if(!r)return {n:4,k:3};const n=[4,8][R(0,1)];let k=R(1,n-1);if(n===8&&k===4)k=3;return {n,k}},story:p=>`الحقل مقسوم <b>${ar(p.n)}</b> أقسام متساوية. اسقي ${frac(p.k,p.n)} الحقل بالضبط.`,
  mount(box,p){const w=Array(p.n).fill(0);box.innerHTML=`<div class="field" style="grid-template-columns:repeat(${p.n},minmax(0,1fr))">${w.map((_,i)=>`<button data-i="${i}" aria-label="قسم ${i+1}" aria-pressed="false"></button>`).join('')}</div><p class="big" id="fc" style="font-size:22px">سقيتِ ${ar(0)} من ${ar(p.n)}</p>`;
  box.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;w[i]^=1;b.classList.toggle('w',!!w[i]);b.setAttribute('aria-pressed',!!w[i]);tone(w[i]?660:440,0,.08,'sine',.08);box.querySelector('#fc').textContent=`سقيتِ ${ar(w.filter(Boolean).length)} من ${ar(p.n)}`});this.v=()=>w.filter(Boolean).length},
  ok(p){return this.v()===p.k},hint(p){const c=this.v();return c>p.k?`طافت المي! سقيتِ ${frac(c,p.n)}، وبدنا ${frac(p.k,p.n)}.`:`المي ما وصلت. سقيتِ ${frac(c,p.n)}. الرقم الفوق بيقول كم قسم: ${ar(p.k)}.`}},
mul:{gen:r=>r?{a:R(3,9),b:R(3,9)}:{a:7,b:6},story:p=>`عنّا <b>${ar(p.a)}</b> سلال، بكل سلة <b>${ar(p.b)}</b> كيلو زيتون. كم كيلو رح نعصر؟`,
  mount(box,p){box.innerHTML=`<div class="baskets">${Array.from({length:p.a},(_,i)=>`<div class="bk"><em>${ar((i+1)*p.b)}</em>${'<i></i>'.repeat(p.b)}</div>`).join('')}</div>`;this.k=keypad(3);box.appendChild(this.k.el)},
  ok(p){return this.k.val()===p.a*p.b},hint(p,box,n){if(n>=2){box.querySelectorAll('.bk').forEach((b,i)=>setTimeout(()=>b.classList.add('hl'),i*400));return 'تعالي نعدّ مع بعض بالسلال: شوفي الأرقام فوق كل سلة.'}return `جرّبي تعدّي ${ar(p.b)}، ${ar(p.b*2)}، ${ar(p.b*3)}… سلة سلة لحد السلة رقم ${ar(p.a)}.`}},
sub:{gen:r=>{if(!r)return {a:503,b:278};const H=R(3,9),o=R(0,6);return {a:H*100+o,b:R(1,H-1)*100+R(1,9)*10+R(o+1,9)}},story:p=>`بالدكان <b>${ar(p.a)}</b> كيلو طحين. انباع <b>${ar(p.b)}</b>. كم ضل؟`,
  mount(box,p){const a=String(p.a).split(''),b=String(p.b).split(''),bor=[+a[0]-1,9,+a[2]+10];box.innerHTML=`<div class="sub" id="sub"><div class="bor">${bor.map(x=>`<span>${ar(x)}</span>`).join('')}</div><div class="row a">${a.map(x=>`<span class="x">${ar(x)}</span>`).join('')}</div><div class="row"><span>−</span>${b.map(x=>`<span>${ar(x)}</span>`).join('')}</div><div class="ln"></div></div>`;this.k=keypad(3);box.appendChild(this.k.el)},
  ok(p){return this.k.val()===p.a-p.b},hint(p,box){box.querySelector('#sub').classList.add('showb');const o=p.a%10,ob=p.b%10;return `ابدئي من الآحاد: ${ar(o)} أصغر من ${ar(ob)}، والعشرات صفر. نستلف من المئات: المئات ${ar(Math.floor(p.a/100)-1)}، والعشرات ${ar(9)}، والآحاد ${ar(o+10)}.`}},
clock:{gen:r=>r?{h:R(1,12),m:R(1,11)*5}:{h:3,m:45},story:p=>`جرس المدرسة بيدق الساعة <b dir="ltr">${ar(p.h)}:${ar(String(p.m).padStart(2,'0'))}</b>. اضبطي الساعة.`,
  mount(box,p){let h=12,m=0,mt=0,ht=0;box.innerHTML=`<div class="clockw"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="#fff6e2" stroke="#8a5a2b" stroke-width="8"/>${Array.from({length:12},(_,i)=>{const a=(i+1)*Math.PI/6;return `<text x="${100+72*Math.sin(a)}" y="${100-72*Math.cos(a)+7}" text-anchor="middle" font-size="20" font-weight="800" fill="#2b1d0e">${ar(i+1)}</text>`}).join('')}<g class="hand" id="hh"><path d="M100 100V54" stroke="#2b1d0e" stroke-width="9" stroke-linecap="round"/></g><g class="hand" id="mh"><path d="M100 100V26" stroke="#b8162e" stroke-width="5" stroke-linecap="round"/></g><circle cx="100" cy="100" r="7" fill="#2b1d0e"/></svg><div class="cbtns"><button data-h="-1">ساعة −</button><button data-h="1">ساعة +</button><button data-m="-5">دقائق −٥</button><button data-m="5">دقائق +٥</button></div></div><p class="big" id="ct" style="font-size:28px"></p>`;
  const up=()=>{box.querySelector('#mh').style.transform=`rotate(${mt}deg)`;box.querySelector('#hh').style.transform=`rotate(${ht}deg)`;box.querySelector('#ct').textContent=`${ar(h)}:${ar(String(m).padStart(2,'0'))}`};
  box.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{const s=+b.dataset.h;h=((h-1+s+12)%12)+1;ht+=s*30;up();SFX.tick()});
  box.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const s=+b.dataset.m,nm=m+s;mt+=s*6;ht+=s*.5;if(nm>=60)h=h%12+1;else if(nm<0)h=((h-2+12)%12)+1;m=(nm+60)%60;up();SFX.tick()});this.v=()=>[h,m];up()},
  ok(p){const [h,m]=this.v();return h===p.h&&m===p.m},hint(p){const [h,m]=this.v();return m!==p.m?`العقرب الأحمر للدقائق: كل رقم = ${ar(5)} دقائق. ${ar(p.m)} يعني رقم ${ar(p.m/5)}.`:`الدقائق مزبوطة! العقرب القصير لازم يكون عند ${ar(p.h)}.`}}};
Object.assign(MCQ,{
arabic2:[['في جملة «قرأَ الولدُ الكتابَ»، مين الفاعل؟',['الولدُ','الكتابَ','قرأَ']],['أيّ كلمة فعل ماضٍ؟',['كَتَبَ','يكتبُ','اكتبْ']],['ما مفرد «أشجار»؟',['شجرة','شجرات','شجور']],['ما جمع «مدينة»؟',['مُدُن','مدينون','مدنة']]],
science2:[['أيّ عضو بيضخّ الدم بالجسم؟',['القلب','الرئة','المعدة']],['النبات بيصنع غذاءه بعملية اسمها…',['البناء الضوئي','التبخّر','الهضم']],['أيّ حالة للمادة إلها شكل ثابت؟',['الصلبة','السائلة','الغازية']],['شو بيحمي الجسم من الجراثيم؟',['جهاز المناعة','الشعر','الأظافر']]],
english2:[['Choose the past of «go»:',['went','goed','going']],['A ship stops at the …',['port','park','pool']],['«I ___ a student.»',['am','is','are']],['Which one is a fruit?',['orange','table','river']]]});
const kpC=(gen,story,ans,hint,extra)=>({gen,story,mount(box,p){box.innerHTML=extra?extra(p):'';this.k=keypad(4);box.appendChild(this.k.el)},ok(p){return this.k.val()===ans(p)},hint});
Object.assign(C,{
add:kpC(r=>r?{a:R(2,9),b:R(2,9)}:{a:7,b:5},p=>`قطفنا <b>${ar(p.a)}</b> زيتونات عن الشجرة الأولى، و<b>${ar(p.b)}</b> عن الثانية. كم زيتونة صار معنا؟`,p=>p.a+p.b,p=>`عدّي الزيتونات وحدة وحدة: ابدئي من ${ar(p.a)} وكمّلي ${ar(p.b)} كمان.`,p=>`<div class="olv">${'<i></i>'.repeat(p.a)}<b>+</b>${'<i class="d"></i>'.repeat(p.b)}</div>`),
pct:kpC(r=>{const L=[[80,25],[150,20],[120,25],[200,10],[60,50],[250,20],[40,25],[90,10]],q=r?L[R(0,L.length-1)]:L[0];return{pr:q[0],pc:q[1]}},p=>`بالسوق جاكيت سعره <b>${ar(p.pr)}</b> شيكل، وعليه خصم <b>${ar(p.pc)}٪</b>. كم شيكل الخصم؟`,p=>p.pr*p.pc/100,p=>`${ar(p.pc)}٪ يعني ${ar(p.pc)} من كل ${ar(100)}. اقسمي ${ar(p.pr)} على ${ar(100)} واضربي الناتج بـ${ar(p.pc)}.`),
area:kpC(r=>r?{a:R(3,12),b:R(2,9)}:{a:6,b:4},p=>`النجّار بدّه يغطّي أرضية طولها <b>${ar(p.a)}</b> متر وعرضها <b>${ar(p.b)}</b> متر بالخشب. كم متر مربع بدّه؟`,p=>p.a*p.b,()=>'المساحة = الطول × العرض.',p=>`<div class="agrid" style="grid-template-columns:repeat(${p.a},1fr)">${'<i></i>'.repeat(p.a*p.b)}</div>`),
eq:kpC(r=>r?{x:R(3,15),b:R(2,20)}:{x:9,b:7},p=>`بالبلدية خزانة فيها <b>س</b> ملف. زدنا <b>${ar(p.b)}</b> ملف، فصار المجموع <b>${ar(p.x+p.b)}</b>. شو قيمة س؟<span class="eqn">س + ${ar(p.b)} = ${ar(p.x+p.b)}</span>`,p=>p.x,p=>`اطرحي ${ar(p.b)} من الطرفين: س = ${ar(p.x+p.b)} − ${ar(p.b)}.`),
spd:kpC(r=>{const v=[40,50,60,80][R(0,3)],t=[2,3,4][R(0,2)];return r?{v,t}:{v:60,t:3}},p=>`باص المحطة بيمشي <b>${ar(p.v)}</b> كيلومتر بالساعة، والطريق بياخذ <b>${ar(p.t)}</b> ساعات. كم كيلومتر طول الطريق؟`,p=>p.v*p.t,()=>'المسافة = السرعة × الزمن.')});
['arabic','english','science','arabic2','science2','english2'].forEach(t=>C[t]={gen:()=>{const q=MCQ[t][R(0,MCQ[t].length-1)];return {q:q[0],a:q[1][0],o:shuffle(q[1].slice())}},story:p=>`<b ${/^english/.test(t)?'dir="ltr" style="display:block;text-align:left"':''}>${p.q}</b>`,
  mount(box,p){let s=null;box.innerHTML=`<div class="mcq" ${/^english/.test(t)?'dir="ltr"':''}>${p.o.map((o,i)=>`<button data-i="${i}">${o}</button>`).join('')}</div>`;box.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{box.querySelectorAll('button').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');s=p.o[+b.dataset.i];SFX.tick()});this.v=()=>s},
  ok(p){return this.v()===p.a},hint(){return this.v()?'مش هاي. فكّري مرة ثانية وجرّبي.':'اختاري جواب أول.'}});

const lesson=(k,mode)=>{const b=B[k],c=C[typeOf(k)],rev=mode!=='earn',p=c.gen(rev||Math.random()<.5);cur={k,c,p,n:0,mode,t0:Date.now()};const TT={repair:'تصليح ',clean:'تنظيف ',mend:'ترميم '};
  sheet(mode==='help'?'ساعدي قرية سلمى':(TT[mode]||'')+b.n,IMGP(mode==='help'?'well_ruined':sprName(k)),`<div class="meta"><span class="pill">${subOf(k)}</span><span class="pill">${mode==='help'?'٢٠ مي لسلمى':mode==='repair'?'بيرجّع المبنى يشتغل':mode==='clean'||mode==='mend'?'مراجعة، '+plus(15)+' '+RES[b.res].n:plus(30+invBonus(k))+' '+RES[b.res].n}</span></div>`,c.story(p),'<button class="go" id="check">تحقّقي</button>');
  c.mount($('sh-b'),p);$('check').onclick=check;setPose('think',99)};
const check=()=>{if(!cur)return;const {k,c,p,mode}=cur,f=$('sh-f');
  if(c.ok(p)){logQ(typeOf(k),cur.n,mode,Date.now()-(cur.t0||Date.now()));if(tut&&tut.step===1)setTimeout(tutNext,QA?0:1500);f.className='fb good';SFX.right();buzz(15);const msg=mode==='earn'?`صح! ${plus(30+invBonus(k))} ${RES[B[k].res].n}`:mode==='repair'?'صح! يلا نصلّحه':mode==='clean'?'صح! يلا ننظّفه':mode==='mend'?'صح! يلا نرمّمه':'صح! المي رايحة لسلمى';f.innerHTML=`<img src="${IMGP('zaytoun_cheer')}" alt="">${msg}`;$('check').disabled=true;
    setTimeout(()=>{closeSheet(true);setTimeout(()=>{
      if(mode==='clean'){S.care[k]=S.day;S.res[B[k].res]+=15;save();cleanFx(k)}
      else if(mode==='mend'){S.care[k]=S.day;save();const s=BS[k];s.state='build';s.st=0;s.dur=RM?.4:1.1;s.next='mend';busy=1;const b=B[k];camTo(b.x,b.y-80,cam.z,.5)}
      else if(mode==='earn'){const rq=S.req&&!S.req.done&&S.req.k===k&&S.req.day===today()&&scene==='village';const bon=invBonus(k),amt=(rq?40:30)+bon;S.res[B[k].res]+=amt;S.care[k]=S.day;S.earns=(S.earns||0)+1;
        if(bon)setTimeout(()=>toastMsg(`${plus(bon)} من ${S.inv.windmill&&B[k].res==='stone'?'الطاحونة':'الساعة الشمسية'}`,1.8),QA?0:1400);
        if(S.season==='harvest'&&!B[k].sc){awnehAdd(25);setTimeout(()=>toastMsg(`${plus(25)} كيلو لعونة الصف`,1.8),QA?0:2200)}
        if(S.season==='winter'&&B[k].res==='water')fillWell(20);
        if(S.earns%3===0&&scene==='village')setTimeout(startCart,QA?0:2600);if(rq){S.req.done=1;reqPop=1;setTimeout(()=>toastMsg(`خلّصتِ طلب ${WHO[k]}! ${plus(10)} بونص`,2.6),QA?0:900)}save();earnFx(k,amt,B[k].res);setPose('cheer',2.5);Z.jump=1;speak(`برافو ليان! ربحتِ ${ar(amt)} ${RES[B[k].res].n}. كمّلي ولا ارجعي طوّري مبنى.`,{dur:4})}
      else if(mode==='repair'){const s=BS[k];s.state='build';s.st=0;s.dur=RM?.5:1.4;s.next='repair';busy=1;const b=B[k];camTo(b.x,b.y-80,cam.z,.5)}
      else{caravan={a:VIL[0],b:VIL[4],t:0,d:RM?.3:2.2,done:()=>{S.helped=1;S.res.stamp+=5;save();sparkles(VIL[4].x,VIL[4].y-60,20,200);SFX.build();toastMsg('وصلت المي لقرية سلمى! ربحتِ ٥ طوابع');pend.stamp+=5;const [sx,sy]=w2s(VIL[4].x,VIL[4].y-60);flyIcons(5,'icon_stamp',[sx,sy],()=>chipPos('stamp'),5,ff=>{pend.stamp-=ff.v;chipPop.stamp=1;SFX.coin(ff.i)})}};camTo(800,380,zMin(),1)}
    },QA?0:380)},QA?0:850)}
  else{cur.n++;SFX.wrong();buzz([12,40,12]);f.className='fb bad';f.innerHTML=`<img src="${IMGP('zaytoun_think')}" alt=""><span>${c.hint(p,$('sh-b'),cur.n)}</span>`;const s=$('sheet');s.classList.remove('shake');void s.offsetWidth;s.classList.add('shake')}};
const cleanFx=k=>{const b=B[k],[w,h]=bSize(k);for(let i=0;i<14;i++)part({type:'puff',x:b.x+rnd(-w*.4,w*.4),y:b.y-rnd(10,h*.8),vx:rnd(-30,30),vy:rnd(-40,-10),life:rnd(.6,1.1),sz:rnd(20,36)});sparkles(b.x,b.y-h*.6,22,260);bounceB(k,.2);SFX.build();floatTxt(b.x,b.y-h-34,'لمع!');earnFx(k,15,B[k].res);setPose('cheer',2.5);Z.jump=1;speak(`${b.n} رجع يلمع! المراجعة بتخلّي المباني نظيفة.`,{dur:3.5})};
const quickLesson=()=>{const A=ACT();const br=A.find(k=>S.broken[k])||A.find(k=>B[k].ch&&condOf(k)===2);if(br){const b=B[br];camTo(b.x,b.y-80,cam.z,.5);return openMenu(br)}const c=A.filter(k=>S.lv[k]&&B[k].ch&&!S.broken[k]);if(!c.length)return;const k=c[R(0,c.length-1)];const b=B[k];camTo(b.x,b.y-80,cam.z,.5);setTimeout(()=>lesson(k,'earn'),QA?0:420)};
const helpSalma=()=>giftSheet();
const duel=()=>{const qs=duelQs(),om=omarRec();let i=0,score=0,done=0,t0=Date.now();const mine=[];
  sheet('مبارزة مع قرية عمر',IMGP('icon_star'),'<div class="duel"><span id="me">ليان: ٠</span><span>عمر لعب امبارح</span></div><p class="note" style="margin:0 0 8px">نفس الأسئلة الخمسة اللي حلّها عمر. نتيجته بتبيّن لما تخلّصي.</p>','','<button class="go" id="nx">جاوبي</button>');
  const k=keypad(2);$('sh-b').appendChild(k.el);
  const q=()=>{$('sh-s').innerHTML=`<b style="font-size:36px;direction:ltr;display:block;text-align:center">${ar(qs[i][0])} × ${ar(qs[i][1])}</b><p class="note" style="text-align:center;margin:0">سؤال ${ar(i+1)} من ${ar(5)}</p>`;k.clear();t0=Date.now()};
  const end=()=>{if(done)return;done=1;const os=om.filter((o,j)=>o.ans===qs[j][0]*qs[j][1]).length,mt=mine.reduce((a,m)=>a+m.t,0),ot=om.reduce((a,o)=>a+o.t,0),win=score>os||(score===os&&mt<ot),got=win?30:15;
    S.duels++;S.race+=score;S.duelLog={wk:wk(),me:score,op:os};save();addFeed('me',`ليان لعبت مبارزة مع عمر: ${ar(score)} مقابل ${ar(os)}`);
    $('sh-m').innerHTML='';$('sh-s').innerHTML=`<b>${win?'ربحتِ المبارزة!':score===os?'تعادل، بس عمر كان أسرع.':'عمر ربح هالمرة.'}</b> إنتِ ${ar(score)} من ${ar(5)}، وعمر ${ar(os)} من ${ar(5)}.`;
    $('sh-b').innerHTML=`<table class="cmp"><tr><th>السؤال</th><th>ليان</th><th>عمر</th></tr>${qs.map(([a,b],j)=>{const c=a*b,m=mine[j],o=om[j],cell=(v,t)=>`<span class="${v===c?'y':'n'}">${v===c?'✓':'✗'} ${ar(v)}</span> <small>${ar(t)} ث</small>`;return `<tr><td dir="ltr">${ar(a)} × ${ar(b)}</td><td>${m?cell(m.ans,m.t):'؟'}</td><td>${cell(o.ans,o.t)}</td></tr>`}).join('')}</table><p class="note">المبارزة ما بتحتاج تكونوا أونلاين سوا: كل واحد بيحلّ نفس الأسئلة على وقته، والاثنين بياخذوا حجار.</p>`;
    $('sh-img').src=IMGP(win?'zaytoun_cheer':'zaytoun_think');$('sh-a').innerHTML=`<button class="go" id="dn">خذي ${ar(got)} حجر</button>`;
    $('dn').onclick=()=>{closeSheet(true);S.res.stone+=got;save();pend.stone+=got;const v=VIL[1];const [sx,sy]=w2s(v.x,v.y-60);flyIcons(6,'icon_stone',[sx,sy],()=>chipPos('stone'),got,ff=>{pend.stone-=ff.v;chipPop.stone=1;SFX.coin(ff.i)});if(win)showReward(null,'ربحتِ المبارزة!',`ربحتِ ${ar(got)} حجر، وزاد رصيد صفّك.`)};win?SFX.fanfare():tone(330,0,.4)};
  $('nx').onclick=()=>{const v=k.val(),c=qs[i][0]*qs[i][1];mine.push({ans:v,t:Math.max(1,Math.round((Date.now()-t0)/1000))});if(v===c){score++;SFX.right()}else SFX.wrong();$('me').textContent='ليان: '+ar(score);i++;if(i>=5)end();else q()};
  q();cur={timer:null}};
const FEED=[['omar','عمر طوّر معصرة الزيتون لمستوى ٢'],['huda','هدى خلّصت ٥ دروس عربي اليوم'],['rami','رامي ساعد قرية يوسف تصلّح الدكان'],['nour','نور بنت المرصد بقريتها']];
const feedSheet=()=>{const extra=S.feed||[];const a=S.race,b=118;
  sheet('أخبار التحالف',IMGP('guesthouse_lv3'),'<div class="meta"><span class="pill">تحالف الزيتونة</span><span class="pill">الصف الثالث «ب»، ٧ قرى</span></div>','المعلّم بيدير التحالف، والأهل بيشوفوا كل النشاط.',
  `<ul class="list" id="feed">${[...extra,...FEED].map(([v,t])=>`<li><span class="dot" style="background:${VIL.find(x=>x.id===v).c}"></span><b>${t}</b>${v==='me'?'':`<span class="rx">${['شكرًا','برافو','يلا نكمل'].map(r=>`<button data-r="${v}|${r}" class="${S.rx[v+'|'+r]?'on':''}">${r}</button>`).join('')}</span>`}</li>`).join('')}</ul><p class="note">الردود إشارات جاهزة بس، ما في كتابة حرّة.</p>
  <h3 class="sec">سباق الصفوف هالأسبوع</h3><div class="vs"><div><span>٣ «ب»</span><div class="bar"><span style="width:${Math.min(100,a/1.6)}%"></span></div><span>${ar(a)}</span></div><div><span>٣ «أ»</span><div class="bar red"><span style="width:${b/1.6}%"></span></div><span>${ar(b)}</span></div></div>
  <h3 class="sec">أمان الأطفال</h3><ul class="list"><li>التحالف بيعمله المعلّم أو الأهل، والطفل ما بيقدر يدخل تحالف غريب.</li><li>ما في دردشة مفتوحة، بس إشارات جاهزة.</li><li>ما في خسارة: المبارزة بتعطي الطرفين، وما حدا بيهاجم قرية حدا.</li><li>ما في شراء ولا إعلانات، وكل مورد بييجي من درس.</li></ul>`);
  $('feed').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{S.rx[b.dataset.r]=!S.rx[b.dataset.r];save();b.classList.toggle('on');SFX.coin(3)})};
const howLive=()=>{const P=VR.earn.practice,hk=VS.stage==='hakoura';sheet('كيف بتشتغل',IMGP('zaytoun_mascot'),'',`${hk?'حاكورتك':'قريتك'} بتكبر من ${GAME?'التمرين جوا اللعبة':'دروس بستان الحقيقية ومن التمرين هون'}، للصف ${ar(window.BUSTAN_LIVE.grade)}.`,
  `<div class="steps"><div><img src="${IMGP('icon_stone')}" alt=""><b>موارد</b>حجر من الرياضيات، ومي من ${hk?'التربية الحياتية':'العلوم'}${hk?'':'، وزيتون من العربي، وطوابع من الإنجليزي'}. كل جواب صح من أول مرة ${ar(P.first)}، وبعد محاولة ${ar(P.later)}، لحد ${ar(P.daily)} لكل مادة باليوم${GAME?'':`، وكل درس متقن ${ar(VR.earn.lesson)}`}.</div><div><img src="${IMGP('school_lv3')}" alt=""><b>بناء</b>كل مبنى إله مادة ووحدات من الكتاب، وبينفتح كل ما تتقدّمي فيها: كل ${ar(P.step)} أجوبة صح من أول مرة خطوة.</div>${!GAME&&VG.subjects.math.family==='g3'?`<div><img src="${IMGP('well_ruined')}" alt=""><b>تذكّر</b>المراجعة اللي بتتأخّر بتبيّن على المبنى: غبار، بعدين شقوق، بعدين خراب. «نراجع» بترجّعه نظيف.</div>`:''}<div><img src="${IMGP('icon_star')}" alt=""><b>للأهل</b>زر «للأهل» بيفتح تقرير التعلّم، ويوصلهم ملخّص كل أسبوع.</div></div>
  <p class="note">الموارد بتنحسب من تقدّمك المحفوظ، وما في إشي بيشتريها. الأهل بيشوفوا نفس الأرقام.</p><button class="go" id="okb">يلا نلعب</button>`);$('okb').onclick=()=>closeSheet()};
const a11yBind=()=>{const a=$('sh-a');if(!a||a.querySelector('.a11y'))return;const d=document.createElement('div');d.className='a11y';
  d.innerHTML=`<button type="button" id="a-big" aria-pressed="${!!A11Y.big}">خط أكبر</button><button type="button" id="a-calm" aria-pressed="${!!A11Y.calm}">حركة أقل</button>`;a.prepend(d);
  const sv=()=>{try{localStorage.setItem('qaryati_a11y',JSON.stringify(A11Y))}catch(e){}};
  $('a-big').onclick=e=>{A11Y.big=!A11Y.big;document.documentElement.classList.toggle('qbig',A11Y.big);e.currentTarget.setAttribute('aria-pressed',A11Y.big);SFX.ui();sv()};
  $('a-calm').onclick=e=>{A11Y.calm=!A11Y.calm;RM=A11Y.calm||(matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);e.currentTarget.setAttribute('aria-pressed',A11Y.calm);SFX.ui();sv()}};
const howSheet=()=>{howSheet0();a11yBind();const a=$('sh-a');if(a&&!a.querySelector('#bdg')){const b=document.createElement('button');b.className='go';b.id='bdg';b.textContent='أوسمتي';b.onclick=()=>{SFX.ui();badgeSheet()};a.querySelector('.a11y').after(b)}errBind()};
const errBind=()=>{const a=$('sh-a'),L=errList();if(!a||!L.length||a.querySelector('.errs'))return;const n=L.reduce((t,x)=>t+(x.c||1),0),d=document.createElement('p');d.className='errs';
  d.innerHTML=`انسجل ${ar(n)} ${n===1?'عطل':'أعطال'} بهالجهاز. <button type="button">نسخ التفاصيل</button>`;a.append(d);
  d.querySelector('button').onclick=e=>{const t=JSON.stringify({ua:navigator.userAgent,w:innerWidth,h:innerHeight,low:LOW,errs:L});const btn=e.currentTarget,okf=()=>{btn.textContent='انتسخ'};SFX.ui();
    try{navigator.clipboard.writeText(t).then(okf,()=>{prompt('',t)})}catch(_){prompt('',t)}}};
const howSheet0=()=>LIVE?howLive():sheet('كيف بتشتغل',IMGP('zaytoun_mascot'),'','نموذج تجريبي: ليان وقرى الجيران أمثلة، والتقدّم محفوظ على هالجهاز بس.',
  `<div class="steps"><div><img src="${IMGP('icon_star')}" alt=""><b>درس</b>كل درس أو تحدّي بيعطي مورد مادته.</div><div><img src="${IMGP('icon_stone')}" alt=""><b>مورد</b>الرياضيات حجر، العلوم مي، العربي زيتون، الإنجليزي طوابع.</div><div><img src="${IMGP('school_lv3')}" alt=""><b>بناء</b>بالموارد بيبني ويطوّر المباني لحد المستوى ٣.</div><div><img src="${IMGP('well_ruined')}" alt=""><b>تذكّر</b>المبنى اللي درسه ما انراجع بيخرب، وبيتصلّح بسؤال مراجعة.</div><div><img src="${IMGP('guesthouse_lv1')}" alt=""><b>تحالف</b>قرى الصف بتبني جسر مع بعض وبتتبارز وبتساعد بعض.</div></div>
  <details><summary>كيف بنربطها بخادم بستان</summary><ul class="list"><li>الموارد بتنحسب من التقدّم المحفوظ أصلًا لكل طالب، فما في طريقة للغش فيها.</li><li>التحالف هو الصف الموجود بلوحة المدرسة، أو مجموعة بيعملها الأهل للإخوة. جدول عضوية بس.</li><li>المشروع الأسبوعي والمبارزات والمساعدة بيتسجّلوا بجدول أحداث صغير، والخادم بيتحقّق من كل إجابة.</li><li>المبارزة ما بتحتاج اتصال حي: كل طالب بيحلّ نفس الأسئلة على وقته.</li></ul></details>
  <button class="go" id="okb">يلا نلعب</button><button class="go red" id="rst">ابدئي القرية من جديد</button>`)||($('okb').onclick=()=>closeSheet(),$('rst').onclick=()=>{S=fresh();S.seen=1;save();RK.forEach(r=>shown[r]=S.res[r]);shownLv=totalLv();closeSheet();toastMsg('قرية جديدة!')});

/* ================= v6: stages, decay, inventions, stories, seasons, alliance ================= */
/* --- stages --- */
const STG={hakoura:{n:'حاكورة',g:'الصف الأول والثاني',img:'canal_lv1',d:'أربع أراضي حوالين النبعة: جمع وكسور سهلة وعدّ.'},village:{n:'قرية',g:'الصف الثالث والرابع',img:'well_lv3',d:'عشر مباني لكل المواد، وتحالف مع الصف.'},town:{n:'بلدة',g:'الصف الخامس والسادس',img:'shop_lv3',d:'القرية بتصير حيّ من البلدة: سوق وورشة وعيادة ومختبر ومكتبة.'},city:{n:'مدينة',g:'الصف السابع والثامن',img:'school_lv3',d:'بلدية ومحطة باص وميناء، ودروس المعادلات والسرعة.'}};
const STO=['hakoura','village','town','city'];
const stageSheet=()=>{sheet('قريتي بتكبر معك',IMGP(STG[S.stage].img),`<div class="meta"><span class="pill">هلأ: ${STG[S.stage].n}، ${STG[S.stage].g}</span></div>`,'كل صفّين القرية بتكبر خطوة، والمباني القديمة بتضل حيّ من الجديدة. بهالنموذج فيكِ تجرّبي كل المراحل.',
  `<ul class="list stg">${STO.map(s=>`<li class="${s===S.stage?'on':''}"><img src="${IMGP(STG[s].img)}" alt=""><div><b>${STG[s].n}</b><span>${STG[s].g}</span><small>${STG[s].d}</small></div><button data-s="${s}" ${s===S.stage?'disabled':''}>${s===S.stage?'هون إنتِ':'روحي'}</button></li>`).join('')}</ul>`);
  $('sh-a').querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{closeSheet(true);setStage(b.dataset.s)})};
const setStage=s=>{const old=S.stage;if(s===old)return;S.stage=s;S.req=null;save();closeMenu();const up=STO.indexOf(s)>STO.indexOf(old);
  if(s==='town'||s==='city'){if(scene!=='town')goScene('town');if(up)setTimeout(()=>showReward(null,s==='city'?'صارت مدينة!':'صارت بلدة!',s==='city'?'انفتحت البلدية ومحطة الباص والميناء، وقريتك الأولى صارت الحيّ القديم.':'قريتك صارت حيّ من البلدة، وانفتح السوق والورشة والعيادة والمختبر والمكتبة.',{img:s==='city'?'school_lv3':'shop_lv3'}),QA?0:1350);else toastMsg(STG[s].n+': '+STG[s].g)}
  else{const go=()=>{if(s==='village'&&old==='hakoura'){camTo(806,470,zMin(),1.6,E.inOut);SFX.whoosh();setTimeout(()=>showReward(null,'الحاكورة صارت قرية!','انفتحت ست أراضي جديدة حوالين الساحة: المدرسة والمكتبة والمرصد والبير والدكان والبريد.',{img:'well_lv3'}),QA?0:2300)}else{toastMsg(STG[s].n+': '+STG[s].g,2.4);if(s==='hakoura')camTo(806,500,zStart(),.8)}};
    if(scene!=='village'){goScene('village');setTimeout(go,QA?0:1300)}else go()}};
const HK={x:806,y:505,rx:430,ry:265};let fogK=S.stage==='hakoura'?1:0;
const FOGP=Array.from({length:26},(_,i)=>({a:i/26*Math.PI*2+rnd(-.08,.08),s:rnd(.9,1.25),k:i%3,d:rnd(1.02,1.14)}));
const drawFog=()=>{const e=E.inOut(fogK),sc=1+(1-e)*1.7;ctx.save();ctx.globalAlpha=Math.min(1,e*1.3);
  ctx.beginPath();ctx.rect(-400,-400,W+800,H+800);ctx.ellipse(HK.x,HK.y,HK.rx*sc,HK.ry*sc,0,0,Math.PI*2);ctx.fillStyle='rgba(240,246,252,.84)';ctx.fill('evenodd');
  for(const p of FOGP){const dr=Math.sin(T*.4+p.a*3)*10;const x=HK.x+Math.cos(p.a)*(HK.rx*sc*p.d+dr),y=HK.y+Math.sin(p.a)*(HK.ry*sc*p.d+dr*.5);const w=320*p.s,h=w*.57;ctx.drawImage(TOON[p.k],x-w/2,y-h/2,w,h)}ctx.restore()};
/* lesson type per stage (grades 1-2 get easier versions) */
const typeOf=k=>S.stage==='hakoura'&&B[k].ch==='mul'?'add':B[k].ch;
const subOf=k=>typeOf(k)==='add'?'رياضيات: الجمع':B[k].sub;
/* --- town / city scene --- */
const drawWorldTown=()=>{ctx.drawImage(IM.alliance_map,0,0,W,H);drawWater(RIVER,streaks.alliance,24,1);
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2;for(let i=0;i<10;i++){const x=948+i*4.5,o=(T*160+i*37)%60;ctx.beginPath();ctx.moveTo(x,235+o);ctx.lineTo(x,235+o+14);ctx.stroke()}ctx.restore();
  ctx.save();ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(255,196,130,.45)';ctx.fillRect(0,0,W,H);ctx.restore();
  // the bridge is finished in town
  ctx.save();for(let i=0;i<8;i++){const x=800+i*16,y=420+Math.sin(i/7*Math.PI)*-16;ctx.fillStyle='#e6d7b2';ctx.fillRect(x,y,15,12);ctx.strokeStyle='#8a6a3b';ctx.lineWidth=1.5;ctx.strokeRect(x,y,15,12)}ctx.restore();
  // paved roads to the landmarks
  const A=ACT();ctx.save();ctx.lineCap='round';for(const k of A){const b=B[k];ctx.strokeStyle='rgba(120,90,50,.35)';ctx.lineWidth=16;ctx.beginPath();ctx.moveTo(880,440);ctx.quadraticCurveTo((880+b.x)/2,(440+b.y)/2+40,b.x,b.y);ctx.stroke();ctx.strokeStyle='rgba(240,226,190,.85)';ctx.lineWidth=11;ctx.stroke();ctx.setLineDash([2,14]);ctx.strokeStyle='rgba(150,120,80,.6)';ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([])}ctx.restore();
  if(S.stage==='city')drawBoats();
  drawFlag(VIL[0]);
  const items=A.map(k=>({y:B[k].y,f:()=>drawBuilding(k)}));items.sort((a,b)=>a.y-b.y).forEach(i=>i.f());
  if(S.stage==='city'){ctx.save();ctx.globalCompositeOperation='lighter';for(const v of VIL.slice(1)){const f=.85+.15*Math.sin(T*6+v.x);ctx.globalAlpha=.55*f;ctx.drawImage(GLOW,v.x-70,v.y-100,140,140)}ctx.restore()}
  drawParticles(P);drawClouds(clouds.alliance);drawBirds();drawFT()};
const BOATS=[{s:.82,c:'#b8162e'},{s:.9,c:'#2f7d3a'},{s:.97,c:'#1d4f8a'}];
const drawBoats=()=>{for(const bt of BOATS){const u=bt.s+Math.sin(T*.15+bt.s*9)*.02;const [x,y]=along(RIVER,u*RIVER.L);const bob=Math.sin(T*2+bt.s*7)*2;ctx.save();ctx.translate(x+18,y+bob);ctx.fillStyle='rgba(0,30,60,.25)';ctx.beginPath();ctx.ellipse(0,4,26,6,0,0,7);ctx.fill();ctx.fillStyle='#7a4f24';ctx.beginPath();ctx.moveTo(-26,-4);ctx.lineTo(26,-4);ctx.lineTo(18,6);ctx.lineTo(-18,6);ctx.closePath();ctx.fill();ctx.strokeStyle='#4a2f12';ctx.lineWidth=2;ctx.stroke();ctx.strokeStyle='#5e3b17';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(0,-46);ctx.stroke();ctx.fillStyle='#fff6e2';ctx.beginPath();ctx.moveTo(2,-44);ctx.lineTo(24,-10);ctx.lineTo(2,-10);ctx.closePath();ctx.fill();ctx.fillStyle=bt.c;ctx.fillRect(-2,-48,12,7);ctx.restore()}};
/* --- inventions --- */
const INV={windmill:{n:'طاحونة الهوا',x:92,y:342,hw:44,hh:200,q:['شو اللي بيدوّر جناحات الطاحونة؟',['الهوا','المي','النار']],eff:'كل درس رياضيات بيعطي ٥ حجار زيادة.'},
  sundial:{n:'الساعة الشمسية',x:640,y:540,hw:48,hh:64,q:['ليش ظلّ العمود بيتحرّك خلال النهار؟',['لأن الأرض بتلفّ حوالين حالها','لأن العمود بيمشي','لأن الغيم بيدفشه']],eff:'ظلّها بيمشي مع الساعة الحقيقية، ودروس الساعة بتعطي ٥ زيادة.'},
  rain:{n:'قناة المطر',x:200,y:430,hw:95,hh:160,q:['وين بنجمع مي الشتا عشان ما تروح هدر؟',['بقناة بتوصّلها عالبير','بالشارع','بنتركها تنشف عالأرض']],eff:'بالشتا البير بيتعبّى أسرع بمرّتين.'}};
const INVS={};Object.keys(INV).forEach(i=>INVS[i]={pop:9,st:null,t:0,hc:0});
const invBonus=k=>(S.inv.windmill&&B[k].res==='stone'?5:0)+(S.inv.sundial&&B[k].ch==='clock'?5:0);
const INVD={
windmill:()=>{ctx.fillStyle='rgba(30,20,0,.22)';ctx.beginPath();ctx.ellipse(6,-2,40,11,0,0,7);ctx.fill();
  const g=ctx.createLinearGradient(-27,0,27,0);g.addColorStop(0,'#f3e6c6');g.addColorStop(1,'#c9b083');ctx.fillStyle=g;ctx.strokeStyle='#7a5a32';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-27,0);ctx.lineTo(27,0);ctx.lineTo(18,-112);ctx.lineTo(-18,-112);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='rgba(122,90,50,.45)';ctx.lineWidth=1.5;for(let yy=-20;yy>-110;yy-=18){const hw=27+yy*9/112;ctx.beginPath();ctx.moveTo(-hw+2,yy);ctx.lineTo(hw-2,yy);ctx.stroke()}
  ctx.fillStyle='#5e3b17';ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(-8,-18);ctx.arc(0,-18,8,Math.PI,0);ctx.lineTo(8,0);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(0,-72,5,0,7);ctx.fill();
  ctx.fillStyle='#9a5a2b';ctx.strokeStyle='#5e3b17';ctx.beginPath();ctx.moveTo(-23,-110);ctx.quadraticCurveTo(0,-152,23,-110);ctx.closePath();ctx.fill();ctx.stroke();
  const a0=T*(1.3+Math.abs(gust())*40);ctx.save();ctx.translate(0,-120);for(let j=0;j<4;j++){ctx.save();ctx.rotate(a0+j*Math.PI/2);ctx.strokeStyle='#6b421c';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-80);ctx.stroke();ctx.fillStyle='rgba(250,244,228,.96)';ctx.strokeStyle='#8a6a3b';ctx.lineWidth=1.6;ctx.beginPath();ctx.rect(2,-78,19,62);ctx.fill();ctx.stroke();ctx.beginPath();for(let q=-66;q<-16;q+=12){ctx.moveTo(2,q);ctx.lineTo(21,q)}ctx.stroke();ctx.restore()}
  ctx.fillStyle='#5e3b17';ctx.beginPath();ctx.arc(0,0,6,0,7);ctx.fill();ctx.restore()},
sundial:()=>{ctx.fillStyle='rgba(30,20,0,.22)';ctx.beginPath();ctx.ellipse(5,-1,48,13,0,0,7);ctx.fill();
  ctx.fillStyle='#bfa77a';ctx.beginPath();ctx.ellipse(0,-4,42,13,0,0,7);ctx.fill();ctx.fillRect(-42,-22,84,18);ctx.strokeStyle='#7a5a32';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-42,-22);ctx.lineTo(-42,-4);ctx.ellipse(0,-4,42,13,0,Math.PI,0,true);ctx.lineTo(42,-22);ctx.stroke();
  ctx.fillStyle='#f3e6c6';ctx.beginPath();ctx.ellipse(0,-22,42,13,0,0,7);ctx.fill();ctx.stroke();
  ctx.strokeStyle='#5e3b17';ctx.lineWidth=2;for(let i=0;i<12;i++){const a=Math.PI+i*Math.PI/11;ctx.beginPath();ctx.moveTo(Math.cos(a)*29,-22+Math.sin(a)*8.6);ctx.lineTo(Math.cos(a)*37,-22+Math.sin(a)*11);ctx.stroke()}
  const d=new Date(),hr=d.getHours()+d.getMinutes()/60,u=clamp((hr-6)/12,0,1),sa=Math.PI+u*Math.PI;ctx.strokeStyle='rgba(40,25,10,.55)';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(Math.cos(sa)*33,-22+Math.sin(sa)*10);ctx.stroke();
  ctx.fillStyle='#d4ac3c';ctx.strokeStyle='#7a5a1a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-3,-22);ctx.lineTo(-3,-60);ctx.lineTo(17,-22);ctx.closePath();ctx.fill();ctx.stroke()},
rain:()=>{const p=[[-86,-138],[-44,-90],[-2,-46],[34,-8]];const path=()=>{ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1])};
  ctx.lineCap='round';ctx.lineJoin='round';ctx.save();ctx.translate(5,6);ctx.strokeStyle='rgba(30,20,0,.2)';ctx.lineWidth=27;path();ctx.stroke();ctx.restore();
  ctx.strokeStyle='#7a5a32';ctx.lineWidth=27;path();ctx.stroke();ctx.strokeStyle='#e6d7b2';ctx.lineWidth=22;path();ctx.stroke();ctx.strokeStyle='#5d8fb8';ctx.lineWidth=11;path();ctx.stroke();
  ctx.strokeStyle='rgba(225,243,255,.95)';ctx.lineWidth=3;ctx.setLineDash([8,14]);ctx.lineDashOffset=-T*(S.season==='winter'?80:30);path();ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#cdb68a';ctx.strokeStyle='#7a5a32';ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(-86,-142,28,12,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#5d8fb8';ctx.beginPath();ctx.ellipse(-86,-143,19,7,0,0,7);ctx.fill()}};
const drawInv=i=>{const v=INV[i],st=INVS[i];if(st.st==='build'){drawScaffold(v.x,v.y,i==='rain'?120:90,i==='windmill'?170:80,Math.min(1,st.t/1.7));return}
  const e=st.pop<.9?.3+.7*E.outElastic(Math.min(1,st.pop/.8)):1;ctx.save();ctx.translate(v.x,v.y);ctx.scale(e,e);INVD[i]();ctx.restore()};
const labSheet=k=>{const ids=Object.keys(INV);sheet('المختبر',IMGP(sprName(k)),'<div class="meta"><span class="pill">علوم</span><span class="pill">التجربة الناجحة بتركّب اختراع بالقرية</span></div>','اختاري تجربة. إذا جاوبتِ صح، الاختراع بيتركّب بالقرية وبيضل يشتغل.',
  `<ul class="list inv">${ids.map(i=>`<li><div><b>${INV[i].n}</b><small>${INV[i].eff}</small></div>${S.inv[i]?'<span class="pill">مركّبة</span>':`<button data-i="${i}">جرّبي</button>`}</li>`).join('')}</ul>`);
  $('sh-a').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>labQ(b.dataset.i))};
const mcqBox=(q,o,onSel)=>{const box=$('sh-b');box.innerHTML=`<div class="mcq">${o.map((x,j)=>`<button data-j="${j}">${x}</button>`).join('')}</div>`;box.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{box.querySelectorAll('button').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');onSel(o[+b.dataset.j]);SFX.tick()})};
const askMCQ=(title,q,opts,okMsg,done)=>{const o=shuffle(opts.slice());let s=null;$('sh-t').textContent=title;$('sh-m').innerHTML='';$('sh-s').innerHTML=`<b>${q}</b>`;$('sh-f').innerHTML='';$('sh-f').className='fb';$('sh-a').innerHTML='<button class="go" id="lk">تحقّقي</button>';mcqBox(q,o,v=>s=v);setPose('think',99);
  $('lk').onclick=()=>{const f=$('sh-f');if(s===opts[0]){f.className='fb good';f.innerHTML=`<img src="${IMGP('zaytoun_cheer')}" alt="">${okMsg}`;SFX.right();buzz(15);$('lk').disabled=true;setTimeout(()=>{closeSheet(true);done()},QA?0:900)}else{SFX.wrong();f.className='fb bad';f.innerHTML=`<img src="${IMGP('zaytoun_think')}" alt=""><span>${s?'مش هيك. فكّري مرة ثانية.':'اختاري جواب أول.'}</span>`}}};
const labQ=i=>{const it=INV[i];askMCQ('تجربة: '+it.n,it.q[0],it.q[1],`صح! يلا نركّب ${it.n}`,()=>buildInv(i))};
const buildInv=i=>{if(scene!=='village'){goScene('village');return setTimeout(()=>buildInv(i),QA?0:1300)}const it=INV[i];busy=1;camTo(it.x+(i==='windmill'?120:0),it.y-70,Math.max(cam.z,zStart()*1.15),.8);const s=INVS[i];s.st='build';s.t=0;s.hc=0;SFX.whoosh();zGo(it.x+70,it.y+20)};
const finishInv=i=>{const it=INV[i],s=INVS[i];s.st=null;s.pop=0;S.inv[i]=1;save();sparkles(it.x,it.y-60,26,300);dust(it.x,it.y,10);SFX.pop();SFX.build();shake(4);buzz(20);setPose('cheer',3);Z.jump=1;
  setTimeout(()=>{busy=0;showReward(null,'اختراع جديد!',`${it.n} تركّبت بالقرية. ${it.eff}`,{draw:i})},QA?0:800)};
/* --- market day, stalls, bunting, hay --- */
/* زينة القرية: بتنشرى بالموارد مرة وحدة، وبتنرسم حوالين الساحة. بالموقع بتنكتب بدفتر البناء (kind deco) والخادم بيحسبها كمان. */
const DECOR0={lantern:{n:'فوانيس الساحة',res:'stone',cost:40},flowers:{n:'أحواض ورد',res:'water',cost:40},sapling:{n:'شتلات زيتون',res:'olive',cost:40},kites:{n:'طيّارات ورق',res:'stamp',cost:40},bench:{n:'مقاعد حجر',res:'stone',cost:60},swing:{n:'مرجوحة',res:'water',cost:60},flags:{n:'زينة أعلام',res:'stamp',cost:60},fountain:{n:'نافورة مضوّية',res:'olive',cost:80}};
const DECOR=LIVE?VR.decor:DECOR0,DECD={lantern:'بتضوّي الساحة بالليل.',flowers:'ألوان حوالين الساحة.',sapling:'زيتون صغير بيكبر مع القرية.',kites:'بتطير فوق القرية.',bench:'محل قعدة لأهل القرية.',swing:'للأولاد جنب الساحة.',flags:'أعلام فلسطين فوق الساحة.',fountain:'النبعة بتضوّي بالألوان.'};
const decorOwned=()=>LIVE?(VS.decor||[]):(S.decor||[]);
const decorRes=()=>LIVE?(VS.gradeRes||['stone']):(S.stage==='hakoura'?['stone','water']:RK);
const decorSheet=()=>{const own=decorOwned(),have=decorRes(),ks=Object.keys(DECOR).filter(k=>have.includes(DECOR[k].res));
  sheet('زينة القرية',IMGP('guesthouse_lv3'),`<div class="meta"><span class="pill">${ar(own.length)} من ${ar(ks.length)}</span></div>`,'زيني قريتك بالموارد اللي ربحتيها. كل قطعة مرة وحدة، وبتضل.',
    `<div class="rows">${ks.map(k=>{const d=DECOR[k],o=own.includes(k),can=S.res[d.res]>=d.cost;return `<div class="rrow"><div><b>${d.n}</b><small>${DECD[k]||''}</small></div><span class="rp"><img src="${IMGP('icon_'+d.res)}" alt="" style="width:22px;height:22px;vertical-align:middle"> ${ar(d.cost)}</span>${o?'<b class="up">عندك</b>':`<button class="say" data-d="${k}" ${can?'':'disabled style="opacity:.5"'}>اشتري</button>`}</div>`}).join('')}</div><button class="go" id="okb">تمام</button>`);
  $('okb').onclick=()=>closeSheet();$('sh-a').querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>buyDecor(b.dataset.d))};
const buyDecor=k=>{const d=DECOR[k];if(!d||decorOwned().includes(k))return;if(S.res[d.res]<d.cost){SFX.deny();return toastMsg('ناقصك '+RES[d.res].n)}
  if(LIVE){const L=window.BUSTAN_LIVE,r=window.VILLAGE.decorate(L.progress(),L.ledger(),k,Date.now(),L.device(),L.grade,L.log());if(r.error){SFX.deny();return toastMsg(r.error==='have'?'عندك ياها':'ناقصك '+RES[d.res].n)}
    L.write(r.ledger).then(ok=>{if(!ok)toastMsg('ما انحفظت الزينة. جرّبي كمان مرة.')});VS.decor=(VS.decor||[]).concat([k]);S.res[d.res]-=d.cost;shown[d.res]=Math.min(shown[d.res],S.res[d.res])}
  else{S.res[d.res]-=d.cost;S.decor=(S.decor||[]).concat([k]);save()}
  closeSheet(true);SFX.build();buzz(20);decorPop[k]=1;const P=DPOS[k];if(P&&scene==='village')camTo(P[0],P[1],cam.z,.6);setTimeout(()=>toastMsg(d.n+' صارت بالقرية!',2.2),QA?0:600)};
const decorPop={},DPOS={lantern:[806,288],flowers:[806,520],sapling:[560,400],kites:[806,160],bench:[806,500],swing:[1070,430],flags:[806,330],fountain:[806,404]};
const drawDecor=(items)=>{const own=decorOwned();if(!own.length||scene!=='village')return;const pop=k=>{const v=decorPop[k]||0;return 1+v*.35};
  const flagTri=(x,y,i)=>{const c=['#111','#fff','#2f7d3a','#c8102e'][i%4];ctx.fillStyle=c;ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-13,y);ctx.lineTo(x+13,y);ctx.lineTo(x,y+26);ctx.closePath();ctx.fill();ctx.stroke()};
  const rope=(x0,x1,y,sag,n,f)=>{ctx.strokeStyle='#5a3a1a';ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<=20;i++){const t=i/20,x=x0+(x1-x0)*t,yy=y+Math.sin(t*Math.PI)*sag;i?ctx.lineTo(x,yy):ctx.moveTo(x,yy)}ctx.stroke();for(let i=1;i<n;i++){const t=i/n;f(x0+(x1-x0)*t,y+Math.sin(t*Math.PI)*sag,i)}};
  if(own.includes('flags'))items.push({y:300,f:()=>{ctx.save();rope(560,1052,300,46,12,flagTri);ctx.restore()}});
  if(own.includes('lantern'))items.push({y:270,f:()=>{ctx.save();rope(590,1022,262,36,8,(x,y,i)=>{const g=.5+.5*nightK;ctx.fillStyle=`rgba(255,200,90,${.25+.55*g})`;ctx.beginPath();ctx.arc(x,y+14,18+6*g,0,7);ctx.fill();ctx.fillStyle=['#e0a91c','#c9541f','#b8162e'][i%3];rr(x-8,y+3,16,22,6);ctx.fill()});ctx.restore()}});
  if(own.includes('flowers'))[[640,520],[972,520]].forEach(([x,y],j)=>items.push({y,f:()=>{ctx.save();ctx.translate(x,y);const s=pop('flowers')*1.7;ctx.scale(s,s);ctx.fillStyle='#8a5a2b';rr(-30,-6,60,14,6);ctx.fill();for(let i=0;i<7;i++){ctx.fillStyle=['#e24d7a','#f2c14e','#fff','#b05ad8'][(i+j)%4];ctx.beginPath();ctx.arc(-24+i*8,-10-(i%2)*4,5,0,7);ctx.fill()}ctx.restore()}}));
  if(own.includes('sapling'))[[540,420],[1072,420],[700,560]].forEach(([x,y])=>items.push({y,f:()=>{ctx.save();ctx.translate(x,y);const s=pop('sapling')*1.6;ctx.scale(s,s);ctx.fillStyle='rgba(30,20,0,.25)';ctx.beginPath();ctx.ellipse(0,0,14,4,0,0,7);ctx.fill();ctx.strokeStyle='#6b4a2a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-22);ctx.stroke();ctx.fillStyle='#7a8f3a';ctx.beginPath();ctx.arc(0,-30,14,0,7);ctx.arc(-10,-22,9,0,7);ctx.arc(10,-22,9,0,7);ctx.fill();ctx.restore()}}));
  if(own.includes('bench'))[[716,500],[896,500]].forEach(([x,y])=>items.push({y,f:()=>{ctx.save();ctx.translate(x,y);ctx.scale(1.7,1.7);ctx.fillStyle='#b9a88a';ctx.strokeStyle='#6b5a44';ctx.lineWidth=2;rr(-26,-14,52,10,3);ctx.fill();ctx.stroke();ctx.fillRect(-22,-4,6,8);ctx.fillRect(16,-4,6,8);ctx.restore()}}));
  if(own.includes('swing'))items.push({y:450,f:()=>{ctx.save();ctx.translate(1070,450);ctx.scale(1.5,1.5);ctx.strokeStyle='#6b4a2a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-26,0);ctx.lineTo(-18,-56);ctx.lineTo(18,-56);ctx.lineTo(26,0);ctx.stroke();const a=Math.sin(T*2)*.35;ctx.translate(0,-56);ctx.rotate(a);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(-8,40);ctx.moveTo(8,0);ctx.lineTo(8,40);ctx.stroke();ctx.fillStyle='#c9541f';rr(-12,38,24,6,2);ctx.fill();ctx.restore()}});
  if(own.includes('fountain'))items.push({y:404,f:()=>{ctx.save();ctx.globalAlpha=.35+.25*Math.sin(T*3);ctx.strokeStyle=`hsl(${(T*60)%360},90%,65%)`;ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(806,420,70,26,0,0,7);ctx.stroke();ctx.restore()}});
  if(own.includes('kites'))[[520,140,0],[1120,110,2]].forEach(([x,y,ph])=>items.push({y:0,f:()=>{const dx=Math.sin(T*.7+ph)*18,dy=Math.cos(T*.9+ph)*10;ctx.save();ctx.translate(x+dx,y+dy);ctx.rotate(Math.sin(T+ph)*.15);ctx.fillStyle=ph?'#2f7d3a':'#c8102e';ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(14,0);ctx.lineTo(0,24);ctx.lineTo(-14,0);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,24);ctx.quadraticCurveTo(10,60,-6,90);ctx.stroke();ctx.restore()}}));
  for(const k in decorPop)decorPop[k]=Math.max(0,decorPop[k]-.03)};
const STALLS=[[598,352],[1014,352],[1012,560]],HAY=[[655,470,1],[958,470,1.1],[706,312,.8],[906,312,.85]];const MK={t:99};
const drawStall=(x,y,i,big)=>{const e=big?1:MK.t<3?E.outElastic(clamp((MK.t-i*.25)/.8,0,1)):1;if(e<=0)return;ctx.save();ctx.translate(x,y);ctx.scale(e,e);
  ctx.fillStyle='rgba(30,20,0,.22)';ctx.beginPath();ctx.ellipse(4,-2,52,12,0,0,7);ctx.fill();ctx.strokeStyle='#5e3b17';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-42,0);ctx.lineTo(-42,-72);ctx.moveTo(42,0);ctx.lineTo(42,-72);ctx.stroke();
  const g=ctx.createLinearGradient(0,-32,0,0);g.addColorStop(0,'#b07a3f');g.addColorStop(1,'#7a4f24');ctx.fillStyle=g;ctx.fillRect(-46,-30,92,30);ctx.strokeStyle='#4a2f12';ctx.lineWidth=2;ctx.strokeRect(-46,-30,92,30);
  const G=[['#e8892b','#f4a94a'],['#5b6b2a','#3d2f4d'],['#e7c98c','#d4a75a']][i%3];for(let j=0;j<10;j++){ctx.fillStyle=G[j%2];ctx.beginPath();ctx.arc(-38+j*8.5,-33-(j%2)*3,5,0,7);ctx.fill()}
  const C=[['#b8162e','#fff6e2'],['#2f7d3a','#fff6e2'],['#1d4f8a','#fff6e2']][i%3],fl=Math.sin(T*3+i)*2;for(let j=0;j<6;j++){ctx.fillStyle=C[j%2];ctx.beginPath();ctx.moveTo(-50+j*16.7,-74);ctx.lineTo(-33.3+j*16.7,-74);ctx.lineTo(-33.3+j*16.7,-60+fl);ctx.quadraticCurveTo(-41.6+j*16.7,-52+fl,-50+j*16.7,-60+fl);ctx.closePath();ctx.fill()}
  ctx.fillStyle='#6b421c';ctx.fillRect(-52,-80,104,7);ctx.restore()};
const drawHay=(x,y,s)=>{ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle='rgba(30,20,0,.2)';ctx.beginPath();ctx.ellipse(4,0,50,12,0,0,7);ctx.fill();const g=ctx.createLinearGradient(0,-62,0,0);g.addColorStop(0,'#f6d77a');g.addColorStop(1,'#c99a2e');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-48,0);ctx.quadraticCurveTo(-42,-60,0,-64);ctx.quadraticCurveTo(42,-60,48,0);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(140,100,20,.6)';ctx.lineWidth=1.6;for(let j=0;j<10;j++){const xx=-38+j*8.5;ctx.beginPath();ctx.moveTo(xx,-4);ctx.quadraticCurveTo(xx+3,-30,xx*.4,-56);ctx.stroke()}ctx.restore()};
const drawBunting=()=>{const L=[[588,288,1026,288,34],[582,572,1032,572,26]],C=['#b8162e','#2f7d3a','#fff6e2','#1b1b1b'];for(const [x1,y1,x2,y2,sag] of L){const q=t=>[lerp(x1,x2,t),lerp(y1,y2,t)+Math.sin(t*Math.PI)*sag];
  ctx.strokeStyle='#5e3b17';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x1,y1+40);ctx.lineTo(x1,y1);ctx.moveTo(x2,y2+40);ctx.lineTo(x2,y2);ctx.stroke();ctx.lineWidth=1.8;ctx.beginPath();for(let i=0;i<=24;i++){const [x,y]=q(i/24);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
  const n=24;for(let i=1;i<n;i++){const [x,y]=q(i/n),sw=Math.sin(T*3+i)*2;ctx.fillStyle=C[i%4];ctx.beginPath();ctx.moveTo(x-7,y);ctx.lineTo(x+7,y);ctx.lineTo(x+sw,y+17);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=1;ctx.stroke()}
  if(nightK>.3){ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<n;i+=2){const [x,y]=q(i/n);ctx.globalAlpha=nightK*(.6+.4*Math.sin(T*5+i));ctx.drawImage(GLOW,x-12,y-12,24,24)}ctx.restore()}}};
const marketDay=()=>{S.market=1;S.unlocked.post_office=1;save();MK.t=0;busy=1;if(LIVE){if(scene==='village')camTo(806,450,Math.max(zMin(),cam.z*.9),.9);SFX.fanfare();setTimeout(()=>{busy=0;showReward(null,'يوم السوق!','أتقنتِ أول درس مراجعة لوحدة، فإجو التجّار عالساحة، وانفتحت أرض البريد.',{draw:'market'})},QA?0:1900);return}if(scene==='village')camTo(806,450,Math.max(zMin(),cam.z*.9),.9);SFX.fanfare();addFeed('me','قرية ليان عملت يوم السوق وفتحت أرض جديدة');
  setTimeout(()=>{busy=0;showReward(null,'يوم السوق!','نجحتِ باختبار الوحدة، فإجو التجّار عالساحة، وانفتحت أرض جديدة للبريد.',{draw:'market'})},QA?0:1900)};
/* --- unit test (5 questions -> stars) --- */
const unitTest=k=>{const b=B[k],c=C[typeOf(k)],N=5,res=[];let i=0;
  sheet('اختبار الوحدة: '+b.n,IMGP(sprName(k)),'','','');setPose('think',99);
  const dots=()=>`<div class="dots">${Array.from({length:N},(_,j)=>`<i class="${j<i?(res[j]?'y':'n'):j===i?'c':''}"></i>`).join('')}</div><div class="meta"><span class="pill">${subOf(k)}</span><span class="pill">٥ أسئلة، النتيجة نجوم على اللافتة</span></div>`;
  const ask=()=>{const p=c.gen(true);cur={k,c,p,n:0,mode:'test'};$('sh-m').innerHTML=dots();$('sh-s').innerHTML=c.story(p);$('sh-f').innerHTML='';$('sh-f').className='fb';const box=$('sh-b');box.innerHTML='';c.mount(box,p);$('sh-a').innerHTML=`<button class="go" id="tk">${i<N-1?'جاوبي':'خلّصي الاختبار'}</button>`;$('tk').onclick=answer;$('sheet').scrollTop=0};
  const answer=()=>{if(!cur)return;const good=!!c.ok(cur.p);res.push(good);logQ(typeOf(k),good?0:1,'test',0);good?SFX.right():SFX.wrong();buzz(good?12:[10,30,10]);i++;if(i<N)ask();else end()};
  const end=()=>{const ok=res.filter(Boolean).length,st=ok>=5?3:ok>=4?2:ok>=3?1:0,prev=S.stars[k]||0;S.stars[k]=Math.max(prev,st);S.care[k]=S.day;save();cur=null;
    const tot=AK.reduce((a,x)=>a+(S.stars[x]||0),0),mkt=!S.market&&st>=1;
    $('sh-m').innerHTML=dots();$('sh-b').innerHTML=`<div class="stars">${[0,1,2].map(j=>`<img src="${IMGP('icon_star')}" class="${j<st?'':'off'}" alt="">`).join('')}</div>`;$('sh-img').src=IMGP(st?'zaytoun_cheer':'zaytoun_think');
    $('sh-s').innerHTML=`<b>${ar(ok)} من ${ar(N)} صح.</b> ${st?`ربحتِ ${ar(st)} ${st===1?'نجمة':'نجوم'} على لافتة ${b.n}.`:'بدّك ٣ صح عالأقل لنجمة. جرّبي مرة ثانية.'}${mkt?' والتجّار سمعوا: اليوم يوم السوق!':''}`;
    $('sh-a').innerHTML='<button class="go" id="dn">تمام</button>';$('dn').onclick=()=>{closeSheet(true);if(st>prev){const bb=B[k],[w]=bSize(k);sparkles(bb.x-w*.4,bb.y-40,14,160);SFX.coin(4);bounceB(k)}if(mkt)setTimeout(marketDay,QA?0:500);else if(st)toastMsg(`لافتة ${b.n}: ${ar(S.stars[k])} نجوم`)};st?SFX.fanfare():tone(330,0,.4)};
  ask()};
/* --- learning log, parent report, game-only signup --- */
// كل سؤال بيخلص بالأسئلة الداخلية بيتسجّل: المهارة، كم محاولة غلط قبل الصح، النوع، والوقت. هاد مصدر تقرير الأهل الوحيد.
const logQ=(sk,n,m,ms)=>{if(!sk)return;S.log=S.log||[];S.log.push({t:Date.now(),sk,n:Math.min(9,n|0),m,ms:Math.max(0,Math.min(600000,ms|0))});if(S.log.length>800)S.log.splice(0,S.log.length-800);save();if(m!=='review'){goalCheck();badgeCheck()}};
const SKN={pv:['القيمة المنزلية','رياضيات','آحاد وعشرات ومئات وآلاف'],add:['الجمع','رياضيات','جمع الأعداد'],sub:['الطرح مع الاستلاف','رياضيات','الطرح بالمئات'],mul:['حقائق الضرب','رياضيات','جدول الضرب'],frac:['الكسور','رياضيات','جزء من كل'],clock:['قراءة الساعة','رياضيات','الساعات والدقائق'],
  pct:['النسبة المئوية','رياضيات','الخصم والنسبة'],area:['المساحة','رياضيات','الطول × العرض'],eq:['المعادلات','رياضيات','إيجاد المجهول'],spd:['السرعة والمسافة','رياضيات','المسافة = السرعة × الزمن'],
  arabic:['اللغة العربية','عربي','المفرد والجمع والأضداد'],arabic2:['قواعد العربية','عربي','الفاعل والفعل'],english:['English words','إنجليزي','مفردات'],english2:['English grammar','إنجليزي','الأفعال والجمل'],science:['العلوم','علوم','المي والنبات والشمس'],science2:['علوم متقدّمة','علوم','الجسم والمادة']};
const kidName=()=>(S.kid&&S.kid.name)||'ليان';
const demoLog=()=>{const out=[],now=Date.now(),D=864e5;let seed=7;const rr=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const plan={mul:[.45,.85],frac:[.5,.55],pv:[.7,.9],sub:[.55,.7],clock:[.6,.8],arabic:[.8,.85],english:[.65,.8],science:[.75,.8]};
  for(let d=13;d>=0;d--){if(rr()<.25)continue;const sks=Object.keys(plan);for(let q=0;q<4+Math.floor(rr()*5);q++){const sk=sks[Math.floor(rr()*sks.length)],[a,b]=plan[sk],pr=a+(b-a)*(13-d)/13,ok=rr()<pr;out.push({t:now-d*D-rr()*5e6,sk,n:ok?0:1+Math.floor(rr()*2),m:'earn',ms:20000+rr()*70000})}}
  return out.sort((a,b)=>a.t-b.t)};
const pctOf=a=>a.length?Math.round(100*a.filter(e=>!e.n).length/a.length):0;
const reportData=()=>{const real=(S.log||[]).length>=8,L=real?S.log:demoLog(),now=Date.now(),W=L.filter(e=>e.t>now-7*864e5);
  const days=new Set(W.map(e=>new Date(e.t).toDateString())).size,mins=Math.round(W.reduce((a,e)=>a+e.ms,0)/60000);
  const by={};L.forEach(e=>(by[e.sk]=by[e.sk]||[]).push(e));
  const rows=Object.entries(by).filter(([k])=>SKN[k]).map(([k,a])=>{const h=Math.floor(a.length/2),old=pctOf(a.slice(0,h)),neu=pctOf(a.slice(h)),w=a.filter(e=>e.t>now-7*864e5);
    return {k,n:a.length,w:w.length,p:pctOf(a),old,neu,trend:a.length>=6?(neu-old>=15?1:old-neu>=15?-1:0):0}}).sort((x,y)=>y.n-x.n);
  const enough=rows.filter(r=>r.n>=4),best=enough.slice().sort((a,b)=>b.p-a.p)[0],weak=enough.filter(r=>r.p<65).sort((a,b)=>a.p-b.p)[0],up=enough.filter(r=>r.trend>0).sort((a,b)=>(b.neu-b.old)-(a.neu-a.old))[0];
  return {real,W,days,mins,rows,best,weak,up,first:pctOf(W)}};
const parentGate=()=>{const a=R(12,19),b=R(3,8);sheet('للأهل',IMGP('zaytoun_mascot'),'<div class="meta"><span class="pill">تقرير التعلّم</span></div>',`هالصفحة للأهل. حلّوا السؤال لتفتحوها:<span class="eqn">${ar(a)} × ${ar(b)}</span>`,'<button class="go" id="pg">افتحوا التقرير</button>');
  const k=keypad(3);$('sh-b').appendChild(k.el);$('pg').onclick=()=>{if(k.val()===a*b){SFX.right();parentReport()}else{SFX.wrong();$('sh-f').className='fb bad';$('sh-f').textContent='الجواب مش صح. جرّبوا كمان مرة.'}}};
const parentReport=()=>{const d=reportData(),nm=kidName(),sub=S.plan==='bustan',bar=v=>`<span class="rbar"><i style="width:${Math.max(4,v)}%"></i></span>`,arr=t=>t>0?'<b class="up">↑ تحسّن</b>':t<0?'<b class="dn">↓ تراجع</b>':'';
  const said=[];
  if(d.W.length)said.push(`لعب${S.kid&&S.kid.boy?'':'ت'} ${ar(d.days)} ${d.days===1?'يوم':d.days<=10?'أيام':'يوم'} هالأسبوع، وجاوب${S.kid&&S.kid.boy?'':'ت'} ${ar(d.W.length)} ${d.W.length>=3&&d.W.length<=10?'أسئلة':'سؤال'}، ${ar(d.W.filter(e=>!e.n).length)} منهم صح من أول محاولة.`);
  if(d.up)said.push(`تحسّن واضح بـ«${SKN[d.up.k][0]}»: من ${ar(d.up.old)}٪ لـ${ar(d.up.neu)}٪ صح من أول مرة.`);
  if(d.best)said.push(`أقوى مهارة: «${SKN[d.best.k][0]}» (${ar(d.best.p)}٪).`);
  if(d.weak)said.push(`بتحتاج تدريب: «${SKN[d.weak.k][0]}». ${ar(100-d.weak.p)}٪ من أسئلتها احتاجت أكثر من محاولة.`);
  const cta=d.weak?SKN[d.weak.k]:d.rows[0]?SKN[d.rows[0].k]:null;
  sheet(`تقرير ${nm}`,IMGP('zaytoun_cheer'),`<div class="meta"><span class="pill">${d.real?'آخر ٧ أيام':'بيانات تجريبية للعرض'}</span>${S.kid&&S.kid.grade?`<span class="pill">الصف ${ar(S.kid.grade)}</span>`:''}<span class="pill">${sub?'مشترك ببستان':'اللعبة بس، مجانًا'}</span></div>`,said.join(' ')||'لسا ما في أسئلة كفاية لتقرير. خلّوا الطفل يلعب كم يوم.',
  `<div class="rsum"><div><b>${ar(d.days)}</b>أيام لعب</div><div><b>${ar(d.W.length)}</b>سؤال</div><div><b>${ar(d.first)}٪</b>صح من أول مرة</div><div><b>${ar(d.mins)}</b>دقيقة تعلّم</div></div>
  <h3 class="rh">المهارات</h3><div class="rows">${d.rows.slice(0,8).map(r=>`<div class="rrow"><div><b>${SKN[r.k][0]}</b><small>${SKN[r.k][1]}: ${SKN[r.k][2]} · ${ar(r.n)} ${r.n>=3&&r.n<=10?'أسئلة':'سؤال'}</small></div>${bar(r.p)}<span class="rp">${ar(r.p)}٪</span>${arr(r.trend)}</div>`).join('')}</div>
  ${cta?`<div class="rcta"><img src="${IMGP('school_lv3')}" alt=""><div><b>${sub?`افتحوا درس «${cta[0]}» ببستان`:`«${cta[0]}» إلها دروس كاملة ببستان`}</b><small>${sub?'الدرس بيعطي حجار للقرية كمان، وبيبيّن بنفس التقرير.':'دروس بالصوت والرسم حسب المنهاج الفلسطيني، من الصف الأول للثامن، وفي فترة تجربة مجانية.'}</small></div></div><button class="go" id="rgo">${sub?'افتحوا الدرس':'جرّبوا دروس بستان'}</button>`:''}
  ${(()=>{const Q=window.QARYATI_Q;if(!Q)return '';const g=(S.kid&&S.kid.grade)||3,c=Object.keys(Q.SKILLS).filter(x=>Q.placeOf(g,x));const lg=(S.qlog||[]),acc=x=>{const a=lg.filter(e=>e.sk===x);return a.length?a.filter(e=>!e.n).length/a.length:1};return goalHTML(c.sort((a,b)=>acc(a)-acc(b)).slice(0,4).concat(goalSk()&&!c.slice(0,4).includes(goalSk())?[goalSk()]:[]),x=>Q.SKILLS[x].n)})()}
  <p class="note">الأرقام من أسئلة اللعبة بس، مش علامة مدرسة، وبتتغيّر كل ما ${nm} ${S.kid&&S.kid.boy?'يلعب':'تلعب'}. التقرير بيوصلكم كل أسبوع على واتساب أو الإيميل اللي سجّلتوا فيه. ما في إعلانات، وما بنشارك بيانات طفلكم مع حدا.</p>`);
  goalBind(parentReport);
  const g=$('rgo');if(g)g.onclick=()=>{closeSheet();toastMsg(sub?'بالموقع: هون بيفتح الدرس':'بالموقع: هون بتفتح صفحة الاشتراك بتجربة مجانية',2.6)}};
const joinScreen=()=>{const el=document.createElement('div');el.id='join';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','j-t');
  el.innerHTML=`<div class="jc"><img src="${IMGP('zaytoun_mascot')}" alt="" class="jm"><h2 id="j-t">قريتي</h2><p class="js">لعبة بناء قرية فلسطينية، وكل مبنى بيكبر بأسئلة من المنهاج. مجانية لأطفال الصف الأول للثامن.</p>
  <div id="j1"><button class="jb" id="jsub"><b>مشتركين ببستان؟</b><small>ادخلوا بحسابكم، ودروس بستان بتبني القرية.</small></button><button class="jb on" id="jfree"><b>بدنا اللعبة بس، مجانًا</b><small>بدون دفع ولا بطاقة. بنبعتلكم تقرير تعلّم كل أسبوع.</small></button></div>
  <form id="j2" hidden><label>اسم ولي الأمر<input id="jp" required maxlength="40" autocomplete="name"></label><label>رقم واتساب أو إيميل<input id="jc" required maxlength="80" dir="ltr" inputmode="email"></label>
  <div class="jrow"><label>اسم الطفل<input id="jk" required maxlength="20"></label><label>الصف<select id="jg">${[1,2,3,4,5,6,7,8].map(g=>`<option value="${g}" ${g===3?'selected':''}>${ar(g)}</option>`).join('')}</select></label></div>
  <div class="jrow jsex"><label><input type="radio" name="js" value="g" checked> بنت</label><label><input type="radio" name="js" value="b"> ولد</label></div>
  <label class="jok"><input type="checkbox" id="jy" required> موافقين إنكم تحفظوا أجوبة طفلنا باللعبة لتعملوا التقرير، وبنقدر نمسحها وقت ما بدنا.</label>
  <button class="go" type="submit">يلا نبني القرية</button><p class="note">نموذج للعرض: ما في إشي بينبعت، والمعلومات بتضل على هالجهاز.</p></form>
  <button class="jskip" id="jsk">تخطّي (للعرض)</button></div>`;
  document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add('in'));
  const done=(plan,kid)=>{S.plan=plan;if(kid)S.kid=kid;S.joined=1;save();el.classList.remove('in');setTimeout(()=>el.remove(),400);SFX.build();
    setTimeout(()=>{speak(`أهلا ${kidName()}! هاي قريتك. وتقرير الأهل بيفتح من زر العيلة فوق.`,{dur:5})},QA?0:500);setTimeout(tutStart,QA?0:5500)};
  el.querySelector('#jsub').onclick=()=>{SFX.ui();done('bustan',null);toastMsg('بالموقع: هون بتدخلوا بحساب بستان',2.4)};
  el.querySelector('#jfree').onclick=()=>{SFX.ui();el.querySelector('#j1').hidden=true;el.querySelector('#j2').hidden=false;el.querySelector('#jp').focus()};
  el.querySelector('#jsk').onclick=()=>{SFX.ui();S.joined=1;save();el.classList.remove('in');setTimeout(()=>el.remove(),400);setTimeout(tutStart,QA?0:1500)};
  el.querySelector('#j2').onsubmit=e=>{e.preventDefault();const v=id=>el.querySelector(id).value.trim();if(!el.querySelector('#jy').checked)return;
    done('game',{name:v('#jk').slice(0,20)||'ليان',grade:+v('#jg')||3,boy:el.querySelector('input[name=js]:checked').value==='b'})}};
/* --- caravan & guest --- */
let cart=null,guest=null;
const CARTP=[[806,925],[806,800],[806,705],[812,612]],GUESTP=[[806,705],[862,702],[922,690],[968,676]];
const polyAt=(P,u)=>{const seg=[];let L=0;for(let i=0;i<P.length-1;i++){const l=Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]);seg.push(l);L+=l}let d=u*L;for(let i=0;i<seg.length;i++){if(d<=seg[i]||i===seg.length-1){const t=Math.min(1,d/seg[i]);return[lerp(P[i][0],P[i+1][0],t),lerp(P[i][1],P[i+1][1],t),P[i+1][0]-P[i][0]]}d-=seg[i]}};
const startCart=()=>{if(cart||scene!=='village')return;cart={u:0,ph:'in',t:0,x:806,y:925,walk:0,gift:RK[R(0,3)],from:['الخليل','نابلس','جنين','غزة','يافا','بيت لحم'][R(0,5)]};toastMsg(`في قافلة جاية من ${cart.from}!`,2.4);if(!busy&&!sheetOpen())camTo(806,690,Math.max(cam.z,zStart()),1.1);tone(520,0,.12,'triangle',.1);tone(660,.13,.14,'triangle',.1)};
const startGuest=()=>{if(guest||!S.lv.guesthouse||S.broken.guesthouse||!inStage('guesthouse'))return;guest={c:'mg',g:1,u:0,ph:'walk',x:806,y:705,face:1,walk:0,stop:0,th:0};toastMsg('في ضيف جاي عالمضافة');if(!busy&&!sheetOpen()&&scene==='village')camTo(900,600,cam.z,1.2)};
const cartGift=()=>{const c=cart,r=c.gift,amt=15;S.res[r]+=amt;pend[r]+=amt;save();const [sx,sy]=w2s(c.x,c.y-50);floatTxt(c.x,c.y-80,plus(amt)+' '+RES[r].n);sparkles(c.x,c.y-40,12,160);
  flyIcons(6,'icon_'+r,[sx,sy],()=>chipPos(r),amt,f=>{pend[r]-=f.v;chipPop[r]=1;SFX.coin(f.i)});toastMsg(`القافلة جابت ${ar(amt)} ${RES[r].n} هدية من ${c.from}`,2.6)};
const storyUpdate=dt=>{MK.t+=dt;
  if(cart){const c=cart;if(c.ph==='in'){c.u=Math.min(1,c.u+dt/6.5);c.walk+=dt*9;if(c.u>=1){c.ph='stop';c.t=0;cartGift()}}else if(c.ph==='stop'){c.t+=dt;if(c.t>2.4)c.ph='out'}else{c.u=Math.max(0,c.u-dt/6);c.walk+=dt*9;if(c.u<=0){cart=null;startGuest()}}
    if(cart){const [x,y]=polyAt(CARTP,cart.u);cart.x=x;cart.y=y}}
  if(guest&&guest.ph!=='in'){const g=guest;g.u=g.ph==='walk'?Math.min(1,g.u+dt/5):Math.max(0,g.u-dt/5);g.walk+=dt*9;const [x,y,dx]=polyAt(GUESTP,g.u);g.face=(g.ph==='walk'?1:-1)*(dx>=0?1:-1);g.x=x;g.y=y;
    if(g.ph==='walk'&&g.u>=1){g.ph='in';g.walk=0;if(scene==='village')speak('إجا ضيف عالمضافة! بدّه يحكيلنا حكاية.',{pose:'cheer',act:guestStory,actT:'اسمعي الحكاية',dur:9})}
    else if(g.ph==='leave'&&g.u<=0)guest=null}};
const drawCart=()=>{const c=cart;ctx.save();ctx.translate(c.x,c.y);ctx.scale(c.ph==='out'?-1.2:1.2,1.2);const sw=c.ph==='stop'?0:Math.sin(c.walk);
  ctx.fillStyle='rgba(30,20,0,.25)';ctx.beginPath();ctx.ellipse(8,0,60,9,0,0,7);ctx.fill();
  ctx.fillStyle='#a8733f';ctx.strokeStyle='#4a2f12';ctx.lineWidth=2;ctx.fillRect(8,-34,48,20);ctx.strokeRect(8,-34,48,20);
  ctx.fillStyle='#e8d9b5';ctx.beginPath();ctx.ellipse(20,-41,11,9,0,0,7);ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(39,-42,12,10,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#4a7a2a';ctx.beginPath();ctx.ellipse(52,-39,7,6,0,0,7);ctx.fill();ctx.fillStyle='#e8892b';ctx.beginPath();ctx.arc(30,-50,5,0,7);ctx.fill();
  ctx.strokeStyle='#6b421c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(8,-24);ctx.lineTo(-14,-26);ctx.stroke();
  ctx.save();ctx.translate(32,-10);ctx.rotate(-c.walk*.5);ctx.strokeStyle='#4a2f12';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,11,0,7);ctx.stroke();ctx.lineWidth=2;for(let j=0;j<4;j++){ctx.rotate(Math.PI/4);ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(10,0);ctx.stroke()}ctx.restore();
  ctx.strokeStyle='#5f5a55';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-36,-20);ctx.lineTo(-36+sw*4,0);ctx.moveTo(-28,-20);ctx.lineTo(-28-sw*4,0);ctx.moveTo(-14,-20);ctx.lineTo(-14+sw*4,0);ctx.moveTo(-6,-20);ctx.lineTo(-6-sw*4,0);ctx.stroke();
  ctx.fillStyle='#8d8a86';ctx.strokeStyle='#4f4a45';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(-21,-27,19,10,0,0,7);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-35,-31);ctx.lineTo(-45,-43);ctx.lineTo(-39,-47);ctx.lineTo(-29,-35);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(-49,-43,8.5,5.5,-.5,0,7);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.ellipse(-42,-55,2.6,7.5,-.25,0,7);ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(-37,-54,2.6,7.5,.2,0,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#111';ctx.beginPath();ctx.arc(-49,-45,1.4,0,7);ctx.fill();ctx.fillStyle='#b8162e';ctx.fillRect(-27,-37,13,10);ctx.fillStyle='#e0a91c';ctx.fillRect(-27,-29,13,2);
  ctx.strokeStyle='#4f4a45';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-2,-28);ctx.quadraticCurveTo(4+sw*2,-22,2,-14);ctx.stroke();ctx.restore();
  if(c.ph==='stop'){const [w2]=[0];ctx.save();ctx.translate(c.x,c.y-92+Math.sin(T*6)*4);ctx.fillStyle='#e0a91c';ctx.beginPath();ctx.arc(0,0,16,0,7);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff6e2';ctx.stroke();const im=IM['icon_'+c.gift];if(im)ctx.drawImage(im,-13,-13,26,26*im.height/im.width);ctx.restore()}};
const STORIES=[['أبو محمود جاي من نابلس، وجاب معه كنافة للمضافة. حكى إنه بيصحى كل يوم الساعة خمسة عشان يفتح محلّه قبل ما يطلع الشمس.','من وين إجا أبو محمود؟',['من نابلس','من الخليل','من يافا']],
  ['الخالة أم سامي جاية من الخليل. بتشتغل بالفخّار، وعملت للمضافة جرّة كبيرة إلها ثلاث إيدين.','شو بتشتغل أم سامي؟',['بالفخّار','بالخبز','بالخياطة']],
  ['عمّو يوسف صيّاد من غزة. طلع بالقارب الصبح بكّير، ورجع بسمك كثير، ووزّعه على الجيران قبل ما يتغدّى.','شو عمل عمّو يوسف بالسمك؟',['وزّعه على الجيران','رجّعه للبحر','باعه كله بالسوق']]];
const guestStory=()=>{if(!guest||guest.ph!=='in')return toastMsg('ما في ضيف هلأ');const st=STORIES[S.guests%STORIES.length];
  sheet('ضيف المضافة',IMGP(sprName('guesthouse')),'<div class="meta"><span class="pill">عربي: قراءة وفهم</span><span class="pill">'+plus(20)+' زيتون</span></div>',`<p class="story">${st[0]}</p>`,'');
  const o=shuffle(st[2].slice());let s=null;$('sh-b').innerHTML=`<p style="margin:4px 0 8px;font-weight:800">${st[1]}</p>`;const box=document.createElement('div');box.className='mcq';box.innerHTML=o.map((x,j)=>`<button data-j="${j}">${x}</button>`).join('');$('sh-b').appendChild(box);
  box.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{box.querySelectorAll('button').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');s=o[+b.dataset.j];SFX.tick()});
  $('sh-a').innerHTML='<button class="go" id="lk">تحقّقي</button>';setPose('think',99);
  $('lk').onclick=()=>{const f=$('sh-f');if(s===st[2][0]){f.className='fb good';f.innerHTML=`<img src="${IMGP('zaytoun_cheer')}" alt="">صح! الضيف انبسط وجاب هدية`;SFX.right();$('lk').disabled=true;
    setTimeout(()=>{closeSheet(true);S.guests++;S.res.olive+=20;save();earnFx('guesthouse',20,'olive');if(guest)guest.ph='leave';speak('الضيف شكرنا وقال: قريتكم بتشرّف!',{pose:'cheer'})},QA?0:900)}else{SFX.wrong();f.className='fb bad';f.innerHTML=`<img src="${IMGP('zaytoun_think')}" alt=""><span>${s?'ارجعي اقرئي الحكاية مرة ثانية.':'اختاري جواب أول.'}</span>`}}};
/* --- seasons: harvest 'awneh + winter well --- */
const fillWell=v=>{if(S.wellFull)return;S.wellFill=Math.min(100,(S.wellFill||0)+v);if(S.wellFill>=100){S.wellFull=1;S.res.water+=20;save();if(scene==='village'&&inStage('well')){earnFx('well',20,'water');toastMsg('البير تعبّى من الشتا! '+plus(20)+' مي',2.6)}else S.res.water-=0}};
const drawGauge=()=>{const b=B.well,x=b.x+96,y=b.y-8,h=92,f=clamp((S.wellFill||0)/100,0,1);ctx.save();ctx.fillStyle='rgba(30,20,0,.25)';rr(x-12,y-h+4,26,h,9);ctx.fill();ctx.fillStyle='#fff6e2';rr(x-13,y-h,26,h,9);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#8a5a2b';ctx.stroke();
  ctx.save();rr(x-9,y-h+4,18,h-8,6);ctx.clip();const g=ctx.createLinearGradient(0,y-h,0,y);g.addColorStop(0,'#8ecbff');g.addColorStop(1,'#2e78c2');ctx.fillStyle=g;const fy=y-4-(h-8)*f;ctx.fillRect(x-9,fy+Math.sin(T*3)*1.5,18,h);ctx.restore();
  ctx.translate(x,y-h-18);ctx.scale(1/cam.z*.9,1/cam.z*.9);txt('البير '+ar(Math.round(f*100))+'٪',0,0,{size:14,col:'#fff',stroke:'#1d4f8a',sw:4});ctx.restore()};
const chipOn=()=>scene==='village'&&(S.season==='harvest'||S.season==='winter');
const drawSeasonChip=y=>{if(scene!=='village')return;const se=S.season;let t,v,col;if(se==='harvest'){t=S.awnehDone?'المعصرة تعبّت زيت!':'عونة الصف لقطف الزيتون';v=(S.awneh||0)/500;col='#5b6b2a'}else if(se==='winter'){t=S.wellFull?'البير مليان!':'البير بيتعبّى من الشتا'+(S.inv.rain?'، والقناة بتسرّعه':'');v=(S.wellFill||0)/100;col='#2e78c2'}else return;
  const w=Math.min(250,vw-20),x=vw-10-w,h=42;ctx.save();creamPill(x,y,w,h,14,col);txt(t,x+w-14,y+14,{size:12.5,col:'#2b1d0e',align:'right'});ctx.fillStyle='#e2cc9c';rr(x+12,y+25,w-24,9,4.5);ctx.fill();ctx.fillStyle=col;rr(x+12,y+25,(w-24)*clamp(v,0,1),9,4.5);ctx.fill();
  txt(se==='harvest'?ar(Math.round(S.awneh||0))+' / '+ar(500)+' كيلو':ar(Math.round(v*100))+'٪',x+40,y+14,{size:11.5,col,align:'center'});ctx.restore()};
const awnehAdd=v=>{if(S.awnehDone)return;S.awneh=Math.min(500,(S.awneh||0)+v);if(S.awneh>=500){S.awnehDone=1;S.res.olive+=30;save();setTimeout(()=>{earnFx('olive_press',30,'olive');showReward('olive_press','المعصرة تعبّت!','عونة الصف قطفت ٥٠٠ كيلو زيتون، وطلع زيت لكل القرى. '+plus(30)+' زيتون.')},QA?0:1200)}};
/* --- alliance: weekly project, gift, async duel --- */
const BAY={x:560,y:300};
const PRJ={bridge:{n:'جسر الوادي',done:'الجسر انبنى!',res:'stone',goal:1200,key:'goal',d:'نوصّل قرى الشرق بقرى الغرب.'},bayader:{n:'بيدر الصف',done:'البيدر جاهز!',res:'water',goal:800,key:'bay',d:'نسقي القمح ونبني بيدر يدرس عليه الصف كله.'}};
const drawBayader=()=>{const p=Math.min(1,S.bay/PRJ.bayader.goal);ctx.save();ctx.translate(BAY.x,BAY.y);ctx.fillStyle='rgba(30,20,0,.22)';ctx.beginPath();ctx.ellipse(4,4,74,24,0,0,7);ctx.fill();ctx.fillStyle='#d9c7a0';ctx.beginPath();ctx.ellipse(0,0,72,24,0,0,7);ctx.fill();ctx.strokeStyle='#8a6a3b';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle='rgba(138,106,59,.5)';ctx.lineWidth=1.5;for(let i=0;i<14;i++){const a=i/14*Math.PI*2;ctx.beginPath();ctx.moveTo(Math.cos(a)*40,Math.sin(a)*13);ctx.lineTo(Math.cos(a)*70,Math.sin(a)*23);ctx.stroke()}
  const n=Math.floor(p*5+.001);const pos=[[-40,-2],[38,-4],[0,8],[-14,-12],[18,-14]];for(let i=0;i<n;i++)drawHay(pos[i][0],pos[i][1],.45);ctx.restore()};
const addFeed=(v,t)=>{S.feed=[[v,t],...(S.feed||[])].slice(0,8);save()};
const projSheet=()=>{const rows=Object.keys(PRJ).map(id=>{const p=PRJ[id],v=S[p.key],on=S.project===id;return `<li class="${on?'on':''}"><img src="${IMGP('icon_'+p.res)}" alt=""><div><b>${p.n}</b><small>${p.d}</small><div class="bar"><span style="width:${Math.min(100,v/p.goal*100)}%"></span></div><small>${ar(v)} من ${ar(p.goal)} ${RES[p.res].n}</small></div>${on?'<span class="pill">مشروع الأسبوع</span>':`<button data-p="${id}">صوّتي إله</button>`}</li>`}).join('');
  const p=PRJ[S.project];
  sheet('مشروع الأسبوع',IMGP('guesthouse_lv3'),'<div class="meta"><span class="pill">تحالف الزيتونة</span><span class="pill">باقي ٣ أيام</span></div>','كل أسبوع الصف بيصوّت على مشروع واحد، وكل واحد بيساهم من الموارد اللي ربحها بدروسه.',
  `<ul class="list prj">${rows}</ul><button class="go" id="give">ساهمي بـ${ar(20)} ${RES[p.res].n} لـ${p.n}</button>`);
  $('sh-a').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{S.project=b.dataset.p;save();SFX.ui();addFeed('me',`ليان صوّتت لمشروع ${PRJ[S.project].n}`);projSheet()});
  $('give').onclick=()=>{closeSheet(true);contribute()}};
const giftSheet=()=>{if(S.helped)return toastMsg(S.salmaFixed?'سلمى صلّحت البير. هديتك شجّعتها!':'هديتك وصلت، وسلمى بتشتغل على درسها.');if(scene!=='alliance'){goScene('alliance');return setTimeout(giftSheet,QA?0:1300)}
  sheet('هدية لقرية سلمى',IMGP('well_ruined'),'<div class="meta"><span class="pill">البير عند سلمى خرب</span></div>','الهدية بتشجّع سلمى بس ما بتصلّح عنها، هي بتصلّح البير بدرسها. اختاري شو تبعتيلها:',
  `<div class="gift">${RK.map(r=>`<button data-r="${r}" ${S.res[r]<10?'disabled':''}>${ico(r)}<span>${ar(10)} ${RES[r].n}</span></button>`).join('')}</div>`);
  $('sh-a').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const r=b.dataset.r,q=MCQ.science[R(0,MCQ.science.length-1)];askMCQ('قبل ما تبعتي: سؤال مراجعة',q[0],q[1],'صح! الهدية طالعة',()=>sendGift(r))})};
const sendGift=r=>{S.res[r]-=10;S.gifts++;S.helped=1;save();addFeed('me',`ليان بعتت ${ar(10)} ${RES[r].n} هدية لسلمى`);caravan={a:VIL[0],b:VIL[4],icon:'icon_'+r,t:0,d:RM?.3:2.2,done:()=>{sparkles(VIL[4].x,VIL[4].y-60,20,200);SFX.build();toastMsg('وصلت الهدية! سلمى رح تصلّح البير بدرسها',2.6);
    setTimeout(()=>{S.salmaFixed=1;S.res.stamp+=5;save();addFeed('salma','سلمى صلّحت البير بدرس علوم. شكرًا ليان!');if(scene==='alliance'){pend.stamp+=5;const [sx,sy]=w2s(VIL[4].x,VIL[4].y-60);flyIcons(5,'icon_stamp',[sx,sy],()=>chipPos('stamp'),5,ff=>{pend.stamp-=ff.v;chipPop.stamp=1;SFX.coin(ff.i)})}toastMsg('سلمى صلّحت البير! وبعتتلك ٥ طوابع شكر',2.8)},QA?0:6000)}};camTo(800,380,zMin(),1)};
const wk=()=>Math.floor(Date.now()/6048e5);
const seeded=s=>()=>{s=(s*9301+49297)%233280;return s/233280};
const duelQs=()=>{const r=seeded(wk()*31+7);return Array.from({length:5},()=>[2+Math.floor(r()*8),2+Math.floor(r()*8)])};
const omarRec=()=>{const r=seeded(wk()*17+3);return duelQs().map(([a,b])=>{const ok=r()<.7;return{ans:ok?a*b:a*b+(r()<.5?a:-b),t:3+Math.floor(r()*6)}})};

/* ---------------- boot ---------------- */
const FIRST=['village_base','village_base_night','panel_wood','button_green','banner_ribbon',...RK.map(k=>'icon_'+k),'icon_star','zaytoun_mascot','zaytoun_cheer','zaytoun_think','zaytoun_sad',...KEYS.flatMap(k=>[sprName(k),k+'_lv1']),'guesthouse_lv3','well_lv3'];
const boot=async()=>{resize();prerender();let done=0;const need=[...new Set(FIRST)];
  const fontP=(async()=>{try{if(document.fonts&&document.fonts.load){await Promise.race([Promise.all([document.fonts.load('800 20px "Baloo Bhaijaan 2"','قريتي'),document.fonts.load('600 20px "Baloo Bhaijaan 2"','قريتي')]),new Promise(r=>setTimeout(r,2500))])}}catch(e){}})();
  await Promise.all(need.map(n=>loadImg(n).then(()=>{done++;const b=$('lbar');if(b)b.style.width=(done/need.length*100)+'%'})));await fontP;
  cutTrees();KEYS.forEach(k=>{nightOf(sprName(k))});
  // rest in background
  ALL.forEach(n=>{if(!IM[n])loadImg(n)});
  if(window.QARYATI_EXTRA_ART)window.QARYATI_EXTRA_ART.forEach(n=>{if(!IM[n])loadImg(n)});
  cam.z=Math.min(zMax(),zStart()*1.9);cam.x=806;cam.y=440;const zt=zStart();
  $('loader').classList.add('out');setTimeout(()=>{const l=$('loader');if(l)l.remove()},600);
  started=true;if(!LIVE&&!S.joined&&!QA)setTimeout(joinScreen,700);camTo(806,470,zt,RM?.01:2.1,E.inOut);setTimeout(()=>{setPose('cheer',2);Z.jump=1;if(LIVE){const nm=window.BUSTAN_LIVE.name||'';speak(`أهلا${nm?' '+nm:''}! هاي ${VS.stage==='hakoura'?'حاكورتك':'قريتك'}، وبتكبر من ${GAME?'التمرين':'دروسك والتمرين'} بكل المواد.`,{dur:5});liveWelcome()}else speak(S.seen?'أهلا ليان! رجعتِ للقرية.':'أهلا ليان! هاي قريتك. اكبسي على أي مبنى.',{dur:5});SFX.build()},QA?0:1500)};
  setTimeout(()=>{if(!document.getElementById('join')&&!hkTour())tutStart()},QA?0:4200);if(!LIVE)badgeCheck(true);
const start=d=>{if(d&&d.lv)S=d;RK.forEach(r=>shown[r]=S.res[r]);shownLv=totalLv();boot()};
window.__qa={errRec,errList,errBind,sparkles,pcount:()=>[P.length,SP.length,WX.length,FT.length],get LIVE(){return LIVE},badges,badgeSheet,badgeCheck,seasonMission,decorSheet,buyDecor,howSheet,closeSheet,pjLoad,projectLive,get PJ(){return PJ},streakInfo,weakIn,hkTour,allQ,smartReview,smartItems,askSheet,sayQ,get recent(){return recent},tutStart,tutNext,get tut(){return tut},ERR,gx,parentGate,parentReport,joinScreen,logQ,reportData,practiceSheet,parentGateLive,parentReportLive,get VS(){return VS},liveRefresh,liveMenu,liveAct,seasonStart,stageSheet,setStage,startCart,startGuest,guestStory,marketDay,unitTest,labSheet,labQ,buildInv,giftSheet,projSheet,condOf,INVS,STALLS,get cart(){return cart},get guest(){return guest},get fogK(){return fogK},awnehAdd,fillWell,get LOW(){return LOW},get cur(){return cur},get S(){return S},get cam(){return cam},get scene(){return scene},get menu(){return menu},get reward(){return reward},get busy(){return busy},BS,B,Z,UI:()=>UI,frame,down,move,up,wheel,tapWorld,w2s,openMenu,menuAct,lesson,check,skipTime,goScene,contribute,helpSalma,duel,feedSheet,howSheet,quickLesson,resize,get intro(){return intro},set intro(v){intro=v},hint,setNight:v=>{S.night=v},get nightK(){return nightK},set nightK(v){nightK=v},closeSheet,showReward};
requestAnimationFrame(frame);
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
}
