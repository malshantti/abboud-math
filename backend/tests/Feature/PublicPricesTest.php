<?php

namespace Tests\Feature;

use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicPricesTest extends TestCase
{
    use RefreshDatabase;

    public function test_defaults_per_group(): void
    {
        $r = $this->getJson('/api/public/prices')->assertOk();
        $this->assertStringContainsString('max-age=60', $r->headers->get('Cache-Control'));
        $r->assertJsonPath('groups.0.title', 'الصفوف الأول، الثاني والثالث')
            ->assertJsonPath('groups.0.min', 60)->assertJsonPath('groups.0.max', 60)->assertJsonPath('groups.0.from', false)
            ->assertJsonPath('groups.1.title', 'الصفوف الرابع، الخامس، السادس، السابع والثامن')
            ->assertJsonPath('groups.1.min', 32)->assertJsonPath('groups.1.max', 80)->assertJsonPath('groups.1.from', true)
            ->assertJsonPath('groups.0.days', 30)
            ->assertJsonPath('plans.g1-all.price', 60)
            ->assertJsonPath('plans.g6-all.price', 80)
            ->assertJsonPath('trial_days', 3);
    }

    public function test_db_price_change_is_reflected_with_from_minimum(): void
    {
        $lines = str_replace('g6-math|20|30', 'g6-math|12|30', Setting::DEFAULTS['prices']);
        Setting::put(['prices' => $lines, 'trial_days' => 5]);
        $this->getJson('/api/public/prices')->assertOk()
            ->assertJsonPath('groups.1.min', 32)->assertJsonPath('groups.1.max', 80)
            ->assertJsonPath('groups.1.from', true)->assertJsonPath('trial_days', 5)
            ->assertJsonPath('plans.g6-all.price', 72);
        // Saving a grade pack price does not delete the subject prices key.
        $before = Setting::get('prices');
        Setting::put(['grade_prices' => "6|90|30|1"]);
        $this->assertSame($before, Setting::get('prices'));
        $this->getJson('/api/public/prices')->assertOk()->assertJsonPath('plans.g6-all.price', 90);
    }
}
