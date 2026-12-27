'use strict';
// A subject's service worker must never answer from another worker's cache.
// The root worker keeps its own copies of subject files in entrysub-*; with a
// site-wide caches.match(...,{ignoreSearch:true}) an old explore.js?v=old there
// won over the requested explore.js?v=new, so a deploy never reached returning visitors.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..'), ORIGIN = 'https://bustankids.com';
const files = execFileSync('git', ['ls-files', 'g*/*/sw.js'], {cwd: root, encoding: 'utf8'}).split('\n').filter(Boolean);

const strip = u => { const x = new URL(u); x.search = ''; return x.href; };
function storage(scope) {
  const map = new Map();
  const abs = q => new URL(typeof q === 'string' ? q : q.url, scope).href;
  const cache = () => {
    const entries = [];
    return {
      entries,
      async match(q, o) { const u = abs(q); const hit = entries.find(([k]) => o && o.ignoreSearch ? strip(k) === strip(u) : k === u); return hit && hit[1]; },
      async put(q, r) { const u = abs(q), i = entries.findIndex(([k]) => k === u); if (i >= 0) entries.splice(i, 1); entries.push([u, r]); },
      async addAll() {}, async keys() { return entries.map(([k]) => ({url: k})); },
    };
  };
  return {
    map,
    async open(n) { if (!map.has(n)) map.set(n, cache()); return map.get(n); },
    async keys() { return [...map.keys()]; },
    async delete(n) { return map.delete(n); },
    async match(q, o) { for (const c of map.values()) { const r = await c.match(q, o); if (r) return r; } },
  };
}
const res = body => ({ok: true, body, clone() { return this; }, async text() { return body; }});

(async () => {
  let checked = 0;
  for (const file of files) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    if (!/\b(caches\.match|ownMatch)\(/.test(src)) continue; // g1/g2 read only caches.open(V)
    assert.ok(!/caches\.match\(/.test(src), file + ' must not search every cache on the site');
    const dir = path.dirname(file), scope = `${ORIGIN}/${dir}/`;
    const caches = storage(scope), listeners = {};
    const ctx = {
      self: {addEventListener: (t, f) => { listeners[t] = f; }, registration: {scope}, skipWaiting() {}, clients: {claim() {}}},
      location: new URL(scope + 'sw.js'), caches, URL, Request: class { constructor(u) { this.url = new URL(u, scope).href; } },
      Response: {error: () => ({ok: false, error: true})}, clients: {claim() {}}, setTimeout, clearTimeout, console,
      fetch: async () => res('network'),
      importScripts: (...f) => f.filter(x => /live-sw\.js/.test(x)).forEach(() => vm.runInContext(fs.readFileSync(path.join(root, 'live-sw.js'), 'utf8'), ctx)),
    };
    ctx.self.location = ctx.location; ctx.addEventListener = ctx.self.addEventListener;
    vm.runInNewContext(src, ctx, {filename: file});
    const V = vm.runInNewContext('V', ctx), pre = V.slice(0, V.indexOf('-') + 1);
    // An older visit left the root worker's copy first in line, then this subject's own cache.
    const stale = await caches.open('entrysub-v1');
    await stale.put(`${scope}explore.js?v=old`, res('stale'));
    await stale.put(`${scope}only-in-root.js?v=1`, res('root-copy'));
    const own = await caches.open(V);
    await own.put(`${scope}explore.js?v=new`, res('fresh'));
    await own.put(`${scope}core.js?v=old`, res('own-old'));
    await own.put(`${scope}core.js?v=new`, res('own-new'));
    const ask = async url => {
      let p; const e = {request: {method: 'GET', url, mode: 'no-cors', headers: new Map()}, respondWith(x) { p = x; }, waitUntil() {}};
      listeners.fetch(e);
      assert.ok(p, file + ' answers ' + url);
      const r = await p; return r && r.body;
    };
    assert.equal(await ask(`${scope}explore.js?v=new`), 'fresh', file + ': the requested version wins over another cache\'s copy');
    assert.equal(await ask(`${scope}core.js?v=new`), 'own-new', file + ': the exact URL wins over an older ?v= in its own cache');
    assert.equal(await ask(`${scope}only-in-root.js?v=1`), 'network', file + ': a file only the root worker cached comes from the network');
    assert.ok(pre && V.startsWith(pre) && pre.endsWith('-'), file + ' has a cache prefix');
    checked++;
  }
  assert.ok(checked >= 24, 'all subject workers from grade 3 up are checked (' + checked + ')');

  // The root worker drops its old entrysub cache and prefers the exact URL.
  const rootSw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(rootSw, /SUB='entrysub-v2'/);
  assert.match(rootSw, /k\.startsWith\('entrysub-'\)&&k!==SUB/);
  assert.ok(!/caches\.match\(e\.request,\{ignoreSearch:true\}\)\.then\(r=>r\|\|(?:\(fallback|network)/.test(rootSw), 'root worker tries the exact URL before ignoring ?v=');
  console.log('sw-own-cache: ' + checked + ' subject workers OK');
})().catch(e => { console.error(e); process.exit(1); });
