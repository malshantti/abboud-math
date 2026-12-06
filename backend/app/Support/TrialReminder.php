<?php

namespace App\Support;

use App\Models\User;

/** Reminder before the free trial ends: email (MailCenter type trial_reminder) + Web Push when the family has devices. Once per account. */
class TrialReminder
{
    /** @return array{candidates:int,emailed:int,pushed:int} */
    public static function run(int $hours = 24): array
    {
        $out = ['candidates' => 0, 'emailed' => 0, 'pushed' => 0];
        if (! \App\Models\Setting::paymentsOn()) {
            return $out; // payments are off: nothing ends, so no «your trial ends soon» messages
        }
        $users = User::parents()->whereNotNull('trial_ends_at')
            ->where('trial_ends_at', '>', now())->where('trial_ends_at', '<=', now()->addHours(max(1, $hours)))
            ->whereDoesntHave('subscriptions', fn ($q) => $q->where('status', 'active')->where('ends_at', '>', now()))
            ->get();
        foreach ($users as $u) {
            if ($u->isDisabled() || \App\Models\MailLog::where('user_id', $u->id)->where('type', 'trial_reminder')->where('is_test', false)->whereIn('status', ['sent', 'disabled'])->exists()) {
                continue;
            }
            $out['candidates']++;
            $until = Ar::date($u->trial_ends_at);
            $log = MailCenter::send('trial_reminder', $u, route('account.subscribe'), false, null, ['until' => $until]);
            if ($log->status === 'sent') {
                $out['emailed']++;
            }
            try {
                if ($u->pushSubscriptions()->exists()) {
                    $out['pushed'] += Reminders::push($u, ['title' => 'بستان التعلّم', 'body' => 'تنتهي التجربة المجانية في '.$until.'. اشترك ليستمر التعلّم 🌱', 'url' => '/account/subscribe', 'tag' => 'trial-ending']);
                }
            } catch (\Throwable $e) {
                report($e);
            }
            Funnel::log('trial_reminder', ['user_id' => $u->id, 'visitor_id' => null, 'source' => null, 'meta' => ['until' => $u->trial_ends_at->toDateString(), 'mail' => $log->status]]);
        }

        // Free-month promo ending: the same once-only email + push for families whose only
        // access is a free_promo subscription (gateway 'free_promo', status active) ending
        // inside the same window. The trial branch above never sees them: it skips every
        // account with an active subscription, so without this branch they would lose
        // access with no warning even though terms.html promises notice before ANY free
        // period ends. Families with any other active subscription (paid, gift, manual…)
        // keep access after the promo, so they are skipped. Counts below are merged into
        // the same candidates/emailed/pushed totals (free-month families included).
        if ($freeEnd = \App\Models\Setting::freeMonthEnds()) {
            $freeUsers = User::parents()
                ->whereHas('subscriptions', fn ($q) => $q->where('gateway', 'free_promo')->where('status', 'active')
                    ->where('ends_at', '>', now())->where('ends_at', '<=', now()->addHours(max(1, $hours))))
                ->whereDoesntHave('subscriptions', fn ($q) => $q->where('status', 'active')->where('ends_at', '>', now())->where('gateway', '!=', 'free_promo'))
                ->get();
            foreach ($freeUsers as $u) {
                if ($u->isDisabled() || \App\Models\MailLog::where('user_id', $u->id)->where('type', 'free_month_ending')->where('is_test', false)->whereIn('status', ['sent', 'disabled'])->exists()) {
                    continue;
                }
                $out['candidates']++;
                // The family's own subscription end (activateFree sets it to the promo end;
                // using it, not the promo setting, stays right if the admin moved the date).
                $subEnd = $u->subscriptions()->where('gateway', 'free_promo')->where('status', 'active')
                    ->where('ends_at', '>', now())->where('ends_at', '<=', now()->addHours(max(1, $hours)))
                    ->orderBy('ends_at')->first()?->ends_at ?? $freeEnd;
                $until = Ar::date($subEnd);
                $log = MailCenter::send('free_month_ending', $u, route('account.subscribe'), false, null, ['until' => $until]);
                if ($log->status === 'sent') {
                    $out['emailed']++;
                }
                try {
                    if ($u->pushSubscriptions()->exists()) {
                        $out['pushed'] += Reminders::push($u, ['title' => 'بستان التعلّم', 'body' => 'ينتهي الشهر المجاني في '.$until.'. اشترك ليستمر التعلّم 🌱', 'url' => '/account/subscribe', 'tag' => 'free-month-ending']);
                    }
                } catch (\Throwable $e) {
                    report($e);
                }
                Funnel::log('free_month_reminder', ['user_id' => $u->id, 'visitor_id' => null, 'source' => null, 'meta' => ['until' => $subEnd->toDateString(), 'mail' => $log->status]]);
            }
        }

        return $out;
    }
}
