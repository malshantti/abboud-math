<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\KafalaAdminController;
use App\Models\KafalaPledge;
use App\Models\Setting;
use App\Models\Student;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Kafala;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class KafalaTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role): User
    {
        $u = User::factory()->create();
        $u->setRole($role);
        $u->save();

        return $u;
    }

    /** A valid form token issued 10 seconds ago (the form refuses instant submissions). */
    private function form(array $over = []): array
    {
        return array_merge([
            'type' => 'student', 'tier' => 'seed', 'display_name' => 'أم خالد', 'country' => 'JO', 'contact_phone' => '+962 79 000 0000',
            'dedication_type' => 'memory', 'dedication_name' => 'جدّي أبو محمد', 'message' => 'لكل طفل حقّ في التعلّم 🌿', 'consent_public' => '1',
            'website' => '', 'ft' => Kafala::formToken(time() - 10),
        ], $over);
    }

    private function pledge(array $over = []): KafalaPledge
    {
        return KafalaPledge::create(array_merge([
            'code' => Kafala::newCode(), 'type' => 'student', 'tier' => 'seed', 'amount' => 15, 'currency' => 'دولار', 'seats' => 1,
            'display_name' => 'سارة', 'country' => 'PS', 'contact_phone' => '970599111222', 'contact_email' => 'sara@example.com',
            'message' => 'تعلّموا وافرحوا', 'consent_public' => true, 'status' => 'pending', 'message_status' => 'pending',
        ], $over));
    }

    /** A child (grade 6 by default) under a fresh parent account. */
    private function student(array $over = []): Student
    {
        return $this->user('parent')->students()->create(array_merge(['name' => 'سامي', 'grade' => 6], $over));
    }

    /** An active grade-pack subscription for the parent's account (the same shape GradeSubscriptionTest builds). */
    private function activeGradePack(User $user, int $grade = 6, ?int $studentId = null): Subscription
    {
        $pack = Setting::gradePlans()[Setting::gradePlanCode($grade)];
        $sub = $user->subscriptions()->save(new Subscription([
            'code' => 'P-'.strtoupper(Str::random(4)), 'plan' => $pack['code'], 'plan_name' => $pack['name'], 'price' => 80,
            'currency' => 'شيكل', 'days' => 30, 'scope' => 'grade', 'gateway' => 'manual', 'status' => 'active', 'student_id' => $studentId,
        ]));
        $sub->forceFill(['starts_at' => now(), 'ends_at' => now()->addDays(30)])->save();

        return $sub;
    }

    public function test_form_creates_a_pending_pledge_with_a_reference_code_and_no_account(): void
    {
        $r = $this->postJson('/api/kafala', $this->form())->assertCreated();
        $r->assertJsonPath('amount', 15)->assertJsonPath('currency', 'دولار')->assertJsonPath('tier.name', 'بذرة');
        $this->assertMatchesRegularExpression('/^K-[2-9A-HJKMNP-Z]{4}$/', $r->json('code'));
        $this->assertStringContainsString($r->json('code'), $r->json('wa_text'));
        $this->assertStringContainsString('المبلغ: 15 دولار', $r->json('wa_text'));
        $p = KafalaPledge::firstOrFail();
        $this->assertSame('pending', $p->status);
        $this->assertSame('pending', $p->message_status);
        $this->assertSame(1, $p->seats);
        $this->assertSame('+962790000000', $p->contact_phone);
        $this->assertSame(0, User::count());
        // Platform support with a free amount: no seats.
        $this->postJson('/api/kafala', $this->form(['type' => 'platform', 'tier' => null, 'amount' => '٢٥٠', 'contact_phone' => null, 'contact_email' => 'Donor@Example.com']))
            ->assertCreated()->assertJsonPath('amount', 250)->assertJsonPath('currency', 'دولار');
        // Kafala stays in dollars whatever the site's subscription currency is.
        $this->assertSame('شيكل', \App\Models\Setting::get('currency'));
        $this->assertSame(['seed' => 15, 'sapling' => 45, 'olive' => 150, 'grove' => 450], array_map(fn ($t) => $t['price'], Kafala::tiers()));
        $this->assertSame(['دولار'], array_values(array_unique(array_column(Kafala::tiers(), 'currency'))));
        $this->assertSame('دولار', $this->getJson('/api/public/kafala')->json('currency'));
        $this->assertSame(0, KafalaPledge::where('type', 'platform')->first()->seats);
        $this->assertSame('donor@example.com', KafalaPledge::where('type', 'platform')->first()->contact_email);
    }

    public function test_form_requires_a_contact_and_refuses_bots(): void
    {
        $this->postJson('/api/kafala', $this->form(['contact_phone' => null]))->assertStatus(422)->assertJsonValidationErrors('contact_phone');
        $this->postJson('/api/kafala', $this->form(['website' => 'http://spam.example']))->assertStatus(422);
        $this->postJson('/api/kafala', $this->form(['ft' => Kafala::formToken()]))->assertStatus(422)->assertJsonPath('message', 'تمهّل قليلًا، ثم أعد الإرسال.');
        $this->postJson('/api/kafala', $this->form(['ft' => time().'.deadbeefdeadbeefdeadbeef']))->assertStatus(422);
        $this->postJson('/api/kafala', $this->form(['tier' => 'nope']))->assertStatus(422);
        $this->assertSame(0, KafalaPledge::count());
    }

    public function test_form_is_rate_limited(): void
    {
        for ($i = 0; $i < 6; $i++) {
            $this->postJson('/api/kafala', $this->form())->assertCreated();
        }
        $this->postJson('/api/kafala', $this->form())->assertStatus(429);
    }

    public function test_messages_are_cleaned_of_links_phones_and_emails_and_cut(): void
    {
        $dirty = 'ادعموا الأطفال https://evil.example/x و www.spam.com و bit.ly/abc راسلوني 0599 123 456 أو +970-59-1234567 أو ٠٥٩٩١٢٣٤٥٦ أو me@mail.com و @handle123 شكرًا';
        $clean = Kafala::clean($dirty);
        foreach (['http', 'evil', 'www', 'spam.com', 'bit.ly', '0599', '1234567', '٠٥٩٩', '@', 'mail.com', 'handle123'] as $bad) {
            $this->assertStringNotContainsString($bad, $clean, $bad);
        }
        $this->assertStringContainsString('ادعموا الأطفال', $clean);
        $this->assertStringContainsString('شكرًا', $clean);
        $this->assertLessThanOrEqual(280, mb_strlen(Kafala::clean(str_repeat('زيتون ', 100))));
        $this->assertSame('عام 2026 سعيد', Kafala::clean('عام 2026 سعيد')); // short numbers stay

        // Applied on submit, to the message and the public names.
        $this->postJson('/api/kafala', $this->form(['message' => 'تواصلوا 0599123456 https://x.co', 'display_name' => 'أحمد www.a.com']))->assertCreated();
        $p = KafalaPledge::firstOrFail();
        $this->assertSame('تواصلوا', $p->message);
        $this->assertSame('أحمد', $p->display_name);
        $this->postJson('/api/kafala', $this->form(['message' => str_repeat('أ', 281)]))->assertStatus(422);
    }

    public function test_public_api_never_exposes_contacts_or_unapproved_messages(): void
    {
        $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'message' => 'رسالة لم تُراجع', 'message_status' => 'pending']);
        $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'message' => 'رسالة معتمدة', 'message_status' => 'approved', 'display_name' => 'ليلى']);
        $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'message' => 'بدون موافقة', 'message_status' => 'approved', 'consent_public' => false, 'display_name' => 'مخفي']);
        $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'message' => 'رسالة مخفية', 'message_status' => 'hidden']);
        $this->pledge(['status' => 'pending', 'display_name' => 'معلّق']);
        $this->pledge(['status' => 'rejected', 'display_name' => 'مرفوض']);

        $r = $this->getJson('/api/public/kafala')->assertOk();
        $this->assertStringContainsString('max-age=60', $r->headers->get('Cache-Control'));
        $body = $r->getContent();
        foreach (['970599111222', 'sara@example.com', 'contact', 'cert_token', 'رسالة لم تُراجع', 'بدون موافقة', 'رسالة مخفية', 'مخفي', 'معلّق', 'مرفوض', '"code"'] as $bad) {
            $this->assertStringNotContainsString($bad, $body, $bad);
        }
        $this->assertStringContainsString('رسالة معتمدة', $body);
        $this->assertSame(4, $r->json('total'));
        $this->assertSame(['trees' => 4, 'children' => 4, 'children_active' => 4], $r->json('counts'));
        $msgs = collect($r->json('trees'))->pluck('msg')->filter()->values()->all();
        $this->assertSame(['رسالة معتمدة'], $msgs);
        $this->assertContains('فاعل خير', collect($r->json('trees'))->pluck('name')->all()); // no consent → «فاعل خير»
        $this->assertNotEmpty($r->json('form_token'));
        $this->assertCount(4, $r->json('tiers'));
    }

    public function test_confirming_increments_the_public_counters_and_issues_a_certificate(): void
    {
        $this->assertSame(['trees' => 0, 'children' => 0, 'children_active' => 0], $this->getJson('/api/public/kafala')->json('counts'));
        $p = $this->pledge(['tier' => 'sapling', 'seats' => 3, 'amount' => 180, 'message_status' => 'pending']);
        $admin = $this->user('admin');
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/confirm')->assertRedirect();
        $p->refresh();
        $this->assertSame('confirmed', $p->status);
        $this->assertNotNull($p->confirmed_at);
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9]{32}$/', $p->cert_token);
        $this->assertSame(['trees' => 1, 'children' => 3, 'children_active' => 3], $this->getJson('/api/public/kafala')->json('counts')); // cache bumped
        $this->assertDatabaseHas('activity_logs', ['action' => 'kafala.confirm', 'subject' => $p->code]);

        $c = $this->getJson('/api/public/kafala/certificate/'.$p->cert_token)->assertOk();
        $c->assertJsonPath('code', $p->code)->assertJsonPath('name', 'سارة')->assertJsonMissingPath('contact_phone');
        $this->assertStringNotContainsString('970599111222', $c->getContent());

        // Message approval shows it on the wall; a second confirm changes nothing.
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/message', ['action' => 'approve', 'message' => 'تعلّموا https://x.com وافرحوا'])->assertRedirect();
        $this->assertSame('تعلّموا وافرحوا', $p->fresh()->message);
        $this->assertSame('تعلّموا وافرحوا', $this->getJson('/api/public/kafala')->json('trees.0.msg'));
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/message', ['action' => 'hide'])->assertRedirect();
        $this->assertNull($this->getJson('/api/public/kafala')->json('trees.0.msg'));
        // Reject keeps the row (never deleted) and removes the tree.
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/reject')->assertRedirect();
        $this->assertSame('rejected', $p->fresh()->status);
        $this->assertSame(0, $this->getJson('/api/public/kafala')->json('counts.trees'));
        $this->getJson('/api/public/kafala/certificate/'.$p->cert_token)->assertNotFound();
    }

    public function test_certificate_exists_only_for_confirmed_pledges(): void
    {
        $p = $this->pledge();
        $p->forceFill(['cert_token' => str_repeat('a', 32)])->save();
        $this->getJson('/api/public/kafala/certificate/'.str_repeat('a', 32))->assertNotFound();
        $this->getJson('/api/public/kafala/certificate/'.str_repeat('b', 32))->assertNotFound();
    }

    public function test_only_admins_can_confirm_or_see_pledges(): void
    {
        $p = $this->pledge();
        $this->post('/admin/manage/kafala/'.$p->id.'/confirm')->assertRedirect(); // guest → login
        $this->assertSame('pending', $p->fresh()->status);
        $this->actingAs($this->user('parent'))->post('/admin/manage/kafala/'.$p->id.'/confirm');
        $this->assertSame('pending', $p->fresh()->status);
        $this->actingAs($this->user('reviewer'))->post('/admin/manage/kafala/'.$p->id.'/confirm')->assertForbidden();
        $this->assertSame('pending', $p->fresh()->status);
        $this->actingAs($this->user('reviewer'))->get('/admin/manage/kafala')->assertRedirect(route('review.home'));
        $this->actingAs($this->user('reviewer'))->get('/admin/manage/kafala/export')->assertRedirect(route('review.home'));

        $admin = $this->user('admin');
        $this->actingAs($admin)->get('/admin/manage/kafala')->assertOk()->assertSee($p->code)->assertSee('970599111222')->assertSee('الكفالات');
        $csv = $this->actingAs($admin)->get('/admin/manage/kafala/export')->assertOk()->streamedContent();
        $this->assertStringContainsString($p->code, $csv);
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/confirm')->assertRedirect();
        $this->assertSame('confirmed', $p->fresh()->status);
    }

    public function test_settings_drive_tiers_and_can_be_saved_from_the_settings_center(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin)->get('/admin/manage/settings?tab=kafala')->assertOk()->assertSee('بستان الكفلاء')->assertSee('kafala_tiers', false);
        $this->actingAs($admin)->put('/admin/manage/settings', [
            'kafala_tiers' => "seed|بذرة|70|شيكل|1|شهر لطفل\nbad line", 'kafala_breakdown' => "المحتوى|70\nالتشغيل|30", 'kafala_payment_methods' => 'محفظة|رقم المحفظة 0599|https://pay.example/x',
            'kafala_faq' => 'سؤال؟|جواب.', 'kafala_whatsapp' => '970 599 000 000',
        ])->assertRedirect();
        $this->assertSame([['key' => 'seed', 'name' => 'بذرة', 'price' => 70, 'currency' => 'شيكل', 'seats' => 1, 'desc' => 'شهر لطفل']], array_values(Kafala::tiers()));
        $this->assertSame('970599000000', Kafala::whatsapp());
        $this->assertCount(2, Kafala::breakdown());
        $this->assertSame('https://pay.example/x', Kafala::paymentMethods()[0]['link']);
        $this->assertSame('1', Setting::get('kafala_enabled')); // partial payload keeps the switch

        Setting::put(['kafala_enabled' => '0']);
        $this->postJson('/api/kafala', $this->form())->assertForbidden();
        $this->assertFalse($this->getJson('/api/public/kafala')->json('enabled'));
    }

    public function test_kafala_funnel_events_are_accepted_from_the_page(): void
    {
        foreach (['kafala_view', 'kafala_tier_click', 'kafala_submit', 'kafala_wa', 'kafala_certificate_share'] as $e) {
            $this->withHeader('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26 Mobile/15E148 Safari/604.1')->call('POST', '/api/t', [], [], [], ['CONTENT_TYPE' => 'text/plain'], json_encode(['e' => $e, 'v' => 'vkafala12345', 'p' => 'kafala', 'm' => ['tier' => 'seed']]))->assertNoContent();
        }
        $rows = DB::table('funnel_events')->where('visitor_id', 'vkafala12345')->orderBy('id')->get();
        $this->assertSame(['kafala_view', 'kafala_tier_click', 'kafala_submit', 'kafala_wa', 'kafala_certificate_share'], $rows->pluck('event')->all());
        $this->assertSame(['kafala'], $rows->pluck('page')->unique()->values()->all());
        foreach (['kafala_view', 'kafala_tier_click', 'kafala_submit', 'kafala_wa', 'kafala_certificate_share'] as $e) {
            $this->assertArrayHasKey($e, \App\Support\Funnel::LABELS);
        }
    }

    public function test_allocating_links_pledge_to_student_and_subscription(): void
    {
        $p = $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'tier' => 'olive', 'seats' => 10, 'amount' => 150]);
        $student = $this->student();
        $admin = $this->user('admin');

        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/allocate', ['student_id' => $student->id])->assertRedirect();

        $p->refresh();
        $this->assertSame(1, $p->allocated_seats);
        $this->assertSame($student->id, $p->student_id);
        $this->assertSame($student->user_id, $p->user_id);
        $this->assertNotNull($p->subscription_id);
        $this->assertNotNull($p->allocated_at);
        $this->assertSame(9, $p->unallocatedSeats());

        $sub = Subscription::findOrFail($p->subscription_id);
        $this->assertSame('active', $sub->status);
        $this->assertSame('kafala', $sub->gateway);
        $this->assertSame(0, $sub->price);
        $this->assertSame('شيكل', $sub->currency);
        $this->assertSame('g6-all', $sub->plan);
        $this->assertSame(30, $sub->days);
        $this->assertSame('grade', $sub->scope);
        $this->assertSame($student->id, $sub->student_id);
        $this->assertSame($student->user_id, $sub->user_id);
        $this->assertSame('كفالة '.$p->code, $sub->note);
        $this->assertNotNull($sub->starts_at);
        $this->assertTrue($sub->ends_at->isFuture());
        $this->assertTrue($sub->ends_at->gt($sub->starts_at));
        $this->assertDatabaseHas('activity_logs', ['action' => 'kafala.allocate', 'subject' => $p->code]);

        // A second seat goes to a child of another family (one grade pack covers every
        // sibling in the same grade on the same account). The pledge link then points at
        // the LAST allocation only; the first subscription stays active.
        $firstSubId = $sub->id;
        $other = $this->student(['name' => 'ليلى']);
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/allocate', ['student_id' => $other->id])->assertRedirect();
        $p->refresh();
        $this->assertSame(2, $p->allocated_seats);
        $this->assertSame($other->id, $p->student_id);
        $this->assertNotSame($firstSubId, $p->subscription_id);
        $this->assertSame(2, Subscription::where('gateway', 'kafala')->count());
        $this->assertSame('active', Subscription::findOrFail($firstSubId)->status);
        $this->assertSame(2, DB::table('activity_logs')->where('action', 'kafala.allocate')->count());
    }

    public function test_allocating_beyond_seats_is_refused(): void
    {
        $p = $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'seats' => 1]);
        $first = $this->student();
        $second = $this->student(['name' => 'ليلى']);
        $admin = $this->user('admin');

        // Non-admins cannot allocate at all.
        $this->actingAs($this->user('reviewer'))->post('/admin/manage/kafala/'.$p->id.'/allocate', ['student_id' => $first->id])->assertForbidden();
        $this->assertSame(0, $p->fresh()->allocated_seats);

        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/allocate', ['student_id' => $first->id])->assertRedirect();
        $this->assertSame(1, $p->fresh()->allocated_seats);

        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/allocate', ['student_id' => $second->id])
            ->assertRedirect()->assertSessionHasErrors('student_id');
        $this->assertSame(1, $p->fresh()->allocated_seats);
        $this->assertSame(1, Subscription::where('gateway', 'kafala')->count());

        // Once a seat is allocated the pledge cannot be rejected: its subscription would stay active with no paid pledge behind it.
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/reject')->assertRedirect()->assertSessionHasErrors('kafala');
        $this->assertSame('confirmed', $p->fresh()->status);
    }

    public function test_allocate_refuses_unconfirmed_or_platform_pledges(): void
    {
        $student = $this->student();
        $admin = $this->user('admin');

        $pending = $this->pledge(['seats' => 3]);
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$pending->id.'/allocate', ['student_id' => $student->id])
            ->assertRedirect()->assertSessionHasErrors('student_id');
        $this->assertSame(0, $pending->fresh()->allocated_seats);

        $platform = $this->pledge(['type' => 'platform', 'tier' => null, 'seats' => 0, 'status' => 'confirmed', 'confirmed_at' => now()]);
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$platform->id.'/allocate', ['student_id' => $student->id])
            ->assertRedirect()->assertSessionHasErrors('student_id');
        $this->assertSame(0, Subscription::where('gateway', 'kafala')->count());
    }

    public function test_allocating_to_a_student_with_an_active_grade_subscription_is_refused(): void
    {
        $covered = $this->student(['name' => 'مغطى']);
        $this->activeGradePack($covered->user, 6, $covered->id);
        $free = $this->student(['name' => 'بلا اشتراك']);
        $p = $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'seats' => 3]);
        $admin = $this->user('admin');

        // The allocate form offers the uncovered child and hides the covered one. Checked before the
        // refused POST below, whose flashed error message names the covered child on the next page.
        $this->actingAs($admin)->get('/admin/manage/kafala?status=confirmed')->assertOk()
            ->assertSee('بلا اشتراك')->assertDontSee('مغطى');

        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/allocate', ['student_id' => $covered->id])
            ->assertRedirect()->assertSessionHasErrors('student_id');
        $this->assertSame(0, $p->fresh()->allocated_seats);
        $this->assertSame(0, Subscription::where('gateway', 'kafala')->count());
    }

    public function test_unallocated_seats_stat_counts_correctly(): void
    {
        $p1 = $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'seats' => 3]); // 3 free
        $p2 = $this->pledge(['status' => 'confirmed', 'confirmed_at' => now(), 'seats' => 3]);
        $p2->forceFill(['allocated_seats' => 1])->save(); // 2 free
        $this->pledge(['type' => 'platform', 'tier' => null, 'seats' => 0, 'status' => 'confirmed', 'confirmed_at' => now()]); // 0
        $this->pledge(['seats' => 5]); // pending: not counted

        $this->assertSame(5, KafalaAdminController::stats()['unallocated_seats']);

        $admin = $this->user('admin');
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p1->id.'/allocate', ['student_id' => $this->student()->id])->assertRedirect();
        $this->assertSame(2, $p1->fresh()->unallocatedSeats());
        $this->assertSame(4, KafalaAdminController::stats()['unallocated_seats']);
    }

    public function test_existing_pledges_keep_null_allocation_fields(): void
    {
        $p = $this->pledge()->fresh(); // DB defaults (allocated_seats = 0) are only visible after a reload
        $this->assertNull($p->student_id);
        $this->assertNull($p->user_id);
        $this->assertNull($p->subscription_id);
        $this->assertNull($p->allocated_at);
        $this->assertSame(0, $p->allocated_seats);
        $this->assertSame(1, $p->unallocatedSeats());

        // Confirming the payment still allocates nothing by itself.
        $admin = $this->user('admin');
        $this->actingAs($admin)->post('/admin/manage/kafala/'.$p->id.'/confirm')->assertRedirect();
        $p->refresh();
        $this->assertSame('confirmed', $p->status);
        $this->assertNull($p->student_id);
        $this->assertNull($p->subscription_id);
        $this->assertNull($p->allocated_at);
        $this->assertSame(0, $p->allocated_seats);
    }
}
