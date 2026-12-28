<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Student;
use App\Models\User;

/**
 * قريتي (phase 1: grade 3 math). The server twin of qaryati/village.js, with the same rules file
 * (backend/resources/village-rules.json, a copy of qaryati/village-rules.json made by tools/build-village-rules.cjs).
 * - Earned stone is never stored: it is derived from the student's own bustan_g3_math_v1 progress, so a device cannot add any.
 * - The ledger bustan_village_v1 keeps only spending: {version:1, ops:[{id,t,kind:'build',b,lv}], seen:{earned}}.
 *   An op counts when it is the next level of its building, the unit's lessons unlock it, and the balance covers it, in order (t, id).
 *   Ops that do not count stay in the stored ledger (another device may still be catching up) but give nothing.
 * - Off unless the admin turns it on (village_enabled) and, while village_accounts lists emails, only for those accounts. Staff always see it.
 */
class Village
{
    public const KEY = 'bustan_village_v1';

    private const ID = '/^[\w-]{4,40}$/';

    private static ?array $rules = null;

    public static function rules(): array
    {
        return self::$rules ??= json_decode((string) file_get_contents(base_path('resources/village-rules.json')), true) ?: [];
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

    public static function parse(mixed $raw): array
    {
        if (is_array($raw)) {
            return self::obj($raw) ?? [];
        }
        if (! is_string($raw) || $raw === '') {
            return [];
        }
        $j = json_decode($raw, true);

        return self::obj($j) ?? [];
    }

    /** Same rule as g3/shared/loop.js mastered(). */
    public static function mastered(array $s, string $k): bool
    {
        $m = self::rules()['mastery'];
        $done = self::obj($s['done'] ?? null) ?? [];
        $v = $done[$k] ?? null;
        if (self::num($v) && $v >= $m['now']) {
            return true;
        }
        $seen = self::obj($s['seen'] ?? null);
        if ($seen && ! empty($seen['ms:'.$k])) {
            return true;
        }

        return ! self::num($s['ll'] ?? null) && self::num($v) && $v >= $m['legacy'];
    }

    /** Earned stone and per-unit mastery from the raw bustan_g3_math_v1 value (overdue reviews are left to the device). */
    public static function progress(mixed $raw): array
    {
        $r = self::rules();
        $s = self::parse($raw);
        $gone = self::obj($s['rgone'] ?? null) ?? [];
        $earned = 0;
        $total = 0;
        $market = false;
        $units = [];
        foreach ($r['units'] as $u) {
            $m = count(array_filter($u['lessons'], fn ($k) => self::mastered($s, $k)));
            $rd = count(array_filter($u['reviews'], fn ($k) => self::mastered($s, $k)));
            $rev = count(array_filter(array_merge($u['lessons'], $u['reviews']), fn ($k) => array_key_exists($k, $gone) && self::num($gone[$k]) && $gone[$k] > 0));
            $earned += $m * $r['earn']['lesson'] + $rd * $r['earn']['unitReview'] + $rev * $r['earn']['review'];
            $total += $m;
            $market = $market || $rd > 0;
            $units[] = ['n' => count($u['lessons']), 'm' => $m, 'reviews' => $rd, 'reviewed' => $rev];
        }

        return ['earned' => $earned, 'mastered' => $total, 'market' => $market, 'units' => $units];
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
        usort($ops, fn ($a, $b) => [$a['t'], $a['id']] <=> [$b['t'], $b['id']]);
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

    /** What the server knows about one student's village. */
    public static function state(Student $student): array
    {
        $r = self::rules();
        $rows = $student->progress()->whereIn('key', [$r['key'], self::KEY])->get()->keyBy('key');
        $prog = self::progress($rows[$r['key']]->value ?? null);
        $ledger = self::normalize($rows[self::KEY]->value ?? null);
        $st = self::apply($ledger, $prog);

        return ['subject' => $r['subject'], 'earned' => $prog['earned'], 'spent' => $st['spent'], 'balance' => $st['balance'],
            'mastered' => $prog['mastered'], 'market' => $prog['market'], 'levels' => $st['levels'],
            'ops' => count($ledger['ops']), 'accepted' => count($st['accepted'])];
    }
}
