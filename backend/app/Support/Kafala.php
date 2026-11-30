<?php

namespace App\Support;

use App\Models\KafalaPledge;
use App\Models\Setting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * «بستان الكفلاء»: settings parsing, message cleaning, public (aggregate-only) data and the anti-spam form token.
 * Child protection: nothing here reads or returns any student data; impact is aggregate numbers from kafala_pledges only.
 */
class Kafala
{
    public const MESSAGE_MAX = 280;

    public const NAME_MAX = 60;

    public const PER_PAGE = 24;

    /** Minimum seconds between loading the form and submitting it (bots submit instantly). */
    public const MIN_SECONDS = 4;

    public const MAX_AGE = 172800;

    public const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    /** Countries offered in the form (ISO 3166-1 alpha-2 => Arabic name). XX = another country. */
    public const COUNTRIES = [
        'PS' => 'فلسطين', 'JO' => 'الأردن', 'EG' => 'مصر', 'SA' => 'السعودية', 'AE' => 'الإمارات', 'QA' => 'قطر', 'KW' => 'الكويت', 'BH' => 'البحرين',
        'OM' => 'عُمان', 'LB' => 'لبنان', 'SY' => 'سوريا', 'IQ' => 'العراق', 'YE' => 'اليمن', 'LY' => 'ليبيا', 'TN' => 'تونس', 'DZ' => 'الجزائر',
        'MA' => 'المغرب', 'SD' => 'السودان', 'MR' => 'موريتانيا', 'TR' => 'تركيا', 'MY' => 'ماليزيا', 'ID' => 'إندونيسيا', 'PK' => 'باكستان',
        'GB' => 'بريطانيا', 'IE' => 'أيرلندا', 'DE' => 'ألمانيا', 'FR' => 'فرنسا', 'NL' => 'هولندا', 'BE' => 'بلجيكا', 'SE' => 'السويد', 'NO' => 'النرويج',
        'DK' => 'الدنمارك', 'AT' => 'النمسا', 'CH' => 'سويسرا', 'IT' => 'إيطاليا', 'ES' => 'إسبانيا', 'US' => 'الولايات المتحدة', 'CA' => 'كندا',
        'BR' => 'البرازيل', 'CL' => 'تشيلي', 'AU' => 'أستراليا', 'NZ' => 'نيوزيلندا', 'ZA' => 'جنوب أفريقيا', 'XX' => 'بلد آخر',
    ];

    public static function enabled(): bool
    {
        return Setting::get('kafala_enabled') !== '0';
    }

    /** Kafala amounts are in US dollars (separate from the site's subscription currency). */
    public const CURRENCY = 'دولار';

    /** Currency for free-amount (platform) pledges: the first tier's currency, else dollars. */
    public static function currency(): string
    {
        $t = array_values(self::tiers());

        return $t ? $t[0]['currency'] : self::CURRENCY;
    }

    /** Tiers from settings, one per line: key|name|price|currency|seats|description. Invalid lines are skipped. */
    public static function tiers(): array
    {
        $out = [];
        foreach (preg_split('/\r?\n/', (string) Setting::get('kafala_tiers')) as $line) {
            $p = array_map('trim', explode('|', $line));
            if (count($p) < 6 || ! preg_match('/^[a-z][a-z0-9_-]{1,30}$/', $p[0]) || $p[1] === '' || ! ctype_digit($p[2]) || (int) $p[2] < 1 || ! ctype_digit($p[4])) {
                continue;
            }
            $out[$p[0]] = ['key' => $p[0], 'name' => $p[1], 'price' => (int) $p[2], 'currency' => $p[3] !== '' ? $p[3] : self::CURRENCY,
                'seats' => (int) $p[4], 'desc' => implode('|', array_slice($p, 5))];
        }

        return $out;
    }

    /** Lines «label|percent» → [{label, pct}] (bar chart «وين بتروح كفالتك»). */
    public static function breakdown(): array
    {
        $out = [];
        foreach (preg_split('/\r?\n/', (string) Setting::get('kafala_breakdown')) as $line) {
            $p = array_map('trim', explode('|', $line));
            if (count($p) >= 2 && $p[0] !== '' && is_numeric($p[1]) && (float) $p[1] > 0 && (float) $p[1] <= 100) {
                $out[] = ['label' => $p[0], 'pct' => round((float) $p[1], 1)];
            }
        }

        return $out;
    }

    /** Lines «question|answer». */
    public static function faq(): array
    {
        $out = [];
        foreach (preg_split('/\r?\n/', (string) Setting::get('kafala_faq')) as $line) {
            $p = explode('|', $line, 2);
            if (count($p) === 2 && trim($p[0]) !== '' && trim($p[1]) !== '') {
                $out[] = ['q' => trim($p[0]), 'a' => trim($p[1])];
            }
        }

        return $out;
    }

    /** Lines «title|free text|optional https link» (bank transfer, wallet, external payment page...). */
    public static function paymentMethods(): array
    {
        $out = [];
        foreach (preg_split('/\r?\n/', (string) Setting::get('kafala_payment_methods')) as $line) {
            $p = array_map('trim', explode('|', $line));
            if (count($p) < 2 || $p[0] === '' || $p[1] === '') {
                continue;
            }
            $link = isset($p[2]) && preg_match('#^https://[^\s<>"\']+$#i', $p[2]) ? $p[2] : null;
            $out[] = ['title' => $p[0], 'text' => $p[1], 'link' => $link];
        }

        return $out;
    }

    public static function whatsapp(): string
    {
        $n = preg_replace('/\D+/', '', Setting::get('kafala_whatsapp'));

        return $n !== '' ? $n : (preg_replace('/\D+/', '', Setting::get('whatsapp_number')) ?: '972592945557');
    }

    /**
     * Clean a public text before review: drop links, e-mails, social handles and phone numbers, collapse spaces, cut to $max.
     */
    public static function clean(?string $s, int $max = self::MESSAGE_MAX): string
    {
        $s = (string) $s;
        $s = preg_replace('/[\x{0000}-\x{0008}\x{000B}\x{000C}\x{000E}-\x{001F}\x{007F}\x{200B}\x{2060}\x{FEFF}]/u', '', $s) ?? '';
        $s = preg_replace('/[\p{L}\p{N}._%+\-]+\s*(?:@|＠)\s*[\p{L}\p{N}\-]+(?:\s*\.\s*[\p{L}\p{N}\-]+)+/u', ' ', $s) ?? ''; // e-mails
        $s = preg_replace('#(?:https?|ftp)\s*:\s*/\s*/\S*|\bwww\s*\.\S+#iu', ' ', $s) ?? ''; // links with a scheme or www.
        $s = preg_replace('#\b[a-z0-9][a-z0-9\-]*(?:\.[a-z0-9\-]+)*\.(?:com|net|org|info|biz|io|co|me|ly|gl|app|dev|site|online|store|shop|xyz|link|page|live|top|club|edu|gov|tv|cc|to|ws|ps|jo|eg|sa|ae|qa|kw|bh|om|lb|tr|uk|de|fr|nl|us|ca|au|ru|tk|ml|ga|cf|gq)\b(?:/\S*)?#iu', ' ', $s) ?? ''; // bare domains (bit.ly/x, site.com)
        $s = preg_replace('/(?<![\p{L}\p{N}])[@＠][\p{L}\p{N}_.]{2,}/u', ' ', $s) ?? ''; // @handles
        $s = preg_replace('/[+＋]?(?:[0-9٠-٩۰-۹][\s\-.()\/]*){7,}/u', ' ', $s) ?? ''; // phone numbers (7+ digits, any digit script)
        $s = trim(preg_replace('/[ \t\x{00A0}]+/u', ' ', preg_replace('/\s*\R\s*/u', "\n", $s) ?? '') ?? '');
        $s = preg_replace("/\n{3,}/", "\n\n", $s) ?? '';

        return trim(mb_substr($s, 0, $max));
    }

    public static function newCode(): string
    {
        for ($i = 0; $i < 20; $i++) {
            $c = 'K-';
            for ($j = 0; $j < 4; $j++) {
                $c .= self::CODE_ALPHABET[random_int(0, strlen(self::CODE_ALPHABET) - 1)];
            }
            if (! KafalaPledge::where('code', $c)->exists()) {
                return $c;
            }
        }

        return 'K-'.strtoupper(Str::random(6));
    }

    /** Signed «form loaded at» stamp. The form must be sent at least MIN_SECONDS later (and within MAX_AGE). */
    public static function formToken(?int $at = null): string
    {
        $at ??= time();

        return $at.'.'.substr(hash_hmac('sha256', 'kafala|'.$at, (string) config('app.key')), 0, 24);
    }

    /** null = ok; otherwise 'fast' | 'bad'. */
    public static function checkToken(?string $t): ?string
    {
        if (! is_string($t) || ! preg_match('/^(\d{9,11})\.([a-f0-9]{24})$/', $t, $m) || ! hash_equals(substr(hash_hmac('sha256', 'kafala|'.$m[1], (string) config('app.key')), 0, 24), $m[2])) {
            return 'bad';
        }
        $age = time() - (int) $m[1];
        if ($age < self::MIN_SECONDS) {
            return 'fast';
        }

        return $age > self::MAX_AGE ? 'bad' : null;
    }

    /** Public cache generation: bumped on every admin change so the wall updates at once. */
    public static function bump(): void
    {
        Cache::forever('kafala_ver', (int) Cache::get('kafala_ver', 1) + 1);
    }

    /** Aggregate impact only (no student data): trees = confirmed pledges; children = seats of confirmed student pledges. */
    public static function counts(): array
    {
        $c = KafalaPledge::where('status', 'confirmed');

        return [
            'trees' => (clone $c)->count(),
            'children' => (int) (clone $c)->where('type', 'student')->sum('seats'),
            'children_active' => (int) (clone $c)->where('type', 'student')->where('confirmed_at', '>=', now()->subDays(30))->sum('seats'),
        ];
    }

    /** One public tree. A message shows only when approved AND the sponsor consented; never any contact data. */
    public static function tree(KafalaPledge $p): array
    {
        $consent = (bool) $p->consent_public;
        $ded = in_array($p->dedication_type, ['memory', 'gift'], true) && $consent && trim((string) $p->dedication_name) !== '' ? $p->dedication_type : 'none';

        return [
            'k' => substr(hash_hmac('sha256', 'tree|'.$p->id, (string) config('app.key')), 0, 10),
            'name' => $p->publicName(),
            'anon' => $p->publicName() === 'فاعل خير',
            'country' => $consent && $p->country && isset(self::COUNTRIES[$p->country]) && $p->country !== 'XX' ? $p->country : null,
            'type' => $p->type,
            'tier' => $p->type === 'student' ? $p->tier : null,
            'ded' => $ded,
            'ded_name' => $ded !== 'none' ? (string) $p->dedication_name : null,
            'msg' => $consent && $p->message_status === 'approved' && trim((string) $p->message) !== '' ? (string) $p->message : null,
            'at' => $p->confirmed_at?->copy()->setTimezone(config('app.display_timezone', 'Asia/Gaza'))->format('Y-m'),
        ];
    }

    /** Body of GET /api/public/kafala (cached one minute, per page). */
    public static function publicData(int $page = 1): array
    {
        $page = max(1, min(500, $page));
        $key = 'kafala_public_'.(int) Cache::get('kafala_ver', 1).'_'.$page;

        return Cache::remember($key, 60, function () use ($page) {
            $q = KafalaPledge::where('status', 'confirmed')->orderByDesc('confirmed_at')->orderByDesc('id');
            $total = (clone $q)->count();
            $rows = $q->skip(($page - 1) * self::PER_PAGE)->take(self::PER_PAGE)->get();

            return [
                'enabled' => self::enabled(),
                'counts' => self::counts(),
                'tiers' => array_values(self::tiers()),
                'currency' => self::currency(),
                'trees' => $rows->map(fn ($p) => self::tree($p))->all(),
                'page' => $page, 'per_page' => self::PER_PAGE, 'total' => $total, 'has_more' => $page * self::PER_PAGE < $total,
                'breakdown' => self::breakdown(), 'faq' => self::faq(), 'payment_methods' => self::paymentMethods(),
                'whatsapp' => self::whatsapp(), 'countries' => self::COUNTRIES,
            ];
        });
    }

    /** Ready WhatsApp text for the «last step» page: reference code and amount only. */
    public static function waText(KafalaPledge $p, ?array $tier = null): string
    {
        $what = $p->type === 'student' ? 'كفالة اشتراك'.($tier ? ' («'.$tier['name'].'»)' : '') : 'دعم المنصة';

        return "السلام عليكم، أرغب في إتمام {$what} في بستان التعلّم 🌿\nالرمز: {$p->code}\nالمبلغ: {$p->amount} {$p->currency}";
    }

    public static function monthStart(): Carbon
    {
        return now()->setTimezone(config('app.display_timezone', 'Asia/Gaza'))->startOfMonth()->utc();
    }
}
