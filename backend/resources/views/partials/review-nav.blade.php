{{-- The menu of a reviewer: only the subjects given to them. --}}
<nav class="admin-nav" id="navigation" aria-label="المواد المسندة إليك">
  <p class="nav-group">المراجعة</p>
  @forelse (\App\Support\Reviews::subjects(auth()->user()) as $k)
  <a class="nav-item" href="{{ route('review.home', ['subject' => $k]) }}" @if (($subject ?? null) === $k) aria-current="page" @endif>@include('partials.admin-icon',['name'=>'book'])<span>{{ $ar::subject($k) }}</span></a>
  @empty
  <p class="hint" style="padding:0 12px">لا مواد مسندة إليك الآن.</p>
  @endforelse
</nav>
