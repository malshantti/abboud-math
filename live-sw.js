/* ما نُشر من لوحة الإدارة (content-live) في عامل خدمة كل مادة: يستورده sw.js، ويسأله أولًا في كل طلب: if(self.LIVE(e))return;
   من الشبكة أولًا، وآخر نسخة وصلت كاملة إن تأخّرت الشبكة أو انقطعت. لا شيء منشور (٤٠٤): ملف فارغ، وتبقى دروس الموقع كما هي.
   يُحفظ في ذاكرة واحدة لكل المواد مستقلّة عن V، فلا يضيع مع إصدار جديد من المادة. */
(() => {
  'use strict';
  const js = t => new Response(t, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
  async function live(e, url) {
    const box = await caches.open('bustan-live');
    const net = fetch(url, { cache: 'no-cache' }).then(async r => {
      if (r.status === 404 || r.status === 410) { await box.delete(url); return js(''); }
      if (!r.ok || !/javascript/.test(r.headers.get('content-type') || '')) throw Error('live');
      const t = await r.text(); try { await box.put(url, js(t)); } catch (x) {} return js(t);
    });
    e.waitUntil(net.catch(() => {}));
    const old = await box.match(url);
    return Promise.race([net.catch(() => old || js('')), new Promise(ok => setTimeout(() => ok(old || js('')), old ? 1200 : 2500))]);
  }
  self.LIVE = e => {
    const u = new URL(e.request.url);
    if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.includes('/content-live/')) return false;
    e.respondWith(live(e, u.origin + u.pathname)); return true;
  };
})();
