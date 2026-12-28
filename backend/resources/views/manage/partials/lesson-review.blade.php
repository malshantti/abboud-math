{{-- What the reviewers said about this lesson, and sending a draft to them. $review: Reviews::about() for the version in the editor. --}}
@include('partials.review-css')
@php($e = $review['event'])
<section class="card" id="le-review" style="margin-bottom:16px"><h2>المراجعة <span id="le-rv-state" class="rv-badge is-{{ $review['state'] }}">{{ ['waiting' => $e ? 'عُدّل بعد الملاحظات' : 'لم يراجعه مدقق', 'changes' => 'طُلب تعديله', 'stale' => 'تغيّر بعد الاعتماد', 'approved' => 'معتمد'][$review['state']] }}</span></h2>
<p class="hint" style="margin:0">@if ($e)آخر قرار: {{ $e->status === 'approved' ? 'اعتماد' : 'طلب تعديل' }}، {{ $e->actor_name }} ({{ $e->actor_role === 'admin' ? 'مشرف' : 'مدقق' }})، {{ $ar::when($e->created_at) }}@if ($review['state'] === 'stale'). تغيّر الدرس بعده، فلم يعد الاعتماد ساريًا@elseif ($e->note). {{ $e->note }}@endif @else المراجعة لا تمنع النشر: هي تخبرك أن معلّمًا قرأ الدرس. @endif</p>
@if ($review['open']->isNotEmpty())
<ul class="rv-list" style="margin-top:8px">@foreach ($review['open'] as $c)<li style="display:flex;flex-wrap:wrap;gap:6px 12px;padding:10px 0"><span class="rv-badge is-{{ $c->verdict === 'wrong' ? 'wrong' : 'changes' }}">{{ \App\Support\Reviews::VERDICTS[$c->verdict] }}</span><span class="grow" style="white-space:pre-line"><b>{{ $c->place }}:</b> {{ $c->body }}</span>
<form method="post" action="{{ route('manage.reviews.resolve', $c->id) }}" style="margin:0">@csrf<input type="hidden" name="done" value="1"><button class="btn ghost small" type="submit">عولجت</button></form></li>@endforeach</ul>
@endif
<p id="le-sent" style="margin:10px 0 0" @if (! $data['sent']) hidden @endif>هذه المسودة عند المدقق@if ($v->submitted_at) منذ {{ $ar::when($v->submitted_at) }}@endif. إن عدّلتها فأرسلها من جديد.</p>
<form method="post" action="{{ route('manage.lessons.submit', [$subject, $l->local_id]) }}" id="le-submit" style="margin:10px 0 0" @if (! $l->draft_version_id || $data['sent']) hidden @endif>@csrf<input type="hidden" name="version" value="{{ $data['version'] }}"><button class="btn ghost small" type="submit">أرسل المسودة إلى المدقق</button></form>
</section>
