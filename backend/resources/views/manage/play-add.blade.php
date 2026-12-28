@extends('layouts.manage')
@section('title', 'أضف مختبرًا أو مغامرة')
@section('content')
@php($plays = \App\Support\MadeLessons::PLAYS)
<style>.pa-set{border:0;margin:0;padding:0;display:grid;gap:8px}.pa-set legend{font-weight:700;margin-bottom:6px;padding:0}.pa-set label{display:flex;gap:10px;align-items:flex-start;margin:0;padding:10px 14px;min-height:44px;box-sizing:border-box;border:2px solid var(--line);border-radius:12px;cursor:pointer;font-weight:600}.pa-set label:has(input:checked){border-color:var(--leaf);background:#f3f9e6}.pa-set input{width:20px;height:20px;margin:3px 0 0;flex:none;accent-color:var(--leaf)}.pa-set small{display:block;color:var(--muted);font-weight:400}</style>
<div class="head"><h1><a class="back" href="{{ route('manage.lessons', ['subject' => $key]) }}" aria-label="رجوع إلى دروس الموقع">@include('partials.admin-icon',['name'=>'back'])</a>أضف مختبرًا أو مغامرة</h1></div>
<p class="lead">{{ $ar::subject($key) }}. يُضاف مسودةً فارغة تملؤها في الصفحة التالية، ولا يراه الأطفال حتى تنشره. لا يُحسب من دروس المادة ولا يغيّر تقدّم أي طفل.</p>
<form method="post" action="{{ route('manage.lessons.play-create', $key) }}" class="card" style="max-width:640px;display:grid;gap:18px">@csrf
  <fieldset class="pa-set"><legend>أين يظهر؟</legend>
    @foreach (['lab' => ['في المختبر', 'شيء يجرّبه الطفل على مهله.'], 'adv' => ['في المغامرات', 'لعبة قصيرة بنتيجة في آخرها.']] as $k => [$t, $d])<label><input type="radio" name="place" value="{{ $k }}" required @checked(old('place', 'lab') === $k)><span>{{ $t }}<small>{{ $d }}</small></span></label>@endforeach
  </fieldset>
  <fieldset class="pa-set"><legend>ماذا يفعل الطفل؟</legend>
    @foreach (['quiz' => 'أسئلة باختيارات، مع شرح وصورة لكل سؤال إن أردت.', 'match' => 'يصل كل كلمة بما يناسبها.', 'order' => 'تكتب الجملة صحيحة، والموقع يخلط كلماتها.', 'cards' => 'يقرأ وجه البطاقة ويتذكّر، ثم يقلبها ليتأكد.', 'steps' => 'خطوات بصورها، ثم عبارات «أتوقّع ثم أتحقّق».'] as $k => $d)<label><input type="radio" name="play" value="{{ $k }}" required @checked(old('play') === $k)><span>{{ $plays[$k] }}<small>{{ $d }}</small></span></label>@endforeach
  </fieldset>
  <div class="field" style="margin:0"><label for="pa-title">العنوان</label><input id="pa-title" name="title" value="{{ old('title') }}" maxlength="80" required dir="auto"></div>
  <div><button class="btn" type="submit">@include('partials.admin-icon',['name'=>'plus'])أضف وافتح المحرّر</button></div>
</form>
@endsection
