@extends('layouts.manage')
@section('title', 'الكفالات')
@php($M = \App\Models\KafalaPledge::class)
@php($siteRoot = rtrim(\App\Support\PublicUrls::siteRoot(), '/'))
@php($money = fn ($rows) => $rows ? implode(' + ', array_map(fn ($r) => $ar::num($r['total']).' '.$r['currency'], $rows)) : $ar::num(0))
@section('content')
<style>
.kf-badge{display:inline-flex;align-items:center;gap:5px;padding:2px 10px;border-radius:999px;font-size:12.5px;font-weight:600;white-space:nowrap;background:#e6f2d6;color:#3d6410}
.kf-badge.warn{background:#fff1cc;color:#7a5200}.kf-badge.grey{background:#efeee5;color:#6b6a60}.kf-badge.bad{background:#fbe3e1;color:#8a2a24}.kf-badge.sky{background:#dceefe;color:#1d4f86}
.kf-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.kf-tabs a{text-decoration:none}.kf-tabs a[aria-current]{outline:2px solid currentColor}
.kf-list{display:grid;gap:12px}.kf{border:1px solid var(--line);background:#fff;border-radius:18px;padding:14px 16px;display:grid;gap:10px}
.kf.is-pending{border-color:#f0d37a;background:#fffaf0}.kf-top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:baseline}
.kf-top b{font-size:17px}.kf-amt{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums}
.kf-meta{color:var(--muted);font-size:14px;display:flex;flex-wrap:wrap;gap:4px 14px}.kf-meta a{color:inherit}
.kf-msg{display:grid;gap:8px;border-top:1px dashed var(--line);padding-top:10px}.kf-msg textarea{width:100%;min-height:70px}
.kf-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.kf-acts form{margin:0}.kf-cert{font-size:13px;word-break:break-all}
.kf-alloc{display:grid;gap:8px;border-top:1px dashed var(--line);padding-top:10px}.kf-alloc .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.kf-alloc select{flex:1;min-width:220px}.kf-alloc form{margin:0}
</style>
<div class="head"><h1>الكفالات</h1><a class="btn ghost small" href="{{ route('manage.kafala.export') }}">@include('partials.admin-icon',['name'=>'download'])تصدير CSV</a></div>
<p class="hint" style="margin:-6px 0 14px">طلبات «بستان الكفلاء» من صفحة <a href="/kafala/" target="_blank" rel="noopener" dir="ltr">/kafala/</a>. أكّد الكفالة بعد وصول المبلغ فقط، فتظهر شجرتها في حائط البستان. الاسم والرسالة يظهران بموافقة الكافل، والرسالة بعد اعتمادك. بيانات التواصل لا تظهر للعامة أبدًا. @unless($enabled)<b>استقبال الكفالات متوقف الآن</b> (من <a href="{{ route('manage.settings', ['tab' => 'kafala']) }}">الإعدادات</a>).@endunless</p>

<div class="stats" style="margin-bottom:18px">
  <div class="stat"><span class="ic">@include('partials.admin-icon',['name'=>'wallet'])</span><span class="txt"><b>{{ $money($stats['month']) }}</b><span>مجموع مؤكّد هذا الشهر ({{ $ar::num($stats['month_count']) }} كفالة)</span></span></div>
  <div class="stat t-sky"><span class="ic">@include('partials.admin-icon',['name'=>'users'])</span><span class="txt"><b>{{ $ar::num($stats['sponsors']) }}</b><span>كافل (كفالات مؤكّدة)</span></span></div>
  <div class="stat t-o"><span class="ic">@include('partials.admin-icon',['name'=>'students'])</span><span class="txt"><b>{{ $ar::num($stats['seats']) }}</b><span>مقعد مكفول، منها {{ $ar::num($stats['month_seats']) }} هذا الشهر</span></span></div>
  <div class="stat t-sun"><span class="ic">@include('partials.admin-icon',['name'=>'clock'])</span><span class="txt"><b>{{ $ar::num($stats['pending']) }}</b><span>بانتظار تأكيد الدفع، و{{ $ar::num($stats['messages']) }} رسالة للمراجعة</span></span></div>
  <div class="stat"><span class="ic">@include('partials.admin-icon',['name'=>'students'])</span><span class="txt"><b>{{ $ar::num($stats['unallocated_seats']) }}</b><span>مقعد مؤكّد بلا تخصيص بعد</span></span></div>
</div>

<nav class="kf-tabs" aria-label="تصفية الكفالات">
  @foreach ($filters as $k => $label)<a class="btn ghost small" href="{{ route('manage.kafala', ['status' => $k]) }}" @if($f === $k) aria-current="page" @endif>{{ $label }}</a>@endforeach
</nav>
<form class="filters" method="get" style="margin-bottom:14px"><input type="hidden" name="status" value="{{ $f }}">
  <div><label for="q">بحث بالرمز أو الاسم أو التواصل</label><input id="q" name="q" value="{{ request('q') }}" placeholder="K-7Q4M"></div>
  <div class="go"><button class="btn small" type="submit">@include('partials.admin-icon',['name'=>'search'])بحث</button></div>
</form>

<section class="kf-list">
@forelse ($pledges as $p)
  @php($tier = $tiers[$p->tier] ?? null)
  <article class="kf @if($p->status === 'pending') is-pending @endif" data-code="{{ $p->code }}">
    <div class="kf-top">
      <span><b class="mono" dir="ltr">{{ $p->code }}</b> · {{ $M::TYPES[$p->type] ?? $p->type }}@if($tier) · «{{ $tier['name'] }}» ({{ $ar::num($p->seats) }} مقعد)@endif</span>
      <span class="kf-amt">{{ $ar::num($p->amount) }} {{ $p->currency }}</span>
    </div>
    <div class="kf-meta">
      <span class="kf-badge {{ ['pending' => 'warn', 'confirmed' => '', 'rejected' => 'bad'][$p->status] ?? 'grey' }}">{{ $p->statusLabel() }}</span>
      <span>{{ $p->anonymous ? 'فاعل خير' : ($p->display_name ?: 'بلا اسم') }}@if(! $p->consent_public) <span class="kf-badge grey">لا يوافق على العرض</span>@endif</span>
      @if($p->country)<span>{{ $countries[$p->country] ?? $p->country }}</span>@endif
      @if($p->dedication_type !== 'none')<span>{{ $M::DEDICATIONS[$p->dedication_type] }} {{ $p->dedication_name }}</span>@endif
      @if($p->contact_phone)<span>واتساب: <a dir="ltr" href="https://wa.me/{{ $p->contact_phone }}" rel="noopener" target="_blank">{{ $p->contact_phone }}</a></span>@endif
      @if($p->contact_email)<span>البريد: <a dir="ltr" href="mailto:{{ $p->contact_email }}">{{ $p->contact_email }}</a></span>@endif
      <span>طُلبت {{ $ar::date($p->created_at) }}</span>
      @if($p->confirmed_at)<span>أُكّدت {{ $ar::date($p->confirmed_at) }}</span>@endif
    </div>
    @if($p->type === 'student' && $p->status === 'confirmed')
    <div class="kf-meta">
      <span>التخصيص: {{ $ar::num($p->allocated_seats) }} / {{ $ar::num($p->seats) }} مقعد</span>
      @if($p->student)<span>آخر طفل خُصّص له: <a href="{{ route('manage.student', $p->student) }}">{{ $p->student->name }}</a>@if($p->student->grade) ({{ $ar::grade($p->student->grade) }})@endif</span>@endif
      @if($p->subscription)<span>رمز الاشتراك: <span class="mono" dir="ltr">{{ $p->subscription->code }}</span></span>@endif
      @if($p->allocated_at)<span>أول تخصيص {{ $ar::date($p->allocated_at) }}</span>@endif
    </div>
    @if($p->unallocatedSeats() > 0)
    <div class="kf-alloc">
      @if(count($candidates ?? []))
      <form method="post" action="{{ route('manage.kafala.allocate', $p) }}" onsubmit="return confirm('تخصيص مقعد من الكفالة {{ $p->code }} للطفل المختار لمدة 30 يومًا؟')">@csrf
        <label for="alloc{{ $p->id }}"><b>تخصيص مقعد</b> <small class="hint">لطفل بلا اشتراك مفعّل في صفه — يُفعَّل صفه كاملًا 30 يومًا فورًا.</small></label>
        <div class="row">
          <select id="alloc{{ $p->id }}" name="student_id" required>
            <option value="">— اختر الطفل —</option>
            @foreach (($candidates ?? []) as $c)
              <option value="{{ $c->id }}">{{ $c->name }} — {{ $ar::grade($c->grade) }} — {{ $c->user?->name }} ({{ $c->user?->email }})</option>
            @endforeach
          </select>
          <button class="btn small" type="submit">@include('partials.admin-icon',['name'=>'check'])خصّص مقعدًا</button>
        </div>
      </form>
      @else
      <p class="hint" style="margin:0">لا يوجد طفل بلا اشتراك مفعّل في صفه حاليًا.</p>
      @endif
    </div>
    @endif
    @endif
    <div class="kf-acts">
      @if($p->status !== 'confirmed')
        <form method="post" action="{{ route('manage.kafala.confirm', $p) }}" onsubmit="return confirm('تأكيد وصول {{ $p->amount }} {{ $p->currency }} للكفالة {{ $p->code }}؟')">@csrf<button class="btn small" type="submit">@include('partials.admin-icon',['name'=>'check'])تأكيد الدفع</button></form>
      @endif
      @if($p->status !== 'rejected')
        <form method="post" action="{{ route('manage.kafala.reject', $p) }}" onsubmit="return confirm('رفض الكفالة {{ $p->code }}؟ يبقى السجل محفوظًا.')">@csrf<button class="btn ghost small" type="submit">رفض</button></form>
      @endif
      @if($p->status === 'confirmed' && $p->cert_token)
        @php($certUrl = $siteRoot.'/kafala/?c='.$p->cert_token)
        <span class="kf-cert">شهادة الغرس: <a dir="ltr" href="{{ $certUrl }}" target="_blank" rel="noopener">{{ $certUrl }}</a></span>
        @if($p->contact_phone)<a class="btn ghost small" target="_blank" rel="noopener" href="https://wa.me/{{ $p->contact_phone }}?text={{ rawurlencode('شكرًا لكفالتك في بستان التعلّم 🌿 هذه شهادة غرس شجرتك ('.$p->code.'): '.$certUrl) }}">@include('partials.admin-icon',['name'=>'chat'])أرسل الشهادة عبر واتساب</a>@endif
      @endif
    </div>
    @if($p->message)
    <form class="kf-msg" method="post" action="{{ route('manage.kafala.message', $p) }}">@csrf
      <label for="m{{ $p->id }}"><b>الرسالة</b> <span class="kf-badge {{ ['pending' => 'warn', 'approved' => '', 'hidden' => 'grey'][$p->message_status] ?? 'grey' }}">{{ $M::MESSAGE_STATUS[$p->message_status] ?? $p->message_status }}</span> <small class="hint">نُظّفت تلقائيًا من الروابط والأرقام والبريد. عدّلها إن لزم.</small></label>
      <textarea id="m{{ $p->id }}" name="message" maxlength="280" dir="auto">{{ $p->message }}</textarea>
      <div class="kf-acts">
        <button class="btn small" name="action" value="approve" type="submit" @disabled(! $p->consent_public) @if(! $p->consent_public) title="لم يوافق الكافل على عرض الرسالة" @endif>اعتماد الرسالة</button>
        <button class="btn ghost small" name="action" value="hide" type="submit">إخفاء</button>
        <button class="btn ghost small" name="action" value="save" type="submit">حفظ النص فقط</button>
      </div>
    </form>
    @endif
  </article>
@empty
  <p class="empty card">لا توجد كفالات في هذا القسم.</p>
@endforelse
</section>
<div style="margin-top:14px">@include('partials.pager', ['p' => $pledges])</div>
@endsection
