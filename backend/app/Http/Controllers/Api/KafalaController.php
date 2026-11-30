<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KafalaPledge;
use App\Support\Kafala;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

/**
 * Public «بستان الكفلاء» API for the static page /kafala/ (same origin: /admin-api/api/...).
 * Read endpoints never return contact data or any student information.
 */
class KafalaController extends Controller
{
    /** GET /api/public/kafala — counters, tiers, latest confirmed trees (paged), settings texts. Public cache: one minute. */
    public function index(Request $request): JsonResponse
    {
        $data = Kafala::publicData((int) $request->query('page', 1));
        $data['form_token'] = Kafala::formToken();

        return response()->json($data, 200, [], JSON_UNESCAPED_UNICODE)
            ->header('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=30');
    }

    /** POST /api/kafala — a pending pledge. No account; honeypot + signed timing token + rate limit (route). */
    public function store(Request $request): JsonResponse
    {
        if (! Kafala::enabled()) {
            return response()->json(['message' => 'استقبال الكفالات متوقف مؤقتًا.'], 403);
        }
        // Honeypot: a hidden «website» field people never see. Bots fill it.
        if (trim((string) $request->input('website', '')) !== '') {
            return response()->json(['message' => 'تعذّر إرسال النموذج. حدّث الصفحة وحاول مرة أخرى.'], 422);
        }
        $tok = Kafala::checkToken($request->input('ft'));
        if ($tok === 'fast') {
            return response()->json(['message' => 'تمهّل قليلًا، ثم أعد الإرسال.'], 422);
        }
        if ($tok !== null) {
            return response()->json(['message' => 'انتهت صلاحية الصفحة. حدّثها وحاول مرة أخرى.'], 422);
        }
        $tiers = Kafala::tiers();
        $ascii = fn ($x) => is_string($x) ? strtr(trim($x), ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']) : $x;
        $in = $request->only(['type', 'tier', 'amount', 'display_name', 'anonymous', 'country', 'contact_phone', 'contact_email', 'dedication_type', 'dedication_name', 'message', 'consent_public']);
        $in['amount'] = $ascii($in['amount'] ?? null);
        $in['contact_phone'] = isset($in['contact_phone']) ? preg_replace('/[\s\-().]/', '', (string) $ascii($in['contact_phone'])) : null;
        $in['contact_email'] = isset($in['contact_email']) ? strtolower(trim((string) $in['contact_email'])) : null;
        foreach (['contact_phone', 'contact_email', 'display_name', 'dedication_name', 'message', 'tier', 'amount'] as $k) {
            if (isset($in[$k]) && $in[$k] === '') {
                $in[$k] = null;
            }
        }
        $v = Validator::make($in, [
            'type' => ['required', Rule::in(['student', 'platform'])],
            'tier' => ['nullable', 'required_if:type,student', Rule::in(array_keys($tiers))],
            'amount' => ['nullable', 'required_if:type,platform', 'integer', 'min:1', 'max:100000'],
            'display_name' => ['nullable', 'string', 'max:'.Kafala::NAME_MAX],
            'anonymous' => ['nullable', 'boolean'],
            'country' => ['nullable', Rule::in(array_keys(Kafala::COUNTRIES))],
            'contact_phone' => ['nullable', 'required_without:contact_email', 'regex:/^\+?[0-9]{8,16}$/'],
            'contact_email' => ['nullable', 'required_without:contact_phone', 'email', 'max:190'],
            'dedication_type' => ['nullable', Rule::in(['none', 'memory', 'gift'])],
            'dedication_name' => ['nullable', 'string', 'max:'.Kafala::NAME_MAX],
            'message' => ['nullable', 'string', 'max:'.Kafala::MESSAGE_MAX],
            'consent_public' => ['nullable', 'boolean'],
        ], [
            'type.required' => 'اختر نوع الكفالة.', 'tier.required_if' => 'اختر مستوى الكفالة.', 'tier.in' => 'اختر مستوى كفالة صحيحًا.',
            'amount.required_if' => 'اكتب المبلغ الذي تودّ تقديمه.', 'amount.integer' => 'اكتب المبلغ بالأرقام فقط.', 'amount.min' => 'اكتب مبلغًا صحيحًا.', 'amount.max' => 'المبلغ أكبر من المسموح في النموذج؛ راسلنا عبر واتساب.',
            'contact_phone.required_without' => 'اكتب رقم واتساب أو بريدًا إلكترونيًا للتواصل.', 'contact_email.required_without' => 'اكتب رقم واتساب أو بريدًا إلكترونيًا للتواصل.',
            'contact_phone.regex' => 'اكتب رقم واتساب بالصيغة الدولية، مثل 970599000000.', 'contact_email.email' => 'اكتب بريدًا إلكترونيًا صحيحًا.',
            'message.max' => 'الرسالة أطول من ٢٨٠ حرفًا.', 'display_name.max' => 'الاسم أطول من المسموح.', 'dedication_name.max' => 'اسم الإهداء أطول من المسموح.',
            'country.in' => 'اختر البلد من القائمة.',
        ]);
        $v->after(function ($v) use ($in) {
            if (in_array($in['dedication_type'] ?? 'none', ['memory', 'gift'], true) && trim((string) ($in['dedication_name'] ?? '')) === '') {
                $v->errors()->add('dedication_name', 'اكتب اسم من تُهدى إليه الكفالة.');
            }
        });
        if ($v->fails()) {
            return response()->json(['message' => $v->errors()->first(), 'errors' => $v->errors()], 422);
        }
        $d = $v->validated();
        $student = $d['type'] === 'student';
        $tier = $student ? $tiers[$d['tier']] : null;
        $ded = $d['dedication_type'] ?? 'none';
        $name = Kafala::clean($d['display_name'] ?? null, Kafala::NAME_MAX);
        $anon = filter_var($d['anonymous'] ?? false, FILTER_VALIDATE_BOOL) || $name === '';
        $msg = Kafala::clean($d['message'] ?? null);

        $p = KafalaPledge::create([
            'code' => Kafala::newCode(), 'type' => $d['type'], 'tier' => $tier['key'] ?? null,
            'amount' => $student ? $tier['price'] : (int) $d['amount'],
            'currency' => $student ? $tier['currency'] : \App\Models\Setting::get('currency'),
            'display_name' => $name !== '' ? $name : null, 'anonymous' => $anon, 'country' => $d['country'] ?? null,
            'contact_phone' => $d['contact_phone'] ?? null, 'contact_email' => $d['contact_email'] ?? null,
            'dedication_type' => $ded, 'dedication_name' => $ded !== 'none' ? Kafala::clean($d['dedication_name'] ?? null, Kafala::NAME_MAX) : null,
            'message' => $msg !== '' ? $msg : null, 'consent_public' => filter_var($d['consent_public'] ?? false, FILTER_VALIDATE_BOOL),
            'status' => 'pending', 'message_status' => 'pending', 'seats' => $student ? $tier['seats'] : 0,
        ]);

        return response()->json([
            'code' => $p->code, 'type' => $p->type, 'amount' => $p->amount, 'currency' => $p->currency, 'tier' => $tier ? ['key' => $tier['key'], 'name' => $tier['name'], 'seats' => $tier['seats']] : null,
            'payment_methods' => Kafala::paymentMethods(), 'whatsapp' => Kafala::whatsapp(), 'wa_text' => Kafala::waText($p, $tier),
        ], 201, [], JSON_UNESCAPED_UNICODE);
    }

    /** GET /api/public/kafala/certificate/{token} — only for a confirmed pledge; the private link is shared by the admin. */
    public function certificate(string $token): JsonResponse
    {
        $p = KafalaPledge::where('cert_token', $token)->where('status', 'confirmed')->first();
        abort_unless($p, 404);
        $tier = Kafala::tiers()[$p->tier] ?? null;

        return response()->json([
            'code' => $p->code, 'name' => $p->anonymous || trim((string) $p->display_name) === '' ? 'فاعل خير' : (string) $p->display_name,
            'type' => $p->type, 'tier' => $tier['name'] ?? null, 'seats' => $p->type === 'student' ? $p->seats : 0,
            'dedication_type' => $p->dedication_type, 'dedication_name' => $p->dedication_type !== 'none' ? $p->dedication_name : null,
            'date' => $p->confirmed_at?->copy()->setTimezone(config('app.display_timezone', 'Asia/Gaza'))->format('Y-m-d'),
        ], 200, [], JSON_UNESCAPED_UNICODE)->header('Cache-Control', 'no-store, private')->header('X-Robots-Tag', 'noindex');
    }
}
