<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\School;
use App\Models\SchoolSection;
use App\Models\Student;
use App\Models\User;
use App\Support\Schools;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** Publishing is the admin's, a school student's data is the school's, and a mobile-only account can get a new password on WhatsApp. */
class PermissionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(\App\Http\Middleware\SingleDevice::class); // the tests switch between accounts in one browser session
    }

    private function user(string $role, array $over = []): User
    {
        $u = User::factory()->create();
        $u->setRole($role);
        $u->forceFill($over)->save();

        return $u;
    }

    private function lesson(): array
    {
        return ['version' => 'bustan-content-draft-v1', 'items' => [[
            'id' => 'lesson-one', 'type' => 'lesson', 'grade' => 6, 'subject' => 'math', 'term' => 1, 'title' => 'درس', 'description' => 'وصف', 'order' => 1,
            'reference' => ['book' => '', 'page' => null], 'unitId' => null, 'lessonId' => null,
            'steps' => [['id' => 'step-one', 'title' => 'فكرة', 'body' => 'نجمع العددين.']],
            'check' => ['prompt' => 'كم يساوي ٢ + ٢؟', 'options' => ['٣', '٤', '٥', '٦'], 'answer' => 1, 'feedback' => 'أحسنت'],
        ]]];
    }

    public function test_teacher_writes_drafts_and_only_the_admin_changes_what_students_see(): void
    {
        [$teacher, $admin] = [$this->user('teacher'), $this->user('admin')];
        $live = fn (int $n) => $this->getJson('/api/public/content?grade=6&subject=math')->assertOk()->assertJsonCount($n, 'items');
        $id = $this->actingAs($teacher)->postJson('/admin/api/documents', ['kind' => 'content', 'title' => 'حزمة', 'document' => $this->lesson()])->assertCreated()->json('id');
        $this->postJson("/admin/api/documents/$id/publish", ['revision' => 1])->assertForbidden();
        $live(0);

        $this->actingAs($admin)->postJson("/admin/api/documents/$id/publish", ['revision' => 1])->assertCreated();
        $live(1);

        $this->actingAs($teacher)->postJson("/admin/api/documents/$id/unpublish")->assertForbidden();
        // The trash hides a published document from students, so it is refused too, and nothing changes.
        $this->deleteJson("/admin/api/documents/$id", ['revision' => 1])->assertForbidden();
        $this->getJson("/admin/api/documents/$id")->assertOk()->assertJsonPath('revision', 1);
        $live(1);

        $this->actingAs($admin)->postJson("/admin/api/documents/$id/unpublish")->assertOk();
        $live(0);
        $this->actingAs($teacher)->deleteJson("/admin/api/documents/$id", ['revision' => 1])->assertOk(); // a draft: allowed
    }

    public function test_studio_shows_publish_and_admin_accounts_to_the_admin_only(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin)->get('/admin')->assertOk()->assertSee('المشرفون')->assertSee('canPublish\u0022:true', false);
        $this->getJson('/admin/api/summary')->assertOk()->assertJsonPath('accounts.0.email', $admin->email);
        $this->actingAs($this->user('teacher'))->get('/admin')->assertOk()->assertDontSee('المشرفون')->assertSee('canPublish\u0022:false', false);
        $this->getJson('/admin/api/summary')->assertOk()->assertJsonCount(0, 'accounts')->assertDontSee($admin->email);
    }

    public function test_school_student_cannot_open_the_family_account_but_progress_still_syncs(): void
    {
        $s = School::create(['name' => 'مدرسة', 'slug' => 'alpha', 'color' => '#336699', 'color2' => '#ffcc00', 'is_test' => true]);
        $sec = $s->sections()->create(['grade' => 4, 'name' => 'رابع أ', 'code' => SchoolSection::newCode()]);
        [$kid] = Schools::createStudents($sec, ['سارة']);
        $this->postJson('/s/alpha/child', ['student' => $kid->id, 'pin' => Schools::plainPin($kid)])->assertOk();
        $this->assertAuthenticatedAs($kid->user);

        $this->get('/account')->assertRedirect('/s/alpha/me');
        $this->get('/account/subscribe')->assertRedirect('/s/alpha/me');
        $this->get('/s/alpha/me')->assertOk();
        $this->put('/account/students/'.$kid->id, ['name' => 'اسم آخر', 'grade' => 7])->assertForbidden();
        $this->post('/account/students', ['name' => 'طالب جديد', 'grade' => 4])->assertForbidden();
        $this->delete('/account/students/'.$kid->id, ['confirm' => 1])->assertForbidden();
        $this->assertSame([1, 'سارة', 4], [Student::count(), $kid->fresh()->name, (int) $kid->fresh()->grade]);

        $this->getJson('/api/session')->assertOk()->assertJsonPath('authenticated', true)->assertJsonPath('students.0.name', 'سارة');
        $this->putJson("/api/students/{$kid->id}/progress", ['items' => ['bustan_g4_math_v1' => ['value' => '{"xp":5}', 'updated' => now()->getTimestampMs()]]])->assertOk()->assertJsonPath('rejected', []);
        $this->getJson("/api/students/{$kid->id}/progress")->assertOk()->assertJsonPath('items.bustan_g4_math_v1.value', '{"xp":5}');
        $this->post('/account/logout')->assertRedirect('/account/login');
        $this->assertGuest();
    }

    public function test_mobile_only_family_gets_a_new_password_through_whatsapp(): void
    {
        \App\Models\Setting::put(['whatsapp_number' => '970599000111']);
        $this->get('/account/forgot-password')->assertOk()->assertSee('سجّلت برقم الجوال؟')->assertSee('https://wa.me/970599000111?text=', false);
        // The same answer whether or not the number is registered.
        $known = $this->user('parent', ['email' => 'm0599123456@'.User::PHONE_EMAIL_DOMAIN, 'phone' => '0599123456', 'password' => Hash::make('old-password')]);
        foreach (['0599123456', '0599999999'] as $phone) {
            $this->from('/account/forgot-password')->post('/account/forgot-password', ['email' => $phone])
                ->assertRedirect('/account/forgot-password')->assertSessionHasErrors(['email' => 'الرابط يُرسل إلى البريد الإلكتروني فقط. إن سجّلت برقم الجوال فاستعد كلمة المرور عبر واتساب من الزر في الأسفل.']);
        }

        $admin = $this->user('admin');
        $this->actingAs($admin)->get('/admin/manage/users?q='.urlencode('+970 599 123 456'))->assertOk()->assertSee("/admin/manage/users/{$known->id}", false);
        $page = "/admin/manage/users/{$known->id}";
        $this->get($page)->assertOk()->assertSee('0599123456')->assertSee('جهّز رابطًا لواتساب')->assertDontSee('إرسال رابط إعادة التعيين بالبريد');
        $this->from($page)->post("$page/password", ['mode' => 'link'])->assertRedirect($page)->assertSessionHasErrors('email');
        $this->from($page)->post("$page/password", ['mode' => 'whatsapp'])->assertRedirect($page);
        $message = session('reset_message');
        $this->get($page)->assertOk()->assertSee('reset-password/', false);
        $this->assertMatchesRegularExpression('#https?://\S+/account/reset-password/\S+$#', $message);
        $this->assertTrue(ActivityLog::where('action', 'user.password')->where('details', 'رابط لواتساب')->exists());

        // The family opens the link on its own phone.
        Auth::forgetGuards();
        $this->flushSession();
        $url = substr($message, strpos($message, 'http'));
        $this->get($url)->assertOk()->assertDontSee('انتهت صلاحية هذا الرابط')->assertDontSee('>البريد الإلكتروني<', false);
        parse_str((string) parse_url($url, PHP_URL_QUERY), $query);
        $form = ['token' => basename((string) parse_url($url, PHP_URL_PATH)), 'email' => $query['email'], 'password' => 'a-new-password', 'password_confirmation' => 'a-new-password'];
        $this->post('/account/reset-password', $form)->assertRedirect('/account/login');
        $this->post('/account/reset-password', $form)->assertSessionHasErrors('email'); // one use only
        $this->post('/account/login', ['email' => '0599 123 456', 'password' => 'a-new-password'])->assertRedirect('/account');
        $this->assertAuthenticatedAs($known);
    }

    public function test_whatsapp_link_is_refused_without_a_mobile_number_and_an_email_account_keeps_the_email_link(): void
    {
        $u = $this->user('parent');
        $page = "/admin/manage/users/{$u->id}";
        $this->actingAs($this->user('admin'))->get($page)->assertOk()->assertSee('إرسال رابط إعادة التعيين بالبريد')->assertDontSee('جهّز رابطًا لواتساب');
        $this->post("$page/password", ['mode' => 'whatsapp'])->assertStatus(422);
    }
}
