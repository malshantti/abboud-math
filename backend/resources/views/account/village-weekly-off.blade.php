@extends('layouts.site')
@section('title', 'ملخّص «قريتي» الأسبوعي')
@section('body')
<main class="auth" style="max-width:520px;margin:40px auto;padding:0 16px">
  <h1>ملخّص «قريتي» الأسبوعي</h1>
  @if ($done)
  <p>أوقفنا الملخّص الأسبوعي. ما رح توصلكم رسائل «قريتي» على البريد بعد هيك.</p>
  <p>بتقدروا ترجّعوه من صفحة الحساب وقت ما بدكم. اللعبة وتقرير «للأهل» جوّاها بيضلّوا شغّالين.</p>
  <p><a class="btn" href="{{ route('account.home') }}">صفحة الحساب</a></p>
  @else
  <p>بدكم نوقف الرسالة الأسبوعية اللي بتلخّص تعلّم طفلكم بلعبة «قريتي»؟</p>
  <form method="post" action="{{ $action }}">@csrf<button class="btn" type="submit">أوقفوا الملخّص</button></form>
  @endif
</main>
@endsection
