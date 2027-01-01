<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Setting;
use App\Models\Student;
use App\Models\StudentProgressHistory;
use App\Support\Access;
use App\Support\Answers;
use App\Support\Ar;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Progress sync for the static site (same origin, session cookie + CSRF header).
 * Conflict rule: per key, progress blobs of two devices are merged (ProgressMerge); other keys keep the newest client timestamp.
 * Before a stored value is replaced or merged it may be copied to student_progress_history (best effort, at most hourly per key;
 * before a reset always, and that version is kept apart from the hourly ones; see StudentProgressHistory::snapshot).
 * A reset (`epoch`, ui7 math) replaces the stored copy only on PUT and only while fresh (ProgressMerge::RESET_GRACE_MS); on import it merges.
 * Keys the server does not take (unknown key, the fixed grade, no entitlement, a value over MAX_VALUE bytes, not a string,
 * or without a change time) come back in `rejected`, so the client keeps them.
 */
class SyncController extends Controller
{
    private const MAX_VALUE = 1_000_000;

    /**
     * Most keys in one PUT or import. Every client (sync.js, SYNC_BATCH) sends at most this many per request, in batches,
     * because the per-student key list can be longer (tests/progress-keys.cjs checks both). Changing it needs a client
     * that still batches at the old value: production has 40.
     */
    public const MAX_ITEMS = 40;

    /** Public price summary for the landing; short public cache so admin changes appear within a minute. */
    public function prices(): JsonResponse
    {
        return response()->json(Setting::publicPrices(), 200, [], JSON_UNESCAPED_UNICODE)
            ->header('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=30');
    }

    /** Public site settings; staff never see maintenance (they bypass it). */
    private function siteFor($user): array
    {
        $site = Setting::publicData();
        if ($user && ! $user->isDisabled() && $user->isStaff()) {
            $site['maintenance'] = null;
        }

        return $site;
    }

    public function site(Request $request): JsonResponse
    {
        return response()->json($this->siteFor($request->user()), 200, [], JSON_UNESCAPED_UNICODE)->header('Cache-Control', 'private, max-age=60');
    }

    public function session(Request $request): JsonResponse
    {
        $user = $request->user();
        $base = ['site' => $this->siteFor($user), 'csrf' => csrf_token(), 'urls' => [
            'login' => route('account.login'), 'register' => route('account.register'), 'account' => route('account.home'), 'subscribe' => route('account.subscribe'),
        ]];
        if (! $user || $user->isDisabled()) {
            return response()->json($base + ['authenticated' => false] + (($request->attributes->get('device_revoked') || (! $user && \App\Support\Devices::revokedGuest($request))) ? ['revoked' => true, 'message' => \App\Support\Devices::MESSAGE] : []));
        }
        $access = Access::state($user);

        return response()->json($base + [
            'authenticated' => true,
            'pin_required' => (bool) config('app.child_pin'),
            'user' => ['name' => $user->name, 'email' => $user->email],
            'access' => ['allowed' => $access['access'], 'kind' => $access['kind'], 'ends_at' => $access['ends_at']?->toIso8601String(), 'days_left' => $access['ends_at'] ? max(1, (int) ceil(($access['ends_at']->getTimestamp() - now()->getTimestamp()) / 86400)) : null, 'subjects' => $access['subjects'], 'expiring' => Access::expiringSoon($user), 'village' => \App\Support\Village::on($user)],
            // The only students a device may show: the ones the parent registered on the account page.
            'students' => $user->students()->orderBy('id')->get()->map(fn (Student $s) => $s->toApi($access))->values(),
            // Gift month notice (null unless gift_notice_on and the family has an undismissed gift).
            'gift' => \App\Support\GiftMonth::notice($user),
        ]);
    }

    private function own(Request $request, Student $student): void
    {
        abort_unless($student->user_id === $request->user()->id, 404);
    }

    /**
     * A PIN chosen on a device (login.html) is saved to the account so it works on every device.
     * Only when the student has no PIN yet: a PIN set by the family on the account page is never overwritten from a device.
     */
    public function storePin(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);
        $data = $request->validate([
            'pin' => ['nullable', 'string', 'regex:/^\d{4}$/'],
            // legacy clients still send their locally computed hash (browser → server only)
            'salt' => ['required_without:pin', 'nullable', 'string', 'regex:/^[0-9a-f]{16}$/'],
            'hash' => ['required_without:pin', 'nullable', 'string', 'regex:/^sha256:[0-9a-f]{64}$/'],
        ]);
        $saved = false;
        if (! $student->hasPin()) {
            if (! empty($data['pin'])) {
                $student->setPin($data['pin']);
            } else {
                $student->forceFill(['pin_salt' => $data['salt'], 'pin_hash' => $data['hash']]);
            }
            $student->save();
            $saved = true;
        } elseif (! empty($data['pin'])) {
            $saved = $student->checkPin($data['pin']);
        } else {
            $saved = $student->pin_hash === $data['hash'];
        }

        return response()->json(['student' => $student->fresh()->toApi(), 'saved' => $saved]);
    }

    /** P1: the child's PIN is checked here, never in the browser. 5 wrong tries lock this device (user+IP) for that student for 5 minutes. */
    public function verifyPin(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);
        $data = $request->validate(['pin' => ['required', 'string', 'max:8']]);
        $key = 'site-pin:'.$student->id.':'.hash('sha256', $request->user()->id.'|'.$request->ip());
        if (\Illuminate\Support\Facades\RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json(['ok' => false, 'locked' => \Illuminate\Support\Facades\RateLimiter::availableIn($key)], 429);
        }
        $pin = strtr($data['pin'], ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);
        if (! $student->hasPin()) {
            return response()->json(['ok' => false, 'nopin' => true]);
        }
        if (preg_match('/^\d{4}$/', $pin) && $student->checkPin($pin)) {
            \Illuminate\Support\Facades\RateLimiter::clear($key);

            return response()->json(['ok' => true]);
        }
        \Illuminate\Support\Facades\RateLimiter::hit($key, 300);

        return response()->json(['ok' => false]);
    }

    public function storeStudent(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:24'], 'grade' => ['nullable', Rule::in(array_keys(Setting::gradeOptions()))],
            'avatar' => ['nullable', 'string', 'max:20'], 'local_id' => ['nullable', 'string', 'max:40', 'regex:/^p\w+$/'],
        ]);
        $user = $request->user();
        if (! empty($data['local_id']) && ($existing = $user->students()->where('local_id', $data['local_id'])->first())) {
            return response()->json(['student' => $existing->toApi()]);
        }

        // Students (and their grade) are added by the parent on the account page only, never from the site.
        return response()->json(['message' => 'students are managed from the account page', 'manage' => route('account.home')], 403);
    }

    public function show(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);

        return response()->json(['student' => $student->toApi(), 'items' => $this->items($student)]);
    }

    private function items(Student $student): array
    {
        $out = [];
        foreach ($student->progress()->get() as $p) {
            $out[$p->key] = ['value' => $p->value, 'updated' => $p->client_updated_at];
        }

        return $out;
    }

    public function update(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);

        $items = $this->merge($request, $student, $rejected);

        return response()->json(['student' => $student->toApi(), 'items' => $items, 'rejected' => $rejected, 'saved' => true]);
    }

    public function import(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);
        // First link of a device: a reset made there while it was not linked concerned that device only, never the account copy.
        $items = $this->merge($request, $student, $rejected, false);
        ActivityLog::record('progress.import', $student->name, Ar::num(count($request->input('items', []))).' مفتاح');

        return response()->json(['student' => $student->toApi(), 'items' => $items, 'rejected' => $rejected, 'imported' => true]);
    }

    /** POST students/{student}/answers — a batch of answers.js. Sending the same batch again counts nothing twice. */
    public function answers(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);
        if (! Answers::on()) {
            return response()->json(['ok' => true, 'off' => true, 'saved' => 0]);
        }
        $items = $request->validate(['items' => ['present', 'array', 'max:'.Answers::BATCH]])['items'];
        $codes = []; // one page sends one subject: the subscription is looked up once
        $items = array_filter($items, fn ($i) => is_array($i) && is_string($c = $i['g'] ?? null) && preg_match('/^g\d+-[a-z]+$/', $c) && ($codes[$c] ??= $this->entitled($student, $c)));
        $saved = $items ? Answers::store($student, $items) : 0;
        Answers::rollIfLate();

        return response()->json(['ok' => true, 'saved' => $saved]);
    }

    /** Subject code (e.g. g6-math) a progress key belongs to, or null for shared settings keys. */
    public static function subjectOf(string $key): ?string
    {
        if ($key === 'abboud_math_v1') {
            return 'g8-math';
        }

        return preg_match('/^bustan_g(\d+)_([a-z]+)_v1$/', $key, $m) ? 'g'.$m[1].'-'.$m[2] : null;
    }

    /** A student may save a subject only of their own grade, and only with an active trial or subscription for it. */
    private function entitled(Student $student, string $code): bool
    {
        return $student->grade && $code === 'g'.$student->grade.'-'.explode('-', $code, 2)[1]
            && Access::allows($student->user, $code);
    }

    private function merge(Request $request, Student $student, ?array &$rejected = null, bool $allowReset = true): array
    {
        $request->validate(['items' => ['present', 'array', 'max:'.self::MAX_ITEMS]]);
        $items = $request->input('items', []);
        $rejected = [];
        foreach ($items as $key => $item) {
            $key = (string) $key;
            $code = static::subjectOf($key);
            $value = is_array($item) ? ($item['value'] ?? null) : null;
            // Nothing is skipped silently: a key the server does not store is listed in `rejected`, so the device keeps it pending
            // (with an hourly retry) and never takes the older server copy as if its own value had been saved. That covers unknown
            // keys, the grade (fixed by the parent), subjects without grade + entitlement, and values that are too large,
            // not strings, or without a change time.
            if (! in_array($key, Ar::SYNC_KEYS, true) || $key === 'bustan_grade' || ($code !== null && ! $this->entitled($student, $code))
                || (in_array($key, [\App\Support\Village::KEY, \App\Support\Village::LOG], true) && ! \App\Support\Village::on($request->user()))
                || ! is_array($item) || ($value !== null && ! is_string($value)) || strlen((string) $value) > self::MAX_VALUE || (int) ($item['updated'] ?? 0) <= 0) {
                $rejected[] = $key;
                unset($items[$key]);
            }
        }
        DB::transaction(function () use ($items, $student, $allowReset) {
            $learned = false; // a subject progress value changed today → counts for the streak
            foreach ($items as $key => $item) {
                if (! in_array($key, Ar::SYNC_KEYS, true) || ! is_array($item)) {
                    continue;
                }
                $value = $item['value'] ?? null;
                $updated = (int) ($item['updated'] ?? 0);
                if (($value !== null && ! is_string($value)) || strlen((string) $value) > self::MAX_VALUE || $updated <= 0) {
                    continue;
                }
                $updated = min($updated, (int) (microtime(true) * 1000) + 60_000);
                $row = $student->progress()->where('key', $key)->lockForUpdate()->first();
                if (! $row) {
                    $student->progress()->create(['key' => $key, 'value' => $value, 'client_updated_at' => $updated]);
                    $learned = $learned || static::subjectOf($key) !== null;
                    if ($subj = static::subjectOf($key)) {
                        \App\Support\Funnel::log('lesson_first', ['user_id' => $student->user_id, 'student_id' => $student->id, 'subject' => $subj]);
                    }
                } elseif (($merged = \App\Support\ProgressMerge::merge($key, $row->value, $value, $updated > $row->client_updated_at, (int) $row->client_updated_at, $allowReset)) !== null) {
                    // Two devices: combine both instead of the newer upload replacing the other device's lessons.
                    if ($merged !== $row->value) {
                        $learned = $learned || static::subjectOf($key) !== null;
                        // a parent's reset replaces everything: keep the version from before it, whatever the hourly limit
                        // (reset versions are not pruned by later hourly ones; see StudentProgressHistory::snapshot)
                        $reset = \App\Support\ProgressMerge::resets($key, $row->value, $value, (int) $row->client_updated_at, $allowReset);
                        StudentProgressHistory::snapshot($row, $reset ? 'reset' : 'merge', $reset);
                        $row->update(['value' => $merged, 'client_updated_at' => max($updated, (int) $row->client_updated_at)]);
                    }
                } elseif ($updated > $row->client_updated_at) {
                    $learned = $learned || (static::subjectOf($key) !== null && $row->value !== $value);
                    if ($row->value !== $value) {
                        StudentProgressHistory::snapshot($row, 'replace');
                    }
                    $row->update(['value' => $value, 'client_updated_at' => $updated]);
                }
            }
            $student->last_synced_at = now();
            if ($learned) {
                $student->touchStreak();
            }
            $student->save();
        });

        return $this->items($student);
    }

    /**
     * GET students/{student}/village — قريتي as the server counts it: stone earned from the student's own grade 3 math progress,
     * what the build ledger spent, and each building's level. The device shows the same numbers from village.js; this is the check.
     */
    public function village(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);
        if (! \App\Support\Village::on($request->user())) {
            return response()->json(['enabled' => false]); // the trial is off for this account: nothing is counted or shown
        }

        return response()->json(['enabled' => true] + \App\Support\Village::state($student));
    }

    /** GET students/{student}/village/project — «مشروع الصف» this week: counts only, no classmate's name. */
    public function villageProject(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);
        if (! \App\Support\Village::on($request->user())) {
            return response()->json(['enabled' => false]);
        }

        return response()->json(['enabled' => true] + \App\Support\Village::project($student));
    }

    /** GET students/{student}/village/report — the parents' learning report from the game's answers (the last 7 days, and each skill). */
    public function villageReport(Request $request, Student $student): JsonResponse
    {
        $this->own($request, $student);
        if (! \App\Support\Village::on($request->user())) {
            return response()->json(['enabled' => false]);
        }

        return response()->json(['enabled' => true] + \App\Support\Village::studentReport($student));
    }

    /** The family dismissed the gift notice: never show it again on any device. */
    public function giftSeen(Request $request): JsonResponse
    {
        $u = $request->user();
        if (! $u->gift_notice_seen_at) {
            $u->forceFill(['gift_notice_seen_at' => now()])->save();
        }

        return response()->json(['ok' => true]);
    }
}
