<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Access;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GradeSubscriptionTest extends TestCase
{
    use RefreshDatabase;

    public function test_empty_grade_prices_seed_from_subject_sums_without_writing_prices(): void
    {
        $this->assertSame('', Setting::get('grade_prices'));
        $this->assertNotSame('', Setting::get('prices'));
        $plans = Setting::gradePlans();
        $this->assertSame(60, $plans['g1-all']['price']);
        $this->assertSame(60, $plans['g2-all']['price']);
        $this->assertSame(60, $plans['g3-all']['price']);
        $this->assertSame(32, $plans['g4-all']['price']);
        $this->assertSame(32, $plans['g5-all']['price']);
        $this->assertSame(80, $plans['g6-all']['price']);
        $this->assertSame(40, $plans['g7-all']['price']);
        $this->assertSame(80, $plans['g8-all']['price']);
        $this->assertSame(30, $plans['g6-all']['days']);
        $this->assertSame(['الرياضيات', 'العربية', 'الإنجليزية', 'العلوم'], $plans['g6-all']['subjects']);
    }

    public function test_grade_pack_unlocks_every_subject_and_covers_siblings(): void
    {
        $u = User::factory()->create(['trial_ends_at' => now()->subDay()]);
        $a = $u->students()->create(['name' => 'سامي', 'grade' => 6]);
        $u->students()->create(['name' => 'ليلى', 'grade' => 6]);
        $u->subscriptions()->save(new Subscription([
            'code' => 'P-1', 'plan' => 'g6-all', 'plan_name' => 'الصف السادس', 'price' => 80, 'currency' => 'شيكل',
            'days' => 30, 'scope' => 'grade', 'gateway' => 'manual', 'status' => 'active', 'student_id' => $a->id,
        ]))->forceFill(['starts_at' => now(), 'ends_at' => now()->addDays(30)])->save();

        foreach (['g6-math', 'g6-arabic', 'g6-english', 'g6-science'] as $code) {
            $this->assertTrue(Access::allows($u, $code), $code);
        }
        $this->assertFalse(Access::allows($u, 'g8-math'));
        $this->assertEqualsCanonicalizing(
            ['g6-math', 'g6-arabic', 'g6-english', 'g6-science'],
            Access::paidSubjects($u)
        );
        $this->assertContains('g6-math', Access::state($u)['subjects']);
    }

    public function test_legacy_subject_row_still_unlocks_only_that_subject(): void
    {
        $u = User::factory()->create(['trial_ends_at' => now()->subDay()]);
        $u->subscriptions()->save(new Subscription([
            'code' => 'P-2', 'plan' => 'g6-math', 'plan_name' => 'الرياضيات — الصف السادس', 'price' => 20, 'currency' => 'شيكل',
            'days' => 30, 'scope' => 'g6-math', 'gateway' => 'manual', 'status' => 'active',
        ]))->forceFill(['starts_at' => now(), 'ends_at' => now()->addDays(20)])->save();

        $this->assertTrue(Access::allows($u, 'g6-math'));
        $this->assertFalse(Access::allows($u, 'g6-arabic'));
        $this->assertSame(['g6-math'], Access::paidSubjects($u));
    }

    public function test_partial_subject_family_pays_full_grade_price_then_gets_the_rest(): void
    {
        $u = User::factory()->create(['trial_ends_at' => now()->subDay()]);
        $s = $u->students()->create(['name' => 'سامي', 'grade' => 6]);
        $legacy = $u->subscriptions()->save(new Subscription([
            'code' => 'P-3', 'plan' => 'g6-math', 'plan_name' => 'الرياضيات', 'price' => 20, 'currency' => 'شيكل',
            'days' => 30, 'scope' => 'g6-math', 'gateway' => 'manual', 'status' => 'active',
        ]));
        $legacy->forceFill(['starts_at' => now(), 'ends_at' => now()->addDays(10)])->save();

        $this->actingAs($u)->post('/account/subscribe', ['plan' => 'g6-all', 'student_id' => $s->id])->assertRedirect();
        $pack = $u->subscriptions()->where('plan', 'g6-all')->firstOrFail();
        $this->assertSame(80, $pack->price);
        $this->assertSame('pending', $pack->status);

        $pack->forceFill(['status' => 'active', 'starts_at' => now(), 'ends_at' => now()->addDays(30)])->save();
        foreach (['g6-math', 'g6-arabic', 'g6-english', 'g6-science'] as $code) {
            $this->assertTrue(Access::allows($u, $code));
        }
    }

    public function test_legacy_expiry_then_renew_as_grade_pack(): void
    {
        $u = User::factory()->create(['trial_ends_at' => now()->subDay()]);
        $s = $u->students()->create(['name' => 'سامي', 'grade' => 6]);
        $legacy = $u->subscriptions()->save(new Subscription([
            'code' => 'P-4', 'plan' => 'g6-math', 'plan_name' => 'الرياضيات', 'price' => 20, 'currency' => 'شيكل',
            'days' => 30, 'scope' => 'g6-math', 'gateway' => 'whatsapp', 'status' => 'active',
        ]));
        $legacy->forceFill(['starts_at' => now()->subDays(40), 'ends_at' => now()->subDay()])->save();
        $this->assertFalse(Access::allows($u, 'g6-math'));

        $this->actingAs($u)->post('/account/subscribe', ['plan' => 'g6-all', 'student_id' => $s->id]);
        $pack = $u->subscriptions()->where('plan', 'g6-all')->firstOrFail();
        $this->assertSame('pending', $pack->status);
        $this->assertSame(80, $pack->price);
    }

    public function test_writing_grade_prices_leaves_legacy_prices_and_payments_switch_alone(): void
    {
        Setting::put(['payments_enabled' => '0']);
        $this->assertFalse(Setting::paymentsOn());
        $before = Setting::get('prices');
        Setting::put(['grade_prices' => "6|99|30|1\n7|50|30|1"]);
        $this->assertSame($before, Setting::get('prices'));
        $this->assertFalse(Setting::paymentsOn());
        $this->assertSame('0', Setting::get('payments_enabled'));
        $this->assertSame(99, Setting::gradePlans()['g6-all']['price']);
        $this->assertSame(60, Setting::gradePlans()['g1-all']['price']);
    }

    public function test_checkout_writes_one_grade_row_not_four_subjects(): void
    {
        $u = User::factory()->create(['trial_ends_at' => now()->subDay()]);
        $s = $u->students()->create(['name' => 'سامي', 'grade' => 1]);
        $this->actingAs($u)->post('/account/subscribe', ['plan' => 'g1-all', 'student_id' => $s->id])->assertRedirect();
        $this->assertSame(1, $u->subscriptions()->count());
        $sub = $u->subscriptions()->first();
        $this->assertSame(['g1-all', 'grade', 60, 30], [$sub->plan, $sub->scope, $sub->price, $sub->days]);
    }
}
