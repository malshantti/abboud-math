'use strict';
// «بستان الكفلاء» (/kafala/): wording, no card/bank fields, honeypot, design tokens, reduced motion, size budget, site links.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),size=f=>fs.statSync(path.join(root,f)).size;
const html=read('kafala/index.html'),css=read('kafala/kafala.css'),js=read('kafala/kafala.js');
const all=html+css+js+read('backend/app/Support/Kafala.php')+read('backend/app/Models/Setting.php')+read('backend/resources/views/manage/kafala.blade.php');
// Wording: «كفالة اشتراك / إهداء اشتراك», never «تبرع خيري»; «الأهل», never «ولي الأمر».
assert.ok(!/تبرع خيري|تبرّع خيري|صدقة|زكاة/.test(all),'no charity-donation wording');///تبرع خيري|تبرّع خيري|صدقة|زكاة/,'no charity-donation wording');
assert.doesNotMatch(html+js,/ولي الأمر|أولياء الأمور/);
assert.doesNotMatch(html+js,/إعفاء ضريبي|معفى من الضريبة|خصم ضريبي|إيصال ضريبي/,'no tax promises');
assert.match(html,/ازرع زيتونة… يتعلّم طفل/);assert.match(html+js,/كفالة اشتراك/);
// The form never asks for card or bank data.
const inputs=[...html.matchAll(/<(?:input|select|textarea)[^>]*name="([^"]+)"/g)].map(m=>m[1]);
for(const n of inputs)assert.doesNotMatch(n,/card|cvv|cvc|iban|bank|account|expiry|pin/i,'no payment-data field: '+n);
assert.deepEqual([...new Set(inputs)].sort(),['amount','anonymous','consent_public','contact_email','contact_phone','country','dedication_name','dedication_type','display_name','message','type','website'].sort());
assert.match(html,/class="k-hp" aria-hidden="true"><label>[^<]*<input name="website" tabindex="-1"/,'honeypot field');
assert.match(html,/maxlength="280"/);
// Design tokens, display font (local woff2, OFL), dark mode, reduced motion, 48px touch targets.
for(const t of ['#2f3d1f','#c9a24a','#faf6ec'])assert.ok(css.includes(t),'token '+t);
assert.match(css,/--k-olive:#2f3d1f/);assert.match(css,/--k-gold:#c9a24a/);assert.match(css,/--k-cream:#faf6ec/);
assert.match(css,/font-family:'IBM Plex Sans Arabic';src:url\(\.\.\/assets\/fonts\/plex-arabic-700\.woff2\)/);assert.ok(fs.existsSync(path.join(root,'assets/fonts/OFL-IBM-Plex.txt')));
for(const f of ['plex-arabic-700','plex-latin-700'])assert.ok(fs.existsSync(path.join(root,'assets/fonts/'+f+'.woff2')),f);
assert.doesNotMatch(html+css+js,/Amiri|amiri/,'the old display font is gone from the page');
assert.match(css,/--k-display:"IBM Plex Sans Arabic"/);
assert.match(js,/document\.fonts\.load\('700 64px "IBM Plex Sans Arabic"','شهادة غرس'\)/,'certificate waits for the heading font (Arabic subset)');
// Dark colours live in variables, the same in both paths (moon button and device setting), so no element goes dark-on-dark.
{const btn=/html\[data-theme=dark\]\{([\s\S]*?)\}/.exec(css),dev=/html:not\(\[data-theme=light\]\)\{([\s\S]*?)\}/.exec(css),norm=t=>t.replace(/\s+/g,'').replace(/;$/,'');
assert.equal(norm(btn[1]),norm(dev[1]),'button dark = device dark');assert.match(dev[1],/--k-title:/);
assert.equal((css.match(/html\[data-theme=dark\] /g)||[]).length,0,'no dark rule that only the button reaches');}
assert.match(css,/html\[data-theme=dark\]/);assert.match(css,/prefers-color-scheme:dark/);
assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{\.k-hero-pic img\{animation:none!important/);
// Hero: photo with srcset, sizes known (no layout shift), high priority; no SVG growing trees or falling leaves.
assert.match(html,/<source media="\(min-width:700px\)" srcset="\.\.\/assets\/kafala\/hero-1280\.webp" width="1280" height="720"/);
assert.match(html,/<img src="\.\.\/assets\/kafala\/hero-800\.webp" width="800" height="1000" alt="[^"]+" fetchpriority="high"/);
assert.doesNotMatch(html+css,/k-scene|k-lf|k-grow|k-sway|k-fall/,'old hero animation removed');
assert.match(css,/@keyframes k-zoom\{from\{transform:scale\(1\)\}to\{transform:scale\(1\.0[0-8]\)\}\}/,'zoom stays very subtle');
assert.match(css,/\.k-btn\{[^}]*min-height:52px/);assert.match(css,/\.k-theme\{[^}]*width:48px;height:48px/);
assert.doesNotMatch(html+css+js,/<video|googleapis|cdn\.|unpkg|jsdelivr/i,'no video, no external libraries or fonts');
{const unsafe=js.replace(/setAttribute\([^)]*\)/g,'').match(/'\+(?!esc\()[a-z]\.(name|msg|ded_name|text|title|q|a|desc|label|currency)\b/);assert.ok(!unsafe,'server strings are escaped in HTML: '+(unsafe&&unsafe[0]));}
assert.ok(!/speechSynthesis/.test(js));
// No fake data: the wall and counters come from the API; an empty wall invites the first tree.
assert.match(html,/كن أول من يزرع شجرة/);assert.doesNotMatch(html,/<b data-c="trees">[0-9٠-٩]/);
assert.match(js,/admin-api\/api\//);assert.match(js,/public\/kafala/);assert.match(js,/'kafala'/);
for(const e of ['kafala_tier_click','kafala_submit','kafala_wa','kafala_certificate_share'])assert.match(js,new RegExp("track\\('"+e+"'"),e);
assert.match(read('track.js'),/send\('kafala_view',\{p:'kafala'/);
// Certificate: canvas, gold frame, PNG download and Web Share with a fallback; the share link is the public page, never the private token.
assert.match(html,/<canvas id="cert-canvas" width="1200" height="850"/);assert.match(js,/toDataURL\('image\/png'\)/);assert.match(js,/navigator\.canShare/);
assert.doesNotMatch(js,/wa\.me\/\?text=[^;]*cert\b/);
// Size budget: page without fonts under 200KB (HTML + CSS + JS + tracking + logo).
const base=['kafala/index.html','kafala/kafala.css','kafala/kafala.js','track.js','assets/brand/logo-mascot-sm.webp'].reduce((s,f)=>s+size(f),0);
// The browser loads one hero picture; count the larger (desktop) one.
const budget=base+Math.max(size('assets/kafala/hero-1280.webp'),size('assets/kafala/hero-800.webp'));
assert.ok(size('assets/kafala/hero-1280.webp')<120*1024&&size('assets/kafala/hero-800.webp')<70*1024,'hero images stay small');
assert.ok(budget<200*1024,'page weight '+budget);
// SEO + site links.
assert.match(html,/<title>[^<]+<\/title>/);assert.match(html,/<meta name="description" content="[^"]{40,}">/);
assert.match(html,/<link rel="canonical" href="https:\/\/bustankids\.com\/kafala\/">/);assert.match(html,/og:image" content="https:\/\/bustankids\.com\/assets\/brand\/og-kafala\.png"/);
assert.ok(fs.existsSync(path.join(root,'assets/brand/og-kafala.png')));
assert.match(read('sitemap.xml'),/<loc>https:\/\/bustankids\.com\/kafala\/<\/loc>/);
const index=read('index.html');assert.equal((index.match(/href="kafala\/">اكفل تعلّم طفل/g)||[]).length,2,'footer + pricing links');
assert.match(index.slice(index.indexOf('class="L-pay"'),index.indexOf('class="L-pay"')+1200),/href="kafala\/"/,'link inside the pricing section');
assert.ok(!/شيكل|₪/.test(html+js),'kafala page shows no shekel');
assert.match(html,/id="k-cur">دولار</,'free amount is in dollars');
console.log('PASS: kafala page wording, no payment-data fields, honeypot, tokens/font/dark/reduced motion, '+Math.round(budget/1024)+'KB without fonts (incl. hero photo), links');
