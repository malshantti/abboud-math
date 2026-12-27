@extends('layouts.manage')
@section('title', 'الأخطاء التلقائية')
@php($M = \App\Models\ErrorGroup::class)
@php($S = \App\Models\ProblemReport::STATUSES)
@php($tone = ['new' => 'bad', 'in_progress' => 'sky', 'fixed' => '', 'not_a_bug' => 'grey'])
@section('content')
@include('manage.partials.problems-head')
<section class="pb-list" aria-label="أخطاء تلقائية">
@forelse ($groups as $g)
  <article class="pb" data-error="{{ $g->id }}">
    <div class="pb-top">
      <span class="pb-badge {{ $tone[$g->status] ?? 'grey' }}">{{ $S[$g->status] ?? $g->status }}</span>
      <b>{{ $M::KINDS[$g->kind] ?? $g->kind }}</b>
      <span class="pb-badge warn">التكرار: {{ $ar::num($g->hits) }}، الأجهزة: {{ $ar::num($g->devices) }}</span>
      <span class="when">آخر مرة {{ $ar::when($g->last_seen) }}</span>
    </div>
    <p class="pb-msg mono" dir="ltr">{{ $g->message }}</p>
    <div class="pb-meta">
      @if ($g->subject)<span>{{ $ar::subject($g->subject) }}</span>@endif
      @if ($g->lesson)<span>الدرس: <bdi dir="ltr">{{ $g->lesson }}</bdi></span>@endif
      @if ($g->page)@if ($g->kind === 'php')<bdi dir="ltr">{{ $g->page }}</bdi>@else<a href="{{ $siteRoot.$g->page }}" target="_blank" rel="noopener">افتح الصفحة</a>@endif @endif
      <span>أول مرة {{ $ar::when($g->first_seen) }}</span>
      @if ($g->app_version)<span>الإصدار <bdi dir="ltr">{{ $g->app_version }}</bdi></span>@endif
    </div>
    <details><summary>تفاصيل للمبرمج</summary>
      @if ($g->stack)<pre dir="ltr">{{ $g->stack }}</pre>@endif
      <pre dir="ltr">@foreach ($g->events as $e){{ $e->created_at }} UTC  {{ $e->page }}  {{ $e->lesson }}  {{ $e->browser }}  {{ $e->device }}
@endforeach</pre>
    </details>
    <div class="pb-foot">
      <form class="pb-acts" method="post" action="{{ route('manage.problems.error', $g) }}">@csrf
        <div><label for="s{{ $g->id }}">الحالة</label><select id="s{{ $g->id }}" name="status">@foreach ($S as $k => $v)<option value="{{ $k }}" @selected($g->status === $k)>{{ $v }}</option>@endforeach</select></div>
        <button class="btn small" type="submit">حفظ</button>
      </form>
    </div>
  </article>
@empty
  <p class="empty card">{{ $f === 'open' ? 'لا أخطاء مفتوحة.' : 'لا أخطاء بهذه التصفية.' }}</p>
@endforelse
</section>
@include('partials.pager', ['p' => $groups])
@endsection
