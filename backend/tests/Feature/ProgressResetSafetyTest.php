<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\StudentProgressHistory;
use App\Models\User;
use App\Support\ProgressMerge;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * R7 N1 and N3: a reset epoch wipes the family account copy only for a fresh, deliberate «مسح» sent with a normal sync.
 * A restored backup, a first link (import) and a reset that reaches the server after other devices kept playing are merged,
 * so they never wipe newer progress. The copy from before a reset is kept however much is played afterwards.
 * Scenarios ported from the R7 verification (R7VerifyTest), with realistic millisecond times.
 */
class ProgressResetSafetyTest extends TestCase
{
    use RefreshDatabase;

    /** A device time in ms (2025-12-16), well before the test clock, so the server's now+60 s cap never applies. */
    private const T = 1765900000000;

    private const HOUR = 3_600_000;

    private function student(int $grade): Student
    {
        StudentProgressHistory::forgetAvailability();
        $u = User::factory()->create(['trial_ends_at' => now()->addDays(3)]);
        $this->actingAs($u);

        return $u->students()->create(['name' => 'زيتون', 'grade' => $grade]);
    }

    private function up(Student $s, array $items, string $path = 'progress', string $m = 'putJson')
    {
        $body = [];
        foreach ($items as $k => [$v, $u]) {
            $body[$k] = ['value' => is_string($v) ? $v : json_encode($v, JSON_UNESCAPED_UNICODE), 'updated' => $u];
        }

        return $this->$m("/api/students/{$s->id}/{$path}", ['items' => $body])->assertOk();
    }

    private function val($r, string $k = 'abboud_math_v1'): array
    {
        return json_decode($r->json("items.$k.value"), true);
    }

    private function blob(array $over): array
    {
        return array_replace(['name' => 'z', 'created' => '2026-01-01T00:00:00.000Z', 'points' => 0, 'time' => 0, 'skills' => new \stdClass, 'quizzes' => [], 'sessions' => [], 'review' => new \stdClass], $over);
    }

    private function oldBlob(array $over = []): array
    {
        return $this->blob(array_replace(['points' => 50, 'skills' => ['P01' => ['status' => 'mastered', 'att' => 9, 'cor' => 9]],
            'quizzes' => [['id' => 'U1', 'date' => '2026-11-01T00:00:00.000Z', 'score' => 80, 'n' => 10]]], $over));
    }

    private function newBlob(array $over = []): array
    {
        return $this->blob(array_replace(['points' => 900,
            'skills' => ['P01' => ['status' => 'mastered', 'att' => 9, 'cor' => 9], 'P02' => ['status' => 'mastered', 'att' => 20, 'cor' => 19], 'S1-1-1' => ['status' => 'mastered', 'att' => 8, 'cor' => 8]],
            'quizzes' => [['id' => 'U1', 'date' => '2026-11-01T00:00:00.000Z', 'score' => 80, 'n' => 10], ['id' => 'U2', 'date' => '2026-12-10T00:00:00.000Z', 'score' => 95, 'n' => 10]]], $over));
    }

    private function assertNewerProgressKept(array $m, string $why): void
    {
        $this->assertSame(900, $m['points'], $why.': points');
        $this->assertArrayHasKey('P02', $m['skills'], $why.': mastered skills');
        $this->assertArrayHasKey('S1-1-1', $m['skills'], $why.': mastered skills');
        $this->assertContains('U2', array_column($m['quizzes'], 'id'), $why.': quizzes');
    }

    /** R7: a backup file from before weeks of play, restored on the phone, merges; the tablet keeps playing and nothing is discarded. */
    public function test_a_restored_backup_merges_with_newer_progress_from_other_devices(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->oldBlob(), self::T]]);
        $this->up($s, ['abboud_math_v1' => [$this->newBlob(), self::T + 100 * self::HOUR]]);
        // the app now keeps the epoch the device knew (none here) instead of writing epoch = now
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$this->oldBlob(), self::T + 101 * self::HOUR]]));
        $this->assertNewerProgressKept($m, 'restore');
        $this->assertArrayNotHasKey('epoch', $m);
        $tab = $this->newBlob(['points' => 950]);
        $tab['quizzes'][] = ['id' => 'U3', 'date' => '2026-12-16T00:00:00.000Z', 'score' => 100, 'n' => 10];
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$tab, self::T + 102 * self::HOUR]]));
        $this->assertSame(['U1', 'U2', 'U3'], array_column($m['quizzes'], 'id'), 'a quiz taken on the tablet after the restore is kept');
        $this->assertSame(0, StudentProgressHistory::where('reason', 'reset')->count(), 'a restore is not a reset');
    }

    /** R7: the backup file itself carries an epoch from a «مسح» made long ago on a device that never synced it: merged, not a wipe. */
    public function test_a_restored_backup_with_an_old_epoch_does_not_wipe_newer_progress(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->newBlob(), self::T + 100 * self::HOUR]]);
        $file = $this->oldBlob(['epoch' => self::T]);
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$file, self::T + 101 * self::HOUR]]));
        $this->assertNewerProgressKept($m, 'old epoch');
        $this->assertArrayNotHasKey('epoch', $m, 'the stale epoch is not stored, so the tablet\'s uploads still merge');
        $tab = $this->newBlob();
        $tab['quizzes'][] = ['id' => 'U3', 'date' => '2026-12-16T00:00:00.000Z', 'score' => 100, 'n' => 10];
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$tab, self::T + 102 * self::HOUR]]));
        $this->assertContains('U3', array_column($m['quizzes'], 'id'));
    }

    /** R7: first link of a phone that once used «مسح» while offline: the import merges, also when that reset was minutes ago. */
    public function test_import_never_lets_a_device_reset_replace_the_account_copy(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->newBlob(), self::T + 100 * self::HOUR]]);
        foreach ([self::T, self::T + 100 * self::HOUR - 60_000] as $epoch) {
            $phone = $this->blob(['points' => 30, 'skills' => ['P09' => ['status' => 'learning', 'att' => 2, 'cor' => 1]], 'epoch' => $epoch]);
            $m = $this->val($this->up($s, ['abboud_math_v1' => [$phone, self::T + 101 * self::HOUR]], 'import', 'postJson'));
            $this->assertNewerProgressKept($m, 'import');
            $this->assertArrayHasKey('P09', $m['skills'], 'the phone\'s own progress is added');
            $this->assertArrayNotHasKey('epoch', $m);
        }
        $this->assertSame(0, StudentProgressHistory::where('reason', 'reset')->count());
    }

    /** A «مسح» that reaches the server hours late, after the tablet kept playing, is merged: it never wipes what came after it. */
    public function test_a_late_reset_does_not_wipe_progress_made_after_it(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->newBlob(), self::T + 3 * self::HOUR]]);
        $reset = $this->blob(['epoch' => self::T + self::HOUR, 'points' => 5]);
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$reset, self::T + 4 * self::HOUR]]));
        $this->assertNewerProgressKept($m, 'late reset');
        $this->assertArrayNotHasKey('epoch', $m);
        $this->assertFalse(ProgressMerge::resets('abboud_math_v1', json_encode($this->newBlob()), json_encode($reset), self::T + 3 * self::HOUR));

        // the parent repeats it while online: now it is fresh and sticks
        $again = $this->blob(['epoch' => self::T + 5 * self::HOUR]);
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$again, self::T + 5 * self::HOUR]]));
        $this->assertSame([0, [], self::T + 5 * self::HOUR], [$m['points'], (array) $m['skills'], $m['epoch']]);
    }

    /** A deliberate «مسح» still sticks, also when the tablet synced a few seconds before it reached the server. */
    public function test_a_fresh_reset_sticks_even_if_another_device_synced_just_before(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->newBlob(), self::T + 30_000]]); // the tablet, 30 s after the «مسح»
        $reset = $this->blob(['epoch' => self::T]);
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$reset, self::T]]));
        $this->assertSame([0, [], [], self::T], [$m['points'], (array) $m['skills'], $m['quizzes'], $m['epoch']]);
        // the tablet has not seen the reset: its next upload is discarded, the reset stays
        $m = $this->val($this->up($s, ['abboud_math_v1' => [$this->newBlob(['points' => 950]), self::T + 60_000]]));
        $this->assertSame([0, self::T], [$m['points'], $m['epoch']]);
        $this->assertSame(1, StudentProgressHistory::where('reason', 'reset')->count());
        $this->assertTrue(ProgressMerge::resets('abboud_math_v1', json_encode($this->newBlob()), json_encode($reset), self::T + 30_000));
        $this->assertFalse(ProgressMerge::resets('abboud_math_v1', json_encode($this->newBlob()), json_encode($reset), self::T + 30_000, false), 'never on import');
    }

    /** R7 N1/N3: the copy from before a reset is no longer pruned by later hourly versions; ordinary versions stay capped. */
    public function test_the_copy_from_before_a_reset_survives_hours_of_play(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 900]), self::T]]);
        $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 0, 'epoch' => self::T + 1000]), self::T + 1000]]);
        $this->assertSame(1, StudentProgressHistory::where('reason', 'reset')->count());
        for ($i = 0; $i < 30; $i++) {
            $this->travel(61)->minutes();
            $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 10 + $i, 'epoch' => self::T + 1000]), self::T + 2000 + $i]]);
        }
        $reset = StudentProgressHistory::where('reason', 'reset')->get();
        $this->assertCount(1, $reset, 'the pre-reset copy is still there after 30 hours of play');
        $this->assertSame(900, json_decode($reset[0]->value, true)['points']);
        $this->assertSame(StudentProgressHistory::KEEP, StudentProgressHistory::where('reason', '!=', 'reset')->count(), 'hourly versions stay capped');
    }

    /** Pre-reset copies are capped on their own (each needs the child's name typed), newest kept. */
    public function test_reset_copies_are_capped_separately(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 1]), self::T]]);
        for ($i = 1; $i <= StudentProgressHistory::KEEP_RESETS + 3; $i++) {
            $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 100 + $i, 'epoch' => self::T + $i * 1000]), self::T + $i * 1000]]);
        }
        $rows = StudentProgressHistory::where('reason', 'reset')->orderBy('id')->get();
        $this->assertCount(StudentProgressHistory::KEEP_RESETS, $rows);
        $this->assertSame(100 + StudentProgressHistory::KEEP_RESETS + 2, json_decode($rows->last()->value, true)['points']);
    }

    /** R7 (unchanged behaviour): many changes within an hour make one version; one more each hour; at most KEEP; none for bustan_last. */
    public function test_history_is_hourly_and_capped(): void
    {
        $s = $this->student(8);
        $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 1]), self::T]]);
        for ($i = 2; $i < 40; $i++) {
            $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => $i]), self::T + $i]]);
            $this->travel(1)->minutes();
        }
        $this->assertSame(1, StudentProgressHistory::where('student_id', $s->id)->count(), '38 changes in 38 minutes: one version');
        $this->travel(30)->minutes();
        $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 100]), self::T + 5000]]);
        $this->assertSame(2, StudentProgressHistory::where('student_id', $s->id)->count(), 'the next one after the hour');
        for ($i = 0; $i < 30; $i++) {
            $this->travel(61)->minutes();
            $this->up($s, ['abboud_math_v1' => [$this->blob(['points' => 200 + $i]), self::T + 6000 + $i]]);
        }
        $this->assertSame(StudentProgressHistory::KEEP, StudentProgressHistory::where('student_id', $s->id)->count());
        $this->up($s, ['bustan_last' => ['{"a":1}', 1]]);
        $this->up($s, ['bustan_last' => ['{"a":2}', 2]]);
        $this->assertSame(0, StudentProgressHistory::where('key', 'bustan_last')->count());
    }
}
