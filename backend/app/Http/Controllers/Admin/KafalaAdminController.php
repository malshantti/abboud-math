<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\KafalaPledge;
use App\Support\Kafala;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** «الكفالات» in the management panel (admins only): confirm or reject payments, review messages, export, monthly numbers. */
class KafalaAdminController extends Controller
{
    public const FILTERS = ['pending' => 'بانتظار الدفع', 'messages' => 'رسائل للمراجعة', 'confirmed' => 'مؤكّدة', 'rejected' => 'مرفوضة', 'all' => 'الكل'];

    public function index(Request $request): View
    {
        $f = array_key_exists($request->query('status'), self::FILTERS) ? $request->query('status') : 'pending';
        $q = KafalaPledge::query()->orderByDesc('id');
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
            'tiers' => Kafala::tiers(), 'countries' => Kafala::COUNTRIES, 'enabled' => Kafala::enabled(),
        ]);
    }

    /** Monthly confirmed total (per currency), sponsors, seats. */
    public static function stats(): array
    {
        $month = KafalaPledge::where('status', 'confirmed')->where('confirmed_at', '>=', Kafala::monthStart());
        $sum = (clone $month)->selectRaw('currency, SUM(amount) as total, COUNT(*) as n')->groupBy('currency')->get()->map(fn ($r) => ['currency' => $r->currency, 'total' => (int) $r->total, 'n' => (int) $r->n])->all();
        $confirmed = KafalaPledge::where('status', 'confirmed');
        $sponsors = (clone $confirmed)->get(['contact_phone', 'contact_email'])->map(fn ($p) => $p->contact_phone ?: strtolower((string) $p->contact_email))->filter()->unique()->count();

        return [
            'month' => $sum, 'month_count' => (clone $month)->count(), 'month_seats' => (int) (clone $month)->sum('seats'),
            'sponsors' => $sponsors, 'trees' => (clone $confirmed)->count(), 'seats' => (int) (clone $confirmed)->sum('seats'),
            'pending' => KafalaPledge::where('status', 'pending')->count(),
            'messages' => KafalaPledge::where('status', 'confirmed')->where('message_status', 'pending')->whereNotNull('message')->count(),
        ];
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
        $was = $pledge->status;
        $pledge->forceFill(['status' => 'rejected'])->save();
        ActivityLog::record('kafala.reject', $pledge->code);
        if ($was === 'confirmed') {
            Kafala::bump();
        }

        return back()->with('status', 'رُفضت الكفالة '.$pledge->code.'. السجل محفوظ ولم يُحذف.');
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
            $row(['الرمز', 'النوع', 'المستوى', 'المبلغ', 'العملة', 'المقاعد', 'الاسم المعروض', 'فاعل خير', 'البلد', 'واتساب', 'البريد', 'الإهداء', 'اسم الإهداء', 'الرسالة', 'موافقة العرض', 'حالة الرسالة', 'الحالة', 'تاريخ التأكيد', 'تاريخ الطلب']);
            KafalaPledge::orderBy('id')->chunk(500, fn ($c) => $c->each(fn ($p) => $row([
                $p->code, KafalaPledge::TYPES[$p->type] ?? $p->type, $p->tier, $p->amount, $p->currency, $p->seats, $p->display_name, $p->anonymous ? 'نعم' : 'لا',
                Kafala::COUNTRIES[$p->country] ?? $p->country, $p->contact_phone, $p->contact_email, KafalaPledge::DEDICATIONS[$p->dedication_type] ?? '', $p->dedication_name,
                $p->message, $p->consent_public ? 'نعم' : 'لا', KafalaPledge::MESSAGE_STATUS[$p->message_status] ?? $p->message_status, $p->statusLabel(), $p->confirmed_at, $p->created_at,
            ])));
            fclose($out);
        }, 200, $headers);
    }
}
