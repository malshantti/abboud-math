{{-- The panel's seven sections. Their pages are the tabs in partials/admin-tabs; both come from App\Support\PanelMenu. --}}
<nav class="admin-nav" id="navigation" aria-label="أقسام لوحة الإدارة">
  @foreach ($menu as $s)
  <a class="nav-item" href="{{ $s['url'] }}" data-section="{{ $s['key'] }}" @if ($s['current']) aria-current="{{ $s['tabs'][0]['current'] ? 'page' : 'true' }}" @endif>@include('partials.admin-icon', ['name' => $s['icon']])<span>{{ $s['label'] }}</span>@if ($s['waiting'])<span class="nav-badge" title="{{ $s['title'] }}">{{ \App\Support\Ar::num($s['waiting']) }}<span class="sr"> {{ $s['title'] }}</span></span>@endif</a>
  @endforeach
</nav>
