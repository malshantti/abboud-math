<?php

namespace Tests\Unit;

/**
 * A PHP port of the storage side of the grade-3 app, for the merge property tests (G3ProgressMergePropertyTest).
 * - 'loop': g3/shared/loop.js on claude/g3-learning-loop (normalize(), schedule(), withQ(), plan()) and the bookkeeping of
 *   core.js finish() (log, xp, days, streak). Review queue `rv{lesson:{box,due,n,t,q?}}` with `t` on every changed entry and
 *   `rgone{lesson:ms}` written on every finish; `ll` and `seen['ms:'+lesson]` marks for lessons mastered under the old 70% rule;
 *   log entries tagged `lp: 1` (an untagged entry of 70 or more was written by main and stays mastered). `t` changes only with
 *   the schedule (box, due, n), not with the missed questions alone.
 *   Cross-checked against the real loop.js by ClientModelFixtureTest (fixtures from tests/client-model-fixtures.cjs).
 * - 'main': core.js on main (no loop): finish() sets done = max(best, pc), pushes to the log and adds xp. It loads the stored blob
 *   with Object.assign(blank(), saved), so every field it does not know (rv, rgone, ll, seen marks) is saved back unchanged.
 * Days start at UTC midnight here (the app uses the device's local midnight).
 */
final class G3ClientModel
{
    public const MASTERY = 80;

    public const LEGACY = 70;

    public const BOX_DAYS = [1, 3, 7];

    public const MISS_KEEP = 6;

    public const MARK = 'ms:';

    public const DAY = 86_400_000;

    public const LOG_MAX = 200;

    public static function dayStart(int $now, int $days): int
    {
        return intdiv($now, self::DAY) * self::DAY + $days * self::DAY;
    }

    public static function day(int $ms): string
    {
        return gmdate('Y-n-j', intdiv($ms, 1000));
    }

    public static function blank(): array
    {
        return ['xp' => 0, 'streak' => 0, 'last' => '', 'hearts' => 5, 'hday' => '', 'done' => [], 'seen' => [], 'ach' => [], 'days' => [], 'log' => [], 'qs' => 0, 'ok' => 0];
    }

    private static function num(mixed $v): bool
    {
        return (is_int($v) || is_float($v)) && is_finite($v);
    }

    private static function intIn(mixed $v, int $a, int $b): bool
    {
        return is_int($v) && $v >= $a && $v <= $b;
    }

    private static function isObj(mixed $v): bool
    {
        return is_array($v) && ($v === [] || ! array_is_list($v));
    }

    /**
     * loop.js legacyKeys(): lessons mastered under the old rule. Without `ll` (a blob the loop never loaded), every score of 70 or
     * more; then every log entry of 70 or more that the loop did not write (no `lp`: core.js on main, on this device or another one
     * merged in); and when the log is full (its oldest entries were dropped), every 70–79 score that no loop entry of the log explains.
     */
    public static function legacyKeys(array $s): array
    {
        $out = [];
        $done = self::isObj($s['done'] ?? null) ? $s['done'] : [];
        $ll = self::num($s['ll'] ?? null) && $s['ll'] > 0 ? $s['ll'] : null;
        $log = is_array($s['log'] ?? null) && array_is_list($s['log']) ? $s['log'] : [];
        $real = fn ($e) => is_array($e) && is_string($e['k'] ?? null) && $e['k'] !== '' && self::num($e['pc'] ?? null) && empty($e['review']);
        if ($ll === null) {
            foreach ($done as $k => $v) {
                if (self::num($v) && $v >= self::LEGACY) {
                    $out[(string) $k] = true;
                }
            }
        }
        foreach ($log as $e) {
            if ($real($e) && empty($e['lp']) && $e['pc'] >= self::LEGACY) {
                $out[$e['k']] = true;
            }
        }
        if (count($log) >= self::LOG_MAX) {
            $own = [];
            foreach ($log as $e) {
                if ($real($e) && ! empty($e['lp'])) {
                    $own[$e['k']."\0".$e['pc']] = true;
                }
            }
            foreach ($done as $k => $v) {
                if (self::num($v) && $v >= self::LEGACY && $v < self::MASTERY && ! isset($own[$k."\0".$v])) {
                    $out[(string) $k] = true;
                }
            }
        }

        return array_map('strval', array_keys($out));
    }

    /** loop.js mastered(). */
    public static function mastered(array $s, string $k): bool
    {
        $v = self::isObj($s['done'] ?? null) ? ($s['done'][$k] ?? null) : null;
        if (self::num($v) && $v >= self::MASTERY) {
            return true;
        }
        if (self::isObj($s['seen'] ?? null) && ! empty($s['seen'][self::MARK.$k])) {
            return true;
        }

        return ! self::num($s['ll'] ?? null) && self::num($v) && $v >= self::LEGACY;
    }

    private static function uniq(array $list): array
    {
        $out = [];
        foreach ($list as $x) {
            if (! in_array($x, $out, true)) {
                $out[] = $x;
            }
        }

        return $out;
    }

    /** loop.js normalize() (with the merge markers). */
    public static function normalize(array $raw, int $now): array
    {
        $s = $raw;
        $s['seen'] = self::isObj($s['seen'] ?? null) ? $s['seen'] : [];
        $done = self::isObj($s['done'] ?? null) ? $s['done'] : [];
        foreach (self::legacyKeys($s) as $k) {
            if (! (self::num($done[$k] ?? null) && $done[$k] >= self::MASTERY)) {
                $s['seen'][self::MARK.$k] = 1;
            }
        }
        if (! self::num($s['ll'] ?? null) || $s['ll'] <= 0) {
            $s['ll'] = $now;
        }
        if (array_key_exists('rgone', $s)) {
            $g = [];
            foreach (self::isObj($s['rgone']) ? $s['rgone'] : [] as $k => $v) {
                if ($k !== '' && strlen((string) $k) <= 200 && self::intIn($v, 1, 8_640_000_000_000_000)) {
                    $g[(string) $k] = $v;
                }
            }
            $s['rgone'] = $g;
        }
        if (array_key_exists('rv', $s)) {
            $rv = [];
            $latest = self::dayStart($now, self::BOX_DAYS[count(self::BOX_DAYS) - 1] + 1);
            foreach (self::isObj($s['rv']) ? $s['rv'] : [] as $k => $e) {
                if ($k === '' || ! self::isObj($e) || ! self::intIn($e['box'] ?? null, 0, count(self::BOX_DAYS) - 1) || ! self::intIn($e['due'] ?? null, 0, 8_640_000_000_000_000) || ! self::intIn($e['n'] ?? null, 0, 10000)) {
                    continue;
                }
                $x = ['box' => $e['box'], 'due' => min($e['due'], $latest), 'n' => $e['n']];
                if (self::intIn($e['t'] ?? null, 1, 8_640_000_000_000_000)) {
                    $x['t'] = $e['t'];
                }
                if (is_array($e['q'] ?? null) && array_is_list($e['q'])) {
                    $q = array_slice(self::uniq(array_values(array_filter($e['q'], fn ($t) => is_string($t) && $t !== '' && mb_strlen($t) <= 400))), -self::MISS_KEEP);
                    if ($q) {
                        $x['q'] = $q;
                    }
                }
                $rv[(string) $k] = $x;
            }
            $g = $s['rgone'] ?? [];
            foreach ($rv as $k => $e) {
                if (isset($e['t']) && isset($g[$k]) && $g[$k] >= $e['t']) {
                    unset($rv[$k]);
                }
            }
            if ($rv) {
                $s['rv'] = $rv;
            } else {
                unset($s['rv']);
            }
        }

        return $s;
    }

    public static function schedule(?array $entry, string $outcome, int $now): ?array
    {
        $n = min(10000, ($entry['n'] ?? 0) + 1);
        if ($outcome === 'weak' || $outcome === 'fail') {
            $box = 0;
        } elseif ($outcome === 'strong') {
            $box = 1;
        } elseif ($outcome === 'pass') {
            $box = ($entry ? $entry['box'] : 0) + 1;
            if ($box >= count(self::BOX_DAYS)) {
                return null;
            }
        } else {
            return $entry;
        }
        $e = ['box' => $box, 'due' => self::dayStart($now, self::BOX_DAYS[$box]), 'n' => $n, 't' => $now];
        if ($entry && ! empty($entry['q'])) {
            $e['q'] = $entry['q'];
        }

        return $e;
    }

    public static function withQ(?array $entry, array $missed, array $right): ?array
    {
        if (! $entry) {
            return null;
        }
        $q = array_slice(self::uniq(array_merge(array_values(array_filter($entry['q'] ?? [], fn ($t) => ! in_array($t, $right, true))), $missed)), -self::MISS_KEEP);
        $e = ['box' => $entry['box'], 'due' => $entry['due'], 'n' => $entry['n']];
        if (! empty($entry['t'])) {
            $e['t'] = $entry['t'];
        }
        if ($q) {
            $e['q'] = $q;
        }

        return $e;
    }

    /**
     * loop.js plan(): $items = [['q' => text, 'from' => lesson|null, 'g' => bool], ...] (the originals, in order), $first = [bool, ...].
     * $events receives [time, lesson, 'set'|'del', entry] for every change of the queue.
     */
    public static function plan(array $S, string $mode, ?string $key, bool $record, array $items, array $first, int $now, array &$events): array
    {
        $N = self::normalize($S, $now);
        $ok = count(array_filter($first, fn ($f) => $f === true));
        $pc = $items ? (int) round(100 * $ok / count($items)) : 0;
        if ($key !== null && $record) {
            $N['done'] = self::isObj($N['done'] ?? null) ? $N['done'] : [];
            $N['done'][$key] = max(self::num($N['done'][$key] ?? null) ? $N['done'][$key] : 0, $pc);
        }
        $rv = $N['rv'] ?? [];
        $gone = $N['rgone'] ?? [];
        $sig = fn ($x) => json_encode([$x['box'], $x['due'], $x['n'], $x['q'] ?? []]);
        // a change of the missed questions alone keeps `t` (R10 P1-1); an entry added again after its removal gets a time after it
        $put = function (string $id, ?array $e) use (&$rv, &$gone, $now, &$events, $sig) {
            $old = $rv[$id] ?? null;
            if ($e) {
                if ($old && $sig($old) === $sig($e)) {
                    return;
                }
                $keep = $old && $old['box'] === $e['box'] && $old['due'] === $e['due'] && $old['n'] === $e['n'] && ! empty($old['t']);
                $e['t'] = $keep ? $old['t'] : max($now, ($gone[$id] ?? 0) + 1);
                $rv[$id] = $e;
                $events[] = [$now, $id, 'set', $e];
            } elseif ($old) {
                unset($rv[$id]);
                $gone[$id] = $now;
                $events[] = [$now, $id, 'del', null];
            }
        };
        $missed = [];
        $right = [];
        foreach ($items as $i => $x) {
            $id = $x['from'] ?? ($mode === 'lesson' ? $key : null);
            if ($id === null) {
                continue;
            }
            if (($first[$i] ?? null) === true) {
                $right[$id] ??= [];
                if (empty($x['g']) && is_string($x['q'] ?? null) && $x['q'] !== '') {
                    $right[$id][] = $x['q'];
                }
            } else {
                $missed[$id] ??= [];
                if (empty($x['g']) && is_string($x['q'] ?? null) && $x['q'] !== '') {
                    $missed[$id][] = $x['q'];
                }
            }
        }
        if ($mode === 'lesson' && $key !== null) {
            $e = $rv[$key] ?? null;
            $m = $missed[$key] ?? [];
            $r = $right[$key] ?? [];
            if ($pc < self::MASTERY) {
                $put($key, self::withQ(self::schedule($e, 'weak', $now), $m, $r));
            } elseif ($e) {
                if ($e['due'] <= $now) {
                    $put($key, self::withQ(self::schedule($e, 'pass', $now), $m, $r));
                } elseif ($e['box'] === 0) {
                    $put($key, self::withQ(self::schedule(null, 'strong', $now), array_merge(array_values(array_filter($e['q'] ?? [], fn ($t) => ! in_array($t, $r, true))), $m), $r));
                } else {
                    $put($key, self::withQ($e, $m, $r));
                }
            } elseif ($pc < 100) {
                $put($key, self::withQ(self::schedule(null, 'strong', $now), $m, $r));
            }
        } elseif ($mode === 'spaced') {
            foreach (array_keys($missed + $right) as $id) {
                $id = (string) $id;
                $put($id, self::withQ(self::schedule($rv[$id] ?? null, isset($missed[$id]) ? 'fail' : 'pass', $now), $missed[$id] ?? [], $right[$id] ?? []));
            }
        } elseif ($mode === 'mixed') {
            foreach ($missed as $id => $m) {
                $id = (string) $id;
                if (isset($N['done'][$id])) {
                    $e = $rv[$id] ?? null;
                    $put($id, self::withQ(self::schedule($e, $e ? 'fail' : 'weak', $now), $m, $right[$id] ?? []));
                }
            }
            foreach ($right as $id => $r) {
                $id = (string) $id;
                if (! isset($missed[$id]) && isset($rv[$id]['q'])) {
                    $put($id, self::withQ($rv[$id], [], $r));
                }
            }
        }
        if ($rv) {
            $N['rv'] = $rv;
        } else {
            unset($N['rv']);
        }
        $N['rgone'] = $gone;

        return ['next' => $N, 'pc' => $pc, 'firstOk' => $ok];
    }

    /** core.js finish() after plan(): log, xp, days, streak (both versions; the loop tags its log entries with `lp`). */
    public static function book(array $s, ?string $key, int $pc, int $xp, int $now, bool $review, bool $loop = true): array
    {
        $log = ['t' => $now, 'k' => $key ?? '', 'n' => 'درس', 'pc' => $pc];
        if ($review) {
            $log['review'] = true;
        }
        if ($loop) {
            $log['lp'] = 1;
        }
        $s['log'][] = $log;
        if (count($s['log']) > 200) {
            array_shift($s['log']);
        }
        $t = self::day($now);
        $s['xp'] += $xp;
        $s['days'][$t] = ($s['days'][$t] ?? 0) + $xp;
        if ($s['last'] !== $t) {
            $s['streak'] = $s['last'] === self::day($now - self::DAY) ? $s['streak'] + 1 : 1;
            $s['last'] = $t;
        }

        return $s;
    }

    /** core.js on main: finish() of a lesson quiz (70% best-ever rule, hearts drop on a miss), every other field kept. */
    public static function mainFinish(array $s, string $key, int $pc, int $misses, int $now): array
    {
        $s['done'][$key] = max($s['done'][$key] ?? 0, $pc);
        $s['hearts'] = max(0, ($s['hearts'] ?? 5) - $misses);
        $s['qs'] += 10;
        $s['ok'] += intdiv($pc, 10);

        return self::book($s, $key, $pc, intdiv($pc, 10) * 10, $now, false, false);
    }
}
