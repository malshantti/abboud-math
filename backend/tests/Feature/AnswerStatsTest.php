<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use App\Support\Answers;
use App\Support\AnswerStats;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** «الإجابات»: whose answers count, the order of the lists, the common mistake, the filters, and who may open the page. */
class AnswerStatsTest extends TestCase
{
    use RefreshDatabase;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::put(['gating_enabled' => '0']);
    }

    private function child(array $user = [], int $grade = 4): Student
    {
        $u = User::factory()->create($user + ['email' => 'f'.(++$this->n).'@family.test', 'role' => 'parent']);

        return $u->students()->create(['name' => 'طفل '.$this->n, 'grade' => $grade]);
    }

    /** $tries: question => list of right (1) and wrong (the words of the choice) first tries. */
    private function answers(Student $s, string $lesson, array $tries, string $code = 'g4-math', array $more = []): void
    {
        $items = [];
        foreach ($tries as $q => $list) {
            foreach ($list as $c) {
                $items[] = $more + ['i' => 'item'.str_pad((string) ++$this->n, 8, '0', STR_PAD_LEFT), 'g' => $code, 'k' => 'a', 'l' => $lesson, 'h' => 'اسم '.$lesson, 'q' => $q, 'o' => 'abc',
                    'c' => $c === 1 ? 'صح' : $c, 'r' => 'صح', 'y' => $c === 1 ? 1 : 0, 'n' => 1, 'm' => 100, 't' => now()->getTimestamp() * 1000];
            }
        }
        $this->assertSame(count($items), Answers::store($s, $items));
    }

    private function admin(): User
    {
        $u = User::factory()->create();
        $u->setRole('admin');
        $u->save();

        return $u;
    }

    public function test_the_most_wrong_comes_first_and_too_few_answers_come_last(): void
    {
        [$a, $b] = [$this->child(), $this->child()];
        $this->answers($a, 'EASY', ['س١' => [1, 1, 1]]);
        $this->answers($b, 'EASY', ['س١' => [1, 1, 'خطأ أ']]);
        $this->answers($a, 'HARD', ['س٢' => ['خطأ أ', 'خطأ ب', 1]]);
        $this->answers($b, 'HARD', ['س٢' => ['خطأ ب', 'خطأ ب']]);
        $this->answers($a, 'ONE', ['س٣' => ['خطأ', 'خطأ', 'خطأ', 'خطأ', 'خطأ', 'خطأ']]); // all of it by one child
        // A second try changes neither the rate nor the common mistake.
        $this->answers($a, 'HARD', ['س٢' => ['خطأ أ', 'خطأ أ', 'خطأ أ', 'خطأ أ', 1]], more: ['n' => 2]);

        $l = AnswerStats::lessons(30);
        $this->assertSame([['HARD', 80, 1], ['EASY', 17, 1], ['ONE', 100, 0]], $l->map(fn ($r) => [$r->lesson, $r->wrong, (int) $r->enough])->all());
        $this->assertSame([2, 10, 5, 1], [(int) $l[0]->children, (int) $l[0]->answers, (int) $l[0]->firsts, (int) $l[0]->first_ok]);
        $q = AnswerStats::questions(30)->first();
        $this->assertSame(['س٢', 'خطأ ب', 3, 'صح', 'اسم HARD', false], [$q->text, $q->choice, $q->choice_n, $q->right_answer, $q->title, $q->edit]);
        $this->assertSame(['children' => 2, 'answers' => 22, 'right' => 35], AnswerStats::total(30));
        $top = AnswerStats::top();
        $this->assertSame([['HARD', 'EASY'], ['س٢', 'س١']], [array_column($top['lessons'], 'lesson'), array_column($top['questions'], 'text')]);
    }

    public function test_only_real_children_and_only_the_period_count(): void
    {
        config(['app.test_email_domains' => ['formtests.info']]);
        [$a, $b] = [$this->child(), $this->child()];
        $wrong = ['س' => ['خطأ', 'خطأ', 'خطأ']];
        $this->answers($a, 'L', $wrong);
        $this->answers($b, 'L', $wrong);
        $this->answers($this->child(['email' => 'x@formtests.info']), 'L', $wrong);
        $staff = $this->child();
        $staff->user->setRole('admin');
        $staff->user->save();
        $this->answers($staff, 'L', $wrong);
        foreach ([true, false] as $test) {
            $school = School::create(['name' => 'مدرسة '.$this->n, 'slug' => 's'.$this->n, 'is_test' => $test]);
            $section = DB::table('school_sections')->insertGetId(['school_id' => $school->id, 'grade' => 4, 'name' => 'أ', 'code' => 'c'.$this->n, 'created_at' => now(), 'updated_at' => now()]);
            $s = $this->child(['role' => 'school']);
            $s->forceFill(['school_section_id' => $section])->save();
            $this->answers($s, 'L', $wrong);
        }
        $this->assertSame(3, AnswerStats::total(30)['children']); // two families and the real school
        $this->assertSame(3, (int) AnswerStats::lessons(30)->first()->children);

        DB::table('answer_events')->where('student_id', $a->id)->update(['day' => now()->subDays(12)->format('Y-m-d')]);
        $this->assertSame(3, AnswerStats::total(30)['children'], 'kept for ten minutes');
        Cache::flush();
        $this->assertSame([2, 3], [AnswerStats::total(7)['children'], AnswerStats::total(30)['children']]);
    }

    public function test_the_page_filters_opens_one_lesson_and_links_to_the_editor(): void
    {
        DB::table('content_subjects')->insert(['key' => 'g4-math', 'grade' => 4, 'subject' => 'math', 'shape' => 'CURR', 'sort' => 1, 'data' => '{}']);
        DB::table('content_lessons')->insert(['key' => 'g4-math:U4L1', 'subject_key' => 'g4-math', 'local_id' => 'U4L1', 'kind' => 'lesson', 'title' => 'القسمة مع باقٍ', 'sort' => 1]);
        [$a, $b, $c] = [$this->child(), $this->child(), $this->child([], 5)];
        $this->answers($a, 'U4L1', ['كم باقي ١٧ ÷ ٥؟' => ['٣<b>', '٣<b>', '٣<b>']]);
        $this->answers($b, 'U4L1', ['كم باقي ١٧ ÷ ٥؟' => ['٣<b>', '٣<b>', 1]]);
        $this->answers($c, 'U1L1', ['سؤال الخامس' => ['خطأ']], 'g5-math');
        $this->actingAs($this->admin());
        $this->get('/admin/manage/answers')->assertOk()->assertSee('القسمة مع باقٍ')->assertDontSee('اسم U4L1')->assertSee('اسم U1L1')->assertSee('83%')->assertSee('إجابات قليلة')
            ->assertSee(route('manage.lessons.edit', ['g4-math', 'U4L1']), false)->assertDontSee(route('manage.lessons.edit', ['g5-math', 'U1L1']), false);
        $this->get('/admin/manage/answers?grade=5')->assertOk()->assertSee('اسم U1L1')->assertDontSee('القسمة مع باقٍ');
        $this->get('/admin/manage/answers?subject=arabic&days=7')->assertOk()->assertSee('لا إجابات في هذه المدة');
        $this->get('/admin/manage/answers?view=questions')->assertOk()->assertSee('كم باقي ١٧ ÷ ٥؟')->assertSee('٣&lt;b&gt;', false)->assertDontSee('٣<b>', false);
        $this->get('/admin/manage/answers?grade=4&subject=math&lesson=U4L1')->assertOk()->assertSee('كم باقي ١٧ ÷ ٥؟')->assertDontSee('سؤال الخامس');
        $this->get('/admin/manage/answers?grade[]=4&subject[]=x&lesson[]=y&days=5000&page=99&view[]=q')->assertOk();
        $this->get('/admin/manage')->assertOk()->assertSee('أصعب الدروس')->assertSee('القسمة مع باقٍ')->assertDontSee('سؤال الخامس');
    }

    public function test_before_there_is_enough_the_overview_says_so_and_only_the_admin_sees_the_page(): void
    {
        $this->actingAs($this->admin())->get('/admin/manage')->assertOk()->assertSee('لا إجابات تكفي للحكم بعد');
        $this->get('/admin/manage/answers')->assertOk()->assertSee('لا إجابات في هذه المدة');
        Setting::put(['answers_enabled' => '0']);
        $this->get('/admin/manage/answers')->assertOk()->assertSee('تسجيل الإجابات موقوف');
        $this->actingAs($this->child()->user)->get('/admin/manage/answers')->assertRedirect();
        $r = User::factory()->create();
        $r->setRole('reviewer');
        $r->save();
        $this->assertNotSame(200, $this->actingAs($r)->get('/admin/manage/answers')->status());
    }
}
