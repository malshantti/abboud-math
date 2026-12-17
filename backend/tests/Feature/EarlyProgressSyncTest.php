<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use App\Support\Ar;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** C-pedagogy-engines P1-9: grades 1–3 progress from a tablet and a phone is merged through the sync API, not replaced. */
class EarlyProgressSyncTest extends TestCase
{
    use RefreshDatabase;

    private function student(int $grade): Student
    {
        $u = User::factory()->create(['trial_ends_at' => now()->addDays(3)]);
        $this->actingAs($u);

        return $u->students()->create(['name' => 'زيتون', 'grade' => $grade]);
    }

    private function sync(Student $s, string $key, array $value, int $updated): array
    {
        $r = $this->putJson("/api/students/{$s->id}/progress", ['items' => [$key => ['value' => json_encode($value, JSON_UNESCAPED_UNICODE), 'updated' => $updated]]])->assertOk();
        $this->assertSame([], $r->json('rejected'));

        return json_decode($r->json("items.{$key}.value"), true);
    }

    public function test_grade_one_tablet_and_phone_keep_both_childs_lessons_scores_and_reviews(): void
    {
        $s = $this->student(1);
        $key = 'bustan_g1_math_v1';
        $day = 86_400_000;
        $mon = 1_765_152_000_000; // a Monday, 00:00 UTC
        $tablet = ['version' => 1, 'completed' => [
            'm1' => ['at' => '2026-12-08T08:00:00.000Z', 'attempts' => 6, 'best' => 70, 'plays' => 1],
            'm2' => ['at' => '2026-12-08T08:10:00.000Z', 'attempts' => 3, 'best' => 100, 'plays' => 1, 'masteredAt' => '2026-12-08T08:10:00.000Z'],
        ], 'rounds' => 1, 'last' => 'm2', 'review' => ['m1' => ['box' => 0, 'due' => $mon + $day, 'n' => 1]]];
        $this->sync($s, $key, $tablet, 1000);

        // the phone, offline since before the tablet played: replays m1 well and completes m3
        $phone = ['version' => 1, 'completed' => [
            'm1' => ['at' => '2026-12-08T17:00:00.000Z', 'attempts' => 2, 'best' => 90, 'plays' => 1, 'masteredAt' => '2026-12-08T17:00:00.000Z'],
            'm3' => ['at' => '2026-12-08T17:20:00.000Z', 'attempts' => 4, 'best' => 60, 'plays' => 1],
        ], 'rounds' => 0, 'last' => 'm3', 'review' => ['m3' => ['box' => 0, 'due' => $mon + $day, 'n' => 1]]];
        $m = $this->sync($s, $key, $phone, 2000);

        $this->assertSame(['m1', 'm2', 'm3'], array_keys($m['completed']), 'no completion is lost');
        $this->assertSame(['at' => '2026-12-08T08:00:00.000Z', 'attempts' => 6, 'best' => 90, 'plays' => 1, 'masteredAt' => '2026-12-08T17:00:00.000Z'], $m['completed']['m1']);
        $this->assertSame(['m1', 'm3'], array_keys($m['review']), 'both devices\' reviews are kept');
        $this->assertSame(['m3', 1], [$m['last'], $m['rounds']]);
        $this->assertSame(3, Ar::lessonsDone($key, $m));

        // a few days later the tablet finishes m1's last review (box 2) and it leaves the queue; the phone still has the old copy
        $done = $m;
        $done['review'] = ['m3' => $m['review']['m3']];
        $old = $m;
        $old['review']['m1'] = ['box' => 2, 'due' => $mon + 9 * $day, 'n' => 3];
        $this->sync($s, $key, $old, 3000);
        $m = $this->sync($s, $key, $done, 4000);
        $this->assertSame(['m3'], array_keys($m['review']), 'the finished review stays finished');
        $m = $this->sync($s, $key, $old, 5000);
        $this->assertSame(['m3'], array_keys($m['review']), 'a stale copy uploaded as the newest one does not bring it back');
    }

    public function test_grade_one_blobs_from_an_old_app_version_keep_the_learning_loop_fields(): void
    {
        $s = $this->student(2);
        $key = 'bustan_g2_arabic_v1';
        $loop = ['version' => 1, 'completed' => ['a1' => ['at' => '2026-12-08T08:00:00.000Z', 'attempts' => 6, 'best' => 85, 'plays' => 2, 'masteredAt' => '2026-12-08T09:00:00.000Z']],
            'rounds' => 0, 'last' => 'a1', 'review' => ['a1' => ['box' => 1, 'due' => 1_765_411_200_000, 'n' => 1]]];
        $this->sync($s, $key, $loop, 1000);
        // a device whose service worker still serves main's early.js saves: it drops best, plays, masteredAt and review
        $m = $this->sync($s, $key, ['version' => 1, 'completed' => ['a1' => ['at' => '2026-12-08T08:00:00.000Z', 'attempts' => 6]], 'rounds' => 1, 'last' => 'a1'], 2000);
        $this->assertSame($loop['completed'], $m['completed']);
        $this->assertSame($loop['review'], $m['review']);
        $this->assertSame(1, $m['rounds']);
    }

    public function test_grade_three_two_devices_keep_scores_reviews_and_mastery_marks(): void
    {
        $s = $this->student(3);
        $key = 'bustan_g3_math_v1';
        $day = 86_400_000;
        $t0 = 1_765_300_000_000;
        // the tablet runs the learning loop (g3/shared/loop.js): u1l2 at 75% was mastered under the old 70% rule, so it is marked «ms:»
        $tablet = ['xp' => 120, 'streak' => 3, 'last' => '2026-12-9', 'hearts' => 2, 'hday' => '2026-12-9', 'done' => ['u1l1' => 90, 'u1l2' => 75], 'seen' => ['u1l1' => 1, 'ms:u1l2' => 1],
            'ach' => ['first'], 'days' => ['2026-12-9' => 120], 'log' => [['t' => 100, 'k' => 'u1l1', 'n' => 'الجمع', 'pc' => 90]], 'qs' => 20, 'ok' => 15,
            'll' => $t0 - $day, 'rv' => ['u1l1' => ['box' => 1, 'due' => $t0 + 2 * $day, 'n' => 2, 't' => $t0 - 1000, 'q' => ['٣ + ٤ = ؟']]], 'rgone' => new \stdClass];
        $this->sync($s, $key, $tablet, 1000);
        // the phone too, offline since before: it played u2l1 weakly, so u2l1 waits in its queue; and a field the server does not know
        $phone = ['xp' => 40, 'streak' => 1, 'last' => '2026-12-10', 'hearts' => 5, 'hday' => '2026-12-10', 'done' => ['u1l2' => 70, 'u2l1' => 50], 'seen' => new \stdClass,
            'ach' => ['first', 'streak3'], 'days' => ['2026-12-10' => 40], 'log' => [['t' => 200, 'k' => 'u2l1', 'n' => 'الطرح', 'pc' => 50]], 'qs' => 10, 'ok' => 8,
            'll' => $t0, 'rv' => ['u2l1' => ['box' => 0, 'due' => $t0 + $day, 'n' => 1, 't' => $t0, 'q' => ['١٠ − ٤ = ؟']]], 'rgone' => new \stdClass, 'firstTry' => ['u1l2' => 70]];
        $m = $this->sync($s, $key, $phone, 2000);
        $this->assertSame(['u1l1' => 90, 'u1l2' => 75, 'u2l1' => 50], $m['done']);
        $this->assertSame(120, $m['xp']);
        $this->assertSame([1, '2026-12-10'], [$m['streak'], $m['last']]);
        $this->assertSame(['first', 'streak3'], $m['ach']);
        $this->assertCount(2, $m['log']);
        $this->assertSame(['2026-12-9' => 120, '2026-12-10' => 40], $m['days']);
        $this->assertSame(['u1l1' => $tablet['rv']['u1l1'], 'u2l1' => $phone['rv']['u2l1']], $m['rv'], 'both devices\' reviews are kept, with their missed questions');
        $this->assertSame(1, $m['seen']['ms:u1l2'], 'the old-rule mastery mark survives');
        $this->assertSame($t0, $m['ll']);
        $this->assertSame(['u1l2' => 70], $m['firstTry'], 'and so is a field the server does not know');

        // two days later the tablet finishes u1l1's last review and it leaves the queue (rgone); the phone still has the old copy
        $done = $m;
        unset($done['rv']['u1l1']);
        $done['rgone'] = ['u1l1' => $t0 + 2 * $day + 5000];
        $old = $m;
        $old['rv']['u1l1'] = ['box' => 1, 'due' => $t0 + 2 * $day, 'n' => 2, 't' => $t0 - 1000, 'q' => ['٣ + ٤ = ؟']];
        $m = $this->sync($s, $key, $done, 3000);
        $this->assertSame(['u2l1'], array_keys($m['rv']), 'the finished review stays finished');
        $m = $this->sync($s, $key, $old, 4000);
        $this->assertSame(['u2l1'], array_keys($m['rv']), 'a stale copy uploaded as the newest one does not bring it back');
        $this->assertSame(['u1l1' => $t0 + 2 * $day + 5000], $m['rgone']);
    }
}
