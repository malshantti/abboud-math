<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\URL;

/**
 * «قريتي»: the weekly learning email to the family (MailCenter type village_weekly, off until the admin turns it on).
 * - One email per family and week, only when a child of theirs answered questions in the game in the last 7 days.
 * - Built from the game's question log only (Village::report), the same numbers as the parent report inside the game.
 * - Not for staff, disabled accounts, mobile-only accounts (no email), families who turned it off (users.village_weekly),
 *   or accounts the village is not open to (Village::on).
 */
class VillageWeekly
{
    public const GAP_DAYS = 6;

    /** @return array{sent:int, skipped:int, failed:int} */
    public static function run(?\DateTimeInterface $now = null): array
    {
        $now = $now ? \Illuminate\Support\Carbon::instance($now) : now();
        $out = ['sent' => 0, 'skipped' => 0, 'failed' => 0];
        if (! MailCenter::enabled('village_weekly')) {
            return $out;
        }
        User::query()->where('village_weekly', true)->whereHas('students')
            ->where(fn ($q) => $q->whereNull('village_weekly_at')->orWhere('village_weekly_at', '<=', $now->copy()->subDays(self::GAP_DAYS)))
            ->orderBy('id')->chunkById(200, function ($users) use (&$out, $now) {
                foreach ($users as $u) {
                    $r = self::sendOne($u, $now);
                    $out[$r]++;
                }
            });

        return $out;
    }

    /** The lines of one family's email, one paragraph per child who played this week. Empty when nobody played. */
    public static function lines(User $user, \DateTimeInterface $now): array
    {
        $ms = (int) floor($now->getTimestamp() * 1000);
        $skills = Village::rules()['skills'];
        $lines = [];
        foreach ($user->students()->whereNull('archived_at')->orderBy('id')->get() as $s) {
            if (! in_array((int) $s->grade, Village::GRADES, true)) {
                continue;
            }
            $d = Village::studentReport($s, $ms);
            if ($d['questions'] < 1) {
                continue;
            }
            $boy = $s->gender === 'b';
            $t = $s->name.': '.($boy ? 'لعب' : 'لعبت').' '.Ar::num($d['days']).' '.($d['days'] === 1 ? 'يوم' : 'أيام').' هالأسبوع، و'.($boy ? 'جاوب' : 'جاوبت').' '
                .Ar::num($d['questions']).' '.($d['questions'] >= 3 && $d['questions'] <= 10 ? 'أسئلة' : 'سؤال').'، '.Ar::num($d['first']).'٪ منها صح من أول محاولة.';
            if ($d['up']) {
                $t .= ' تحسّن واضح بـ«'.$skills[$d['up']]['n'].'».';
            }
            if ($d['best'] && $d['best'] !== $d['up']) {
                $t .= ' أقوى مهارة: «'.$skills[$d['best']]['n'].'».';
            }
            if ($d['weak']) {
                $t .= ' '.($boy ? 'بيحتاج' : 'بتحتاج').' تدريب على «'.$skills[$d['weak']]['n'].'».';
            }
            $lines[] = ['name' => $s->name, 'text' => $t];
        }

        return $lines;
    }

    /** @return 'sent'|'skipped'|'failed' */
    public static function sendOne(User $u, \DateTimeInterface $now): string
    {
        if ($u->isDisabled() || $u->isStaff() || User::isPlaceholderEmail($u->email) || ! $u->village_weekly || ! Village::on($u)) {
            return 'skipped';
        }
        $lines = self::lines($u, $now);
        if ($lines === []) {
            return 'skipped';
        }
        $names = array_column($lines, 'name');
        $log = MailCenter::send('village_weekly', $u, route('account.home'), false, null, [
            'student' => count($names) > 1 ? implode('، ', array_slice($names, 0, -1)).' و'.end($names) : $names[0],
            'report' => implode("\n\n", array_column($lines, 'text')),
            'unsubscribe' => self::offUrl($u),
        ]);
        if ($log->status !== 'sent') {
            return $log->status === 'failed' ? 'failed' : 'skipped';
        }
        $u->forceFill(['village_weekly_at' => $now])->save();

        return 'sent';
    }

    /** Signed link in the email that turns the weekly email off, no sign-in needed. */
    public static function offUrl(User $u): string
    {
        return URL::signedRoute('village.weekly.off', ['user' => $u->id]);
    }
}
