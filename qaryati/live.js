/* قريتي داخل بستان: يتحقّق من الطالب والصف والصلاحية، ثم يجهّز window.BUSTAN_LIVE ويحمّل اللعبة (qaryati.js).
   - الصلاحية من الخادم: access.village في ردّ api/session (Village::on)، محفوظة بـ bustan_sync_access لتشتغل دون اتصال.
     access.kind === 'game' يعني حساب «اللعبة بس» المجاني: دروس بستان مسكّرة، والتمرين جوا اللعبة هو اللي بيبني.
   - الصف الثالث والرابع: رياضيات الصف هي اللي بتبني، بقواعد village-rules.json لكل صف.
   - اللعبة تقرأ حفظ المادة ولا تكتب فيه. بتكتب دفتر البناء bustan_village_v1 وسجل الأسئلة bustan_village_log_v1 بس،
     عبر طبقة المتعلّم (PROFILES.writer)، فيتزامنوا كباقي التقدّم. */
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
    const raw = String((st && st.grade) || (P.readProgress && P.readProgress('bustan_grade')) || '');
    const grade = raw === '4' ? 4 : raw === '3' || !raw || acc.kind === 'staff' ? 3 : 0;
    if (!grade) return gate('قريتي هلأ لطلاب الصف الثالث والرابع، ورياضيات الصف هي اللي بتبنيها.');
    const G = V.G(grade);
    let ledger = L.store.get(V.KEY), log = L.store.get(V.LOG);
    window.BUSTAN_LIVE = {
      who: p.id, name: p.name || '', grade, game: acc.kind === 'game',
      progress: () => L.store.get(G.key),
      ledger: () => ledger,
      log: () => log,
      device: () => (P.deviceId ? P.deviceId() : 'd'),
      next: () => { if (acc.kind === 'game') return null; const s = L.summary(G.subject); return s && s.nextLesson ? s.nextLesson.href : null; },
      home: '/g' + grade + '/math/' + (grade === 3 ? '#/home' : ''),
      subject: '/g' + grade + '/math/',
      account: '/account',
      /* يُدمجوا مع المحفوظ قبل الكتابة: تبويب ثاني أو سحب من الخادم ما بيضيّع عملية بناء ولا جواب. */
      write: led => { ledger = JSON.stringify(V.merge(L.store.get(V.KEY), led)); return L.store.set(V.KEY, ledger).catch(() => false); },
      answer: e => { log = JSON.stringify(V.logAdd(V.logMerge(L.store.get(V.LOG), log), Object.assign({ g: grade }, e), P.deviceId ? P.deviceId() : 'd')); return L.store.set(V.LOG, log).catch(() => false); },
      went: () => {}
    };
    /* صور الحالات والمستويات اللي بتنضاف لاحقًا بنفس الأسماء (img/<name>.webp): اللعبة بتستعملها إذا لقتها، وإلا بتضل على البديل المرسوم. */
    window.QARYATI_EXTRA_ART = Object.keys(V.RULES.buildings).flatMap(k => [k + '_dusty', k + '_cracked', k + '_lv2']);
    const s = document.createElement('script'); s.src = 'qaryati.js?v=vg2'; document.body.appendChild(s);
  };
  if (allowed()) return go();
  let tries = 0;
  const wait = setInterval(() => { if (allowed()) { clearInterval(wait); go(); } else if (++tries > 16) { clearInterval(wait); gate('قريتي لسا مش مفتوحة لهالحساب.'); } }, 250);
})();
