<?php

namespace Tests\Unit;

use App\Support\ProgressMerge;
use PHPUnit\Framework\TestCase;
use Tests\Unit\EarlyClientModel as E;

/**
 * Grade 3 (`bustan_g3_*_v1`, g3/shared/core.js). Random two- and three-device histories of today's blob, plus fields the grade-3
 * learning loop (built in parallel) may add: a review queue like grades 1–2 (with `t` and `rgone`), and optional maps and values this
 * merge does not know. Checks: idempotent, commutative, associative, a lesson score never drops, nothing in the log or achievements is
 * lost, unknown fields are kept, and review entries follow their latest change.
 */
class G3ProgressMergePropertyTest extends TestCase
{
    private const KEY = 'bustan_g3_math_v1';

    private const LESSONS = ['u1l1', 'u1l2', 'u2l1', 'u2l2', 'u3l1'];

    private static function day(int $ms): string
    {
        return gmdate('Y-n-j', intdiv($ms, 1000));
    }

    private function blank(): array
    {
        return ['xp' => 0, 'streak' => 0, 'last' => '', 'hearts' => 5, 'hday' => '', 'done' => [], 'seen' => [], 'ach' => [], 'days' => [], 'log' => [], 'qs' => 0, 'ok' => 0];
    }

    /** One random action of core.js (and of a possible learning loop) at time $now. */
    private function op(array $s, int $now, bool $loop, array &$events): array
    {
        $t = self::day($now);
        if ($s['hday'] !== $t) {
            $s['hearts'] = 5;
            $s['hday'] = $t;
        }
        $k = self::LESSONS[mt_rand(0, count(self::LESSONS) - 1)];
        switch (mt_rand(0, 5)) {
            case 0:
            case 1: // finish(): a lesson quiz
                $pc = [100, 90, 80, 70, 50, 30][mt_rand(0, 5)];
                $s['done'][$k] = max($s['done'][$k] ?? 0, $pc);
                $s['log'][] = ['t' => $now, 'k' => $k, 'n' => 'درس', 'pc' => $pc];
                $s['log'] = array_slice($s['log'], -200);
                $s['qs'] += 10;
                $s['ok'] += intdiv($pc, 10);
                $xp = intdiv($pc, 10) * 10;
                $s['xp'] += $xp;
                $s['days'][$t] = ($s['days'][$t] ?? 0) + $xp;
                if ($s['last'] !== $t) {
                    $s['streak'] = $s['last'] === self::day($now - E::DAY) ? $s['streak'] + 1 : 1;
                    $s['last'] = $t;
                }
                if ($loop) {
                    $e = $s['review'][$k] ?? null;
                    if ($pc < 80) {
                        $s['review'][$k] = ['box' => 0, 'due' => E::dayStart($now, 1), 'n' => ($e['n'] ?? 0) + 1, 't' => $now];
                        $events[] = [$now, $k, 'set', $s['review'][$k]];
                    } elseif ($e && $e['due'] <= $now) {
                        if (count(E::BOX_DAYS) <= $e['box'] + 1) {
                            unset($s['review'][$k]);
                            $s['rgone'][$k] = $now;
                            $events[] = [$now, $k, 'del', null];
                        } else {
                            $s['review'][$k] = ['box' => $e['box'] + 1, 'due' => E::dayStart($now, E::BOX_DAYS[$e['box'] + 1]), 'n' => $e['n'] + 1, 't' => $now];
                            $events[] = [$now, $k, 'set', $s['review'][$k]];
                        }
                    }
                    $s['rgone'] ??= [];
                    $s['best1'][$k] = max($s['best1'][$k] ?? 0, $pc); // a first-try score map the loop might add
                }
                break;
            case 2:
                $s['hearts'] = max(0, $s['hearts'] - 1);
                break;
            case 3:
                $s['seen'][$k] = 1;
                break;
            case 4:
                $a = 'a'.mt_rand(0, 6);
                if (! in_array($a, $s['ach'], true)) {
                    $s['ach'][] = $a;
                }
                break;
            case 5: // something a later version adds that this merge does not know
                // (each field keeps one type, as an app's field does)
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
        foreach (['done', 'seen', 'days', 'review', 'rgone', 'best1', 'opt2'] as $f) {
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

    private function histories(int $seed, bool $loop): array
    {
        mt_srand($seed);
        $fail = [];
        $bad = function (string $k) use (&$fail) {
            $fail[$k] = ($fail[$k] ?? 0) + 1;
        };
        for ($trial = 0; $trial < 150; $trial++) {
            $g = 1_765_000_000_000 + mt_rand(0, E::DAY);
            $ev = [[], [], [], []];
            $base = $this->blank();
            for ($i = 0, $n = mt_rand(0, 6); $i < $n; $i++) {
                $base = $this->op($base, $g += mt_rand(60_000, E::DAY), $loop, $ev[0]);
            }
            $dev = [$base, $base, $base];
            foreach ([0, 1, 2] as $d) {
                $t = $g;
                for ($i = 0, $n = mt_rand(1, 14); $i < $n; $i++) {
                    $dev[$d] = $this->op($dev[$d], $t += mt_rand(60_000, 2 * E::DAY) + $d, $loop, $ev[$d + 1]);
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
            foreach ([$A, $B] as $X) {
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
                foreach ($X['log'] as $x) {
                    if (! in_array(json_encode($x), $log, true)) {
                        $bad('logLost');
                    }
                }
                foreach ($X as $k => $v) {
                    if ($k !== 'review' && ! array_key_exists($k, $M)) { // a queue that ends up empty is left out, as the apps do
                        $bad('fieldLost');
                    }
                }
                foreach (['xp', 'qs', 'ok'] as $f) {
                    if ($M[$f] < $X[$f]) {
                        $bad($f);
                    }
                }
            }
            $later = self::dn($A['last']) <=> self::dn($B['last']);
            $want = $later > 0 ? $A['streak'] : ($later < 0 ? $B['streak'] : max($A['streak'], $B['streak']));
            if ($M['streak'] !== $want) {
                $bad('streak');
            }
            if ($loop) {
                $last = [];
                foreach (array_merge($ev[1], $ev[2]) as [$t, $id, $what, $e]) {
                    if (! isset($last[$id]) || $t >= $last[$id][0]) {
                        $last[$id] = [$t, $what, $e];
                    }
                }
                foreach ($last as $id => [$t, $what, $e]) {
                    if ($what === 'del' && isset($M['review'][$id])) {
                        $bad('zombie');
                    }
                    if ($what === 'set' && ($M['review'][$id] ?? null) != $e) {
                        $bad('lostReview');
                    }
                }
            }
        }

        return $fail;
    }

    private static function dn(string $d): int
    {
        return preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $d, $m) ? $m[1] * 10000 + $m[2] * 100 + $m[3] : 0;
    }

    public function test_grade_three_today_merges_soundly(): void
    {
        foreach ([1, 2, 3, 4] as $seed) {
            $this->assertSame([], $this->histories($seed, false), "seed {$seed}");
        }
    }

    public function test_grade_three_with_a_review_queue_and_unknown_fields_merges_soundly(): void
    {
        foreach ([1, 2, 3, 4] as $seed) {
            $this->assertSame([], $this->histories($seed, true), "seed {$seed}");
        }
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
