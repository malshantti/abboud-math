{{-- The overview's two lists: $answers = AnswerStats::top(). --}}
@include('manage.partials.answers-css')
@if (! $answers['lessons'] && ! $answers['questions'])
<section class="card" id="answers-top" style="margin-bottom:22px"><h2>@include('partials.admin-icon',['name'=>'quiz'])أصعب الدروس والأسئلة</h2>
  <p class="hint">لا إجابات تكفي للحكم بعد. يظهر هنا كل درس أو سؤال أخطأ فيه الطلاب، بعد أن يجيب عنه طالبان أو أكثر.</p>
  <p class="more"><a href="{{ route('manage.answers') }}">الإجابات التي وصلت</a></p></section>
@else
<div class="grid dash" id="answers-top" style="margin-bottom:22px">
@foreach (['lessons' => ['أصعب الدروس', 'book', []], 'questions' => ['أكثر الأسئلة خطأً', 'quiz', ['view' => 'questions']]] as $k => [$label, $icon, $to])
  <section class="card an-card" data-answers="{{ $k }}"><h2>@include('partials.admin-icon',['name'=>$icon]){{ $label }} <small>آخر 30 يومًا</small></h2>
  @if (! $answers[$k])<p class="hint">لا إجابات تكفي للحكم بعد.</p>
  @else
  <ol class="an-list">
  @foreach ($answers[$k] as $row)
    @php($r = (object) $row)
    <li class="an">@include('manage.partials.answers-rate')
      <div class="an-main"><b dir="auto">{{ $k === 'lessons' ? $r->title : \Illuminate\Support\Str::limit($r->text, 110) }}</b>
        @if ($k === 'questions' && $r->choice !== null)<span class="an-wrong">أكثر خطأ: <bdi>{{ $r->choice }}</bdi></span>@endif
        <small class="an-meta">{{ $ar::subject($r->subject_key) }} · {{ $ar::count($r->children, 'طالب') }}</small></div>
      <div class="an-acts">@if ($r->edit)<a href="{{ route('manage.lessons.edit', [$r->subject_key, $r->lesson]) }}" aria-label="عدّل درس {{ $r->title }}">عدّل الدرس</a>@endif</div></li>
  @endforeach
  </ol>
  @endif
  <p class="more"><a href="{{ route('manage.answers', $to) }}">{{ $k === 'lessons' ? 'كل الدروس' : 'كل الأسئلة' }}</a></p></section>
@endforeach
</div>
@endif
