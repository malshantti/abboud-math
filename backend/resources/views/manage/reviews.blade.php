@extends('layouts.manage')
@section('title', 'المراجعة')
@section('content')
@include('partials.review-css')
<style>
.rv-who{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
.rv-man{border:1px solid var(--line);border-radius:14px;padding:14px 16px}.rv-man p{margin:4px 0 8px}
.rv-pick{display:grid;gap:8px;margin:8px 0 12px}.rv-pick fieldset{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center}.rv-pick legend{float:inline-start;min-width:7.5em;font-weight:600;font-size:14px}.rv-pick label{display:inline-flex;align-items:center;gap:6px;margin:0;min-height:36px;font-size:15px;cursor:pointer}.rv-pick input{width:19px;height:19px;min-height:0;margin:0}
.rv-n{font-variant-numeric:tabular-nums}.rv-h{list-style:none;margin:0;padding:0}.rv-h>li{border-top:1px solid var(--line2);padding:10px 0;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:flex-start}.rv-h>li:first-child{border-top:0}.rv-h .grow{flex:1;min-width:220px;overflow-wrap:anywhere;white-space:pre-line}.rv-h form{margin:0}
#rv-link{width:100%;box-sizing:border-box}
</style>
@php($sum = fn (string $k) => array_sum(array_column($totals, $k)))
<div class="head"><h1>المراجعة</h1><a class="btn ghost small" href="{{ route('review.home') }}">راجع درسًا بنفسك</a></div>
<p class="lead">المعلّم المدقق يقرأ الدروس المسندة إليه ويعتمدها أو يكتب ما يحتاج تعديلًا، والنشر لك وحدك. لا يرى المدقق أي طالب ولا مواد غيره. وكل تعديل على درس معتمد يلغي اعتماده.</p>
@if ($invite = session('invite'))
<section class="card" style="margin-bottom:16px" role="status"><h2>رابط {{ $invite['name'] }}</h2><p class="hint" style="margin-top:0">يختار به كلمة المرور. يعمل مرة واحدة خلال 7 أيام، ولا يظهر هنا مرة أخرى.</p>
<textarea id="rv-link" rows="3" readonly dir="ltr" onclick="this.select()" aria-label="رابط الدعوة">{{ $invite['url'] }}</textarea></section>
@endif

@if ($open->isNotEmpty())
<section class="card" style="margin-bottom:16px" id="rv-open"><h2>ملاحظات تنتظرك</h2>
<ul class="rv-h">@foreach ($open as $c)@php([$s, $id] = explode('/', $c->lesson_key, 2))<li><span class="rv-badge is-{{ $c->verdict === 'wrong' ? 'wrong' : 'changes' }}">{{ \App\Support\Reviews::VERDICTS[$c->verdict] }}</span>
  <span class="grow"><b>{{ $c->place }}:</b> {{ $c->body }}<br><span class="hint">{{ $ar::subject($s) }} <bdi dir="ltr">{{ $id }}</bdi>، {{ $c->actor_name }}، {{ $ar::when($c->created_at) }}</span></span>
  <a class="btn small" href="{{ route('manage.lessons.edit', [$s, $id]) }}">افتح الدرس</a>
  <form method="post" action="{{ route('manage.reviews.resolve', $c->id) }}">@csrf<input type="hidden" name="done" value="1"><button class="btn ghost small" type="submit">عولجت</button></form></li>@endforeach</ul></section>
@endif

<section class="card" style="margin-bottom:16px"><h2>حالة المواد</h2><p class="hint" style="margin-top:0">معتمد من {{ $ar::num($sum('all')) }} درسًا: {{ $ar::num($sum('approved')) }}. ينتظر: {{ $ar::num($sum('waiting') + $sum('stale')) }}. طُلب تعديله: {{ $ar::num($sum('changes')) }}.</p>
<div class="table-wrap stack"><table><thead><tr><th>المادة</th><th>المدقق</th><th>معتمدة</th><th>تنتظر</th><th>طُلب تعديلها</th><th>تغيّرت بعد الاعتماد</th><th>آخر قرار</th></tr></thead><tbody>
@foreach ($subjects as $k)@php($t = $totals[$k])
<tr><td data-label="المادة"><a href="{{ route('review.home', ['subject' => $k]) }}">{{ $ar::subject($k) }}</a></td>
<td data-label="المدقق">@if ($who[$k] ?? null){{ implode('، ', $who[$k]) }}@else<span class="hint">لا أحد</span>@endif</td>
<td data-label="معتمدة" class="rv-n">{{ $ar::num($t['approved']) }} من {{ $ar::num($t['all']) }}</td><td data-label="تنتظر" class="rv-n">{{ $ar::num($t['waiting']) }}</td><td data-label="طُلب تعديلها" class="rv-n">{{ $ar::num($t['changes']) }}</td><td data-label="تغيّرت بعد الاعتماد" class="rv-n">{{ $ar::num($t['stale']) }}</td>
<td data-label="آخر قرار">@if ($t['last']){{ $t['last']->actor_name }}، {{ $ar::when($t['last']->created_at, false) }}@else<span class="hint">لا يوجد</span>@endif</td></tr>
@endforeach
</tbody></table></div></section>

@php($groups = collect($subjects)->groupBy(fn ($k) => (int) substr($k, 1)))
@php($short = fn (string $k) => trim(explode(' — ', $ar::subject($k))[0]))
<section class="card" style="margin-bottom:16px"><h2>المدققون</h2>
@if ($reviewers->isEmpty())<p class="hint" style="margin:0">لم تُضف أي مدقق بعد.</p>@else
<div class="rv-who">@foreach ($reviewers as $u)<div class="rv-man"><b>{{ $u->name }}</b> @if ($u->isDisabled())<span class="rv-badge is-wrong">موقوف</span>@elseif (! $u->last_login_at)<span class="rv-badge">لم يدخل بعد</span>@endif
  <p class="hint"><bdi dir="ltr">{{ $u->email }}</bdi>@if ($u->last_login_at)<br>آخر دخول: {{ $ar::when($u->last_login_at) }}@endif</p>
  <p>{{ implode('، ', array_map($ar::subject(...), $given[$u->id] ?? [])) ?: 'لا مواد مسندة إليه' }}</p>
  <details><summary>عدّل مواده</summary><form method="post" action="{{ route('manage.reviews.assign', $u) }}">@csrf<div class="rv-pick">@foreach ($groups as $g => $keys)<fieldset><legend>{{ $ar::grade((int) $g) }}</legend>@foreach ($keys as $k)<label><input type="checkbox" name="subjects[]" value="{{ $k }}" @checked(in_array($k, $given[$u->id] ?? [], true))> {{ $short($k) }}</label>@endforeach</fieldset>@endforeach</div><button class="btn small" type="submit">احفظ المواد</button></form></details>
  <div class="row" style="margin-top:10px">@unless ($u->isDisabled())<form method="post" action="{{ route('manage.reviews.link', $u) }}" style="margin:0" onsubmit="return confirm('إرسال رابط جديد إلى {{ $u->email }}؟ الرابط السابق يتوقف.')">@csrf<button class="btn ghost small" type="submit">أرسل رابط دخول جديدًا</button></form>@endunless <a class="btn ghost small" href="{{ route('manage.user', $u) }}">{{ $u->isDisabled() ? 'صفحة حسابه' : 'أوقف حسابه أو عدّله' }}</a></div></div>@endforeach</div>@endif</section>

<section class="card" id="rv-new"><h2>أضف مدققًا</h2><form method="post" action="{{ route('manage.reviews.invite') }}">@csrf
<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))"><div class="field"><label for="name">اسم المعلّم</label><input id="name" name="name" value="{{ old('name') }}" required maxlength="80"></div>
<div class="field"><label for="email">بريده الإلكتروني</label><input id="email" name="email" type="email" dir="ltr" value="{{ old('email') }}" required maxlength="255"></div></div>
<b>المواد التي يراجعها</b><div class="rv-pick">@foreach ($groups as $g => $keys)<fieldset><legend>{{ $ar::grade((int) $g) }}</legend>@foreach ($keys as $k)<label><input type="checkbox" name="subjects[]" value="{{ $k }}" @checked(in_array($k, (array) old('subjects', []), true))> {{ $short($k) }}</label>@endforeach</fieldset>@endforeach</div>
<button class="btn" type="submit">أضف وأرسل الدعوة</button><p class="hint">يصله رابط بالبريد يختار به كلمة المرور. ولمعلّم له حساب «معلّم» الآن: غيّر دوره إلى «مدقق» من صفحة حسابه، فيظهر هنا.</p></form></section>
@endsection
