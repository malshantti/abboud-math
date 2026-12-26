<?php

namespace Tests\Unit;

use App\Support\ProgressMerge;
use PHPUnit\Framework\TestCase;
use Tests\Unit\EarlyClientModel as E;

/**
 * Random two- and three-device histories of grade 1–2 progress (`bustan_g1_*_v1`, `bustan_g2_*_v1`), with the apps ported in
 * EarlyClientModel. Checks the merge itself: idempotent, commutative, never loses a completion, keeps the best score, the most
 * plays, the first mastery and the first completion, keeps fields it does not know, and, for app versions that write `t` and
 * `rgone`, decides every review entry like its latest change.
 */
class EarlyProgressMergePropertyTest extends TestCase
{
    private const KEY = 'bustan_g1_math_v1';

    private const IDS = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];

    /** One random session on a device ($kind app version) at time $now; adds the queue changes to $events with that time. */
    private function op(array $s, string $kind, int $now, array &$events): array
    {
        $ev = [];
        $r = mt_rand(0, 99);
        $done = array_map('strval', array_keys($s['completed']));
        if ($r < 50 || ! $done) {
            $points = [100, 100, 90, 85, 80, 70, 60, 40][mt_rand(0, 7)];
            $s = E::plan($s, 'lesson', $now, $kind, self::IDS, self::IDS[mt_rand(0, count(self::IDS) - 1)], $points, [], [], mt_rand(1, 40), $ev);
        } elseif ($r < 65) {
            $missed = array_values(array_filter($done, fn () => mt_rand(0, 2) === 0));
            $s = E::plan($s, 'adventure', $now, $kind, self::IDS, null, 0, $missed, [], 0, $ev);
        } else {
            $picked = array_slice(E::due($s, $now), 0, 3);
            $missed = array_values(array_filter($picked, fn () => mt_rand(0, 3) === 0));
            $s = E::plan($s, 'review', $now, $kind, self::IDS, null, 0, $missed, $picked, 0, $ev);
        }
        foreach ($ev as $e) {
            $events[] = [$now, ...$e];
        }
        // fields of a later app version this merge does not know (the apps themselves drop them on load)
        if (mt_rand(0, 9) === 0) {
            $s['zz'.mt_rand(0, 2)] = ['v' => mt_rand(0, 9)];
        }
        if ($s['completed'] && mt_rand(0, 9) === 0) {
            $id = array_rand($s['completed']);
            $s['completed'][$id]['xx'] = mt_rand(0, 9);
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

    private static function ms(string $iso): int
    {
        return (int) (new \DateTimeImmutable($iso))->format('Uv');
    }

    /** @return array<string,int> failure counts (and, under 'info', counts that are reported but not failures) */
    private function histories(int $seed, array $kinds, int $trials = 150): array
    {
        mt_srand($seed);
        $fail = ['idem' => 0, 'comm' => 0, 'lostCompletion' => 0, 'best' => 0, 'plays' => 0, 'masteredAt' => 0, 'firstAt' => 0, 'unknownLost' => 0,
            'zombie' => 0, 'lostReview' => 0, 'oneDeviceZombie' => 0, 'notEarly' => 0];
        $info = ['assoc' => 0, 'zombie' => 0, 'lostReview' => 0];
        for ($trial = 0; $trial < $trials; $trial++) {
            $g = 1_765_000_000_000 + mt_rand(0, 86_400_000);
            $ev = [[], [], [], []];
            $base = E::fresh();
            for ($i = 0, $n = mt_rand(0, 6); $i < $n; $i++) {
                $base = $this->op($base, $kinds[0], $g += mt_rand(60_000, 2 * E::DAY), $ev[0]);
            }
            $dev = [$base, $base, $base];
            $t0 = $g;
            foreach ([0, 1, 2] as $d) {
                $t = $t0;
                for ($i = 0, $n = mt_rand(1, 12); $i < $n; $i++) {
                    $dev[$d] = $this->op($dev[$d], $kinds[$d], $t += mt_rand(60_000, 2 * E::DAY) + $d, $ev[$d + 1]);
                }
            }
            [$A, $B, $C] = $dev;
            [$a, $b, $c] = [E::enc($A), E::enc($B), E::enc($C)];
            $ab = $this->m($a, $b, true);
            $M = json_decode($ab, true);
            if (($M['version'] ?? null) !== 1) {
                $fail['notEarly']++;
            }
            if ($this->canon($this->m($ab, $ab, true)) !== $this->canon($ab) || $this->canon($this->m($ab, $b, true)) !== $this->canon($ab) || $this->canon($this->m($ab, $a, false)) !== $this->canon($ab)) {
                $fail['idem']++;
            }
            if ($this->canon($ab) !== $this->canon($this->m($b, $a, false))) {
                $fail['comm']++;
            }
            if ($this->canon($this->m($this->m($a, $b, true), $c, true)) !== $this->canon($this->m($a, $this->m($b, $c, true), true))) {
                $info['assoc']++;
                $fail['assoc'] = ($fail['assoc'] ?? 0) + ($kinds === ['patched', 'patched', 'patched'] ? 1 : 0);
            }
            foreach (array_unique(array_merge(array_keys($A['completed']), array_keys($B['completed']))) as $id) {
                $r = $M['completed'][$id] ?? null;
                if (! $r) {
                    $fail['lostCompletion']++;

                    continue;
                }
                $xs = array_values(array_filter([$A['completed'][$id] ?? null, $B['completed'][$id] ?? null]));
                $best = array_filter(array_column($xs, 'best'), 'is_int');
                if (($best ? max($best) : null) !== ($r['best'] ?? null)) {
                    $fail['best']++;
                }
                $plays = array_filter(array_column($xs, 'plays'), 'is_int');
                if (($plays ? max($plays) : null) !== ($r['plays'] ?? null)) {
                    $fail['plays']++;
                }
                $mat = array_map([self::class, 'ms'], array_filter(array_column($xs, 'masteredAt'), 'is_string'));
                if (($mat ? min($mat) : null) !== (isset($r['masteredAt']) ? self::ms($r['masteredAt']) : null)) {
                    $fail['masteredAt']++;
                }
                if (self::ms($r['at']) !== min(array_map(fn ($x) => self::ms($x['at']), $xs))) {
                    $fail['firstAt']++;
                }
                foreach ($xs as $x) {
                    if (array_key_exists('xx', $x) && ! array_key_exists('xx', $r)) {
                        $fail['unknownLost']++;
                    }
                }
            }
            foreach ([$A, $B] as $X) {
                foreach (array_keys($X) as $k) {
                    if (str_starts_with($k, 'zz') && ! array_key_exists($k, $M)) {
                        $fail['unknownLost']++;
                    }
                }
            }
            // the queue against its real history: the latest change of each lesson on either device, after the common base
            $last = [];
            foreach (array_merge($ev[1], $ev[2]) as [$t, $id, $what, $e]) {
                if (! isset($last[$id]) || $t >= $last[$id][0]) {
                    $last[$id] = [$t, $what, $e];
                }
            }
            $z = $l = 0;
            foreach ($last as $id => [$t, $what, $e]) {
                if ($what === 'del' && isset($M['review'][$id])) {
                    $z++;
                }
                if ($what === 'set' && ($M['review'][$id] ?? null) != $e) {
                    $l++;
                }
            }
            $strict = $kinds[1] === 'patched' && $kinds[2] === 'patched';
            $fail['zombie'] += $strict ? $z : 0;
            $fail['lostReview'] += $strict ? $l : 0;
            $info['zombie'] += $z;
            $info['lostReview'] += $l;
            // one device: what it removed from its queue since its last sync stays removed (main keeps no queue: nothing to remove)
            $srv = $this->m(E::enc($base), $a, true);
            $D = json_decode($srv, true);
            $evd = [];
            for ($i = 0; $i < 3; $i++) {
                $D = $this->op(E::normalize(E::enc($D), self::IDS, $t, $kinds[1]) + array_filter($D, fn ($k) => str_starts_with($k, 'zz'), ARRAY_FILTER_USE_KEY), $kinds[1], $t += E::DAY, $evd);
            }
            $one = json_decode($this->m($srv, E::enc($D), true), true);
            if ($kinds[1] !== 'main' && array_diff(array_keys($one['review'] ?? []), array_keys($D['review'] ?? []))) {
                $fail['oneDeviceZombie']++;
            }
        }

        return ['fail' => array_filter($fail), 'info' => $info];
    }

    /** Also associative here. Without markers (the next two tests) about 5% of three-device histories depend on the merge order. */
    public function test_learning_loop_with_markers_merges_soundly_and_decides_every_review_by_its_latest_change(): void
    {
        foreach ([1, 2, 3, 4] as $seed) {
            $r = $this->histories($seed, ['patched', 'patched', 'patched']);
            $this->assertSame([], $r['fail'], "seed {$seed}");
        }
    }

    public function test_learning_loop_as_built_never_loses_completions_scores_or_unknown_fields(): void
    {
        foreach ([1, 2, 3, 4] as $seed) {
            $r = $this->histories($seed, ['loop', 'loop', 'loop']);
            $this->assertSame([], $r['fail'], "seed {$seed}");
        }
    }

    public function test_mixed_app_versions_never_lose_completions_scores_or_unknown_fields(): void
    {
        // an old app version (main) drops best, plays, masteredAt and the queue on every save; the merge keeps them from the other side
        foreach ([1, 2, 3] as $seed) {
            foreach ([['loop', 'main', 'loop'], ['patched', 'loop', 'main'], ['main', 'patched', 'main'], ['main', 'main', 'main']] as $kinds) {
                $r = $this->histories($seed, $kinds, 100);
                $this->assertSame([], $r['fail'], "seed {$seed} ".implode('/', $kinds));
            }
        }
    }

    public function test_an_old_app_version_upload_keeps_the_queue_and_scores(): void
    {
        $loop = ['version' => 1, 'completed' => ['L1' => ['at' => '2026-12-01T08:00:00.000Z', 'attempts' => 4, 'best' => 60, 'plays' => 1]], 'rounds' => 0, 'last' => 'L1',
            'review' => ['L1' => ['box' => 0, 'due' => E::dayStart(1_764_576_000_000, 1), 'n' => 1]]];
        // the same lesson list read and saved by main's early.js: best, plays and review are gone, and a new lesson was completed
        $old = ['version' => 1, 'completed' => ['L1' => ['at' => '2026-12-01T08:00:00.000Z', 'attempts' => 4], 'L2' => ['at' => '2026-12-02T08:00:00.000Z', 'attempts' => 7]], 'rounds' => 1, 'last' => 'L2'];
        $m = json_decode(ProgressMerge::merge(self::KEY, json_encode($loop), json_encode($old), true), true);
        $this->assertSame(['L1', 'L2'], array_keys($m['completed']));
        $this->assertSame(60, $m['completed']['L1']['best']);
        $this->assertSame(1, $m['completed']['L1']['plays']);
        $this->assertSame($loop['review'], $m['review'], 'the queue survives an app version that does not know it');
        $this->assertSame('L2', $m['last']);
        $this->assertSame(1, $m['rounds']);
    }

    public function test_a_finished_review_in_the_last_box_stays_finished_without_markers(): void
    {
        $due = E::dayStart(1_764_576_000_000, 7);
        $rec = ['at' => '2026-11-20T08:00:00.000Z', 'attempts' => 4, 'best' => 85, 'plays' => 3, 'masteredAt' => '2026-11-25T08:00:00.000Z'];
        $stale = ['version' => 1, 'completed' => ['L1' => $rec, 'L2' => $rec], 'rounds' => 0, 'last' => 'L1',
            'review' => ['L1' => ['box' => 2, 'due' => $due, 'n' => 3], 'L2' => ['box' => 1, 'due' => $due - 4 * E::DAY, 'n' => 2]]];
        // the tablet passed both reviews: L1 left the queue, L2 moved to the last box
        $tablet = $stale;
        unset($tablet['review']['L1']);
        $tablet['review']['L2'] = ['box' => 2, 'due' => $due + 3 * E::DAY, 'n' => 3];
        foreach ([[$stale, $tablet, true], [$stale, $tablet, false], [$tablet, $stale, true], [$tablet, $stale, false]] as [$x, $y, $w]) {
            $m = json_decode(ProgressMerge::merge(self::KEY, json_encode($x), json_encode($y), $w), true);
            $this->assertSame(['L2' => $tablet['review']['L2']], $m['review'], 'a phone with the old copy, newer or not, does not bring L1 back');
        }
        // a lesson the other device never completed cannot have been finished there: its entry is kept even in the last box
        $phone = ['version' => 1, 'completed' => ['L2' => $rec], 'rounds' => 0, 'last' => 'L2'];
        $phone['completed']['L2']['best'] = 90;
        $m = json_decode(ProgressMerge::merge(self::KEY, json_encode($stale), json_encode($phone), true), true);
        $this->assertArrayHasKey('L1', $m['review']);
    }

    public function test_markers_from_the_ui7_apps_are_honoured(): void
    {
        $now = 1_765_000_000_000;
        $rec = ['at' => '2026-12-01T08:00:00.000Z', 'attempts' => 4, 'best' => 60, 'plays' => 1];
        $a = ['version' => 1, 'completed' => ['L1' => $rec], 'rounds' => 0, 'last' => 'L1', 'review' => ['L1' => ['box' => 0, 'due' => $now, 'n' => 1, 't' => $now - 1000]]];
        $b = ['version' => 1, 'completed' => ['L1' => $rec], 'rounds' => 0, 'last' => 'L1', 'rgone' => ['L1' => $now]];
        $m = json_decode(ProgressMerge::merge(self::KEY, json_encode($a), json_encode($b), false), true);
        $this->assertArrayNotHasKey('review', $m, 'removed after its last change: stays removed, and an empty queue is left out like the app does');
        $this->assertSame(['L1' => $now], $m['rgone']);
        // queued again later than the removal: back in the queue
        $a['review']['L1']['t'] = $now + 5000;
        $m = json_decode(ProgressMerge::merge(self::KEY, json_encode($a), json_encode($b), false), true);
        $this->assertSame($a['review']['L1'], $m['review']['L1']);
    }

    public function test_only_valid_early_blobs_are_merged(): void
    {
        $ok = json_encode(['version' => 1, 'completed' => ['L1' => ['at' => '2026-12-01T08:00:00.000Z', 'attempts' => 1]], 'rounds' => 0, 'last' => null]);
        $this->assertNull(ProgressMerge::merge(self::KEY, $ok, json_encode(['version' => 2, 'completed' => []]), true), 'another version: last writer wins, as before');
        $this->assertNull(ProgressMerge::merge(self::KEY, $ok, '[]', true));
        $this->assertNull(ProgressMerge::merge(self::KEY, $ok, 'not json', true));
        $m = json_decode(ProgressMerge::merge('bustan_g2_arabic_v1', $ok, json_encode(['version' => 1, 'completed' => new \stdClass, 'rounds' => 3, 'last' => null]), true));
        $this->assertInstanceOf(\stdClass::class, $m->completed);
        $this->assertSame(3, $m->rounds);
        $empty = ProgressMerge::merge('bustan_g2_arabic_v1', json_encode(['version' => 1, 'completed' => new \stdClass, 'rounds' => 0, 'last' => null]),
            json_encode(['version' => 1, 'completed' => new \stdClass, 'rounds' => 1, 'last' => null]), true);
        $this->assertSame('{"version":1,"completed":{},"rounds":1,"last":null}', $empty, '{} stays an object');
    }
}
