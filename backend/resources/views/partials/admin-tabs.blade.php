{{-- The pages of the open section. A section with one page has no tabs. --}}
@php($open = collect($menu)->firstWhere('current', true))
@if ($open && count($open['tabs']) > 1)
<nav class="sec-tabs" aria-label="صفحات قسم {{ $open['label'] }}">
  @foreach ($open['tabs'] as $t)
  <a href="{{ $t['url'] }}" @if ($t['current']) aria-current="page" @endif>{{ $t['label'] }}@if ($t['waiting'])<span class="nav-badge" title="{{ $t['title'] }}">{{ \App\Support\Ar::num($t['waiting']) }}<span class="sr"> {{ $t['title'] }}</span></span>@endif</a>
  @endforeach
</nav>
@endif
