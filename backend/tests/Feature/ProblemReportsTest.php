<?php

namespace Tests\Feature;

use App\Models\ErrorEvent;
use App\Models\ErrorGroup;
use App\Models\ProblemReport;
use App\Models\User;
use App\Support\Problems;
use App\Support\Scrub;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** «البلاغات»: what is accepted from the public, what is never stored, the admin list, server errors, and automatic deletion. */
class ProblemReportsTest extends TestCase
{
    use RefreshDatabase;

    private const UA = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';

    private string $storage;

    protected function setUp(): void
    {
        parent::setUp();
        $this->storage = sys_get_temp_dir().'/bustan-problems-'.bin2hex(random_bytes(6));
        File::makeDirectory($this->storage.'/framework/views', 0755, true);
        $this->app->useStoragePath($this->storage);
        config(['view.compiled' => $this->storage.'/framework/views']);
        $this->withoutVite();
        $this->withHeader('User-Agent', self::UA);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->storage);
        parent::tearDown();
    }

    private int $n = 0;

    private function body(array $x = []): array
    {
        return $x + ['id' => 'test-report-'.str_pad((string) ++$this->n, 8, '0', STR_PAD_LEFT), 'category' => 'answer', 'body' => 'الجواب المكتوب خطأ', 'subject' => 'g4-math', 'lesson' => 'u3l2',
            'title' => 'الكسور المتكافئة', 'question' => 'q2', 'page' => 'https://bustankids.com/g4/math/?l=u3l2&token=abc#x', 'version' => 'v88', 'viewport' => '390x844', 'state' => ['answer' => '3/4', 'ملف' => 'x', 'name' => 'سارة']];
    }

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true, 'role' => 'admin']);
    }

    private function err(array $item, array $server = [], string $v = 'v88')
    {
        return $this->withServerVariables($server)->postJson('/api/err', ['v' => $v, 'items' => [$item]]);
    }

    public function test_a_guest_report_is_stored_with_the_lesson_and_the_device(): void
    {
        $this->postJson('/api/report', $this->body())->assertCreated()->assertExactJson(['ok' => true, 'image' => false]);
        $r = ProblemReport::sole();
        $this->assertSame(['visitor', 'answer', 'g4-math', 'u3l2', 'q2', '/g4/math/?l=u3l2', 'v88', 'أندرويد', 'Chrome', '390x844', 'new'],
            [$r->source, $r->category, $r->subject, $r->lesson, $r->question, $r->page, $r->app_version, $r->device, $r->browser, $r->viewport, $r->status]);
        $this->assertSame(['answer' => '3/4'], $r->state, 'only the listed keys are kept');
        $this->assertNull($r->user_id);
    }

    public function test_no_name_phone_email_or_token_is_stored(): void
    {
        $parent = User::factory()->create(['name' => 'خليل التميمي', 'role' => 'parent']);
        $child = $parent->students()->create(['local_id' => 'st_a', 'name' => 'جوانا خليل', 'grade' => 4]);
        $this->actingAs($parent)->postJson('/api/report', $this->body(['from' => 'child', 'student' => $child->id, 'title' => 'درس جوانا',
            'body' => 'أنا جوانا التميمي، رقم بابا 0599 123 456 أو ٠٥٩٩١٢٣٤٥٦ وبريده baba@example.com والرابط https://x.test/a?token=zzz', 'state' => ['answer' => 'جوانا']]))->assertCreated();
        $r = ProblemReport::sole();
        $row = json_encode($r->getAttributes(), JSON_UNESCAPED_UNICODE).json_encode($r->state, JSON_UNESCAPED_UNICODE);
        foreach (['جوانا', 'خليل', 'التميمي', '0599', '٠٥٩٩', 'baba@', 'zzz'] as $secret) {
            $this->assertStringNotContainsString($secret, $row);
        }
        $this->assertSame(['child', $parent->id, $child->id], [$r->source, $r->user_id, $r->student_id]);
        // Another family's child is never linked, and deleting the child deletes its reports.
        $other = User::factory()->create(['role' => 'parent'])->students()->create(['local_id' => 'st_b', 'name' => 'آدم', 'grade' => 4]);
        $this->postJson('/api/report', $this->body(['student' => $other->id]))->assertCreated();
        $this->assertNull(ProblemReport::latest('id')->first()->student_id);
        $child->delete();
        $this->assertSame(1, ProblemReport::count());
    }

    public function test_plain_words_and_numbers_survive_the_cleaning(): void
    {
        foreach (['الناتج 1234 وليس 12.5، سؤال 3 من 10', "Unexpected token 'function' in key handler", 'x = 1000000', 'The code is wrong: 3/4 + 1/4'] as $s) {
            $this->assertSame($s, Scrub::text($s, 300));
        }
        $this->assertSame('/x', Scrub::page('//evil.test/x'), 'another site is never kept, only a path on ours');
        $this->assertNull(Scrub::page('javascript:alert(1)'));
        $this->assertNull(Scrub::text(['a'], 10));
    }

    public function test_bad_input_is_refused_and_robots_store_nothing(): void
    {
        $this->postJson('/api/report', $this->body(['category' => 'x']))->assertStatus(422)->assertJsonPath('message', 'اختر نوع المشكلة.');
        $this->postJson('/api/report', $this->body(['id' => 'short']))->assertStatus(422);
        $this->postJson('/api/report', $this->body(['website' => 'http://spam.test']))->assertCreated();
        $this->postJson('/api/report', $this->body(), ['Sec-Fetch-Site' => 'cross-site'])->assertForbidden();
        $this->assertSame(0, ProblemReport::count());
        // Wrong shapes are dropped, not stored and not an error.
        $this->postJson('/api/report', $this->body(['body' => ['a'], 'subject' => 'g4-<b>', 'lesson' => '<script>', 'page' => 'http://x', 'state' => 'not json', 'viewport' => []]))->assertCreated();
        $r = ProblemReport::sole();
        $this->assertSame([null, null, null, null, null, null], [$r->body, $r->subject, $r->lesson, $r->page, $r->state, $r->viewport]);
    }

    public function test_the_same_report_sent_twice_is_stored_once(): void
    {
        $b = $this->body();
        $this->postJson('/api/report', $b)->assertCreated();
        $this->postJson('/api/report', $b)->assertOk()->assertJsonPath('ok', true);
        $this->assertSame(1, ProblemReport::count());
    }

    public function test_five_reports_an_hour_per_device(): void
    {
        foreach (range(1, 5) as $_) {
            $this->postJson('/api/report', $this->body())->assertCreated();
        }
        $this->postJson('/api/report', $this->body())->assertStatus(429)->assertJsonPath('message', 'وصلتنا بلاغات كثيرة من هذا الجهاز. حاول بعد ساعة.');
        // A second device behind the same address (a school) still can.
        $this->withHeader('User-Agent', 'Mozilla/5.0 (iPhone) Safari/604')->postJson('/api/report', $this->body())->assertCreated();
        $this->travel(61)->minutes();
        $this->withHeader('User-Agent', self::UA)->postJson('/api/report', $this->body())->assertCreated();
    }

    public function test_a_screenshot_is_rewritten_and_only_the_admin_sees_it(): void
    {
        $im = imagecreatetruecolor(1500, 3000);
        ob_start();
        imagejpeg($im);
        $jpg = ob_get_clean().'<?php echo "hidden"; ?>SECRET-GPS';
        $this->post('/api/report', $this->body(['image' => UploadedFile::fake()->createWithContent('s.jpg', $jpg), 'state' => '{"answer":"5"}']))->assertCreated()->assertJsonPath('image', true);
        $r = ProblemReport::sole();
        $this->assertSame(['answer' => '5'], $r->state);
        $file = Problems::imagePath($r->image);
        $this->assertNotNull($file);
        $this->assertStringNotContainsString('SECRET-GPS', file_get_contents($file));
        $this->assertStringNotContainsString('<?php', file_get_contents($file));
        $this->assertSame([600, 1200, IMAGETYPE_WEBP], array_slice(getimagesize($file), 0, 3));
        $this->get(route('manage.problems.image', $r))->assertRedirect();
        $admin = $this->admin();
        $this->actingAs($admin)->get(route('manage.problems.image', $r))->assertOk()->assertHeader('Content-Type', 'image/webp');
        $this->actingAs($admin)->delete(route('manage.problems.destroy', $r))->assertRedirect();
        $this->assertFileDoesNotExist($file);
        $this->assertSame(0, ProblemReport::count());
    }

    public function test_a_malicious_picture_is_dropped_and_the_report_is_kept(): void
    {
        $gif = "GIF89a\xff\xff\xff\xff\x00\x00\x00<?php system('id'); ?>"; // claims to be 65535×65535
        foreach (['x.php' => '<?php system("id"); ?>', 'x.svg' => '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'x.gif' => $gif] as $name => $content) {
            $this->post('/api/report', $this->body(['image' => UploadedFile::fake()->createWithContent($name, $content)]))->assertCreated()->assertJsonPath('image', false);
        }
        $this->assertSame(3, ProblemReport::whereNull('image')->count());
        $this->assertSame([], glob(Problems::imageDir().'/*') ?: []);
    }

    public function test_the_same_error_is_one_row_with_its_count_and_devices(): void
    {
        $e = fn (int $n) => ['k' => 'js', 'm' => "Cannot read 'x$n' of item $n", 's' => "TypeError: bad $n\n    at draw (https://bustankids.com/engine/lesson.js?v=$n:$n:5)", 'subject' => 'g6-math', 'lesson' => 'l'.$n, 'page' => '/g6/math/'];
        foreach ([1, 2, 3] as $n) {
            $this->err($e($n), ['REMOTE_ADDR' => '10.0.0.'.min($n, 2)])->assertNoContent();
        }
        $g = ErrorGroup::sole();
        $this->assertSame([3, 2, 'l3', 'new'], [$g->hits, $g->devices, $g->lesson, $g->status]);
        $this->assertSame(2, ErrorEvent::count(), 'one row for each device and hour');
        // Another file, another kind, or noise.
        $this->err(['k' => 'asset', 'm' => '/g6/math/audio/a1.mp3?v=5']);
        $this->err(['k' => 'asset', 'm' => '/g6/math/audio/a2.mp3?v=5']);
        $this->err(['k' => 'js', 'm' => 'Script error.']);
        $this->err(['k' => 'php', 'm' => 'fake server error']);
        $this->err(['k' => 'zz', 'm' => 'x']);
        $this->assertSame(3, ErrorGroup::count());
        $this->call('POST', '/api/err', [], [], [], [], 'not json')->assertNoContent();
        $this->call('POST', '/api/err', [], [], [], [], '{"items":[null,5,{"k":["a"]},{"k":"js","m":{"a":1}}]}')->assertNoContent();
        $this->assertSame(3, ErrorGroup::count());
    }

    public function test_a_fixed_error_opens_again_only_on_a_newer_version(): void
    {
        $e = ['k' => 'js', 'm' => 'boom'];
        $this->err($e);
        $g = ErrorGroup::sole();
        $admin = $this->admin();
        $this->actingAs($admin)->post(route('manage.problems.error', $g), ['status' => 'fixed'])->assertRedirect();
        $this->err($e);
        $this->assertSame('fixed', $g->fresh()->status);
        $this->err($e, [], 'v89');
        $this->assertSame(['new', null], [$g->fresh()->status, $g->fresh()->resolved_at]);
        $this->actingAs($admin)->post(route('manage.problems.error', $g), ['status' => 'not_a_bug']);
        $this->err($e, [], 'v90');
        $this->assertSame('not_a_bug', $g->fresh()->status);
    }

    public function test_a_server_error_is_recorded_without_the_values_of_the_query(): void
    {
        Route::get('/boom/{secret}', fn () => User::query()->insert(['name' => 'سارة', 'email' => 'sara@example.com', 'nope' => 1]));
        Route::get('/quiet', fn () => abort(404));
        $this->get('/quiet')->assertNotFound();
        $this->assertSame(0, ErrorGroup::count(), 'a missing page is not a server error');
        $this->get('/boom/tok123456')->assertStatus(500);
        $g = ErrorGroup::sole();
        $this->assertSame(['php', 'GET boom/{secret}', 1], [$g->kind, $g->page, $g->hits]);
        $all = json_encode([$g->getAttributes(), ErrorEvent::sole()->getAttributes()], JSON_UNESCAPED_UNICODE);
        foreach (['سارة', 'sara@', 'tok123456', str_replace('\\', '/', base_path())] as $x) {
            $this->assertStringNotContainsString($x, $all);
        }
        $this->assertStringContainsString('tests/Feature/ProblemReportsTest.php', $g->stack);
    }

    public function test_without_the_tables_the_site_still_works(): void
    {
        foreach (['error_events', 'error_groups', 'problem_reports'] as $t) {
            \Illuminate\Support\Facades\Schema::drop($t);
        }
        Route::get('/boom', fn () => throw new \RuntimeException('x'));
        $this->get('/boom')->assertStatus(500);
        $this->err(['k' => 'js', 'm' => 'x'])->assertNoContent();
        $this->actingAs($this->admin())->get(route('manage.dashboard'))->assertOk();
    }

    public function test_the_admin_list_filters_and_changes_the_status(): void
    {
        $this->postJson('/api/report', $this->body());
        $this->postJson('/api/report', $this->body(['subject' => 'g7-science', 'category' => 'media', 'body' => '<b>لا صوت</b>', 'title' => 'الخلية']));
        $admin = $this->admin();
        $page = fn (array $q = []) => $this->actingAs($admin)->get(route('manage.problems', $q))->assertOk();
        $page()->assertSee('الجواب المكتوب خطأ')->assertSee('<b>لا صوت</b>')->assertDontSee('<b>لا صوت</b>', false)->assertSee('/g4/math/?l=u3l2', false);
        $page(['grade' => 7])->assertSee('الخلية')->assertDontSee('الكسور المتكافئة');
        $page(['subject' => 'math'])->assertDontSee('الخلية')->assertSee('الكسور المتكافئة');
        $page(['category' => 'media'])->assertSee('الخلية')->assertDontSee('الكسور المتكافئة');
        $page(['browser' => 'Firefox'])->assertSee('لا بلاغات مفتوحة');
        $page(['grade' => ['x'], 'status' => ['y'], 'subject' => "math' or 1"]);
        $r = ProblemReport::first();
        $this->post(route('manage.problems.update', $r), ['status' => 'fixed', 'note' => 'صُحّح الجواب'])->assertRedirect();
        $this->assertSame(['fixed', 'صُحّح الجواب', true], [$r->fresh()->status, $r->fresh()->note, $r->fresh()->resolved_at !== null]);
        $page()->assertDontSee('الكسور المتكافئة');
        $page(['status' => 'fixed'])->assertSee('الكسور المتكافئة');
        $this->post(route('manage.problems.update', $r), ['status' => 'hacked'])->assertSessionHasErrors('status');
        $this->get(route('manage.dashboard'))->assertOk()->assertSee('بلاغات جديدة');
    }

    public function test_a_lesson_that_will_not_open_on_three_devices_is_first_on_the_dashboard(): void
    {
        $admin = $this->admin();
        foreach ([1, 2] as $n) {
            $this->err(['k' => 'open', 'm' => 'lesson did not open', 'subject' => 'g2-arabic', 'lesson' => 'u1l4'], ['REMOTE_ADDR' => '10.0.1.'.$n]);
        }
        $this->err(['k' => 'open', 'm' => 'lesson did not open', 'subject' => 'g2-arabic', 'lesson' => 'u1l5'], ['REMOTE_ADDR' => '10.0.1.3']);
        $this->assertSame([], Problems::alerts(), 'two devices, and another lesson, are not an alert');
        $this->err(['k' => 'open', 'm' => 'lesson did not open', 'subject' => 'g2-arabic', 'lesson' => 'u1l4'], ['REMOTE_ADDR' => '10.0.1.4']);
        $this->assertCount(1, Problems::alerts());
        $this->actingAs($admin)->get(route('manage.dashboard'))->assertOk()->assertSee('دروس لا تفتح الآن عند الطلاب');
        $this->get(route('manage.problems.errors', ['kind' => 'open', 'grade' => 2, 'browser' => 'Chrome']))->assertOk()->assertSee('u1l4');
        $this->travel(2)->hours();
        $this->assertSame([], Problems::alerts());
    }

    public function test_the_admin_gets_one_email_when_a_page_does_not_open_on_three_devices(): void
    {
        \Illuminate\Support\Facades\Mail::fake();
        $admin = $this->admin();
        User::factory()->create(); // a family never gets it
        $open = fn (string $ip, string $lesson = 'U3L2', string $why = '') => $this->err(['k' => 'open', 'm' => 'لم تظهر الصفحة'.$why, 'subject' => 'g4-math', 'lesson' => $lesson, 'page' => '/g4/math/'], ['REMOTE_ADDR' => $ip])->assertNoContent();
        $open('10.0.2.1');
        $open('10.0.2.2', 'U3L2', ': TypeError: x is null'); // another browser words it another way: still the same page
        $open('10.0.2.2');
        \Illuminate\Support\Facades\Mail::assertNothingSent();
        $open('10.0.2.3');
        $open('10.0.2.4');
        \Illuminate\Support\Facades\Mail::assertSent(\App\Mail\BrandMail::class, 1);
        \Illuminate\Support\Facades\Mail::assertSent(\App\Mail\BrandMail::class, function ($m) use ($admin) {
            $text = implode("\n", $m->mail['paragraphs']);

            return $m->hasTo($admin->email) && str_contains($text, 'U3L2') && str_contains($text, 'الرياضيات') && str_contains($text, '٣ أجهزة') && ! str_contains($text, 'TypeError') && $m->mail['link'] === route('manage.problems.errors');
        });
        $this->assertDatabaseHas('mail_logs', ['type' => 'problem_alert', 'status' => 'sent', 'user_id' => $admin->id]);
        // At most five in a day, whatever is sent.
        foreach (range(1, 7) as $l) {
            foreach ([1, 2, 3] as $n) {
                Problems::notify(Problems::record('open', ['message' => 'x', 'subject' => 'g5-math', 'lesson' => 'U'.$l], str_repeat((string) $n, 16)));
            }
        }
        \Illuminate\Support\Facades\Mail::assertSent(\App\Mail\BrandMail::class, 5);
    }

    public function test_the_alert_email_can_be_switched_off_and_a_solved_page_sends_nothing(): void
    {
        \Illuminate\Support\Facades\Mail::fake();
        $this->admin();
        \App\Models\Setting::put(['mail_problem_alert_on' => '0']);
        $hit = function (string $l) {
            foreach ([1, 2, 3] as $n) {
                $g = Problems::record('open', ['message' => 'x', 'subject' => 'g5-math', 'lesson' => $l], str_repeat((string) $n, 16));
            }

            return $g;
        };
        Problems::notify($hit('U1'));
        \App\Models\Setting::put(['mail_problem_alert_on' => '1']);
        $g = $hit('U2');
        $g->update(['status' => 'not_a_bug']);
        Problems::notify($g);
        \Illuminate\Support\Facades\Mail::assertNothingSent();
    }

    public function test_the_open_question_is_kept_without_names(): void
    {
        $this->postJson('/api/report', $this->body(['state' => ['q' => 'ما ناتج ٣/٤ + ١؟', 'options' => '١ | ٢', 'choice' => '١', 'step' => 'السؤال ١ من ١٠', 'mode' => 'quiz', 'evil' => 'x']]))->assertCreated();
        $this->assertSame(['q' => 'ما ناتج ٣/٤ + ١؟', 'options' => '١ | ٢', 'choice' => '١', 'step' => 'السؤال ١ من ١٠', 'mode' => 'quiz'], ProblemReport::first()->state);
        $this->actingAs($this->admin())->get(route('manage.problems'))->assertOk()->assertSee('السؤال')->assertSee('ما ناتج ٣/٤ + ١؟');
    }

    public function test_the_greeting_with_the_childs_name_is_never_kept(): void
    {
        // Nobody is signed in, so the server does not know the name «مي».
        foreach (['أهلًا مي، ما الدرس التالي؟', 'أهلاً مي!', 'مرحبًا مي'] as $t) {
            $this->postJson('/api/report', $this->body(['title' => $t]))->assertCreated();
        }
        $this->assertSame([null, null, null], ProblemReport::pluck('lesson_title')->all());
        $this->postJson('/api/report', $this->body(['title' => 'ضرب الكسور']))->assertCreated();
        $this->assertSame('ضرب الكسور', ProblemReport::latest('id')->first()->lesson_title);
    }

    public function test_old_reports_and_pictures_are_deleted(): void
    {
        File::makeDirectory(Problems::imageDir(), 0755, true);
        $img = fn (string $c) => str_repeat($c, 32).'.webp';
        foreach (['a', 'b', 'c'] as $c) {
            file_put_contents(Problems::imageDir().'/'.$img($c), 'x');
            touch(Problems::imageDir().'/'.$img($c), time() - 7200);
        }
        $old = ProblemReport::create(['client_id' => 'old', 'source' => 'child', 'category' => 'typo', 'image' => $img('a')]);
        $old->forceFill(['created_at' => now()->subDays(91)])->save();
        ProblemReport::create(['client_id' => 'new', 'source' => 'child', 'category' => 'typo', 'image' => $img('b')])->forceFill(['created_at' => now()->subDays(89)])->save();
        $g = ErrorGroup::create(['fingerprint' => sha1('1'), 'kind' => 'js', 'message' => 'x', 'first_seen' => now()->subDays(100), 'last_seen' => now()->subDays(1)]);
        ErrorGroup::create(['fingerprint' => sha1('2'), 'kind' => 'js', 'message' => 'y', 'first_seen' => now()->subDays(100), 'last_seen' => now()->subDays(91)]);
        ErrorEvent::create(['error_group_id' => $g->id, 'device_hash' => str_repeat('1', 16)])->forceFill(['created_at' => now()->subDays(31)])->save();
        $this->artisan('problems:prune')->assertSuccessful();
        $this->assertSame(['new'], ProblemReport::pluck('client_id')->all());
        $this->assertSame([$g->id], ErrorGroup::pluck('id')->all());
        $this->assertSame(0, ErrorEvent::count());
        $this->assertSame([$img('b')], array_map('basename', glob(Problems::imageDir().'/*')), 'the picture of the deleted report and the one with no report are gone');
    }
}
