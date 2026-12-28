@extends('layouts.manage')
@section('title', 'دروس الموقع')
@section('content')
<style>
.lv-top{display:grid;gap:10px}.lv-top p{margin:0}.lv-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lv-badge{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12.5px;font-weight:600;background:#e6f2d6;color:#3d6410}.lv-badge.warn{background:#fff1cc;color:#7a5200}.lv-badge.bad{background:#fbe3e1;color:#8a2a24}
.lv-part{font:600 16px/1.5 Plex,sans-serif;margin:22px 0 10px}
.lv-units,.lv-les{list-style:none;margin:0;padding:0;display:grid;gap:10px}.lv-les{gap:0}
.lv-unit{border:1px solid var(--line);border-radius:14px;background:var(--surface);overflow:hidden}
.lv-unit>header,.lv-les>li{display:flex;gap:10px;align-items:center;padding:9px 14px;min-width:0}.lv-unit>header{background:#f6f8f3}.lv-unit>header b{font-size:15.5px}
.lv-les>li{border-top:1px solid var(--line)}
.lv-name{flex:1;min-width:0;overflow-wrap:anywhere}.lv-name small{color:var(--muted);display:inline-block;margin-inline-start:6px}
.lv-hide{display:inline-flex;align-items:center;gap:7px;font-size:14px;white-space:nowrap;margin:0;cursor:pointer;min-height:36px}.lv-hide input{width:20px;height:20px;margin:0}
.lv-ed{display:inline-flex;align-items:center;min-height:36px;padding:0 6px;font-weight:700}
.lv-mv{display:inline-flex;gap:4px}.lv-mv button{width:36px;height:36px;display:grid;place-items:center;border:1px solid var(--line);border-radius:10px;background:var(--surface);cursor:pointer;padding:0;color:var(--ink2)}.lv-mv button:disabled{opacity:.3;cursor:default}.lv-mv svg{width:18px;height:18px}
.is-off>.lv-name,.is-off>header .lv-name{text-decoration:line-through;color:var(--muted)}.lv-unit.is-off .lv-les{opacity:.5}
.lv-rel{display:grid;gap:8px;margin:0;padding:0;list-style:none}.lv-rel li{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;border-top:1px solid var(--line);padding:10px 0}.lv-rel li:first-child{border-top:0}.lv-rel .grow{flex:1;min-width:180px}.lv-rel form{margin:0}
@media (max-width:640px){.lv-unit>header,.lv-les>li{flex-wrap:wrap;padding:9px 11px}.lv-name{flex-basis:100%}}
</style>
<div class="head"><h1>دروس الموقع</h1></div>
@if ($key === null)
<p class="empty card">لم تُستورد دروس الموقع إلى قاعدة البيانات بعد.</p>
@else
<p class="lead">عدّل درسًا، أو أضف جديدًا، أو أخفِ درسًا، أو غيّر الترتيب ثم انشر. تقدّم الأطفال محفوظ دائمًا: الدرس المخفي لا يظهر ولا يُحسب، وإن أظهرته عاد تقدّمه كما كان.</p>
@if (count($ready) > 1)
<form class="filters" method="get" style="margin-bottom:14px"><div><label for="subject">المادة</label><select id="subject" name="subject">@foreach (collect($ready)->groupBy(fn ($k) => (int) substr($k, 1)) as $g => $keys)<optgroup label="{{ $ar::grade((int) $g) }}">@foreach ($keys as $k)<option value="{{ $k }}" @selected($k === $key)>{{ $ar::subject($k) }}</option>@endforeach</optgroup>@endforeach</select></div><div class="go"><button class="btn small" type="submit">عرض</button></div></form>
@endif
<section class="card lv-top" style="margin-bottom:16px" aria-label="المنشور الآن">
  <div class="lv-row"><b>{{ $ar::subject($key) }}</b>
    @if (! $active)<span class="lv-badge">دروس الموقع كما هي</span>
    @else<span class="lv-badge">الإصدار {{ $ar::num($active->no) }}</span><span class="hint">{{ $active->note }}، منذ {{ $ar::when($active->activated_at) }}</span>@endif
  </div>
  <div class="lv-row"><a class="btn small" href="{{ route('manage.lessons.add', $key) }}">@include('partials.admin-icon',['name'=>'plus'])أضف درسًا أو وحدة</a><a class="btn ghost small" href="{{ route('manage.lessons.play-add', $key) }}">@include('partials.admin-icon',['name'=>'plus'])أضف مختبرًا أو مغامرة</a></div>
  @if ($status === 'missing' || $status === 'changed')
  <div class="lv-row" role="alert"><span class="lv-badge bad">{{ $status === 'missing' ? 'ملف الدروس المنشور غير موجود' : 'ملف الدروس على الموقع ليس الإصدار المنشور' }}</span>
    <span>{{ $status === 'missing' ? 'الأطفال يرون الآن دروس الموقع الأصلية.' : 'غيّره شيء من خارج هذه الصفحة.' }}</span>
    @if ($active)<form method="post" action="{{ route('manage.lessons.rewrite', $key) }}">@csrf<button class="btn small" type="submit">اكتب الملف من جديد</button></form>@endif
  </div>
  @endif
</section>

@if ($pending)
<section class="card" style="margin-bottom:16px" id="lv-new"><h2>جديد لم يُنشر</h2><p class="hint" style="margin-top:0">دروس أضفتها ولا يراها الأطفال. أكملها ثم انشرها من صفحة الدرس.</p>
<ul class="lv-rel">@foreach ($pending as $l)<li><span class="grow"><b>{{ $l['title'] }}</b> <span class="hint">{{ $l['new_unit'] ? 'في وحدة جديدة' : 'في وحدة' }}: {{ $l['unit'] }}</span></span>
  <a class="lv-ed" href="{{ route('manage.lessons.edit', [$key, $l['id']]) }}" aria-label="أكمل درس {{ $l['title'] }}">أكمل الدرس</a>
  @unless ($l['was'])<form method="post" action="{{ route('manage.lessons.discard', [$key, $l['id']]) }}" onsubmit="return confirm('حذف هذه المسودة وكل ما كتبته فيها؟')">@csrf<button class="btn ghost small" type="submit" aria-label="احذف مسودة {{ $l['title'] }}">احذف</button></form>@endunless</li>@endforeach</ul></section>
@endif
@if ($made && ! str_ends_with($key, '6-english') && ! str_ends_with($key, '8-english'))
<section class="card" style="margin-bottom:16px"><h2>أسماء الوحدات المضافة</h2>
<ul class="lv-rel">@foreach ($made as $id => $title)<li><form method="post" action="{{ route('manage.lessons.rename', [$key, $id]) }}" class="lv-row" style="flex:1">@csrf<input name="title" value="{{ $title }}" maxlength="120" required aria-label="اسم الوحدة {{ $title }}" style="flex:1;min-width:180px;margin:0"><button class="btn ghost small" type="submit">احفظ الاسم</button></form></li>@endforeach</ul></section>
@endif

<form method="post" action="{{ route('manage.lessons.publish', $key) }}" id="lv">@csrf
<input type="hidden" name="seen" value="{{ $active->id ?? 0 }}">
@php($parts = collect($tree)->groupBy('part'))
@if (collect($tree)->contains(fn ($u) => $u['kind'] === 'lesson' && $u['free']))<p class="hint" style="margin:0 0 4px">دروس «تمارين عامة» والدروس المدموجة في غيرها لا تظهر هنا: تبقى مع وحدتها، وتختفي إن أخفيت الوحدة كلها.</p>@endif
@foreach ($parts as $part => $units)
<h2 class="lv-part">{{ \App\Support\LiveContent::partName((string) $part, $parts->count() > 1) }}</h2>
<ol class="lv-units">
@foreach ($units as $u)
@php($whole = $u['kind'] === 'unit') {{-- the unit is one lesson (grades 6 and 8 English), so it has one row --}}
@php($off = $u['hidden'] || ($whole && collect($u['lessons'])->every('hidden', true)))
  <li class="lv-unit @if ($off) is-off @endif" data-row>
    <header><input type="hidden" name="units[]" value="{{ $u['id'] }}">
      <span class="lv-name"><b>{{ $u['title'] }}</b><small><bdi dir="ltr">{{ $u['id'] }}</bdi></small>
        @if ($u['made'])<span class="lv-badge">مضافة</span>@elseif ($whole && collect($u['lessons'])->contains(fn ($l) => $l['version']))<span class="lv-badge">معدّل</span>@endif
        @if ($whole && collect($u['lessons'])->contains(fn ($l) => $l['draft']))<span class="lv-badge warn">مسودة</span>@endif
        @if ($homework[$u['id']] ?? 0)<span class="lv-badge warn">واجبات مدرسية مفتوحة: {{ $ar::num($homework[$u['id']]) }}</span>@endif</span>
      @if ($whole)<a class="lv-ed" href="{{ route('manage.lessons.edit', [$key, array_key_first($u['lessons'])]) }}" aria-label="عدّل: {{ $u['title'] }}">عدّل</a>@endif
      <label class="lv-hide"><input type="checkbox" name="hidden_units[]" value="{{ $u['id'] }}" @checked($off) data-off>أخفِ الوحدة</label>
      <span class="lv-mv"><button type="button" data-mv="-1" aria-label="قدّم الوحدة: {{ $u['title'] }}">@include('partials.admin-icon',['name'=>'up'])</button><button type="button" data-mv="1" aria-label="أخّر الوحدة: {{ $u['title'] }}">@include('partials.admin-icon',['name'=>'down'])</button></span>
    </header>
    @if ($whole)
    @foreach ($u['lessons'] as $l)<input type="hidden" name="lessons[{{ $u['id'] }}][]" value="{{ $l['id'] }}">@endforeach
    @else
    <ol class="lv-les">
    @foreach ($u['lessons'] as $l)
      <li class="@if ($l['hidden']) is-off @endif" data-row><input type="hidden" name="lessons[{{ $u['id'] }}][]" value="{{ $l['id'] }}">
        <span class="lv-name">{{ $l['title'] }}<small>@if ($l['page'])ص {{ $ar::num((int) $l['page'] >= 1000 ? (int) $l['page'] - 1000 : $l['page']) }} @endif<bdi dir="ltr">{{ $l['id'] }}</bdi></small>
          @if ($l['made'])<span class="lv-badge">مضاف</span>@elseif ($l['version'])<span class="lv-badge">معدّل</span>@endif
          @if ($l['draft'])<span class="lv-badge warn">مسودة</span>@endif
          @if ($homework[$l['id']] ?? 0)<span class="lv-badge warn">واجبات مدرسية مفتوحة: {{ $ar::num($homework[$l['id']]) }}</span>@endif</span>
        <a class="lv-ed" href="{{ route('manage.lessons.edit', [$key, $l['id']]) }}" aria-label="عدّل درس {{ $l['title'] }}">عدّل</a>
        <label class="lv-hide"><input type="checkbox" name="hidden_lessons[]" value="{{ $l['id'] }}" @checked($l['hidden']) data-off aria-label="أخفِ درس {{ $l['title'] }}">أخفِ</label>
        @if ($u['kind'] !== 'section')<span class="lv-mv"><button type="button" data-mv="-1" aria-label="قدّم درس {{ $l['title'] }}">@include('partials.admin-icon',['name'=>'up'])</button><button type="button" data-mv="1" aria-label="أخّر درس {{ $l['title'] }}">@include('partials.admin-icon',['name'=>'down'])</button></span>@endif
      </li>
    @endforeach
    </ol>
    @endif
  </li>
@endforeach
</ol>
@endforeach
<div class="savebar"><p id="lv-msg" role="status">يصل التعديل إلى الأطفال عند فتح المادة من جديد.</p><button class="btn" type="submit">@include('partials.admin-icon',['name'=>'globe'])انشر التعديل</button></div>
</form>

@if ($plays)
<section class="card" style="margin-top:20px" id="lv-play"><h2>مختبرات ومغامرات مضافة</h2><p class="hint" style="margin-top:0">تظهر للأطفال تحت مختبرات المادة ومغامراتها، ولا تُحسب من دروسها. ما نُشر مرة يُخفى ولا يُحذف.</p>
<ul class="lv-rel">@foreach ($plays as $p)<li><span class="grow"><b>{{ $p['title'] }}</b> <span class="hint">{{ $p['place'] }}، {{ $p['play'] }}</span>
  @if ($p['hidden'])<span class="lv-badge warn">مخفي</span>@elseif ($p['live'])<span class="lv-badge">منشور</span>@endif @if ($p['draft'])<span class="lv-badge warn">مسودة</span>@endif</span>
  <a class="lv-ed" href="{{ route('manage.lessons.edit', [$key, $p['id']]) }}" aria-label="{{ $p['live'] ? 'عدّل' : 'أكمل' }} {{ $p['title'] }}">{{ $p['live'] ? 'عدّل' : 'أكمل' }}</a>
  @if ($p['live'])<form method="post" action="{{ route('manage.lessons.play-hide', [$key, $p['id']]) }}">@csrf<input type="hidden" name="hide" value="{{ $p['hidden'] ? 0 : 1 }}"><button class="btn ghost small" type="submit" aria-label="{{ $p['hidden'] ? 'أظهر' : 'أخفِ' }} {{ $p['title'] }}">{{ $p['hidden'] ? 'أظهر' : 'أخفِ' }}</button></form>
  @elseif (! $p['was'])<form method="post" action="{{ route('manage.lessons.discard', [$key, $p['id']]) }}" onsubmit="return confirm('حذف هذه المسودة وكل ما كتبته فيها؟')">@csrf<button class="btn ghost small" type="submit" aria-label="احذف مسودة {{ $p['title'] }}">احذف</button></form>@endif</li>@endforeach</ul></section>
@endif

@if ($basics->count())
<section class="card" style="margin-top:20px"><h2>الأساسيات</h2><p class="hint" style="margin-top:0">دروس تمهيدية خارج الوحدات. تُعدَّل ولا تُخفى.</p>
<ul class="lv-rel">@foreach ($basics as $b)<li><span class="grow">{{ $b->title }} @if ($b->live_version_id !== $b->site_version_id)<span class="lv-badge">معدّل</span>@endif @if ($b->draft_version_id)<span class="lv-badge warn">مسودة</span>@endif</span><a class="lv-ed" href="{{ route('manage.lessons.edit', [$key, $b->local_id]) }}" aria-label="عدّل: {{ $b->title }}">عدّل</a></li>@endforeach</ul></section>
@endif

@if ($releases->count())
<section class="card" style="margin-top:20px"><h2>@include('partials.admin-icon',['name'=>'clock'])الإصدارات السابقة</h2>
<ul class="lv-rel">
@foreach ($releases as $r)
  <li><b>الإصدار {{ $ar::num($r->no) }}</b>@if ($r->active)<span class="lv-badge">المنشور الآن</span>@endif
    <span class="grow">{{ $r->note }} <span class="hint">{{ $ar::when($r->created_at) }}@if ($r->name)، {{ $r->name }}@endif</span></span>
    @unless ($r->active)<form method="post" action="{{ route('manage.lessons.restore', [$key, $r->id]) }}" onsubmit="return confirm('استرجاع الإصدار {{ $r->no }}؟ يراه الأطفال فورًا.')">@csrf<input type="hidden" name="seen" value="{{ $active->id ?? 0 }}"><button class="btn ghost small" type="submit">استرجع</button></form>@endunless
  </li>
@endforeach
</ul>
<form method="post" action="{{ route('manage.lessons.original', $key) }}" style="margin-top:12px" onsubmit="return confirm('إرجاع كل دروس المادة كما هي في ملفات الموقع؟ الدروس التي أضفتها تختفي عن الأطفال وتبقى عندك مسودات.')">@csrf<input type="hidden" name="seen" value="{{ $active->id ?? 0 }}"><button class="btn ghost small" type="submit">ارجع إلى دروس الموقع الأصلية</button></form>
</section>
@endif
<script>
(function(){var f=document.getElementById('lv'),msg=document.getElementById('lv-msg'),dirty=false,sent=false;
function ends(list){[].forEach.call(list.children,function(li,i,a){var b=li.querySelectorAll('[data-mv]'),own=[].filter.call(b,function(x){return x.closest('[data-row]')===li});if(own.length){own[0].disabled=i===0;own[1].disabled=i===a.length-1}})}
function touched(){dirty=true;msg.textContent='عندك تعديل لم يُنشر بعد.'}
f.querySelectorAll('.lv-units,.lv-les').forEach(ends);
f.addEventListener('click',function(e){var b=e.target.closest('[data-mv]');if(!b)return;var li=b.closest('[data-row]'),list=li.parentNode,up=b.dataset.mv==='-1',n=up?li.previousElementSibling:li.nextElementSibling;if(!n)return;list.insertBefore(up?li:n,up?n:li);ends(list);touched();
 (b.disabled?b.parentNode.querySelector('[data-mv]:not(:disabled)'):b).focus()});
f.addEventListener('change',function(e){if(e.target.matches('[data-off]')){e.target.closest('[data-row]').classList.toggle('is-off',e.target.checked);touched()}});
f.addEventListener('submit',function(){sent=true});
addEventListener('beforeunload',function(e){if(dirty&&!sent){e.preventDefault();e.returnValue=''}});})();
</script>
@endif
@endsection
