{{-- Fields of a lesson to be read (App\Support\LessonReading). The rich text is the lesson's own, as the site and the editor show it. --}}
@foreach ($cells as $c)
<div class="rv-c is-{{ $c['t'] }}">@if ($c['label'] !== '' && $c['t'] !== 'flag')<span class="rv-l">{{ $c['label'] }}</span>@endif
@switch($c['t'])
@case('html')<div class="rv-html" dir="auto">{!! $c['html'] !!}</div>@break
@case('choice')<ul class="rv-op">@foreach ($c['options'] as $n => $o)<li class="{{ $n === $c['answer'] ? 'is-right' : '' }}"><bdi>{{ $o['text'] }}</bdi>@if ($o['scene']) <small>{{ $o['scene'] }}</small>@endif @if ($n === $c['answer'])<small>الجواب الصحيح</small>@endif</li>@endforeach</ul>@break
@case('image')<img src="{{ $c['src'] }}" alt="{{ $c['alt'] }}" loading="lazy">@break
@case('flag')<p><span class="rv-badge {{ $c['yes'] ? 'is-approved' : 'is-wrong' }}">{{ $c['text'] }}</span></p>@break
@case('list')<ol class="rv-sub">@foreach ($c['items'] as $item)<li>@include('review.cells', ['cells' => $item])</li>@endforeach</ol>@break
@case('note')<p class="hint" style="margin:0">{{ $c['text'] }}</p>@break
@default<p class="rv-t" dir="{{ $c['ltr'] ? 'ltr' : 'auto' }}">{{ $c['text'] }}</p>
@endswitch
</div>
@endforeach
