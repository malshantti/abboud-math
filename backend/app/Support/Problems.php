<?php

namespace App\Support;

use App\Models\ErrorEvent;
use App\Models\ErrorGroup;
use App\Models\ProblemReport;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** «البلاغات»: storing automatic errors, screenshots, the numbers on the admin pages, and deleting old rows. */
class Problems
{
    public const KEEP_DAYS = 90; // reports, their screenshots, and errors that stopped happening

    public const KEEP_EVENT_DAYS = 30;

    private const NEW_GROUPS_PER_DAY = 300;

    private const IMAGES_PER_DAY = 300;

    /** Three devices within the hour: the admin sees it first thing on the dashboard. */
    public const ALERT_DEVICES = 3;

    /** Emails about one page wait this long; and never more than this many in a day, whatever is sent to the public address. */
    private const ALERT_EVERY_HOURS = 6;

    private const ALERTS_PER_DAY = 5;

    /** Noise that no change on our side can fix. */
    private const IGNORE = '/^Script error\.?(\n|$)|ResizeObserver loop|(chrome|moz|safari-web)-extension:|Object Not Found Matching Id/i';

    private static bool $busy = false;

    public static function imageDir(): string
    {
        return storage_path('app/private/problem-images');
    }

    public static function imagePath(?string $name): ?string
    {
        return is_string($name) && preg_match('/^[a-f0-9]{32}\.webp$/', $name) && is_file(self::imageDir().'/'.$name) ? self::imageDir().'/'.$name : null;
    }

    /** The screenshot is decoded and written again as WebP, so camera data and anything hidden in the file are gone. */
    public static function storeImage(ProblemReport $report, UploadedFile $file): bool
    {
        if (! $file->isValid() || $file->getSize() > 6 * 1024 * 1024 || ProblemReport::whereNotNull('image')->where('created_at', '>=', now()->subDay())->count() >= self::IMAGES_PER_DAY) {
            return false;
        }
        $r = SchoolMedia::write(self::imageDir(), $file, 8_000_000);
        if (empty($r['name'])) {
            return false;
        }
        $report->update(['image' => $r['name']]);

        return true;
    }

    /** One-way id of the device, only to count devices. Changes with the app key; the visitor id itself is not stored. */
    public static function deviceHash(Request $r): string
    {
        return substr(hash_hmac('sha256', Funnel::visitorId($r) ?? $r->ip().'|'.$r->userAgent(), (string) config('app.key')), 0, 16);
    }

    public static function device(?string $ua): string
    {
        $ua = (string) $ua;

        return match (true) {
            str_contains($ua, 'iPhone') => 'آيفون', str_contains($ua, 'iPad') => 'آيباد', str_contains($ua, 'Android') => 'أندرويد',
            str_contains($ua, 'Windows') => 'ويندوز', str_contains($ua, 'Macintosh') => 'ماك', str_contains($ua, 'Linux'), str_contains($ua, 'CrOS') => 'لينكس', default => 'غير معروف',
        };
    }

    public const BROWSERS = ['Chrome', 'Safari', 'Samsung Internet', 'Firefox', 'Edge', 'داخل تطبيق', 'غير معروف'];

    public static function browser(?string $ua): string
    {
        $ua = (string) $ua;

        return match (true) {
            InApp::detect($ua) !== null => 'داخل تطبيق', str_contains($ua, 'Edg') => 'Edge', str_contains($ua, 'SamsungBrowser') => 'Samsung Internet',
            str_contains($ua, 'Firefox'), str_contains($ua, 'FxiOS') => 'Firefox', str_contains($ua, 'Chrome'), str_contains($ua, 'CriOS') => 'Chrome',
            str_contains($ua, 'Safari') => 'Safari', default => 'غير معروف',
        };
    }

    /** One automatic error. Similar ones share a row; returns null when it is noise or over the daily limit. */
    public static function record(string $kind, array $d, ?string $deviceHash = null, ?string $ua = null): ?ErrorGroup
    {
        $message = Scrub::text($d['message'] ?? '', 300);
        if (! isset(ErrorGroup::KINDS[$kind]) || $message === null || preg_match(self::IGNORE, $message.(is_string($d['stack'] ?? null) ? "\n".$d['stack'] : ''))) {
            return null;
        }
        $stack = Scrub::text($d['stack'] ?? null, 2000);
        $place = ['subject' => Scrub::subject($d['subject'] ?? null), 'lesson' => Scrub::code($d['lesson'] ?? null), 'page' => $kind === 'php' ? ($d['page'] ?? null) : Scrub::page($d['page'] ?? null),
            'app_version' => Scrub::code($d['version'] ?? null, 40)];
        // Numbers, versions and quoted values differ from child to child: they do not make a new error.
        $same = preg_replace(['/\?v=[\w.\-]+/', '/([\'"«]).*?([\'"»])/u', '/\d+/'], ['', '$1$2', '#'], $message);
        $first = $stack ? preg_replace(['/\?v=[\w.\-]+/', '/:\d+/'], '', strtok(preg_replace('/^.*?\n(?=\s*at )/s', '', $stack), "\n") ?: '') : '';
        // A page that does not open is one problem per lesson, whatever each browser calls the reason.
        $print = sha1(implode('|', $kind === 'open' ? [$kind, '', '', $place['subject'].'/'.$place['lesson']] : [$kind, $kind === 'asset' ? preg_replace('/\?.*$/', '', $message) : $same, $first, '']));
        $deviceHash ??= str_repeat('0', 16);

        return DB::transaction(function () use ($kind, $message, $stack, $place, $print, $deviceHash, $ua) {
            $g = ErrorGroup::where('fingerprint', $print)->lockForUpdate()->first();
            if (! $g) {
                if (ErrorGroup::where('first_seen', '>=', now()->subDay())->count() >= self::NEW_GROUPS_PER_DAY) {
                    return null;
                }
                ErrorGroup::insertOrIgnore(['fingerprint' => $print, 'kind' => $kind, 'message' => $message, 'stack' => $stack, 'first_seen' => now(), 'last_seen' => now()]);
                $g = ErrorGroup::where('fingerprint', $print)->lockForUpdate()->first();
            }
            $seen = $g->events()->where('device_hash', $deviceHash);
            $newDevice = ! (clone $seen)->exists();
            // A fixed error that comes back opens again, unless it comes from a device still on the version that had it.
            $back = $g->status === 'fixed' && ($place['app_version'] === null || $place['app_version'] !== $g->fixed_version);
            $g->forceFill(array_filter($place) + ['hits' => $g->hits + 1, 'devices' => $g->devices + ($newDevice ? 1 : 0), 'last_seen' => now()]
                + ($back ? ['status' => 'new', 'resolved_at' => null] : []))->save();
            // One row per device and hour is enough to see where it happens.
            if (! (clone $seen)->where('created_at', '>=', now()->subHour())->exists()) {
                $g->events()->create($place + ['device_hash' => $deviceHash, 'device' => $ua === null ? null : self::device($ua), 'browser' => $ua === null ? null : self::browser($ua)]);
            }

            return $g;
        }, 3); // two devices sending a new error at the same moment: try again
    }

    /** Called for every exception Laravel reports. Never throws and never stops the normal log. */
    public static function server(\Throwable $e): void
    {
        if (self::$busy) {
            return;
        }
        self::$busy = true;
        try {
            // A database error's own text holds the values of the query (names, emails): keep the driver's message without its values.
            $m = $e instanceof \Illuminate\Database\QueryException ? preg_replace('/([\'"`]).*?\1/su', '$1…$1', $e->getPrevious()?->getMessage() ?? 'SQL') : $e->getMessage();
            $base = str_replace('\\', '/', base_path()).'/';
            $at = fn (?string $f, $l) => str_replace([$base, '\\'], ['', '/'], str_replace('\\', '/', (string) $f)).':'.$l;
            $frames = [$at($e->getFile(), $e->getLine())];
            foreach ($e->getTrace() as $f) {
                if (isset($f['file']) && count($frames) < 12) {
                    $frames[] = $at($f['file'], $f['line'] ?? 0); // file and line only, never the arguments
                }
            }
            $r = app()->runningInConsole() && ! app()->runningUnitTests() ? null : request();
            $route = $r?->route();
            $page = $route instanceof \Illuminate\Routing\Route ? $r->method().' '.$route->uri() : ($r ? null : 'artisan');
            self::record('php', ['message' => class_basename($e).': '.($m !== '' ? $m : 'بلا رسالة'), 'stack' => implode("\n", $frames), 'page' => $page ? Str::limit($page, 190, '') : null],
                $r ? self::deviceHash($r) : null, $r?->userAgent());
        } catch (\Throwable) {
            // The normal log already has the error.
        } finally {
            self::$busy = false;
        }
    }

    /** Lessons that will not open on several devices right now. */
    public static function alerts(): array
    {
        return rescue(fn () => ErrorGroup::where('kind', 'open')->whereIn('status', ProblemReport::OPEN)->where('last_seen', '>=', now()->subHour())->orderByDesc('last_seen')->limit(20)->get()
            ->filter(fn ($g) => self::devicesNow($g) >= self::ALERT_DEVICES)->values()->all(), [], false);
    }

    private static function devicesNow(ErrorGroup $g): int
    {
        return $g->events()->where('created_at', '>=', now()->subHour())->distinct()->count('device_hash');
    }

    /** The same alert by email to every admin. Never throws. */
    public static function notify(ErrorGroup $g): void
    {
        rescue(function () use ($g) {
            if ($g->kind !== 'open' || ! in_array($g->status, ProblemReport::OPEN, true) || ! MailCenter::enabled('problem_alert') || ($n = self::devicesNow($g)) < self::ALERT_DEVICES
                || ! Cache::add('problems.alert.'.$g->id, 1, now()->addHours(self::ALERT_EVERY_HOURS))) {
                return;
            }
            Cache::add($day = 'problems.alerts.'.now()->toDateString(), 0, now()->addDays(2));
            if (Cache::increment($day) > self::ALERTS_PER_DAY) {
                return;
            }
            $where = ($g->subject ? Ar::subject($g->subject) : 'صفحة '.$g->page).($g->lesson ? '، الدرس '.$g->lesson : '');
            foreach (User::where('role', 'admin')->get() as $admin) {
                MailCenter::send('problem_alert', $admin, route('manage.problems.errors'), extra: ['lesson' => $where, 'count' => Ar::num($n)]);
            }
        });
    }

    /** New reports and new errors: the number beside «البلاغات». Zero while the tables are missing. */
    public static function counts(): array
    {
        return rescue(fn () => ['reports' => ProblemReport::where('status', 'new')->count(), 'errors' => ErrorGroup::where('status', 'new')->count()], ['reports' => 0, 'errors' => 0], false);
    }

    /** Deletes what is past its time, and screenshots whose report is gone. */
    public static function prune(): array
    {
        $out = ['reports' => ProblemReport::where('created_at', '<', now()->subDays(self::KEEP_DAYS))->delete(),
            'events' => ErrorEvent::where('created_at', '<', now()->subDays(self::KEEP_EVENT_DAYS))->delete(),
            'groups' => ErrorGroup::where('last_seen', '<', now()->subDays(self::KEEP_DAYS))->delete(), 'images' => 0];
        $keep = ProblemReport::whereNotNull('image')->pluck('image')->flip();
        foreach (glob(self::imageDir().'/*.webp') ?: [] as $f) {
            if (! isset($keep[basename($f)]) && filemtime($f) < time() - 3600) { // an hour: never a screenshot that is being saved now
                $out['images'] += (int) @unlink($f);
            }
        }

        return $out;
    }

    /** The daily job does this; opening the page does it too, so nothing stays longer if the job is off. */
    public static function pruneDaily(): void
    {
        if (Cache::add('problems.prune', 1, now()->addDay())) {
            rescue(fn () => self::prune());
        }
    }
}
