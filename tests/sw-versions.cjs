// يتحقق أن كل ملف JS/CSS محلي في صفحات المواد مرقّم بـ ?v (لتجاوز ذاكرة Cloudflare) ومحفوظ في قائمة F لعامل خدمة المادة.
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..');let n=0,live=0;
for(const g of fs.readdirSync(root).filter(d=>/^g\d+$/.test(d)))for(const s of fs.readdirSync(path.join(root,g))){
 const dir=path.join(root,g,s),html=path.join(dir,'index.html'),sw=path.join(dir,'sw.js');if(!fs.existsSync(html)||!fs.existsSync(sw))continue;
 const h=fs.readFileSync(html,'utf8'),w=fs.readFileSync(sw,'utf8');
 const F=JSON.parse(w.slice(w.indexOf('F=[')+2,w.indexOf(']',w.indexOf('F=['))+1)).map(u=>u.replace(/\?.*$/,'').replace(/^\.\//,''));
 assert.ok(/const V='[^']+'/.test(w),g+'/'+s+' sw.js has V');
 for(const m of h.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css))(\?[^"]*)?"/g)){
  if(/\/content-live\//.test(m[1])){live++;continue}// ينشره الخادم بلا رقم إصدار: من الشبكة أولًا في sw.js، وno-store في .htaccess
  assert.ok(m[2]&&/v=/.test(m[2]),`${g}/${s}: ${m[1]} بلا رقم إصدار ?v`);
  assert.ok(F.includes(m[1].replace(/^\.\//,'')),`${g}/${s}: ${m[1]} غير موجود في F داخل sw.js`);n++}
}
const ht=fs.readFileSync(path.join(root,'.htaccess'),'utf8').replace(/\r/g,'');
assert.ok(live===32&&/RewriteCond %\{REQUEST_FILENAME\} !-f\nRewriteRule \^content-live\/\.\+\\\.js\$ \/live-none\.js \[L\]/.test(ht)&&/<FilesMatch "\^\(\?:current\|index-current\|live-none\)\\\.js\$">\nHeader set Cache-Control "no-cache, no-store, must-revalidate"/.test(ht),'.htaccess: published lessons are never kept by a cache, and a missing file is an empty one');
assert.ok(fs.existsSync(path.join(root,'live-none.js')));
console.log('sw-versions ok',n,'refs');
