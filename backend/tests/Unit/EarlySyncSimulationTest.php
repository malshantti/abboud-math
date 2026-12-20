<?php

namespace Tests\Unit;

use App\Support\ProgressMerge;
use PHPUnit\Framework\TestCase;
use Tests\Unit\EarlyClientModel as E;

/**
 * Two devices of one child playing a grade-1 subject, with sync.js and the server in the loop, after R7's realsim.php
 * (/tmp/r7-tools/realsim.php) for the ui7 math app:
 * - a device uploads its copy only when it changed since its last pull, stamped with the time it first saw that value; it takes the
 *   server's copy after a successful upload, and on a pull when it has nothing unsent and the server copy is not older;
 * - early.js reads the progress once (`state`) and never re-reads it after a pull: its next save writes the in-memory state back,
 *   so a stale copy is uploaded as the newest one, as happens with an open tab;
 * - the server is SyncController::merge(): ProgressMerge::merge(), otherwise the newer upload replaces the stored copy.
 * The same histories also run against a last-writer-wins server (production today, where g1/g2 are not merged) for comparison.
 */
class EarlySyncSimulationTest extends TestCase
{
    private const KEY = 'bustan_g1_math_v1';

    private const IDS = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];

    /** @return array<string,int> */
    private function simulate(int $seed, string $mode, bool $merge, int $trials = 200): array
    {
        mt_srand($seed);
        $agg = ['lostCompletion' => 0, 'lostBest' => 0, 'lostMastery' => 0, 'notConverged' => 0, 'zombie' => 0, 'lostReview' => 0, 'staleUploads' => 0];
        for ($trial = 0; $trial < $trials; $trial++) {
            $rows = [];
            $put = function (string $value, int $updated, int $now) use (&$rows, $merge) {
                $updated = min($updated, $now + 60_000);
                $row = $rows[self::KEY] ?? null;
                if (! $row) {
                    $rows[self::KEY] = ['value' => $value, 'cu' => $updated];

                    return;
                }
                $m = $merge ? ProgressMerge::merge(self::KEY, $row['value'], $value, $updated > $row['cu'], $row['cu'], true) : null;
                if ($m !== null) {
                    if ($m !== $row['value']) {
                        $rows[self::KEY] = ['value' => $m, 'cu' => max($updated, $row['cu'])];
                    }
                } elseif ($updated > $row['cu']) {
                    $rows[self::KEY] = ['value' => $value, 'cu' => $updated];
                }
            };
            $g = 1_765_000_000_000 + mt_rand(0, 86_400_000);
            $kind = match ($mode) {
                'patched' => ['patched', 'patched'],
                'loop' => ['loop', 'loop'],
                'mixed' => ['main', 'loop'],      // device 0 runs main's early.js for the first half, then updates
                'mixedPatched' => ['loop', 'patched'], // device 0 runs the learning loop without markers for the first half
            };
            $upgradeTo = $mode === 'mixed' ? 'loop' : 'patched';
            $dev = [];
            foreach ([0, 1] as $d) {
                $dev[$d] = ['ls' => null, 'mem' => null, 'base' => null, 'chg' => null, 'pt' => 0, 'online' => true, 'pulled' => false, 'kind' => $kind[$d]];
            }
            $sync = function (int $d, int $now, bool $entry) use (&$dev, &$rows, $put) {
                $D = &$dev[$d];
                if (! $D['online']) {
                    return;
                }
                $sent = null;
                if ($D['ls'] !== null && $D['ls'] !== $D['base']) {
                    if (! $D['chg'] || $D['chg'][0] !== $D['ls']) {
                        $D['chg'] = [$D['ls'], $now];
                    }
                    $sent = $D['ls'];
                    $put($sent, $D['chg'][1], $now);
                } elseif (! $entry && $now - $D['pt'] <= 60_000) {
                    return;
                }
                $D['pt'] = $now;
                $v = $rows[self::KEY] ?? null;
                if (! $v) {
                    return;
                }
                if ($sent !== null && $sent === $v['value']) {
                    $D['base'] = $v['value'];
                    $D['chg'] = null;

                    return;
                }
                $pending = $D['ls'] !== null && $D['ls'] !== $D['base'];
                if ($D['ls'] !== $v['value'] && ($sent !== null || (! $pending && $v['cu'] >= ($D['chg'][1] ?? 0)))) {
                    $D['pulled'] = $D['mem'] !== null || $D['pulled'];
                    $D['ls'] = $D['base'] = $v['value'];
                    $D['chg'] = null;
                }
            };
            $events = [];
            $completed = [];
            $best = [];
            $mastered = [];
            $steps = mt_rand(40, 160);
            for ($s = 0; $s < $steps; $s++) {
                $g += mt_rand(0, 19) === 0 ? mt_rand(1, 3) * E::DAY : mt_rand(2_000, 90_000);
                if (str_starts_with($mode, 'mixed') && $s === intdiv($steps, 2)) {
                    $dev[0]['kind'] = $upgradeTo;
                    $dev[0]['mem'] = null; // the service worker update reloads the page with the new app
                }
                $d = mt_rand(0, 1);
                $r = mt_rand(0, 99);
                if ($r < 6) {
                    $dev[$d]['online'] = ! $dev[$d]['online'];

                    continue;
                }
                if ($r < 12) {
                    $dev[$d]['mem'] = null; // back to the hub: the page reloads later
                    $sync($d, $g, true);

                    continue;
                }
                if ($r < 40) {
                    $sync($d, $g, false);

                    continue;
                }
                $D = &$dev[$d];
                $k = $D['kind'];
                if ($D['mem'] === null) {
                    $D['mem'] = E::normalize($D['ls'], self::IDS, $g, $k);
                    $D['pulled'] = false;
                }
                $S = $D['mem'];
                $ev = [];
                $due = array_slice(E::due($S, $g), 0, 3);
                $op = mt_rand(0, 99);
                if ($k !== 'main' && $due && $op < 35) {
                    $missed = array_values(array_filter($due, fn () => mt_rand(0, 3) === 0));
                    $S = E::plan($S, 'review', $g, $k, self::IDS, null, 0, $missed, $due, 0, $ev);
                } elseif ($op < 50 && $S['completed']) {
                    $missed = array_values(array_filter(array_map('strval', array_keys($S['completed'])), fn () => mt_rand(0, 2) === 0));
                    $S = E::plan($S, 'adventure', $g, $k, self::IDS, null, 0, $missed, [], 0, $ev);
                } else {
                    $id = self::IDS[mt_rand(0, count(self::IDS) - 1)];
                    $points = [100, 100, 90, 85, 80, 70, 60, 40][mt_rand(0, 7)];
                    $S = E::plan($S, 'lesson', $g, $k, self::IDS, $id, $points, [], [], mt_rand(1, 40), $ev);
                    $completed[$id] = true;
                    if ($k !== 'main') {
                        $best[$id] = max($best[$id] ?? 0, $points);
                        if ($points >= E::MASTERY) {
                            $mastered[$id] = true;
                        }
                    }
                }
                foreach ($ev as $e) {
                    $events[$e[0]][] = [$g, $e[1], $e[2]];
                }
                if ($D['pulled']) {
                    $agg['staleUploads']++;
                    $D['pulled'] = false;
                }
                $D['mem'] = $S;
                $D['ls'] = E::enc($S);
                unset($D);
            }
            // quiescence: both devices online, pages closed, a few rounds of hub syncs
            foreach ([0, 1] as $d) {
                $dev[$d]['online'] = true;
                $dev[$d]['mem'] = null;
            }
            for ($k = 0; $k < 4; $k++) {
                foreach ([0, 1] as $d) {
                    $sync($d, $g += 61_000, true);
                }
            }
            if ($dev[0]['ls'] !== $dev[1]['ls'] || $dev[0]['ls'] !== ($rows[self::KEY]['value'] ?? null)) {
                $agg['notConverged']++;
            }
            $F = json_decode($rows[self::KEY]['value'] ?? E::enc(E::fresh()), true);
            $agg['lostCompletion'] += count(array_diff_key($completed, $F['completed'] ?? []));
            foreach ($best as $id => $b) {
                $agg['lostBest'] += (($F['completed'][$id]['best'] ?? -1) !== $b) ? 1 : 0;
            }
            foreach ($mastered as $id => $_) {
                $agg['lostMastery'] += isset($F['completed'][$id]['masteredAt']) ? 0 : 1;
            }
            $rev = $F['review'] ?? [];
            foreach ($events as $id => $evs) {
                usort($evs, fn ($x, $y) => $x[0] <=> $y[0]);
                [$t, $what, $e] = end($evs);
                if ($what === 'del' && isset($rev[$id])) {
                    $agg['zombie']++;
                }
                if ($what === 'set' && ! isset($rev[$id])) {
                    $agg['lostReview']++;
                }
            }
        }

        return $agg;
    }

    public function test_learning_loop_with_markers_loses_nothing_with_two_devices(): void
    {
        foreach ([1, 2, 3] as $seed) {
            $r = $this->simulate($seed, 'patched', true);
            $this->assertGreaterThan(0, $r['staleUploads'], 'the histories include stale in-memory copies uploaded as newest');
            unset($r['staleUploads']);
            $this->assertSame(array_fill_keys(array_keys($r), 0), $r, "seed {$seed}");
        }
    }

    public function test_without_markers_completions_scores_and_mastery_are_kept_and_reviews_do_better_than_last_writer_wins(): void
    {
        foreach (['loop', 'mixed', 'mixedPatched'] as $mode) {
            foreach ([1, 2, 3] as $seed) {
                $r = $this->simulate($seed, $mode, true);
                $lww = $this->simulate($seed, $mode, false);
                foreach (['lostCompletion', 'lostBest', 'lostMastery', 'notConverged'] as $f) {
                    $this->assertSame(0, $r[$f], "{$mode} seed {$seed} {$f}");
                }
                $this->assertGreaterThan(0, $lww['lostCompletion'], 'last-writer-wins does lose completions in these histories');
                $this->assertLessThan($lww['zombie'] + $lww['lostReview'], $r['zombie'] + $r['lostReview'], "{$mode} seed {$seed}");
            }
        }
    }
}
