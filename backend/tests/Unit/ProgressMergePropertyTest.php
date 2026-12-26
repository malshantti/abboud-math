<?php

namespace Tests\Unit;

use App\Support\ProgressMerge;
use PHPUnit\Framework\TestCase;

/**
 * Random three-device histories of `abboud_math_v1`, ported from the R5 reviewer's harness (/tmp/r5-tools/prop.php).
 * Two kinds of client: "old" writes review items without `t` and deletes them without a tombstone (app versions before
 * this branch); "new" stamps `t` on every review change and records finished items in `rgone` (g6/g8 math app.js now).
 */
class ProgressMergePropertyTest extends TestCase
{
    private const KEY = 'abboud_math_v1';

    private const SK = ['P01', 'P02', 'P03', 'S1-1-1', 'S1-1-2', 'S1-2-3', 'U1', 'U2'];

    private function fresh(): array
    {
        return ['name' => 'x', 'created' => '2026-12-01T00:00:00Z', 'points' => 0, 'streak' => 0, 'lastDay' => null, 'time' => 0, 'skills' => new \stdClass,
            'mis' => new \stdClass, 'diag' => null, 'quizzes' => [], 'sessions' => [], 'hearts' => 5, 'review' => new \stdClass, 'ach' => new \stdClass,
            'games' => new \stdClass, 'labs' => new \stdClass, 'reviewed' => 0];
    }

    /** One random app action on device $dev at time $now (ms; increases with $step on every device). */
    private function op(array $s, int $dev, int $step, bool $new): array
    {
        $s = json_decode(json_encode($s), true);
        $id = self::SK[mt_rand(0, count(self::SK) - 1)];
        $now = 1000 * $step + $dev;
        $day = 1 + intdiv($step, 3);
        switch (mt_rand(0, 6)) {
            case 0:
                $sk = $s['skills'][$id] ?? ['status' => 'untested', 'att' => 0, 'cor' => 0, 'best' => null, 'time' => 0, 'run' => 0];
                $sk['att']++;
                if (mt_rand(0, 1)) {
                    $sk['cor']++;
                    $sk['run']++;
                } else {
                    $sk['run'] = 0;
                }
                $sc = mt_rand(0, 100);
                $sk['best'] = max($sk['best'] ?? 0, $sc);
                $sk['status'] = $sc >= 80 ? 'mastered' : ($sk['status'] === 'mastered' ? 'mastered' : ($sc >= 50 ? 'learning' : 'weak'));
                $s['skills'][$id] = $sk;
                $s['points'] += 10;
                break;
            case 1:
                $s['quizzes'][] = ['id' => $id, 'date' => sprintf('2026-12-%02dT%02d:%02d:%02d.%03dZ', $day, $dev, mt_rand(0, 59), mt_rand(0, 59), mt_rand(0, 999)), 'score' => mt_rand(0, 100), 'n' => 10];
                $s['points'] += 15;
                break;
            case 2: // addReview
                $r = ['box' => 0, 'due' => $now, 'n' => ($s['review'][$id]['n'] ?? 0) + 1, 'mis' => null];
                if ($new) {
                    $r['t'] = $now;
                }
                $s['review'][$id] = $r;
                break;
            case 3: // reviewResult: finished (deleted) or wrong (box back to 0)
                if ($s['review']) {
                    $k = array_rand($s['review']);
                    if (mt_rand(0, 1)) {
                        unset($s['review'][$k]);
                        if ($new) {
                            $s['rgone'][$k] = $now;
                        }
                    } else {
                        $s['review'][$k]['box'] = 0;
                        if ($new) {
                            $s['review'][$k]['t'] = $now;
                        }
                    }
                }
                break;
            case 4:
                $s['time'] += 5;
                break;
            case 5:
                $s['lastDay'] = sprintf('2026-12-%02d', $day);
                $s['streak'] = ($s['streak'] ?? 0) + 1;
                break;
            case 6:
                $s['games']['race'] = max($s['games']['race'] ?? 0, mt_rand(0, 50));
                break;
        }

        return $s;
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

    private function enc(array $s): string
    {
        return json_encode($s, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** @return array<string,int> failure counts */
    private function histories(int $seed, bool $new): array
    {
        mt_srand($seed);
        $fail = ['idem' => 0, 'comm' => 0, 'assoc' => 0, 'lostMastered' => 0, 'lostQuiz' => 0, 'converge' => 0, 'zombie' => 0, 'lostReview' => 0, 'oneDeviceZombie' => 0];
        for ($trial = 0; $trial < 150; $trial++) {
            $base = $this->fresh();
            for ($i = 0, $n = mt_rand(0, 5); $i < $n; $i++) {
                $base = $this->op($base, 0, $i, $new);
            }
            [$A, $B, $C] = [$base, $base, $base];
            for ($i = 0, $n = mt_rand(1, 12); $i < $n; $i++) {
                $A = $this->op($A, 1, $i + 6, $new);
            }
            for ($i = 0, $n = mt_rand(1, 12); $i < $n; $i++) {
                $B = $this->op($B, 2, $i + 6, $new);
            }
            for ($i = 0, $n = mt_rand(1, 12); $i < $n; $i++) {
                $C = $this->op($C, 3, $i + 6, $new);
            }
            [$a, $b, $c] = [$this->enc($A), $this->enc($B), $this->enc($C)];
            $ab = $this->m($a, $b, true);
            if ($this->canon($this->m($ab, $ab, true)) !== $this->canon($ab) || $this->canon($this->m($ab, $b, true)) !== $this->canon($ab) || $this->canon($this->m($ab, $a, false)) !== $this->canon($ab)) {
                $fail['idem']++;
            }
            if ($this->canon($ab) !== $this->canon($this->m($b, $a, false))) {
                $fail['comm']++;
            }
            if ($this->canon($this->m($this->m($a, $b, true), $c, true)) !== $this->canon($this->m($a, $this->m($b, $c, true), true))) {
                $fail['assoc']++;
            }
            $M = json_decode($ab, true);
            foreach ([$A, $B] as $X) {
                foreach ($X['skills'] ?? [] as $id => $sk) {
                    if (($sk['status'] ?? '') === 'mastered' && ($M['skills'][$id]['status'] ?? '') !== 'mastered') {
                        $fail['lostMastered']++;
                    }
                }
                $qs = array_map('json_encode', $M['quizzes']);
                foreach ($X['quizzes'] as $q) {
                    if (! in_array(json_encode($q), $qs, true)) {
                        $fail['lostQuiz']++;
                    }
                }
            }
            if ($new) {
                // every review change carries its time: a finished item never comes back, an item queued later is never lost
                $gone = [];
                foreach ([$A, $B] as $X) {
                    foreach ($X['rgone'] ?? [] as $id => $t) {
                        $gone[$id] = max($gone[$id] ?? 0, $t);
                    }
                }
                $latest = [];
                foreach ([$A, $B] as $X) {
                    foreach ($X['review'] ?? [] as $id => $r) {
                        if (($r['t'] ?? -1) > ($latest[$id]['t'] ?? -1)) {
                            $latest[$id] = $r;
                        }
                    }
                }
                foreach ($latest as $id => $r) {
                    $should = ! isset($gone[$id]) || $gone[$id] < $r['t'];
                    if ($should && ($M['review'][$id] ?? null) != $r) {
                        $fail['lostReview']++;
                    }
                    if (! $should && isset($M['review'][$id])) {
                        $fail['zombie']++;
                    }
                }
                foreach ($M['review'] ?? [] as $id => $r) {
                    if (! isset($latest[$id])) {
                        $fail['zombie']++;
                    }
                }
            }
            // one device, both client kinds: whatever it removed from its queue since the last sync stays removed
            $srv = $this->m($this->enc($base), $a, true);
            $D = $this->op($this->op(json_decode($srv, true), 1, 40, $new), 1, 41, $new);
            $one = json_decode($this->m($srv, $this->enc($D), true), true);
            if (array_diff(array_keys($one['review'] ?? []), array_keys($D['review'] ?? []))) {
                $fail['oneDeviceZombie']++;
            }
            // a server and two devices syncing in random order agree. Current clients: the reviewer's loop, where a device
            // re-uploads its copy as "newer" every round even when it has not changed. Old clients (entries without t are
            // decided by the newer side): the loop sync.js really runs, where a device uploads only a value that changed
            // since its last pull and otherwise pulls; re-uploading an unchanged stale copy as newer would flip them.
            $srv = null;
            $dev = [$a, $b];
            $seen = [null, null];
            for ($round = 0; $round < 6; $round++) {
                foreach (mt_rand(0, 1) ? [0, 1] : [1, 0] as $d) {
                    if ($new || $dev[$d] !== $seen[$d]) {
                        $srv = $srv === null ? $dev[$d] : $this->m($srv, $dev[$d], true);
                    }
                    $dev[$d] = $seen[$d] = $srv;
                }
            }
            if ($this->canon($dev[0]) !== $this->canon($dev[1])) {
                $fail['converge']++;
            }
        }

        return array_filter($fail);
    }

    public function test_current_clients_merge_soundly_and_finished_reviews_never_return(): void
    {
        foreach ([1, 2, 3, 4] as $seed) {
            $this->assertSame([], $this->histories($seed, true), "seed {$seed}");
        }
    }

    public function test_older_clients_never_lose_mastery_or_quizzes_and_one_device_deletions_stick(): void
    {
        // Old clients record no removals, so with two devices an item one device finished can come back from the other
        // (counted nowhere here); everything else holds.
        foreach ([1, 2, 3, 4] as $seed) {
            $this->assertSame([], $this->histories($seed, false), "seed {$seed}");
        }
    }
}
