@extends('school.layout')
@section('title', $section->name)
@section('head-end')<a class="btn ghost small" href="{{ route('school.panel', $school) }}">اللوحة</a>@endsection
@php($pc = fn ($v) => $v === null ? '—' : $ar::num($v).'٪')
@php($levels = \App\Support\Answers::LEVELS)
@php($url = fn ($sec, $sub) => route('school.class', [$school, $sec, 'subject' => $sub]))
@php($slug = $d['subject'] ? $d['subjects'][$d['subject']]['slug'] : 'all')
@section('css')
@include('school._dash')
@include('school._levels')
.top2 .btn{margin-inline-start:auto}
.pick{display:flex;flex-wrap:wrap;gap:8px 18px;margin:0 0 16px}.pick .filters{margin:0}
.two{display:grid;gap:18px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}@media(max-width:860px){.two{grid-template-columns:minmax(0,1fr);gap:0}}
.need p{margin:0 0 10px;font-size:17px;line-height:1.8}.need .mist{background:var(--gl);border-radius:14px;padding:10px 14px;font-size:15px}
.need details{margin:0}.need summary{cursor:pointer;font-weight:800;color:var(--gd)}.need .who{margin:6px 0 0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:6px}
.ask{list-style:none;margin:0;padding:0}.ask li{display:flex;gap:10px;align-items:center;padding:11px 0;border-bottom:1px solid var(--line)}.ask li:last-child{border:0}.ask div{flex:1;min-width:0}.ask p{margin:0;color:var(--muted);font-size:14px}
.key{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.heat th:first-child,.heat td:first-child{position:sticky;inset-inline-start:0;background:#fff;z-index:1;min-width:110px}.heat td{white-space:nowrap}.heat th.sk{white-space:normal;min-width:104px;max-width:150px;line-height:1.5;vertical-align:bottom}
.heat th.sk small{display:block;font-weight:600}
dialog.sheet{border:0;border-radius:22px;padding:20px;width:min(640px,calc(100vw - 24px));max-height:86vh;overflow:auto;box-shadow:0 20px 60px #0005}dialog.sheet::backdrop{background:#0007}
.sheet header{display:flex;align-items:center;gap:10px}.sheet header button{margin-inline-start:auto}
@media(max-width:600px){.top2 .btn{margin:0}.ask li{flex-wrap:wrap}.ask div{flex:1 1 100%}.heat th,.heat td{padding:7px 6px}}
@endsection
@section('content')
<div class="top2"><div><h1>{{ $section->name }}</h1><p class="sub" style="margin:0">{{ $ar::count($d['n'], 'طالب') }} · {{ $ar::grade($section->grade) }}</p></div>
@if ($school->is_test)<span class="tag t-idle3">بيانات تجريبية للاختبار</span>@endif
@if ($courses)<button type="button" class="btn noprint" id="hw-new">+ واجب جديد</button>@endif</div>
@include('school._nav', ['on' => 'class'])
<div class="pick noprint">
@if (count($sections) > 1)<div class="filters" role="navigation" aria-label="صفوفي">@foreach ($sections as $s)<a href="{{ route('school.class', [$school, $s]) }}" class="{{ $s->id === $section->id ? 'on' : '' }}" @if($s->id === $section->id) aria-current="page" @endif>{{ $s->name }}</a>@endforeach</div>@endif
<div class="filters" role="navigation" aria-label="المادة"><a href="{{ $url($section, 'all') }}" class="{{ $d['subject'] ? '' : 'on' }}">كل المواد</a>@foreach ($d['subjects'] as $c => $x)<a href="{{ $url($section, $x['slug']) }}" class="{{ $d['subject'] === $c ? 'on' : '' }}">{{ $x['name'] }}</a>@endforeach</div>
</div>

@if (! $d['n'])
<section class="card"><h2>لا طلاب في هذا الصف بعد</h2><p class="sub">أضف أسماء الطلاب، ثم اطبع بطاقات الدخول.</p><a class="btn" href="{{ route('school.section', [$school, $section]) }}">إضافة الطلاب</a></section>
@else
<div class="kpis">
  <div class="kpi"><b>{{ $ar::num($d['learned']) }} <small class="muted" style="font-size:16px">من {{ $ar::num($d['n']) }}</small></b><span>تعلّموا هذا الأسبوع</span></div>
  <div class="kpi"><b>{{ $ar::count($d['minutes'], 'دقيقة') }}</b><span>متوسط الوقت للطالب</span></div>
  <div class="kpi"><b>{{ $pc($d['first']) }}</b><span>صحيح من أول محاولة</span></div>
  <div class="kpi">@if ($d['last'])<b>{{ $ar::num($d['last']['done']) }} <small class="muted" style="font-size:16px">من {{ $ar::num($d['last']['n']) }}</small></b><span>سلّموا آخر واجب</span>@else<b>—</b><span>لا واجبات بعد</span>@endif</div>
</div>

<div class="two">
<section class="card need" id="skill"><h2>مهارة يحتاجها الصف</h2>
@if ($x = $d['need'])
<p><b>{{ $x['title'] }}</b>@unless($d['subject']) <small class="muted">({{ $x['subject'] }})</small>@endunless: {{ $ar::count($x['n'], 'طالب') }} من {{ $ar::num($d['n']) }} لم يتقنوها بعد.</p>
@if ($m = $x['mistake'])<p class="mist"><b>أكثر سؤال أخطأوا فيه:</b> {{ $m['q'] }}<br>@if($m['choice'] !== null)<span class="no">{{ $m['choice'] }}</span> <small class="muted">إجابة {{ $ar::count($m['choice_n'], 'طالب', true) }}</small>@else<small class="muted">أخطأ فيه {{ $ar::count($m['n'], 'طالب') }}</small>@endif @if($m['right']) · الصحيح: <span class="ok">{{ $m['right'] }}</span>@endif</p>@endif
<div class="actions noprint" style="margin:0 0 10px">
@if ($x['given'])<a class="btn ghost small" href="{{ route('school.homework', [$school, $section, $x['given']['hw']->id]) }}">أُرسل لهم تدريب: سلّمه {{ $ar::num($x['given']['sum']['done']) }} من {{ $ar::num($x['given']['sum']['n']) }}</a>
@elseif ($x['bank'] && $d['on'])<form method="post" action="{{ route('school.practice.store', [$school, $section]) }}">@csrf<input type="hidden" name="subject" value="{{ $x['code'] }}"><input type="hidden" name="lesson" value="{{ $x['id'] }}"><button class="btn small">أعطهم تدريبًا قصيرًا</button></form>@endif
</div>
<details><summary>من هم؟</summary><ul class="who">@foreach ($x['help'] as $id => $n)<li><a class="lv l1" href="{{ route('school.student', [$school, $id]) }}">{{ $n }}</a></li>@endforeach @foreach ($x['some'] as $id => $n)<li><a class="lv l2" href="{{ route('school.student', [$school, $id]) }}">{{ $n }}</a></li>@endforeach</ul></details>
@elseif (! $d['on'])<p class="muted">تسجيل الإجابات متوقف من إعدادات الموقع، فلا تظهر مهارات جديدة.</p>
@elseif ($d['columns'])<p class="muted">لا مهارة تتعثّر فيها مجموعة من الصف الآن.</p>
@else<p class="muted">تظهر هنا بعد أن يجيب الطلاب عن خمسة أسئلة على الأقل في درس واحد.</p>@endif
</section>

<section class="card"><h2>طلاب يحتاجون سؤالك</h2>
<ul class="ask">@forelse (array_slice($d['ask'], 0, 5) as $a)
<li><div><b>{{ $a['name'] }}</b><p>{{ $a['why'] }}</p></div>@if ($a['away'])<a class="btn ghost small" href="{{ route('school.family', [$school, $a['id']]) }}">تقرير للأهل</a>@else<a class="btn ghost small" href="{{ route('school.student', [$school, $a['id']]) }}">افتح الملف</a>@endif</li>
@empty<li class="muted">لا أحد الآن. الصف يسير جيدًا.</li>@endforelse</ul>
@if (count($d['ask']) > 5)<details><summary class="muted" style="cursor:pointer">{{ $ar::count(count($d['ask']) - 5, 'طالب') }} غيرهم</summary><ul class="ask">@foreach (array_slice($d['ask'], 5) as $a)<li><div><a class="nm" href="{{ route('school.student', [$school, $a['id']]) }}">{{ $a['name'] }}</a><p>{{ $a['why'] }}</p></div></li>@endforeach</ul></details>@endif
</section>
</div>

<section class="card" id="students"><h2>الطلاب والمهارات</h2>
@if ($d['columns'])<p class="sub">المستوى من آخر عشر محاولات أولى في كل درس.@if($d['more'] > 0) تظهر أحدث الدروس التي عمل عليها الصف، و{{ $ar::count($d['more'], 'درس') }} غيرها في ملفات الطلاب.@endif</p>
<div class="key"><span class="lv l3">{{ $levels[3] }}</span><span class="lv l2">{{ $levels[2] }}</span><span class="lv l1">{{ $levels[1] }}</span><span class="lv l0">بدأ: أقل من خمس إجابات</span></div>@endif
<table class="heat"><thead><tr><th>الطالب</th><th class="hm">الدروس المنجزة</th><th class="hm">نجوم الأسبوع</th><th>دقائق الأسبوع</th>@foreach ($d['columns'] as $c)<th class="sk">{{ \Illuminate\Support\Str::limit($c['title'], 60) }}@unless($d['subject'])<small>{{ $c['subject'] }}</small>@endunless</th>@endforeach</tr></thead><tbody>
@foreach ($d['rows'] as $r)<tr><td><a class="nm" href="{{ route('school.student', [$school, $r['id']]) }}">{{ $r['name'] }}</a></td><td class="hm">{{ $ar::num($r['done']) }}</td><td class="hm">{{ $ar::num($r['stars']) }}</td><td>{{ $ar::num($r['min']) }}</td>
@foreach ($r['levels'] as $l)<td><span class="lv l{{ $l ?? 0 }}">{{ $l === null ? 'لم يبدأ' : ($l === 0 ? 'بدأ' : $levels[$l]) }}</span></td>@endforeach</tr>
@endforeach</tbody></table></section>

<section class="card" id="homework"><h2>الواجبات</h2>
<table><thead><tr><th>الواجب</th><th>آخر موعد</th><th>سلّموا</th><th class="hm">النتيجة</th><th></th></tr></thead><tbody>
@forelse ($d['homework'] as $x)@php($h = $x['hw'])@php($past = $h->due_at && $h->due_at->isPast())
<tr><td><b>{{ $h->title }}</b>@if($h->practice)<br><small class="muted">تدريب لبعض الطلاب</small>@endif</td><td class="muted">{{ $past ? 'انتهى ' : '' }}{{ $h->due_at ? $ar::date($h->due_at) : '—' }}</td><td>{{ $ar::num($x['sum']['done']) }} من {{ $ar::num($x['sum']['n']) }}</td><td class="hm">{{ $pc($x['sum']['done'] ? $x['sum']['score'] : null) }}</td>
<td><a class="btn ghost small" href="{{ route('school.homework', [$school, $section, $h->id]) }}">{{ $past ? 'النتائج' : 'تابع' }}</a></td></tr>
@empty<tr><td colspan="5" class="muted">لا واجبات بعد.</td></tr>@endforelse</tbody></table></section>
@endif
<p class="sub">ترى طلاب صفوفك فقط. تعديل الدروس ليس ضمن حسابك، ويمكنك الإبلاغ عن أي خطأ من داخل الدرس.</p>

@if ($courses)<dialog class="sheet" id="hw-sheet" aria-labelledby="hw-h"><header><h2 id="hw-h">واجب جديد لـ{{ $section->name }}</h2><button type="button" class="btn ghost small" id="hw-x">إغلاق</button></header>
@include('school._hw-form')</dialog>@endif
@endsection
@section('js')
@if ($courses)
@include('school._hw-js')
<script>(()=>{const d=document.getElementById('hw-sheet'),s=document.getElementById('hw-subj'),want=@json($d['subject']);document.getElementById('hw-new').onclick=()=>{if(want&&[...s.options].some(o=>o.value===want)&&!s.dataset.t){s.value=want;s.dataset.t=1}d.showModal();hwOpen()};document.getElementById('hw-x').onclick=()=>d.close()})()</script>
@endif
@endsection
