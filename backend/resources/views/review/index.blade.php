@extends('layouts.manage')
@section('title', 'مراجعة الدروس')
@section('content')
@include('partials.review-css')
<div class="head"><h1>مراجعة الدروس</h1></div>
@if (! $subject)
<p class="empty card">لا مواد مسندة إليك الآن. تظهر هنا حين تسندها إليك إدارة الموقع.</p>
@else
<p class="lead">افتح الدرس، اقرأه وجرّبه كما يراه الطالب، ثم اعتمده أو اكتب ما يحتاج تعديلًا. راجعت حتى الآن {{ $ar::num($counts['changes'] + $counts['approved']) }} من {{ $ar::num($all) }}.</p>
@if (count($subjects) > 1)
<form class="filters" method="get"><div><label for="subject">المادة</label><select id="subject" name="subject" onchange="this.form.submit()">@foreach (collect($subjects)->groupBy(fn ($k) => (int) substr($k, 1)) as $g => $keys)<optgroup label="{{ $ar::grade((int) $g) }}">@foreach ($keys as $k)<option value="{{ $k }}" @selected($k === $subject)>{{ $ar::subject($k) }}</option>@endforeach</optgroup>@endforeach</select></div><div class="go"><button class="btn small" type="submit">عرض</button></div></form>
@else<h2>{{ $ar::subject($subject) }}</h2>@endif
<nav class="rv-tabs" aria-label="حالة الدروس">@foreach (['waiting' => 'تنتظر', 'changes' => 'طُلب تعديلها', 'approved' => 'معتمدة'] as $t => $label)<a href="{{ route('review.home', ['subject' => $subject, 'tab' => $t]) }}" @if ($t === $tab) aria-current="page" @endif>{{ $label }} <b>{{ $ar::num($counts[$t]) }}</b></a>@endforeach</nav>
@forelse ($lessons as $unit => $rows)
<section class="card" style="margin-bottom:14px"><h2>{{ $unit }}</h2>
<ul class="rv-list">@foreach ($rows as $l)<li><a href="{{ route('review.lesson', [$l->subject_key, $l->local_id]) }}"><span class="grow"><b dir="auto">{{ $l->title }}</b>@if ($l->book_page) <span class="hint">ص {{ $ar::num((int) $l->book_page >= 1000 ? (int) $l->book_page - 1000 : $l->book_page) }}</span>@endif</span>
  @if ($l->state === 'stale')<span class="rv-badge is-stale">تغيّر بعد الاعتماد</span>@elseif ($l->state === 'waiting' && $l->event)<span class="rv-badge is-changes">عُدّل بعد الملاحظات</span>@endif
  @if ($l->draft)<span class="rv-badge">مسودة لم تُنشر</span>@endif
  @if ($l->flagged)<span class="rv-badge is-auto">عليه تنبيه آلي</span>@endif
  @if ($l->event && in_array($l->state, ['approved', 'changes'], true))<span class="hint">{{ $l->event->actor_name }}، {{ $ar::when($l->event->created_at, false) }}</span>@endif</a></li>@endforeach</ul></section>
@empty
<p class="empty card">{{ ['waiting' => 'لا درس ينتظر المراجعة في هذه المادة.', 'changes' => 'لا دروس طُلب تعديلها.', 'approved' => 'لم يُعتمد أي درس بعد.'][$tab] }}</p>
@endforelse
@endif
@endsection
