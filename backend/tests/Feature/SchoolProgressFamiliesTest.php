<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\SchoolHomework;
use App\Support\Ar;
use App\Support\SchoolStats;
use App\Support\Schools;
use App\Support\SchoolTasks;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** P0-3 stopgap: homework and teacher numbers read ui7 skills{}/units{} and early completed{}, not only done{}. */
class SchoolProgressFamiliesTest extends TestCase
{
    use RefreshDatabase;

    private function section(int $grade): array
    {
        $this->withoutMiddleware(\App\Http\Middleware\SingleDevice::class);
        $s = School::create(['name' => 'مدرسة', 'slug' => 'demo', 'is_test' => true]);
        [$t] = Schools::createStaff($s, 'معلم', 'teacher');
        $sec = $s->sections()->create(['grade' => $grade, 'name' => 'شعبة', 'code' => \App\Models\SchoolSection::newCode()]);
        $sec->teachers()->attach($t->id, ['subjects' => 'math,english,arabic']);
        Schools::createStudents($sec, ['أ1', 'ب2']);

        return [$t, $sec, $sec->students()->orderBy('id')->get()];
    }

    private function homework($t, $sec, string $subject, array $items): SchoolHomework
    {
        $this->actingAs($t)->post('/s/demo/panel/sections/'.$sec->id.'/homework', ['subject' => $subject, 'items' => $items, 'due' => now('Asia/Gaza')->addDay()->format('Y-m-d\TH:i')])->assertRedirect();

        return SchoolHomework::latest('id')->firstOrFail();
    }

    public function test_g6_math_homework_turns_done_from_ui7_skills(): void
    {
        [$t, $sec, $kids] = $this->section(6);
        $hw = $this->homework($t, $sec, 'g6-math', ['S1-1-1', 'S1-1-2', 'T:U1']);
        $this->assertSame(['S1-1-1', 'S1-1-2', 'T:U1'], $hw->items);
        $kids[0]->progress()->create(['key' => 'bustan_g6_math_v1', 'value' => json_encode(['points' => 90, 'skills' => [
            'S1-1-1' => ['status' => 'mastered', 'best' => 100], 'S1-1-2' => ['status' => 'mastered'], 'U1' => ['status' => 'untested', 'best' => 70],
        ]])]);
        $kids[1]->progress()->create(['key' => 'bustan_g6_math_v1', 'value' => json_encode(['skills' => ['S1-1-1' => ['status' => 'learning', 'best' => 60]]])]);
        $stats = SchoolStats::section($sec);
        $rows = collect(SchoolTasks::homeworkRows($hw, $stats['rows']))->keyBy('id');
        $this->assertSame('done', $rows[$kids[0]->id]['state']);
        $this->assertSame(['S1-1-1' => 100, 'S1-1-2' => 100, 'T:U1' => 70], $rows[$kids[0]->id]['items']);
        $this->assertSame('todo', $rows[$kids[1]->id]['state'], 'learning is not finished');
        $me = collect($stats['rows'])->firstWhere('id', $kids[0]->id);
        $this->assertSame([2, 37, 5], [$me['subjects']['g6-math']['done'], $me['subjects']['g6-math']['total'], $me['subjects']['g6-math']['pct']]);
        // the student's link opens the ui7 unit quiz, which exists, instead of the missing #/test/ view
        $this->assertStringContainsString(rawurlencode('g6/math/#/quiz/U1'), SchoolTasks::link('g6-math', 'T:U1'));
    }

    public function test_g6_english_homework_reads_units(): void
    {
        [$t, $sec, $kids] = $this->section(6);
        $hw = $this->homework($t, $sec, 'g6-english', ['U3L1', 'T:U3']);
        $kids[0]->progress()->create(['key' => 'bustan_g6_english_v1', 'value' => json_encode(['xp' => 10, 'units' => [
            'U3' => ['lesson' => 2, 'prac' => ['n' => 4, 'ok' => 3], 'quiz' => ['best' => 85, 'last' => 85, 'n' => 1], 'speak' => ['n' => 0, 'best' => 0]],
        ], 'skills' => ['listen' => ['n' => 3, 'ok' => 3]]])]);
        $kids[1]->progress()->create(['key' => 'bustan_g6_english_v1', 'value' => json_encode(['units' => [
            'U3' => ['lesson' => 1, 'prac' => ['n' => 6, 'ok' => 3], 'quiz' => ['best' => null, 'last' => null, 'n' => 0], 'speak' => ['n' => 0, 'best' => 0]],
        ]])]);
        $rows = collect(SchoolTasks::homeworkRows($hw, SchoolStats::section($sec)['rows']))->keyBy('id');
        $this->assertSame(['U3L1' => 85, 'T:U3' => 85], $rows[$kids[0]->id]['items']);
        $this->assertSame('done', $rows[$kids[0]->id]['state']);
        $this->assertSame(['U3L1' => 50, 'T:U3' => null], $rows[$kids[1]->id]['items']);
        $this->assertSame('partial', $rows[$kids[1]->id]['state']);
        $this->assertStringContainsString(rawurlencode('g6/english/#/q/U3'), SchoolTasks::link('g6-english', 'T:U3'));
        // R5 P2-4: one practice answer (even a wrong one) does not finish a lesson; 5 do
        $one = ['units' => ['U3' => ['prac' => ['n' => 1, 'ok' => 0], 'quiz' => ['best' => null, 'n' => 0]]]];
        $this->assertSame([], Ar::doneItems('bustan_g6_english_v1', $one));
        $one['units']['U3']['prac'] = ['n' => 5, 'ok' => 4];
        $this->assertSame(['U3' => 80], Ar::doneItems('bustan_g6_english_v1', $one));
    }

    /** Grade 1 Arabic: the bank kept the ids of lessons the site had replaced (ar-p1-2-word-v2 is ar-p1-2-word-v3 now). */
    public function test_g1_arabic_homework_opens_and_counts_the_current_lesson(): void
    {
        [$t, $sec, $kids] = $this->section(1);
        $first = SchoolTasks::bank('g1-arabic')[0]['les'][0]['id'];
        $hw = $this->homework($t, $sec, 'g1-arabic', [$first]);
        // the child finishes «أقرأ كلمة» of the letter د in the site: early.js saves the id the lesson has there
        $kids[0]->progress()->create(['key' => 'bustan_g1_arabic_v1', 'value' => json_encode(['version' => 1, 'completed' => ['ar-p1-2-word-v3' => ['at' => '2026-12-20T10:00:00Z', 'attempts' => 1]], 'rounds' => 1, 'last' => null])]);
        $rows = collect(SchoolTasks::homeworkRows($hw, SchoolStats::section($sec)['rows']))->keyBy('id');
        $this->assertSame('done', $rows[$kids[0]->id]['state']);
        $this->assertSame('todo', $rows[$kids[1]->id]['state']);
        $this->assertSame(['ar-p1-2-word-v3'], $hw->items);
        // the link is the one the grade 1 page understands (tests/school-bank.cjs opens every one of them)
        foreach (['g1-arabic', 'g1-english'] as $code) {
            foreach (array_keys(array_filter(SchoolTasks::lessons($code), fn ($l) => isset($l['n']) && empty($l['legacy']))) as $id) {
                $this->assertStringEndsWith('next='.rawurlencode(str_replace('-', '/', $code).'/#/home?l='.$id), SchoolTasks::link($code, $id));
            }
        }
    }

    public function test_homework_saved_with_an_old_lesson_id_is_kept_and_read_as_the_current_lesson(): void
    {
        [$t, $sec, $kids] = $this->section(1);
        $items = ['ar-p1-2-word-v2', 'ar-help-reading-v2', 'ar-p2-1-book-language-v2'];
        $hw = SchoolHomework::create(['school_id' => $sec->school_id, 'school_section_id' => $sec->id, 'teacher_id' => $t->id, 'subject' => 'g1-arabic',
            'title' => 'واجب قديم', 'items' => $items, 'due_at' => now()->addDay(), 'is_test' => true]);
        $done = fn (array $ids) => json_encode(['version' => 1, 'completed' => array_fill_keys($ids, ['at' => '2026-12-20T10:00:00Z', 'attempts' => 1])]);
        $kids[0]->progress()->create(['key' => 'bustan_g1_arabic_v1', 'value' => $done(['ar-p1-2-word-v3', 'ar-help-reading-v4', 'ar-p2-1-book-language-v2'])]);
        // finished while the lesson still had its old id: it stays finished
        $kids[1]->progress()->create(['key' => 'bustan_g1_arabic_v1', 'value' => $done(['ar-p1-2-word-v2'])]);
        $rows = collect(SchoolTasks::homeworkRows($hw, SchoolStats::section($sec)['rows']))->keyBy('id');
        $this->assertSame(array_fill_keys($items, 100), $rows[$kids[0]->id]['items']);
        $this->assertSame('done', $rows[$kids[0]->id]['state']);
        $this->assertSame([100, null, null], array_values($rows[$kids[1]->id]['items']));
        // both sides see the lesson's name, and the child's button opens the current lesson
        $this->actingAs($t)->get('/s/demo/panel/sections/'.$sec->id.'/homework/'.$hw->id)->assertOk()->assertSee('أقرأ كلمة')->assertDontSee('ar-p1-2-word-v2');
        $this->actingAs($kids[1]->user)->get('/s/demo/me')->assertOk()->assertSee('أقرأ وأفهم')->assertDontSee('ar-help-reading-v2')
            ->assertSee(rawurlencode('g1/arabic/#/home?l=ar-p1-2-word-v3'), false)->assertSee(rawurlencode('g1/arabic/#/home?l=ar-help-reading-v4'), false);
        $this->assertSame($items, $hw->fresh()->items); // what the teacher saved is not rewritten
        // a page the teacher opened before the update still sends the old id
        $new = $this->homework($t, $sec, 'g1-arabic', ['ar-p1-2-word-v2', 'ar-p1-2-word-v3', 'ar-p1-3-word-v2']);
        $this->assertSame(['ar-p1-2-word-v3', 'ar-p1-3-word-v3'], $new->items);
        $this->assertSame(['ar-p1-2-word-v3'], array_column(SchoolTasks::buildQuestions('g1-arabic', ['ar-p1-2-word-v2|0'], []), 'lesson'));
    }

    /** The grade 1 pages have no unit test, so a teacher is not offered one; homework that already names one is done with the unit's lessons. */
    public function test_grade_1_has_no_unit_test_and_older_ones_count_the_units_lessons(): void
    {
        [$t, $sec, $kids] = $this->section(1);
        $this->actingAs($t);
        foreach (['g1-arabic' => 'T:ar-p1-2', 'g1-english' => 'T:en-u1'] as $code => $test) {
            $this->getJson('/s/demo/panel/sections/'.$sec->id.'/bank/'.$code)->assertOk()->assertJsonPath('unit_test', false);
            $this->post('/s/demo/panel/sections/'.$sec->id.'/homework', ['subject' => $code, 'items' => [$test], 'due' => now('Asia/Gaza')->addDay()->format('Y-m-d\TH:i')])->assertSessionHasErrors('items');
        }
        $this->assertSame(0, SchoolHomework::count());
        // ar-p2-1 has two lessons in the bank
        $hw = SchoolHomework::create(['school_id' => $sec->school_id, 'school_section_id' => $sec->id, 'teacher_id' => $t->id, 'subject' => 'g1-arabic',
            'title' => 'واجب قديم', 'items' => ['T:ar-p2-1'], 'due_at' => now()->addDay(), 'is_test' => true]);
        $done = fn (array $ids) => ['key' => 'bustan_g1_arabic_v1', 'value' => json_encode(['version' => 1, 'completed' => array_fill_keys($ids, ['at' => '2026-12-20T10:00:00Z', 'attempts' => 1])])];
        $kids[0]->progress()->create($done(['ar-p2-1-book-language-v2', 'ar-p2-1-word-v3']));
        $kids[1]->progress()->create($done(['ar-p2-1-book-language-v2']));
        $rows = collect(SchoolTasks::homeworkRows($hw, SchoolStats::section($sec)['rows']))->keyBy('id');
        $this->assertSame([['T:ar-p2-1' => 100], 'done'], [$rows[$kids[0]->id]['items'], $rows[$kids[0]->id]['state']]);
        $this->assertSame([['T:ar-p2-1' => null], 'todo'], [$rows[$kids[1]->id]['items'], $rows[$kids[1]->id]['state']]);
        $this->get('/s/demo/panel/sections/'.$sec->id.'/homework/'.$hw->id)->assertOk()->assertSee('اختبار الوحدة')->assertDontSee('T:ar-p2-1');
        // the child's button opens the lesson of the unit that is left, and the first one again after that
        $this->actingAs($kids[1]->user)->get('/s/demo/me')->assertOk()->assertSee(rawurlencode('g1/arabic/#/home?l=ar-p2-1-word-v3'), false)->assertDontSee(rawurlencode('#/test/'), false);
        $this->actingAs($kids[0]->user)->get('/s/demo/me')->assertOk()->assertSee(rawurlencode('g1/arabic/#/home?l=ar-p2-1-book-language-v2'), false);
        // the other grades keep theirs
        $this->assertTrue(SchoolTasks::unitTest('g3-arabic') && SchoolTasks::unitTest('g4-math') && SchoolTasks::unitTest('g6-english'));
        $this->assertStringEndsWith(rawurlencode('g4/math/#/test/U1'), SchoolTasks::link('g4-math', 'T:U1'));
    }

    public function test_progress_numbers_for_each_engine_family(): void
    {
        // early g1: completed{} (foundation lessons are not counted against the book lessons)
        $p = Ar::progress('bustan_g1_math_v1', json_encode(['version' => 1, 'completed' => ['m-1-1' => ['at' => '2026-12-01T10:00:00Z', 'attempts' => 1], 'm-found-count' => ['at' => '2026-12-01T10:00:00Z', 'attempts' => 1]], 'rounds' => 2, 'last' => null]));
        $this->assertSame([1, 79, 1], [$p['done'], $p['total'], $p['pct']]);
        $this->assertSame(['m-1-1' => 100, 'm-found-count' => 100], Ar::doneItems('bustan_g1_math_v1', ['completed' => ['m-1-1' => ['at' => 'x'], 'm-found-count' => ['at' => 'x']]]));
        // engine: unit tests, labs and adventures are not lessons
        $p = Ar::progress('bustan_g4_math_v1', json_encode(['done' => ['U1L1' => 80, 'U1L2' => 90, 'T:U1' => 70, 'lab:pv' => 100, 'adv:a' => 50], 'xp' => 5]));
        $this->assertSame([2, 52, 4], [$p['done'], $p['total'], $p['pct']]);
        // ui7 English: mastered units (quiz best >= 80), not the skill-type counters
        $p = Ar::progress('bustan_g8_english_v1', json_encode(['xp' => 40, 'units' => ['U1' => ['quiz' => ['best' => 90]], 'U2' => ['quiz' => ['best' => 50]], 'F1' => ['quiz' => ['best' => 100]]], 'skills' => ['listen' => ['n' => 9, 'ok' => 9]]]));
        $this->assertSame([1, 14, 7, 40], [$p['done'], $p['total'], $p['pct'], $p['points']]);
        // g6 Arabic sections
        $p = Ar::progress('bustan_g6_arabic_v1', json_encode(['done' => ['P1U1:read' => 90, 'P1U1:poem' => 70, 'adv:match' => 100, 'b:x' => 1]]));
        $this->assertSame(2, $p['done']);
        $this->assertNotNull($p['total']);
        // every subject key has a lesson total now
        foreach (array_keys(Ar::KEYS) as $key) {
            $this->assertArrayHasKey($key, Ar::LESSON_TOTALS, $key);
        }
        $this->assertSame(52, SchoolStats::total('g4-math'));
        $this->assertSame(14, SchoolStats::total('g8-english'));
    }
}
