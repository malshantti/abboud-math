<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\KafalaPledge;
use App\Models\Setting;
use App\Models\Student;
use App\Models\Subscription;
use App\Support\Access;
use App\Support\Ar;
use App\Support\Kafala;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** «الكفالات» in the management panel (admins only): confirm or reject payments, review messages, allocate seats, export, monthly numbers. */
class KafalaAdminController extends Controller
{
    public const FILTERS = ['pending' => 'بانتظار الدفع', 'messages' => 'رسائل للمراجعة', 'confirmed' => 'مؤكّدة', 'rejected' => 'مرفوضة', 'all' => 'الكل'];

    public function index(Request $request): View
    {
        $f = array_key_exists($request->query('status'), self::FILTERS) ? $request->query('status') : 'pending';
        $q = KafalaPledge::query()->with(['student', 'subscription'])->orderByDesc('id');
        match ($f) {
            'messages' => $q->where('status', 'confirmed')->where('message_status', 'pending')->whereNotNull('message'),
            'all' => null,
            default => $q->where('status', $f),
        };
        if ($s = trim((string) $request->query('q'))) {
            $q->where(fn ($w) => $w->where('code', 'like', '%'.$s.'%')->orWhere('display_name', 'like', '%'.$s.'%')->orWhere('contact_phone', 'like', '%'.$s.'%')->orWhere('contact_email', 'like', '%'.$s.'%'));
        }

        return view('manage.kafala', [
            'pledges' => $q->paginate(30)->withQueryString(), 'f' => $f, 'filters' => self::FILTERS, 'stats' => self::stats(),
            'tiers' => Kafala::tiers(), 'countries' => Kafala::COUNTRIES, 'enabled' => Kafala::enabled(), 'candidates' => self::allocationCandidates(),
        ]);
    }

    /** Monthly confirmed total (per currency), sponsors, seats. */
    public static function stats(): array
    {
        $month = KafalaPledge::where('status', 'confirmed')->where('confirmed_at', '>=', Kafala::monthStart());
        $sum = (clone $month)->selectRaw('currency, SUM(amount) as total, COUNT(*) as n')->groupBy('currency')->get()->map(fn ($r) => ['currency' => $r->currency, 'total' => (int) $r->total, 'n' => (int) $r->n])->all();
        $confirmed = KafalaPledge::where('status', 'confirmed');
        $sponsors = (clone $confirmed)->get(['contact_phone', 'contact_email'])->map(fn ($p) => $p->contact_phone ?: strtolower((string) $p->contact_email))->filter()->unique()->count();
        $unallocated = (int) KafalaPledge::where('status', 'confirmed')->where('type', 'student')->get(['seats', 'allocated_seats'])
            ->sum(fn ($p) => max(0, (int) $p->seats - (int) $p->allocated_seats));

        return [
            'month' => $sum, 'month_count' => (clone $month)->count(), 'month_seats' => (int) (clone $month)->sum('seats'),
            'sponsors' => $sponsors, 'trees' => (clone $confirmed)->count(), 'seats' => (int) (clone $confirmed)->sum('seats'),
            'pending' => KafalaPledge::where('status', 'pending')->count(),
            'messages' => KafalaPledge::where('status', 'confirmed')->where('message_status', 'pending')->whereNotNull('message')->count(),
            'unallocated_seats' => $unallocated,
        ];
    }

    /**
     * Is the student's whole grade already paid for? Uses the repo's own entitlement check
     * (Access::paidSubjects: active subscriptions, grace days included). A grade pack covers
     * every subject of the grade; a legacy single-subject row covers only that subject, so a
     * child with only one subject paid is NOT «covered» and may still receive a seat.
     */
    private static function gradeCovered(Student $student, array &$paidByUser = []): bool
    {
        if (! $student->grade || ! $student->user) {
            return false;
        }
        $paidByUser[$student->user_id] ??= Access::paidSubjects($student->user);
        $subjects = array_keys(Setting::subjectsOfGrade((int) $student->grade));

        return $subjects !== [] && empty(array_diff($subjects, $paidByUser[$student->user_id]));
    }

    /** Students who can still receive a seat: a known grade, an active grade pack, not archived, grade not fully paid yet. Oldest first, at most 200. */
    public static function allocationCandidates(): array
    {
        $packs = Setting::gradePlans(true);
        $paidByUser = [];
        $out = [];
        foreach (Student::with('user')->whereNotNull('grade')->whereNull('archived_at')->orderBy('id')->take(500)->get() as $s) {
            if (! $s->user || ! isset($packs[Setting::gradePlanCode((int) $s->grade)]) || self::gradeCovered($s, $paidByUser)) {
                continue;
            }
            $out[] = $s;
            if (count($out) >= 200) {
                break;
            }
        }

        return $out;
    }

    public function confirm(KafalaPledge $pledge): RedirectResponse
    {
        if ($pledge->status !== 'confirmed') {
            $pledge->forceFill(['status' => 'confirmed', 'confirmed_at' => now(), 'cert_token' => $pledge->cert_token ?: Str::random(32)])->save();
            ActivityLog::record('kafala.confirm', $pledge->code, $pledge->amount.' '.$pledge->currency);
            Kafala::bump();
        }

        return back()->with('status', 'أُكّدت الكفالة '.$pledge->code.' وظهرت شجرتها في حائط البستان.');
    }

    public function reject(KafalaPledge $pledge): RedirectResponse
    {
        // A pledge whose seats already became children's subscriptions cannot be silently rejected:
        // the subscriptions would stay active with no paid pledge behind them.
        if ((int) $pledge->allocated_seats > 0) {
            return back()->withErrors(['kafala' => 'خُصّص من الكفالة '.$pledge->code.' مقعد أو أكثر، فلا يمكن رفضها الآن. أوقف اشتراكات الكفالة المرتبطة بها أولًا (ملاحظتها «كفالة '.$pledge->code.'»).']);
        }
        $was = $pledge->status;
        $pledge->forceFill(['status' => 'rejected'])->save();
        ActivityLog::record('kafala.reject', $pledge->code);
        if ($was === 'confirmed') {
            Kafala::bump();
        }

        return back()->with('status', 'رُفضت الكفالة '.$pledge->code.'. السجل محفوظ ولم يُحذف.');
    }

    /**
     * Allocate one seat of a confirmed student-type pledge to a child: creates an active
     * 30-day grade-pack Subscription (gateway «kafala», price 0) for the child's grade and
     * links the pledge to it. One grade pack covers every sibling in the same grade on the
     * same account, so a second seat for that account/grade is refused while it runs.
     * starts_at/ends_at are not mass-assignable (see Subscription::$fillable), so they are
     * set with forceFill exactly like HomeController::activateFree does.
     */
    public function allocate(Request $request, KafalaPledge $pledge): RedirectResponse
    {
        $data = $request->validate([
            'student_id' => ['required', 'integer', 'exists:students,id'],
        ], [
            'student_id.required' => 'اختر الطفل الذي سيُخصَّص له المقعد.',
            'student_id.integer' => 'اختر الطفل من القائمة.',
            'student_id.exists' => 'الطفل المختار غير موجود.',
        ]);
        $student = Student::with('user')->findOrFail($data['student_id']);

        if ($pledge->type !== 'student') {
            return back()->withErrors(['student_id' => 'هذه الكفالة لدعم المنصة وليس لها مقاعد تُخصَّص.']);
        }
        if ($pledge->status !== 'confirmed') {
            return back()->withErrors(['student_id' => 'الكفالة ليست مؤكّدة بعد — خصّص المقاعد بعد تأكيد وصول الدفع.']);
        }
        if ($pledge->unallocatedSeats() <= 0) {
            return back()->withErrors(['student_id' => 'اكتمل تخصيص مقاعد هذه الكفالة ('.$pledge->code.').']);
        }
        if ($student->archived_at) {
            return back()->withErrors(['student_id' => 'هذا الطالب مؤرشف، فلا يمكن تخصيص مقعد له.']);
        }
        if (! $student->grade) {
            return back()->withErrors(['student_id' => 'سجّل صف '.$student->name.' أولًا قبل التخصيص.']);
        }
        if (! $student->user) {
            return back()->withErrors(['student_id' => 'حساب أهل '.$student->name.' غير موجود.']);
        }
        $pack = Setting::gradePlans(true)[Setting::gradePlanCode((int) $student->grade)] ?? null;
        if (! $pack) {
            return back()->withErrors(['student_id' => 'لا توجد باقة مفعّلة لـ'.Ar::grade((int) $student->grade).' حاليًا.']);
        }
        if (self::gradeCovered($student)) {
            return back()->withErrors(['student_id' => 'صف '.$student->name.' مفعّل من قبل، فلا حاجة لتخصيص مقعد له.']);
        }

        $sub = null;
        try {
            DB::transaction(function () use ($pledge, $student, $pack, &$sub) {
                $locked = KafalaPledge::whereKey($pledge->id)->lockForUpdate()->firstOrFail();
                if ($locked->unallocatedSeats() <= 0) {
                    throw new \RuntimeException('اكتمل تخصيص مقاعد هذه الكفالة ('.$pledge->code.').');
                }
                $sub = new Subscription([
                    'code' => strtoupper(Str::random(4)).'-'.random_int(1000, 9999), 'plan' => $pack['code'], 'plan_name' => Setting::gradePlanLabel($pack),
                    'price' => 0, 'currency' => Setting::get('currency'), 'days' => 30, 'scope' => 'grade', 'gateway' => 'kafala', 'status' => 'active',
                    'note' => 'كفالة '.$pledge->code,
                ]);
                $sub->student_id = $student->id;
                $sub->forceFill(['starts_at' => now(), 'ends_at' => now()->addDays(30)]);
                $student->user->subscriptions()->save($sub);
                $locked->update([
                    'student_id' => $student->id, 'user_id' => $student->user_id, 'subscription_id' => $sub->id,
                    'allocated_at' => $locked->allocated_at ?? now(), 'allocated_seats' => (int) $locked->allocated_seats + 1,
                ]);
                ActivityLog::record('kafala.allocate', $pledge->code, $student->name.' — '.$sub->code);
            });
        } catch (\RuntimeException $e) {
            return back()->withErrors(['student_id' => $e->getMessage()]);
        }

        return back()->with('status', 'خُصّص مقعد من الكفالة '.$pledge->code.' لـ'.$student->name.' حتى '.Ar::date($sub->ends_at, false).' (رمز الاشتراك '.$sub->code.').');
    }

    public function message(Request $request, KafalaPledge $pledge): RedirectResponse
    {
        $d = $request->validate(['action' => ['required', Rule::in(['approve', 'hide', 'save'])], 'message' => ['nullable', 'string', 'max:600']],
            ['action.in' => 'إجراء غير صالح.', 'message.max' => 'الرسالة أطول من المسموح.']);
        if ($request->exists('message')) {
            $m = Kafala::clean($d['message'] ?? null);
            $pledge->message = $m !== '' ? $m : null;
        }
        if ($d['action'] !== 'save') {
            $pledge->message_status = $d['action'] === 'approve' ? 'approved' : 'hidden';
        }
        $pledge->save();
        ActivityLog::record('kafala.message', $pledge->code, $pledge->message_status);
        Kafala::bump();

        return back()->with('status', match ($d['action']) { 'approve' => 'اعتُمدت الرسالة وستظهر في حائط البستان.', 'hide' => 'أُخفيت الرسالة من حائط البستان.', default => 'حُفظ نص الرسالة.' });
    }

    public function export(): StreamedResponse
    {
        ActivityLog::record('export', 'kafala');
        $headers = ['Content-Type' => 'text/csv; charset=UTF-8', 'Content-Disposition' => 'attachment; filename="bustan-kafala-'.now()->format('Ymd-His').'.csv"'];

        return response()->stream(function () {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            $row = fn (array $r) => \App\Support\CsvSafe::put($out, $r);
            $row(['الرمز', 'النوع', 'المستوى', 'المبلغ', 'العملة', 'المقاعد', 'الاسم المعروض', 'فاعل خير', 'البلد', 'واتساب', 'البريد', 'الإهداء', 'اسم الإهداء', 'الرسالة', 'موافقة العرض', 'حالة الرسالة', 'الحالة', 'تاريخ التأكيد', 'تاريخ الطلب', 'المقاعد المخصصة', 'المقاعد غير المخصصة', 'الطالب المكفول', 'رمز الاشتراك']);
            KafalaPledge::with(['student', 'subscription'])->orderBy('id')->chunk(500, fn ($c) => $c->each(fn ($p) => $row([
                $p->code, KafalaPledge::TYPES[$p->type] ?? $p->type, $p->tier, $p->amount, $p->currency, $p->seats, $p->display_name, $p->anonymous ? 'نعم' : 'لا',
                Kafala::COUNTRIES[$p->country] ?? $p->country, $p->contact_phone, $p->contact_email, KafalaPledge::DEDICATIONS[$p->dedication_type] ?? '', $p->dedication_name,
                $p->message, $p->consent_public ? 'نعم' : 'لا', KafalaPledge::MESSAGE_STATUS[$p->message_status] ?? $p->message_status, $p->statusLabel(), $p->confirmed_at, $p->created_at,
                $p->allocated_seats, $p->unallocatedSeats(), $p->student?->name, $p->subscription?->code,
            ])));
            fclose($out);
        }, 200, $headers);
    }
}
