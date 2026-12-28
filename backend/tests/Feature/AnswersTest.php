<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use App\Support\Answers;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Answers of the lessons: whose are accepted, that a batch counts once, the level of a lesson, the daily numbers, and deletion. */
class AnswersTest extends TestCase
{
    use RefreshDatabase;

    private int $n = 0;

    private function child(string $name = 'ليان', int $grade = 4): Student
    {
        Setting::put(['gating_enabled' => '0']);

        return User::factory()->create(['role' => 'parent', 'name' => 'أبو '.$name])->students()->create(['name' => $name, 'grade' => $grade]);
    }

    private function item(array $x = []): array
    {
        return $x + ['i' => 'item'.str_pad((string) ++$this->n, 8, '0', STR_PAD_LEFT), 'g' => 'g4-math', 'k' => 'a', 'l' => 'U4L1', 'h' => 'القسمة مع باقٍ', 'q' => 'كم باقي ١٧ ÷ ٥؟', 'o' => 'abc',
            'c' => '٣', 'r' => '٢', 'y' => 0, 'n' => 1, 'm' => 9000, 't' => now()->getTimestamp() * 1000];
    }

    private function send(Student $s, array $items)
    {
        return $this->actingAs($s->user)->postJson('/api/students/'.$s->id.'/answers', ['items' => $items]);
    }

    public function test_a_batch_is_stored_once_and_only_for_the_familys_own_child(): void
    {
        $s = $this->child();
        $other = $this->child('سلمى');
        $batch = [$this->item(), $this->item(['c' => '٢', 'y' => 1, 'n' => 2]), $this->item(['k' => 'o']), $this->item(['k' => 'f', 'z' => 90])];
        $this->postJson('/api/students/'.$s->id.'/answers', ['items' => $batch])->assertUnauthorized();
        $this->send($s, $batch)->assertOk()->assertJson(['ok' => true, 'saved' => 4]);
        $this->send($s, $batch)->assertOk()->assertJson(['saved' => 0]);
        $this->send($s, array_fill(0, Answers::BATCH + 1, $this->item()))->assertStatus(422);
        $this->actingAs($other->user)->postJson('/api/students/'.$s->id.'/answers', ['items' => [$this->item()]])->assertNotFound();
        $this->assertSame(4, DB::table('answer_events')->count());
        $q = DB::table('answer_questions')->sole();
        $this->assertSame(['كم باقي ١٧ ÷ ٥؟', '٢', 'القسمة مع باقٍ'], [$q->text, $q->right_answer, $q->title]);
        $k = DB::table('student_skills')->sole();
        $this->assertSame([2, 1, 0, '0', 0], [(int) $k->answers, (int) $k->firsts, (int) $k->first_ok, $k->recent, (int) $k->level]);
    }

    public function test_what_is_not_an_answer_of_this_child_is_dropped_without_an_error(): void
    {
        $s = $this->child();
        $now = now()->getTimestamp() * 1000;
        $this->send($s, [$this->item(['g' => 'g5-math']), $this->item(['g' => 'x']), $this->item(['k' => 'z']), $this->item(['l' => '']), $this->item(['q' => ' ']), $this->item(['i' => 'BAD ID']),
            $this->item(['t' => $now - 40 * 86400000]), $this->item(['q' => ['x']]), 'text', null])->assertOk()->assertJson(['saved' => 0]);
        // A clock that is ahead does not make answers of tomorrow.
        $this->send($s, [$this->item(['t' => $now + 5 * 86400000])])->assertJson(['saved' => 1]);
        $this->assertLessThanOrEqual(now()->format('Y-m-d H:i:s'), DB::table('answer_events')->value('at'));
        // No subscription for the subject: nothing is recorded, as with progress.
        Setting::put(['gating_enabled' => '1']);
        $s->user->forceFill(['created_at' => now()->subYears(2), 'trial_ends_at' => now()->subYear()])->save();
        $this->assertFalse(\App\Support\Access::allows($s->user->fresh(), 'g4-math'));
        $this->send($s, [$this->item()])->assertJson(['saved' => 0]);
    }

    public function test_typed_answers_lose_names_and_numbers_and_buttons_keep_their_words(): void
    {
        $s = $this->child('ميسان');
        $this->send($s, [$this->item(['w' => 1, 'c' => 'ميسان 0599123456', 'r' => 'ميسان 0599123456']), $this->item(['q' => 'أي عدد أكبر؟', 'c' => '٤٥٦٧٨٩٠١٢', 'r' => '٩٨٧٦٥٤٣٢١'])])->assertJson(['saved' => 2]);
        $this->assertSame(['[اسم] [رقم]', '٤٥٦٧٨٩٠١٢'], DB::table('answer_events')->orderBy('id')->pluck('choice')->all());
        $this->assertSame([null, '٩٨٧٦٥٤٣٢١'], DB::table('answer_questions')->orderByRaw('right_answer is not null')->pluck('right_answer')->all());
    }

    public function test_the_level_follows_the_last_first_tries(): void
    {
        foreach (['1111' => 0, '00000' => 1, '10100' => 1, '11100' => 2, '11110' => 3, '1111111111' => 3] as $recent => $level) {
            $this->assertSame($level, Answers::level((string) $recent), (string) $recent);
        }
        $s = $this->child();
        $this->send($s, array_map(fn ($i) => $this->item(['q' => 'سؤال '.$i, 'y' => 0]), range(1, 6)));
        $this->assertSame(1, (int) DB::table('student_skills')->value('level'));
        // Second tries do not lift it; ten right first tries later it is mastered.
        $this->send($s, array_map(fn ($i) => $this->item(['q' => 'سؤال '.$i, 'y' => 1, 'n' => 2]), range(1, 6)));
        $this->assertSame(1, (int) DB::table('student_skills')->value('level'));
        $this->send($s, array_map(fn ($i) => $this->item(['q' => 'سؤال '.$i, 'y' => 1]), range(1, 10)));
        $k = DB::table('student_skills')->sole();
        $this->assertSame(['1111111111', 3, 22, 16, 10], [$k->recent, (int) $k->level, (int) $k->answers, (int) $k->firsts, (int) $k->first_ok]);
    }

    public function test_daily_numbers_count_late_answers_in_their_own_day_and_can_run_twice(): void
    {
        $a = $this->child();
        $b = $this->child('سلمى');
        $day = now('Asia/Gaza')->subDays(3)->setTime(12, 0);
        $t = $day->getTimestamp() * 1000;
        $this->send($a, [$this->item(['t' => $t]), $this->item(['t' => $t, 'n' => 2, 'y' => 1, 'c' => '٢']), $this->item(['k' => 'o', 't' => $t]), $this->item(['k' => 'f', 'z' => 80, 't' => $t]), $this->item(['q' => 'سؤال وحيد', 't' => $t])]);
        Answers::roll();
        $this->assertSame(0, DB::table('stat_question_day')->count(), 'one child met it');
        $this->send($b, [$this->item(['t' => $t]), $this->item(['k' => 'o', 't' => $t])]);
        Answers::roll();
        Answers::roll();
        $d = $day->format('Y-m-d');
        $l = DB::table('stat_lesson_day')->where('day', $d)->sole();
        $this->assertSame([2, 2, 1, 4, 3, 0], array_map('intval', [$l->students, $l->opens, $l->finishes, $l->answers, $l->firsts, $l->first_ok]));
        $q = DB::table('stat_question_day')->sole();
        $this->assertSame([3, 2, 0, '٣', 2], [(int) $q->answers, (int) $q->firsts, (int) $q->first_ok, $q->top_wrong, (int) $q->top_wrong_n]);
        $this->assertSame([3, 1], DB::table('stat_student_day')->where('day', $d)->orderBy('student_id')->pluck('answers')->map(fn ($n) => (int) $n)->all());
    }

    public function test_old_answers_go_and_their_numbers_stay(): void
    {
        $s = $this->child();
        $b = $this->child('سلمى');
        $this->send($s, [$this->item(), $this->item(['q' => 'سؤال عشوائي'])]);
        $this->send($b, [$this->item()]);
        Answers::roll();
        $this->travel(Answers::KEEP_DAYS + 2)->days();
        $this->artisan('answers:roll')->assertSuccessful();
        $this->assertSame(0, DB::table('answer_events')->count());
        $this->assertSame(1, DB::table('answer_questions')->count(), 'the one with daily numbers');
        $this->assertSame(2, DB::table('stat_student_day')->count());
        $this->assertSame(2, DB::table('student_skills')->count());
    }

    public function test_deleting_the_child_deletes_every_row_of_theirs(): void
    {
        $s = $this->child();
        $this->send($s, [$this->item()]);
        Answers::roll();
        $s->delete();
        foreach (['answer_events', 'stat_student_day', 'student_skills'] as $t) {
            $this->assertSame(0, DB::table($t)->count(), $t);
        }
    }

    public function test_the_switch_stops_it_and_progress_is_still_saved(): void
    {
        $s = $this->child();
        Setting::put(['answers_enabled' => '0']);
        $this->send($s, [$this->item()])->assertOk()->assertJson(['off' => true, 'saved' => 0]);
        $this->assertSame(0, DB::table('answer_events')->count());
        $this->putJson('/api/students/'.$s->id.'/progress', ['items' => ['bustan_g4_math_v1' => ['value' => '{"done":{"U4L1":90}}', 'updated' => now()->getTimestamp() * 1000]]])->assertOk()->assertJson(['rejected' => []]);
    }

    public function test_the_numbers_are_made_even_when_the_servers_scheduler_is_off(): void
    {
        $s = $this->child();
        Cache::forever('answers.rolled_at', now()->subHours(31)->getTimestamp());
        $this->send($s, [$this->item()]);
        $this->app->terminate();
        $this->assertSame(1, DB::table('stat_student_day')->count());
    }

    public function test_no_table_of_numbers_has_a_name_in_it(): void
    {
        foreach (['answer_events', 'answer_questions', 'stat_question_day', 'stat_lesson_day', 'stat_student_day', 'student_skills'] as $t) {
            $this->assertSame([], preg_grep('/name|email|phone|user/', \Illuminate\Support\Facades\Schema::getColumnListing($t)), $t);
        }
    }
}
