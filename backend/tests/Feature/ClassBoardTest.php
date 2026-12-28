<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\SchoolHomework;
use App\Models\SchoolSection;
use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use App\Support\Answers;
use App\Support\ClassBoard;
use App\Support\SchoolDemo;
use App\Support\SchoolMotivation;
use App\Support\Schools;
use App\Support\SchoolStats;
use App\Support\SchoolTasks;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Phase 11 part 2: the class teacher's screen and the short practice. */
class ClassBoardTest extends TestCase
{
    use RefreshDatabase;

    private int $n = 0;

    private School $school;

    private SchoolSection $sec;

    private User $teacher;

    /** @var \Illuminate\Support\Collection<int, Student> */
    private $kids;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(\App\Http\Middleware\SingleDevice::class);
        $this->school = School::create(['name' => 'مدرسة', 'slug' => 'demo', 'is_test' => true]);
        [$this->teacher] = Schools::createStaff($this->school, 'معلم', 'teacher');
        $this->sec = $this->school->sections()->create(['grade' => 4, 'name' => 'رابع أ', 'code' => SchoolSection::newCode()]);
        $this->sec->teachers()->attach($this->teacher->id, ['subjects' => 'math']);
        Schools::createStudents($this->sec, ['أمل', 'باسم', 'جنى', 'داود']);
        $this->kids = $this->sec->students()->with('user')->orderBy('id')->get();
        $now = ['created_at' => now(), 'updated_at' => now()];
        foreach (['g4-math', 'g4-science'] as $code) {
            DB::table('content_subjects')->insert(['key' => $code, 'grade' => 4, 'subject' => substr($code, 3), 'shape' => 'UNITS', 'sort' => 0, 'data' => '{}'] + $now);
            $s = 0;
            foreach (array_slice(SchoolTasks::bank($code), 0, 2) as $u) {
                $unit = DB::table('content_units')->insertGetId(['subject_key' => $code, 'local_id' => $u['id'], 'title' => $u['t'], 'part' => '1', 'sort' => $s] + $now);
                foreach ($u['les'] as $l) {
                    DB::table('content_lessons')->insert(['key' => $code.'/'.$l['id'], 'subject_key' => $code, 'unit_id' => $unit, 'local_id' => $l['id'], 'kind' => 'lesson', 'title' => $l['t'], 'sort' => $s++, 'site_version_id' => 1, 'live_version_id' => 1] + $now);
                }
            }
        }
    }

    private function lesson(int $i, string $code = 'g4-math'): array
    {
        return array_merge(...array_column(SchoolTasks::bank($code), 'les'))[$i];
    }

    /** First tries of a child in a lesson: '1101' is right, right, wrong, right. */
    private function plays(Student $s, string $lesson, string $tries, ?int $finish = null, string $code = 'g4-math', int $daysAgo = 0, string $wrong = 'خطأ شائع'): void
    {
        $t = now()->subDays($daysAgo)->getTimestamp() * 1000;
        $id = fn () => 'item'.str_pad((string) ++$this->n, 8, '0', STR_PAD_LEFT);
        $items = array_map(fn ($c, $k) => ['i' => $id(), 'g' => $code, 'k' => 'a', 'l' => $lesson, 'h' => 'x', 'q' => 'سؤال '.$k, 'o' => 'x', 'c' => $c ? 'صح' : $wrong, 'r' => 'صح', 'y' => (int) $c, 'n' => 1, 'm' => 1000, 't' => $t], str_split($tries), array_keys(str_split($tries)));
        if ($finish !== null) {
            $items[] = ['i' => $id(), 'g' => $code, 'k' => 'f', 'l' => $lesson, 'z' => $finish, 't' => $t];
        }
        Answers::store($s, $items);
    }

    private function url(string $rest, ?SchoolSection $sec = null): string
    {
        return '/s/demo/panel/sections/'.($sec ?? $this->sec)->id.$rest;
    }

    public function test_the_numbers_of_the_week_the_skill_and_who_to_ask_about(): void
    {
        [$a, $b, $c, $d] = $this->kids->all();
        [$l1, $l2] = [$this->lesson(0), $this->lesson(1)];
        $this->plays($a, $l1['id'], '1111111111', 100);
        $this->plays($b, $l1['id'], '0001100000', 30);
        $this->plays($c, $l1['id'], '0110101010', 50);
        $this->plays($a, $l2['id'], '11');
        $this->plays($b, 'no-such-lesson', '00000');
        $this->plays($c, $this->lesson(0, 'g4-science')['id'], '11111', 90, 'g4-science');
        foreach ([$a, $b, $c] as $k) {
            $k->user->forceFill(['last_login_at' => now()])->save();
        }
        $x = ClassBoard::make($this->sec, 'math');
        $this->assertSame([4, 3, null], [$x['n'], $x['learned'], $x['last']]);
        $this->assertSame((int) round(100 * 19 / 37), $x['first']);
        $this->assertSame([$l1['t'], 2, ['باسم'], ['جنى']], [$x['need']['title'], $x['need']['n'], array_values($x['need']['help']), array_values($x['need']['some'])]);
        $this->assertSame([2, 'خطأ شائع', 'صح'], [$x['need']['mistake']['n'], $x['need']['mistake']['choice'], $x['need']['mistake']['right']]);
        $this->assertSame(['داود'], array_column($x['ask'], 'name')); // never signed in
        $this->assertSame([$l1['t'], $l2['t']], array_column($x['columns'], 'title')); // the order of the book, and no lesson the site does not have
        $this->assertSame([[3, 0], [1, null], [2, null], [null, null]], array_column($x['rows'], 'levels'));
        // Every subject together, and a hidden lesson is not a skill any more.
        $this->assertCount(3, ClassBoard::make($this->sec)['columns']);
        DB::table('content_lessons')->where('key', 'g4-math/'.$l1['id'])->update(['hidden' => true]);
        $this->assertNull(ClassBoard::make($this->sec, 'math')['need']);
    }

    public function test_reasons_to_ask_about_a_student(): void
    {
        [$a, $b, $c, $d] = $this->kids->all();
        foreach ($this->kids as $k) {
            $k->user->forceFill(['last_login_at' => now()])->save();
        }
        $a->user->forceFill(['last_login_at' => now()->subDays(9)])->save();
        foreach ([1, 3, 5] as $days) {
            $this->plays($b, $this->lesson(0)['id'], '0101', 50, daysAgo: $days);
        }
        $this->plays($c, $this->lesson(0)['id'], '00000', 0);
        $this->plays($c, $this->lesson(1)['id'], '00000', 0);
        SchoolHomework::create(['school_id' => $this->school->id, 'school_section_id' => $this->sec->id, 'teacher_id' => $this->teacher->id, 'subject' => 'g4-math', 'title' => 'واجب الأسبوع', 'items' => [$this->lesson(2)['id']], 'due_at' => now()->subHour()]);
        $ask = collect(ClassBoard::make($this->sec, 'math')['ask']);
        $this->assertSame(['أمل', 'باسم', 'جنى', 'داود'], $ask->pluck('name')->all());
        foreach (['٩', '٣ مرات', 'يحتاج عونًا في درسين', 'واجب الأسبوع'] as $i => $text) {
            $this->assertStringContainsString($text, $ask[$i]['why']);
        }
        $this->assertSame([true, false, false, false], $ask->pluck('away')->all());
    }

    public function test_a_practice_goes_to_those_behind_and_counts_only_when_done_again(): void
    {
        [$a, $b, $c] = $this->kids->all();
        $l = $this->lesson(0);
        $this->plays($a, $l['id'], '1111111', 100);
        $this->plays($b, $l['id'], '0000000', 20);
        $this->plays($c, $l['id'], '1010101', 50);
        foreach ([$a, $b, $c] as $k) {
            $k->progress()->updateOrCreate(['key' => 'bustan_g4_math_v1'], ['value' => json_encode(['done' => [$l['id'] => 50]])]);
        }
        $this->travel(1)->minutes();
        $post = fn () => $this->actingAs($this->teacher)->from($this->url('/class'))->post($this->url('/practice'), ['subject' => 'g4-math', 'lesson' => $l['id']]);
        $post()->assertRedirect($this->url('/class'));
        $post()->assertRedirect(); // pressed twice: still one
        $h = SchoolHomework::sole();
        $this->assertSame([[$b->id, $c->id], true, [$l['id']]], [$h->student_ids, $h->practice, $h->items]);
        $sum = fn () => SchoolTasks::homeworkSummary(SchoolTasks::homeworkRows($h, SchoolStats::section($this->sec)['rows']));
        $this->assertSame([2, 0], [$sum()['n'], $sum()['done']]); // the old result does not count
        $this->assertSame([0, 1, 1], array_map(fn ($k) => count(SchoolTasks::forStudent($k->fresh())['homework']), [$a, $b, $c]));
        $this->assertSame([0, 1], [SchoolMotivation::effort($this->sec, now()->subDay(), now()->addDays(5))[$a->id]['hw_n'], SchoolMotivation::effort($this->sec, now()->subDay(), now()->addDays(5))[$b->id]['hw_n']]);
        $this->travel(1)->minutes();
        $this->plays($b, $this->lesson(1)['id'], '1', 90); // another lesson
        $this->plays($a, $l['id'], '1', 90); // a student it was not given to
        $this->plays($b, $l['id'], '1', 90, daysAgo: 1); // before it was given, sent late
        $this->assertSame(0, $sum()['done']);
        $this->plays($b, $l['id'], '1111111111', 70);
        $this->plays($b, $l['id'], '1', 90);
        $this->plays($b, $l['id'], '1', 60);
        $this->assertSame([1, 90], [$sum()['done'], $sum()['score']]);
        $this->assertSame('done', SchoolTasks::forStudent($b->fresh())['homework'][0]['row']['state']);
        $this->assertSame([2, 1], [ClassBoard::make($this->sec, 'math')['need']['given']['sum']['n'] ?? 2, count(ClassBoard::behind($this->sec, 'g4-math', $l['id']))]);
        $this->get($this->url('/homework/'.$h->id))->assertOk()->assertSee('باسم')->assertDontSee('أمل');
        $this->get($this->url('/tasks'))->assertOk()->assertSee('تدريب لـ');
        $h->delete();
        $this->assertSame(0, DB::table('school_homework_done')->count());
    }

    public function test_a_practice_needs_a_lesson_someone_is_behind_in_and_recording_on(): void
    {
        $post = fn (string $lesson, string $subject = 'g4-math') => $this->actingAs($this->teacher)->post($this->url('/practice'), ['subject' => $subject, 'lesson' => $lesson]);
        $post('nope')->assertNotFound();
        $post('U1L1', 'g5-math')->assertSessionHasErrors('subject');
        $post($this->lesson(0)['id'])->assertRedirect();
        $this->plays($this->kids[0], $this->lesson(0)['id'], '00000');
        Setting::put(['answers_enabled' => '0']);
        $post($this->lesson(0)['id'])->assertNotFound();
        $this->assertSame(0, SchoolHomework::count());
    }

    public function test_the_page_shows_names_and_progress_and_opens_on_the_teachers_subject(): void
    {
        $this->plays($this->kids[0], $this->lesson(0)['id'], '00000', 0);
        $this->plays($this->kids[1], $this->lesson(0)['id'], '00011', 40);
        $this->kids[0]->user->forceFill(['phone' => '0599111222'])->save();
        $r = $this->actingAs($this->teacher)->get($this->url('/class'))->assertOk()->assertSee('مهارة يحتاجها الصف')->assertSee('أعطهم تدريبًا قصيرًا')->assertSee($this->lesson(0)['t'])->assertSee('يحتاج عونًا')->assertSee('سؤال 0');
        $r->assertDontSee('0599111222')->assertDontSee($this->kids[0]->user->email)->assertDontSee(Schools::plainPin($this->kids[0]));
        $this->assertSame('g4-math', $r->viewData('d')['subject']);
        $this->get($this->url('/class?subject=all'))->assertOk()->assertViewHas('d', fn ($d) => $d['subject'] === null);
        $this->get($this->url('/class?subject=science'))->assertOk()->assertViewHas('d', fn ($d) => $d['subject'] === 'g4-science' && ! $d['columns']);
        $this->get('/s/demo/panel/students/'.$this->kids[0]->id)->assertOk()->assertSee('المهارات');
        $empty = $this->school->sections()->create(['grade' => 1, 'name' => 'أول أ', 'code' => SchoolSection::newCode()]);
        $empty->teachers()->attach($this->teacher->id);
        $this->get($this->url('/class', $empty))->assertOk()->assertSee('لا طلاب في هذا الصف بعد');
    }

    public function test_a_teacher_sees_only_the_classes_that_are_theirs(): void
    {
        $post = ['subject' => 'g4-math', 'lesson' => $this->lesson(0)['id']];
        $this->plays($this->kids[0], $this->lesson(0)['id'], '00000');
        // The other class of the same school.
        [$mate] = Schools::createStaff($this->school, 'زميل', 'teacher');
        $this->actingAs($mate)->get($this->url('/class'))->assertNotFound();
        $this->post($this->url('/practice'), $post)->assertNotFound();
        // A teacher and a manager of another school, by our address and by theirs.
        $far = School::create(['name' => 'أخرى', 'slug' => 'far', 'is_test' => true]);
        foreach (['teacher', 'manager'] as $role) {
            [$u] = Schools::createStaff($far, 'بعيد', $role);
            $this->actingAs($u)->get($this->url('/class'))->assertRedirect();
            $this->post($this->url('/practice'), $post)->assertForbidden();
            $this->get('/s/far/panel/sections/'.$this->sec->id.'/class')->assertNotFound();
            $this->post('/s/far/panel/sections/'.$this->sec->id.'/practice', $post)->assertNotFound();
        }
        $this->actingAs($this->kids[0]->user)->get($this->url('/class'))->assertRedirect();
        $this->assertSame(0, SchoolHomework::count());
        [$boss] = Schools::createStaff($this->school, 'مديرة', 'manager');
        $this->actingAs($boss)->get($this->url('/class'))->assertOk();
    }

    public function test_a_class_of_forty_is_read_in_few_queries(): void
    {
        Schools::createStudents($this->sec, array_map(fn ($i) => 'طالب '.$i, range(1, 36)));
        SchoolDemo::seedAnswers($this->sec);
        DB::enableQueryLog();
        $x = ClassBoard::make($this->sec, 'math');
        $this->assertLessThan(40, count(DB::getQueryLog()));
        $this->assertSame(40, $x['n']);
        $this->assertNotNull($x['need']);
        $this->assertLessThanOrEqual(ClassBoard::COLUMNS, count($x['columns']));
        $real = School::create(['name' => 'حقيقية', 'slug' => 'real'])->sections()->create(['grade' => 4, 'name' => 'ب', 'code' => SchoolSection::newCode()]);
        $this->expectException(\Symfony\Component\HttpKernel\Exception\HttpException::class);
        SchoolDemo::seedAnswers($real);
    }
}
