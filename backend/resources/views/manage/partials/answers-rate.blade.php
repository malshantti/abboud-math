{{-- $r: a row of AnswerStats. The number says it, the colour only repeats it. --}}
<span @class(['an-rate', 'high' => $r->enough && $r->wrong >= 50, 'mid' => $r->enough && $r->wrong >= 25 && $r->wrong < 50])><b>{{ $ar::num($r->wrong) }}%</b><small>خطأ</small></span>
