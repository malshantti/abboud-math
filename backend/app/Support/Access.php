<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Subscription;
use App\Models\User;

/** Trial and subscription entitlement for an account. */
class Access
{
    public static function normalizedEmailHash(string $email): string
    {
        $email = strtolower(trim($email));
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');
        $local = explode('+', $local, 2)[0];
        if (in_array($domain, ['gmail.com', 'googlemail.com'], true)) {
            $local = str_replace('.', '', $local);
            $domain = 'gmail.com';
        }

        return hash('sha256', $local.'@'.$domain);
    }

    /** Subject codes (e.g. g6-math) the account has paid for and that are still running. A grade pack unlocks every subject in that grade; legacy per-subject rows still count until they expire. */
    public static function paidSubjects(User $user): array
    {
        $codes = [];
        foreach ($user->subscriptions()->where('status', 'active')->where('ends_at', '>', now()->subDays(Setting::int('grace_days', 0, 60)))->get(['plan', 'scope']) as $s) {
            $g = Setting::parseGradePlanCode($s->plan) ?? ($s->scope === 'grade' ? (int) (preg_match('/^g(\d{1,2})/', (string) $s->plan, $m) ? $m[1] : 0) : 0);
            if ($g) {
                $codes = array_merge($codes, array_keys(Setting::subjectsOfGrade($g)));
            } elseif ($s->plan) {
                $codes[] = $s->plan;
            }
        }

        return array_values(array_unique($codes));
    }

    /** Active subscriptions that end within the reminder window (or are in their grace days). */
    public static function expiringSoon(User $user): array
    {
        $days = Setting::int('reminder_days', 0, 60);
        if ($days === 0 && Setting::int('grace_days', 0, 60) === 0) {
            return [];
        }

        return $user->subscriptions()->where('status', 'active')
            ->where('ends_at', '>', now()->subDays(Setting::int('grace_days', 0, 60)))->where('ends_at', '<=', now()->addDays($days))
            ->orderBy('ends_at')->get()
            ->map(fn ($s) => ['code' => $s->plan, 'name' => $s->plan_name, 'ends_at' => $s->ends_at->toIso8601String(), 'grace' => $s->ends_at->isPast()])->all();
    }

    /**
     * kind: staff | free (payments off) | open (gating off) | trial (all subjects) | paid (only listed subjects) | expired.
     * subjects: null = every subject; otherwise the allowed codes.
     */
    public static function state(User $user): array
    {
        if ($user->role === 'school') {
            // School accounts: the school licence opens every subject (phase 1; no family payments involved).
            return ['access' => true, 'kind' => 'school', 'ends_at' => null, 'subjects' => null];
        }
        if (! $user->isStaff() && ! Setting::paymentsOn()) {
            // Payments switched off: the site is free for now, every subject for every family.
            return ['access' => true, 'kind' => 'free', 'ends_at' => null, 'subjects' => null];
        }
        if ($user->isStaff() || ! Setting::flag('gating_enabled')) {
            return ['access' => true, 'kind' => $user->isStaff() ? 'staff' : 'open', 'ends_at' => null, 'subjects' => null];
        }
        // Email verification never gates access: an unverified account uses the site normally.
        if ($user->trial_ends_at && $user->trial_ends_at->isFuture()) {
            return ['access' => true, 'kind' => 'trial', 'ends_at' => $user->trial_ends_at, 'subjects' => null];
        }
        $paid = static::paidSubjects($user);

        // «قريتي» game-only accounts: the village game only, until the family starts the normal trial (trial_ends_at) or pays.
        return ['access' => $paid !== [], 'kind' => $paid ? 'paid' : ($user->game_only ? 'game' : 'expired'), 'ends_at' => null, 'subjects' => $paid];
    }

    public static function allows(User $user, string $subject): bool
    {
        $s = static::state($user);

        return $s['subjects'] === null || in_array($subject, $s['subjects'], true);
    }
}
