<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Setting;
use App\Models\Student;
use App\Models\Subscription;
use App\Payments\WhatsAppGateway;
use App\Support\Access;
use App\Support\Ar;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class HomeController extends Controller
{
    private const MSG = ['name.required' => 'أدخل اسم الطالب.', 'name.max' => 'اسم الطالب أطول من ٢٤ محرفًا.', 'grade.required' => 'اختر الصف.', 'grade.in' => 'اختر صفًا من القائمة.', 'pin.digits' => 'الرقم السري أربعة أرقام.', 'local_id.max' => 'معرّف الملف المحلي أطول من ٤٠ محرفًا.', 'local_id.regex' => 'معرّف الملف المحلي غير صحيح.', 'local_id.not_in' => 'لا يمكن ربط ملف الضيف أو المعاينة بطالب.', 'local_id.unique' => 'هذا الملف المحلي مرتبط بطالب آخر في حسابك.'];

    public function index(Request $request): View
    {
        $user = $request->user()->load(['students' => fn ($q) => $q->orderBy('id')->with('classrooms:id,name')]);
        $subs = $user->subscriptions()->latest()->take(10)->get();
        $this->funnelTrial($user);

        return view('account.home', ['user' => $user, 'access' => Access::state($user), 'subscriptions' => $subs, 'expiring' => Access::expiringSoon($user), 'grades' => Setting::gradeOptions(), 'pinOn' => (bool) config('app.child_pin'), 'childAdded' => session('child_added'), 'siteUrl' => rtrim((string) config('app.student_site_url'), '/')]);
    }

    /** Once per account: note in the journey log that the free trial ends within two days (or has ended). */
    private function funnelTrial($user): void
    {
        try {
            $t = $user->trial_ends_at;
            if (! $t || $user->isStaff() || $t->gt(now()->addDays(2)) || ! \App\Support\Funnel::ready()) {
                return;
            }
            $ev = $t->isPast() ? 'trial_ended' : 'trial_ending';
            if (! \Illuminate\Support\Facades\DB::table('funnel_events')->where('user_id', $user->id)->where('event', $ev)->exists()) {
                \App\Support\Funnel::log($ev, ['user_id' => $user->id, 'meta' => ['until' => $t->toDateString()]]);
            }
        } catch (\Throwable) {
        }
    }

    private function rules(?int $userId = null, ?int $ignoreId = null): array
    {
        $local = ['nullable', 'string', 'max:40', 'regex:/^p\w+$/', 'not_in:pguest,padmin']; // the guest and admin-preview profiles are never linked
        if ($userId) {
            $local[] = Rule::unique('students', 'local_id')->where(fn ($q) => $q->where('user_id', $userId))->ignore($ignoreId);
        }

        return ['name' => ['required', 'string', 'max:24'], 'grade' => ['required', Rule::in(array_keys(Setting::gradeOptions()))], 'pin' => ['nullable', 'digits:4'], 'local_id' => $local, 'gender' => ['nullable', 'in:b,g']];
    }

    /** Arabic-Indic digits are accepted and normalised. */
    private function pin(Request $request): ?string
    {
        $pin = strtr((string) $request->input('pin', ''), ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);

        return preg_match('/^\d{4}$/', $pin) ? $pin : null;
    }

    public function storeStudent(Request $request): RedirectResponse
    {
        $request->merge(['pin' => $this->pin($request) ?? ($request->filled('pin') ? 'x' : null)]);
        $data = $request->validate($this->rules($request->user()->id), self::MSG);
        if ($request->user()->students()->count() >= ($max = Setting::int('max_students', 1, 50))) {
            return back()->withErrors(['name' => 'وصلت إلى الحد الأقصى لعدد الطلاب في الحساب ('.Ar::num($max).').']);
        }
        $s = $request->user()->students()->make(['name' => trim($data['name']), 'grade' => (int) $data['grade'], 'gender' => $data['gender'] ?? null, 'local_id' => $data['local_id'] ?? null]);
        if (config('app.child_pin')) {
            $s->setPin($this->pin($request));
        }
        $s->save();
        ActivityLog::record('student.create', $s->name);
        \App\Support\Funnel::log('child_created', ['student_id' => $s->id, 'meta' => ['grade' => $s->grade]]);

        return back()->with('status', 'أُضيف «'.$s->name.'» بنجاح 🌱 اضغط «ابدأ التعلّم» ليبدأ أول درس.')->with('child_added', $s->id);
    }

    public function updateStudent(Request $request, Student $student): RedirectResponse
    {
        abort_unless($student->user_id === $request->user()->id, 404);
        $request->merge(['pin' => $this->pin($request) ?? ($request->filled('pin') ? 'x' : null)]);
        $data = $request->validate($this->rules($request->user()->id, $student->id), self::MSG);
        $student->fill(['name' => trim($data['name']), 'grade' => (int) $data['grade'], 'gender' => $data['gender'] ?? null]);
        if (! empty($data['local_id'])) {
            $student->local_id = $data['local_id'];
        }
        if (config('app.child_pin')) {
            $student->setPin($this->pin($request)); // PIN off: the saved PIN is kept untouched
        }
        $student->save();
        ActivityLog::record('student.update', $student->name);

        return back()->with('status', 'حُفظت بيانات الطالب.');
    }

    /** Daily reminder on/off for this account (all devices). */
    /** Optional parent mobile/WhatsApp number (loose check; empty clears it). Nothing is sent to it. */
    public function updatePhone(Request $request): RedirectResponse
    {
        $user = $request->user();
        $raw = trim((string) $request->input('phone', ''));
        if ($raw === '') {
            if (\App\Models\User::isPlaceholderEmail($user->email)) {
                return back()->withErrors(['phone' => 'رقم الجوال هو طريقة دخولك لهذا الحساب، فلا يمكن حذفه.']);
            }
            $user->forceFill(['phone' => null])->save();

            return back()->with('status', 'حذفنا رقم الجوال.');
        }
        $phone = \App\Models\User::normalizePhone($raw);
        if (! $phone || strlen($raw) > 30) {
            return back()->withErrors(['phone' => 'اكتبوا رقم جوال صحيحًا، مثل 0599123456.'])->withInput();
        }
        if (\App\Models\User::where('phone', $phone)->where('id', '!=', $user->id)->exists()) {
            return back()->withErrors(['phone' => 'هذا الرقم مستخدم في حساب آخر.'])->withInput();
        }
        $user->forceFill(['phone' => $phone])->save();

        return back()->with('status', 'حفظنا رقم الجوال. شكرًا لكم.');
    }

    public function toggleReminders(Request $request): RedirectResponse
    {
        $on = $request->boolean('on');
        $request->user()->forceFill(['push_reminders' => $on])->save();

        return back()->with('status', $on ? 'سنذكّرك يوميًا بدرس اليوم.' : 'أوقفنا التذكير اليومي. يمكنك تشغيله متى شئت.');
    }

    public function destroyStudent(Request $request, Student $student): RedirectResponse
    {
        abort_unless($student->user_id === $request->user()->id, 404);
        $request->validate(['confirm' => ['accepted']], ['confirm.accepted' => 'أكّد الحذف أولًا.']);
        ActivityLog::record('student.delete', $student->name);
        $student->delete();

        return back()->with('status', 'حُذف الطالب وتقدّمه من الخادم. يبقى ما على الأجهزة كما هو.');
    }

    /** Subjects (plan codes) a student already has, active or waiting for payment: they cannot be ordered again. */
    private function taken($user, ?Student $student): array
    {
        $out = [];
        $mark = function (array &$out, string $code, string $status) {
            $out[$code] = $status === 'active' ? 'active' : ($out[$code] ?? 'pending');
        };
        foreach ($user->subscriptions()->whereIn('status', ['pending', 'active'])->where(fn ($q) => $student ? $q->where('student_id', $student->id)->orWhereNull('student_id') : $q)->get() as $s) {
            if ($s->status === 'active' && $s->ends_at && $s->ends_at->isPast()) {
                continue;
            }
            $status = $s->status === 'active' ? 'active' : 'pending';
            $g = Setting::parseGradePlanCode($s->plan) ?? ($s->isGradePack() ? (int) (preg_match('/^g(\d{1,2})/', (string) $s->plan, $m) ? $m[1] : 0) : 0);
            if ($g) {
                $mark($out, Setting::gradePlanCode($g), $status);
                foreach (array_keys(Setting::subjectsOfGrade($g)) as $code) {
                    $mark($out, $code, $status);
                }
            } else {
                $mark($out, $s->plan, $status);
            }
        }
        foreach (array_keys(Setting::gradeOptions()) as $g) {
            $codes = array_keys(Setting::subjectsOfGrade((int) $g));
            if ($codes === []) {
                continue;
            }
            $allActive = true;
            $anyPending = false;
            foreach ($codes as $c) {
                $st = $out[$c] ?? null;
                if ($st !== 'active') {
                    $allActive = false;
                }
                if ($st === 'pending') {
                    $anyPending = true;
                } elseif ($st !== 'active') {
                    $anyPending = false;
                    break;
                }
            }
            $gcode = Setting::gradePlanCode((int) $g);
            if ($allActive) {
                $out[$gcode] = 'active';
            } elseif ($anyPending) {
                $out[$gcode] = $out[$gcode] ?? 'pending';
            }
        }

        return $out;
    }

    private function pickStudent(Request $request, $user, $id): ?Student
    {
        $students = $user->students->sortBy('id')->values();
        if ($students->isEmpty()) {
            return null;
        }

        return ($id ? $students->firstWhere('id', (int) $id) : null) ?? $students->first();
    }

    public function subscribe(Request $request): View|RedirectResponse
    {
        if (Setting::freeNow()) {
            return redirect()->route('account.home'); // free for now: nothing to subscribe to
        }
        $user = $request->user()->load('students');
        $student = $this->pickStudent($request, $user, $request->query('student', old('student_id')));
        \App\Support\Funnel::log('subscribe_view', ['student_id' => $student?->id, 'meta' => ['pending' => $user->subscriptions()->where('status', 'pending')->count()]]);
        // One pack for the chosen child's grade.
        $pack = $student ? (Setting::gradePlans(true)[Setting::gradePlanCode((int) $student->grade)] ?? null) : null;

        return view('account.subscribe', [
            'user' => $user, 'student' => $student, 'taken' => $student ? $this->taken($user, $student) : [], 'sent' => $request->boolean('sent'),
            'access' => Access::state($user), 'pack' => $pack, 'plans' => $pack ? array_map(fn ($code, $name) => ['code' => $code, 'subject' => $name, 'name' => $name], $pack['subject_codes'], $pack['subjects']) : [],
            'currency' => Setting::get('currency'), 'instructions' => Setting::get('payment_instructions'),
            'pending' => $user->subscriptions()->where('status', 'pending')->with('student:id,name')->latest()->get(),
            'hasNumber' => WhatsAppGateway::number() !== '', 'gateway' => new WhatsAppGateway, 'freeEnds' => Setting::freeMonthEnds(),
        ]);
    }

    /**
     * «قريتي» game-only family: one tap starts the normal Bustan trial (once per email, like a normal sign-up). The village stays as it is.
     */
    public function villageTrial(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user->game_only || $user->trial_ends_at !== null) {
            return redirect()->route('account.home');
        }
        AuthController::claimTrial($user);
        if ($user->trial_ends_at === null) {
            return redirect()->route('account.subscribe')->with('status', 'التجربة المجانية استُعملت من قبل لهذا البريد. تقدر تشترك بالمادة اللي بدك إياها.');
        }
        $user->save();
        ActivityLog::record('village_trial', $user->email, null, $user);
        \App\Support\Funnel::log('village_trial', ['user_id' => $user->id]);

        return redirect()->to(\App\Support\MailCenter::siteUrl().'login.html?sync=1')->with('status', 'بدأت تجربة بستان المجانية: كل المواد مفتوحة لحد '.$user->trial_ends_at->format('Y-m-d').'.');
    }

    /** «قريتي»: the weekly learning email on/off from the account page. */
    public function villageWeekly(Request $request): RedirectResponse
    {
        $on = $request->boolean('on');
        $request->user()->forceFill(['village_weekly' => $on])->save();
        ActivityLog::record('village_weekly', $on ? 'on' : 'off');

        return back()->with('status', $on ? 'رح يوصلكم ملخّص «قريتي» كل أسبوع لعب فيه طفلكم.' : 'أوقفنا ملخّص «قريتي» الأسبوعي. بتقدروا ترجّعوه من هون وقت ما بدكم.');
    }

    /** The signed link in the weekly email: GET asks once, POST turns it off. No sign-in needed. */
    public function villageWeeklyOff(Request $request, \App\Models\User $user): \Illuminate\View\View
    {
        $done = $request->isMethod('post');
        if ($done && $user->village_weekly) {
            $user->forceFill(['village_weekly' => false])->save();
            ActivityLog::record('village_weekly', 'off (email link)', null, $user);
        }

        return view('account.village-weekly-off', ['done' => $done || ! $user->village_weekly,
            'action' => \Illuminate\Support\Facades\URL::signedRoute('village.weekly.off.store', ['user' => $user->id])]);
    }

    /** Free-month promo: one tap activates every subject of the child's grade, recorded as normal active rows (gateway free_promo, price 0). */
    public function freeMonth(Request $request): RedirectResponse
    {
        if (Setting::freeNow()) {
            return redirect()->route('account.home');
        }
        $ends = Setting::freeMonthEnds();
        $user = $request->user();
        $student = $user->students()->findOrFail((int) $request->validate(['student_id' => ['required', 'integer']])['student_id']);
        $back = fn () => redirect()->route('account.subscribe', ['student' => $student->id]);
        if (! $ends) {
            return $back()->withErrors(['plan' => 'انتهى عرض الشهر المجاني. يمكنك الاشتراك في صف طفلك من هذه الصفحة.']);
        }
        $this->activateFree($user, $student, $ends);

        return $back()->with('status', 'فُعّلت جميع مواد '.Ar::grade($student->grade).' لـ'.$student->name.' مجانًا حتى '.Ar::date($ends, false).'. بالتوفيق!');
    }

    /** Activates every subject of the child's grade until the free-month end (used by the button and by one-step signup). Returns rows created. */
    public function activateFree($user, Student $student, $ends): int
    {
        $pack = Setting::gradePlans(true)[Setting::gradePlanCode((int) $student->grade)] ?? null;
        if (! $pack) {
            return 0;
        }
        $taken = $this->taken($user, $student);
        $code = $pack['code'];
        $cur = $user->subscriptions()->where('status', 'active')->where('ends_at', '>', now())
            ->where(fn ($q) => $q->where('plan', $code)->orWhere(fn ($q) => $q->where('scope', 'grade')->where('plan', 'like', 'g'.$student->grade.'%')))
            ->max('ends_at');
        if (($taken[$code] ?? null) === 'active' && $cur && \Illuminate\Support\Carbon::parse($cur)->gte($ends->copy()->subMinute())) {
            return 0;
        }
        $n = 0;
        \Illuminate\Support\Facades\DB::transaction(function () use ($pack, $user, $student, $ends, &$n) {
            $sub = new Subscription(['code' => 'FREE-'.random_int(100000, 999999), 'plan' => $pack['code'], 'plan_name' => Setting::gradePlanLabel($pack), 'price' => 0,
                'currency' => Setting::get('currency'), 'days' => max(1, (int) ceil(now()->diffInDays($ends))), 'scope' => 'grade', 'gateway' => 'free_promo', 'status' => 'active', 'note' => 'عرض الشهر المجاني']);
            $sub->student_id = $student->id;
            $sub->batch = 'FREE-'.strtoupper(Str::random(6));
            $sub->forceFill(['starts_at' => now(), 'ends_at' => $ends]);
            $user->subscriptions()->save($sub);
            $n = 1;
        });
        if ($n) {
            ActivityLog::record('subscription.free', $code, $student->name.' — '.Ar::grade($student->grade));
            \App\Support\Funnel::log('paid', ['student_id' => $student->id, 'count' => 1, 'meta' => ['gateway' => 'free_promo', 'price' => 0, 'ref' => $code, 'plan' => $code]]);
        }

        return $n;
    }

    public function requestSubscription(Request $request): RedirectResponse
    {
        if (Setting::freeNow()) {
            return redirect()->route('account.home'); // payments are off: no new requests
        }
        \App\Models\Subscription::sweep();
        $packs = Setting::gradePlans(true);
        $data = $request->validate([
            'plan' => ['required', Rule::in(array_keys($packs))],
            'student_id' => ['nullable', 'integer'],
        ], ['plan.required' => 'اختر صف طفلك.', 'plan.in' => 'اختر صفًا من القائمة.']);
        $user = $request->user();
        $student = ! empty($data['student_id']) ? $user->students()->findOrFail($data['student_id']) : null;
        if (! $student && $user->students()->exists()) {
            return back()->withErrors(['plan' => 'اختر طفلك أولًا، ثم اشترك في صفه.']);
        }
        $pack = $packs[$data['plan']];
        if ($student && (int) $pack['grade'] !== (int) $student->grade) {
            return back()->withErrors(['plan' => 'هذا الاشتراك ليس لصف '.$student->name.'. اختر '.Ar::grade($student->grade).'.'])->withInput();
        }
        $back = fn () => redirect()->route('account.subscribe', array_filter(['student' => $student?->id]));
        $taken = $this->taken($user, $student);
        $code = $pack['code'];
        if (($taken[$code] ?? null) === 'active') {
            return $back()->withErrors(['plan' => 'صف طفلك مفعّل من قبل، ولا حاجة لطلبه مرة أخرى.']);
        }
        $existing = $user->subscriptions()->where('status', 'pending')->where('plan', $code)
            ->where(fn ($q) => $student ? $q->where('student_id', $student->id) : $q->whereNull('student_id'))->first();
        $pending = $user->subscriptions()->where('status', 'pending')->count();
        $max = Setting::int('max_pending', 1, 50);
        if (! $existing && $pending + 1 > $max) {
            return $back()->withErrors(['plan' => 'لديك طلبات بانتظار الدفع. الحد الأقصى للطلبات المفتوحة '.Ar::num($max).'؛ أتمّ الدفع أو انتظر معالجة طلباتك السابقة.']);
        }
        $subs = [];
        if (! $existing) {
            $sub = new Subscription([
                'code' => strtoupper(Str::random(4)).'-'.random_int(1000, 9999), 'plan' => $pack['code'], 'plan_name' => Setting::gradePlanLabel($pack),
                'price' => $pack['price'], 'currency' => Setting::get('currency'), 'days' => $pack['days'],
                'scope' => 'grade', 'gateway' => 'whatsapp', 'status' => 'pending',
            ]);
            $sub->student_id = $student?->id;
            $user->subscriptions()->save($sub);
            $subs[] = $sub->setRelation('user', $user)->setRelation('student', $student);
            ActivityLog::record('subscription.request', $sub->code, $sub->code.' '.$sub->plan_name);
            \App\Support\Funnel::log('order_created', ['student_id' => $student?->id, 'count' => 1, 'meta' => ['plans' => $pack['code'], 'ref' => $sub->code]]);
        } else {
            $subs[] = $existing->setRelation('user', $user)->setRelation('student', $student);
            \App\Support\Funnel::log('order_repeat', ['student_id' => $student?->id, 'count' => 1, 'meta' => ['plans' => $code]]);
        }
        $url = (new WhatsAppGateway)->batchCheckoutUrl($subs);
        $list = collect($subs)->pluck('code')->join('، ');

        return $url ? redirect()->away($url) : $back()->with('status', 'تم استلام طلبك برمز '.$list.'. سنتواصل معك لإتمام الدفع، ونفعّل الصف فور التأكيد.');
    }

    /** Parent puts a child in a teacher's class with the class code. */
    public function joinClass(Request $request, Student $student): RedirectResponse
    {
        abort_unless($student->user_id === $request->user()->id, 404);
        $code = \App\Models\Classroom::normalizeCode((string) $request->input('code'));
        $c = $code !== '' ? \App\Models\Classroom::where('code', $code)->where('join_open', true)->first() : null;
        if (! $c) {
            return back()->withErrors(['code'.$student->id => 'رمز الصف غير صحيح أو أن الانضمام مغلق. تأكد من الرمز مع المعلّم.'])->withInput();
        }
        $c->students()->syncWithoutDetaching([$student->id => ['joined_at' => now()]]);
        \App\Models\ActivityLog::record('class.join', $student->name, $c->name);

        return back()->with('status', 'انضم '.$student->name.' إلى «'.$c->name.'». يستطيع معلّم الصف الآن رؤية تقدّمه.');
    }

    public function leaveClass(Request $request, Student $student, \App\Models\Classroom $classroom): RedirectResponse
    {
        abort_unless($student->user_id === $request->user()->id, 404);
        $classroom->students()->detach($student->id);
        \App\Models\ActivityLog::record('class.leave', $student->name, $classroom->name);

        return back()->with('status', 'غادر '.$student->name.' «'.$classroom->name.'»، ولم يعد معلّمه يرى تقدّمه.');
    }
}
