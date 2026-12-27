@extends('layouts.site')
@section('title', 'استعادة كلمة المرور')
@section('body')
<main class="auth">
  <section class="card">
    <h1>استعادة كلمة المرور</h1>
    <p class="lead">اكتب بريدك المسجّل، وسنرسل إليه رابطًا لتعيين كلمة مرور جديدة.</p>
    @include('partials.flash')
    <form method="post" action="{{ route('account.password.email') }}">@csrf
      <div class="field"><label for="email">البريد الإلكتروني</label><input id="email" name="email" type="text" inputmode="email" dir="ltr" value="{{ old('email') }}" required maxlength="255" autocomplete="email"></div>
      <button class="btn wide" type="submit">أرسل الرابط</button>
    </form>
    <div style="margin-top:22px;padding-top:18px;border-top:2px dashed var(--line)">
      <h2 style="margin:0 0 6px;font-size:18px">سجّلت برقم الجوال؟</h2>
      <p class="lead">راسلنا عبر واتساب من الرقم نفسه المسجّل في الحساب، واكتبه في الرسالة. نرسل إليك رابطًا تعيّن منه كلمة مرور جديدة، ولا نطلب كلمة مرورك القديمة.</p>
      <a class="btn ghost wide" href="{{ $whatsapp }}" target="_blank" rel="noopener">استعد كلمة المرور عبر واتساب</a>
    </div>
    <p class="links"><a href="{{ route('account.login') }}">العودة إلى الدخول</a></p>
  </section>
  @include('partials.auth-side', ['say' => 'لا بأس، سنرسل لك رابطًا جديدًا'])
</main>
@endsection
