<?php

namespace Tests\Unit;

/**
 * A PHP port of the storage side of the grade 1–2 apps, for the merge simulations (EarlyProgressMergePropertyTest).
 * Three app versions:
 * - 'main':    g1/g2 early.js on main: {version, completed{id:{at,attempts}}, rounds, last}; every other field is dropped on save.
 * - 'loop':    early.js on claude/g1-learning-loop and claude/g2-learning-loop (normalize(), schedule(), plan()): adds best, plays,
 *              masteredAt and review{id:{box,due,n}}; removes an entry when it passes the last box; writes no change time and no
 *              removal marker, and drops unknown fields.
 * - 'patched': 'loop' plus the ui7 markers this branch proposes for those branches: every scheduled entry gets `t` (ms), a removal is
 *              recorded in `rgone{id:ms}`, `rgone` is written (empty at first) by every finished session, and normalize() keeps `t`
 *              and `rgone` (also when empty). Built on claude/g1-learning-loop (0786f93f) and claude/g2-learning-loop (f83a519f), and
 *              cross-checked against those early.js files by ClientModelFixtureTest (fixtures from tests/client-model-fixtures.cjs).
 * Days start at UTC midnight here (the apps use the device's local midnight).
 */
final class EarlyClientModel
{
    public const MASTERY = 80;

    public const BOX_DAYS = [1, 3, 7];

    public const DAY = 86_400_000;

    public static function dayStart(int $now, int $days): int
    {
        return intdiv($now, self::DAY) * self::DAY + $days * self::DAY;
    }

    public static function iso(int $ms): string
    {
        return gmdate('Y-m-d\TH:i:s', intdiv($ms, 1000)).'.'.sprintf('%03d', $ms % 1000).'Z';
    }

    public static function fresh(): array
    {
        return ['version' => 1, 'completed' => [], 'rounds' => 0, 'last' => null];
    }

    private static function intIn(mixed $v, int $min, int $max): bool
    {
        return is_int($v) && $v >= $min && $v <= $max;
    }

    /** normalize(raw, ids, now) of the given app version. */
    public static function normalize(?string $raw, array $ids, int $now, string $kind): array
    {
        $in = $raw === null ? null : json_decode($raw, true);
        $out = self::fresh();
        if (! is_array($in) || ($in['version'] ?? null) !== 1) {
            return $out;
        }
        $recs = is_array($in['completed'] ?? null) ? $in['completed'] : [];
        foreach ($ids as $id) {
            $r = $recs[$id] ?? null;
            if (is_array($r) && is_string($r['at'] ?? null) && self::intIn($r['attempts'] ?? null, 1, 10000)) {
                $rec = ['at' => $r['at'], 'attempts' => $r['attempts']];
                if ($kind !== 'main') {
                    if (self::intIn($r['best'] ?? null, 0, 100)) {
                        $rec['best'] = $r['best'];
                    }
                    if (self::intIn($r['plays'] ?? null, 1, 10000)) {
                        $rec['plays'] = $r['plays'];
                    }
                    if (is_string($r['masteredAt'] ?? null)) {
                        $rec['masteredAt'] = $r['masteredAt'];
                    }
                }
                $out['completed'][$id] = $rec;
            }
        }
        if (self::intIn($in['rounds'] ?? null, 0, 100000)) {
            $out['rounds'] = $in['rounds'];
        }
        if (in_array($in['last'] ?? null, $ids, true)) {
            $out['last'] = $in['last'];
        }
        if ($kind === 'main') {
            return $out;
        }
        $latest = self::dayStart($now, self::BOX_DAYS[count(self::BOX_DAYS) - 1] + 1);
        $rev = is_array($in['review'] ?? null) ? $in['review'] : [];
        $kept = [];
        foreach ($ids as $id) {
            $e = $rev[$id] ?? null;
            if (is_array($e) && self::intIn($e['box'] ?? null, 0, count(self::BOX_DAYS) - 1) && is_int($e['due'] ?? null) && self::intIn($e['n'] ?? null, 0, 10000)) {
                $k = ['box' => $e['box'], 'due' => min($e['due'], $latest), 'n' => $e['n']];
                if ($kind === 'patched' && is_int($e['t'] ?? null)) {
                    $k['t'] = $e['t'];
                }
                $kept[$id] = $k;
            }
        }
        if ($kept) {
            $out['review'] = $kept;
        }
        if ($kind === 'patched' && is_array($in['rgone'] ?? null)) {
            $out['rgone'] = array_filter($in['rgone'], 'is_int'); // kept even when empty: it says this app version records removals
        }

        return $out;
    }

    /** schedule(entry, outcome, now): the next entry, or null when the lesson leaves the queue. */
    public static function schedule(?array $e, string $outcome, int $now, string $kind): ?array
    {
        $n = min(10000, ($e['n'] ?? 0) + 1);
        if ($outcome === 'weak' || $outcome === 'fail') {
            $box = 0;
        } elseif ($outcome === 'strong') {
            $box = 1;
        } else {
            $box = ($e ? $e['box'] : 0) + 1;
            if ($box >= count(self::BOX_DAYS)) {
                return null;
            }
        }
        $r = ['box' => $box, 'due' => self::dayStart($now, self::BOX_DAYS[$box]), 'n' => $n];
        if ($kind === 'patched') {
            $r['t'] = $now;
        }

        return $r;
    }

    /**
     * plan(state, o) for one finished session. $mode: lesson | adventure | review. $points: the lesson score; $missed: lessons with a
     * missed question (adventure, review); $picked: the lessons a review session covered. Returns the next state.
     * $events receives [id, 'set'|'del', entry] for every queue change, for the oracle.
     */
    public static function plan(array $s, string $mode, int $now, string $kind, array $ids, ?string $lesson, int $points, array $missed, array $picked, int $attempts, array &$events): array
    {
        $next = $s;
        if ($kind === 'main') {
            if ($mode === 'adventure') {
                $next['rounds'] = min(100000, $next['rounds'] + 1);
            } elseif ($mode === 'lesson') {
                $next['last'] = $lesson;
                $next['completed'][$lesson] ??= ['at' => self::iso($now), 'attempts' => max(1, min(10000, $attempts))];
            }

            return $next;
        }
        $review = $next['review'] ?? [];
        if ($kind === 'patched') {
            $next['rgone'] ??= []; // every saved session says that this app version records removals
        }
        $put = function (string $id, ?array $e) use (&$review, &$next, &$events, $now, $kind) {
            if ($e) {
                $review[$id] = $e;
                $events[] = [$id, 'set', $e];
            } elseif (isset($review[$id])) {
                unset($review[$id]);
                $events[] = [$id, 'del', null];
                if ($kind === 'patched') {
                    $next['rgone'][$id] = $now;
                }
            }
        };
        if ($mode === 'adventure') {
            $next['rounds'] = min(100000, $next['rounds'] + 1);
            foreach ($missed as $id) {
                if (isset($next['completed'][$id])) {
                    $put($id, self::schedule($review[$id] ?? null, isset($review[$id]) ? 'fail' : 'weak', $now, $kind));
                }
            }
        } elseif ($mode === 'review') {
            foreach ($picked as $id) {
                $put($id, self::schedule($review[$id] ?? null, in_array($id, $missed, true) ? 'fail' : 'pass', $now, $kind));
            }
        } else {
            $id = $lesson;
            $next['last'] = $id;
            $rec = $next['completed'][$id] ?? ['at' => self::iso($now), 'attempts' => max(1, min(10000, $attempts))];
            $rec['best'] = max(is_int($rec['best'] ?? null) ? $rec['best'] : 0, $points);
            $rec['plays'] = min(10000, ($rec['plays'] ?? 0) + 1);
            if ($rec['best'] >= self::MASTERY && ! isset($rec['masteredAt'])) {
                $rec['masteredAt'] = self::iso($now);
            }
            $next['completed'][$id] = $rec;
            $e = $review[$id] ?? null;
            if ($points < self::MASTERY) {
                $put($id, self::schedule($e, 'weak', $now, $kind));
            } elseif ($e) {
                if ($e['due'] <= $now) {
                    $put($id, self::schedule($e, 'pass', $now, $kind));
                } elseif ($e['box'] === 0) {
                    $put($id, self::schedule(null, 'strong', $now, $kind));
                }
            } elseif ($points < 100) {
                $put($id, self::schedule(null, 'strong', $now, $kind));
            }
        }
        if ($review) {
            $next['review'] = $review;
        } else {
            unset($next['review']);
        }

        return $next;
    }

    /** Lessons in the queue that are due (dueList), earliest first. */
    public static function due(array $s, int $now): array
    {
        $d = array_filter($s['review'] ?? [], fn ($e) => $e['due'] <= $now);
        uasort($d, fn ($x, $y) => $x['due'] <=> $y['due']);

        return array_map('strval', array_keys($d));
    }

    /** JSON as the app writes it (empty maps stay objects). */
    public static function enc(array $s): string
    {
        foreach (['completed', 'review', 'rgone'] as $f) {
            if (array_key_exists($f, $s) && $s[$f] === []) {
                $s[$f] = new \stdClass;
            }
        }

        return json_encode($s, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
