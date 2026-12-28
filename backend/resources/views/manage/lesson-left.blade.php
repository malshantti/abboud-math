@extends('layouts.manage')
@section('title', 'خارج المعاينة')
@section('content')
<div class="head"><h1>هذه الصفحة خارج المعاينة</h1></div>
<section class="card"><p>المعاينة تفتح صفحات مادة الدرس فقط.</p>
<p class="row"><a class="btn" href="{{ $to }}">ارجع إلى المعاينة</a> @can('manage-site')<a class="btn ghost" href="{{ route('manage.lessons.edit', [$subject, $l->local_id]) }}">ارجع إلى تعديل الدرس</a>@endcan</p></section>
@endsection
