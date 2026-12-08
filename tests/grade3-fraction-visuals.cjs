'use strict';
// G3 math unit 9 (fractions): apples, pies and equal-length strips show the fraction each step names.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const c={window:{}};c.window.window=c.window;vm.createContext(c);
vm.runInContext(read('g3/math/content.js'),c);vm.runInContext(read('g3/math/content-p2.js'),c);
const step=(id,i)=>c.window.G3.units.flatMap(u=>u.les).find(l=>l.id===id).steps[i].b;
const count=(html,re)=>(html.match(re)||[]).length;
const described=(html,cls)=>assert.ok(new RegExp('<div class="'+cls+'" role="img" aria-label="[^"]{10,}">').test(html),cls+' has a description');
// The class of every slice of every pie, in drawing order, and the fraction under each pie.
const pies=html=>[...html.matchAll(/<svg[^>]*>(.*?)<\/svg><figcaption>(.*?)<\/figcaption>/g)].map(m=>({parts:[...m[1].matchAll(/<path class="([a-z]+)"/g)].map(x=>x[1]),fracs:[...m[2].matchAll(/<span class="g3-frac"><b>([^<]+)<\/b><b>([^<]+)<\/b><\/span>/g)].map(x=>x[1]+'/'+x[2])}));
const flat=html=>html.replace(/<span class="g3-frac"><b>([^<]+)<\/b><b>([^<]+)<\/b><\/span>/g,'$1/$2');
const bars=html=>[...flat(html).matchAll(/<div class="g3-bar-cells">(.*?)<\/div><span>(.*?)<\/span>/g)].map(m=>({n:count(m[1],/<i/g),on:count(m[1],/class="on"/g),cap:m[2]}));
// m34: three apples, two green; 2 over 3 with its parts named; then a quarter, a half and a third
const apples=step('m34',0);described(apples,'g3-apples');
assert.equal(count(apples,/fill="#7cb342"/g),2,'two green apples');assert.equal(count(apples,/fill="#d9473b"/g),1,'one red apple');
assert.ok(/<b>٢<\/b><span>البسط: [^<]+<\/span><b class="d">٣<\/b><span>المقام: [^<]+<\/span>/.test(apples),'numerator and denominator named');
const zaatar=step('m34',1);described(zaatar,'g3-pies');
assert.deepEqual(pies(zaatar),[{parts:['on','off','off','off'],fracs:['١/٤']},{parts:['on','off'],fracs:['١/٢']},{parts:['on','off','off'],fracs:['١/٣']}]);
assert.ok(zaatar.includes('ربع')&&zaatar.includes('نصف')&&zaatar.includes('ثلث'));
// m35: four equal strips, the colored part is always half
const strips=step('m35',0);described(strips,'g3-bars');
assert.deepEqual(bars(strips),[{n:1,on:0,cap:'١'},{n:2,on:1,cap:'١/٢'},{n:4,on:2,cap:'٢/٤'},{n:8,on:4,cap:'٤/٨'}]);
// m36: Mariam's quarter against her father's three quarters; a half strip against a third strip
const mariam=step('m36',0);described(mariam,'g3-pies');
assert.deepEqual(pies(mariam),[{parts:['a','b','b','b'],fracs:['١/٤','٣/٤']}]);
assert.ok(/<i class="a"><\/i>مريم/.test(mariam)&&/<i class="b"><\/i>والدها/.test(mariam),'color key names who ate what');
const unit=step('m36',1);described(unit,'g3-bars');
assert.deepEqual(bars(unit),[{n:2,on:1,cap:'١/٢'},{n:3,on:1,cap:'١/٣'}]);
// slices meet: each pie's last slice ends where its first began (at the top)
for(const html of [zaatar,mariam])for(const svg of html.match(/<svg.*?<\/svg>/g)){
 const d=[...svg.matchAll(/ d="M0 0L([-\d. ]+)A[^"]* ([-\d.]+ [-\d.]+)Z"/g)];assert.equal(d[0][1],'0.00 -46.00');assert.equal(d.at(-1)[2],'0.00 -46.00');
 for(let i=1;i<d.length;i++)assert.equal(d[i][1],d[i-1][2],'slices touch');}
const css=read('g3/shared/g3.css');
for(const k of ['.g3-frac{','.g3-frac-parts{','.g3-pie .on','.g3-pie .key i.a','.g3-bars{','.g3-bar-cells i.on'])assert.ok(css.includes(k),'css: '+k);
console.log('PASS: grade 3 fraction visuals (5 steps)');
