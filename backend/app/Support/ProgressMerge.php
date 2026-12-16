<?php

namespace App\Support;

/**
 * Two devices of one student: merge their progress instead of letting the newer upload replace the older one.
 *
 * Strategies, by key:
 * - `bustan_report_v1`: recursive merge (numbers keep the larger value).
 * - lesson engine blobs of grades 1–8 (`bustan_g*_v1` with a `done` map): engine().
 * - ui7 math apps (`abboud_math_v1`, `bustan_g6_math_v1`: skills/quizzes/points): curr().
 * - ui7 English apps (`bustan_g6_english_v1`, `bustan_g8_english_v1`: units/skills/xp/log): en().
 * - learner journal `bustan_journal_v1`: journal() (shared contract: per-device days, events, last).
 * - reading check `bk_mostawa_v1` and the G8 exam result `g8exam:u1u2:v1:last`.
 * Every other key (settings such as `en_rate`, `bustan_last`) keeps last-write-wins.
 *
 * Merges are idempotent (merging the same two blobs again changes nothing), because each device keeps
 * re-sending its own copy until it has pulled the merged one. So counters take the larger value (never a sum),
 * and lists are unioned as multisets (the larger count of each identical entry).
 * JSON objects stay objects: PHP decodes `{}` and `[]` alike, so object paths of both inputs are re-applied on output.
 */
class ProgressMerge
{
    public const CURR_KEYS = ['abboud_math_v1', 'bustan_g6_math_v1'];

    public const EN_KEYS = ['bustan_g6_english_v1', 'bustan_g8_english_v1'];

    public const JOURNAL_KEY = 'bustan_journal_v1';

    public const MOSTAWA_KEY = 'bk_mostawa_v1';

    public const EXAM_KEY = 'g8exam:u1u2:v1:last';

    /** ui7 skill status, worst to best. "locked" is derived by the app and never better than untested. */
    private const RANK = ['locked' => 0, 'untested' => 0, 'weak' => 1, 'learning' => 2, 'mastered' => 3];

    /** Merge $new into $old. $newIsNewer decides scalar fields that cannot be combined. Returns null when not mergeable. */
    public static function merge(string $key, ?string $old, ?string $new, bool $newIsNewer): ?string
    {
        if ($old === null || $new === null || $old === $new) {
            return null;
        }
        $a = json_decode($old, true);
        $b = json_decode($new, true);
        if (! is_array($a) || ! is_array($b) || array_is_list($a) || array_is_list($b)) {
            return null;
        }
        if ($key === 'bustan_report_v1') {
            $m = self::deep($a, $b, $newIsNewer);
        } elseif (in_array($key, self::CURR_KEYS, true)) {
            $m = self::curr($a, $b, $newIsNewer);
        } elseif (in_array($key, self::EN_KEYS, true)) {
            $m = self::en($a, $b, $newIsNewer);
        } elseif ($key === self::JOURNAL_KEY) {
            $m = self::journal($a, $b, $newIsNewer);
        } elseif ($key === self::MOSTAWA_KEY) {
            $m = self::mostawa($a, $b, $newIsNewer);
        } elseif ($key === self::EXAM_KEY) {
            $m = self::later($a, $b, 'date', $newIsNewer);
        } elseif (preg_match('/^bustan_g\d+_[a-z]+_v1$/', $key) && is_array($a['done'] ?? null) && is_array($b['done'] ?? null)) {
            $m = self::engine($a, $b, $newIsNewer);
        } else {
            return null;
        }
        $objects = [];
        self::objectPaths(json_decode($old), '', $objects);
        self::objectPaths(json_decode($new), '', $objects);

        return json_encode(self::asObjects($m, '', $objects), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** core.js blob: per-lesson best score, union of seen/days/achievements/log, counters keep the larger value. */
    private static function engine(array $a, array $b, bool $newIsNewer): array
    {
        $out = $newIsNewer ? array_replace($a, $b) : array_replace($b, $a);
        foreach (['xp', 'qs', 'ok', 'rounds'] as $f) {
            if (is_numeric($a[$f] ?? null) && is_numeric($b[$f] ?? null)) {
                $out[$f] = max($a[$f], $b[$f]);
            }
        }
        foreach (['done', 'seen', 'days', 'completed', 'labn', 'std'] as $f) {
            if (is_array($a[$f] ?? null) && is_array($b[$f] ?? null)) {
                $out[$f] = self::deep($a[$f], $b[$f], $newIsNewer);
            }
        }
        foreach (['ach', 'log'] as $f) {
            if (is_array($a[$f] ?? null) && is_array($b[$f] ?? null) && array_is_list($a[$f]) && array_is_list($b[$f])) {
                $out[$f] = self::union($a[$f], $b[$f]);
            }
        }

        return $out;
    }

    /**
     * ui7 math app (g6/math/app.js and g8/math/app.js, `fresh()` and `norm()`): {name, created, points, streak, lastDay, time,
     * skills{id:{status,att,cor,best,time,run,lastAt,unlocked}}, mis{m:{n,skills}}, diag{date,…}|null, quizzes[{id,date,score,n}], sessions[],
     * hearts, hLost, ach{id:isoDate}, daily{date,n}, goal, review{id:{box,due,n,mis}}, games{k:best}, dch{date,done,score}|null, labs{k:n}, reviewed}.
     */
    private static function curr(array $a, array $b, bool $newIsNewer): array
    {
        $out = $newIsNewer ? array_replace($a, $b) : array_replace($b, $a);
        foreach (['points', 'time', 'reviewed'] as $f) {
            self::maxField($out, $a, $b, $f);
        }
        self::streak($out, $a, $b, 'lastDay');
        if (is_string($a['created'] ?? null) && is_string($b['created'] ?? null)) {
            $out['created'] = min($a['created'], $b['created']);
        }
        if (self::isMap($a['skills'] ?? null) && self::isMap($b['skills'] ?? null)) {
            $skills = $a['skills'];
            foreach ($b['skills'] as $id => $s) {
                $skills[$id] = isset($skills[$id]) && is_array($skills[$id]) && is_array($s) ? self::skill($skills[$id], $s, $newIsNewer) : ($skills[$id] ?? $s);
            }
            $out['skills'] = $skills;
        }
        foreach (['mis', 'review', 'games', 'labs'] as $f) {
            if (self::isMap($a[$f] ?? null) && self::isMap($b[$f] ?? null)) {
                $out[$f] = self::maxDeep($a[$f], $b[$f], $newIsNewer);
            }
        }
        if (self::isMap($a['ach'] ?? null) && self::isMap($b['ach'] ?? null)) {
            $ach = $a['ach'];
            foreach ($b['ach'] as $id => $when) {
                $ach[$id] = isset($ach[$id]) && is_string($ach[$id]) && is_string($when) ? min($ach[$id], $when) : ($ach[$id] ?? $when);
            }
            $out['ach'] = $ach;
        }
        foreach (['quizzes', 'sessions'] as $f) {
            if (self::isList($a[$f] ?? null) && self::isList($b[$f] ?? null)) {
                $out[$f] = self::bag($a[$f], $b[$f], ['t', 'date']);
            }
        }
        foreach (['daily', 'dch'] as $f) {
            if (is_array($a[$f] ?? null) || is_array($b[$f] ?? null)) {
                $out[$f] = self::sameDay($a[$f] ?? null, $b[$f] ?? null, 'date', $newIsNewer);
            }
        }
        if (is_array($a['diag'] ?? null) || is_array($b['diag'] ?? null)) {
            $out['diag'] = self::later($a['diag'] ?? null, $b['diag'] ?? null, 'date', $newIsNewer);
        }

        return $out;
    }

    /** One ui7 skill: best status, larger counters, unlocked if either device unlocked it. */
    private static function skill(array $a, array $b, bool $newIsNewer): array
    {
        $out = $newIsNewer ? array_replace($a, $b) : array_replace($b, $a);
        $sa = is_string($a['status'] ?? null) ? $a['status'] : 'untested';
        $sb = is_string($b['status'] ?? null) ? $b['status'] : 'untested';
        $ra = self::RANK[$sa] ?? 0;
        $rb = self::RANK[$sb] ?? 0;
        if ($ra !== $rb) {
            $out['status'] = $ra > $rb ? $sa : $sb;
        }
        foreach (['att', 'cor', 'best', 'time', 'run', 'lastAt'] as $f) {
            self::maxField($out, $a, $b, $f);
        }
        if (! empty($a['unlocked']) || ! empty($b['unlocked'])) {
            $out['unlocked'] = true;
        }

        return $out;
    }

    /**
     * ui7 English app (g6/english/app.js and g8/english/app.js, `blank()`): {v, xp, streak, lastDay, min,
     * units{id:{lesson, prac{n,ok}, quiz{best,last,n}, speak{n,best}}}, skills{k:{n,ok}}, place{d,score,skills}|null,
     * wrong[{u,s,k,t}] (the app keeps 40), log[{d,u,m,ok,n}] (the app keeps 300)}.
     */
    private static function en(array $a, array $b, bool $newIsNewer): array
    {
        $out = $newIsNewer ? array_replace($a, $b) : array_replace($b, $a);
        foreach (['xp', 'min'] as $f) {
            self::maxField($out, $a, $b, $f);
        }
        self::streak($out, $a, $b, 'lastDay');
        if (self::isMap($a['units'] ?? null) && self::isMap($b['units'] ?? null)) {
            $units = $a['units'];
            foreach ($b['units'] as $id => $u) {
                if (! isset($units[$id]) || ! is_array($units[$id]) || ! is_array($u)) {
                    $units[$id] = $units[$id] ?? $u;

                    continue;
                }
                $m = self::maxDeep($units[$id], $u, $newIsNewer);
                // the last quiz score belongs to the device that took more quizzes (the newer upload on a tie)
                $qa = $units[$id]['quiz'] ?? null;
                $qb = $u['quiz'] ?? null;
                if (is_array($qa) && is_array($qb) && array_key_exists('last', $qa) && array_key_exists('last', $qb)) {
                    $na = (int) ($qa['n'] ?? 0);
                    $nb = (int) ($qb['n'] ?? 0);
                    $m['quiz']['last'] = $na === $nb ? ($newIsNewer ? $qb['last'] : $qa['last']) : ($na > $nb ? $qa['last'] : $qb['last']);
                }
                $units[$id] = $m;
            }
            $out['units'] = $units;
        }
        if (self::isMap($a['skills'] ?? null) && self::isMap($b['skills'] ?? null)) {
            $out['skills'] = self::maxDeep($a['skills'], $b['skills'], $newIsNewer);
        }
        if (is_array($a['place'] ?? null) || is_array($b['place'] ?? null)) {
            $out['place'] = self::later($a['place'] ?? null, $b['place'] ?? null, 'd', $newIsNewer);
        }
        if (self::isList($a['wrong'] ?? null) && self::isList($b['wrong'] ?? null)) {
            // one entry per (unit, skill), the most recent mistake kept, oldest first, at most 40 like the app
            $w = [];
            foreach (array_merge($a['wrong'], $b['wrong']) as $x) {
                if (! is_array($x)) {
                    continue;
                }
                $id = json_encode([$x['u'] ?? null, $x['s'] ?? null]);
                if (! isset($w[$id]) || (float) ($x['t'] ?? 0) > (float) ($w[$id]['t'] ?? 0)) {
                    $w[$id] = $x;
                }
            }
            $w = array_values($w);
            usort($w, fn ($x, $y) => ((float) ($x['t'] ?? 0)) <=> ((float) ($y['t'] ?? 0)));
            $out['wrong'] = array_slice($w, -40);
        }
        if (self::isList($a['log'] ?? null) && self::isList($b['log'] ?? null)) {
            $out['log'] = array_slice(self::bag($a['log'], $b['log'], ['d']), -300);
        }

        return $out;
    }

    /**
     * Learner journal (shared contract): each device writes only days[date][its id]; the merge keeps the per-(date, device) max of
     * stars/lessons/answers and the union of subjects; events are unioned by (t, dev, type, subject, lesson), newest 300; last has the larger t.
     */
    private static function journal(array $a, array $b, bool $newIsNewer): array
    {
        $out = $newIsNewer ? array_replace($a, $b) : array_replace($b, $a);
        if (is_numeric($a['version'] ?? null) || is_numeric($b['version'] ?? null)) {
            $out['version'] = max((int) ($a['version'] ?? 1), (int) ($b['version'] ?? 1));
        }
        if (isset($a['days']) || isset($b['days'])) {
            // (any array: a device id such as "0" decodes like a list index)
            $days = is_array($a['days'] ?? null) ? $a['days'] : [];
            foreach ((is_array($b['days'] ?? null) ? $b['days'] : []) as $date => $devs) {
                if (! is_array($devs)) {
                    continue;
                }
                $have = is_array($days[$date] ?? null) ? $days[$date] : [];
                foreach ($devs as $dev => $e) {
                    if (! is_array($e)) {
                        continue;
                    }
                    $o = is_array($have[$dev] ?? null) ? $have[$dev] : [];
                    $m = $newIsNewer ? array_replace($o, $e) : array_replace($e, $o);
                    foreach (['stars', 'lessons', 'answers'] as $f) {
                        if (is_numeric($o[$f] ?? null) || is_numeric($e[$f] ?? null)) {
                            $m[$f] = max((int) ($o[$f] ?? 0), (int) ($e[$f] ?? 0));
                        }
                    }
                    if (is_array($o['subjects'] ?? null) || is_array($e['subjects'] ?? null)) {
                        $m['subjects'] = array_values(array_unique(array_merge(
                            array_values(array_filter((array) ($o['subjects'] ?? []), 'is_string')),
                            array_values(array_filter((array) ($e['subjects'] ?? []), 'is_string')),
                        )));
                    }
                    $have[$dev] = $m;
                }
                $days[$date] = $have;
            }
            ksort($days, SORT_STRING);
            $out['days'] = $days;
        }
        if (is_array($a['events'] ?? null) || is_array($b['events'] ?? null)) {
            $ev = [];
            foreach (array_merge(self::isList($a['events'] ?? null) ? $a['events'] : [], self::isList($b['events'] ?? null) ? $b['events'] : []) as $e) {
                if (is_array($e)) {
                    $ev[json_encode([$e['t'] ?? null, $e['dev'] ?? null, $e['type'] ?? null, $e['subject'] ?? null, $e['lesson'] ?? null])] ??= $e;
                }
            }
            $ev = array_values($ev);
            usort($ev, fn ($x, $y) => ((float) ($x['t'] ?? 0)) <=> ((float) ($y['t'] ?? 0)));
            $out['events'] = array_slice($ev, -300);
        }
        if (is_array($a['last'] ?? null) || is_array($b['last'] ?? null)) {
            $out['last'] = self::later($a['last'] ?? null, $b['last'] ?? null, 't', $newIsNewer);
        }

        return $out;
    }

    /** mostawa/mostawa.js: {name, grade, history[{at, code, …}] (the page keeps 10)}. History of both devices by time, last 10. */
    private static function mostawa(array $a, array $b, bool $newIsNewer): array
    {
        $out = $newIsNewer ? array_replace($a, $b) : array_replace($b, $a);
        if (self::isList($a['history'] ?? null) && self::isList($b['history'] ?? null)) {
            $h = [];
            foreach (array_merge($a['history'], $b['history']) as $e) {
                if (is_array($e)) {
                    $h[json_encode([$e['at'] ?? null, $e['code'] ?? null])] ??= $e;
                }
            }
            $h = array_values($h);
            usort($h, fn ($x, $y) => ((float) ($x['at'] ?? 0)) <=> ((float) ($y['at'] ?? 0)));
            $out['history'] = array_slice($h, -10);
        }

        return $out;
    }

    /** Of two records, the one with the larger time/date field; a missing record or field loses; a tie goes to the newer upload. */
    private static function later(mixed $a, mixed $b, string $field, bool $newIsNewer): mixed
    {
        if (! is_array($a) || ! is_array($b)) {
            return is_array($a) ? $a : (is_array($b) ? $b : ($newIsNewer ? $b : $a));
        }
        $ta = $a[$field] ?? null;
        $tb = $b[$field] ?? null;
        if ($ta === null || $tb === null || $ta === $tb) {
            if ($ta === null && $tb !== null) {
                return $b;
            }
            if ($tb === null && $ta !== null) {
                return $a;
            }

            return $newIsNewer ? $b : $a;
        }
        $cmp = is_numeric($ta) && is_numeric($tb) ? ($ta <=> $tb) : strcmp((string) $ta, (string) $tb);

        return $cmp > 0 ? $a : $b;
    }

    /** {date, …} records of one day (daily goal, daily challenge): the later day wins; on the same day numbers keep the larger value. */
    private static function sameDay(mixed $a, mixed $b, string $field, bool $newIsNewer): mixed
    {
        if (self::isMap($a) && self::isMap($b) && ($a[$field] ?? null) === ($b[$field] ?? null)) {
            return self::maxDeep($a, $b, $newIsNewer);
        }

        return self::later($a, $b, $field, $newIsNewer);
    }

    /** The streak belongs to the device that played on the later day; on the same day the larger streak is kept. */
    private static function streak(array &$out, array $a, array $b, string $dayField): void
    {
        $da = is_string($a[$dayField] ?? null) && $a[$dayField] !== '' ? $a[$dayField] : null;
        $db = is_string($b[$dayField] ?? null) && $b[$dayField] !== '' ? $b[$dayField] : null;
        if ($da === null && $db === null) {
            return;
        }
        if ($da === $db) {
            self::maxField($out, $a, $b, 'streak');

            return;
        }
        $w = $db === null || ($da !== null && strcmp($da, $db) > 0) ? $a : $b;
        $out[$dayField] = $w[$dayField];
        if (array_key_exists('streak', $w)) {
            $out['streak'] = $w['streak'];
        }
    }

    /** $out[$f] = the larger number of the two sides; a side without a number does not count. */
    private static function maxField(array &$out, array $a, array $b, string $f): void
    {
        $x = $a[$f] ?? null;
        $y = $b[$f] ?? null;
        $nx = is_int($x) || is_float($x);
        $ny = is_int($y) || is_float($y);
        if ($nx && $ny) {
            $out[$f] = max($x, $y);
        } elseif ($nx) {
            $out[$f] = $x;
        } elseif ($ny) {
            $out[$f] = $y;
        }
    }

    /** Recursive: numbers → max (null never beats a value), booleans → or, maps → key union, lists → multiset union, other scalars → the newer side. */
    private static function maxDeep(array $a, array $b, bool $newIsNewer): array
    {
        if (array_is_list($a) && array_is_list($b)) {
            return self::bag($a, $b, ['t', 'date', 'd']);
        }
        $out = $a;
        foreach ($b as $k => $v) {
            if (! array_key_exists($k, $a) || $a[$k] === null) {
                $out[$k] = $v;
            } elseif ($v === null) {
                continue;
            } elseif (is_array($a[$k]) && is_array($v) && $a[$k] !== [] && $v !== [] && array_is_list($a[$k]) === array_is_list($v)) {
                $out[$k] = self::maxDeep($a[$k], $v, $newIsNewer);
            } elseif ((is_int($a[$k]) || is_float($a[$k])) && (is_int($v) || is_float($v))) {
                $out[$k] = max($a[$k], $v);
            } elseif (is_bool($a[$k]) && is_bool($v)) {
                $out[$k] = $a[$k] || $v;
            } elseif (is_array($a[$k]) && $a[$k] === []) {
                $out[$k] = $v;
            } elseif (! (is_array($v) && $v === [])) {
                $out[$k] = $newIsNewer ? $v : $a[$k];
            }
        }

        return $out;
    }

    /** Recursive: numbers → max, maps → key union, lists → union, other scalars → the newer side. */
    private static function deep(array $a, array $b, bool $newIsNewer): array
    {
        if (array_is_list($a) && array_is_list($b)) {
            return self::union($a, $b);
        }
        $out = $a;
        foreach ($b as $k => $v) {
            if (! array_key_exists($k, $a)) {
                $out[$k] = $v;
            } elseif (is_array($a[$k]) && is_array($v) && $a[$k] !== [] && $v !== [] && array_is_list($a[$k]) === array_is_list($v)) {
                $out[$k] = self::deep($a[$k], $v, $newIsNewer);
            } elseif ((is_int($a[$k]) || is_float($a[$k])) && (is_int($v) || is_float($v))) {
                $out[$k] = max($a[$k], $v);
            } elseif (is_array($a[$k]) && $a[$k] === []) {
                $out[$k] = $v;
            } elseif (! (is_array($v) && $v === [])) {
                $out[$k] = $newIsNewer ? $v : $a[$k];
            }
        }

        return $out;
    }

    /**
     * Multiset union: each distinct entry appears as often as on the side that has it more often, so merging again changes nothing
     * and two identical results on one device (same quiz, same score) are not collapsed. Stable sort by the first time field present.
     */
    private static function bag(array $a, array $b, array $timeFields): array
    {
        $count = [];
        $out = [];
        foreach ($a as $x) {
            $h = json_encode($x);
            $count[$h] = ($count[$h] ?? 0) + 1;
            $out[] = $x;
        }
        $seen = [];
        foreach ($b as $x) {
            $h = json_encode($x);
            $seen[$h] = ($seen[$h] ?? 0) + 1;
            if ($seen[$h] > ($count[$h] ?? 0)) {
                $out[] = $x;
            }
        }
        $tf = null;
        foreach ($timeFields as $f) {
            foreach ($out as $x) {
                if (is_array($x) && isset($x[$f])) {
                    $tf = $f;
                    break 2;
                }
            }
        }
        if ($tf === null) {
            return $out;
        }
        $idx = array_keys($out);
        usort($idx, function ($i, $j) use ($out, $tf) {
            $x = is_array($out[$i]) ? ($out[$i][$tf] ?? '') : '';
            $y = is_array($out[$j]) ? ($out[$j][$tf] ?? '') : '';
            $c = is_numeric($x) && is_numeric($y) ? ($x <=> $y) : strcmp(is_scalar($x) ? (string) $x : '', is_scalar($y) ? (string) $y : '');

            return $c ?: $i <=> $j;
        });

        return array_map(fn ($i) => $out[$i], $idx);
    }

    /** Union of two lists without duplicates; entries with a time field "t" stay in time order; at most 200 like the client. */
    private static function union(array $a, array $b): array
    {
        $seen = [];
        $out = [];
        foreach (array_merge($a, $b) as $x) {
            $h = json_encode($x);
            if (! isset($seen[$h])) {
                $seen[$h] = true;
                $out[] = $x;
            }
        }
        if ($out && is_array($out[0]) && isset($out[0]['t'])) {
            usort($out, fn ($x, $y) => ($x['t'] ?? 0) <=> ($y['t'] ?? 0));
            if (count($out) > 200) {
                $out = array_slice($out, -200); // the client keeps the last 200 log entries
            }
        }

        return $out;
    }

    private static function isMap(mixed $v): bool
    {
        return is_array($v) && ($v === [] || ! array_is_list($v));
    }

    private static function isList(mixed $v): bool
    {
        return is_array($v) && array_is_list($v);
    }

    /** Paths (by key, from the root) that are JSON objects in a decoded-as-objects document. */
    private static function objectPaths(mixed $v, string $path, array &$set): void
    {
        if ($v instanceof \stdClass) {
            $set[$path] = true;
            foreach (get_object_vars($v) as $k => $x) {
                self::objectPaths($x, $path.'/'.$k, $set);
            }
        } elseif (is_array($v)) {
            foreach ($v as $x) {
                self::objectPaths($x, $path.'/[]', $set);
            }
        }
    }

    /** Arrays at object paths are written back as JSON objects, so {} and {"0":…} never turn into [] on the client. */
    private static function asObjects(mixed $v, string $path, array $set): mixed
    {
        if (! is_array($v)) {
            return $v;
        }
        $list = array_is_list($v) && ! isset($set[$path]);
        foreach ($v as $k => $x) {
            $v[$k] = self::asObjects($x, $path.'/'.($list ? '[]' : $k), $set);
        }

        return isset($set[$path]) ? (object) $v : $v;
    }
}
