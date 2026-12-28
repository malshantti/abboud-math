@extends('layouts.manage')
@section('title', 'تعديل درس')
@section('content')
<style>
#le{max-width:900px}#le [hidden]{display:none!important}
.le-meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:-8px 0 16px;color:var(--ink2)}
.le-badge{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12.5px;font-weight:700;background:#e6f2d6;color:#3d6410}.le-badge.warn{background:#fff1cc;color:#7a5200}.le-badge.grey{background:#efeee5;color:#5a5a4a}
.le-sec{margin-bottom:16px}.le-sec.is-one{display:grid;gap:12px}
.le-f{display:block;margin:0;font-weight:400}.le-l{display:block;font-size:14px;font-weight:700;color:var(--ink2);margin-bottom:4px}
#le-body input:not([type=radio]),#le-body textarea,.le-rich{width:100%;box-sizing:border-box;margin:0;padding:9px 12px;min-height:44px;font:500 16px/1.7 Cairo,sans-serif;color:var(--ink);background:#fff;border:2px solid var(--line);border-radius:12px;box-shadow:none}
#le-body textarea{resize:none;overflow:hidden;display:block}#le-body input.le-pg{width:110px}
#le-body input:not([type=radio]):focus,#le-body textarea:focus,.le-rich:focus{outline:3px solid #cfe3a8;outline-offset:0;border-color:var(--leaf)}
.is-ar input[dir=auto],.is-ar textarea[dir=auto]{text-align:right}
.le-row{display:grid;gap:12px}
.le-list ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.le-it{min-width:0}.le-hd{display:flex;gap:8px;align-items:flex-start}.le-no{flex:none;min-width:26px;height:26px;margin-top:9px;border-radius:8px;background:#eef5dc;color:#3d6410;font-size:14px;line-height:26px;text-align:center}
.le-hd>.le-in{flex:1;min-width:0}.le-hd>.le-in>.le-row{grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px}
.le-tools{flex:none;display:inline-flex;gap:4px;margin-top:4px}
.le-ib{width:36px;height:36px;flex:none;display:grid;place-items:center;border:1px solid var(--line);border-radius:10px;background:var(--surface,#fff);cursor:pointer;padding:0;color:var(--ink2)}.le-ib:disabled{opacity:.3;cursor:default}.le-ib svg{width:18px;height:18px}.le-ib:hover:not(:disabled){background:#f6f8f3}
.is-fold{border:1px solid var(--line);border-radius:14px;padding:4px 8px;background:#fdfdf9}.is-fold>.le-hd{align-items:center}.is-fold .le-tools{margin:0}
.le-open{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:44px;padding:0;border:0;background:none;font:600 15.5px/1.6 Cairo,sans-serif;color:var(--ink);text-align:start;cursor:pointer}.le-open .le-no{margin:0}.le-tg{flex:none;font-size:14px;font-weight:700;color:var(--gd);text-decoration:underline;text-underline-offset:4px;padding:0 6px}
.le-sum{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:start}
.is-fold>.le-in{padding:10px 4px 8px;border-top:1px dashed var(--line);margin-top:4px}
.le-add{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:8px}.le-add small{color:var(--muted)}
.le-link{border:0;background:none;padding:6px 2px;min-height:36px;font:700 15px/1.5 Cairo,sans-serif;color:var(--gd);text-decoration:underline;text-underline-offset:4px;cursor:pointer}
.le-ch{display:grid;gap:6px}.le-op{display:flex;gap:8px;align-items:center}.le-op input[type=radio]{width:24px;height:24px;margin:0;flex:none;accent-color:var(--leaf);cursor:pointer}.le-op small{flex:none;color:var(--muted)}
.le-op.is-ok input:not([type=radio]),.le-op.is-ok textarea{background:#f3f9e6!important;border-color:#a9cf6c!important}
.le-seg{display:flex;gap:8px}.le-seg label{display:inline-flex;align-items:center;gap:7px;margin:0;padding:0 14px;min-height:40px;border:2px solid var(--line);border-radius:12px;cursor:pointer;font-weight:600}.le-seg input{width:20px;height:20px;margin:0;accent-color:var(--leaf)}.le-seg label:has(:checked){background:#f3f9e6;border-color:#a9cf6c}
.le-scene{margin:0;color:var(--muted);font-size:14px}
.le-rich{min-height:70px;overflow-x:auto}.le-rich p{margin:0 0 8px}.le-rich table{border-collapse:collapse}.le-rich td,.le-rich th{border:1px solid var(--line);padding:4px 10px}.le-fix{display:inline-block;max-width:100%;opacity:.75;cursor:default;user-select:none}.le-fix svg{max-width:100%;height:auto}
.is-bad>input:not([type=radio]),.is-bad>textarea,.is-bad>label>input,.is-bad .le-rich{border-color:#d9534f!important}.le-err{margin:4px 0 0;color:#8a2a24;font-size:14px;font-weight:700}.le-op.is-bad{flex-wrap:wrap}.le-op .le-err{flex-basis:100%}
.le-diff{list-style:none;margin:0;padding:0;display:grid}.le-diff li{border-top:1px solid var(--line);padding:10px 0}.le-diff li:first-child{border-top:0}.le-diff b{font-size:14.5px}.le-diff p{margin:4px 0 0;overflow-wrap:anywhere;white-space:pre-wrap}.le-diff small{font-weight:700;margin-inline-start:4px;color:var(--muted)}.le-diff small.is-added{color:#3d6410}.le-diff small.is-removed{color:#8a2a24}
.le-diff ins,.le-diff del{padding:1px 3px;border-radius:5px}.le-diff ins{background:#dff0c4;color:#2c4a0a;text-decoration:none}.le-diff del{background:#fbe3e1;color:#8a2a24}
#le-conflict{border-color:#f0d98a;box-shadow:0 5px 0 #f0d98a;margin-bottom:16px;scroll-margin-top:12px}.le-acts{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0 8px}
.le-vs{list-style:none;margin:0;padding:0}.le-vs>li{border-top:1px solid var(--line);padding:10px 0;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}.le-vs>li:first-child{border-top:0}.le-vs .grow{flex:1;min-width:150px}.le-vs form{margin:0}.le-cmp{flex-basis:100%;background:#fbfcf6;border-radius:12px;padding:4px 14px 10px}
.savebar p{flex:1;min-width:200px;margin:0}.savebar p.is-bad{color:#8a2a24;font-weight:700}.savebar .le-acts{margin:0;gap:8px}.savebar .le-acts .btn{flex:0 0 auto;width:auto;min-width:0;padding-inline:18px}
.le-pic{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}.le-th{flex:none;width:132px;height:96px;display:grid;place-items:center;border:1px solid var(--line);border-radius:12px;background:#fff;overflow:hidden;color:var(--muted);font-size:13px;text-align:center;text-decoration:none;padding:4px;box-sizing:border-box}.le-th img{max-width:100%;max-height:100%;object-fit:contain;display:block}span.le-th{border-style:dashed}
.le-pa{flex:1;min-width:180px;display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center}.le-ps{flex-basis:100%;margin:0;font-size:14px;color:var(--muted)}.le-ps:empty{display:none}.le-ps.is-bad{color:#8a2a24;font-weight:700}
.le-leaf{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}.le-leaf>.le-live{flex:1;min-width:220px}.le-ins{border:1px dashed var(--line);border-radius:12px;padding:10px 12px;margin-top:8px;display:grid;gap:6px}.le-fix img{max-width:min(100%,280px);height:auto;border-radius:10px;display:block}
.le-vr{display:flex;gap:8px;align-items:center}.le-vr>:first-child{flex:1;min-width:0}.le-lv{display:flex;gap:10px;align-items:center;justify-content:space-between;margin-bottom:4px}.le-lv .le-l{margin:0}.le-rv{grid-column:1/-1}.le-rv>.le-lv{justify-content:flex-start;margin:0}
.le-vb.is-on{color:#3d6410;background:#eef5dc;border-color:#c5dc9a}.le-vb.is-old{color:#7a5200;background:#fff1cc;border-color:#f0d98a}.le-vb.is-off{opacity:.65}
.le-vp{display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center;margin-top:6px;padding:4px 12px;border-radius:12px;background:#f6f8f3;font-size:14.5px}.le-vp .le-link{font-size:14.5px}.le-vp small{color:var(--muted)}.le-op{flex-wrap:wrap}.le-op>input:not([type=radio]),.le-op>textarea{flex:1;min-width:0}.le-op>.le-vp{flex-basis:100%;margin:0 0 4px}.le-vl{display:grid;gap:6px;margin-top:6px}.le-vl .le-vr{font-size:15px}
.le-dm{display:flex;flex-wrap:wrap;gap:10px 22px;align-items:flex-start;margin-top:6px}.le-dm small{display:block;margin:0 0 3px}.le-dm img{max-width:200px;max-height:130px;border:1px solid var(--line);border-radius:10px;display:block;background:#fff}.le-dm .is-was img{opacity:.6}.le-dm audio{height:40px;max-width:min(100%,280px);display:block}
.le-dlg{width:min(860px,94vw);max-height:86vh;border:0;border-radius:18px;padding:18px;box-sizing:border-box}.le-dlg::backdrop{background:rgba(30,40,20,.45)}.le-dh{display:flex;justify-content:space-between;align-items:center;gap:10px}.le-dh h2{margin:0}.le-dlg .btn{width:auto}.le-dlg [aria-pressed=true]{background:#eef5dc;border-color:#a9cf6c}
.le-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin:10px 0}.le-grid button{border:1px solid var(--line);border-radius:12px;background:#fff;padding:6px;cursor:pointer;min-width:0}.le-grid button:hover,.le-grid button:focus-visible{border-color:var(--leaf);outline:3px solid #cfe3a8}.le-grid img{width:100%;height:92px;object-fit:contain;display:block}.le-grid small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:11.5px}
@media (max-width:640px){.le-hd{flex-wrap:wrap}.le-hd>.le-in{flex-basis:calc(100% - 40px)}.le-hd>.le-tools{margin-inline-start:auto}.is-fold>.le-hd .le-open{flex-basis:100%}.savebar{padding:10px 12px;gap:8px}.savebar p{flex-basis:100%;font-size:14px}.savebar .le-acts{width:100%}.savebar .le-acts .btn{flex:1 1 auto;padding-inline:8px}}
</style>
<div id="le">
<div class="head"><h1><a class="back" href="{{ route('manage.lessons', ['subject' => $subject]) }}" aria-label="رجوع إلى دروس الموقع">@include('partials.admin-icon',['name'=>'back'])</a><span id="le-title" dir="auto">{{ $title }}</span></h1></div>
<p class="le-meta"><span>{{ $ar::subject($subject) }}@if ($l->unit)، {{ $l->unit }}@endif</span><bdi dir="ltr" class="hint">{{ $l->local_id }}</bdi>
  <span class="le-badge warn" id="le-state" @if (! $l->draft_version_id) hidden @endif>مسودة لم تُنشر</span>
  @if ($play = \App\Support\MadeLessons::isPlay($l->kind))<span class="le-badge">{{ str_starts_with($l->kind, 'lab') ? 'مختبر مضاف' : 'مغامرة مضافة' }}</span>@elseif ($l->made)<span class="le-badge">درس مضاف</span>@elseif ($l->live_version_id !== $l->site_version_id)<span class="le-badge">منشور بتعديل</span>@endif
  @if ($l->hidden || $l->unit_hidden)<span class="le-badge grey">مخفي عن الأطفال</span>@endif</p>
<p class="lead">عدّل النصوص والأسئلة والصور ثم احفظ مسودة، وجرّبها كما يراها الطالب، وانشرها حين تجهز. @if ($data['voice'] && ! $play)مكبّر الصوت الأخضر بجانب النص يعني أن له تسجيلًا: إن غيّرت كلماته فارفع تسجيلًا جديدًا، وإلا لا يُسمع شيء. @endif @unless ($play) وأسئلة واجبات المدارس نسخة منفصلة لا تتغيّر من هنا.@endunless</p>
@include('manage.partials.lesson-review')
<section class="card" id="le-conflict" hidden></section>
@if ($data['new'])<section class="card" id="le-need" style="margin-bottom:16px" aria-live="polite"><h2>قبل النشر</h2><p class="hint" style="margin:0" id="le-need-ok" @if ($missing) hidden @endif>{{ $play ? 'مكتمل' : 'الدرس مكتمل' }}. جرّبه كطالب ثم انشره.</p><div @if (! $missing) hidden @endif><p style="margin:0">يحتاج إلى:</p><ul style="margin:6px 0 0">@foreach ($missing as $m)<li>{{ $m }}</li>@endforeach</ul></div></section>@endif
<div id="le-body" @if (! str_ends_with($subject, 'english')) class="is-ar" @endif></div>
<section class="card" id="le-changes" hidden style="margin-bottom:16px"><h2>ما سيتغيّر عند الأطفال <span class="le-badge grey" id="le-n"></span></h2><div id="le-diff"></div>
  <form method="post" action="{{ route('manage.lessons.take', [$subject, $l->local_id]) }}" data-lose style="margin-top:10px" onsubmit="return confirm('ترك المسودة والرجوع إلى الدرس المنشور؟')">@csrf<input type="hidden" name="seen" value="{{ $data['version'] }}"><button class="btn ghost small" type="submit">اترك المسودة</button></form></section>
<div class="savebar"><p id="le-msg" role="status">@if ($l->draft_version_id)تعمل على مسودة لم تُنشر.@else لا يصل شيء إلى الأطفال حتى تنشر.@endif</p>
  <div class="le-acts"><button class="btn ghost" type="button" id="le-try">جرّب كطالب</button><button class="btn ghost" type="button" id="le-save">احفظ المسودة</button>
  <form method="post" action="{{ route('manage.lessons.publish-one', [$subject, $l->local_id]) }}" style="margin:0;display:contents">@csrf<input type="hidden" name="version" value=""><button class="btn" type="submit" id="le-publish">{{ $play ? 'انشر' : 'انشر الدرس' }}</button></form></div></div>
<section class="card" style="margin-top:22px"><h2>@include('partials.admin-icon',['name'=>'clock']){{ $play ? 'النسخ السابقة' : 'نسخ الدرس' }}</h2>
<ul class="le-vs" id="le-versions">
@foreach ($versions as $x)
  <li><b>النسخة {{ $ar::num($x->no) }}</b>
    @if ($x->id === $l->live_version_id)<span class="le-badge">المنشورة</span>@endif
    @if ($x->id === $l->draft_version_id)<span class="le-badge warn">المسودة</span>@endif
    @if ($x->id === $l->site_version_id)<span class="le-badge grey">{{ $l->made ? 'البداية الفارغة' : 'درس الموقع الأصلي' }}</span>@endif
    <span class="grow hint">{{ $x->origin === 'site' ? 'من ملفات الموقع' : ($x->name ?: 'من اللوحة') }}، في {{ $ar::when($x->created_at) }}</span>
    @if ($x->id !== $data['version'])<button type="button" class="le-link" data-cmp="{{ $x->id }}" aria-expanded="false">قارن</button>
    <form method="post" action="{{ route('manage.lessons.take', [$subject, $l->local_id]) }}" data-lose>@csrf<input type="hidden" name="seen" value="{{ $data['version'] }}"><input type="hidden" name="version" value="{{ $x->id }}"><button class="le-link" type="submit">استعمل هذه النسخة</button></form>@endif
  </li>
@endforeach
</ul></section>
</div>
@foreach (['up', 'down', 'trash', 'volume'] as $i)<template id="le-ic-{{ $i }}">@include('partials.admin-icon',['name'=>$i])</template>@endforeach
<script type="application/json" id="le-data">{!! json_encode($data + ['csrf' => csrf_token()], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_THROW_ON_ERROR) !!}</script>
@foreach (['lesson-media', 'lesson-editor'] as $f)<script src="{{ asset('ui/'.$f.'.js') }}?v={{ substr(hash_file('sha256', public_path('ui/'.$f.'.js')), 0, 10) }}"></script>
@endforeach
@endsection
