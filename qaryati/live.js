/* قريتي داخل بستان: يتحقّق من الطالب والصف ومفتاح التجربة، ثم يجهّز window.BUSTAN_LIVE ويحمّل اللعبة (qaryati.js).
   - المفتاح من الخادم: access.village في ردّ api/session (Village::on)، محفوظ بـ bustan_sync_access ليشتغل دون اتصال.
   - المرحلة ١ لطلاب الصف الثالث بس، ورياضيات الثالث هي اللي بتبني.
   - اللعبة تقرأ حفظ المادة ولا تكتب فيه؛ تكتب دفتر البناء bustan_village_v1 وحده، عبر طبقة المتعلّم (PROFILES.writer)، فيتزامن كباقي التقدّم. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const J = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const gate = t => { $('gate-t').textContent = t; $('gate').classList.add('on'); const l = $('loader'); if (l) l.remove(); };
  const P = window.PROFILES, L = window.LEARNER, V = window.VILLAGE;
  const p = P && P.current ? P.current() : null;
  if (!p || !L || !V) return gate('افتحي قريتي من حساب الطالب.');
  /* sync.js (يحمّله profiles.js) بيحدّث صلاحيات الحساب من الخادم؛ أول زيارة بنستنّى ردّه شوي قبل ما نقرّر. */
  const allowed = () => (J('bustan_sync_access') || {}).village === true;
  const go = () => {
  const acc = J('bustan_sync_access') || {}, st = P.accountStudent ? P.accountStudent(p.id) : null;
  const grade = String((st && st.grade) || (P.readProgress && P.readProgress('bustan_grade')) || '');
  if (acc.kind !== 'staff' && grade && grade !== '3') return gate('قريتي هلأ لطلاب الصف الثالث، ودروس الرياضيات هي اللي بتبنيها.');
  let ledger = L.store.get(V.KEY);
  window.BUSTAN_LIVE = {
    who: p.id, name: p.name || '',
    progress: () => L.store.get(V.RULES.key),
    ledger: () => ledger,
    device: () => (P.deviceId ? P.deviceId() : 'd'),
    next: () => { const s = L.summary(V.RULES.subject); return s && s.nextLesson ? s.nextLesson.href : null; },
    /* يُدمج مع المحفوظ قبل الكتابة: تبويب ثاني أو سحب من الخادم ما بيضيّع عملية بناء. */
    write: led => { ledger = JSON.stringify(V.merge(L.store.get(V.KEY), led)); return L.store.set(V.KEY, ledger).catch(() => false); },
    went: () => {}
  };
  /* صور الحالات والمستويات اللي بتنضاف لاحقًا بنفس الأسماء (img/<name>.webp): اللعبة بتستعملها إذا لقتها، وإلا بتضل على البديل المرسوم. */
  window.QARYATI_EXTRA_ART = Object.keys(V.RULES.buildings).flatMap(k => [k + '_dusty', k + '_cracked', k + '_lv2']);
  const s = document.createElement('script'); s.src = 'qaryati.js?v=vg1'; document.body.appendChild(s);
  };
  if (allowed()) return go();
  let tries = 0;
  const wait = setInterval(() => { if (allowed()) { clearInterval(wait); go(); } else if (++tries > 16) { clearInterval(wait); gate('قريتي لسا تجربة، ومش مفتوحة لهالحساب.'); } }, 250);
})();
