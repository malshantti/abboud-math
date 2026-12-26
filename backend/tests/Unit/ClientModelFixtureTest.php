<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tests\Unit\EarlyClientModel as E;
use Tests\Unit\G3ClientModel as G;

/**
 * The PHP client models of the merge property tests against the real JS of the learning-loop branches: random sessions that
 * tests/client-model-fixtures.cjs ran through the real plan() (fixtures in tests/fixtures/client-model, each naming the branch,
 * commit and sha256 of its source), replayed here step by step. Each step must save what the real code saved (compared by hash).
 * To recheck after a change of loop.js or early.js: node tests/client-model-fixtures.cjs --write g3|g1|g2 BRANCH, then this test.
 */
class ClientModelFixtureTest extends TestCase
{
    private static function fixture(string $name): array
    {
        $f = dirname(__DIR__).'/fixtures/client-model/'.$name.'.json';
        self::assertFileExists($f);

        return json_decode(file_get_contents($f), true, 512, JSON_THROW_ON_ERROR);
    }

    /** The canonical JSON of tests/client-model-fixtures.cjs: keys sorted, an empty map written as []. */
    private static function hash(mixed $x): string
    {
        $c = function ($v) use (&$c) {
            if (! is_array($v)) {
                return $v;
            }
            if (! array_is_list($v)) {
                ksort($v, SORT_STRING);
            }

            return array_map($c, $v);
        };

        return substr(hash('sha256', json_encode($c($x), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)), 0, 16);
    }

    public function test_the_grade_three_model_saves_what_the_real_loop_saves(): void
    {
        $fx = self::fixture('g3');
        $this->assertSame('g3/shared/loop.js', $fx['source']['file']);
        $seen = ['spaced' => 0, 'mixed' => 0, 'lesson' => 0, 'set' => 0, 'del' => 0, 'qOnly' => 0, 'injected' => 0, 'fullLog' => 0, 'marks' => 0];
        foreach ($fx['runs'] as $ri => $run) {
            $s = $run['start'];
            foreach ($run['steps'] as $i => $st) {
                if (isset($st['inj'])) { // a merged-in result of a device still on main: an untagged log entry
                    [$k, $pc, $t] = $st['inj'];
                    $s['done'][$k] = max($s['done'][$k] ?? 0, $pc);
                    $s['log'] = array_slice(array_merge($s['log'], [['t' => $t, 'k' => $k, 'n' => 'x', 'pc' => $pc]]), -200);
                    $seen['injected']++;
                }
                $seen['fullLog'] += count($s['log']) >= G::LOG_MAX ? 1 : 0;
                $items = array_map(fn ($x) => ['q' => $fx['qs'][$x[0]], 'from' => $x[1], 'g' => (bool) $x[2]], $st['it']);
                $first = array_map(fn ($c) => $c === '1', str_split($st['f']));
                $ev = [];
                $o = G::plan($s, $st['m'], $st['k'], $st['r'], $items, $first, $st['t'], $ev);
                $n = $o['next'];
                $got = self::hash(array_intersect_key($n, array_flip(['done', 'll', 'rgone', 'rv', 'seen']))); // a missing field stays missing
                $this->assertSame([$st['pc'], $st['h']], [$o['pc'], $got], "g3 run {$ri} step {$i} ({$st['m']}): ".json_encode(['state' => $s, 'php' => $n], JSON_UNESCAPED_UNICODE));
                $seen[$st['m']]++;
                foreach ($ev as [$t, , $what, $e]) {
                    $seen[$what]++;
                    $seen['qOnly'] += $what === 'set' && $e['t'] < $t ? 1 : 0;
                }
                $seen['marks'] = max($seen['marks'], count(array_filter(array_keys($n['seen']), fn ($k) => str_starts_with((string) $k, G::MARK))));
                $log = ['t' => $st['t'], 'k' => $st['k'] ?? '', 'n' => 'x', 'pc' => $o['pc']];
                if ($st['m'] === 'spaced') {
                    $log['review'] = true;
                }
                $log['lp'] = 1;
                $n['log'] = array_slice(array_merge($n['log'] ?? [], [$log]), -200);
                $s = $n;
            }
        }
        // the sessions exercised every path: the three quiz modes, queue changes and removals, changes of the missed questions
        // alone (they keep t), untagged results from main, a full log, and legacy mastery marks
        foreach (['spaced' => 100, 'mixed' => 100, 'lesson' => 300, 'set' => 300, 'del' => 30, 'qOnly' => 20, 'injected' => 50, 'fullLog' => 300, 'marks' => 2] as $k => $min) {
            $this->assertGreaterThanOrEqual($min, $seen[$k], $k.' '.json_encode($seen));
        }
    }

    public function test_the_grade_one_and_two_models_save_what_the_real_early_js_saves(): void
    {
        foreach (['g1', 'g2'] as $name) {
            $fx = self::fixture($name);
            $this->assertSame($name.'/shared/early.js', $fx['source']['file']);
            $seen = ['review' => 0, 'adventure' => 0, 'lesson' => 0, 'set' => 0, 'del' => 0];
            foreach ($fx['runs'] as $ri => $run) {
                $raw = null;
                foreach ($run['steps'] as $i => $st) {
                    $s = E::normalize($raw, $fx['ids'], $st['t'], 'patched');
                    $ev = [];
                    $next = E::plan($s, $st['m'], $st['t'], 'patched', $fx['ids'], $st['l'], $st['p'], $st['x'], $st['k'], $st['a'], $ev);
                    $this->assertSame($st['h'], self::hash($next), "{$name} run {$ri} step {$i} ({$st['m']}): ".json_encode(['state' => $s, 'php' => $next]));
                    $seen[$st['m']]++;
                    foreach ($ev as $e) {
                        $seen[$e[1]]++;
                    }
                    $raw = E::enc($next);
                }
            }
            foreach (['review' => 100, 'adventure' => 50, 'lesson' => 300, 'set' => 300, 'del' => 5] as $k => $min) {
                $this->assertGreaterThanOrEqual($min, $seen[$k], $name.' '.$k.' '.json_encode($seen));
            }
        }
    }
}
