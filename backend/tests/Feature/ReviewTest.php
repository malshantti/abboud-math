<?php

namespace Tests\Feature;

use App\Http\Middleware\SingleDevice;
use App\Mail\BrandMail;
use App\Models\Classroom;
use App\Models\User;
use App\Support\LessonDrafts;
use App\Support\LessonForm;
use App\Support\LessonReading;
use App\Support\Reviews;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** Reviewers: what they can open, what a decision is tied to, and that nothing but a person ever approves a lesson. */
class ReviewTest extends TestCase
{
    use RefreshDatabase;

    private const LESSON = '{"id":"U1L1","t":"الكسور","pg":68,"pts":["الكسر جزء من الكل","البسط فوق والمقام تحت"],"terms":[["البسط","العدد الأعلى"]],"facts":[["٢/٤ يساوي ١/٢",1]],"ex":[["١/٢ = ؟/٤","٢"]]}';

    private const BANK = '{"qbank":[{"q":"كسر يساوي ١/٢","o":["٢/٤","١/٤","٢/٣"],"a":0,"ex":"ضربنا في ٢"}]}';

    private User $admin;

    private User $reviewer;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->withoutMiddleware(SingleDevice::class); // one browser plays the admin and the reviewer in turn
        $this->admin = $this->user('admin', 'المشرف');
        $this->reviewer = $this->user('reviewer', 'أ. سلمى');
        foreach (['g4-math', 'g5-math'] as $n => $key) {
            $now = ['created_at' => now(), 'updated_at' => now()];
            DB::table('content_subjects')->insert(['key' => $key, 'grade' => (int) $key[1], 'subject' => 'math', 'shape' => 'UNITS', 'sort' => $n, 'data' => '{}'] + $now);
            $unit = DB::table('content_units')->insertGetId(['subject_key' => $key, 'local_id' => 'U1', 'title' => 'الوحدة الأولى', 'part' => '1', 'sort' => 0] + $now);
            foreach (['U1L1' => self::LESSON, 'U1L2' => str_replace(['U1L1', 'الكسور'], ['U1L2', 'المقارنة'], self::LESSON)] as $id => $payload) {
                DB::table('content_lessons')->insert(['key' => "$key/$id", 'subject_key' => $key, 'unit_id' => $unit, 'local_id' => $id, 'kind' => 'lesson', 'title' => json_decode($payload)->t, 'book_page' => '68', 'sort' => $id === 'U1L1' ? 0 : 1] + $now);
                $v = DB::table('content_versions')->insertGetId(['lesson_key' => "$key/$id", 'no' => 1, 'origin' => 'site', 'state' => 'published', 'payload' => $payload, 'attached' => self::BANK,
                    'payload_hash' => hash('sha256', $payload."\n".self::BANK), 'review_hash' => 'sha256:'.$id] + $now);
                DB::table('content_lessons')->where('key', "$key/$id")->update(['site_version_id' => $v, 'live_version_id' => $v]);
            }
        }
        Reviews::assign($this->reviewer, ['g4-math'], $this->admin->id);
    }

    private function user(string $role, string $name): User
    {
        $u = User::factory()->create(['name' => $name]);
        $u->setRole($role);
        $u->save();

        return $u;
    }

    private function lesson(string $key = 'g4-math/U1L1'): object
    {
        return Reviews::lessons([explode('/', $key)[0]], $key)->first();
    }

    /** What the page sends. */
    private function decision(string $status, array $more = [], string $key = 'g4-math/U1L1'): array
    {
        $l = $this->lesson($key);

        return $more + ['version' => $l->version, 'hash' => $l->hash, 'status' => $status] + ($status === 'approved' ? ['checks' => array_keys(Reviews::CHECKS)] : []);
    }

    /** The admin changes the lesson's title in the editor. */
    private function edit(string $title, string $key = 'g4-math/U1L1'): int
    {
        $l = LessonDrafts::find(...explode('/', $key));
        $now = LessonDrafts::current($l);
        $form = [];
        foreach (LessonForm::model(LessonDrafts::content($l, LessonDrafts::version($l, $now)), $l->shape) as $s) {
            $form[$s['path']] = json_decode(json_encode($s['value']), true);
        }
        $form['t'] = $title;

        return LessonDrafts::save($l, $now, $now, $form, $this->admin->id)['version'];
    }

    public function test_a_reviewer_sees_their_subjects_and_nothing_else(): void
    {
        $child = $this->user('parent', 'أم سامي')->students()->create(['name' => 'سامي', 'grade' => 4]);
        $class = Classroom::create(['name' => 'صف', 'code' => 'ABCDEF']);
        $class->teachers()->attach($this->reviewer->id); // even with an old class of theirs
        $class->students()->attach($child->id);
        $this->actingAs($this->reviewer);
        $this->get('/admin/review')->assertOk()->assertSee('الكسور')->assertDontSee('الخامس')->assertDontSee(route('manage.students'), false);
        $this->get('/admin/review?subject=g5-math')->assertOk()->assertDontSee('الخامس');
        $this->get('/admin/review/g4-math/U1L1')->assertOk()->assertSee('الكسر جزء من الكل')->assertSee('كسر يساوي ١/٢')->assertSee('الجواب الصحيح')->assertDontSee('عدّل الدرس');
        $this->get('/admin/review/g5-math/U1L1')->assertNotFound();
        $this->post('/admin/review/g5-math/U1L1', $this->decision('approved', key: 'g5-math/U1L1'))->assertNotFound();
        $this->get('/admin/review/try/'.$this->lesson('g5-math/U1L1')->version.'/g5/math/index.html')->assertNotFound();
        // Every page with a student in it, and every other page of the panel.
        foreach (['/admin/manage/students/'.$child->id, '/admin/manage/students', '/admin/manage/classes/'.$class->id, '/admin/manage/users', '/admin/manage/reviews', '/admin/manage/lessons', '/admin'] as $url) {
            $this->get($url)->assertRedirect(route('review.home'));
        }
        $this->getJson('/api/students/'.$child->id.'/progress')->assertNotFound();
        $this->get('/account/students/'.$child->id.'/report')->assertNotFound();
        $this->assertSame(0, \App\Models\Student::visibleTo($this->reviewer)->count());
        $this->assertDatabaseCount('review_events', 0);
    }

    public function test_taking_a_subject_away_or_stopping_the_account_works_at_once(): void
    {
        $this->actingAs($this->reviewer)->get('/admin/review/g4-math/U1L1')->assertOk();
        $this->actingAs($this->admin)->post('/admin/manage/reviews/reviewers/'.$this->reviewer->id, ['subjects' => ['g5-math']])->assertRedirect();
        $this->actingAs($this->reviewer)->get('/admin/review/g4-math/U1L1')->assertNotFound();
        $this->get('/admin/review/g5-math/U1L1')->assertOk();
        $this->assertDatabaseHas('reviewer_assignments', ['user_id' => $this->reviewer->id, 'subject_key' => 'g4-math', 'revoked_at' => now()->toDateTimeString()]);
        $this->actingAs($this->admin)->post('/admin/manage/reviews/reviewers/'.$this->reviewer->id)->assertRedirect(); // no subject at all
        $this->actingAs($this->reviewer)->get('/admin/review')->assertOk()->assertSee('لا مواد مسندة إليك');
        $this->reviewer->forceFill(['disabled_at' => now()])->save();
        $this->get('/admin/review')->assertRedirect();
        $this->assertGuest();
    }

    public function test_an_approval_is_for_one_version_and_any_change_cancels_it(): void
    {
        $was = $this->decision('approved');
        $this->actingAs($this->reviewer)->post('/admin/review/g4-math/U1L1', $was)->assertRedirect(route('review.lesson', ['g4-math', 'U1L2'])); // on to the next one
        $this->assertSame('approved', $this->lesson()->state);
        $this->assertDatabaseHas('review_events', ['lesson_key' => 'g4-math/U1L1', 'track' => 'human', 'status' => 'approved', 'actor_name' => 'أ. سلمى', 'actor_role' => 'reviewer', 'payload_hash' => $was['hash']]);
        $this->assertSame('waiting', $this->lesson('g4-math/U1L2')->state);

        // A draft that was not sent is not the reviewer's business; the published lesson is still approved.
        $draft = $this->edit('الكسور المتكافئة');
        $this->assertSame(['approved', $was['version']], [$this->lesson()->state, $this->lesson()->version]);
        $this->get('/admin/review/g4-math/U1L1')->assertDontSee('الكسور المتكافئة');
        $this->get("/admin/review/try/$draft/g4/math/index.html")->assertNotFound();
        $this->actingAs($this->admin)->get('/admin/manage/lessons/g4-math/edit/U1L1')->assertOk()->assertSee('تغيّر بعد الاعتماد');

        $this->post('/admin/manage/lessons/g4-math/edit/U1L1/submit', ['version' => $draft])->assertSessionHasNoErrors();
        $this->assertSame(['stale', $draft], [$this->lesson()->state, $this->lesson()->version]);
        $this->actingAs($this->reviewer)->get('/admin/review/g4-math/U1L1')->assertOk()->assertSee('الكسور المتكافئة')->assertSee('ما تغيّر منذ آخر مراجعة');

        // What was opened before the change decides nothing.
        $this->from('/admin/review/g4-math/U1L1')->post('/admin/review/g4-math/U1L1', $was)->assertRedirect(route('review.lesson', ['g4-math', 'U1L1']))->assertSessionHasErrors('lesson');
        $this->assertDatabaseCount('review_events', 1);
        $this->post('/admin/review/g4-math/U1L1', ['hash' => str_repeat('0', 64)] + $this->decision('approved'))->assertSessionHasErrors('lesson');
        $this->assertDatabaseCount('review_events', 1);

        // Back to the words that were approved: the approval holds again. Nothing was erased on the way.
        LessonDrafts::take(LessonDrafts::find('g4-math', 'U1L1'), null, $draft);
        $this->assertSame('approved', $this->lesson()->state);
        // The same words with another question generator behind them are another lesson.
        DB::table('content_versions')->where('id', $was['version'])->update(['review_hash' => 'sha256:new']);
        $this->assertSame('stale', $this->lesson()->state);
    }

    public function test_an_edited_draft_leaves_the_queue_until_it_is_sent_again(): void
    {
        $first = $this->edit('أ');
        Reviews::submit(LessonDrafts::find('g4-math', 'U1L1'), $first);
        $this->assertSame($first, $this->lesson()->version);
        $second = $this->edit('ب');
        $this->assertNotSame($first, $this->lesson()->version);
        $this->actingAs($this->admin)->post('/admin/manage/lessons/g4-math/edit/U1L1/submit', ['version' => $first])->assertSessionHasErrors('lesson');
        $this->post('/admin/manage/lessons/g4-math/edit/U1L1/submit', ['version' => $second])->assertSessionHasNoErrors();
        $this->assertSame($second, $this->lesson()->version);
    }

    public function test_notes_reach_the_admin_and_stay_after_they_are_dealt_with(): void
    {
        $this->actingAs($this->reviewer);
        $this->post('/admin/review/g4-math/U1L1', $this->decision('changes'))->assertSessionHasErrors('lesson'); // says nothing
        $this->post('/admin/review/g4-math/U1L1', $this->decision('changes', ['notes' => [['at' => 'no.such', 'verdict' => 'fix', 'body' => 'x']]]))->assertSessionHasErrors('lesson');
        $this->assertDatabaseCount('review_events', 0);
        $notes = [['at' => '@bank.0', 'verdict' => 'wrong', 'body' => 'الجواب ٢/٣ ليس مكافئًا.'], ['at' => 'pts.1', 'verdict' => 'fix', 'body' => 'أضف مثالًا'], ['at' => 'pts.0', 'verdict' => 'fix', 'body' => '  ']];
        $this->post('/admin/review/g4-math/U1L1', $this->decision('changes', ['notes' => $notes]))->assertSessionHasNoErrors();
        $this->assertSame('changes', $this->lesson()->state);
        $this->assertSame(['سؤال', 'fix'], [mb_substr(explode(' › ', DB::table('review_comments')->where('at', '@bank.0')->value('place'))[1], 0, 4), DB::table('review_comments')->where('at', 'pts.1')->value('verdict')]);
        $this->assertDatabaseCount('review_comments', 2);

        $this->actingAs($this->admin)->get('/admin/manage/reviews')->assertOk()->assertSee('ليس مكافئًا');
        $this->get('/admin/manage/lessons/g4-math/edit/U1L1')->assertOk()->assertSee('ليس مكافئًا')->assertSee('طُلب تعديله');
        $id = DB::table('review_comments')->where('at', '@bank.0')->value('id');
        $this->post("/admin/manage/reviews/notes/$id", ['done' => 1])->assertRedirect();
        $this->get('/admin/manage/reviews')->assertDontSee('ليس مكافئًا');
        $this->actingAs($this->reviewer)->get('/admin/review/g4-math/U1L1')->assertSee('ليس مكافئًا')->assertSee('عولجت');

        // Changed as asked: it waits for another look, and its history is there.
        $v = $this->edit('الكسور من جديد');
        Reviews::submit(LessonDrafts::find('g4-math', 'U1L1'), $v);
        $this->assertSame('waiting', $this->lesson()->state);
        $this->get('/admin/review')->assertSee('عُدّل بعد الملاحظات');
    }

    public function test_an_approval_needs_every_check_and_no_open_words(): void
    {
        $this->actingAs($this->reviewer);
        $this->post('/admin/review/g4-math/U1L1', ['checks' => ['answers', 'book']] + $this->decision('approved'))->assertSessionHasErrors('lesson');
        $this->post('/admin/review/g4-math/U1L1', $this->decision('approved', ['notes' => [['at' => 'pts.0', 'verdict' => 'fix', 'body' => 'ناقص']]]))->assertSessionHasErrors('lesson');
        $this->assertDatabaseCount('review_events', 0);
        // An admin may approve without a reviewer, but says why, and it is shown as theirs.
        $this->actingAs($this->admin)->post('/admin/review/g5-math/U1L1', $this->decision('approved', key: 'g5-math/U1L1'))->assertSessionHasErrors('lesson');
        $this->post('/admin/review/g5-math/U1L1', $this->decision('approved', ['note' => 'راجعته مع معلّمة الصف'], 'g5-math/U1L1'))->assertSessionHasNoErrors();
        $this->assertDatabaseHas('review_events', ['lesson_key' => 'g5-math/U1L1', 'actor_role' => 'admin']);
    }

    public function test_publishing_is_the_admins_and_keeps_the_approval(): void
    {
        $v = $this->edit('الكسور المتكافئة');
        Reviews::submit(LessonDrafts::find('g4-math', 'U1L1'), $v);
        $this->actingAs($this->reviewer)->post('/admin/review/g4-math/U1L1', $this->decision('approved'))->assertSessionHasNoErrors();
        $this->post('/admin/manage/lessons/g4-math/edit/U1L1/publish', ['version' => $v])->assertForbidden();
        $root = sys_get_temp_dir().'/bustan-review-'.bin2hex(random_bytes(6));
        File::makeDirectory($root);
        config(['app.static_root' => $root]);
        try {
            $this->actingAs($this->admin)->post('/admin/manage/lessons/g4-math/edit/U1L1/publish', ['version' => $v])->assertSessionHasNoErrors();
        } finally {
            File::deleteDirectory($root);
        }
        $this->assertSame(['approved', $v, null], [$this->lesson()->state, $this->lesson()->version, $this->lesson()->draft]);
        $this->get('/admin/manage/reviews')->assertOk()->assertSee('1 من 2');
    }

    public function test_hidden_and_unfinished_lessons_are_not_in_the_list(): void
    {
        DB::table('content_lessons')->where('key', 'g4-math/U1L2')->update(['hidden' => true]);
        $this->assertSame(['g4-math/U1L1'], Reviews::lessons(['g4-math'])->keys()->all());
        DB::table('content_units')->where('subject_key', 'g4-math')->update(['hidden' => true]);
        $this->assertSame([], Reviews::lessons(['g4-math'])->keys()->all());
    }

    public function test_automatic_results_are_notes_and_never_a_review(): void
    {
        $record = fn (array $x = []) => $x + ['id' => 'A-1', 'key' => 'g4-math/U1L1', 'status' => 'ai_reviewed', 'severity' => null, 'note' => 'العنوان مطابق', 'reviewer' => ['kind' => 'ai', 'agent' => 'x'], 'contentHash' => 'sha256:U1L1', 'at' => '2026-12-16'];
        $file = fn (array ...$r) => ['schema' => 'bustan-review-auto/1', 'records' => $r];
        $two = $file($record(), $record(['id' => 'A-2', 'key' => 'g4-math/U1L2', 'status' => 'ai_flagged', 'note' => 'المفتاح خطأ', 'contentHash' => 'sha256:old']));
        $this->assertSame(['new' => 2, 'same' => 0, 'current' => 1], Reviews::import($two, false));
        $this->assertDatabaseCount('review_events', 0);
        Reviews::import($two);
        $this->assertSame(['new' => 0, 'same' => 2, 'current' => 1], Reviews::import($two));
        $this->assertDatabaseCount('review_events', 2);
        $this->assertSame(['waiting', 'waiting'], Reviews::lessons(['g4-math'])->pluck('state')->all());
        $this->assertSame([0, 2], [Reviews::totals(['g4-math'])['g4-math']['approved'], Reviews::totals(['g4-math'])['g4-math']['waiting']]);
        $this->actingAs($this->reviewer)->get('/admin/review/g4-math/U1L2')->assertSee('المفتاح خطأ')->assertSee('قبل آخر تعديل على الدرس')->assertSee('ليست مراجعة');

        // A file cannot say that a person approved something.
        foreach ([['status' => 'approved'], ['reviewer' => ['kind' => 'human', 'agent' => 'x']], ['key' => 'g4-math/none'], ['id' => '']] as $bad) {
            try {
                Reviews::import($file($record($bad + ['id' => 'B'])));
                $this->fail('Accepted: '.json_encode($bad));
            } catch (\RuntimeException) {
            }
        }
        $this->assertDatabaseCount('review_events', 2);
    }

    /** The one place that writes a decision asks who is signed in; no command, no API and no other class writes one. */
    public function test_only_a_signed_in_person_writes_a_decision(): void
    {
        $writers = $callers = [];
        foreach (File::allFiles(app_path()) as $f) {
            $code = $f->getContents();
            preg_match("/'track'\s*=>\s*'human'/", $code) && $writers[] = $f->getFilename();
            str_contains($code, 'Reviews::decide') && $callers[] = $f->getFilename();
            $this->assertDoesNotMatchRegularExpression("/table\('review_events'\)[^;]*->(update|delete|truncate|upsert)\(/", $code, $f->getFilename().' changes a decision that was made');
        }
        $this->assertSame(['Reviews.php'], $writers);
        $this->assertSame(['ReviewController.php'], $callers);
        $this->assertDoesNotMatchRegularExpression('/Reviews::|review_events/', (string) file_get_contents(base_path('routes/console.php')));
        foreach (Route::getRoutes()->getRoutes() as $r) {
            if (str_starts_with($r->uri(), 'admin/review')) {
                $this->assertContains('can:review-lessons', $r->gatherMiddleware(), $r->uri());
            }
        }
        $other = $this->user('teacher', 'معلّم');
        $this->expectException(\RuntimeException::class);
        Reviews::decide($other, 'g4-math', 'U1L1', $this->lesson()->version, $this->lesson()->hash, 'approved', array_keys(Reviews::CHECKS), null, []);
    }

    public function test_a_new_reviewer_gets_one_link_and_chooses_a_password(): void
    {
        $this->actingAs($this->admin)->post('/admin/manage/reviews/invite', ['name' => 'أ. رنا', 'email' => ' Rana@Example.com ', 'subjects' => ['g5-math']])->assertSessionHasNoErrors()->assertRedirect(route('manage.reviews'));
        $u = User::where('email', 'rana@example.com')->firstOrFail();
        $this->assertTrue($u->isReviewer());
        $this->assertFalse($u->isStaff());
        $this->assertSame(['g5-math'], Reviews::subjects($u));
        $url = session('invite')['url'];
        Mail::assertSent(BrandMail::class, fn ($m) => $m->hasTo('rana@example.com'));
        $this->get('/admin/manage/reviews')->assertSee('rana@example.com');
        $this->post('/admin/manage/reviews/invite', ['name' => 'x', 'email' => 'rana@example.com', 'subjects' => ['g5-math']])->assertSessionHasErrors('email');
        $this->post('/admin/manage/reviews/invite', ['name' => 'x', 'email' => $this->user('parent', 'أب')->email, 'subjects' => ['g5-math']])->assertSessionHasErrors('email');
        $this->post('/admin/manage/reviews/invite', ['name' => 'x', 'email' => 'new@example.com'])->assertSessionHasErrors('subjects');

        Auth::logout();
        $this->travel(6)->days();
        parse_str((string) parse_url($url, PHP_URL_QUERY), $q);
        $token = basename((string) parse_url($url, PHP_URL_PATH));
        $this->get($url)->assertOk()->assertSee('أهلًا بك في فريق المراجعة')->assertSee('name="invite"', false);
        $form = ['token' => $token, 'email' => $q['email'], 'password' => 'Secret-123', 'password_confirmation' => 'Secret-123'];
        $this->post('/account/reset-password', $form)->assertSessionHasErrors('email'); // not a password reset link
        $this->post('/account/reset-password', $form + ['invite' => 1])->assertSessionHasNoErrors()->assertRedirect(route('account.login'));
        $this->post('/account/reset-password', $form + ['invite' => 1])->assertSessionHasErrors('email'); // once
        $this->post('/account/login', ['email' => 'rana@example.com', 'password' => 'Secret-123'])->assertRedirect(route('review.home'));
        $this->get('/admin/review/g5-math/U1L1')->assertOk();
        $this->assertDatabaseMissing('funnel_events', ['user_id' => $u->id]); // not a family

        // The sign-in page of the panel takes them to the same place.
        $this->post('/logout');
        $this->post('/login', ['email' => 'rana@example.com', 'password' => 'Secret-123'])->assertRedirect(route('review.home'));
    }

    public function test_an_old_link_ends_when_a_new_one_is_made_and_after_a_week(): void
    {
        $link = function () {
            $this->actingAs($this->admin)->post('/admin/manage/reviews/reviewers/'.$this->reviewer->id.'/link')->assertRedirect();
            $url = session('invite')['url'];
            Auth::logout();

            return $url;
        };
        $use = fn (string $url) => $this->post('/account/reset-password', ['invite' => 1, 'token' => basename((string) parse_url($url, PHP_URL_PATH)), 'email' => $this->reviewer->email, 'password' => 'Secret-123', 'password_confirmation' => 'Secret-123']);
        [$a, $b] = [$link(), $link()];
        $use($a)->assertSessionHasErrors('email');
        $this->travel(8)->days();
        $this->get($b)->assertOk()->assertSee('انتهت صلاحية رابط الدعوة');
        $use($b)->assertSessionHasErrors('email');
        $use($link())->assertSessionHasNoErrors();
    }

    public function test_every_field_of_a_lesson_can_be_read_and_noted(): void
    {
        $l = $this->lesson();
        $parts = Reviews::parts($l);
        $places = LessonReading::places($parts);
        foreach (['t', 'pg', 'pts.0', 'pts.1', 'terms.0', 'facts.0', 'ex.0', '@bank.0'] as $at) {
            $this->assertArrayHasKey($at, $places);
        }
        $words = json_encode($parts, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        foreach (['الكسور', 'ص ٦٨', 'البسط فوق والمقام تحت', 'العدد الأعلى', '١/٢ = ؟/٤', 'ضربنا في ٢'] as $w) {
            $this->assertStringContainsString($w, $words);
        }
    }
}
