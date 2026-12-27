{{-- Shared by «بلاغات الناس» and «أخطاء تلقائية»: styles, tabs, the «will not open» alert and the filters. --}}
<style>
.pb-badge{display:inline-flex;align-items:center;gap:5px;padding:2px 10px;border-radius:999px;font-size:12.5px;font-weight:600;white-space:nowrap;background:#e6f2d6;color:#3d6410}
.pb-badge .ico{width:15px;height:15px}
.pb-badge.warn{background:#fff1cc;color:#7a5200}.pb-badge.grey{background:#efeee5;color:#5f5e55}.pb-badge.bad{background:#fbe3e1;color:#8a2a24}.pb-badge.sky{background:#dceefe;color:#1d4f86}
.pb-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.pb-tabs a[aria-current]{outline:2px solid currentColor}
.pb-list{display:grid;gap:12px}.pb{border:1px solid var(--line);background:#fff;border-radius:18px;padding:14px 16px;display:grid;gap:10px;min-width:0}
.pb-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pb-top b{font-size:17px}.pb-top time,.pb-top .when{margin-inline-start:auto;color:var(--muted);font-size:14px}
.pb-meta{color:var(--muted);font-size:14px;display:flex;flex-wrap:wrap;gap:4px 14px}.pb-meta a{color:inherit}
.pb-body{margin:0;white-space:pre-line;overflow-wrap:anywhere}.pb-msg{margin:0;font-size:15px;overflow-wrap:anywhere;text-align:left}
.pb-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.pb-acts label{font-size:13.5px}.pb-acts select{min-width:130px}.pb-acts input[type=text]{min-width:min(260px,100%);flex:1}
.pb-foot{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:end;border-top:1px dashed var(--line);padding-top:10px}.pb-foot form{margin:0}.pb-foot form.pb-acts{flex:1 1 380px}
.pb-shot{display:inline-block;border:1px solid var(--line);border-radius:12px;overflow:hidden;justify-self:start}.pb-shot img{display:block;max-width:180px;max-height:180px}
.pb pre{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:#f6f7f1;font-size:13px;line-height:1.6;overflow:auto;max-height:260px;text-align:left}
.pb summary{cursor:pointer;font-weight:700;font-size:14px;color:var(--gd)}
.pb-alert{border:1px solid #f1c0bb;background:#fdf0ee;color:#8a2a24;border-radius:18px;padding:14px 16px;margin:0 0 14px}.pb-alert b{display:block;font-size:17px;margin-bottom:4px}.pb-alert ul{margin:0;padding-inline-start:20px}
</style>
<div class="head"><h1>البلاغات</h1></div>
<p class="hint" style="margin:-6px 0 14px">البلاغ لا يحمل اسم الطفل. تُحذف البلاغات وصورها بعد {{ $ar::num(\App\Support\Problems::KEEP_DAYS) }} يومًا.</p>
@if ($alerts)
<div class="pb-alert" role="alert"><b>دروس لا تفتح الآن عند الطلاب</b><ul>@foreach ($alerts as $a)<li>{{ $a->subject ? $ar::subject($a->subject) : 'مادة غير معروفة' }}، درس <bdi dir="ltr">{{ $a->lesson ?: '؟' }}</bdi></li>@endforeach</ul></div>
@endif
<nav class="pb-tabs" aria-label="نوع البلاغات">
  <a class="btn small {{ $tab === 'reports' ? '' : 'ghost' }}" href="{{ route('manage.problems') }}" @if($tab === 'reports') aria-current="page" @endif>بلاغات الناس @if($counts['reports'])({{ $ar::num($counts['reports']) }} جديد)@endif</a>
  <a class="btn small {{ $tab === 'errors' ? '' : 'ghost' }}" href="{{ route('manage.problems.errors') }}" @if($tab === 'errors') aria-current="page" @endif>أخطاء تلقائية @if($counts['errors'])({{ $ar::num($counts['errors']) }} جديد)@endif</a>
</nav>
<form class="filters" method="get" style="margin-bottom:14px">
  <div><label for="status">الحالة</label><select id="status" name="status">@foreach (\App\Http\Controllers\Admin\ProblemAdminController::FILTERS as $k => $v)<option value="{{ $k }}" @selected($f === $k)>{{ $v }}</option>@endforeach</select></div>
  <div><label for="grade">الصف</label><select id="grade" name="grade"><option value="">الكل</option>@foreach (\App\Models\Setting::gradeOptions() as $g => $v)<option value="{{ $g }}" @selected($pick('grade') === (string) $g)>{{ $v }}</option>@endforeach</select></div>
  <div><label for="subject">المادة</label><select id="subject" name="subject"><option value="">الكل</option>@foreach ($subjects as $k => $v)<option value="{{ $k }}" @selected($pick('subject') === $k)>{{ $v }}</option>@endforeach</select></div>
  @if ($tab === 'reports')
  <div><label for="category">المشكلة</label><select id="category" name="category"><option value="">الكل</option>@foreach (\App\Models\ProblemReport::CATEGORIES as $k => $v)<option value="{{ $k }}" @selected($pick('category') === $k)>{{ $v }}</option>@endforeach</select></div>
  @else
  <div><label for="kind">النوع</label><select id="kind" name="kind"><option value="">الكل</option>@foreach (\App\Models\ErrorGroup::KINDS as $k => $v)<option value="{{ $k }}" @selected($pick('kind') === $k)>{{ $v }}</option>@endforeach</select></div>
  @endif
  <div><label for="browser">المتصفّح</label><select id="browser" name="browser"><option value="">الكل</option>@foreach (\App\Support\Problems::BROWSERS as $v)<option @selected($pick('browser') === $v)>{{ $v }}</option>@endforeach</select></div>
  <div class="go"><button class="btn small" type="submit">@include('partials.admin-icon',['name'=>'search'])عرض</button></div>
</form>
