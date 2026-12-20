<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\SyncController;
use App\Models\Student;
use App\Models\StudentProgressHistory;
use App\Models\User;
use App\Support\Ar;
use App\Support\ProgressMerge;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/** Round 2 of the sync-merge review (R5): what the apps remove or reset stays removed, and saving never depends on history. */
class ProgressSyncSafetyTest extends TestCase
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

    private function forgetHistoryTable(): void
    {
        if (method_exists(StudentProgressHistory::class, 'forgetAvailability')) {
            StudentProgressHistory::forgetAvailability();
        }
    }

    private function curr(array $over): array
    {
        return array_replace(['name' => 'زيتون', 'created' => '2026-12-01T08:00:00.000Z', 'points' => 0, 'streak' => 0, 'lastDay' => null, 'time' => 0,
            'skills' => new \stdClass, 'mis' => new \stdClass, 'diag' => null, 'quizzes' => [], 'sessions' => [], 'hearts' => 5, 'hLost' => 0, 'ach' => new \stdClass,
            'daily' => ['date' => '2026-12-10', 'n' => 0], 'goal' => 10, 'review' => new \stdClass, 'games' => new \stdClass, 'dch' => null, 'labs' => new \stdClass, 'reviewed' => 0], $over);
    }

    /** R5 P0-1: one child, one device: a finished review is deleted by the app and must not come back from the server copy. */
    public function test_one_device_a_finished_review_stays_finished(): void
    {
        $s = $this->student(8);
        $skills = ['P01' => ['status' => 'weak', 'att' => 3, 'cor' => 1, 'run' => 0]];
        // an item queued by the current app version carries t; P02 was queued by an older version (no t)
        $v1 = $this->curr(['points' => 10, 'skills' => $skills, 'review' => ['P01' => ['box' => 3, 'due' => 5000, 'n' => 1, 'mis' => null, 't' => 4000], 'P02' => ['box' => 1, 'due' => 4000, 'n' => 1, 'mis' => null]]]);
        $this->sync($s, 'abboud_math_v1', $v1, 1000);

        // the child finishes P01's review: the app deletes it and records when (rgone)
        $v2 = $v1;
        unset($v2['review']['P01']);
        $v2['rgone'] = ['P01' => 9000];
        $v2['reviewed'] = 4;
        $m = $this->sync($s, 'abboud_math_v1', $v2, 2000);
        $this->assertArrayNotHasKey('P01', $m['review'], 'a finished review stays finished');
        $this->assertArrayHasKey('P02', $m['review']);
        $this->assertSame(['P01' => 9000], $m['rgone']);

        // an older app version deletes P02 without recording it: the newer upload still decides for entries without t
        $v3 = $v2;
        unset($v3['review']['P02']);
        $m = $this->sync($s, 'abboud_math_v1', $v3, 3000);
        $this->assertSame([], (array) $m['review'], 'both items gone');

        // a second device still holding the old copy uploads it (older or newer change time): P01 stays gone (it has a tombstone)
        $m = $this->sync($s, 'abboud_math_v1', $v1, 2500);
        $this->assertArrayNotHasKey('P01', $m['review']);
        $m = $this->sync($s, 'abboud_math_v1', $v1 + ['rgone' => []], 3500);
        $this->assertArrayNotHasKey('P01', $m['review'], 'a stale copy never brings a finished review back');

        // the same skill is missed again later: it comes back, newer than its tombstone
        $v4 = $v3;
        $v4['review'] = ['P01' => ['box' => 0, 'due' => 12000, 'n' => 2, 'mis' => null, 't' => 12000]];
        $m = $this->sync($s, 'abboud_math_v1', $v4, 4000);
        $this->assertSame(0, $m['review']['P01']['box']);
    }

    /** R5 P0-1: a wrong review answer resets the box to 0 (the app stamps t); the larger box of the server copy must not win. */
    public function test_a_wrong_review_answer_resets_the_box(): void
    {
        $s = $this->student(8);
        $v1 = $this->curr(['review' => ['P01' => ['box' => 3, 'due' => 5000, 'n' => 1, 'mis' => null, 't' => 4000]],
            'skills' => ['P01' => ['status' => 'learning', 'att' => 9, 'cor' => 7, 'run' => 4]]]);
        $this->sync($s, 'abboud_math_v1', $v1, 1000);
        $v2 = $v1;
        $v2['review']['P01'] = ['box' => 0, 'due' => 9000, 'n' => 1, 'mis' => null, 't' => 9000];
        $v2['skills']['P01']['att'] = 10;
        $v2['skills']['P01']['run'] = 0; // R5 P2-1: a wrong answer resets the run
        $m = $this->sync($s, 'abboud_math_v1', $v2, 2000);
        $this->assertSame([0, 9000], [$m['review']['P01']['box'], $m['review']['P01']['due']]);
        $this->assertSame(0, $m['skills']['P01']['run'], 'run from the newer side, not the larger one');
        $this->assertSame(10, $m['skills']['P01']['att']);
        // an old copy with the larger box arrives later: the entry with the later change wins
        $m = $this->sync($s, 'abboud_math_v1', $v1, 3000);
        $this->assertSame(0, $m['review']['P01']['box']);
    }

    /** R5 P0-1: two devices: a review added on one device and one finished on the other are both kept. */
    public function test_two_devices_review_additions_and_finishes_both_survive(): void
    {
        $base = $this->curr(['review' => ['P01' => ['box' => 2, 'due' => 100, 'n' => 1, 'mis' => null, 't' => 100]]]);
        $a = $base;
        $a['review']['P05'] = ['box' => 0, 'due' => 500, 'n' => 1, 'mis' => null, 't' => 500];
        $b = $base;
        unset($b['review']['P01']);
        $b['rgone'] = ['P01' => 400];
        foreach ([true, false] as $bNewer) {
            $m = json_decode(ProgressMerge::merge('abboud_math_v1', json_encode($a), json_encode($b), $bNewer), true);
            $this->assertSame(['P05'], array_keys($m['review']), 'A added P05, B finished P01');
        }
    }

    /** R5 P0-1: ui7 English: a mistake corrected in review mode stays corrected, on one device and against a stale device. */
    public function test_english_corrected_mistake_stays_corrected(): void
    {
        $s = $this->student(6);
        $w = fn ($u, $sk, $t) => ['u' => $u, 's' => $sk, 'k' => null, 't' => $t];
        $v1 = ['v' => 1, 'xp' => 50, 'units' => ['U1' => ['quiz' => ['best' => 60, 'last' => 60, 'n' => 1]]], 'wrong' => [$w('U1', 'gram', 1000), $w('U2', 'spell', 1100)], 'log' => []];
        $this->sync($s, 'bustan_g6_english_v1', $v1, 1000);
        $v2 = $v1;
        $v2['wrong'] = [$w('U2', 'spell', 1100)];
        $v2['wfix'] = ['U1|gram' => 5000];
        $v2['xp'] = 55;
        $m = $this->sync($s, 'bustan_g6_english_v1', $v2, 2000);
        $this->assertSame(['U2|spell'], array_map(fn ($x) => $x['u'].'|'.$x['s'], $m['wrong']), 'the corrected mistake is gone');
        $m = $this->sync($s, 'bustan_g6_english_v1', $v1, 3000);
        $this->assertCount(1, $m['wrong'], 'a stale device does not bring it back');
        // the same mistake made again later is a new entry
        $v3 = $v2;
        $v3['wrong'][] = $w('U1', 'gram', 6000);
        $m = $this->sync($s, 'bustan_g6_english_v1', $v3, 4000);
        $this->assertSame([1100, 6000], array_column($m['wrong'], 't'));
    }

    /** R5 P1-2: «مسح كل التقدّم» writes a new epoch; the reset blob replaces the server copy and a stale device cannot undo it. */
    public function test_parent_reset_sticks_for_a_logged_in_child(): void
    {
        $this->forgetHistoryTable();
        $s = $this->student(8);
        $old = $this->curr(['points' => 500, 'skills' => ['P01' => ['status' => 'mastered', 'att' => 9, 'cor' => 9, 'best' => 100]],
            'quizzes' => [['id' => 'U1', 'date' => '2026-12-01T09:00:00.000Z', 'score' => 90, 'n' => 10]]]);
        $this->sync($s, 'abboud_math_v1', $old, 1000);
        $reset = $this->curr(['epoch' => 1765000000000]);
        $m = $this->sync($s, 'abboud_math_v1', $reset, 2000);
        $this->assertSame([], (array) $m['skills'], 'mastered skills do not come back after a reset');
        $this->assertSame([0, []], [$m['points'], $m['quizzes']]);
        $snap = $s->progressHistory()->where('key', 'abboud_math_v1')->orderByDesc('id')->first();
        $this->assertSame('reset', $snap->reason, 'the version from before the reset is always kept');
        $this->assertStringContainsString('"mastered"', $snap->value);

        // another device still has the old progress and uploads it with a newer change time: the reset stays
        $m = $this->sync($s, 'abboud_math_v1', $old, 3000);
        $this->assertSame([], (array) $m['skills']);
        $this->assertSame(1765000000000, $m['epoch']);

        // after the reset, both devices merge as usual again (same epoch)
        $after = $reset;
        $after['skills'] = ['P02' => ['status' => 'learning', 'att' => 2, 'cor' => 1]];
        $m = $this->sync($s, 'abboud_math_v1', $after, 4000);
        $other = $reset;
        $other['skills'] = ['P03' => ['status' => 'mastered', 'att' => 5, 'cor' => 5]];
        $m = $this->sync($s, 'abboud_math_v1', $other, 3500);
        $this->assertSame(['P02', 'P03'], array_keys($m['skills']));
        $this->assertTrue(ProgressMerge::resets('abboud_math_v1', json_encode($old), json_encode($reset)));
        $this->assertFalse(ProgressMerge::resets('abboud_math_v1', json_encode($reset), json_encode($old)));
    }

    /** R5 P1-3: code deployed before the migration: saving works, history is skipped. */
    public function test_sync_works_without_the_history_table(): void
    {
        $s = $this->student(8);
        $this->sync($s, 'abboud_math_v1', $this->curr(['points' => 1]), 1000);
        Schema::drop('student_progress_history');
        $this->forgetHistoryTable();
        try {
            $m = $this->sync($s, 'abboud_math_v1', $this->curr(['points' => 7]), 2000);
            $this->assertSame(7, $m['points']);
            foreach (['"a"' => 1000, '"b"' => 2000] as $v => $t) {
                $this->putJson("/api/students/{$s->id}/progress", ['items' => ['bustan_student_name' => ['value' => $v, 'updated' => $t]]])->assertOk();
            }
            $this->assertSame('"b"', $s->progress()->where('key', 'bustan_student_name')->value('value'));
        } finally {
            $this->forgetHistoryTable();
        }
    }

    /** R5 P1-5: the server limit is one constant, and the per-student key list needs batches (sync.js sends 40 at a time). */
    public function test_more_keys_than_the_limit_are_refused_as_a_whole(): void
    {
        $this->assertSame(40, SyncController::MAX_ITEMS, 'production has 40; sync.js SYNC_BATCH must not exceed it');
        $s = $this->student(8);
        $items = [];
        foreach (array_slice(array_merge(Ar::SYNC_KEYS, ['x1', 'x2']), 0, SyncController::MAX_ITEMS + 1) as $k) {
            $items[$k] = ['value' => '1', 'updated' => 1000];
        }
        $this->putJson("/api/students/{$s->id}/progress", ['items' => $items])->assertStatus(422);
        $this->putJson("/api/students/{$s->id}/progress", ['items' => array_slice($items, 0, SyncController::MAX_ITEMS, true)])->assertOk();
    }

    /** R5 P1-7: a value the server will not store is reported in `rejected`, never dropped silently. */
    public function test_values_the_server_does_not_store_are_rejected(): void
    {
        $s = $this->student(8);
        $this->sync($s, 'abboud_math_v1', $this->curr(['points' => 3]), 1000);
        $big = json_encode($this->curr(['points' => 9, 'quizzes' => array_fill(0, 20000, ['id' => 'U1', 'date' => '2026-12-01T09:00:00.000Z', 'score' => 90, 'n' => 10])]));
        $this->assertGreaterThan(1_000_000, strlen($big));
        $r = $this->putJson("/api/students/{$s->id}/progress", ['items' => [
            'abboud_math_v1' => ['value' => $big, 'updated' => 2000],
            'en_rate' => ['value' => 5, 'updated' => 2000],
            'en_sfx' => ['value' => '1', 'updated' => 0],
            'en_zay' => ['value' => '1', 'updated' => 2000],
        ]])->assertOk();
        $this->assertEqualsCanonicalizing(['abboud_math_v1', 'en_rate', 'en_sfx'], $r->json('rejected'));
        $this->assertSame(3, json_decode($r->json('items.abboud_math_v1.value'), true)['points'], 'stored copy unchanged');
        $this->assertSame('1', $r->json('items.en_zay.value'));
    }

    /** R5 P2-2: journal events with the same time keep one order whichever device uploads first. */
    public function test_journal_event_order_does_not_depend_on_merge_order(): void
    {
        $ev = fn ($dev, $lesson) => ['t' => 5000, 'dev' => $dev, 'type' => 'lesson_open', 'subject' => 'g7-math', 'lesson' => $lesson, 'score' => null, 'stars' => null];
        $a = json_encode(['version' => 1, 'days' => new \stdClass, 'events' => [$ev('bbbb0002', 'L2'), $ev('aaaa0001', 'L9')], 'last' => null]);
        $b = json_encode(['version' => 1, 'days' => new \stdClass, 'events' => [$ev('aaaa0001', 'L1')], 'last' => null]);
        $this->assertSame(ProgressMerge::merge('bustan_journal_v1', $a, $b, true), ProgressMerge::merge('bustan_journal_v1', $b, $a, false));
    }
}
