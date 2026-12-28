@extends('layouts.site')
@section('title', 'كلمة مرور جديدة')
@section('body')
<main class="auth">
  <section class="card">
    <h1>{{ ($invite ?? false) ? 'أهلًا بك في فريق المراجعة' : 'كلمة مرور جديدة' }}</h1>
    <p class="lead">{{ ($invite ?? false) ? 'اختر كلمة مرور لحسابك: ' : '' }}٨ محارف على الأقل، ويُستحسن أن تمزج بين الحروف والأرقام.</p>
    @include('partials.flash')
    @if ($expired ?? false)
    @if ($invite ?? false)
    <p class="alert err" role="alert">انتهت صلاحية رابط الدعوة (٧ أيام). اطلب رابطًا جديدًا من إدارة الموقع.</p>
    @else
    <p class="alert err" role="alert">انتهت صلاحية هذا الرابط (صالح مدة ٦٠ دقيقة). اطلب رابطًا جديدًا.</p>
    <a class="btn wide" href="{{ route('account.password.request') }}">اطلب رابطًا جديدًا</a>
    @endif
    @else
    <form method="post" action="{{ route('account.password.update') }}">@csrf
      <input type="hidden" name="token" value="{{ $token }}">
      @if (old('invite', $invite ?? false))<input type="hidden" name="invite" value="1">@endif
      @if (\App\Models\User::isPlaceholderEmail(old('email', $email)))
      <input type="hidden" name="email" value="{{ old('email', $email) }}">
      @else
      <div class="field"><label for="email">البريد الإلكتروني</label><input id="email" name="email" type="email" dir="ltr" value="{{ old('email', $email) }}" required autocomplete="username"></div>
      @endif
      <div class="field"><label for="password">كلمة المرور الجديدة</label><input id="password" name="password" type="password" dir="ltr" required minlength="8" maxlength="72" autocomplete="new-password"></div>
      <div class="field"><label for="password_confirmation">أعد كلمة المرور</label><input id="password_confirmation" name="password_confirmation" type="password" dir="ltr" required autocomplete="new-password"></div>
      <button class="btn wide" type="submit">حفظ كلمة المرور</button>
    </form>
    @endif
    <p class="links"><a href="{{ route('account.login') }}">العودة إلى الدخول</a></p>
  </section>
  @include('partials.auth-side', ['say' => 'اختر كلمة مرور تتذكرها'])
</main>
@endsection
