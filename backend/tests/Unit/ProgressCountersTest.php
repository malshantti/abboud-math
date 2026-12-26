<?php

namespace Tests\Unit;

use App\Support\Ar;
use App\Support\ProgressMerge;
use PHPUnit\Framework\TestCase;

/**
 * Counters with per-device shares (`cnt`, written by profiles.js counted()): points, answers and minutes earned on two devices offline
 * are added, exactly once, in every engine family. The client side is tests/progress-two-devices.cjs. And: the lesson count of the
 * parent report follows the rule of the child's own page (learner.js).
 */
class ProgressCountersTest extends TestCase
{
    private function merge(string $key, array|string $a, array|string $b, bool $newer = true): array
    {
        $j = fn ($x) => is_string($x) ? $x : json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return json_decode(ProgressMerge::merge($key, $j($a), $j($b), $newer) ?? $j($a), true);
    }

    public function test_points_of_two_offline_devices_are_added_in_every_family(): void
    {
        foreach ([['bustan_g4_math_v1', 'xp', 380, 130, ['done' => ['U1L1' => 90], 'days' => ['2026-12-25' => 380]]], ['bustan_g3_math_v1', 'xp', 830, 60, ['done' => ['m1' => 90]]],
            ['bustan_g8_science_v1', 'xp', 210, 45, ['done' => ['U1L1' => 90]]], ['bustan_g6_math_v1', 'points', 370, 100, ['skills' => ['S1-1-1' => ['status' => 'learning']]]],
            ['abboud_math_v1', 'points', 370, 100, ['skills' => ['S1-1-1' => ['status' => 'learning']]]], ['bustan_g6_english_v1', 'xp', 260, 65, ['units' => ['U1' => ['lesson' => 1]]]]] as [$key, $f, $start, $add, $rest]) {
            $side = fn (string $dev, int $n) => [$f => $start + $n, ...$rest, 'cnt' => [$dev => [$f => $n]]];
            $m = $this->merge($key, $side('aaaaaaaa', $add), $side('bbbbbbbb', $add + 5));
            $this->assertSame($start + 2 * $add + 5, $m[$f], $key);
            $this->assertSame(['aaaaaaaa' => [$f => $add], 'bbbbbbbb' => [$f => $add + 5]], $m['cnt'], $key);
            $this->assertSame($m, $this->merge($key, $m, $side('aaaaaaaa', $add)), $key.': a device that re-sends its copy adds nothing');
            // it earns again before it has pulled the merged copy
            $this->assertSame($start + 2 * $add + 15, $this->merge($key, $m, $side('aaaaaaaa', $add + 10))[$f], $key);
        }
    }

    public function test_report_answers_and_minutes_are_added_by_day_and_by_lesson(): void
    {
        $r = fn (string $dev, int $n) => ['v' => 1, 'subj' => ['g4-math' => ['ms' => 60000 + $n * 1000, 'n' => 21 + $n, 'ok' => 20 + $n, 'days' => ['2026-12-26' => $n * 1000], 'dn' => ['2026-12-26' => [$n, $n]],
            'lessons' => ['الأعداد' => ['ms' => 5, 'n' => 21 + $n, 'ok' => 20, 'last' => $n]], 'wrong' => []]], 't' => $n,
            'cnt' => [$dev => ['subj' => ['g4-math' => ['ms' => $n * 1000, 'n' => $n, 'ok' => $n, 'days' => ['2026-12-26' => $n * 1000], 'dn' => ['2026-12-26' => [$n, $n]], 'lessons' => ['الأعداد' => ['n' => $n]]]]]]];
        $raw = ProgressMerge::merge('bustan_report_v1', json_encode($r('aaaaaaaa', 13)), json_encode($r('bbbbbbbb', 9)), true);
        $s = json_decode($raw, true)['subj']['g4-math'];
        $this->assertSame([82000, 43, 42, ['2026-12-26' => 22000], ['2026-12-26' => [22, 22]]], [$s['ms'], $s['n'], $s['ok'], $s['days'], $s['dn']]);
        $this->assertSame(['ms' => 5, 'n' => 43, 'ok' => 20, 'last' => 13], $s['lessons']['الأعداد']);
        $this->assertStringContainsString('"dn":{"2026-12-26":[13,13]}', $raw, 'a day stays a pair in the shares too');
        $this->assertStringNotContainsString('[]}}}', $raw);
    }

    public function test_random_histories_of_three_devices_lose_and_invent_nothing(): void
    {
        mt_srand(20261226);
        for ($round = 0; $round < 300; $round++) {
            $server = ['xp' => 100, 'qs' => 10, 'ok' => 5, 'done' => ['U1L1' => 80], 'days' => ['d0' => 100]];
            $dev = array_fill_keys(['aaaaaaaa', '12345678', 'cccccccc'], $server); // an all-digit id becomes an integer key in PHP
            $earned = ['xp' => 0, 'qs' => 0, 'day' => 0];
            $key = $round % 2 ? 'bustan_g5_math_v1' : 'bustan_g3_math_v1';
            for ($i = 0; $i < 25; $i++) {
                $id = array_rand($dev);
                $s = &$dev[$id];
                if (mt_rand(0, 2)) {
                    $n = mt_rand(1, 20);
                    foreach ([['xp', $n], ['qs', 1]] as [$f, $x]) {
                        $s[$f] += $x;
                        $s['cnt'][$id][$f] = ($s['cnt'][$id][$f] ?? 0) + $x;
                        $earned[$f] += $x;
                    }
                    $s['days']['d1'] = ($s['days']['d1'] ?? 0) + $n;
                    $s['cnt'][$id]['days']['d1'] = ($s['cnt'][$id]['days']['d1'] ?? 0) + $n;
                    $earned['day'] += $n;
                } else {
                    $server = $this->merge($key, $server, $s, (bool) mt_rand(0, 1));
                    if (mt_rand(0, 1)) { // the reply may be lost: the device sends its copy again later
                        $s = $server;
                    }
                }
                unset($s);
            }
            foreach ([...array_keys($dev), ...array_keys($dev)] as $id) {
                $server = $this->merge($key, $server, $dev[$id]);
            }
            $this->assertSame([100 + $earned['xp'], 10 + $earned['qs'], 5, $earned['day'], 100], [$server['xp'], $server['qs'], $server['ok'], $server['days']['d1'] ?? 0, $server['days']['d0']], 'round '.$round);
            // any order of the three copies gives the same counters
            [$x, $y, $z] = array_values($dev);
            $want = $this->merge($key, $this->merge($key, $x, $y), $z);
            $other = $this->merge($key, $z, $this->merge($key, $y, $x));
            foreach (['xp', 'qs', 'days', 'cnt'] as $f) {
                $this->assertEquals($want[$f] ?? null, $other[$f] ?? null, $f);
            }
        }
    }

    public function test_an_app_version_without_shares_still_merges_and_never_doubles(): void
    {
        $k = 'bustan_g4_math_v1';
        $old = ['xp' => 380, 'done' => ['U1L1' => 90]];
        $new = ['xp' => 510, 'done' => ['U1L1' => 90], 'cnt' => ['aaaaaaaa' => ['xp' => 130]]];
        $this->assertSame(510, $this->merge($k, $new, $old)['xp'], 'the copy from before the update is the common base');
        $this->assertSame(510, $this->merge($k, $old, $new)['xp']);
        $this->assertSame(400, $this->merge($k, $old, ['xp' => 400] + $old)['xp'], 'no shares at all: the larger value, as before');
        $this->assertSame(560, $this->merge($k, $new, ['xp' => 430] + $old)['xp'], 'an old version earned 50 meanwhile');
        // broken shares are ignored
        foreach (['x', 5, [], ['aaaaaaaa' => 7], ['aaaaaaaa' => ['xp' => 'many']], ['aaaaaaaa' => ['xp' => -40]]] as $bad) {
            $this->assertSame(510, $this->merge($k, ['cnt' => $bad] + $new, $old + ['cnt' => $bad])['xp']);
        }
    }

    public function test_a_reset_keeps_working_and_early_grades_are_untouched(): void
    {
        $k = 'bustan_g6_math_v1';
        $stored = ['points' => 510, 'skills' => ['S1-1-1' => ['status' => 'mastered']], 'cnt' => ['aaaaaaaa' => ['points' => 130]]];
        $reset = ['points' => 0, 'skills' => new \stdClass, 'epoch' => 1_800_000_000_000];
        $this->assertSame(json_encode($reset), ProgressMerge::merge($k, json_encode($stored), json_encode($reset), true, 1_799_999_999_000));
        $this->assertSame(json_encode($reset), ProgressMerge::merge($k, json_encode($reset), json_encode($stored), true), 'a device that has not seen the reset does not bring the points back');
        $g1 = ['version' => 1, 'completed' => ['m-1-1' => ['at' => '2026-12-01T10:00:00Z', 'attempts' => 1]], 'rounds' => 3];
        $this->assertSame(4, $this->merge('bustan_g1_math_v1', $g1, ['rounds' => 4] + $g1)['rounds']);
    }

    public function test_the_parent_report_counts_a_lesson_as_the_childs_page_does(): void
    {
        $done = fn (string $k, array $d) => Ar::lessonsDone($k, $d);
        $this->assertSame(1, $done('bustan_g4_math_v1', ['done' => ['U1L1' => 70, 'U1L2' => 69, 'U1L3' => 10, 'T:U1' => 100, 'lab:x' => 100]]));
        $this->assertSame(1, $done('bustan_g6_arabic_v1', ['done' => ['P1U1:read' => 70, 'P1U1:poem' => 40, 'b:wasl' => 90]]));
        // grade 3: 80%, and what the old 70% rule already gave stays
        $this->assertSame(1, $done('bustan_g3_math_v1', ['ll' => 5, 'done' => ['m1' => 80, 'm2' => 75]]));
        $this->assertSame(2, $done('bustan_g3_math_v1', ['ll' => 5, 'done' => ['m1' => 80, 'm2' => 75], 'seen' => ['ms:m2' => 1]]));
        $this->assertSame(2, $done('bustan_g3_math_v1', ['done' => ['m1' => 80, 'm2' => 75, 'm3' => 60]]));
        // grades 6 and 8 math: book lessons, not prerequisites or unit quizzes
        $m = ['status' => 'mastered'];
        $p = Ar::progress('bustan_g6_math_v1', json_encode(['skills' => ['P01' => $m, 'P02' => $m, 'S1-1-1' => $m, 'S1-1-2' => ['status' => 'learning'], 'U1' => $m]]));
        $this->assertSame([1, 37], [$p['done'], $p['total']]);
        // a lesson that was split in an older version and finished in both forms is one lesson
        $c = ['at' => '2026-12-01T10:00:00Z', 'attempts' => 1];
        $this->assertSame(2, $done('bustan_g1_life_v1', ['version' => 1, 'completed' => ['l-1-1' => $c, 'l-1-touch-taste' => $c, 'l-book-soil' => $c]]));
    }
}
