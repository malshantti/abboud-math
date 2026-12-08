// Every file a subject page loads with ?v= must be precached by its sw.js with the same ?v=.
// The worker fetches the precache list once at install; an older ?v= there can return the
// copy Cloudflare kept from before the change, and that copy is then served offline.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const bad=[];let checked=0;
for(const grade of fs.readdirSync(root).filter(d=>/^g\d+$/.test(d)))
 for(const subject of fs.readdirSync(path.join(root,grade))){
  const dir=path.join(root,grade,subject),index=path.join(dir,'index.html'),sw=path.join(dir,'sw.js');
  if(!fs.existsSync(index)||!fs.existsSync(sw))continue;
  const html=fs.readFileSync(index,'utf8'),worker=fs.readFileSync(sw,'utf8');
  for(const m of html.matchAll(/(?:src|href)="([^"?#:]+)\?v=([^"]+)"/g)){
   const file=m[1].replace(/^\.\//,''),v=m[2];
   const listed=[...worker.matchAll(new RegExp('(["\'])'+esc(file)+'(\\?v=[^"\']*)?\\1','g'))].map(x=>x[2]||'(no ?v)');
   if(!listed.length)continue; // not precached at all: fetched on first use instead
   checked++;
   if(!listed.includes('?v='+v))bad.push(`${grade}/${subject}: ${file} index.html ?v=${v}, sw.js ${listed.join(', ')}`);
  }
 }
assert.ok(checked>100,'Expected to compare many precached files, compared '+checked);
assert.deepEqual(bad,[],'sw.js must precache the same version index.html loads:\n'+bad.join('\n'));
console.log(`PASS: ${checked} precached files use the same ?v= as index.html`);
