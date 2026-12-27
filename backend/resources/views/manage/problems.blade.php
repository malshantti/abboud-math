@extends('layouts.manage')
@section('title', 'البلاغات')
@php($M = \App\Models\ProblemReport::class)
@php($tone = ['new' => 'bad', 'in_progress' => 'sky', 'fixed' => '', 'not_a_bug' => 'grey'])
@php($labels = ['q' => 'السؤال', 'options' => 'الخيارات', 'answer' => 'جواب الطالب', 'choice' => 'اختياره', 'step' => 'الخطوة', 'mode' => 'الوضع', 'engine' => 'المحرّك', 'theme' => 'المظهر', 'offline' => 'دون إنترنت'])
@section('content')
@include('manage.partials.problems-head')
@if ($worst->isNotEmpty())
<section class="card" style="margin-bottom:14px"><h2>دروس عليها أكثر من بلاغ مفتوح</h2>
  <div class="pb-meta">@foreach ($worst as $w)<span><b>{{ $w->title ?: $w->lesson }}</b>، {{ $ar::subject($w->subject) }}: {{ $ar::num($w->n) }}</span>@endforeach</div>
</section>
@endif
<section class="pb-list" aria-label="بلاغات الناس">
@forelse ($reports as $r)
  <article class="pb" data-report="{{ $r->id }}">
    <div class="pb-top">
      <span class="pb-badge {{ $tone[$r->status] ?? 'grey' }}">{{ $M::STATUSES[$r->status] ?? $r->status }}</span>
      <b>{{ $M::CATEGORIES[$r->category] ?? $r->category }}</b>
      <span class="when">{{ $ar::when($r->created_at) }}</span>
    </div>
    <div class="pb-meta">
      <span>{{ $r->subject ? $ar::subject($r->subject) : 'صفحة عامة' }}</span>
      @if ($r->lesson_title || $r->lesson)<span>الدرس: <bdi>{{ $r->lesson_title ?: $r->lesson }}</bdi></span>@endif
      @if ($r->question)<span>السؤال: <bdi dir="ltr">{{ $r->question }}</bdi></span>@endif
      @if ($r->page)<a href="{{ $siteRoot.$r->page }}" target="_blank" rel="noopener">افتح الصفحة</a>@endif
    </div>
    @if ($r->body)<p class="pb-body" dir="auto">{{ $r->body }}</p>@endif
    @if ($r->state)<div class="pb-meta">@foreach ($r->state as $k => $v)<span>{{ $labels[$k] ?? $k }}: <bdi>{{ $v }}</bdi></span>@endforeach</div>@endif
    @if ($r->image)<a class="pb-shot" href="{{ route('manage.problems.image', $r) }}" target="_blank" rel="noopener"><img src="{{ route('manage.problems.image', $r) }}" alt="صورة الشاشة المرفقة بالبلاغ" loading="lazy"></a>@endif
    <div class="pb-meta">
      <span>{{ $M::SOURCES[$r->source] ?? $r->source }}@if ($r->user) (<a href="{{ route('manage.user', $r->user) }}">الحساب</a>)@endif</span>
      <span>{{ $r->device }}، {{ $r->browser }}@if ($r->viewport)، <bdi dir="ltr">{{ $r->viewport }}</bdi>@endif</span>
      @if ($r->app_version)<span>الإصدار <bdi dir="ltr">{{ $r->app_version }}</bdi></span>@endif
    </div>
    <div class="pb-foot">
      <form class="pb-acts" method="post" action="{{ route('manage.problems.update', $r) }}">@csrf
        <div><label for="s{{ $r->id }}">الحالة</label><select id="s{{ $r->id }}" name="status">@foreach ($M::STATUSES as $k => $v)<option value="{{ $k }}" @selected($r->status === $k)>{{ $v }}</option>@endforeach</select></div>
        <div style="flex:1 1 200px"><label for="n{{ $r->id }}">ملاحظة لك</label><input type="text" id="n{{ $r->id }}" name="note" value="{{ $r->note }}" maxlength="600" dir="auto"></div>
        <button class="btn small" type="submit">حفظ</button>
      </form>
      <form method="post" action="{{ route('manage.problems.destroy', $r) }}" onsubmit="return confirm('حذف هذا البلاغ وصورته نهائيًا؟')">@csrf @method('DELETE')<button class="btn ghost small" type="submit">حذف</button></form>
    </div>
  </article>
@empty
  <p class="empty card">{{ $f === 'open' ? 'لا بلاغات مفتوحة.' : 'لا بلاغات بهذه التصفية.' }}</p>
@endforelse
</section>
@include('partials.pager', ['p' => $reports])
@endsection
