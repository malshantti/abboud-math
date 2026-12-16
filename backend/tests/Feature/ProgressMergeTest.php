<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\StudentProgressHistory;
use App\Models\User;
use App\Support\ProgressMerge;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** P0-1: two devices of one child keep both devices' progress for every schema the sync API stores. */
class ProgressMergeTest extends TestCase
{
    use RefreshDatabase;

    private function student(int $grade): Student
    {
        $u = User::factory()->create(['trial_ends_at' => now()->addDays(3)]);
        $this->actingAs($u);

        return $u->students()->create(['name' => 'زيتون', 'grade' => $grade]);
    }

    private function sync(Student $s, string $key, array|string $value, int $updated): array
    {
        $r = $this->putJson("/api/students/{$s->id}/progress", ['items' => [$key => ['value' => is_string($value) ? $value : json_encode($value, JSON_UNESCAPED_UNICODE), 'updated' => $updated]]])->assertOk();

        return json_decode($r->json("items.{$key}.value"), true) ?? [];
    }

    /** A g8 math blob as g8/math/app.js writes it (fresh() + norm()). */
    private function curr(array $over): array
    {
        return array_replace(['name' => 'زيتون', 'created' => '2026-12-01T08:00:00.000Z', 'points' => 0, 'streak' => 0, 'lastDay' => null, 'time' => 0,
            'skills' => new \stdClass, 'mis' => new \stdClass, 'diag' => null, 'quizzes' => [], 'sessions' => [], 'hearts' => 5, 'hLost' => 0, 'ach' => new \stdClass,
            'daily' => ['date' => '2026-12-10', 'n' => 0], 'goal' => 10, 'review' => new \stdClass, 'games' => new \stdClass, 'dch' => null, 'labs' => new \stdClass, 'reviewed' => 0], $over);
    }

    public function test_two_devices_editing_abboud_math_offline_both_keep_their_progress(): void
    {
        $s = $this->student(8);
        // Both devices start from the same synced state.
        $base = $this->curr(['points' => 100, 'skills' => ['P01' => ['status' => 'mastered', 'att' => 5, 'cor' => 5, 'best' => 100, 'time' => 60, 'run' => 5]]]);
        $this->sync($s, 'abboud_math_v1', $base, 1000);
        // Offline, device A masters S1-1-1 and takes a quiz; device B masters S1-1-2 and opens a lab.
        $a = $base;
        $a['points'] = 180;
        $a['streak'] = 2;
        $a['lastDay'] = '2026-12-10';
        $a['skills']['S1-1-1'] = ['status' => 'mastered', 'att' => 6, 'cor' => 6, 'best' => 100, 'time' => 120, 'run' => 6];
        $a['skills']['S1-1-2'] = ['status' => 'weak', 'att' => 3, 'cor' => 1, 'best' => 30, 'time' => 40, 'run' => 1];
        $a['quizzes'] = [['id' => 'S1-1-1', 'date' => '2026-12-10T09:00:00.000Z', 'score' => 100, 'n' => 5]];
        $a['ach'] = ['first' => '2026-12-10T09:00:00.000Z'];
        $b = $base;
        $b['points'] = 150;
        $b['streak'] = 1;
        $b['lastDay'] = '2026-12-11';
        $b['skills']['S1-1-2'] = ['status' => 'mastered', 'att' => 7, 'cor' => 7, 'best' => 90, 'time' => 200, 'run' => 7, 'unlocked' => true];
        $b['quizzes'] = [['id' => 'S1-1-2', 'date' => '2026-12-11T10:00:00.000Z', 'score' => 90, 'n' => 5]];
        $b['ach'] = ['first' => '2026-12-11T10:00:00.000Z', 'lab' => '2026-12-11T10:05:00.000Z'];
        $b['labs'] = ['frac' => 2];

        $this->sync($s, 'abboud_math_v1', $a, 2000);
        $m = $this->sync($s, 'abboud_math_v1', $b, 3000);

        $this->assertSame('mastered', $m['skills']['S1-1-1']['status'], 'device A mastery kept');
        $this->assertSame('mastered', $m['skills']['S1-1-2']['status'], 'device B mastery beats A weak');
        $this->assertSame('mastered', $m['skills']['P01']['status']);
        $this->assertSame(7, $m['skills']['S1-1-2']['att']);
        $this->assertSame(90, $m['skills']['S1-1-2']['best'], 'best score of either device');
        $this->assertTrue($m['skills']['S1-1-2']['unlocked']);
        $this->assertSame(180, $m['points'], 'points keep the larger value');
        $this->assertSame(['S1-1-1', 'S1-1-2'], array_column($m['quizzes'], 'id'), 'quizzes of both devices, by date');
        $this->assertSame('2026-12-10T09:00:00.000Z', $m['ach']['first'], 'earliest achievement date');
        $this->assertArrayHasKey('lab', $m['ach']);
        $this->assertSame(2, $m['labs']['frac']);
        $this->assertSame(['2026-12-11', 1], [$m['lastDay'], $m['streak']], 'streak of the device that played last');

        // Device A, still holding its own copy, uploads again later (older change time): nothing is lost, nothing changes.
        $again = $this->sync($s, 'abboud_math_v1', $a, 2500);
        $this->assertEquals($m, $again, 'merge is idempotent');
        // The g6 math app has the same schema and the same merge.
        $s6 = $this->student(6);
        $this->sync($s6, 'bustan_g6_math_v1', $this->curr(['skills' => ['P03' => ['status' => 'mastered']]]), 1000);
        $m6 = $this->sync($s6, 'bustan_g6_math_v1', $this->curr(['skills' => ['P04' => ['status' => 'learning']]]), 2000);
        $this->assertSame(['P03' => 'mastered', 'P04' => 'learning'], array_map(fn ($x) => $x['status'], $m6['skills']));
    }

    public function test_empty_objects_stay_objects_after_a_merge(): void
    {
        $s = $this->student(8);
        $this->sync($s, 'abboud_math_v1', $this->curr(['points' => 1]), 1000);
        $r = $this->putJson("/api/students/{$s->id}/progress", ['items' => ['abboud_math_v1' => ['value' => json_encode($this->curr(['points' => 2])), 'updated' => 2000]]]);
        $raw = $r->json('items.abboud_math_v1.value');
        $this->assertStringContainsString('"skills":{}', $raw);
        $this->assertStringContainsString('"quizzes":[]', $raw);
        $this->assertStringContainsString('"review":{}', $raw);
        // a map whose keys look like list indexes stays a map
        $this->assertSame('{"days":{"0":{"a":{"stars":1}}},"version":1}', ProgressMerge::merge('bustan_journal_v1', '{"days":{"0":{"a":{"stars":1}}},"version":1}', '{"days":{},"version":1}', true));
    }

    public function test_two_devices_merge_the_english_app(): void
    {
        $s = $this->student(6);
        $unit = fn ($lesson, $pn, $qb, $ql, $qn) => ['lesson' => $lesson, 'prac' => ['n' => $pn, 'ok' => $pn], 'quiz' => ['best' => $qb, 'last' => $ql, 'n' => $qn], 'speak' => ['n' => 0, 'best' => 0]];
        $a = ['v' => 1, 'xp' => 50, 'streak' => 3, 'lastDay' => '2026-12-12', 'units' => ['U1' => $unit(3, 4, 80, 80, 1)], 'skills' => ['listen' => ['n' => 4, 'ok' => 3]],
            'place' => ['d' => '2026-12-01', 'score' => 40], 'wrong' => [['u' => 'U1', 's' => 'spell', 'k' => 'spell', 't' => 5]], 'log' => [['d' => '2026-12-12', 'u' => 'U1', 'm' => 'quiz', 'ok' => 4, 'n' => 5]], 'min' => 30];
        $b = ['v' => 1, 'xp' => 40, 'streak' => 1, 'lastDay' => '2026-12-11', 'units' => ['U1' => $unit(5, 2, null, null, 0), 'U2' => $unit(1, 1, 60, 60, 1)], 'skills' => ['listen' => ['n' => 2, 'ok' => 2], 'spell' => ['n' => 1, 'ok' => 0]],
            'place' => ['d' => '2026-12-05', 'score' => 70], 'wrong' => [['u' => 'U2', 's' => 'order', 'k' => null, 't' => 7]], 'log' => [['d' => '2026-12-11', 'u' => 'U2', 'm' => 'quiz', 'ok' => 3, 'n' => 5]], 'min' => 12];
        $this->sync($s, 'bustan_g6_english_v1', $a, 2000);
        $m = $this->sync($s, 'bustan_g6_english_v1', $b, 1500);
        $this->assertSame(['U1', 'U2'], array_keys($m['units']));
        $this->assertSame(5, $m['units']['U1']['lesson']);
        $this->assertSame(['best' => 80, 'last' => 80, 'n' => 1], $m['units']['U1']['quiz'], 'a null quiz score never beats a real one');
        $this->assertSame(['n' => 4, 'ok' => 3], $m['skills']['listen']);
        $this->assertSame(70, $m['place']['score'], 'the later placement');
        $this->assertSame([5, 7], array_column($m['wrong'], 't'));
        $this->assertSame(['2026-12-11', '2026-12-12'], array_column($m['log'], 'd'));
        $this->assertSame([50, 30, 3, '2026-12-12'], [$m['xp'], $m['min'], $m['streak'], $m['lastDay']]);
    }

    public function test_journal_merge_follows_the_shared_contract(): void
    {
        $s = $this->student(7);
        $ev = fn ($t, $dev, $type = 'lesson_complete', $lesson = 'U1L1') => ['t' => $t, 'dev' => $dev, 'type' => $type, 'subject' => 'g7-math', 'lesson' => $lesson, 'score' => null, 'stars' => 3];
        $tabletEvents = [];
        for ($i = 1; $i <= 299; $i++) {
            $tabletEvents[] = $ev(1000 + $i, 'tab00001', 'lesson_open', 'L'.$i);
        }
        $phone = ['version' => 1,
            'days' => ['2026-12-14' => ['phone001' => ['stars' => 3, 'lessons' => 1, 'answers' => 9, 'subjects' => ['g7-math']]],
                '2026-12-15' => ['phone001' => ['stars' => 2, 'lessons' => 1, 'answers' => 4, 'subjects' => ['g7-math']]]],
            'events' => [$ev(5000, 'phone001'), $ev(6000, 'phone001'), $ev(1001, 'tab00001', 'lesson_open', 'L1')],
            'last' => ['subject' => 'g7-math', 'lesson' => 'U1L2', 'href' => '/g7/math/#/u/U1L2', 't' => 6000]];
        $tablet = ['version' => 1,
            'days' => ['2026-12-15' => ['tab00001' => ['stars' => 6, 'lessons' => 2, 'answers' => 20, 'subjects' => ['g7-science']],
                // a stale copy of the phone's entry: the larger values must survive
                'phone001' => ['stars' => 1, 'lessons' => 0, 'answers' => 2, 'subjects' => ['g7-arabic']]]],
            'events' => [...$tabletEvents, $ev(7000, 'tab00001', 'quiz_result', 'U2Q')],
            'last' => ['subject' => 'g7-science', 'lesson' => 'U1L1', 'href' => '/g7/science/#/u/U1L1', 't' => 5500]];

        $this->sync($s, 'bustan_journal_v1', $phone, 2000);
        $m = $this->sync($s, 'bustan_journal_v1', $tablet, 3000);

        $this->assertSame(['2026-12-14', '2026-12-15'], array_keys($m['days']));
        $this->assertSame(['stars' => 2, 'lessons' => 1, 'answers' => 4, 'subjects' => ['g7-math', 'g7-arabic']], $m['days']['2026-12-15']['phone001'], 'per (date, device) field max and subject union');
        $this->assertSame(6, $m['days']['2026-12-15']['tab00001']['stars']);
        $this->assertCount(300, $m['events'], 'newest 300 events');
        $this->assertSame(7000, end($m['events'])['t']);
        $ts = array_column($m['events'], 't');
        $this->assertSame($ts, array_values(array_unique($ts)), 'the event both devices hold is kept once');
        $sorted = $ts;
        sort($sorted);
        $this->assertSame($sorted, $ts, 'events in time order');
        $this->assertSame(6000, $m['last']['t'], 'last = the larger t, even from the older upload');
        $this->assertSame('U1L2', $m['last']['lesson']);
        // never last-writer-wins: a newer upload holding only today keeps every other day and device
        $m2 = $this->sync($s, 'bustan_journal_v1', ['version' => 1, 'days' => ['2026-12-16' => ['phone001' => ['stars' => 1, 'lessons' => 1, 'answers' => 1, 'subjects' => ['g7-math']]]], 'events' => [], 'last' => null], 4000);
        $this->assertSame(['2026-12-14', '2026-12-15', '2026-12-16'], array_keys($m2['days']));
        $this->assertCount(300, $m2['events']);
        $this->assertSame(6000, $m2['last']['t']);
    }

    public function test_reading_check_and_exam_result_merge(): void
    {
        $s = $this->student(8);
        $h = fn ($at, $code) => ['at' => $at, 'code' => $code, 'level' => 2];
        $this->sync($s, 'bk_mostawa_v1', ['name' => 'زيتون', 'grade' => 2, 'history' => [$h(100, 'A'), $h(300, 'C')]], 1000);
        $m = $this->sync($s, 'bk_mostawa_v1', ['name' => 'زيتون', 'grade' => 3, 'history' => [$h(100, 'A'), $h(200, 'B')]], 2000);
        $this->assertSame(['A', 'B', 'C'], array_column($m['history'], 'code'));
        $this->assertSame(3, $m['grade']);
        $this->sync($s, 'g8exam:u1u2:v1:last', ['date' => 5000, 'pct' => 90, 'total' => 27], 1000);
        $e = $this->sync($s, 'g8exam:u1u2:v1:last', ['date' => 4000, 'pct' => 40, 'total' => 12], 2000);
        $this->assertSame(90, $e['pct'], 'the most recent exam result, not the most recent upload');
    }

    public function test_unknown_keys_come_back_as_rejected(): void
    {
        $s = $this->student(8);
        $r = $this->putJson("/api/students/{$s->id}/progress", ['items' => [
            'bustan_g9_math_v1' => ['value' => '{}', 'updated' => 1000], 'made_up_key' => ['value' => 'x', 'updated' => 1000], 'en_rate' => ['value' => '1', 'updated' => 1000],
        ]])->assertOk();
        $this->assertEqualsCanonicalizing(['bustan_g9_math_v1', 'made_up_key'], $r->json('rejected'));
        $this->assertSame('1', $r->json('items.en_rate.value'));
        $this->assertSame(['en_rate'], $s->progress()->pluck('key')->all());
    }

    public function test_history_keeps_the_last_ten_versions_before_each_overwrite(): void
    {
        $s = $this->student(8);
        $this->sync($s, 'bustan_last', '{"n":0}', 1000);
        $this->assertSame(0, StudentProgressHistory::count(), 'a first value has nothing to keep');
        $this->sync($s, 'bustan_last', '{"n":0}', 1500);
        $this->assertSame(0, StudentProgressHistory::count(), 'an unchanged value writes no history');
        for ($i = 1; $i <= 12; $i++) {
            $this->sync($s, 'bustan_last', '{"n":'.$i.'}', 1000 + 1000 * $i);
        }
        $rows = $s->progressHistory()->where('key', 'bustan_last')->orderBy('id')->get();
        $this->assertCount(10, $rows, 'only the newest 10 versions per key');
        $this->assertSame(['{"n":2}', '{"n":11}'], [$rows->first()->value, $rows->last()->value]);
        $this->assertSame(12000, $rows->last()->client_updated_at);
        $this->assertSame('replace', $rows->last()->reason);
        // an older upload that loses last-write-wins changes nothing and keeps nothing
        $this->sync($s, 'bustan_last', '{"n":99}', 500);
        $this->assertSame(10, $s->progressHistory()->where('key', 'bustan_last')->count());
        $this->assertSame('{"n":11}', $s->progressHistory()->where('key', 'bustan_last')->orderByDesc('id')->value('value'));

        // a merge keeps the value from before the merge
        $this->sync($s, 'abboud_math_v1', $this->curr(['points' => 5]), 1000);
        $before = $s->progress()->where('key', 'abboud_math_v1')->value('value');
        $this->sync($s, 'abboud_math_v1', $this->curr(['points' => 9]), 2000);
        $snap = $s->progressHistory()->where('key', 'abboud_math_v1')->sole();
        $this->assertSame([$before, 'merge', 1000], [$snap->value, $snap->reason, $snap->client_updated_at]);

        // deleting the student removes the history with the progress (same cascade)
        $s->delete();
        $this->assertSame(0, StudentProgressHistory::count());
    }
}
