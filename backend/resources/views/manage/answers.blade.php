@extends('layouts.manage')
@section('title', 'الإجابات')
@section('content')
@include('manage.partials.answers-css')
@php($stats = \App\Support\AnswerStats::class)
@php($base = array_filter(['grade' => $grade ?: null, 'subject' => $subject ?: null, 'days' => $days === 30 ? null : $days]))
@php($name = $lesson === null ? null : ($rows->first()->title ?? $lesson))
<div class="head"><h1>الإجابات</h1></div>
<p class="lead">الدروس والأسئلة التي يخطئ فيها الطلاب أكثر من غيرها. النسبة من أول محاولة فقط، والأرقام تتحدّث كل عشر دقائق.</p>
@unless ($on)<div class="note">@include('partials.admin-icon',['name'=>'alert'])<p>تسجيل الإجابات موقوف، فلا تُضاف أرقام جديدة. <a href="{{ route('manage.settings') }}">شغّله من الإعدادات</a></p></div>@endunless

<form class="filters an-filters" method="get">
  @if ($questions)<input type="hidden" name="view" value="questions">@endif
  <div><label for="grade">الصف</label><select id="grade" name="grade"><option value="">كل الصفوف</option>@foreach (\App\Models\Setting::gradeOptions() as $g => $l)<option value="{{ $g }}" @selected($grade === $g)>{{ $l }}</option>@endforeach</select></div>
  <div><label for="subject">المادة</label><select id="subject" name="subject"><option value="">كل المواد</option>@foreach ($stats::subjects() as $k => $l)<option value="{{ $k }}" @selected($subject === $k)>{{ $l }}</option>@endforeach</select></div>
  <div><label for="days">المدة</label><select id="days" name="days">@foreach ($stats::DAYS as $k => $l)<option value="{{ $k }}" @selected($days === $k)>{{ $l }}</option>@endforeach</select></div>
  <div class="go"><button class="btn small" type="submit">@include('partials.admin-icon',['name'=>'search'])عرض</button></div>
</form>

@if ($lesson === null)
<nav class="an-tabs" aria-label="طريقة العرض">
  <a href="{{ route('manage.answers', $base) }}" @if (! $questions) aria-current="page" @endif>الدروس</a>
  <a href="{{ route('manage.answers', $base + ['view' => 'questions']) }}" @if ($questions) aria-current="page" @endif>الأسئلة</a>
</nav>
@else
<div class="an-one"><span><b dir="auto">{{ $name }}</b><small>{{ $ar::subject($code) }}</small></span><a href="{{ route('manage.answers', $base) }}">كل الدروس</a></div>
@endif

@if ($total['answers'])
<p class="an-sum"><b>{{ $ar::count($total['answers'], 'إجابة') }}</b> من {{ $ar::count($total['children'], 'طالب', true) }}@if ($total['right'] !== null)، و<b>{{ $ar::num($total['right']) }}%</b> صحيحة من أول محاولة@endif</p>
@endif

@if ($rows->isEmpty())
<p class="card empty">{{ $total['answers'] ? 'لا نتائج في هذه الصفحة.' : 'لا إجابات في هذه المدة. تظهر الأرقام هنا بعد أن يحلّ الطلاب أسئلة في الدروس.' }}</p>
@else
<section class="card an-card">
<ol class="an-list">
@php($few = false)
@foreach ($rows as $r)
  @if (! $r->enough && ! $few)
  @php($few = true)
  <li class="an-few">إجابات قليلة: أقل من {{ $ar::num(\App\Support\Answers::ENOUGH) }} محاولات أولى، أو من طالب واحد. لا تكفي للحكم بعد.</li>
  @endif
  <li @class(['an', 'few' => ! $r->enough])>
    @include('manage.partials.answers-rate', ['r' => $r])
    @if ($questions)
    <div class="an-main">
      <b class="an-q" dir="auto">{{ $r->text }}</b>
      @if ($r->choice !== null)<span class="an-wrong">أكثر خطأ: <bdi>{{ $r->choice }}</bdi> <small>{{ $ar::count($r->choice_n, 'مرة') }}</small></span>@endif
      @if ($r->right_answer !== null)<span class="an-right">الصحيح: <bdi>{{ $r->right_answer }}</bdi></span>@endif
      <small class="an-meta">@if ($lesson === null)<span dir="auto">{{ $r->title }}</span> · {{ $ar::subject($r->subject_key) }} · @endif{{ $ar::count($r->children, 'طالب') }} · {{ $ar::count($r->firsts, 'محاولة') }}</small>
    </div>
    @else
    <div class="an-main">
      <b dir="auto">{{ $r->title }}</b>
      <small class="an-meta">{{ $ar::subject($r->subject_key) }} · {{ $ar::count($r->children, 'طالب') }} · {{ $ar::count($r->answers, 'إجابة') }}</small>
    </div>
    @endif
    <div class="an-acts">
      @unless ($questions)<a href="{{ route('manage.answers', ['grade' => (int) substr($r->subject_key, 1), 'subject' => substr($r->subject_key, 3), 'lesson' => $r->lesson] + $base) }}" aria-label="أسئلة درس {{ $r->title }}">أسئلته</a>@endunless
      @if ($r->edit)<a href="{{ route('manage.lessons.edit', [$r->subject_key, $r->lesson]) }}" aria-label="عدّل درس {{ $r->title }}">عدّل الدرس</a>@endif
    </div>
  </li>
@endforeach
</ol>
</section>
@include('partials.pager', ['p' => $rows])
@endif
@endsection
