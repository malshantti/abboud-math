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
 * mastered on any device stays mastered (also a 70–79 that main records after another device switched: its log entry has no `lp`);
 * every «نراجع» entry (`rv`) follows its latest schedule change, with the missed questions `q` of a copy that holds it (a change of
 * `q` alone keeps `t`, so a stale copy that only corrects a question cannot bring back a finished review), and a finished review
 * never comes back.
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
                $s = G::book($s, $key, $o['pc'], $o['firstOk'] * 10, $now, $mode === 'spaced', true);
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
        $seen = ['sets' => 0, 'dels' => 0, 'marks' => 0, 'qOnly' => 0];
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
                    // also a 70–79 that a device still on main records after another device switched to the 80% rule: its log
                    // entry has no `lp`, so it stays mastered (R10 P1-2)
                    if (G::mastered($NX, (string) $k) && ! G::mastered($NM, (string) $k)) {
                        $bad($kind === 'main' ? 'mainMasteryLost' : 'masteryRevoked');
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
            // each change in time order of its mark: an entry by its `t` (a change of the missed questions alone keeps the `t` of the
            // last schedule change, R10 P1-1), a removal by when it happened; a removal at the same time wins, as in the merge
            $last = [];
            foreach (array_merge($ev[0], $ev[1], $ev[2]) as [$t, $id, $what, $e]) {
                $at = $what === 'del' ? $t : $e['t'];
                if ($what === 'set' && $e['t'] < $t) {
                    $seen['qOnly']++;
                }
                if (! isset($last[$id]) || $at > $last[$id][0] || ($at === $last[$id][0] && $what === 'del')) {
                    $last[$id] = [$at, $what, $e];
                }
            }
            $sched = fn ($e) => [$e['box'], $e['due'], $e['n'], $e['t']];
            foreach ($last as $id => [$t, $what, $e]) {
                $seen[$what === 'del' ? 'dels' : 'sets']++;
                if ($what === 'del' && isset($M['rv'][$id])) {
                    $bad('zombie');
                }
                if ($what === 'set') {
                    // the latest schedule change, with the missed questions of one of the two copies that hold it
                    $got = $M['rv'][$id] ?? null;
                    $from = array_filter([$A['rv'][$id] ?? null, $B['rv'][$id] ?? null], fn ($x) => $x !== null && $x == $got);
                    if ($got === null || $sched($got) !== $sched($e) || ! $from) {
                        $bad('lostReview');
                    }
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
        $tot = ['sets' => 0, 'dels' => 0, 'marks' => 0, 'qOnly' => 0];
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
        $this->assertGreaterThan(20, $tot['qOnly'], 'changes of the missed questions alone, which keep `t`');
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

    public function test_a_stale_copy_that_only_corrects_a_missed_question_does_not_bring_back_a_finished_review(): void
    {
        // R10 P1-1: m3 is in the last box with one missed question. The phone finishes its review; a tablet tab opened earlier
        // then gets that question right in mixed practice. Only `q` changes there, so its entry keeps the old `t` and loses to
        // the removal.
        $T0 = 1_793_520_000_000;
        $base = array_merge(G::blank(), ['ll' => $T0 - 30 * G::DAY, 'done' => ['m1' => 90, 'm3' => 60],
            'rv' => ['m3' => ['box' => 2, 'due' => $T0, 'n' => 3, 't' => $T0 - 7 * G::DAY, 'q' => ['س١']]], 'rgone' => []]);
        $ev = [];
        $phone = G::plan($base, 'spaced', null, false, [['q' => 'س١', 'from' => 'm3'], ['q' => 'س٢', 'from' => 'm3']], [true, true], $T0 + 3_600_000, $ev)['next'];
        $this->assertArrayNotHasKey('rv', $phone);
        $tablet = G::plan($base, 'mixed', 'T:u1', true, [['q' => 'س١', 'from' => 'm3'], ['q' => 'س٣', 'from' => 'm1']], [true, true], $T0 + 7_200_000, $ev)['next'];
        $this->assertSame($T0 - 7 * G::DAY, $tablet['rv']['m3']['t'], 'a change of the missed questions alone keeps t');
        $this->assertNotSame($base['rv']['m3'], $tablet['rv']['m3']);
        foreach ([[$phone, $tablet], [$tablet, $phone]] as [$x, $y]) {
            foreach ([true, false] as $w) {
                $m = json_decode(ProgressMerge::merge(self::KEY, $this->enc($x), $this->enc($y), $w), true);
                $this->assertArrayNotHasKey('rv', $m, 'the finished review stays finished');
                $this->assertSame($T0 + 3_600_000, $m['rgone']['m3']);
            }
        }
        // a real schedule change after the removal still wins over it
        $later = G::plan($tablet, 'mixed', 'T:u1', true, [['q' => 'س١', 'from' => 'm3']], [false], $T0 + 9_000_000, $ev)['next'];
        $this->assertSame($T0 + 9_000_000, $later['rv']['m3']['t']);
        $m = json_decode(ProgressMerge::merge(self::KEY, $this->enc($phone), $this->enc($later), true), true);
        $this->assertSame($later['rv']['m3'], $m['rv']['m3']);
    }

    public function test_a_review_added_again_in_the_millisecond_of_its_removal_survives_the_next_load(): void
    {
        $now = 1_793_520_000_000;
        $ev = [];
        $s = array_merge(G::blank(), ['ll' => $now - G::DAY, 'done' => ['m1' => 50], 'rv' => [], 'rgone' => ['m1' => $now]]);
        $o = G::plan($s, 'lesson', 'm1', true, [['q' => 'س١', 'from' => null]], [false], $now, $ev)['next'];
        $this->assertSame($now + 1, $o['rv']['m1']['t']);
        $m = json_decode(ProgressMerge::merge(self::KEY, $this->enc($s), $this->enc($o), true), true);
        $this->assertSame($o['rv']['m1'], $m['rv']['m1']);
    }

    public function test_a_score_of_70_to_79_on_main_after_another_device_switched_stays_mastered(): void
    {
        // R10 P1-2 (W10): the loop opens first (ll), a device still on main pulls that copy (it keeps ll) and scores 75; its log
        // entry has no `lp`, so the loop counts it as mastered under the old rule. The loop's own 75 does not count.
        $T0 = 1_793_520_000_000;
        $a = G::normalize(G::blank(), $T0);
        $b = G::mainFinish($a, 'm1', 75, 2, $T0 + G::DAY);
        $this->assertArrayNotHasKey('lp', end($b['log']));
        $m = json_decode(ProgressMerge::merge(self::KEY, $this->enc($a), $this->enc($b), true), true);
        $this->assertSame([75, $T0], [$m['done']['m1'], $m['ll']]);
        $n = G::normalize($m, $T0 + G::DAY + 3_600_000);
        $this->assertTrue(G::mastered($n, 'm1'));
        $this->assertSame(1, $n['seen']['ms:m1']);
        $ev = [];
        $o = G::plan($n, 'lesson', 'm2', true, array_fill(0, 4, ['q' => 'س١', 'from' => null]), [true, true, true, false], $T0 + 2 * G::DAY, $ev);
        $loop = G::book($o['next'], 'm2', $o['pc'], 30, $T0 + 2 * G::DAY, false, true);
        $this->assertSame(1, end($loop['log'])['lp']);
        $m2 = json_decode(ProgressMerge::merge(self::KEY, $this->enc($loop), $this->enc($b), false), true);
        $this->assertSame(1, end($m2['log'])['lp'], 'the merge keeps the tag');
        $n2 = G::normalize($m2, $T0 + 3 * G::DAY);
        $this->assertSame(75, $n2['done']['m2']);
        $this->assertFalse(G::mastered($n2, 'm2'), 'a 75 the loop recorded is below its 80% rule');
        $this->assertTrue(G::mastered($n2, 'm1'));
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
