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
 * - grades 1–2 (`bustan_g1_*_v1`, `bustan_g2_*_v1`, early.js: version 1 with `completed`): early().
 * - grade 3 (`bustan_g3_*_v1`, g3/shared/core.js: `done`, xp, streak, log…): g3().
 * Every other key (settings such as `en_rate`, `bustan_last`) keeps last-write-wins.
 *
 * Merges are idempotent (merging the same two blobs again changes nothing), because each device keeps
 * re-sending its own copy until it has pulled the merged one. So counters are never summed blindly: they take the larger value, or,
 * where the app records each device's share in `cnt`, the shares are added (see counters()). Lists are unioned as multisets (the
 * larger count of each identical entry).
 *
 * Only data that can only grow is unioned (mastery, best scores, quizzes, achievements, logs). Data the apps shrink on purpose
 * (the ui7 math review queue, the ui7 English mistake list) is merged per entry with the entry's change time `t` and the
 * deletion times the apps record (`rgone`, `wfix`), so a finished review or a corrected mistake stays gone (see queue()). The grade 1–3
 * review queues use the same `t` and `rgone` when the app writes them, and otherwise the day an entry was scheduled and the rule
 * that only an entry in the last box can leave the queue (see lessonQueue()).
 * The practice run (reset to 0 on a wrong answer) comes from the side with more attempts. A parent's «مسح» of a ui7 math blob writes a
 * larger `epoch`; a fresh reset replaces the other side whole, an old one is merged like any upload (see resetWins()).
 *
 * Points earned on two devices offline are added (380 + 130 on each gives 640): COUNTERS lists the counters profiles.js tracks per
 * device. Known limitation: counters without a share (attempts per skill, words, labs) and everything written by an app version
 * from before `cnt` still take the larger value; nothing mastered or recorded is lost.
 * JSON objects stay objects: PHP decodes `{}` and `[]` alike, so object paths of both inputs are re-applied on output.
 */
class ProgressMerge
{
    public const CURR_KEYS = ['abboud_math_v1', 'bustan_g6_math_v1'];

    public const EN_KEYS = ['bustan_g6_english_v1', 'bustan_g8_english_v1'];

    public const JOURNAL_KEY = 'bustan_journal_v1';

    /** ui7 skill status, worst to best. "locked" is derived by the app and never better than untested. */
    private const RANK = ['locked' => 0, 'untested' => 0, 'weak' => 1, 'learning' => 2, 'mastered' => 3];

    /**
     * How late a reset may reach the server and still replace the stored copy whole: its `epoch` (device time of the «مسح») may be at
     * most this much older than the stored copy's last change. Covers the 20-second sync rounds, short offline gaps and small clock
     * differences. A reset that arrives later than that, after another device kept playing, is merged instead: it must never wipe
     * progress made after it. The parent can repeat it; lost progress cannot be brought back.
     */
    public const RESET_GRACE_MS = 600_000;

    /**
     * Review boxes of the grade 1–3 learning loops (early.js BOX_DAYS: a lesson comes back after 1, 3, then 7 days and leaves the
     * queue when it passes the last box). An entry is `{box, due, n}`; `due` is the start of the device's day + BOX_DAYS[box] days,
     * so the day the entry was last scheduled is `due − BOX_DAYS[box]` days. That day orders two versions of one entry when the
     * client wrote no `t` (see lessonQueue()).
     */
    public const EARLY_BOX_DAYS = [1, 3, 7];

    private const DAY_MS = 86_400_000;

    /** Counters with per-device shares, as profiles.js countersOf() records them ('*' = every key, true = a counter). */
    private const COUNTERS = [
        'report' => ['subj' => ['*' => ['ms' => true, 'n' => true, 'ok' => true, 'days' => ['*' => true], 'dn' => ['*' => [0 => true, 1 => true]],
            'lessons' => ['*' => ['ms' => true, 'n' => true, 'ok' => true]]]]],
        'math' => ['points' => true, 'time' => true, 'reviewed' => true],
        'english' => ['xp' => true, 'min' => true],
        'core' => ['xp' => true, 'qs' => true, 'ok' => true, 'rounds' => true, 'days' => ['*' => true]],
    ];

    /**
     * Merge $new into $old. $newIsNewer decides scalar fields that cannot be combined. Returns null when not mergeable.
     * $oldUpdated is the stored copy's change time (client_updated_at; null: not known, any newer epoch wins) and $allowReset is
     * false for an import (first link of a device), whose epochs come from resets made while the device was not linked.
     */
    public static function merge(string $key, ?string $old, ?string $new, bool $newIsNewer, ?int $oldUpdated = null, bool $allowReset = true): ?string
    {
        if ($old === null || $new === null || $old === $new) {
            return null;
        }
        if ($key === Village::KEY) {
            return Village::merge($old, $new); // قريتي: union of build ops by id (Village.php)
        }
        if ($key === Village::LOG) {
            return Village::logMerge($old, $new); // قريتي: union of the game's answers by id
        }
        $a = json_decode($old, true);
        $b = json_decode($new, true);
        if (! is_array($a) || ! is_array($b) || array_is_list($a) || array_is_list($b)) {
            return null;
        }
        $staleReset = false;
        if (in_array($key, self::CURR_KEYS, true) && ($e = self::epochCmp($a, $b)) !== 0) {
            if ($e > 0) {
                return $old; // an upload that has not seen the stored reset: the reset stays
            }
            if (self::resetWins($b, $oldUpdated, $allowReset)) {
                return $new; // a fresh reset replaces the stored copy whole, never merged
            }
            $staleReset = true; // an old or imported epoch: merged below, and the stored epoch is kept
        }
        if ($key === 'bustan_report_v1') {
            $m = self::deep($a, $b, $newIsNewer);
        } elseif (in_array($key, self::CURR_KEYS, true)) {
            $m = self::curr($a, $b, $newIsNewer);
        } elseif (in_array($key, self::EN_KEYS, true)) {
            $m = self::en($a, $b, $newIsNewer);
        } elseif ($key === self::JOURNAL_KEY) {
            $m = self::journal($a, $b, $newIsNewer);
        } elseif (preg_match('/^bustan_g[12]_[a-z]+_v1$/', $key) && self::isEarly($a) && self::isEarly($b)) {
            $m = self::early($a, $b, $newIsNewer);
        } elseif (preg_match('/^bustan_g3_[a-z]+_v1$/', $key) && is_array($a['done'] ?? null) && is_array($b['done'] ?? null)) {
            $m = self::g3($a, $b, $newIsNewer);
        } elseif (preg_match('/^bustan_g\d+_[a-z]+_v1$/', $key) && is_array($a['done'] ?? null) && is_array($b['done'] ?? null)) {
            $m = self::engine($a, $b, $newIsNewer);
        } else {
            return null;
        }
        $m = self::counters($key, $a, $b, $m);
        if ($staleReset) {
            if (array_key_exists('epoch', $a)) {
                $m['epoch'] = $a['epoch'];
            } else {
                unset($m['epoch']);
            }
        }
        $objects = [];
        self::objectPaths(json_decode($old), '', $objects);
        self::objectPaths(json_decode($new), '', $objects);

        return json_encode(self::asObjects($m, '', $objects), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /**
     * True when $new replaces $old whole because of a fresh reset: the ui7 math apps write `epoch` (ms) only when a parent clears the
     * child's progress («مسح», with the child's name typed). Restoring a backup keeps the epoch the device already had, so it merges.
     * A blob without `epoch` counts as 0, so old blobs and old clients merge as before. Same arguments as merge().
     */
    public static function resets(string $key, ?string $old, ?string $new, ?int $oldUpdated = null, bool $allowReset = true): bool
    {
        if (! in_array($key, self::CURR_KEYS, true) || $old === null || $new === null || $old === $new) {
            return false;
        }
        $a = json_decode($old, true);
        $b = json_decode($new, true);

        return is_array($a) && is_array($b) && ! array_is_list($a) && ! array_is_list($b) && self::epochCmp($a, $b) < 0
            && self::resetWins($b, $oldUpdated, $allowReset);
    }

    /**
     * Whether the newer epoch of $b may replace the stored copy whole. Never on import. Otherwise only when the reset is not older
     * than the stored copy's last change by more than RESET_GRACE_MS: a stale epoch (a device that reset long ago, offline or before
     * it was linked) must not wipe what other devices did since.
     */
    private static function resetWins(array $b, ?int $oldUpdated, bool $allowReset): bool
    {
        if (! $allowReset) {
            return false;
        }

        return $oldUpdated === null || self::epochOf($b) + self::RESET_GRACE_MS >= $oldUpdated;
    }

    private static function epochOf(array $x): int|float
    {
        return is_int($x['epoch'] ?? null) || is_float($x['epoch'] ?? null) ? $x['epoch'] : 0;
    }

    /** <0 when $b has the larger reset epoch, >0 when $a has it, 0 when equal (a missing or non-numeric epoch is 0). */
    private static function epochCmp(array $a, array $b): int
    {
        return self::epochOf($a) <=> self::epochOf($b);
    }

    /** Which COUNTERS a key uses, or null (grades 1–2 have no points; the journal counts per device itself). */
    private static function countersOf(string $key): ?string
    {
        return match (true) {
            $key === 'bustan_report_v1' => 'report',
            in_array($key, self::CURR_KEYS, true) => 'math',
            in_array($key, self::EN_KEYS, true) => 'english',
            preg_match('/^bustan_g[3-8]_[a-z]+_v1$/', $key) === 1 => 'core',
            default => null,
        };
    }

    /**
     * Counters that only grow, added across devices. Next to the plain total each app save keeps `cnt: {device: {same shape: what this
     * device added}}`. total − all shares = the common base (progress from before `cnt`, or from an app version that does not write
     * shares), so for every counter: larger base + the larger count of each device. Each device only raises its own share, which makes
     * this idempotent, commutative and associative, and never less than either side. A counter without shares keeps the value the
     * strategy above chose (the larger one).
     */
    private static function counters(string $key, array $a, array $b, array $m): array
    {
        $kind = self::countersOf($key);
        $ca = self::isMap($a['cnt'] ?? null) ? array_filter($a['cnt'], 'is_array') : [];
        $cb = self::isMap($b['cnt'] ?? null) ? array_filter($b['cnt'], 'is_array') : [];
        if ($kind === null || (! $ca && ! $cb)) {
            return $m;
        }
        $spec = self::COUNTERS[$kind];
        $cnt = [];
        foreach (self::leaves($spec, $m) as $path) {
            $sa = $sb = $sum = 0;
            $shares = [];
            foreach (array_keys($ca + $cb) as $dev) {
                $x = max(0, self::num(self::at($ca[$dev] ?? null, $path)));
                $y = max(0, self::num(self::at($cb[$dev] ?? null, $path)));
                $sa += $x;
                $sb += $y;
                if (max($x, $y) > 0) {
                    $shares[$dev] = max($x, $y);
                    $sum += max($x, $y);
                }
            }
            if (! $shares) {
                continue;
            }
            $total = max(0, self::num(self::at($a, $path)) - $sa, self::num(self::at($b, $path)) - $sb) + $sum;
            self::put($m, $path, is_float($total) ? round($total, 4) : $total);
            foreach ($shares as $dev => $n) {
                self::put($cnt, [$dev, ...$path], $n, $spec);
            }
        }
        // the shared engine writes points and xp as mirrors of each other; the app's own field leads
        if ($kind === 'core' && isset($m['points'], $m['xp'])) {
            $m['points'] = $m['xp'];
        } elseif ($kind === 'math' && isset($m['points'], $m['xp'])) {
            $m['xp'] = $m['points'];
        }
        unset($m['cnt']);
        if ($cnt) {
            ksort($cnt, SORT_STRING);
            $m['cnt'] = $cnt; // last, where the app writes it
        }

        return $m;
    }

    /** Paths of the numeric counters of $spec present in $v. */
    private static function leaves(array $spec, mixed $v, array $path = []): array
    {
        $out = [];
        if (! is_array($v)) {
            return $out;
        }
        foreach (isset($spec['*']) ? array_keys($v) : array_keys($spec) as $k) {
            $c = $spec['*'] ?? $spec[$k];
            if ($c === true) {
                if (is_int($v[$k] ?? null) || is_float($v[$k] ?? null)) {
                    $out[] = [...$path, $k];
                }
            } else {
                array_push($out, ...self::leaves($c, $v[$k] ?? null, [...$path, $k]));
            }
        }

        return $out;
    }

    private static function at(mixed $v, array $path): mixed
    {
        foreach ($path as $k) {
            if (! is_array($v) || ! array_key_exists($k, $v)) {
                return null;
            }
            $v = $v[$k];
        }

        return $v;
    }

    /** Sets $path in $m. A day's answers `dn` are a pair [answered, correct]: both places are filled, so it stays a JSON list. */
    private static function put(array &$m, array $path, int|float $value, ?array $spec = null): void
    {
        $at = &$m;
        $last = array_pop($path);
        foreach ($path as $k) {
            if (! isset($at[$k]) || ! is_array($at[$k])) {
                $at[$k] = [];
            }
            $at = &$at[$k];
        }
        if ($spec !== null && is_int($last) && ($path[count($path) - 2] ?? null) === 'dn') {
            $at += [0 => 0, 1 => 0];
            ksort($at);
        }
        $at[$last] = $value;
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

    /** An early.js blob (g1/g2): `version` 1 and a `completed` map. Anything else (an old version, a broken value) keeps last-writer-wins. */
    private static function isEarly(array $x): bool
    {
        return ($x['version'] ?? null) === 1 && self::isMap($x['completed'] ?? null);
    }

    /**
     * Grades 1–2 (g1/shared/early.js and g2/shared/early.js): {version:1, completed{id:{at, attempts, best?, plays?, masteredAt?}}, rounds,
     * last, review?{id:{box, due, n, t?}}, rgone?{id:ms}}. `best`, `plays`, `masteredAt` and `review` come from the learning loop; old
     * app versions drop them on their next save, so a side without them has simply not seen them.
     * - completed: union. Per lesson: the first completion (`at`, with its `attempts`), best = max, plays = max, masteredAt = the
     *   earliest. A completion is never lost.
     * - rounds: max (a counter, not additive; see the class docblock). last: the newer side's lesson.
     * - review: per lesson, see lessonQueue(). Finished reviews recorded in `rgone` (same marker as the ui7 math app) stay finished.
     * - fields this merge does not know are kept (maps unioned, numbers max, booleans or, lists multiset-unioned, other values from
     *   the newer side), so a later app version's optional fields survive an older device's upload on the server.
     */
    private static function early(array $a, array $b, bool $newIsNewer): array
    {
        $out = self::maxDeep($a, $b, $newIsNewer);
        $out['version'] = 1;
        $ca = $a['completed'];
        $cb = $b['completed'];
        $done = $ca;
        foreach ($cb as $id => $r) {
            $done[$id] = array_key_exists($id, $done) ? self::completion($done[$id], $r, $newIsNewer) : $r;
        }
        $out['completed'] = $done; // rounds: maxDeep already keeps the larger count
        if (array_key_exists('last', $a) || array_key_exists('last', $b)) {
            $la = is_string($a['last'] ?? null) ? $a['last'] : null;
            $lb = is_string($b['last'] ?? null) ? $b['last'] : null;
            $out['last'] = $newIsNewer ? ($lb ?? $la) : ($la ?? $lb);
        }
        self::queueField($out, $a, $b, $newIsNewer, array_keys($ca), array_keys($cb), self::knowsEarlyQueue($a), self::knowsEarlyQueue($b));

        return $out;
    }

    /** One lesson's completion record: the first completion, the best score, the most plays, the first mastery; other fields kept. */
    private static function completion(mixed $x, mixed $y, bool $newIsNewer): mixed
    {
        if (! self::isMap($x) || ! self::isMap($y)) {
            return self::isMap($x) ? $x : (self::isMap($y) ? $y : ($newIsNewer ? $y : $x));
        }
        $out = self::maxDeep($x, $y, $newIsNewer);
        $tx = self::isoMs($x['at'] ?? null);
        $ty = self::isoMs($y['at'] ?? null);
        if ($tx !== null || $ty !== null) {
            // the record of the first completion keeps its `at` and `attempts` (taps in that session); a tie keeps the fewer taps
            $first = $ty === null || ($tx !== null && ($tx < $ty || ($tx === $ty && self::num($x['attempts'] ?? null) <= self::num($y['attempts'] ?? null)))) ? $x : $y;
            foreach (['at', 'attempts'] as $f) {
                if (array_key_exists($f, $first)) {
                    $out[$f] = $first[$f];
                }
            }
        }
        // best and plays: maxDeep already keeps the larger number, and a side without one (an old app version) does not count
        $mx = self::isoMs($x['masteredAt'] ?? null);
        $my = self::isoMs($y['masteredAt'] ?? null);
        if ($mx !== null || $my !== null) {
            $out['masteredAt'] = $my === null || ($mx !== null && ($mx < $my || ($mx === $my && strcmp($x['masteredAt'], $y['masteredAt']) <= 0))) ? $x['masteredAt'] : $y['masteredAt'];
        }

        return $out;
    }

    /**
     * Whether an early.js blob was written by an app version that keeps a review queue. Old versions drop `review`, `best`, `plays`
     * and `masteredAt` on every save, so a missing `review` there says nothing about the queue; the learning loop removes `review`
     * only when it empties it, and by then a lesson it played has a `best`.
     */
    private static function knowsEarlyQueue(array $x): bool
    {
        if (array_key_exists('review', $x) || array_key_exists('rgone', $x)) {
            return true;
        }
        foreach ($x['completed'] as $r) {
            if (is_array($r) && (array_key_exists('best', $r) || array_key_exists('plays', $r) || array_key_exists('masteredAt', $r))) {
                return true;
            }
        }

        return false;
    }

    /**
     * Grade 3 (g3/shared/core.js, `blank()`): {xp, streak, last:'Y-M-D', hearts, hday:'Y-M-D', done{lesson:pc}, seen{}, ach[],
     * days{'Y-M-D':xp}, log[{t,k,n,pc,review?,lp?}] (the app keeps 200), qs, ok}, plus the optional fields of the grade-3 learning loop
     * (g3/shared/loop.js, branch claude/g3-learning-loop):
     * - `rv{lesson:{box, due, n, t?, q?[]}}`: the «نراجع» queue (boxes 1/3/7 days as in early.js; `q` = up to 6 missed question texts
     *   that belong to the entry), and `rgone{lesson:ms}`: when a lesson left the queue. Merged per lesson like grades 1–2
     *   (lessonQueue()), the whole entry (with its `q`) from its latest change. `t` is the last change of the schedule (box, due,
     *   n): a change of `q` alone keeps it, so a stale copy that only corrects a missed question does not outlive a removal; when
     *   two copies hold the same `t`, the merge keeps one `q` (the smaller JSON text). The loop writes `rgone` on every finished quiz, and
     *   core.js on main keeps both fields untouched (it saves every field it loaded), so a side with `rv` or `rgone` has a queue.
     * - `seen['ms:'+lesson] = 1`: a lesson mastered under the old 70% rule stays mastered. `seen` takes the max per key, so a mark
     *   is never dropped.
     * - `log[].lp = 1`: an entry the loop wrote. The loop counts an untagged entry of 70 or more as mastered under the old rule (it
     *   came from core.js on main, on any device), so the union keeps every entry as it is, the tag included.
     * - `ll`: when the loop first loaded this blob. The larger value (maxDeep). The loop reads it only for a blob without it (every
     *   70–79 score is then mastered); with it, the `lp` tags above decide, so a 70–79 that a device still on main records after
     *   another device switched stays mastered (lenient: mastery is never taken back, it may be given early).
     * Every field this merge does not know is kept as in early().
     * - done: per lesson the best score (mastery is never taken back); seen, days: max per key; xp, qs, ok: max.
     * - ach: union (sorted). log: union by content, in time order, the last 200.
     * - streak belongs to the later `last` day (the larger streak on the same day); hearts belong to the later `hday` (the newer
     *   side's on the same day). The loop no longer changes hearts and hides the counter; the values are still merged.
     */
    private static function g3(array $a, array $b, bool $newIsNewer): array
    {
        $out = self::maxDeep($a, $b, $newIsNewer);
        foreach (['ach', 'log'] as $f) {
            if (self::isList($a[$f] ?? null) && self::isList($b[$f] ?? null)) {
                // by content, in a fixed order (the app only asks whether an achievement is in the list; the log by time), so both
                // merge orders give the same list
                $u = [];
                foreach (array_merge($a[$f], $b[$f]) as $x) {
                    $u[json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)] = $x;
                }
                ksort($u, SORT_STRING);
                $u = array_values($u);
                if ($f === 'log') {
                    usort($u, fn ($x, $y) => (is_array($x) ? self::num($x['t'] ?? null) : 0) <=> (is_array($y) ? self::num($y['t'] ?? null) : 0));
                    $u = array_slice($u, -200); // the app keeps the last 200
                }
                $out[$f] = $u;
            }
        }
        foreach ([['last', ['streak']], ['hday', ['hearts']]] as [$day, $fields]) {
            $da = self::dayNum($a[$day] ?? null);
            $db = self::dayNum($b[$day] ?? null);
            if ($da === null && $db === null) {
                continue;
            }
            if ($da === $db) {
                foreach ($fields as $f) { // same day: streak keeps the larger value (maxDeep); hearts come from the newer side
                    if ($f === 'hearts' && array_key_exists($f, $newIsNewer ? $b : $a)) {
                        $out[$f] = ($newIsNewer ? $b : $a)[$f];
                    }
                }

                continue;
            }
            $w = $db === null || ($da !== null && $da > $db) ? $a : $b;
            $out[$day] = $w[$day];
            foreach ($fields as $f) {
                if (array_key_exists($f, $w)) {
                    $out[$f] = $w[$f];
                }
            }
        }
        // the loop writes `rgone` on every finished quiz and only a finished quiz changes `rv`, so a side with neither has never had
        // a queue (a blob the loop only loaded has `ll` and `seen` marks, but its missing entries say nothing)
        $ka = array_key_exists('rv', $a) || array_key_exists('rgone', $a);
        $kb = array_key_exists('rv', $b) || array_key_exists('rgone', $b);
        self::queueField($out, $a, $b, $newIsNewer, self::isMap($a['done']) ? array_keys($a['done']) : [], self::isMap($b['done']) ? array_keys($b['done']) : [], $ka, $kb, 'rv');

        return $out;
    }

    /**
     * Sets $out[$field] (the queue: `review` in early.js, `rv` in g3) and $out['rgone'] from both sides (early(), g3()). A queue that
     * ends up empty is left out, as the apps do.
     */
    private static function queueField(array &$out, array $a, array $b, bool $newIsNewer, array $doneA, array $doneB, bool $knowsA, bool $knowsB, string $field = 'review'): void
    {
        $tombs = self::tombs($a['rgone'] ?? null, $b['rgone'] ?? null);
        if (array_key_exists('rgone', $a) || array_key_exists('rgone', $b)) {
            $out['rgone'] = $tombs; // (updated below when the queue adds removals)
        }
        if (! array_key_exists($field, $a) && ! array_key_exists($field, $b)) {
            return;
        }
        $ra = self::isMap($a[$field] ?? null) ? $a[$field] : [];
        $rb = self::isMap($b[$field] ?? null) ? $b[$field] : [];
        if ((array_key_exists($field, $a) && ! self::isMap($a[$field])) || (array_key_exists($field, $b) && ! self::isMap($b[$field]))) {
            return; // not a queue this merge understands: maxDeep's result stands
        }
        $marks = fn (array $x, array $r) => array_key_exists('rgone', $x) || array_filter($r, fn ($e) => self::hasT($e)) !== [];
        $q = self::lessonQueue($ra, $rb, $tombs, ['knows' => $knowsA, 'marks' => $marks($a, $ra), 'done' => array_flip(array_map('strval', $doneA))],
            ['knows' => $knowsB, 'marks' => $marks($b, $rb), 'done' => array_flip(array_map('strval', $doneB))], $newIsNewer);
        if ($q) {
            $out[$field] = $q;
        } else {
            unset($out[$field]);
        }
        if ($tombs || array_key_exists('rgone', $a) || array_key_exists('rgone', $b)) {
            $out['rgone'] = $tombs;
        }
    }

    /**
     * The review queue of the grade 1–3 learning loops, per lesson id. The app adds a lesson, moves it between boxes, and removes it
     * when it passes the last box (the only removal). $sideA/$sideB: ['knows' => keeps a queue (see knowsEarlyQueue()),
     * 'marks' => written by an app version that records removals (it has `rgone` or an entry with `t`), 'done' => set of lessons it
     * has completed].
     *
     * An entry's time is its `t` (ms of its last change, written by app versions that also record removals in `rgone`), otherwise the
     * day it was scheduled (`due − EARLY_BOX_DAYS[box]` days), otherwise unknown.
     * - On both sides: the later time; the same time (same day): more scheduling steps (`n`), then the lower box, the earlier due,
     *   and finally the smaller JSON text, so both merge orders agree. Unknown times: the newer side's.
     * - On one side only, it is kept when:
     *   - the other side keeps no queue (an old app version that drops it), or
     *   - it carries `t` and the other side records removals too (an app version without markers drops `t` and `rgone` on load,
     *     so its removals are judged by the rules below), or
     *   - the other side never completed that lesson, so it never had the entry and cannot have removed it, or
     *   - it has a time and is below the last box: only an entry in the last box can have been removed;
     *   - it has no time: only when it comes from the newer side (as for ui7 entries without `t`).
     *   So an entry in the last box that the other side lacks after completing the lesson is taken as finished there.
     * - Dropped when `rgone` records its removal at or after its time.
     * An entry with `t` that the rules take as removed is added to `rgone` with its `t`, so merging the result again agrees.
     */
    private static function lessonQueue(array $ea, array $eb, array &$tombs, array $sideA, array $sideB, bool $newIsNewer): array
    {
        $last = count(self::EARLY_BOX_DAYS) - 1;
        $out = [];
        foreach (array_keys($ea + $eb) as $id) {
            $inA = array_key_exists($id, $ea);
            $inB = array_key_exists($id, $eb);
            if ($inA && $inB) {
                $e = self::laterEntry($ea[$id], $eb[$id], $newIsNewer);
            } else {
                [$e, $x, $y, $fromNewer] = $inA ? [$ea[$id], $sideA, $sideB, ! $newIsNewer] : [$eb[$id], $sideB, $sideA, $newIsNewer];
                $t = self::entryTime($e);
                $keep = ! $y['knows'] || (self::hasT($e) && $y['marks']) || (isset($x['done'][(string) $id]) && ! isset($y['done'][(string) $id]))
                    || ($t !== null ? is_int($e['box'] ?? null) && $e['box'] < $last : $fromNewer);
                if (! $keep) {
                    if (self::hasT($e)) {
                        // taken as removed by an app version that keeps no markers: recorded, so the merged copy (which has markers)
                        // decides the same way when this entry is offered again
                        $tombs[$id] = max($tombs[$id] ?? $e['t'], $e['t']);
                    }

                    continue;
                }
            }
            if (isset($tombs[$id]) && $tombs[$id] >= (self::entryTime($e) ?? 0)) {
                continue;
            }
            $out[$id] = $e;
        }

        return $out;
    }

    /** Of two versions of one review entry, the later (see lessonQueue()). */
    private static function laterEntry(mixed $x, mixed $y, bool $newIsNewer): mixed
    {
        $tx = self::entryTime($x);
        $ty = self::entryTime($y);
        if ($tx === null || $ty === null) {
            return $tx !== null ? $x : ($ty !== null ? $y : ($newIsNewer ? $y : $x));
        }
        $key = fn ($e, $t) => [$t, self::num($e['n'] ?? null), -self::num($e['box'] ?? null), -self::num($e['due'] ?? null)];
        $c = $key($x, $tx) <=> $key($y, $ty);
        if ($c === 0) {
            $c = strcmp(self::canon($y), self::canon($x)); // the smaller text wins, whichever side it is on
        }

        return $c >= 0 ? $x : $y;
    }

    private static function hasT(mixed $e): bool
    {
        return is_array($e) && (is_int($e['t'] ?? null) || is_float($e['t'] ?? null));
    }

    /** `t`, else the day the entry was scheduled (due − BOX_DAYS[box] days), else null. */
    private static function entryTime(mixed $e): int|float|null
    {
        if (! is_array($e)) {
            return null;
        }
        if (self::hasT($e)) {
            return $e['t'];
        }
        $box = $e['box'] ?? null;
        $due = $e['due'] ?? null;

        return is_int($box) && $box >= 0 && $box < count(self::EARLY_BOX_DAYS) && (is_int($due) || is_float($due))
            ? $due - self::EARLY_BOX_DAYS[$box] * self::DAY_MS : null;
    }

    private static function num(mixed $v): int|float
    {
        return is_int($v) || is_float($v) ? $v : 0;
    }

    /** JSON text with map keys sorted, for a deterministic tie-break. */
    private static function canon(mixed $v): string
    {
        $f = function ($x) use (&$f) {
            if (! is_array($x)) {
                return $x;
            }
            if (! array_is_list($x)) {
                ksort($x, SORT_STRING);
            }

            return array_map($f, $x);
        };

        return (string) json_encode($f($v));
    }

    /** Milliseconds of an ISO date string (early.js `at`, `masteredAt`), or null. */
    private static function isoMs(mixed $s): ?int
    {
        if (! is_string($s) || $s === '') {
            return null;
        }
        try {
            $d = new \DateTimeImmutable($s);
        } catch (\Throwable) {
            return null;
        }

        return (int) $d->format('Uv');
    }

    /** g3 day strings ('2026-12-5', not zero-padded) as a sortable number, or null. */
    private static function dayNum(mixed $s): ?int
    {
        return is_string($s) && preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $s, $m) ? (int) $m[1] * 10000 + (int) $m[2] * 100 + (int) $m[3] : null;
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
        // `review` (the spaced-repetition queue) is not unioned: the app deletes a finished item (recording it in `rgone`) and
        // resets `box` on a wrong answer (stamping the entry's `t`). Unioning it brought finished reviews back.
        if (self::isMap($a['review'] ?? null) && self::isMap($b['review'] ?? null)) {
            $tombs = self::tombs($a['rgone'] ?? null, $b['rgone'] ?? null);
            $out['review'] = self::queue($a['review'], $b['review'], $tombs, $newIsNewer);
            if (array_key_exists('rgone', $a) || array_key_exists('rgone', $b)) {
                $out['rgone'] = $tombs;
            }
        }
        foreach (['mis', 'games', 'labs'] as $f) {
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

    /**
     * One ui7 skill: best status, larger counters, unlocked if either device unlocked it. `run` (correct answers in a row, reset
     * to 0 on a wrong answer) comes from the side that answered more often (larger `att`), the larger run on a tie, so a reset
     * run is not replaced by an older, longer one and the merge stays order-independent.
     */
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
        $n = fn ($x) => is_int($x) || is_float($x) ? $x : null;
        if ($n($a['run'] ?? null) !== null || $n($b['run'] ?? null) !== null) {
            $pa = [$n($a['att'] ?? null) ?? 0, $n($a['run'] ?? null) ?? -1];
            $pb = [$n($b['att'] ?? null) ?? 0, $n($b['run'] ?? null) ?? -1];
            $w = $pa <=> $pb;
            $out['run'] = $w > 0 ? ($n($a['run'] ?? null) ?? $b['run']) : ($w < 0 ? ($n($b['run'] ?? null) ?? $a['run']) : $a['run']);
        }
        foreach (['att', 'cor', 'best', 'time', 'lastAt'] as $f) {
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
            // one entry per (unit, skill). A mistake corrected in review mode is removed by the app and recorded in `wfix`
            // ("unit|skill" => ms), so it stays removed; unioning without that made «راجع أخطائي» never empty.
            $keyed = function (array $list): array {
                $m = [];
                foreach ($list as $x) {
                    if (is_array($x)) {
                        $id = (string) ($x['u'] ?? '').'|'.(string) ($x['s'] ?? '');
                        $m[$id] = isset($m[$id]) && (float) ($m[$id]['t'] ?? 0) >= (float) ($x['t'] ?? 0) ? $m[$id] : $x;
                    }
                }

                return $m;
            };
            $tombs = self::tombs($a['wfix'] ?? null, $b['wfix'] ?? null);
            $w = self::queue($keyed($a['wrong']), $keyed($b['wrong']), $tombs, $newIsNewer);
            ksort($w, SORT_STRING);
            $w = array_values($w);
            usort($w, fn ($x, $y) => ((float) ($x['t'] ?? 0)) <=> ((float) ($y['t'] ?? 0)));
            $out['wrong'] = array_slice($w, -40); // oldest first, at most 40 like the app
            if (array_key_exists('wfix', $a) || array_key_exists('wfix', $b)) {
                $out['wfix'] = $tombs;
            }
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
            // order by t, then by the dedup key, so both merge orders give the same list (and keep the same 300 at the cap)
            ksort($ev, SORT_STRING);
            $ev = array_values($ev);
            usort($ev, fn ($x, $y) => ((float) ($x['t'] ?? 0)) <=> ((float) ($y['t'] ?? 0)));
            $out['events'] = array_slice($ev, -300);
        }
        if (is_array($a['last'] ?? null) || is_array($b['last'] ?? null)) {
            $out['last'] = self::later($a['last'] ?? null, $b['last'] ?? null, 't', $newIsNewer);
        }

        return $out;
    }

    /**
     * A keyed queue that the app both grows and shrinks (review items, mistakes). Entries may carry `t`, the ms of their last
     * change; $tombs maps an id to the ms it was removed. Per id:
     * - on both sides: the entry with the larger `t` (one with `t` beats one without; neither has one: the newer side's);
     * - on one side only: kept when it has a `t` (apps that write `t` record every removal, so the other side never had it);
     *   kept without `t` only from the newer side (older app versions record no removals: last-writer-wins, as before);
     * - dropped when its id was removed at or after its `t`.
     */
    private static function queue(array $ea, array $eb, array $tombs, bool $newIsNewer): array
    {
        $t = fn ($e) => is_array($e) && (is_int($e['t'] ?? null) || is_float($e['t'] ?? null)) ? $e['t'] : null;
        $out = [];
        foreach (array_keys($ea + $eb) as $id) {
            $inA = array_key_exists($id, $ea);
            $inB = array_key_exists($id, $eb);
            if ($inA && $inB) {
                $ta = $t($ea[$id]);
                $tb = $t($eb[$id]);
                if ($ta !== null && $tb !== null && $ta != $tb) {
                    $e = $ta > $tb ? $ea[$id] : $eb[$id];
                } elseif (($ta === null) !== ($tb === null)) {
                    $e = $ta !== null ? $ea[$id] : $eb[$id];
                } else {
                    $e = $newIsNewer ? $eb[$id] : $ea[$id];
                }
            } elseif ($inA) {
                $e = $t($ea[$id]) !== null || ! $newIsNewer ? $ea[$id] : null;
            } else {
                $e = $t($eb[$id]) !== null || $newIsNewer ? $eb[$id] : null;
            }
            if ($e !== null && isset($tombs[$id]) && $tombs[$id] >= ($t($e) ?? 0)) {
                $e = null;
            }
            if ($e !== null) {
                $out[$id] = $e;
            }
        }

        return $out;
    }

    /** Removal times of both sides (id => ms), the later one per id. */
    private static function tombs(mixed $a, mixed $b): array
    {
        $out = [];
        foreach ([$a, $b] as $m) {
            if (self::isMap($m)) {
                foreach ($m as $id => $v) {
                    if (is_int($v) || is_float($v)) {
                        $out[$id] = isset($out[$id]) ? max($out[$id], $v) : $v;
                    }
                }
            }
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
