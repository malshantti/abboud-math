<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Student;
use App\Models\User;

/**
 * قريتي: the server twin of qaryati/village.js, with the same rules file
 * (backend/resources/village-rules.json, a copy of qaryati/village-rules.json made by tools/build-village-rules.cjs).
 * - Earned stone is never stored. It is derived from the student's own math progress for their grade (lessons, unit reviews,
 *   finished «نراجع» reviews) plus the in-game practice log bustan_village_log_v1 (10 a first-try answer, 5 after a miss,
 *   at most 150 a UTC day), so a device cannot add any beyond what the child answered.
 * - The ledger bustan_village_v1 keeps only spending: {version:1, ops:[{id,t,kind:'build',b,lv}], seen:{earned}}.
 *   An op counts when it is the next level of its building, the unit is far enough to unlock it, and the balance covers it, in order (t, id).
 * - Open for staff always; for families when the admin turns it on (village_enabled, optionally limited to village_accounts);
 *   and for «game only» accounts (users.game_only) while village_free_enabled is on.
 */
class Village
{
    public const KEY = 'bustan_village_v1';

    public const LOG = 'bustan_village_log_v1';

    public const GRADES = [3, 4];

    private const ID = '/^[\w-]{4,40}$/';

    private const SK = '/^[a-z0-9_]{1,24}$/';

    private const DAY = 86_400_000;

    private static ?array $rules = null;

    public static function rules(): array
    {
        return self::$rules ??= json_decode((string) file_get_contents(base_path('resources/village-rules.json')), true) ?: [];
    }

    /** The rules of one grade (3 when the grade has none). */
    public static function grade(int|string|null $g): array
    {
        $r = self::rules();

        return $r['grades'][(string) $g] ?? $r['grades']['3'];
    }

    /** Is the village open for this account? */
    public static function on(?User $user): bool
    {
        if (! $user || $user->isDisabled()) {
            return false;
        }
        if ($user->isStaff()) {
            return true;
        }
        if ($user->game_only && Setting::flag('village_free_enabled')) {
            return true;
        }
        if (! Setting::flag('village_enabled')) {
            return false;
        }
        $list = array_values(array_filter(array_map(fn ($l) => mb_strtolower(trim($l)), preg_split('/[\r\n,]+/', Setting::get('village_accounts')) ?: [])));

        return $list === [] || in_array(mb_strtolower((string) $user->email), $list, true);
    }

    private static function obj(mixed $v): ?array
    {
        return is_array($v) && ($v === [] || ! array_is_list($v)) ? $v : null;
    }

    private static function num(mixed $v): bool
    {
        return (is_int($v) || is_float($v)) && is_finite((float) $v);
    }

    private static function int(mixed $v, int $a, int $b): bool
    {
        return is_int($v) && $v >= $a && $v <= $b;
    }

    private static function byTime(array $x, array $y): int
    {
        return $x['t'] <=> $y['t'] ?: strcmp($x['id'], $y['id']);
    }

    public static function parse(mixed $raw): array
    {
        if (is_array($raw)) {
            return self::obj($raw) ?? [];
        }
        if (! is_string($raw) || $raw === '') {
            return [];
        }

        return self::obj(json_decode($raw, true)) ?? [];
    }

    /** The subject engine's own rule: grade 3 = g3/shared/loop.js mastered(); grade 4 (core) = 70% or a «mastered» skill. */
    public static function mastered(array $s, string $k, string $family = 'g3'): bool
    {
        $m = self::rules()['mastery'];
        $done = self::obj($s['done'] ?? null) ?? [];
        $v = $done[$k] ?? null;
        if ($family === 'core') {
            $sk = self::obj((self::obj($s['skills'] ?? null) ?? [])[$k] ?? null) ?? [];

            return (self::num($v) && $v >= $m['core']) || ($sk['status'] ?? null) === 'mastered';
        }
        if (self::num($v) && $v >= $m['g3']) {
            return true;
        }
        $seen = self::obj($s['seen'] ?? null);
        if ($seen && ! empty($seen['ms:'.$k])) {
            return true;
        }

        return ! self::num($s['ll'] ?? null) && self::num($v) && $v >= $m['legacy'];
    }

    /** The question log, read leniently: a bad entry is dropped alone, the newest maxLog stay. */
    public static function logNormalize(mixed $raw): array
    {
        $j = self::parse($raw);
        $out = [];
        $seen = [];
        foreach (is_array($j['q'] ?? null) && array_is_list($j['q']) ? $j['q'] : [] as $e) {
            if (! self::obj($e) || ! is_string($e['id'] ?? null) || ! preg_match(self::ID, $e['id']) || isset($seen[$e['id']])
                || ! self::int($e['t'] ?? null, 1, 100_000_000_000_000) || ! self::int($e['g'] ?? null, 1, 8) || ! self::int($e['u'] ?? null, 0, 30)
                || ! is_string($e['sk'] ?? null) || ! preg_match(self::SK, $e['sk']) || ! self::int($e['n'] ?? null, 0, 9) || ! self::int($e['ms'] ?? null, 0, 600_000)) {
                continue;
            }
            $seen[$e['id']] = true;
            $out[] = ['id' => $e['id'], 't' => $e['t'], 'g' => $e['g'], 'u' => $e['u'], 'sk' => $e['sk'], 'n' => $e['n'], 'ms' => $e['ms']];
        }
        usort($out, [self::class, 'byTime']);
        $max = self::rules()['maxLog'];

        return ['version' => 1, 'q' => count($out) > $max ? array_slice($out, -$max) : $out];
    }

    /** ProgressMerge for bustan_village_log_v1: union of the answers by id. */
    public static function logMerge(?string $old, ?string $new): ?string
    {
        if ($old === null || $new === null || $old === $new) {
            return null;
        }
        $a = self::logNormalize($old)['q'];
        $ids = array_flip(array_column($a, 'id'));
        $b = array_values(array_filter(self::logNormalize($new)['q'], fn ($e) => ! isset($ids[$e['id']])));

        return json_encode(self::logNormalize(['q' => array_merge($a, $b)]), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** Practice stone from the log for one grade, capped per UTC day; first-try answers per unit group. */
    public static function practice(mixed $logRaw, int $grade): array
    {
        $p = self::rules()['earn']['practice'];
        $points = 0;
        $days = [];
        $per = [];
        $first = [];
        foreach (self::logNormalize($logRaw)['q'] as $e) {
            if ($e['g'] !== $grade) {
                continue;
            }
            $d = intdiv($e['t'], self::DAY);
            $add = min($e['n'] === 0 ? $p['first'] : $p['later'], $p['daily'] - ($days[$d] ?? 0));
            if ($add > 0) {
                $days[$d] = ($days[$d] ?? 0) + $add;
                $points += $add;
            }
            $per[$e['u']] = ($per[$e['u']] ?? 0) + 1;
            if ($e['n'] === 0) {
                $first[$e['u']] = ($first[$e['u']] ?? 0) + 1;
            }
        }

        return ['points' => $points, 'per' => $per, 'first' => $first, 'days' => $days];
    }

    /** Earned stone and per-group progress (overdue reviews are left to the device). */
    public static function progress(mixed $raw, int $grade = 3, mixed $logRaw = null): array
    {
        $r = self::rules();
        $g = self::grade($grade);
        $fam = $g['family'];
        $s = self::parse($raw);
        $gone = self::obj($s['rgone'] ?? null) ?? [];
        $pr = self::practice($logRaw, $grade);
        $earned = $pr['points'];
        $total = 0;
        $market = false;
        $units = [];
        foreach ($g['units'] as $i => $u) {
            $lm = count(array_filter($u['lessons'], fn ($k) => self::mastered($s, $k, $fam)));
            $steps = intdiv($pr['first'][$i] ?? 0, $r['earn']['practice']['step']);
            $m = min(count($u['lessons']), $lm + $steps);
            $rd = count(array_filter($u['reviews'], fn ($k) => self::mastered($s, $k, $fam)));
            $rev = count(array_filter(array_merge($u['lessons'], $u['reviews']), fn ($k) => array_key_exists($k, $gone) && self::num($gone[$k]) && $gone[$k] > 0));
            $earned += $lm * $r['earn']['lesson'] + $rd * $r['earn']['unitReview'] + $rev * $r['earn']['review'];
            $total += $m;
            $market = $market || $rd > 0 || ($u['lessons'] !== [] && $steps >= count($u['lessons']));
            $units[] = ['n' => count($u['lessons']), 'm' => $m, 'lessons' => $lm, 'steps' => $steps, 'reviews' => $rd, 'reviewed' => $rev];
        }

        return ['earned' => $earned, 'practice' => $pr['points'], 'mastered' => $total, 'market' => $market, 'units' => $units];
    }

    public static function unlocked(string $b, int $lv, array $prog): bool
    {
        $r = self::rules();
        $rule = $r['buildings'][$b] ?? null;
        if (! $rule || $lv < 1 || $lv > count($r['cost'])) {
            return false;
        }
        if (! empty($rule['market']) && ! $prog['market']) {
            return false;
        }
        if (isset($rule['total']) && is_array($rule['total'])) {
            return $prog['mastered'] >= ($rule['total'][$lv - 1] ?? 0);
        }
        $u = $prog['units'][$rule['unit']] ?? null;

        return $u !== null && $u['m'] >= max(1, (int) ceil($r['unlock'][$lv - 1] * $u['n']));
    }

    public static function normalize(mixed $raw): array
    {
        $r = self::rules();
        $j = self::parse($raw);
        $ops = [];
        $seen = [];
        foreach (is_array($j['ops'] ?? null) && array_is_list($j['ops']) ? $j['ops'] : [] as $o) {
            if (! self::obj($o) || ! is_string($o['id'] ?? null) || ! preg_match(self::ID, $o['id']) || isset($seen[$o['id']]) || ($o['kind'] ?? null) !== 'build'
                || ! is_int($o['t'] ?? null) || $o['t'] <= 0 || ! is_string($o['b'] ?? null) || ! array_key_exists($o['b'], $r['buildings'])
                || ! is_int($o['lv'] ?? null) || $o['lv'] < 1 || $o['lv'] > count($r['cost'])) {
                continue;
            }
            $seen[$o['id']] = true;
            $ops[] = ['id' => $o['id'], 't' => $o['t'], 'kind' => 'build', 'b' => $o['b'], 'lv' => $o['lv']];
        }
        usort($ops, [self::class, 'byTime']);
        $ops = array_slice($ops, 0, $r['maxOps']);
        $se = self::obj($j['seen'] ?? null);
        $earned = $se && is_int($se['earned'] ?? null) && $se['earned'] > 0 ? $se['earned'] : 0;

        return array_merge($j, ['version' => 1, 'ops' => $ops, 'seen' => ['earned' => $earned]]);
    }

    public static function apply(array $ledger, array $prog): array
    {
        $r = self::rules();
        $levels = [];
        foreach ($r['buildings'] as $b => $rule) {
            $levels[$b] = (int) ($rule['start'] ?? 0);
        }
        $spent = 0;
        $accepted = [];
        foreach ($ledger['ops'] as $o) {
            if ($o['lv'] !== $levels[$o['b']] + 1 || ! self::unlocked($o['b'], $o['lv'], $prog)) {
                continue;
            }
            $c = $r['cost'][$o['lv'] - 1];
            if ($spent + $c > $prog['earned']) {
                continue;
            }
            $spent += $c;
            $levels[$o['b']] = $o['lv'];
            $accepted[] = $o['id'];
        }

        return ['levels' => $levels, 'spent' => $spent, 'balance' => $prog['earned'] - $spent, 'accepted' => $accepted];
    }

    /** ProgressMerge for bustan_village_v1: union of ops by id, the larger "seen earned". */
    public static function merge(?string $old, ?string $new): ?string
    {
        if ($old === null || $new === null || $old === $new) {
            return null;
        }
        $a = self::normalize($old);
        $b = self::normalize($new);
        $ids = array_flip(array_column($a['ops'], 'id'));
        $out = array_merge($b, $a, [
            'version' => 1,
            'ops' => array_merge($a['ops'], array_values(array_filter($b['ops'], fn ($o) => ! isset($ids[$o['id']])))),
            'seen' => ['earned' => max($a['seen']['earned'], $b['seen']['earned'])],
        ]);

        return json_encode(self::normalize($out), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private static function pct(array $a): int
    {
        return $a === [] ? 0 : (int) round(100 * count(array_filter($a, fn ($e) => $e['n'] === 0)) / count($a));
    }

    /** The parents' report from the question log alone (village.js report() counts the same numbers). $now in ms. */
    public static function report(mixed $logRaw, int $now, int $grade): array
    {
        $r = self::rules();
        $all = array_values(array_filter(self::logNormalize($logRaw)['q'], fn ($e) => $e['g'] === $grade));
        $from = $now - 7 * self::DAY;
        $week = array_values(array_filter($all, fn ($e) => $e['t'] > $from));
        $by = [];
        foreach ($all as $e) {
            if (isset($r['skills'][$e['sk']])) {
                $by[$e['sk']][] = $e;
            }
        }
        $skills = [];
        foreach ($by as $k => $a) {
            $h = intdiv(count($a), 2);
            $old = self::pct(array_slice($a, 0, $h));
            $neu = self::pct(array_slice($a, $h));
            $skills[] = ['sk' => $k, 'name' => $r['skills'][$k]['n'], 'subject' => $r['skills'][$k]['s'], 'n' => count($a),
                'week' => count(array_filter($a, fn ($e) => $e['t'] > $from)), 'p' => self::pct($a), 'old' => $old, 'neu' => $neu,
                'trend' => count($a) >= 6 ? ($neu - $old >= 15 ? 1 : ($old - $neu >= 15 ? -1 : 0)) : 0];
        }
        usort($skills, fn ($x, $y) => $y['n'] <=> $x['n'] ?: strcmp($x['sk'], $y['sk']));
        $enough = array_values(array_filter($skills, fn ($s) => $s['n'] >= 4));
        $pick = function (array $list, callable $better) {
            $best = null;
            foreach ($list as $s) {
                if ($best === null || $better($s, $best)) {
                    $best = $s;
                }
            }

            return $best['sk'] ?? null;
        };

        return ['grade' => $grade, 'days' => count(array_unique(array_map(fn ($e) => intdiv($e['t'], self::DAY), $week))),
            'questions' => count($week), 'first' => self::pct($week), 'minutes' => (int) round(array_sum(array_column($week, 'ms')) / 60000),
            'total' => count($all), 'skills' => $skills,
            'best' => $pick(array_filter($enough, fn ($s) => $s['p'] >= 65), fn ($s, $b) => $s['p'] > $b['p']),
            'weak' => $pick(array_filter($enough, fn ($s) => $s['p'] < 65), fn ($s, $b) => $s['p'] < $b['p']),
            'up' => $pick(array_filter($enough, fn ($s) => $s['trend'] > 0), fn ($s, $b) => $s['neu'] - $s['old'] > $b['neu'] - $b['old']),
            'enough' => count($all) >= 8];
    }

    private static function gradeOf(Student $student): int
    {
        return in_array((int) $student->grade, self::GRADES, true) ? (int) $student->grade : 3;
    }

    /** What the server knows about one student's village. */
    public static function state(Student $student): array
    {
        $g = self::gradeOf($student);
        $key = self::grade($g)['key'];
        $rows = $student->progress()->whereIn('key', [$key, self::KEY, self::LOG])->get()->keyBy('key');
        $prog = self::progress($rows[$key]->value ?? null, $g, $rows[self::LOG]->value ?? null);
        $ledger = self::normalize($rows[self::KEY]->value ?? null);
        $st = self::apply($ledger, $prog);

        return ['grade' => $g, 'subject' => self::grade($g)['subject'], 'earned' => $prog['earned'], 'practice' => $prog['practice'], 'spent' => $st['spent'], 'balance' => $st['balance'],
            'mastered' => $prog['mastered'], 'market' => $prog['market'], 'levels' => $st['levels'],
            'ops' => count($ledger['ops']), 'accepted' => count($st['accepted'])];
    }

    public static function studentReport(Student $student, ?int $now = null): array
    {
        $row = $student->progress()->where('key', self::LOG)->first();

        return self::report($row->value ?? null, $now ?? (int) floor(microtime(true) * 1000), self::gradeOf($student));
    }
}
