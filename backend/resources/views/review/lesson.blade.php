@extends('layouts.manage')
@section('title', $l->title)
@section('content')
@include('partials.review-css')
<style>
#rv{max-width:900px}#rv [hidden]{display:none!important}
.rv-meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:-8px 0 14px;color:var(--ink2)}.rv-acts{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 18px}
#rv .card{margin-bottom:16px}
.rv-p{border-top:1px solid var(--line2);padding:12px 0;scroll-margin-top:12px}.rv-p:first-of-type{border-top:0}
.rv-ph{display:flex;gap:10px;align-items:center;justify-content:space-between}.rv-ph h3{margin:0;font-size:14px;color:var(--muted);font-weight:600}
.rv-add{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink2);font:600 14px/1.4 inherit;font-family:inherit;cursor:pointer}.rv-add:hover{border-color:var(--leaf)}
.rv-c{margin:6px 0 0;min-width:0}.rv-l{display:block;font-size:13px;color:var(--muted);font-weight:600}.rv-t{margin:0;font-size:17px;line-height:1.8;white-space:pre-line;overflow-wrap:anywhere}.rv-t[dir=ltr]{text-align:left;width:fit-content;max-width:100%}
.rv-c:has(>.rv-l){display:grid;grid-template-columns:120px minmax(0,1fr);gap:0 14px;align-items:baseline}.rv-c.is-html:has(>.rv-l),.rv-c.is-image:has(>.rv-l),.rv-c.is-choice:has(>.rv-l){align-items:start}
@media (max-width:640px){.rv-c:has(>.rv-l){grid-template-columns:84px minmax(0,1fr);gap:0 10px}}
.rv-op{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px}.rv-op li{padding:5px 14px;border:1px solid var(--line);border-radius:10px;font-size:16px}.rv-op li.is-right{border-color:#7fae3a;background:#eef6e0;font-weight:700}.rv-op small{color:#33560b;font-weight:600;margin-inline-start:6px}
.rv-sub{margin:4px 0 0;padding-inline-start:22px}.rv-sub>li{margin:0 0 6px}
.rv-c img,.rv-html img,.rv-html svg{max-width:min(100%,460px);height:auto;border-radius:10px}.rv-html{overflow-x:auto;font-size:17px;line-height:1.8}.rv-html table{border-collapse:collapse}.rv-html td,.rv-html th{border:1px solid var(--line);padding:4px 10px}.rv-html button{pointer-events:none}
.rv-note{margin-top:10px;padding:12px 14px;border:1px solid #f0d98a;border-radius:12px;background:#fffaea}.rv-note fieldset{border:0;margin:0 0 8px;padding:0;display:flex;flex-wrap:wrap;gap:4px 18px}.rv-note label{display:inline-flex;align-items:center;gap:7px;margin:0;min-height:36px;cursor:pointer}.rv-note input[type=radio]{width:20px;height:20px;margin:0;min-height:0}.rv-note textarea,#rv-all textarea{width:100%;box-sizing:border-box;min-height:76px}
.rv-h{list-style:none;margin:0;padding:0}.rv-h>li{border-top:1px solid var(--line2);padding:10px 0}.rv-h>li:first-child{border-top:0}.rv-h p{margin:4px 0 0;white-space:pre-line;overflow-wrap:anywhere}
.rv-check{display:flex;gap:10px;align-items:flex-start;margin:0;padding:8px 0;cursor:pointer;font-weight:500}.rv-check input{width:22px;height:22px;min-height:0;margin:2px 0 0;flex:none}
.rv-diff ins{background:#dff0c4;color:#2c4a0a;text-decoration:none;padding:1px 4px;border-radius:5px}.rv-diff del{background:#fbe3e1;color:#8a2a24;padding:1px 4px;border-radius:5px}
#rv-end .savebar{margin-top:14px}#rv-end .savebar .btn{min-width:0}.savebar .rv-two{display:flex;flex-wrap:wrap;gap:8px}
@media (max-width:640px){.savebar .rv-two,.savebar .rv-two .btn{width:100%}}
</style>
<div id="rv">
<div class="head"><h1><a class="back" href="{{ route('review.home', ['subject' => $l->subject_key]) }}" aria-label="رجوع إلى قائمة الدروس">@include('partials.admin-icon',['name'=>'back'])</a><span dir="auto">{{ $l->title }}</span></h1></div>
<p class="rv-meta"><span>{{ $ar::subject($l->subject_key) }}@if ($l->unit)، {{ $l->unit }}@endif، النسخة {{ $ar::num($no) }}</span>
  <span class="rv-badge is-{{ $l->state }}">{{ ['waiting' => $l->event ? 'عُدّل بعد الملاحظات' : 'ينتظر المراجعة', 'changes' => 'طُلب تعديله', 'stale' => 'تغيّر بعد الاعتماد', 'approved' => 'معتمد'][$l->state] }}</span>
  @if ($l->draft)<span class="rv-badge">مسودة لا يراها الأطفال بعد</span>@endif</p>
<p class="rv-acts"><a class="btn" href="{{ $try }}" target="_blank" rel="noopener">جرّب كطالب</a>@if ($next)<a class="btn ghost" href="{{ route('review.lesson', [$next->subject_key, $next->local_id]) }}">تخطَّ إلى الدرس التالي</a>@endif @if ($admin)<a class="btn ghost" href="{{ route('manage.lessons.edit', [$l->subject_key, $l->local_id]) }}">عدّل الدرس</a>@endif</p>

@if ($auto->isNotEmpty())
<section class="card"><h2>تنبيهات آلية</h2><p class="hint" style="margin-top:0">كتبها فحص آلي، وقد تكون خاطئة. ليست مراجعة: القرار لك.</p>
<ul class="rv-h">@foreach ($auto as $a)<li><span class="rv-badge is-auto">{{ $a->status === 'ai_flagged' ? 'تنبيه آلي' : 'فحص آلي بلا تنبيه' }}</span> <span class="hint">{{ $ar::when($a->created_at, false) }}@unless ($a->current)، قبل آخر تعديل على الدرس@endunless</span><p>{{ $a->note }}</p></li>@endforeach</ul></section>
@endif

@if ($changes)
<section class="card"><h2>ما تغيّر منذ آخر مراجعة</h2>
<ul class="rv-h rv-diff">@foreach ($changes as $d)<li><b>{{ $d['at'] }}</b>
  @if (isset($d['media']))<p>{{ ['added' => 'أُضيف', 'removed' => 'حُذف', 'changed' => 'تغيّر'][$d['kind']] }} {{ $d['media'] === 'audio' ? 'التسجيل' : 'الصورة' }}</p>
  @else @if ($d['before'] !== null && $d['before'] !== '')<p><del dir="auto">{{ $d['before'] }}</del></p>@endif @if ($d['after'] !== null && $d['after'] !== '')<p><ins dir="auto">{{ $d['after'] }}</ins></p>@endif @endif</li>@endforeach</ul></section>
@endif

@if ($history->isNotEmpty())
<section class="card"><h2>قرارات سابقة</h2>
<ul class="rv-h">@foreach ($history as $h)<li><span class="rv-badge is-{{ $h->status }}">{{ $h->status === 'approved' ? 'اعتماد' : 'طلب تعديل' }}</span> <span>{{ $h->actor_name }}، {{ $h->actor_role === 'admin' ? 'مشرف' : 'مدقق' }}، {{ $ar::when($h->created_at) }}</span>@if ($h->version_id !== $l->version) <span class="hint">على نسخة سابقة</span>@endif
  @if ($h->note)<p>{{ $h->note }}</p>@endif
  @foreach ($h->comments as $c)<p><span class="rv-badge is-{{ $c->verdict === 'wrong' ? 'wrong' : 'changes' }}">{{ \App\Support\Reviews::VERDICTS[$c->verdict] }}</span> <b>{{ $c->place }}:</b> {{ $c->body }} @if ($c->resolved_at)<span class="hint">عولجت</span>@endif</p>@endforeach</li>@endforeach</ul></section>
@endif

<form method="post" action="{{ route('review.store', [$l->subject_key, $l->local_id]) }}" id="rv-form">@csrf
<input type="hidden" name="version" value="{{ $l->version }}"><input type="hidden" name="hash" value="{{ $l->hash }}">
@foreach ($sections as $s)
<section class="card"><h2>{{ $s['title'] }}</h2>
@foreach ($s['parts'] as $p)
<div class="rv-p" data-at="{{ $p['at'] }}"><div class="rv-ph"><h3>{{ $p['name'] }}</h3><button type="button" class="rv-add" aria-label="اكتب ملاحظة على {{ $s['title'] }}: {{ $p['name'] }}">اكتب ملاحظة</button></div>
@include('review.cells', ['cells' => count($p['cells']) === 1 && $p['cells'][0]['label'] === $p['name'] ? [['label' => ''] + $p['cells'][0]] : $p['cells']])
</div>
@endforeach
</section>
@endforeach
<p class="hint">الأسئلة التي يولّدها الموقع والرسوم المتحرّكة والتسجيلات تظهر في «جرّب كطالب».</p>

<section class="card" id="rv-end"><h2>قرارك</h2>
<fieldset style="border:0;margin:0;padding:0"><legend class="hint" style="margin-bottom:4px">للاعتماد، أكّد النقاط الأربع:</legend>
@foreach (\App\Support\Reviews::CHECKS as $k => $label)<label class="rv-check"><input type="checkbox" name="checks[]" value="{{ $k }}"><span>{{ $label }}</span></label>@endforeach</fieldset>
<div id="rv-all" style="margin-top:12px"><label for="note">{{ $admin ? 'ملاحظة عامة (للاعتماد: لماذا تعتمده من غير مدقق)' : 'ملاحظة عامة (اختيارية)' }}</label><textarea id="note" name="note" maxlength="3000"></textarea></div>
<div class="savebar"><p id="rv-msg" role="status">لم تكتب ملاحظات على هذا الدرس.</p><div class="rv-two"><button class="btn ghost" type="submit" name="status" value="changes" id="rv-changes">اطلب تعديلًا</button><button class="btn" type="submit" name="status" value="approved" id="rv-ok">اعتمد الدرس</button></div></div>
</section>
</form>
</div>
<template id="rv-note"><div class="rv-note"><fieldset><legend class="sr">نوع الملاحظة</legend>@foreach (\App\Support\Reviews::VERDICTS as $k => $label)<label><input type="radio" value="{{ $k }}" @checked($k === 'fix')> {{ $label }}</label>@endforeach</fieldset>
<label class="sr">الملاحظة</label><textarea maxlength="3000" placeholder="ما المطلوب؟" aria-label="الملاحظة"></textarea><button type="button" class="rv-add" data-del style="margin-top:8px">احذف الملاحظة</button></div></template>
<script>
(function(){
var f=document.getElementById('rv-form'),msg=document.getElementById('rv-msg'),ok=document.getElementById('rv-ok'),ask=document.getElementById('rv-changes'),note=document.getElementById('note'),tpl=document.getElementById('rv-note');
var KEY='bk_review_',mine=KEY+@json(auth()->id())+'_'+@json($l->version),n=0,sent=false,admin=@json($admin);
/* ما يُكتب يبقى على هذا الجهاز حتى يُرسَل، فلا يضيع إن أُغلقت الصفحة. */
function keep(){try{var d=read();(d.notes.length||d.note||d.checks.length)?localStorage.setItem(mine,JSON.stringify(d)):localStorage.removeItem(mine)}catch(e){}}
function read(){return{notes:[].map.call(f.querySelectorAll('.rv-note'),function(b){return{at:b.parentNode.dataset.at,verdict:b.querySelector('input:checked').value,body:b.querySelector('textarea').value}}).filter(function(x){return x.body.trim()}),note:note.value,checks:[].map.call(f.querySelectorAll('[name="checks[]"]:checked'),function(c){return c.value})}}
function add(p,verdict,body){var b=tpl.content.firstElementChild.cloneNode(true),i=n++;b.querySelectorAll('input').forEach(function(r){r.name='notes['+i+'][verdict]';if(verdict)r.checked=r.value===verdict});
 var t=b.querySelector('textarea'),h=document.createElement('input');t.name='notes['+i+'][body]';t.value=body||'';h.type='hidden';h.name='notes['+i+'][at]';h.value=p.dataset.at;b.append(h);p.append(b);p.querySelector('.rv-add').hidden=true;return t}
function count(){var c=read().notes.length;ok.disabled=c>0;msg.textContent=c?'ملاحظاتك: '+c+'. أرسلها ليعدّل المشرف الدرس.':'لم تكتب ملاحظات على هذا الدرس.';ask.textContent=c?'أرسل الملاحظات واطلب التعديل':'اطلب تعديلًا'}
f.addEventListener('click',function(e){var b=e.target.closest('.rv-add');if(!b)return;var p=b.closest('.rv-p');if(b.hasAttribute('data-del')){b.closest('.rv-note').remove();var a=p.querySelector('.rv-add');a.hidden=false;a.focus()}else add(p).focus();count();keep()});
f.addEventListener('input',function(){count();keep()});
f.addEventListener('submit',function(e){var d=read(),how=e.submitter&&e.submitter.value,why='';
 if(how==='approved'){if(d.checks.length<4)why='أكّد النقاط الأربع كلها قبل الاعتماد.';else if(admin&&!d.note.trim())why='اكتب في الملاحظة العامة لماذا تعتمد الدرس بنفسك من غير مدقق.'}
 else if(!d.notes.length&&!d.note.trim())why='اكتب ما المطلوب تعديله: ملاحظة على جزء من الدرس، أو ملاحظة عامة.';
 if(why||sent){e.preventDefault();if(why){msg.textContent=why;msg.style.color='#8a2a24'}return}sent=true});
addEventListener('pageshow',function(){sent=false});
try{@if (session('decided'))localStorage.removeItem(KEY+@json(auth()->id())+'_'+@json(session('decided')));@endif
var d=JSON.parse(localStorage.getItem(mine)||'null');if(d){note.value=d.note||'';d.notes.forEach(function(x){var p=[].find.call(f.querySelectorAll('.rv-p'),function(p){return p.dataset.at===x.at});if(p)add(p,x.verdict,x.body)});d.checks.forEach(function(v){var c=f.querySelector('[name="checks[]"][value="'+v+'"]');if(c)c.checked=true})}}catch(e){}
count();
})();
</script>
@endsection
