<?php

namespace Tests\Unit;

use App\Support\ProgressMerge;
use PHPUnit\Framework\TestCase;
use Tests\Unit\G3ClientModel as G;

/**
 * Grade 3 (`bustan_g3_*_v1`, g3/shared/core.js and the grade-3 learning loop g3/shared/loop.js). Random histories: a common base,
 * then three devices that diverge, each running one app version of G3ClientModel ('main': core.js on main; 'loop': the learning loop
 * with its merge markers; 'upgrade': main for the first half, then the loop). Besides the quizzes, a device views lesson steps
 * (`seen`), earns achievements and writes fields this merge does not know.
 * Checks: idempotent, commutative, associative; a lesson score never drops; nothing in the log or achievements is lost; no field is
 * lost; xp/qs/ok never drop; the streak follows the later day; `ll` is the larger value; no «ms:» mastery mark is lost; a lesson
 * mastered on a learning-loop device stays mastered; every «نراجع» entry (`rv`, with its missed questions `q`) follows its latest
 * change, so a finished review never comes back and no change is lost.
 */
class G3ProgressMergePropertyTest extends TestCase
{
    private const KEY = 'bustan_g3_math_v1';

    private const LESSONS = ['m1', 'm2', 'm3', 'm4', 'm5'];

    private const QS = ['س١', 'س٢', 'س٣', 'س٤', 'س٥', 'س٦', 'س٧', 'س٨'];

    private function items(?string $from, int $n): array
    {
        $out = [];
        for ($i = 0; $i < $n; $i++) {
            $out[] = ['q' => self::QS[mt_rand(0, count(self::QS) - 1)], 'from' => $from, 'g' => mt_rand(0, 3) === 0];
        }

        return $out;
    }

    /** One random action of the given app version at time $now. */
    private function op(array $s, int $now, string $kind, array &$events): array
    {
        $t = G::day($now);
        if ($s['hday'] !== $t) {
            $s['hearts'] = 5;
            $s['hday'] = $t;
        }
        $k = self::LESSONS[mt_rand(0, count(self::LESSONS) - 1)];
        if ($kind === 'loop') {
            $s = G::normalize($s, $now); // the page loads the blob
        }
        switch (mt_rand(0, 6)) {
            case 0:
            case 1:
            case 2: // a quiz
                if ($kind === 'main') {
                    $pc = [100, 90, 80, 75, 70, 50, 30][mt_rand(0, 6)];
                    $s = G::mainFinish($s, $k, $pc, intdiv(100 - $pc, 10), $now);
                    break;
                }
                $due = array_keys(array_filter($s['rv'] ?? [], fn ($e) => $e['due'] <= $now));
                $r = mt_rand(0, 99);
                if ($due && $r < 70) {
                    $items = [];
                    foreach (array_slice($due, 0, 3) as $id) {
                        $items = array_merge($items, $this->items((string) $id, mt_rand(1, 3)));
                    }
                    [$mode, $key, $record] = ['spaced', null, false];
                } elseif ($r < 55) {
                    $items = [];
                    foreach (self::LESSONS as $id) {
                        if (mt_rand(0, 1)) {
                            $items = array_merge($items, $this->items($id, mt_rand(1, 2)));
                        }
                    }
                    $items = $items ?: $this->items('m1', 1);
                    [$mode, $key, $record] = ['mixed', 'T:u1', true];
                } else {
                    $items = $this->items(null, 10);
                    [$mode, $key, $record] = ['lesson', $k, true];
                }
                $p = [0.95, 0.8, 0.6, 0.3][mt_rand(0, 3)];
                $first = array_map(fn () => mt_rand() / mt_getrandmax() < $p, $items);
                $o = G::plan($s, $mode, $key, $record, $items, $first, $now, $events);
                $s = $o['next'];
                $s['qs'] += count($items);
                $s['ok'] += $o['firstOk'];
                $s = G::book($s, $key, $o['pc'], $o['firstOk'] * 10, $now, $mode === 'spaced');
                break;
            case 3:
                if ($kind === 'main') {
                    $s['hearts'] = max(0, $s['hearts'] - 1);
                }
                $s['seen'][$k] = 1; // a lesson step viewed
                break;
            case 4:
                $a = 'a'.mt_rand(0, 6);
                if (! in_array($a, $s['ach'], true)) {
                    $s['ach'][] = $a;
                }
                break;
            case 5:
            case 6: // something a later version adds that this merge does not know (each field keeps one type)
                match (mt_rand(0, 2)) {
                    0 => $s['opt0'] = ['n' => mt_rand(0, 9), 'on' => (bool) mt_rand(0, 1)],
                    1 => $s['opt1'] = mt_rand(0, 99),
                    2 => $s['opt2'][$k] = ['tries' => mt_rand(1, 5)],
                };
                break;
        }

        return $s;
    }

    private function enc(array $s): string
    {
        foreach (['done', 'seen', 'days', 'rv', 'rgone', 'opt2'] as $f) {
            if (array_key_exists($f, $s) && $s[$f] === []) {
                $s[$f] = new \stdClass;
            }
        }

        return json_encode($s, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private function m(string $o, string $n, bool $w): string
    {
        return $o === $n ? $o : (ProgressMerge::merge(self::KEY, $o, $n, $w) ?? ($w ? $n : $o));
    }

    private function canon(string $j): string
    {
        $f = function ($x) use (&$f) {
            if (! is_array($x)) {
                return $x;
            }
            if (! array_is_list($x)) {
                ksort($x);
            }

            return array_map($f, $x);
        };

        return json_encode($f(json_decode($j, true)));
    }

    private static function dn(string $d): int
    {
        return preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $d, $m) ? $m[1] * 10000 + $m[2] * 100 + $m[3] : 0;
    }

    /** @return array{0: array<string,int>, 1: array<string,int>} failures, and counts of what the histories exercised */
    private function histories(int $seed, array $kinds, int $trials = 150): array
    {
        mt_srand($seed);
        $fail = [];
        $seen = ['sets' => 0, 'dels' => 0, 'marks' => 0, 'mainMasteryLost' => 0];
        $bad = function (string $k) use (&$fail) {
            $fail[$k] = ($fail[$k] ?? 0) + 1;
        };
        for ($trial = 0; $trial < $trials; $trial++) {
            $g = 1_765_000_000_000 + mt_rand(0, G::DAY);
            $ev = [[], [], [], []];
            $base = G::blank();
            // a base from main: some lessons at 70–79 under the old rule
            for ($i = 0, $n = mt_rand(0, 5); $i < $n; $i++) {
                $base = $this->op($base, $g += mt_rand(60_000, G::DAY), 'main', $ev[0]);
            }
            if (in_array('loop', $kinds, true) && mt_rand(0, 1)) { // sometimes the loop already ran before the devices diverged
                for ($i = 0, $n = mt_rand(1, 5); $i < $n; $i++) {
                    $base = $this->op($base, $g += mt_rand(60_000, 2 * G::DAY), 'loop', $ev[0]);
                }
            }
            $dev = [$base, $base, $base];
            foreach ([0, 1, 2] as $d) {
                $t = $g;
                $n = mt_rand(1, 20);
                for ($i = 0; $i < $n; $i++) {
                    $kind = $kinds[$d] === 'upgrade' ? ($i < $n / 2 ? 'main' : 'loop') : $kinds[$d];
                    $dev[$d] = $this->op($dev[$d], $t += mt_rand(60_000, 4 * G::DAY) + $d, $kind, $ev[$d + 1]);
                }
            }
            [$A, $B, $C] = $dev;
            [$a, $b, $c] = [$this->enc($A), $this->enc($B), $this->enc($C)];
            $ab = $this->m($a, $b, true);
            $M = json_decode($ab, true);
            if ($this->canon($this->m($ab, $ab, true)) !== $this->canon($ab) || $this->canon($this->m($ab, $b, true)) !== $this->canon($ab) || $this->canon($this->m($ab, $a, false)) !== $this->canon($ab)) {
                $bad('idem');
            }
            if ($this->canon($ab) !== $this->canon($this->m($b, $a, false))) {
                $bad('comm');
            }
            if ($this->canon($this->m($this->m($a, $b, true), $c, true)) !== $this->canon($this->m($a, $this->m($b, $c, true), true))) {
                $bad('assoc');
            }
            $later = max(array_merge([$g], array_map(fn ($e) => $e[0], array_merge(...$ev)))) + G::DAY;
            $NM = G::normalize($M, $later);
            foreach ([[$A, $kinds[0]], [$B, $kinds[1]]] as [$X, $kind]) {
                foreach ($X['done'] as $k => $pc) {
                    if (($M['done'][$k] ?? -1) < $pc) {
                        $bad('doneDropped');
                    }
                }
                foreach ($X['ach'] as $x) {
                    if (! in_array($x, $M['ach'], true)) {
                        $bad('achLost');
                    }
                }
                $log = array_map('json_encode', $M['log']);
                foreach (array_slice($X['log'], -100) as $x) {
                    if (! in_array(json_encode($x), $log, true)) {
                        $bad('logLost');
                    }
                }
                foreach ($X as $k => $v) {
                    if ($k !== 'rv' && ! array_key_exists($k, $M)) { // a queue that ends up empty is left out, as the app does
                        $bad('fieldLost');
                    }
                }
                foreach (['xp', 'qs', 'ok'] as $f) {
                    if ($M[$f] < $X[$f]) {
                        $bad($f);
                    }
                }
                foreach ($X['seen'] as $k => $v) {
                    if (str_starts_with((string) $k, G::MARK)) {
                        $seen['marks']++;
                        if (empty($M['seen'][$k])) {
                            $bad('markLost');
                        }
                    }
                }
                $NX = G::normalize($X, $later);
                foreach (array_keys($X['done']) as $k) {
                    if (G::mastered($NX, (string) $k) && ! G::mastered($NM, (string) $k)) {
                        // a device still on main records 70–79 as mastered after another device switched to the 80% rule: that
                        // result was earned after the switch and is not grandfathered (W10 risk 2); counted, not a merge error
                        if ($kind === 'loop') {
                            $bad('masteryRevoked');
                        } else {
                            $seen['mainMasteryLost']++;
                        }
                    }
                }
            }
            if ((isset($A['ll']) || isset($B['ll'])) && ($M['ll'] ?? null) !== max($A['ll'] ?? 0, $B['ll'] ?? 0)) {
                $bad('llMax');
            }
            $later2 = self::dn($A['last']) <=> self::dn($B['last']);
            $want = $later2 > 0 ? $A['streak'] : ($later2 < 0 ? $B['streak'] : max($A['streak'], $B['streak']));
            if ($M['streak'] !== $want) {
                $bad('streak');
            }
            $last = [];
            foreach (array_merge($ev[0], $ev[1], $ev[2]) as [$t, $id, $what, $e]) {
                if (! isset($last[$id]) || $t >= $last[$id][0]) {
                    $last[$id] = [$t, $what, $e];
                }
            }
            foreach ($last as $id => [$t, $what, $e]) {
                $seen[$what === 'del' ? 'dels' : 'sets']++;
                if ($what === 'del' && isset($M['rv'][$id])) {
                    $bad('zombie');
                }
                if ($what === 'set' && ($M['rv'][$id] ?? null) != $e) {
                    $bad('lostReview');
                }
            }
            foreach (array_keys($M['rv'] ?? []) as $id) {
                if (! isset($last[$id])) {
                    $bad('inventedReview');
                }
            }
        }

        return [$fail, $seen];
    }

    public function test_grade_three_main_devices_merge_soundly(): void
    {
        foreach ([1, 2, 3] as $seed) {
            $this->assertSame([], $this->histories($seed, ['main', 'main', 'main'])[0], "seed {$seed}");
        }
    }

    public function test_grade_three_learning_loop_devices_merge_soundly_and_reviews_follow_their_latest_change(): void
    {
        $tot = ['sets' => 0, 'dels' => 0, 'marks' => 0];
        foreach ([1, 2, 3, 4] as $seed) {
            [$fail, $seen] = $this->histories($seed, ['loop', 'loop', 'loop']);
            $this->assertSame([], $fail, "seed {$seed}");
            foreach ($tot as $k => $_) {
                $tot[$k] += $seen[$k];
            }
        }
        // the histories really exercised the queue: entries set, reviews finished, and legacy mastery marks
        $this->assertGreaterThan(500, $tot['sets']);
        $this->assertGreaterThan(50, $tot['dels']);
        $this->assertGreaterThan(50, $tot['marks']);
    }

    public function test_grade_three_mixed_app_versions_merge_soundly(): void
    {
        foreach ([['loop', 'main', 'upgrade'], ['upgrade', 'loop', 'main'], ['main', 'upgrade', 'loop'], ['upgrade', 'upgrade', 'main']] as $i => $kinds) {
            foreach ([1, 2] as $seed) {
                [$fail] = $this->histories(10 * $i + $seed, $kinds, 100);
                $this->assertSame([], $fail, implode('/', $kinds)." seed {$seed}");
            }
        }
    }

    public function test_a_finished_review_does_not_come_back_from_a_stale_copy(): void
    {
        $now = 1_765_000_000_000;
        $ev = [];
        $o = G::plan(G::blank(), 'lesson', 'm1', true, [['q' => 'س١', 'from' => null], ['q' => 'س٢', 'from' => null]], [true, false], $now, $ev);
        $stale = $o['next'];
        $this->assertSame(['box' => 0, 'due' => G::dayStart($now, 1), 'n' => 1, 't' => $now, 'q' => ['س٢']], $stale['rv']['m1']);
        $cur = $stale;
        foreach ([1, 3, 7] as $d) {
            $now += $d * G::DAY + 1;
            $cur = G::plan($cur, 'spaced', null, false, [['q' => 'س٢', 'from' => 'm1']], [true], $now, $ev)['next'];
        }
        $this->assertArrayNotHasKey('rv', $cur);
        $this->assertSame(['m1' => $now], $cur['rgone']);
        foreach ([true, false] as $w) {
            $m = json_decode(ProgressMerge::merge(self::KEY, $this->enc($cur), $this->enc($stale), $w), true);
            $this->assertArrayNotHasKey('rv', $m, 'the stale copy\'s entry is older than the removal');
            $this->assertSame(['m1' => $now], $m['rgone']);
        }
        // core.js on main keeps rv and rgone as it loaded them, so its copy carries the finished review back: still dropped
        $main = G::mainFinish($stale, 'm2', 75, 3, $now + 1000);
        $m = json_decode(ProgressMerge::merge(self::KEY, $this->enc($cur), $this->enc($main), true), true);
        $this->assertArrayNotHasKey('rv', $m);
        $this->assertSame(75, $m['done']['m2']);
    }

    public function test_seen_marks_and_ll_survive_a_merge_with_a_device_that_never_ran_the_loop(): void
    {
        $now = 1_765_000_000_000;
        $old = ['xp' => 30, 'streak' => 1, 'last' => '2025-12-6', 'hearts' => 5, 'hday' => '2025-12-6', 'done' => ['m1' => 75], 'seen' => ['m1' => 1], 'ach' => [], 'days' => [], 'log' => [['t' => $now - 9_000_000, 'k' => 'm1', 'n' => 'x', 'pc' => 75]], 'qs' => 10, 'ok' => 7];
        $loop = G::normalize($old, $now);
        $this->assertSame(1, $loop['seen']['ms:m1']);
        $m = json_decode(ProgressMerge::merge(self::KEY, json_encode($loop), json_encode($old), true), true);
        $this->assertSame([1, $now], [$m['seen']['ms:m1'], $m['ll']]);
        $this->assertTrue(G::mastered(G::normalize($m, $now + G::DAY), 'm1'), 'mastered under the old rule stays mastered');
    }

    public function test_streak_follows_the_later_day_not_the_string_order(): void
    {
        $x = ['xp' => 50, 'streak' => 9, 'last' => '2026-12-9', 'hearts' => 1, 'hday' => '2026-12-9', 'done' => ['u1l1' => 90], 'seen' => [], 'ach' => [], 'days' => [], 'log' => [], 'qs' => 0, 'ok' => 0];
        $y = ['xp' => 40, 'streak' => 1, 'last' => '2026-12-10', 'hearts' => 4, 'hday' => '2026-12-10', 'done' => ['u1l1' => 60], 'seen' => [], 'ach' => [], 'days' => [], 'log' => [], 'qs' => 0, 'ok' => 0];
        // "2026-12-9" > "2026-12-10" as text; the 10th is the later day
        $m = json_decode(ProgressMerge::merge(self::KEY, json_encode($x), json_encode($y), false), true);
        $this->assertSame([1, '2026-12-10', 4, '2026-12-10'], [$m['streak'], $m['last'], $m['hearts'], $m['hday']]);
        $this->assertSame(90, $m['done']['u1l1'], 'mastery a child already has is never taken back');
        $this->assertSame(50, $m['xp']);
    }
}
