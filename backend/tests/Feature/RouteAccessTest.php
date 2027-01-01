<?php

namespace Tests\Feature;

use App\Http\Middleware\SingleDevice;
use App\Models\AuthoringDocument;
use App\Models\Classroom;
use App\Models\ContentPublication;
use App\Models\KafalaPledge;
use App\Models\Question;
use App\Models\School;
use App\Models\SchoolChallenge;
use App\Models\SchoolHomework;
use App\Models\SchoolQuiz;
use App\Models\SchoolQuizAttempt;
use App\Models\SchoolSection;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Schools;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Who may open what: every route of the app is listed below under one kind of access, and every closed route is tried with every
 * role. A new route fails test_every_route_has_a_declared_access until it is added to the list with the access it is meant to have.
 */
class RouteAccessTest extends TestCase
{
    use RefreshDatabase;

    private const ROLES = ['guest', 'disabled', 'parent', 'student', 'school-teacher', 'school-manager', 'other-school', 'teacher', 'reviewer', 'admin'];

    /** Kind of access => the roles it lets in. */
    private const ALLOWED = [
        'signed' => ['parent', 'student', 'school-teacher', 'school-manager', 'other-school', 'teacher', 'reviewer', 'admin'],
        'family' => ['parent', 'school-teacher', 'school-manager', 'other-school', 'teacher', 'reviewer', 'admin'], // everyone signed in except a school student
        'child' => ['parent'], // only the account that holds this child
        'team' => ['teacher', 'admin'],
        'admin' => ['admin'],
        'review' => ['reviewer', 'admin'], // a reviewer has this subject here; what is not theirs is in ReviewTest
        'school-staff' => ['school-teacher', 'school-manager'],
        'school-manager' => ['school-manager'],
        'school-student' => ['student'],
        'school-any' => ['student', 'school-teacher', 'school-manager'],
    ];

    private const ROUTES = [
        // No sign-in needed (public pages and data, sign-in forms, links that carry their own secret, one-time setup with a token).
        'open' => [
            'GET /', 'GET up', 'GET brand/{asset}', 'GET login', 'POST login', 'GET teacher/login', 'POST teacher/login',
            'GET account/login', 'POST account/login', 'GET account/register', 'POST account/register', 'GET account/google', 'GET account/google/callback',
            'GET account/forgot-password', 'POST account/forgot-password', 'GET account/reset-password/{token}', 'POST account/reset-password',
            'GET account/verify/{id}/{hash}', 'GET password-reset/{token}', 'GET report/{token}', 'GET qaryati/weekly/off/{user}', 'POST qaryati/weekly/off/{user}',
            'GET api/site', 'GET api/session', 'GET api/push/key', 'GET api/public/prices', 'GET api/public/content', 'GET api/public/kafala',
            'GET api/public/kafala/certificate/{token}', 'GET api/questions/{grade}/{subject}', 'POST api/kafala', 'POST api/t', 'POST api/report', 'POST api/err',
            'POST setup/admin', 'POST setup/install', 'POST setup/migrate', 'GET storage/{path}', 'PUT storage/{path}',
            'GET s/{school}', 'GET s/{school}/logo', 'GET s/{school}/sections/{section}/names', 'POST s/{school}/child', 'POST s/{school}/staff',
            'POST s/{school}/logout', 'GET s/{school}/me.json',
        ],
        'signed' => ['POST logout', 'POST account/logout', 'POST api/gift/seen', 'POST api/push/subscribe', 'POST api/push/unsubscribe', 'POST api/students'],
        'family' => [
            'GET account', 'GET account/subscribe', 'POST account/subscribe', 'POST account/subscribe/free', 'POST account/qaryati/trial', 'POST account/qaryati/weekly', 'POST account/students',
            'POST account/phone', 'POST account/reminders', 'POST account/verify/resend',
        ],
        'child' => [
            'PUT account/students/{student}', 'DELETE account/students/{student}', 'POST account/students/{student}/join',
            'DELETE account/students/{student}/classes/{classroom}', 'GET account/students/{student}/report',
            'POST account/students/{student}/report/share', 'DELETE account/students/{student}/report/share',
            'GET api/students/{student}/progress', 'GET api/students/{student}/village', 'GET api/students/{student}/village/report', 'GET api/students/{student}/village/project', 'PUT api/students/{student}/progress', 'POST api/students/{student}/import', 'POST api/students/{student}/answers',
            'POST api/students/{student}/pin', 'POST api/students/{student}/pin/verify',
        ],
        'team' => [
            'GET admin', 'GET admin/assets/{asset}', 'GET admin/api/session', 'GET admin/api/summary', 'GET admin/api/documents', 'POST admin/api/documents',
            'GET admin/api/documents/{document}', 'PUT admin/api/documents/{document}', 'DELETE admin/api/documents/{document}',
            'POST admin/api/documents/{document}/restore', 'GET admin/api/documents/{document}/publications',
            'GET admin/manage', 'GET admin/manage/students', 'GET admin/manage/students/{student}', 'GET admin/manage/students/{student}/report',
            'GET admin/manage/classes', 'GET admin/manage/classes/{classroom}', 'GET admin/manage/classes/{classroom}/report',
        ],
        'admin' => [
            'POST admin/api/documents/{document}/publish', 'POST admin/api/documents/{document}/unpublish', 'POST admin/api/publications/{publication}/activate',
            'POST admin/manage/classes', 'PUT admin/manage/classes/{classroom}', 'DELETE admin/manage/classes/{classroom}', 'POST admin/manage/classes/{classroom}/code',
            'POST admin/manage/classes/{classroom}/teachers', 'DELETE admin/manage/classes/{classroom}/teachers/{user}',
            'POST admin/manage/classes/{classroom}/students', 'DELETE admin/manage/classes/{classroom}/students/{student}',
            'PUT admin/manage/students/{student}', 'DELETE admin/manage/students/{student}',
            'GET admin/manage/users', 'POST admin/manage/users/bulk', 'GET admin/manage/users/{user}', 'PUT admin/manage/users/{user}', 'DELETE admin/manage/users/{user}',
            'POST admin/manage/users/{user}/devices/revoke', 'POST admin/manage/users/{user}/toggle', 'POST admin/manage/users/{user}/password',
            'POST admin/manage/users/{user}/trial', 'POST admin/manage/users/{user}/verify', 'POST admin/manage/users/{user}/grant',
            'GET admin/manage/subscriptions', 'POST admin/manage/subscriptions/bulk', 'POST admin/manage/subscriptions/{subscription}/activate', 'POST admin/manage/subscriptions/{subscription}/cancel',
            'GET admin/manage/mail', 'PUT admin/manage/mail', 'POST admin/manage/mail/preview', 'POST admin/manage/mail/test',
            'GET admin/manage/seo', 'PUT admin/manage/seo', 'POST admin/manage/seo/apply',
            'GET admin/manage/questions', 'GET admin/manage/questions/new', 'POST admin/manage/questions', 'POST admin/manage/questions/mode', 'GET admin/manage/questions/{question}',
            'PUT admin/manage/questions/{question}', 'DELETE admin/manage/questions/{question}', 'POST admin/manage/questions/{question}/toggle',
            'GET admin/manage/media', 'GET admin/manage/media/list', 'GET admin/manage/media/usage', 'POST admin/manage/media', 'POST admin/manage/media/replace',
            'POST admin/manage/media/restore', 'POST admin/manage/media/refresh',
            'GET admin/manage/settings', 'PUT admin/manage/settings', 'GET admin/manage/activity', 'GET admin/manage/export/{type}',
            'GET admin/manage/schools', 'POST admin/manage/schools', 'POST admin/manage/schools/{school}',
            'GET admin/manage/live', 'GET admin/manage/live/online', 'GET admin/manage/funnel', 'GET admin/manage/funnel/families/{user}',
            'GET admin/manage/problems', 'GET admin/manage/problems/errors', 'POST admin/manage/problems/errors/{group}', 'GET admin/manage/problems/{report}/image',
            'POST admin/manage/problems/{report}', 'DELETE admin/manage/problems/{report}',
            'GET admin/manage/lessons', 'POST admin/manage/lessons/{subject}', 'POST admin/manage/lessons/{subject}/original', 'POST admin/manage/lessons/{subject}/rewrite',
            'POST admin/manage/lessons/{subject}/releases/{release}',
            'GET admin/manage/lessons/{subject}/add', 'POST admin/manage/lessons/{subject}/add', 'POST admin/manage/lessons/{subject}/units/{unit}', 'POST admin/manage/lessons/{subject}/discard/{lesson}',
            'GET admin/manage/lessons/{subject}/play', 'POST admin/manage/lessons/{subject}/play', 'POST admin/manage/lessons/{subject}/play/{lesson}',
            'GET admin/manage/lessons/{subject}/edit/{lesson}', 'POST admin/manage/lessons/{subject}/edit/{lesson}', 'GET admin/manage/lessons/{subject}/edit/{lesson}/compare',
            'POST admin/manage/lessons/{subject}/edit/{lesson}/media',
            'POST admin/manage/lessons/{subject}/edit/{lesson}/take', 'POST admin/manage/lessons/{subject}/edit/{lesson}/publish', 'GET admin/manage/try/{version}/{path}',
            'POST admin/manage/lessons/{subject}/edit/{lesson}/submit', 'GET admin/manage/reviews', 'POST admin/manage/reviews/invite', 'POST admin/manage/reviews/reviewers/{user}',
            'POST admin/manage/reviews/reviewers/{user}/link', 'POST admin/manage/reviews/notes/{comment}',
            'GET admin/manage/kafala', 'GET admin/manage/kafala/export', 'POST admin/manage/kafala/{pledge}/confirm', 'POST admin/manage/kafala/{pledge}/allocate',
            'POST admin/manage/kafala/{pledge}/reject', 'POST admin/manage/kafala/{pledge}/message',
        ],
        'review' => ['GET admin/review', 'GET admin/review/{subject}/{lesson}', 'POST admin/review/{subject}/{lesson}', 'GET admin/review/try/{version}/{path}'],
        'school-staff' => [
            'GET s/{school}/panel', 'GET s/{school}/panel/challenges', 'GET s/{school}/panel/monthly', 'GET s/{school}/panel/sections/{section}',
            'GET s/{school}/panel/sections/{section}/bank/{code}', 'GET s/{school}/panel/sections/{section}/cards', 'GET s/{school}/panel/sections/{section}/certificates',
            'POST s/{school}/panel/sections/{section}/code', 'POST s/{school}/panel/sections/{section}/homework', 'GET s/{school}/panel/sections/{section}/homework/{hw}',
            'POST s/{school}/panel/sections/{section}/homework/{hw}/delete', 'GET s/{school}/panel/sections/{section}/honor',
            'POST s/{school}/panel/sections/{section}/quiz-media', 'POST s/{school}/panel/sections/{section}/quizzes', 'GET s/{school}/panel/sections/{section}/quizzes/new',
            'POST s/{school}/panel/sections/{section}/quizzes/preview', 'GET s/{school}/panel/sections/{section}/quizzes/{quiz}',
            'GET s/{school}/panel/sections/{section}/quizzes/{quiz}/attempts/{attempt}', 'POST s/{school}/panel/sections/{section}/quizzes/{quiz}/delete',
            'GET s/{school}/panel/sections/{section}/report', 'POST s/{school}/panel/sections/{section}/students', 'GET s/{school}/panel/sections/{section}/tasks',
            'GET s/{school}/panel/students/{student}', 'GET s/{school}/panel/students/{student}/family', 'POST s/{school}/panel/students/{student}/archive',
            'POST s/{school}/panel/students/{student}/restore', 'POST s/{school}/panel/students/{student}/kick', 'POST s/{school}/panel/students/{student}/pin',
            'POST s/{school}/panel/students/{student}/unlock',
        ],
        'school-manager' => [
            'GET s/{school}/panel/overview', 'POST s/{school}/panel/sections', 'POST s/{school}/panel/teachers',
            'POST s/{school}/panel/challenges', 'POST s/{school}/panel/challenges/{challenge}/delete',
        ],
        'school-student' => [
            'GET s/{school}/me', 'GET s/{school}/me/quiz/{quiz}', 'GET s/{school}/me/quiz/{quiz}/result', 'POST s/{school}/me/quiz/{quiz}/start',
            'POST s/{school}/me/quiz/{quiz}/save', 'POST s/{school}/me/quiz/{quiz}/tab', 'POST s/{school}/me/quiz/{quiz}/submit',
        ],
        'school-any' => ['GET s/{school}/media/{name}'],
    ];

    /** @return list<string> «METHOD uri» of every registered route */
    private static function registered(): array
    {
        $out = [];
        foreach (Route::getRoutes()->getRoutes() as $r) {
            foreach (array_diff($r->methods(), ['HEAD']) as $m) {
                $out[] = $m.' '.$r->uri();
            }
        }

        return $out;
    }

    public function test_every_route_has_a_declared_access(): void
    {
        $listed = array_merge(...array_values(self::ROUTES));
        $this->assertSame([], array_values(array_diff_assoc($listed, array_unique($listed))), 'Listed twice');
        $this->assertSame([], array_values(array_diff(self::registered(), $listed)), 'New route: add it to RouteAccessTest::ROUTES with the access it is meant to have');
        $this->assertSame([], array_values(array_diff($listed, self::registered())), 'Listed but no longer a route');
    }

    /** @return array{0:array<string,?User>,1:array<string,array<string,string|int>>} the signed-in user per role, and the URL values per area */
    private function world(): array
    {
        $make = function (string $role): User {
            $u = User::factory()->create();
            $u->setRole($role);
            $u->save();

            return $u;
        };
        [$parent, $teacher, $admin, $off, $reviewer] = [$make('parent'), $make('teacher'), $make('admin'), $make('admin'), $make('reviewer')];
        $off->forceFill(['disabled_at' => now()])->save(); // a disabled admin: the strongest account that must not get in

        $s = School::create(['name' => 'مدرسة', 'slug' => 'demo', 'color' => '#336699', 'color2' => '#ffcc00', 'is_test' => true]);
        $s2 = School::create(['name' => 'أخرى', 'slug' => 'other', 'color' => '#336699', 'color2' => '#ffcc00', 'is_test' => true]);
        [$mgr] = Schools::createStaff($s, 'المدير', 'manager');
        [$st] = Schools::createStaff($s, 'المعلم', 'teacher');
        [$otherMgr] = Schools::createStaff($s2, 'مدير آخر', 'manager');
        $sec = $s->sections()->create(['grade' => 4, 'name' => 'رابع أ', 'code' => SchoolSection::newCode()]);
        $sec->teachers()->attach($st->id, ['subjects' => 'math']);
        [$kid] = Schools::createStudents($sec, ['سارة']);
        $base = ['school_id' => $s->id, 'school_section_id' => $sec->id, 'teacher_id' => $st->id, 'subject' => 'g4-math', 'is_test' => true];
        $hw = SchoolHomework::create($base + ['title' => 'واجب', 'items' => [], 'due_at' => now()->addDay()]);
        $quiz = SchoolQuiz::create($base + ['title' => 'اختبار', 'questions' => [['src' => 'teacher', 'type' => 'tf', 'q' => 'السماء زرقاء', 'o' => ['صح', 'خطأ'], 'a' => 0]], 'starts_at' => now()->subHour(),
            'ends_at' => now()->addDay(), 'duration_min' => 10, 'attempts' => 2, 'shuffle' => false, 'show_results' => 'now']);
        $attempt = SchoolQuizAttempt::create(['school_quiz_id' => $quiz->id, 'student_id' => $kid->id, 'attempt' => 1, 'started_at' => now()->subMinutes(5), 'deadline_at' => now()->addMinutes(5),
            'submitted_at' => now(), 'layout' => [], 'answers' => [], 'correct' => 0, 'total' => 1, 'score' => 0]);
        $challenge = SchoolChallenge::create(['school_id' => $s->id, 'created_by' => $mgr->id, 'title' => 'تحدٍّ', 'metric' => 'days', 'section_ids' => [$sec->id],
            'starts_on' => now()->subDay(), 'ends_on' => now()->addDays(5), 'is_test' => true]);

        $child = $parent->students()->create(['name' => 'سامي', 'grade' => 6]);
        $class = Classroom::create(['name' => 'صف', 'code' => 'ABCDEF']);
        $class->teachers()->attach($teacher->id);
        $class->students()->attach($child->id);
        $sub = $parent->subscriptions()->save(new Subscription(['code' => 'T-1000', 'plan' => 'g6', 'plan_name' => 'السادس', 'price' => 1, 'currency' => 'شيكل', 'days' => 30, 'scope' => 'grade', 'gateway' => 'whatsapp', 'status' => 'pending']));
        $q = Question::create(['grade' => 6, 'subject' => 'math', 'lesson' => 'S1-1-1', 'lesson_title' => 'درس', 'q' => 'سؤال', 'choices' => [['t' => '1', 'ok' => true], ['t' => '2']], 'origin' => 'admin']);
        $report = \App\Models\ProblemReport::create(['client_id' => 'route-access-test-1', 'source' => 'child', 'category' => 'answer', 'body' => 'الجواب خطأ']);
        $error = \App\Models\ErrorGroup::create(['fingerprint' => sha1('x'), 'kind' => 'js', 'message' => 'x is not defined', 'first_seen' => now(), 'last_seen' => now()]);
        $pledge = KafalaPledge::create(['code' => 'KF-TEST-1', 'type' => 'student', 'tier' => 'seed', 'amount' => 15, 'currency' => 'دولار', 'seats' => 1, 'display_name' => 'سارة', 'country' => 'PS',
            'contact_phone' => '970599111222', 'contact_email' => 'sara@example.com', 'message' => '', 'consent_public' => true, 'status' => 'pending', 'message_status' => 'pending']);
        $now = ['created_at' => now(), 'updated_at' => now()];
        DB::table('content_subjects')->insert(['key' => 'g4-math', 'grade' => 4, 'subject' => 'math', 'shape' => 'UNITS', 'sort' => 0, 'data' => '{}'] + $now);
        DB::table('content_lessons')->insert(['key' => 'g4-math/U1L1', 'subject_key' => 'g4-math', 'local_id' => 'U1L1', 'kind' => 'lesson', 'title' => 'درس', 'sort' => 0] + $now);
        $version = DB::table('content_versions')->insertGetId(['lesson_key' => 'g4-math/U1L1', 'no' => 1, 'origin' => 'site', 'state' => 'published', 'payload' => '{"id":"U1L1","t":"درس"}', 'payload_hash' => hash('sha256', '{"id":"U1L1","t":"درس"}'."\n"), 'review_hash' => 'x'] + $now);
        DB::table('content_lessons')->update(['site_version_id' => $version, 'live_version_id' => $version]);
        \App\Support\Reviews::assign($reviewer, ['g4-math'], $admin->id);
        $doc = AuthoringDocument::create(['kind' => 'content', 'title' => 'حزمة', 'document' => ['version' => 'bustan-content-draft-v1', 'items' => []], 'counts' => [], 'revision' => 1, 'updated_by' => $admin->id]);
        $pub = ContentPublication::create(['document_id' => $doc->id, 'kind' => 'content', 'version' => 1, 'revision' => 1, 'title' => 'حزمة', 'payload' => ['items' => []], 'scope' => [], 'active' => false, 'published_by' => $admin->id]);

        return [
            ['guest' => null, 'disabled' => $off, 'parent' => $parent, 'student' => $kid->user, 'school-teacher' => $st, 'school-manager' => $mgr, 'other-school' => $otherMgr, 'teacher' => $teacher, 'reviewer' => $reviewer, 'admin' => $admin],
            [
                'main' => ['student' => $child->id, 'classroom' => $class->id, 'user' => $parent->id, 'subscription' => $sub->id, 'question' => $q->id, 'pledge' => $pledge->id, 'report' => $report->id, 'group' => $error->id,
                    'document' => $doc->id, 'publication' => $pub->id, 'school' => $s->id, 'type' => 'users', 'asset' => 'admin.css', 'subject' => 'g4-math', 'release' => 1, 'comment' => 1, 'lesson' => 'U1L1', 'unit' => 'Ux1', 'version' => $version, 'path' => 'g4/math/core.js'],
                'school' => ['school' => 'demo', 'section' => $sec->id, 'student' => $kid->id, 'hw' => $hw->id, 'quiz' => $quiz->id, 'attempt' => $attempt->id, 'challenge' => $challenge->id,
                    'code' => 'g4-math', 'name' => str_repeat('a', 32).'.webp'],
            ],
        ];
    }

    public static function closed(): array
    {
        $out = [];
        foreach (array_keys(self::ALLOWED) as $kind) {
            $out[$kind] = [$kind];
        }

        return $out;
    }

    #[DataProvider('closed')]
    public function test_only_the_declared_roles_get_in(string $kind): void
    {
        // Each request is a fresh session: with the two-device limit on, a role would be refused for its device and hide a missing check.
        $this->withoutMiddleware([ThrottleRequests::class, SingleDevice::class]);
        [$users, $values] = $this->world();
        $wrong = [];
        foreach (self::ROUTES[$kind] as $route) {
            [$method, $uri] = explode(' ', $route, 2);
            $set = $values[str_starts_with($uri, 's/') ? 'school' : 'main'];
            $url = '/'.preg_replace_callback('/\{(\w+)\}/', fn ($m) => (string) ($set[$m[1]] ?? $this->fail("No value for {{$m[1]}} in $route")), $uri);
            foreach (self::ROLES as $role) {
                $in = in_array($role, self::ALLOWED[$kind], true);
                if ($in && $method !== 'GET') {
                    continue; // what an allowed role changes is covered by the feature's own test
                }
                Auth::forgetGuards();
                $this->flushSession();
                if ($users[$role]) {
                    $user = $users[$role]->fresh();
                    $this->assertNotNull($user, "$role was deleted by an earlier request");
                    $this->actingAs($user);
                }
                $res = $this->call($method, $url);
                $to = (string) $res->headers->get('Location');
                // Refused: 401/403, 404 where the page hides that the thing exists, or sent back to a sign-in page or to the user's own page.
                $refused = in_array($res->getStatusCode(), [401, 403], true) || (in_array($kind, ['child', 'school-staff', 'school-manager'], true) && $res->getStatusCode() === 404)
                    || ($res->isRedirect() && preg_match('#/(account/login|login|account|s/[a-z]+|s/[a-z]+/me|admin/review)(\?.*)?$#', $to) && ! str_ends_with($to, $url));
                // Three pages answer 404 to the right role here: the file they are asked for does not exist in the test.
                $ok = $in ? ! $refused && ($res->getStatusCode() < 400 || in_array($uri, ['s/{school}/media/{name}', 'admin/manage/media/usage', 'admin/manage/problems/{report}/image'], true)) : $refused;
                if (! $ok) {
                    $wrong[] = "$role $route → ".$res->getStatusCode().($to ? ' '.$to : '').($in ? ' (should get in)' : ' (should be refused)');
                }
            }
        }
        $this->assertSame([], $wrong);
    }
}
