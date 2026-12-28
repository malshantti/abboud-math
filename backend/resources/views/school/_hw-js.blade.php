<script>
(()=>{const sel=document.getElementById('hw-subj'),box=document.getElementById('hw-list');if(!sel)return;const base={!! json_encode(route('school.bank', [$school, $section, 'CODE'])) !!};const cache={};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function load(){const c=sel.value;box.textContent='جارٍ تحميل الدروس…';try{cache[c]=cache[c]||(await (await fetch(base.replace('CODE',c)+'?v=2',{headers:{Accept:'application/json'}})).json());const ut=cache[c].unit_test!==false;
box.innerHTML=cache[c].units.map(u=>`<details class="u"><summary>${esc(u.t)}</summary>${ut?`<label class="chk"><input type="checkbox" name="items[]" value="T:${esc(u.id)}"> <span><b>اختبار الوحدة</b></span></label>`:''}${u.les.map(l=>`<label class="chk"><input type="checkbox" name="items[]" value="${esc(l.id)}"> <span>${esc(l.t)}</span></label>`).join('')}</details>`).join('')}catch(e){box.textContent='تعذّر التحميل. حدّث الصفحة.'}}
sel.addEventListener('change',load);window.hwOpen=()=>{if(!box.dataset.l){box.dataset.l=1;load()}}})();
</script>
