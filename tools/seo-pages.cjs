#!/usr/bin/env node
// صفحات المواد لمحركات البحث + sitemap.xml
// الاستعمال:  node tools/seo-pages.cjs
// - يكتب في كل g<الصف>/<المادة>/index.html قسمًا ثابتًا (.seo-intro) فيه: H1، وصف المادة،
//   وحدات الكتاب ودروسه (من ملفات المحتوى نفسها)، روابط مواد الصف، وزر «ابدأ التعلّم»، وJSON-LD.
// - الزائر بلا جلسة (ومنه Googlebot) يرى هذا القسم فقط ولا يُشغَّل التطبيق؛ الطالب المسجّل لا يراه.
//   حارس الرأس يحوّل السكربتات اللاحقة إلى text/plain للزائر حتى لا يكتب التطبيق في التخزين.
// - يعيد كتابة sitemap.xml من المجلدات الموجودة (lastmod = آخر commit للمجلد).
// إعادة التشغيل آمنة: يستبدل ما بين علامات seo-guard و seo-intro فقط.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..'), SITE = 'https://bustankids.com/';

const catalog = (() => { const g = {}; g.window = g; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'catalog.js'), 'utf8'), g); return g.CATALOG || Object.values(g).find(v => v && v.subjects); })();
const gradeName = id => catalog.grades.find(g => g.id === id).name;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function loadContent(dir) {
  const files = fs.readdirSync(dir).filter(f => /^(illustrations|content.*|data)\.js$/.test(f)).sort((a, b) => (a === 'illustrations.js' ? -1 : b === 'illustrations.js' ? 1 : a.localeCompare(b)));
  const noop = () => {}, el = () => ({ style: {}, setAttribute: noop, appendChild: noop });
  const g = { console: { log: noop, warn: noop }, localStorage: { getItem: () => null, setItem: noop }, addEventListener: noop, navigator: {}, location: { hash: '' }, setTimeout: noop,
    document: { documentElement: { dataset: {} }, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: el } };
  g.window = g; g.self = g; vm.createContext(g);
  for (const f of files) { try { vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g); } catch (e) { /* ملف يعتمد على الواجهة؛ نكتفي بما حُمّل */ } }
  return g;
}

function units(g) {
  const T = x => (x && (x.title || x.t || x.name)) || '';
  let u = null;
  if (g.G1_COURSE) u = g.G1_COURSE.units.map(x => ({ t: x.title, l: (x.lessons || []).map(T) }));
  else if (g.G3) u = g.G3.units.map(x => ({ t: x.t, l: (x.les || []).map(T) }));
  else if (g.CURR && g.CURR.semesters) u = g.CURR.semesters.flatMap(s => s.units.map(x => ({ t: x.title, l: (x.lessons || []).map(T) })));
  else if ((g.ENC || g.EN_CONTENT || {}).units) u = (g.ENC || g.EN_CONTENT).units.map(x => ({ t: (x.n || x.number) ? `Unit ${x.n || x.number}: ${x.title}` : x.title,
    l: [...(x.texts || []).map(T), ...(x.grammar || []).map(T)] }));
  else if (Array.isArray(g.UNITS)) u = g.UNITS.map(x => x.sec ? { t: (x.sec.read && x.sec.read.t) || '', l: Object.values(x.sec).map(s => s && s.t).filter(Boolean).slice(1) } : { t: x.t, l: (x.les || []).map(T) });
  if (!u) return [];
  // عناوين متكررة في أكثر من وحدتين (مثل «المفردات») لا تصف الدرس، فتُحذف.
  const seen = {}; u.forEach(x => new Set(x.l).forEach(l => { seen[l] = (seen[l] || 0) + 1; }));
  return u.map(x => ({ t: String(x.t).trim(), l: [...new Set(x.l)].filter(l => l && seen[l] <= 2 && l !== x.t).map(s => String(s).trim()) })).filter(x => x.t || x.l.length);
}

function guard(rel, redirect) {
  // الزائر بلا جلسة: صفحة تعريف ثابتة، والسكربتات التالية لا تعمل.
  // الطالب: كما كان (g3–g8 تحوّل الجلسة المعلّقة أو مالكًا مختلفًا إلى الدخول؛ g1–g2 يتولاها early.js).
  const red = redirect ? `try{if(s.pending||localStorage.getItem('bustan_owner')!==s.id)location.replace('../../login.html?next='+encodeURIComponent('${rel}'+location.hash))}catch(e){}` : '';
  return `<!-- seo-guard:start -->
<style>.seo-intro{display:none}html[data-guest] body>*{display:none!important}html[data-guest] body{display:block!important;margin:0;padding:0;background:#fbf9f0!important;min-height:0!important}html[data-guest] body>.seo-intro{display:block!important}
.seo-intro{max-width:880px;margin:0 auto;padding:28px 20px 56px;color:#24331c;font:16px/1.8 Cairo,Baloo,G1Cairo,Tahoma,sans-serif;text-align:right}
.seo-intro a{color:#3f6410}
.si-crumbs{font-size:14px;color:#6b7a63;margin:2px 4px 16px}
.si-crumbs a{text-decoration:none;font-weight:700}
.si-hero{background:linear-gradient(150deg,#1c2f14 0%,#2e4d1e 55%,#527a24 100%);border-radius:28px;padding:30px 28px 32px;color:#f4f1e4;box-shadow:0 18px 40px -18px rgba(28,47,20,.55);position:relative;overflow:hidden}
.si-hero::before{content:"";position:absolute;width:340px;height:340px;border-radius:50%;background:radial-gradient(circle,rgba(233,197,111,.28),transparent 65%);top:-140px;left:-90px}
.si-hero::after{content:"";position:absolute;width:220px;height:220px;border-radius:50%;border:34px solid rgba(255,255,255,.06);bottom:-110px;left:38%}
.si-top{position:relative;display:flex;gap:22px;align-items:center;margin:0 0 6px}
.si-top img{flex:none;width:110px;height:145px;object-fit:contain;background:#fbf9f0;border-radius:24px;padding:6px 8px;box-shadow:0 12px 26px rgba(0,0,0,.35)}
.seo-intro h1{font-size:clamp(26px,5vw,38px);line-height:1.3;margin:0;color:#fdfcf3}
.si-lead{position:relative;font-size:18px;line-height:1.8;margin:16px 0 8px;color:#eef3df}
.si-about{position:relative;margin:0 0 20px;color:#d5e0c2;font-size:16px}
.si-cta{position:relative;display:inline-block;background:#e9c56f;color:#22331a!important;text-decoration:none;font-weight:800;padding:13px 28px;border-radius:999px;font-size:18px;box-shadow:0 10px 22px -8px rgba(0,0,0,.45)}
.si-cta:hover{background:#f4d488}
.si-cta::after{content:"←";margin-right:8px}
.seo-intro h2{font-size:23px;margin:40px 4px 6px;color:#22331a}
.seo-intro h2::after{content:"";display:block;width:56px;height:4px;border-radius:99px;background:#e9c56f;margin-top:8px}
.si-part{margin:24px 4px 0;font-weight:800;font-size:18px;color:#33511f;display:flex;align-items:center;gap:12px}
.si-part::after{content:"";flex:1;height:1px;background:#d8d2b8}
.si-part.p2{color:#8a5f0e}
.si-units{list-style:none;padding:0;margin:14px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;counter-reset:unit}
.si-units>li{counter-increment:unit;background:#fff;border:1px solid #e7e4d2;border-radius:18px;padding:14px 16px;position:relative;box-shadow:0 4px 14px -8px rgba(36,51,28,.18);display:flex;gap:12px;align-items:flex-start}
.si-units>li::before{content:counter(unit,arabic-indic);position:absolute;top:12px;left:12px;width:30px;height:30px;border-radius:50%;background:#eef3df;color:#3f6410;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:15px}
.si-units.p2>li::before{background:#faf0d3;color:#8a5f0e}
.si-ic{flex:none;width:48px;height:48px;border-radius:14px;background:#eef3df;color:#3f6410;display:flex;align-items:center;justify-content:center}
.si-units.p2 .si-ic{background:#faf0d3;color:#8a5f0e}
.si-ic svg{width:26px;height:26px}
.si-units h3{font-size:17px;margin:0;padding-left:38px;line-height:1.5}
.si-units ul{margin:8px 0 0;padding:0 20px 0 0;color:#4c5a44;font-size:15px}
.si-subj{display:flex;flex-wrap:wrap;gap:10px;padding:0;list-style:none;margin-top:14px}
.si-subj a{display:inline-block;border:1.5px solid #cdd8bd;background:#fff;border-radius:999px;padding:9px 18px;text-decoration:none;font-weight:700;color:#33511f}
.si-subj a:hover{background:#33511f;color:#fff;border-color:#33511f}
.si-foot{margin-top:36px;padding-top:20px;border-top:1px solid #e2ddc8;font-size:14px;color:#6b7a63;text-align:center}
@media(max-width:560px){.seo-intro{padding:18px 14px 44px}.si-hero{padding:24px 20px}.si-top{flex-direction:column;align-items:flex-start;gap:12px}.si-top img{width:84px;height:111px}}
</style>
<script>(function(){var d=document.documentElement,s=null;try{s=JSON.parse(localStorage.getItem('bustan_session')||'null')}catch(e){}if(!s){d.setAttribute('data-guest','');var k=function(n){if(n.tagName==='SCRIPT'&&(!n.type||/(java|ecma)script|module/i.test(n.type)))n.type='text/plain'};new MutationObserver(function(r){for(var i=0;i<r.length;i++)for(var j=0;j<r[i].addedNodes.length;j++)k(r[i].addedNodes[j])}).observe(d,{childList:true,subtree:true});return}d.setAttribute('data-member','');${red}})();</script>
<!-- seo-guard:end -->`;
}

// فقرة تعريف لكل مادة: جملة حسب نوع المادة تذكر موضوعات من وحداتها الفعلية، ثم عدد الوحدات.
const topicOf = u => {
  const clean = s => String(s || '').replace(/^Unit \d+\s*[:—-]\s*/, '').replace(/^(الوحدة|الدرس|الدّرس|الدروس|الدّروس)[^:]*:\s*/, '')
    .replace(/^(قراءة|استماع)\s*:\s*/, '').replace(/\s*—\s*الجزء (الأول|الثاني)$/, '').replace(/\s*\([\d٠-٩]+\)$/, '').trim();
  let t = clean(u.t);
  // وحدة بلا اسم خاص («الوحدة الأولى»، «الدروس 4–6») أو اسمها قائمة دروس: نأخذ أول درس فيها.
  if (!t || /^(الوحدة|الدرس|الدروس|الدّروس)(\s|$)/.test(t) || t.includes('،')) t = clean(u.l[0]);
  return t;
};
const joinAr = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join('، ') + '، و' + a[a.length - 1];
const unitsAr = n => n === 1 ? 'وحدة واحدة' : n === 2 ? 'وحدتين' : n <= 10 ? `${n} وحدات` : `${n} وحدة`;
function about(p) {
  const { subj, name, grade, list } = p, gl = 'لل' + gradeName(grade).slice(2);
  const picks = [...new Set(list.filter(u => !/revision|مراجعة|تهيئة|التهيئة/i.test(u.t)).map(topicOf).filter(t => t && t.length <= 60))];
  const step = Math.max(1, Math.floor(picks.length / 3)), topics = joinAr([0, step, step * 2].map(i => picks[i]).filter((t, i, a) => t && a.indexOf(t) === i).map(t => `«${t}»`));
  const s1 = {
    math: `في ${name} ${gl} يتعلّم طفلك موضوعات الكتاب مثل ${topics}. يشرح كل درس الفكرة خطوة بخطوة، ثم يتدرّب الطفل عليها بأسئلة تفاعلية.`,
    arabic: `في ${name} ${gl} يتدرّب طفلك على دروس الكتاب ومنها ${topics}، قراءةً وفهمًا ومفرداتٍ وتدريبات.`,
    english: `في ${name} ${gl} يتعلّم طفلك كلمات وجملًا من وحدات كتاب English for Palestine، مثل ${topics}، ثم يجيب عن أسئلة قصيرة تثبّت ما تعلّمه.`,
    science: `في ${name} ${gl} يستكشف طفلك موضوعات مثل ${topics}، بشرح مبسّط وأسئلة تفاعلية مرتبطة بالكتاب.`,
    life: `في ${name} ${gl} يتعرّف طفلك إلى موضوعات مثل ${topics}، بصور وأنشطة قصيرة تناسب عمره.`,
  }[subj] || `في ${name} ${gl} يتعلّم طفلك موضوعات مثل ${topics}.`;
  return topics ? `${s1} تسير الدروس بترتيب الكتاب المدرسي في ${unitsAr(list.length)}، ويتابع وليّ الأمر تقدّم طفله من تقرير التعلّم.` : '';
}


// أيقونة زخرفية لكل وحدة حسب عنوانها (aria-hidden، لا تؤثّر في SEO).
const SI_SVG = (inner, fill) => `<svg viewBox="0 0 24 24" ${fill ? 'fill="currentColor" stroke="none"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true">${inner}</svg>`;
const SI_ICONS = {
  greet: SI_SVG('<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4V6z"/><path d="M8 9h8M8 12h5"/>'),
  globe: SI_SVG('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.6 3 14.4 0 18M12 3c-3 3.6-3 14.4 0 18"/>'),
  paw: SI_SVG('<circle cx="7.5" cy="9" r="1.7"/><circle cx="12" cy="7" r="1.7"/><circle cx="16.5" cy="9" r="1.7"/><path d="M7 14.5c0-2.2 2.2-3.5 5-3.5s5 1.3 5 3.5c0 2.2-2.2 3.5-5 3.5s-5-1.3-5-3.5z"/>', true),
  phone: SI_SVG('<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),
  refresh: SI_SVG('<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 3v5h-5"/>'),
  goal: SI_SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  craft: SI_SVG('<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8.2 8.6 20 19M8.2 15.4 20 5"/>'),
  hike: SI_SVG('<path d="M3 19 9 7l4 7 3-4 5 9H3z"/><circle cx="18" cy="5.5" r="1.6"/>'),
  tech: SI_SVG('<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 7V3M14 7V3M10 21v-4M14 21v-4M7 10H3M7 14H3M21 10h-4M21 14h-4"/>'),
  city: SI_SVG('<path d="M4 21V10l5-2.5V21M9 21V4h6v17M15 21v-8h5v8M2 21h20"/>'),
  art: SI_SVG('<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.4-2.2-.7-1.5.2-2.8 1.8-2.8H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><circle cx="7.5" cy="11" r=".9" fill="currentColor" stroke="none"/><circle cx="11" cy="7.5" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r=".9" fill="currentColor" stroke="none"/>'),
  food: SI_SVG('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/>'),
  needle: SI_SVG('<path d="M4 20 17 7"/><circle cx="18.5" cy="5.5" r="2"/><path d="M4 20c-2.5 0-2.5-3.5 0-3.5"/>'),
  talk: SI_SVG('<path d="M4 5h16v10H10l-4 3.5V15H4z"/><path d="M8 9h8M8 12.5h5"/>'),
  picnic: SI_SVG('<path d="M5 11h14l-1.5 8h-11L5 11z"/><path d="M8 11c0-4.5 8-4.5 8 0M9.5 14.5V17M12 14.5V17M14.5 14.5V17"/>'),
  calc: SI_SVG('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>'),
  plus: SI_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
  minus: SI_SVG('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'),
  times: SI_SVG('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/>'),
  divide: SI_SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/><path d="M8 12h8"/><circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none"/>'),
  frac: SI_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/>'),
  shapes: SI_SVG('<circle cx="8" cy="8" r="4"/><rect x="13" y="13" width="8" height="8" rx="1"/>'),
  ruler: SI_SVG('<rect x="3" y="9" width="18" height="6" rx="1"/><path d="M7.5 9v3M11.5 9v3M15.5 9v3"/>'),
  book: SI_SVG('<path d="M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2z"/><path d="M12 6v14"/>'),
  pencil: SI_SVG('<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z"/>'),
  text: SI_SVG('<path d="M8 6h13M8 12h13M8 18h13"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
  abc: SI_SVG('<path d="M5 19 9.5 5 14 19M6.8 14h5.4"/>'),
  phones: SI_SVG('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.5"/><rect x="17" y="13" width="4" height="7" rx="1.5"/>'),
  sprout: SI_SVG('<path d="M12 21v-8"/><path d="M12 13c0-4-3-6-7-6 0 4 3 6 7 6zM12 11c0-3 2.5-5 6-5 0 3.5-2.5 5-6 5z"/>'),
  person: SI_SVG('<circle cx="12" cy="7" r="3.5"/><path d="M5 21c1-4 3.5-6 7-6s6 2 7 6"/>'),
  planet: SI_SVG('<circle cx="12" cy="12" r="5.5"/><ellipse cx="12" cy="12" rx="10" ry="3.5"/>'),
  drop: SI_SVG('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
  home: SI_SVG('<path d="M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z"/>'),
  school: SI_SVG('<path d="M3 10 12 4l9 6"/><path d="M5 10v10M19 10v10M9.5 20v-5.5h5V20"/>'),
  clock: SI_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
  ball: SI_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 3c3 3 3 15 0 18M3.5 9.5c5 1.5 12 1.5 17 0M3.5 14.5c5-1.5 12-1.5 17 0"/>'),
  music: SI_SVG('<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
  spark: SI_SVG('<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>'),
  flask: SI_SVG('<path d="M10 3h4M10 3v6l-5 9a2.5 2.5 0 0 0 2.2 3.5h9.6a2.5 2.5 0 0 0 2.2-3.5l-5-9V3"/><path d="M7.5 15h9"/>'),
  chart: SI_SVG('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
  cloud: SI_SVG('<path d="M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17.3 12 3.5 3.5 0 0 1 17 18H7z"/>'),
};
// أول مطابقة تفوز؛ الترتيب مقصود (عام بعد خاص).
const SI_RULES = [
  [/revision|مراجعة/i, 'refresh'],
  [/تهيئة|intro/i, 'spark'],
  [/hello|greeting|تحية|ترحيب/i, 'greet'],
  [/world languages|لغات/i, 'globe'],
  [/animal|حيوان/i, 'paw'],
  [/keep in touch|تواصل|اتصال/i, 'phone'],
  [/embroidery|تطريز/i, 'needle'],
  [/picnic|نزهة/i, 'picnic'],
  [/hike|تسلق|hiking/i, 'hike'],
  [/technology|تكنولوجيا|تقنية/i, 'tech'],
  [/visiting a city|مدينة/i, 'city'],
  [/arts and crafts|فنون|crafts/i, 'art'],
  [/craft|حرف|أشغال/i, 'craft'],
  [/table manners|مائدة|آداب الطعام/i, 'food'],
  [/talking|محادثة|حوار/i, 'talk'],
  [/goal/i, 'goal'],
  [/sport|رياضة|كرة|game|لعبة|olympic|ball/i, 'ball'],
  [/music|موسيقى/i, 'music'],
  [/friend|صديق/i, 'person'],
  [/holiday|vacation|adventure|مغامرة|عطلة/i, 'hike'],
  [/film|movie/i, 'art'],
  [/culture|ثقافة|country|بلد/i, 'globe'],
  [/street|شارع/i, 'city'],
  [/eat!/i, 'food'],
  [/drink!/i, 'drop'],
  [/classroom/i, 'school'],
  [/play|لعب/i, 'ball'],
  [/kitchen|مطبخ/i, 'food'],
  [/town|بلدة/i, 'city'],
  [/birthday|عيد ميلاد/i, 'spark'],
  [/about me/i, 'person'],
  [/market|سوق/i, 'city'],
  [/my day|يومي/i, 'clock'],
  [/sunny|مشمس/i, 'spark'],
  [/إحصاء|statistics|بيانات|data|احتمال/i, 'chart'],
  [/طقس|هواء|جوي|مناخ|season|فصول/i, 'cloud'],
  [/ذرة|كيمياء|تفاعل|عنصر/i, 'flask'],
  [/مادة|محاليل|محلول/i, 'flask'],
  [/طاقة|كهرباء/i, 'spark'],
  [/صوت|موجة|أمواج/i, 'music'],
  [/حركة|حرارة/i, 'spark'],
  [/خلية|أحياء/i, 'sprout'],
  [/جبر|معادلة/i, 'calc'],
  [/حاسوب|برمجة/i, 'tech'],
  [/fraction|كسر|كسور|نسبة|نسب/i, 'frac'],
  [/multipl|ضرب/i, 'times'],
  [/division|قسمة/i, 'divide'],
  [/addition|جمع/i, 'plus'],
  [/subtract|طرح/i, 'minus'],
  [/geometr|هندسة|أشكال/i, 'shapes'],
  [/measure|قياس|محيط|مساحة/i, 'ruler'],
  [/number|أعداد|الأعداد|الأرقام|count|أسس|جذور/i, 'calc'],
  [/vocab|مفردات|names|أسماء/i, 'abc'],
  [/listen|استماع/i, 'phones'],
  [/speak|تحدث/i, 'talk'],
  [/reading|قراءة/i, 'book'],
  [/writing|كتابة/i, 'pencil'],
  [/dictation|إملاء/i, 'pencil'],
  [/grammar|نحو|قواعد/i, 'text'],
  [/plant|نبات|farm|مزرعة|park|منتزه|حديقة|tree|شجرة|garden|كائن|حيوي|بيئة/i, 'sprout'],
  [/body|جسم|أعضاء|clinic|عيادة|طبيب|صحة|health|مرض|طفل/i, 'person'],
  [/earth|space|planet|فضاء|كواكب|أرض|شمس/i, 'planet'],
  [/water|ماء|rain|مطر|sea|بحر|موائع/i, 'drop'],
  [/family|عائلة|أسرة|house|منزل|بيت|home/i, 'home'],
  [/school|مدرسة/i, 'school'],
  [/colour|color|ألوان/i, 'art'],
  [/time|clock|وقت|ساعة/i, 'clock'],
  [/[0-9]{1,2}:[0-9]{2}/i, 'clock'],
  [/food|طعام|غذاء|restaurant|مطعم|cake|soup|حساء/i, 'food'],
  [/science|علوم/i, 'flask'],
];
const iconFor = t => { const s = String(t || '').replace(/[\u064B-\u0652\u0670\u0640]/g, ''); for (const [re, k] of SI_RULES) if (re.test(s)) return SI_ICONS[k]; return SI_ICONS.book; };

function intro(p) {
  const { grade, subj, rel, name, lead, list, siblings } = p;
  const aboutText = about(p);
  const url = SITE + rel, gname = gradeName(grade), h1 = `${name} لل${gname.slice(2)} — المنهاج الفلسطيني`;
  const next = '../../login.html?next=' + encodeURIComponent(rel);
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'بستان التعلّم', item: SITE }, { '@type': 'ListItem', position: 2, name: `${name} — ${gname}`, item: url }] },
    { '@type': 'Course', name: h1, description: lead, url, inLanguage: subj === 'english' ? ['ar', 'en'] : 'ar', educationalLevel: gname,
      provider: { '@type': 'EducationalOrganization', '@id': SITE + '#org', name: 'بستان التعلّم', url: SITE },
      syllabusSections: list.slice(0, 60).map(u => ({ '@type': 'Syllabus', name: u.t || u.l[0] })) }] };
  const liOf = u => `<li><span class="si-ic">${iconFor(u.t || u.l[0])}</span><div><h3>${esc(u.t || u.l[0])}</h3>${u.l.length ? `<ul>${u.l.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}</div></li>`;
  const splitAt = list.findIndex(u => String(u.t || '').trim().endsWith('— الجزء الثاني'));
  const unitsBlock = !list.length ? '' : splitAt > 0
    ? `<h2>وحدات الكتاب ودروسه</h2>\n<p class="si-part">الجزء الأول</p>\n<ol class="si-units">\n${list.slice(0, splitAt).map(liOf).join('\n')}\n</ol>\n<p class="si-part p2">الجزء الثاني</p>\n<ol class="si-units p2" style="counter-reset:unit ${splitAt}">\n${list.slice(splitAt).map(liOf).join('\n')}\n</ol>`
    : `<h2>وحدات الكتاب ودروسه</h2>\n<ol class="si-units">\n${list.map(liOf).join('\n')}\n</ol>`;
  return `<!-- seo-intro:start -->
<section class="seo-intro" lang="ar" dir="rtl" aria-labelledby="si-h1">
<nav class="si-crumbs" aria-label="مسار الصفحة"><a href="../../">بستان التعلّم</a> › ${esc(gname)} › ${esc(name)}</nav>
<div class="si-hero">
<div class="si-top"><img src="../../assets/brand/logo-mascot-sm.webp" width="44" height="58" alt="زيتون، رفيق بستان التعلّم"><h1 id="si-h1">${esc(h1)}</h1></div>
<p class="si-lead">${esc(lead)}</p>
${aboutText ? `<p class="si-about">${esc(aboutText)}</p>\n` : ''}<a class="si-cta" href="${next}">ابدأ التعلّم</a>
</div>
${unitsBlock}
${siblings.length ? `<h2>مواد ${esc(gname)} الأخرى</h2>\n<ul class="si-subj">${siblings.map(s => `<li><a href="../${s.id}/">${esc(s.name)}</a></li>`).join('')}</ul>` : ''}
<p class="si-foot">دروس تفاعلية مطابقة لترتيب كتاب ${esc(name)} ل${esc(gname.slice(2))} في المنهاج الفلسطيني، مع زيتون الذي يشجّع طفلك، وتقرير تقدّم لوليّ الأمر. <a href="../../">كل الصفوف والمواد</a></p>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</section>
<!-- seo-intro:end -->`;
}

const pages = [];
for (const gd of fs.readdirSync(ROOT).filter(d => /^g\d+$/.test(d)).sort((a, b) => a.slice(1) - b.slice(1))) {
  const grade = +gd.slice(1), order = (catalog.gradeSubjects && catalog.gradeSubjects[grade]) || catalog.subjects.map(s => s.id);
  const subs = fs.readdirSync(path.join(ROOT, gd)).filter(s => fs.existsSync(path.join(ROOT, gd, s, 'index.html')) && catalog.subjects.some(c => c.id === s))
    .sort((a, b) => order.indexOf(a) - order.indexOf(b));
  for (const subj of subs) pages.push({ grade, subj, rel: `${gd}/${subj}/`, dir: path.join(ROOT, gd, subj), all: subs });
}

for (const p of pages) {
  const file = path.join(p.dir, 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const cat = catalog.subjects.find(s => s.id === p.subj);
  const first = title.split('—')[0].split(' لل')[0].trim();
  p.name = p.subj === 'science' && first && !/english/i.test(first) ? first : cat.name;
  // العنوان: «<المادة> لل<الصف> — المنهاج الفلسطيني | بستان التعلّم» في title وog وtwitter.
  const fullTitle = esc(`${p.name} لل${gradeName(p.grade).slice(2)} — المنهاج الفلسطيني | بستان التعلّم`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${fullTitle}</title>`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${fullTitle}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${fullTitle}$2`);
  p.lead = ((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '').replace(/&quot;/g, '"');
  p.list = units(loadContent(p.dir));
  p.siblings = p.all.filter(s => s !== p.subj).map(s => ({ id: s, name: catalog.subjects.find(c => c.id === s).name }));

  const oldGuard = /<script>\(function\(\)\{try\{var s=JSON\.parse\(localStorage\.getItem\('bustan_session'\)[^\n]*?\}\)\(\);<\/script>/;
  const g = guard(p.rel, oldGuard.test(html) || /seo-guard:start[\s\S]*?bustan_owner[\s\S]*?seo-guard:end/.test(html));
  if (/<!-- seo-guard:start -->/.test(html)) html = html.replace(/<!-- seo-guard:start -->[\s\S]*?<!-- seo-guard:end -->/, () => g);
  else if (oldGuard.test(html)) html = html.replace(oldGuard, () => g);
  else { const i = html.search(/<script/); if (i < 0 || i > html.indexOf('</head>')) throw new Error('no head script in ' + p.rel); html = html.slice(0, i) + g + '\n' + html.slice(i); }

  const block = intro(p);
  if (/<!-- seo-intro:start -->/.test(html)) html = html.replace(/<!-- seo-intro:start -->[\s\S]*?<!-- seo-intro:end -->/, () => block);
  else html = html.replace(/<body[^>]*>/, m => m + '\n' + block + '\n');
  fs.writeFileSync(file, html);
  console.log(p.rel.padEnd(12), `${p.list.length} وحدة، ${p.list.reduce((a, u) => a + u.l.length, 0)} درس`);
}

const lastmod = f => cp.execSync(`git log -1 --format=%cs -- "${f}"`, { cwd: ROOT, encoding: 'utf8' }).trim() || new Date().toISOString().slice(0, 10);
const urls = [['', 'index.html'], ['privacy.html', 'privacy.html'], ['terms.html', 'terms.html'], ...pages.map(p => [p.rel, p.rel]), ['kafala/', 'kafala/'], ['exam-g8-math/', 'exam-g8-math/']];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(([u, f]) => `  <url><loc>${SITE}${u}</loc><lastmod>${lastmod(f)}</lastmod></url>`).join('\n') + '\n</urlset>\n');
console.log(`sitemap.xml: ${urls.length} رابط`);
