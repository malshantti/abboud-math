'use strict';
// Round 2, P1-2: the g1/g2 top bar must fit phones (320, 360 and 390 px wide) once the learner badge joins it.
// There is no browser here, so this test adds up the widths that the CSS itself fixes (padding, gaps, the 46 px round
// buttons, the badge's padding and border, the 30 px logo) and estimates text from its font size: an Arabic letter
// about 0.47 em, a digit about 0.55 em, an emoji 1 em (the reviewer's estimate for the crumb was 103 px min-content).
// It reads every fixed number from shell.css and g1/shared/early.css, so a CSS change that breaks the fit fails here.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
const shell = read('shell.css'), early = read('g1/shared/early.css');
// The rules of one @media(max-width:N) block (nested braces aware), concatenated if several.
function media(css, n) {
  let out = '', i = 0;
  const head = '@media(max-width:' + n + 'px){';
  while ((i = css.indexOf(head, i)) >= 0) { let d = 1, j = i + head.length; for (; j < css.length && d; j++) { if (css[j] === '{') d++; else if (css[j] === '}') d--; } out += css.slice(i + head.length, j - 1); i = j; }
  return out;
}
const decl = (css, sel, prop) => { const re = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}', 'g'); let m, v = null; while ((m = re.exec(css))) { const d = new RegExp('(?:^|;)' + prop + ':([^;!}]+)').exec(m[1]); if (d) v = d[1].trim(); } return v; };
const px = v => { assert.ok(v != null, 'value present'); const n = parseFloat(v); assert.ok(isFinite(n), 'numeric ' + v); return n; };

const m740 = media(shell, 740), m420 = media(shell, 420), m360 = media(shell, 360), e700 = media(early, 700);
const padX = px((decl(m740, '.g1-topbar', 'padding') || '').split(/\s+/)[1]) * 2;      // 8px 14px → 28
const outerGap = px(decl(e700, '.g1-topbar', 'gap'));                                   // crumb ↔ actions
const btn = px(decl(shell, '.bk-theme,.bk-me', 'width'));                                // three round buttons
const actGap = px(decl(m420, '.g1-topbar .g1-actions', 'gap'));
const logo = px(decl(shell, '.bk-logo-sm', 'width'));
const crumbGap = px(decl(shell, '.bk-crumb', 'gap'));
const crumbFont = px(decl(shell, '.bk-crumb', 'font').match(/(\d+)px/)[1]);
// longest word of «بستان التعلّم» (min-content); never below the reviewer's 103 px estimate for the whole crumb
const word = Math.max('التعلم'.length * 0.47 * crumbFont, 103 - logo - crumbGap);
const badgePad = decl(m420, '.g1-topbar .bk-learn', 'padding').split(/\s+/).map(parseFloat);
const badgeFont = px(decl(m420, '.g1-topbar .bk-learn', 'font-size'));
const badgeMin = px(decl(m420, '.g1-topbar .bk-learn', 'min-width'));
const flame = px(decl(shell, '.bk-learn-f,.bk-learn-s', 'font-size'));
const border = 1.5 * 2, inner = 2;                                                       // .g1-topbar .bk-learn border 1.5px; gap 2px at ≤420
ok(/\.g1-topbar \.bk-learn-s,\.g1-topbar \.bk-learn-n\{display:none\}/.test(m420), 'at ≤420px the early-grade badge shows 🔥 and the streak only (stars stay in its label)');
ok(/\.g1-topbar \.bk-crumb-home\{display:none\}/.test(m360), 'at ≤360px the brand text gives way to the logo (the link keeps its accessible name)');
ok(/flex-wrap:wrap/.test(decl(m420, '.g1-topbar .g1-actions', 'flex-wrap') ? 'flex-wrap:' + decl(m420, '.g1-topbar .g1-actions', 'flex-wrap') : ''), 'the actions may wrap (offline label «نتعلّم دون إنترنت»)');
ok(/crumb\.setAttribute\('aria-label'/.test(read('shell.js')), 'crumb link keeps an accessible name when its text is hidden');
for (const digits of [1, 2, 3]) {
  const badge = Math.max(badgeMin, badgePad[1] * 2 + border + flame + inner + digits * 0.55 * badgeFont);
  for (const vw of [390, 375, 361, 360, 320]) {
    const crumb = vw <= 360 ? logo : logo + crumbGap + word;  // the ≤360px rule hides the brand text
    const total = padX + crumb + outerGap + 3 * btn + badge + 3 * actGap;
    if (process.env.SHOW) console.log(vw, digits, total.toFixed(1)); ok(total <= vw, `g1 top bar fits ${vw}px with a ${digits}-digit streak: ${total.toFixed(1)}px`);
  }
}
console.log('learner-topbar: ' + checks + ' checks passed');
