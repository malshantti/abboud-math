/* فحص زيتون للقراءة: البصمة والحدود، قاعدة التوقف، WCPM، الصوت المشكّل، الكلمات المخترعة، روابط الخطة، وحجم الصفحة. */
'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..'),M=require('../mostawa/items.js'),S=require('../mostawa/score.js'),AU=require('../g1/shared/audio.js');
let n=0;const ok=(c,m)=>{assert(c,m);n++;};const eq=(a,b,m)=>{assert.deepStrictEqual(a,b,m);n++;};
/* 1) البصمة: الحالات الخمس والحدود */
eq(S.STRONG,0.7,'STRONG');eq(S.WEAK,0.5,'WEAK');
eq(S.profile(0.9,0.9).key,'fluent','strong+strong');
eq(S.profile(0.2,0.9).key,'decode','weak dec + strong comp');
eq(S.profile(0.9,0.2).key,'comp','strong dec + weak comp');
eq(S.profile(0.2,0.2).key,'foundation','weak+weak');
eq(S.profile(0.6,0.9),{key:'growing',weakest:'dec'},'middle dec');
eq(S.profile(0.9,0.6),{key:'growing',weakest:'comp'},'middle comp');
eq(S.profile(0.6,0.55),{key:'growing',weakest:'comp'},'both middle, weakest comp');
eq(S.profile(0.7,0.7).key,'fluent','0.7 exactly is strong');
eq(S.profile(0.69999,0.7).key,'growing','just under 0.7 is not strong');
eq(S.profile(0.5,0.5).key,'growing','0.5 exactly is not weak');
eq(S.profile(0.49999,0.7).key,'decode','just under 0.5 is weak');
eq(S.profile(0.7,0.49).key,'comp','0.7 / 0.49');
eq(S.profile(0.5,0.7).key,'growing','0.5 dec with strong comp is middle');
eq(S.profile(0.49,0.49).key,'foundation','both under 0.5');
for(const k of ['fluent','decode','comp','foundation','growing'])ok(M.profiles[k]&&M.profiles[k].t&&M.profiles[k].d,'Profile text '+k);
/* 2) قاعدة التوقف */
const T=true,F=false;
eq(S.shouldStop([F,F]),false,'two wrong: continue');
eq(S.shouldStop([F,F,F]),true,'three wrong in a row: stop');
eq(S.shouldStop([T,F,F,F]),true,'three wrong after a right: stop');
eq(S.shouldStop([T,F,F,T,F,F]),false,'never three in a row');
eq(S.shouldStop([T,T,T,T,T,T,T,T,F,F,F]),true,'late run of three stops');
eq(S.shouldStop([F,T,F,F]),false,'one right in first four: continue');
eq(S.shouldStop([F,F,T]),false,'right on third');
/* محاكاة: قسم من 12 بندًا يتوقف ويحسب البنود غير المعروضة صفرًا */
{const ans=[];const truth=[T,F,F,F,T,T,T,T,T,T,T,T];for(const a of truth){ans.push(a);if(S.shouldStop(ans))break;}eq(ans.length,4,'stops at item 4');eq(S.ratio(ans,12),1/12,'unattempted count as wrong');}
eq(S.skipA4({A1:0.4,A2:0.3}),true,'A1 and A2 under 50% skip A4');eq(S.skipA4({A1:0.5,A2:0.3}),false,'A1 at 50% keeps A4');eq(S.skipA4({A1:0.2,A2:0.6}),false,'A2 over 50% keeps A4');
/* 3) WCPM */
eq(S.wcpm(0,0,60),0,'zero words');eq(S.wcpm(0,3,60),0,'zero words with marks');eq(S.wcpm(40,4,60),36,'40-4 in 60s');eq(S.wcpm(30,0,30),60,'30 in 30s');eq(S.wcpm(10,15,60),0,'errors never negative');eq(S.wcpm(20,2,0),0,'zero time');eq(S.wcpm(31,1,45),40,'rounded');
/* زمن الحساب: الزمن الفعلي فقط عند إكمال النص، وإلا الدقيقة كاملة (لا تضخّم عند «انتهى» المبكر) */
eq(S.readSeconds(12,30,3),60,'stopped early mid-passage: full minute');eq(S.readSeconds(30,30,40),40,'finished passage in 40s: real time');
eq(S.readSeconds(30,30,0),60,'finished with no time: full minute');eq(S.readSeconds(30,30,90),60,'never above 60');eq(S.readSeconds(0,30,5),60,'no words: full minute');
{const none=k=>Array(k==='A5'?6:M[k].length).fill(false);const L0=M.B[0].text.split(/\s+/).length;
 const early=S.evaluate({answers:{A1:none('A1'),A2:none('A2'),A3:none('A3'),A4:none('A4'),A5:none('A5')},skipped:{},B:{index:0,reached:12,errors:2,seconds:3}},M);
 eq(early.wcpm,10,'12 words, 2 errors, «انتهى» after 3s mid-passage → 10 wcpm, not 200');
 const fin=S.evaluate({answers:{A1:none('A1'),A2:none('A2'),A3:none('A3'),A4:none('A4'),A5:none('A5')},skipped:{},B:{index:0,reached:L0,errors:0,seconds:30}},M);
 eq(fin.wcpm,L0*2,'whole first passage in 30s → double the word count');}
/* اختيار النص والمستوى والفكّ */
eq(S.passageIndex(0.49),0,'<50% first');eq(S.passageIndex(0.5),1,'50% second');eq(S.passageIndex(0.8),1,'80% second');eq(S.passageIndex(0.81),2,'>80% third');
ok(Math.abs(S.decoding({A2:1,A3:0,A4:0})-0.2)<1e-9,'A2 weighs less');ok(Math.abs(S.decoding({A2:0,A3:1,A4:1})-0.8)<1e-9,'A3+A4');
eq(S.level({}),0,'لم يبدأ');eq(S.level({A1:0.7}),1,'حروف');eq(S.level({A1:1,A2:0.7}),2,'مقاطع');eq(S.level({A1:1,A2:1,A3:0.8,A4:0.6}),3,'كلمات');
eq(S.level({A3:0.8,A4:0.8,passage:{level:1,score:0.7}}),4,'فقرة');eq(S.level({A5:0.7,passage:{level:3,score:0.9}}),5,'قصة');eq(S.level({A5:0.6,passage:{level:3,score:0.9}}),4,'قصة تحتاج فهمًا');eq(M.ladder.length,6,'6 rungs');
/* تقييم كامل */
{const all=k=>Array(k==='A5'?6:M[k].length).fill(true);const r=S.evaluate({answers:{A1:all('A1'),A2:all('A2'),A3:all('A3'),A4:all('A4'),A5:all('A5')},skipped:{},B:{index:2,reached:60,errors:3,seconds:60}},M);
 eq(r.profile.key,'fluent','all right is fluent');eq(r.wcpm,57,'wcpm');eq(r.level,5,'57/78 ≥ 0.7 on the story text with strong comprehension → قصة');
 const r2=S.evaluate({answers:{A1:all('A1'),A2:all('A2'),A3:all('A3'),A4:all('A4'),A5:all('A5')},skipped:{},B:{index:2,reached:50,errors:3,seconds:60}},M);eq(r2.level,3,'47/78 < 0.7 → كلمات');eq(r2.wcpm,47,'wcpm 47');
 const z=S.evaluate({answers:{A1:[F,F,F],A2:[F,F,F],A3:[F,F,F],A5:[F,F,F]},skipped:{A4:true},B:{index:0,reached:0,errors:0,seconds:60,none:true}},M);eq(z.profile.key,'foundation','all wrong');eq(z.level,0,'not started');eq(z.wcpm,0,'none');}
ok(/^[A-HJ-NP-Z2-9]{4}$/.test(S.code()),'4-char code');ok(S.dueRetest(Date.now()-28*864e5,Date.now())&&!S.dueRetest(Date.now()-27*864e5,Date.now()),'retest after 28 days');
/* 4) المحتوى: العدد، draft، والتشكيل التام، والصوت */
eq(M.A1.length,12,'A1 12');eq(M.A2.length,10,'A2 10');eq(M.A3.length,10,'A3 10');eq(M.A4.length,10,'A4 10');eq(M.A5.length,2,'A5 2 stories');eq(M.B.length,3,'B 3');eq(M.C.length,3,'C 3');
const words=t=>t.split(/\s+/).filter(w=>/[\u0621-\u064a]/.test(w)).length;
ok(Math.abs(words(M.A5[0].say)-40)<=5,'story a ~40 words');ok(Math.abs(words(M.A5[1].say)-70)<=5,'story b ~70 words');
[30,50,80].forEach((w,i)=>ok(Math.abs(words(M.B[i].text)-w)<=5,'B'+(i+1)+' ~'+w+' words'));
M.A5.forEach(s=>{eq(s.qs.length,3,'3 questions');s.qs.forEach(q=>ok(q.choices.length>=3&&q.choices.every(c=>c.pic&&c.say),'Pictured, heard choices '+q.id));});
for(const k of ['A1','A2','A4'])M[k].forEach(it=>{eq(it.choices.length,4,'4 choices '+it.id);ok(it.choices.includes(it.answer),'answer in choices '+it.id);eq(new Set(it.choices).size,4,'distinct '+it.id);});
/* الصور تظهر على الهواتف القديمة: لا إيموجي من يونيكود 9 فما بعد (U+1F985 وما فوقه، مثل 🦆 و🫒)، وكل 'svg:<اسم>' له رسم في mostawa.js */
{const app=fs.readFileSync(path.join(root,'mostawa/mostawa.js'),'utf8');const pics=[];M.A3.forEach(it=>it.choices.forEach(c=>pics.push([it.id,c.pic])));M.A5.forEach(s=>s.qs.forEach(q=>q.choices.forEach(c=>pics.push([q.id,c.pic]))));
 pics.forEach(([id,p])=>{const m=/^svg:([a-z]+)$/.exec(p);if(m)ok(new RegExp('\\b'+m[1]+":'<svg").test(app),'Drawn picture exists for '+p+' in '+id);
  else ok([...p].every(ch=>ch.codePointAt(0)<0x1F985),'Old-phone-safe emoji in '+id+': '+p);});}
M.A3.forEach(it=>{eq(it.choices.length,3,'3 pictures '+it.id);ok(!('say' in it),'A3 word has no sound '+it.id);});
const items=[].concat(M.A1,M.A2,M.A3,M.A4,M.A5,M.A5.flatMap(s=>s.qs),M.B,M.C);items.forEach(it=>eq(it.draft,true,'draft:true '+(it.id||'')));
const H=/[\u064B-\u0652]/;
/* مشكّل تشكيلًا تامًّا: كل حرف عليه حركة، إلا حروف المدّ والألف ولام «ال» الشمسية. */
function unvoweled(t){const out=[];for(const raw of t.split(/\s+/)){const ch=[...raw.replace(/[^\u0621-\u0652]/g,'')];
  for(let i=0;i<ch.length;i++){const c=ch[i];if(H.test(c)||/[اىآ]/.test(c)||H.test(ch[i+1]||''))continue;let lh='';for(let j=i-1;j>=0;j--){if(ch[j]==='ّ')continue;lh=ch[j];break;}
   if((c==='و'&&lh==='ُ')||(c==='ي'&&lh==='ِ'))continue;if(c==='ل'&&ch[i-1]==='ا'&&(ch[i+2]==='ّ'||ch[i+3]==='ّ'))continue;out.push(raw);break;}}return out;}
const heard=[];(function walk(x){if(Array.isArray(x))return x.forEach(walk);if(x&&typeof x==='object'){if(typeof x.say==='string')heard.push(x.say);Object.values(x).forEach(walk);}})(M);
ok(heard.length>=60,'heard texts collected: '+heard.length);
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'mostawa/audio-index.js'),'utf8'),ctx);const IDX=ctx.window.G1_AUDIO_INDEX;
for(const t of heard){eq(unvoweled(t),[],'fully voweled: '+t);const f=IDX[AU.key(t,'ar')];ok(f,'has audio: '+t);const p=path.join(root,'g1/shared/audio',f+'.mp3');ok(fs.existsSync(p)&&fs.statSync(p).size>500,'clip exists: '+t);}
M.B.forEach(b=>eq(unvoweled(b.text),[],'passage voweled '+b.id));M.A3.forEach(a=>eq(unvoweled(a.word),[],'word voweled '+a.id));
const src=['mostawa/mostawa.js','mostawa/score.js','mostawa/items.js','mostawa/index.html'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
ok(!/speechSynthesis|SpeechSynthesis/.test(src),'No browser TTS');ok(!/sync\.js|profiles\.js/.test(fs.readFileSync(path.join(root,'mostawa/index.html'),'utf8')),'No sync.js/profiles.js');ok(!/ولي الأمر/.test(src),'Say الأهل');
/* 5) الكلمات المخترعة ليست كلمات حقيقية: كلمات البنود + realWords + نصوص عربية g1–g3 */
const strip=w=>w.replace(/[\u064B-\u0652\u0640]/g,'').replace(/[^\u0621-\u064a]/g,'').replace(/^(و|ف)?(ال)/,'');
const real=new Set(M.realWords.map(strip));
[].concat(M.A3.map(a=>a.word),M.A5.map(s=>s.say),M.A5.flatMap(s=>s.qs.flatMap(q=>[q.say].concat(q.choices.map(c=>c.say)))),M.B.map(b=>b.text)).join(' ').split(/\s+/).forEach(w=>{const s=strip(w);if(s)real.add(s);});
for(const d of ['g1/arabic','g2/arabic','g3/arabic'])for(const f of fs.readdirSync(path.join(root,d)).filter(f=>f.endsWith('.js')&&f!=='audio-index.js'))
  (fs.readFileSync(path.join(root,d,f),'utf8').match(/[\u0621-\u064a\u064B-\u0652]+/g)||[]).forEach(w=>{const s=strip(w);if(s.length>=2)real.add(s);});
ok(real.size>2000,'real word list is large: '+real.size);
M.A4.forEach(it=>{const s=strip(it.answer);ok(!real.has(s),'nonword is not a real word: '+it.answer);
  ok(/^([\u0621-\u064a][\u064e\u064f\u0650]){1,2}[\u0621-\u064a]\u0652$/.test(it.answer)||/^([\u0621-\u064a][\u064e\u064f\u0650])+$/.test(it.answer),'CV/CVC pattern: '+it.answer);
  it.choices.filter(c=>c!==it.answer).forEach(c=>{const a=[...it.answer],b=[...c];eq(a.length,b.length,'same length distractor '+c);eq(a.filter((x,i)=>x!==b[i]).length,1,'differs by one letter or vowel: '+c);});});
/* 6) روابط الخطة تشير إلى ملفات ومسارات موجودة */
const G3={};{const c={window:{}};c.window.window=c.window;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(root,'g3/arabic/content.js'),'utf8'),c);G3.les=new Set();c.window.G3.units.forEach(u=>u.les.forEach(l=>G3.les.add(l.id)));G3.b=new Set(c.window.G3.basics.map(b=>b.id));}
const routes12=['home','basics','play','lab','report'];
for(const [key,links] of Object.entries(M.plan)){eq(links.length,3,'3 links: '+key);for(const l of links){const m=l.href.match(/^\.\.\/(g[123])\/arabic\/#\/(.+)$/);ok(m,'Arabic lesson link: '+l.href);
  ok(fs.existsSync(path.join(root,m[1],'arabic','index.html')),'file exists: '+l.href);const r=m[2].split('/');
  if(m[1]==='g3')ok(['home','basics','play','lab','report'].includes(r[0])&&r.length===1||(r[0]==='u'&&G3.les.has(r[1]))||(r[0]==='b'&&G3.b.has(r[1])),'g3 route exists: '+l.href);
  else{ok(routes12.includes(r[0])&&r.length===1,'route exists: '+l.href);ok(new RegExp('routeNames=\\{[^}]*\\b'+r[0]+':').test(fs.readFileSync(path.join(root,m[1],'shared/early.js'),'utf8')),'engine route '+l.href);}}}
for(const p of ['foundation','decode','comp','fluent'])for(const lvl of [0,1,2,3,4,5])for(const mn of [10,20,30]){const pl=S.plan(M,{key:p},lvl,mn);eq(pl.links.length,3,'plan links');ok(pl.daily&&pl.weeks,'plan text');}
for(const w of ['dec','comp'])eq(S.plan(M,{key:'growing',weakest:w},3,20).key,'growing-'+w,'growing plan');
/* 7) الربط بالموقع، الرأس، التتبّع، والكاش */
const html=fs.readFileSync(path.join(root,'mostawa/index.html'),'utf8');
ok(/<title>[^<]+<\/title>/.test(html)&&/name="description"/.test(html)&&/rel="canonical" href="https:\/\/bustankids\.com\/mostawa\/"/.test(html)&&/og:image/.test(html),'head tags');ok(/dir="rtl"/.test(html),'RTL');
/* ما دام في المحتوى بند مسودة (draft:true)، الصفحة مخفية: لا رابط من الصفحة الرئيسية، ولا sitemap، وعليها noindex.
   بعد مراجعة المعلمة وإزالة draft من كل البنود، يطلب هذا الاختبار إضافة الروابط وإزالة noindex. */
{const drafts=[];(function walk(o){if(Array.isArray(o))o.forEach(walk);else if(o&&typeof o==='object'){if(o.draft)drafts.push(o.id||'?');Object.values(o).forEach(walk)}})(M);
 const inMap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes('https://bustankids.com/mostawa/');
 const links=(fs.readFileSync(path.join(root,'index.html'),'utf8').match(/href="mostawa\/"/g)||[]).length,noindex=/<meta name="robots" content="noindex/.test(html);
 if(drafts.length){ok(!inMap,'draft: not in sitemap');eq(links,0,'draft: no homepage link');ok(noindex,'draft: noindex');}
 else{ok(inMap,'reviewed: in sitemap');eq(links,2,'reviewed: hero button + footer link');ok(!noindex,'reviewed: indexable');}}
ok(/mostawa[^\n]*page_view',\{p:'test'\}/.test(fs.readFileSync(path.join(root,'track.js'),'utf8')),'track.js branch');
const fun=fs.readFileSync(path.join(root,'backend/app/Support/Funnel.php'),'utf8');const cl=fun.match(/CLIENT = \[([^\]]*)\]/)[1],pg=fun.match(/PAGES = \[([^\]]*)\]/)[1];
for(const e of ['test_start','test_done','test_wa','test_share']){ok(cl.includes("'"+e+"'"),'CLIENT '+e);ok(fun.includes("'"+e+"' =>"),'LABEL '+e);}ok(pg.includes("'test'"),'PAGES test');
const js=fs.readFileSync(path.join(root,'mostawa/mostawa.js'),'utf8');const done=js.match(/track\('test_done',\{([^}]*)\}/)[1];eq(done.split(',').map(x=>x.split(':')[0].trim()),['grade','level','profile','dec','comp','wcpm','gap'],'test_done meta keys, no names');
ok(js.includes("WA_FALLBACK='972592945557'")&&js.includes('admin-api/api/public/prices')&&js.includes('https://wa.me/'),'WhatsApp number source');
ok(js.includes('/account/register'),'register link');ok(/try\{localStorage/.test(js)||/try\{return JSON\.parse\(localStorage/.test(js),'localStorage in try/catch');
/* حجم الصفحة بلا الصوت < 150KB: كل ما تحمّله الصفحة عبر المسار كله */
const assets=['mostawa/index.html','mostawa/mostawa.css','mostawa/mostawa.js','mostawa/score.js','mostawa/items.js','mostawa/audio-index.js','g1/shared/audio.js','track.js','assets/fonts/cairo-arabic.woff2','assets/img/z-idle.webp','assets/brand/favicon-32.png'];
const css=fs.readFileSync(path.join(root,'mostawa/mostawa.css'),'utf8');(css.match(/url\(([^)]+)\)/g)||[]).forEach(u=>{const f=path.normalize(path.join('mostawa',u.slice(4,-1)));ok(assets.includes(f.replace(/\\/g,'/')),'css asset counted '+f);});
(html+js).match(/(?:src|href)="(\.\.\/[^"?#]+\.(?:js|css|webp|png|svg|woff2))/g).forEach(m=>{const f=path.normalize(path.join('mostawa',m.split('"')[1])).replace(/\\/g,'/');if(!/apple-touch/.test(f))ok(assets.includes(f)||assets.includes(f.replace(/^mostawa\//,'mostawa/')),'asset counted '+f);});
const bytes=assets.reduce((s,f)=>s+fs.statSync(path.join(root,f)).size,0);ok(bytes<150*1024,'page weight '+bytes+' < 150KB');
console.log('mostawa ok: '+n+' checks, page weight '+(bytes/1024).toFixed(1)+' KB, '+heard.length+' heard texts');
