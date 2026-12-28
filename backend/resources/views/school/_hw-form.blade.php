<form method="post" action="{{ route('school.homework.store', [$school, $section]) }}" style="margin-top:10px">@csrf
<div class="f2">
<label>المادة<select name="subject" id="hw-subj" required>@foreach ($courses as $c => $n)<option value="{{ $c }}">{{ $n }}</option>@endforeach</select></label>
<label>موعد التسليم (بتوقيت فلسطين)<input type="datetime-local" name="due" required value="{{ now(\App\Support\SchoolStats::tz())->addDays(3)->setTime(20, 0)->format('Y-m-d\TH:i') }}"></label>
<label>العنوان (اختياري)<input name="title" maxlength="120" placeholder="مثل: واجب الأسبوع"></label>
</div>
<p class="sub" style="margin-top:10px">اختر الدروس أو اختبار الوحدة. يُحسب الواجب منجزًا عندما يُنهي الطالب اختبار الدرس في الموقع.</p>
<div id="hw-list" class="muted">جارٍ تحميل الدروس…</div>
<button class="btn" style="margin-top:10px">إرسال الواجب للشعبة</button>
</form>
