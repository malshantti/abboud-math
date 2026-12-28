@extends('layouts.manage')
@section('title', 'أضف درسًا')
@section('content')
@php($name = fn ($p) => \App\Support\LiveContent::partName((string) $p, count($parts) > 1))
@php($into = old('unit', array_key_first($units) ?? ''))
<div class="head"><h1><a class="back" href="{{ route('manage.lessons', ['subject' => $key]) }}" aria-label="رجوع إلى دروس الموقع">@include('partials.admin-icon',['name'=>'back'])</a>{{ $one ? 'أضف وحدة' : 'أضف درسًا أو وحدة' }}</h1></div>
<p class="lead">{{ $ar::subject($key) }}. يُضاف الدرس مسودةً فارغة تملؤها في الصفحة التالية، ولا يراه الأطفال حتى تنشره. لا يتغيّر ترتيب الدروس الموجودة ولا تقدّم أي طفل.</p>
<form method="post" action="{{ route('manage.lessons.create', $key) }}" class="card" id="la" style="max-width:640px;display:grid;gap:14px">@csrf
  @if ($units)
  <div class="field" style="margin:0"><label for="la-unit">أين تضعه؟</label><select id="la-unit" name="unit"><option value="" @selected($into === '')>+ في وحدة جديدة</option>
    @foreach (collect($units)->groupBy('part', true) as $p => $us)<optgroup label="{{ $name($p) }}">@foreach ($us as $id => $u)<option value="{{ $id }}" @selected($into === (string) $id)>{{ $u['title'] }}</option>@endforeach</optgroup>@endforeach
    </select></div>
  @endif
  <div id="la-new" style="display:grid;gap:14px">
    @unless ($one)<div class="field" style="margin:0"><label for="la-ut">اسم الوحدة الجديدة</label><input id="la-ut" name="unit_title" value="{{ old('unit_title') }}" maxlength="120"></div>@endunless
    @if (count($parts) > 1)<div class="field" style="margin:0"><label for="la-part">الجزء</label><select id="la-part" name="part">@foreach ($parts as $p)<option value="{{ $p }}" @selected(old('part') === $p)>{{ $name($p) }}</option>@endforeach</select></div>
    @else<input type="hidden" name="part" value="{{ $parts[0] ?? '' }}">@endif
  </div>
  @if ($sections)<div class="field" style="margin:0"><label for="la-sec">القسم</label><select id="la-sec" name="section">@foreach ($sections as $k => $t)<option value="{{ $k }}" @selected(old('section') === $k)>{{ $t }}</option>@endforeach</select>
    <p class="hint" style="margin:4px 0 0">الوحدة في هذه المادة أقسام. أضف القراءة أولًا، ثم أضف بقية الأقسام إلى الوحدة نفسها. ووحدات الكتاب أقسامها ثابتة.</p></div>@endif
  <div class="field" style="margin:0"><label for="la-title">{{ $one ? 'عنوان الوحدة' : ($sections ? 'عنوان القسم' : 'عنوان الدرس') }}</label><input id="la-title" name="title" value="{{ old('title') }}" maxlength="120" required dir="auto"></div>
  <div><button class="btn" type="submit">@include('partials.admin-icon',['name'=>'plus'])أضف وافتح المحرّر</button></div>
</form>
<script>
(function(){var s=document.getElementById('la-unit'),n=document.getElementById('la-new'),t=document.getElementById('la-ut');
function show(){var fresh=!s||s.value==='';n.style.display=fresh?'grid':'none';if(t)t.required=fresh}
if(s)s.addEventListener('change',show);show()})();
</script>
@endsection
