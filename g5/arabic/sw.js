// عامل الخدمة: الملفّات الأساسيّة تُحفظ عند التّثبيت، وصفحات الكتاب والصّوت تُحفظ عند أوّل عرض (أو دفعة واحدة من زرّ «حفظ للعمل دون اتّصال»).
const V='g5ar-20261029sim5-20261029sim5-20261029sim5-20261029sim7-20261029sim7-20261030p2-q10ar5-arx5-20261030gst1-20261030gst2-20261030gst2b-20261030sync1-20261031lock1-20261101n07-merge234-20261104ar1-rl2-20261104imp1-tw1-20261104sp1-20261104sp2-20261105wu1-bn1-ft1-hl1-dt1-cc1-cc1-nv37-nv37-ei1-ei2-sc1-rp1-lo1-lo1-lo2-fx1-fx1-tg1-tg1-em1-mot1-a11y13-nav2-20261111nav1-20261123seo1-20261124seo2-20261124seo3-ui1-20261210seo4-g5ui7-20261216own1-20261216pilot1-20261216pilot5-cf1-sk1-ln1-fq1-20261216pilot6-eu1-qb1-dc1-dc2-ux1-ad1-ad2-rv1-rv2-br1-hb1-pg2-sc3-pr6-nm1-lm3-lm4-lm5',PRE='g5ar-',F=["../../assets/comfort.css?v=nav2sc3","../../assets/engine/pilot.js?v=eu1dc1br1hb1pg2","../../assets/engine/tokens.css?v=engine1","../../assets/engine/components.css?v=engine1","../../assets/engine/engine.css?v=eu1hb1","../../assets/engine/adapters.js?v=engine1","../../assets/engine/engine.js?v=eu1dc1br1hb1pg2","manifest.json","favicon.svg","favicon-32.png","apple-touch-icon.png","../../profiles.js?v=em1sk1ln2pg2pr6nm1","../../journal.js?v=ln2pg2sc3","../../learner.js?v=ln2pg2sc3","../../learner-index.js?v=ln2pg2sc3","../../problem.js?v=em1sk1ln2pg2pr6nm1","../../report-log.js?v=20261104rl2pg2","../../sync.js?v=em1sk1ln1ux1ad1pg2sc3pr6","../../shell.js?v=em1sk1ln2pg2sc3","../../shell.css?v=em1sk1ln1sc3","../../g6/math/img/rank-1.webp","../../g6/math/img/rank-2.webp","../../g6/math/img/rank-3.webp","../../g6/math/img/rank-4.webp","../../g6/math/img/rank-5.webp","../../g6/math/img/rank-6.webp","../../g6/math/img/rank-7.webp","../../g6/math/img/rank-8.webp","../../g8/math/img/zaytoun-garden-v2.webp","./","audio-ar.js?v=20261104ar1","fonts/OFL.txt","fonts/baloo-arabic.woff2","fonts/cairo-arabic.woff2","fonts/cairo-latin.woff2","../../g6/arabic/fonts/naskh.woff2","icon-192.png","icon-512.png","img/zaytoun-celebrate.webp?v=sp1","img/zaytoun-discovery-v2.webp?v=sp1","img/zaytoun-encourage.webp?v=sp1","img/zaytoun-read.webp?v=sp1","img/zaytoun-teacher.webp?v=sp1","img/zaytoun-think.webp?v=sp1","img/zaytoun-welcome.webp?v=sp1","index.html","manifest.webmanifest","content.js?v=q10ar5-cf1","../../live-merge.js?v=lm5","core.css?v=ui1","core.js?v=a11y13dc1dc2ux1sc3","explore.js?v=20261104sp2-g5ui7ad1ad2sc3lm5","explore.css?v=20261029sim5-g5ui7","mgen.js?v=20261104imp1","qbank-ai.js?v=qb1","les.js?v=20261104ar1-fq1-qb1ux1lm4","arx.js?v=arx5sc3","labdata.js?v=20261029sim5","lab.js?v=20261029sim5sc3","adv.js?v=20261029sim5sc3lm5","../../assets/brand/logo-mascot-sm.webp","media.js"];
// نبحث في ذاكرات هذه المادة وحدها (الأساسية والوسائط)، والرابط المطابق أولًا: ذاكرات أخرى في الموقع (مثل entrysub لعامل الجذر) قد تحمل نسخة قديمة من الملف نفسه بـ ?v= مختلف.
const ownMatch=async(q,o)=>{const p=V.slice(0,V.indexOf('-')+1),ns=(await caches.keys()).filter(n=>n.startsWith(p));for(const opt of o&&o.ignoreSearch?[undefined,o]:[o])for(const n of ns){const r=await (await caches.open(n)).match(q,opt);if(r)return r}};
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k.startsWith(PRE)&&!k.endsWith('-media')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// لا نقبل إلا فهرس هذه المادة، ونبقي المهمة حيّة حتى تنتهي رسالتها الأخيرة.
self.addEventListener('message',e=>{const d=e.data;if(!d||d.type!=='cache-media'||typeof d.token!=='string'||!d.token||d.token.length>100||!e.source)return;
 e.waitUntil((async()=>{let total=0,saved=0;const tell=(done,error)=>{try{e.source.postMessage({type:'cache-media-progress',token:d.token,total,saved,remaining:total-saved,done,error:!!error})}catch(e){}};
  try{const base=new URL('./',self.registration.scope),client=new URL(e.source.url);if(client.origin!==base.origin||!client.pathname.startsWith(base.pathname))throw Error('client');
   const indexURL=new URL('media.js',base).href,core=await caches.open(V),index=await core.match(indexURL);let text;
   if(index)text=await index.text();else{const abort=new AbortController();let timer;try{text=await Promise.race([fetch(indexURL,{cache:'reload',signal:abort.signal}).then(r=>{if(!r.ok)throw Error('index');return r.text()}),new Promise((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error('index timeout'))},45000)})])}finally{clearTimeout(timer)}}
   const match=text.match(/^\s*window\.MEDIA\s*=\s*(\[[\s\S]*\]);?\s*$/);if(!match)throw Error('index');
   const files=JSON.parse(match[1]);if(!Array.isArray(files)||!files.length)throw Error('index');
   const urlOf=u=>{if(typeof u!=='string')throw Error('path');const x=new URL(u,base);if(x.origin!==base.origin||!x.pathname.startsWith(base.pathname)||!/^\/(?:bookimg|audio)\//.test(x.pathname.slice(base.pathname.length-1))||x.search||x.hash)throw Error('path');return x.href};
   const allowed=new Set(files.map(urlOf));if(!Array.isArray(d.files))throw Error('files');const requested=[...new Set(d.files.map(urlOf))];if(requested.length!==allowed.size||requested.some(u=>!allowed.has(u)))throw Error('files');
   total=requested.length;const c=await caches.open(PRE+'media');tell(false);let next=0;
   async function download(){while(next<total){const url=requested[next++];try{if(!await c.match(url)){const abort=new AbortController();let timer;try{await Promise.race([c.add(new Request(url,{cache:'reload',signal:abort.signal})),new Promise((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error('timeout'))},45000)})])}finally{clearTimeout(timer)}}saved++}catch(e){}tell(false)}}
   await Promise.all(Array.from({length:Math.min(4,total)},download));tell(true,saved!==total);
  }catch(e){tell(true,true)}
 })())});
importScripts('../../live-sw.js?v=1');
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;if(self.LIVE(e))return;
 const p=new URL(e.request.url).pathname;const media=/\/(bookimg|audio)\//.test(p);
 const network=()=>fetch(e.request).then(res=>{if(res.ok){const copy=res.clone();caches.open(media?PRE+'media':V).then(c=>c.put(e.request,copy))}return res});
 const cached=()=>ownMatch(e.request,{ignoreSearch:true});
 if(e.request.mode==='navigate'){
  e.respondWith(new Promise(res=>{let done=false;const fb=()=>cached().then(r=>r||ownMatch('./index.html')).then(r=>{if(!done&&r){done=true;res(r)}});const t=setTimeout(fb,3500);
   network().then(r=>{clearTimeout(t);if(!done){done=true;res(r)}}).catch(()=>{clearTimeout(t);fb().then(()=>{if(!done){done=true;res(Response.error())}})})}));
 }else if(/\.(?:js|css)$/.test(p)){
  e.respondWith(cached().then(r=>{const n=network().catch(()=>null);if(r){e.waitUntil(n);return r}return n.then(x=>x||Response.error())}));
 }else e.respondWith(cached().then(r=>r||network()).catch(()=>Response.error()));
});

