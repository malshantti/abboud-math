<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use App\Support\Village;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** «قريتي» phase 1: grade 3 math builds the village, behind the village_enabled switch. Nothing changes for anyone while it is off. */
class VillageTest extends TestCase
{
    use RefreshDatabase;

    private function student(array $user = []): Student
    {
        $u = User::factory()->create(['trial_ends_at' => now()->addDays(3)] + $user);
        $this->actingAs($u);

        return $u->students()->create(['name' => 'ليان', 'grade' => 3]);
    }

    private function sendItems(Student $s, array $items): \Illuminate\Testing\TestResponse
    {
        return $this->putJson("/api/students/{$s->id}/progress", ['items' => array_map(fn ($v) => ['value' => $v, 'updated' => 1000 + random_int(1, 999)], $items)])->assertOk();
    }

    private function ledger(array $ops, int $seen = 0): string
    {
        return json_encode(['version' => 1, 'ops' => $ops, 'seen' => ['earned' => $seen]]);
    }

    public function test_village_php_counts_exactly_like_village_js(): void
    {
        $fx = json_decode(file_get_contents(base_path('../tests/fixtures/village-cases.json')), true);
        $this->assertGreaterThanOrEqual(14, count($fx['cases']));
        foreach ($fx['cases'] as $c) {
            $p = Village::progress($c['progress'], $c['grade'], $c['log']);
            $a = Village::apply(Village::normalize($c['ledger']), $p);
            $this->assertSame($c['expect'], ['earned' => $p['earned'], 'practice' => $p['practice'], 'mastered' => $p['mastered'], 'market' => $p['market'],
                'spent' => $a['spent'], 'balance' => $a['balance'], 'levels' => $a['levels'], 'accepted' => $a['accepted']], $c['name']);
        }
        foreach ($fx['reports'] as $r) {
            $this->assertSame($r['expect'], Village::report($r['log'], $r['now'], $r['grade']), 'report: '.$r['name']);
        }
        $this->assertSame(json_decode(file_get_contents(base_path('../qaryati/village-rules.json')), true), Village::rules(), 'one rules file');
    }

    public function test_while_off_the_key_is_refused_and_the_page_has_nothing(): void
    {
        $s = $this->student();
        $this->assertSame('0', Setting::get('village_enabled'));
        $r = $this->sendItems($s, [Village::KEY => $this->ledger([])]);
        $this->assertSame([Village::KEY], $r->json('rejected'));
        $this->assertNull($s->progress()->where('key', Village::KEY)->first());
        $this->assertSame(['enabled' => false], $this->getJson("/api/students/{$s->id}/village")->assertOk()->json());
        $this->assertFalse($this->getJson('/api/session')->json('access.village'));
    }

    public function test_when_on_the_ledger_syncs_merges_and_the_server_counts_the_stone(): void
    {
        Setting::put(['village_enabled' => '1']);
        $s = $this->student();
        $this->assertTrue($this->getJson('/api/session')->json('access.village'));
        $units = Village::grade(3)['units'];
        $done = array_fill_keys($units[0]['lessons'], 90);
        $this->sendItems($s, ['bustan_g3_math_v1' => json_encode(['done' => $done])]);

        // the tablet builds the taboon; the phone, offline, built it too and then levelled it up
        $this->sendItems($s, [Village::KEY => $this->ledger([['id' => 'tab-1', 't' => 20, 'kind' => 'build', 'b' => 'taboon', 'lv' => 1]], 120)]);
        $r = $this->sendItems($s, [Village::KEY => $this->ledger([['id' => 'pho-1', 't' => 10, 'kind' => 'build', 'b' => 'taboon', 'lv' => 1], ['id' => 'pho-2', 't' => 30, 'kind' => 'build', 'b' => 'taboon', 'lv' => 2]], 90)]);
        $this->assertSame([], $r->json('rejected'));
        $m = json_decode($r->json('items.'.Village::KEY.'.value'), true);
        $this->assertSame(['pho-1', 'tab-1', 'pho-2'], array_column($m['ops'], 'id'), 'both devices\' builds are kept, in time order');
        $this->assertSame(120, $m['seen']['earned']);

        $v = $this->getJson("/api/students/{$s->id}/village")->assertOk()->json();
        $this->assertTrue($v['enabled']);
        $this->assertSame(count($done) * 30, $v['earned']);
        $this->assertSame(3, $v['grade']);
        $this->assertSame(90, $v['spent'], 'the same level built twice is paid once');
        $this->assertSame(2, $v['levels']['taboon']);
        $this->assertSame(['ops' => 3, 'accepted' => 2], ['ops' => $v['ops'], 'accepted' => $v['accepted']]);

        // a forged op (unopened building, more stone than earned) changes nothing
        $this->sendItems($s, [Village::KEY => $this->ledger([['id' => 'fake-1', 't' => 40, 'kind' => 'build', 'b' => 'school', 'lv' => 1], ['id' => 'fake-2', 't' => 41, 'kind' => 'build', 'b' => 'taboon', 'lv' => 3]])]);
        $v2 = $this->getJson("/api/students/{$s->id}/village")->json();
        $this->assertSame([90, 2, 0], [$v2['spent'], $v2['levels']['taboon'], $v2['levels']['school']]);

        // another family's student is not visible
        $other = User::factory()->create()->students()->create(['name' => 'س', 'grade' => 3]);
        $this->getJson("/api/students/{$other->id}/village")->assertNotFound(); // own(): someone else's student does not exist for this family
    }

    public function test_the_trial_list_limits_who_sees_it_and_staff_always_do(): void
    {
        Setting::put(['village_enabled' => '1', 'village_accounts' => "tester@example.com\n"]);
        $this->assertFalse(Village::on(User::factory()->create(['email' => 'someone@example.com'])));
        $this->assertTrue(Village::on(User::factory()->create(['email' => 'Tester@Example.com'])));
        Setting::put(['village_enabled' => '0']);
        $this->assertTrue(Village::on(User::factory()->create(['role' => 'admin'])), 'staff can check it while it is off');
        $this->assertFalse(Village::on(User::factory()->create(['email' => 'tester2@example.com'])));
    }

    public function test_the_admin_settings_center_has_the_switch_and_the_list(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->get('/admin/manage/settings?tab=learning')->assertOk()->assertSee('village_enabled', false)->assertSee('village_accounts', false);
        $this->actingAs($admin)->put('/admin/manage/settings', ['village_enabled' => '1', 'village_accounts' => " A@x.com\na@x.com\n\nb@y.com "])->assertRedirect();
        $this->assertSame('1', Setting::get('village_enabled'));
        $this->assertSame("a@x.com\nb@y.com", Setting::get('village_accounts'));
    }

    private function answers(int $grade, int $unit, string $sk, int $count, int $from = 1_767_225_600_000, string $p = 'q'): string
    {
        $q = [];
        for ($i = 0; $i < $count; $i++) {
            $q[] = ['id' => $p.'-'.str_pad((string) $i, 4, '0', STR_PAD_LEFT), 't' => $from + $i * 1000, 'g' => $grade, 'u' => $unit, 'sk' => $sk, 'n' => 0, 'ms' => 20000];
        }

        return json_encode(['version' => 1, 'q' => $q]);
    }

    private function gameSignup(array $over = []): \Illuminate\Testing\TestResponse
    {
        return $this->post('/account/register', $over + ['plan' => 'game', 'name' => 'أم سامي', 'phone' => '0599123456', 'password' => 'secret12',
            'child_name' => 'سامي', 'grade' => '4', 'village_consent' => '1']);
    }

    public function test_game_only_sign_up_is_free_has_no_trial_and_opens_only_the_village(): void
    {
        Setting::put(['gating_enabled' => '1', 'payments_enabled' => '1', 'registration_open' => '1']);
        $this->get('/account/register?plan=game')->assertOk()->assertDontSee('village_consent', false);
        $this->gameSignup()->assertForbidden(); // the switch is off

        Setting::put(['village_free_enabled' => '1']);
        $this->get('/account/register?plan=game')->assertOk()->assertSee('village_consent', false)->assertSee('قريتي مجانًا');
        $this->gameSignup(['grade' => '6', 'phone' => '0599000001'])->assertSessionHasErrors('grade');
        $this->gameSignup(['village_consent' => null, 'phone' => '0599000002'])->assertSessionHasErrors('village_consent');
        $r = $this->gameSignup();
        $r->assertRedirect();
        $this->assertStringContainsString('next=qaryati/', $r->headers->get('Location'));
        $u = User::where('phone', '0599123456')->firstOrFail();
        $this->assertTrue($u->game_only);
        $this->assertNull($u->trial_ends_at, 'no trial is used up at sign-up');
        $this->assertSame(4, $u->students()->first()->grade);

        $session = $this->getJson('/api/session')->json('access');
        $this->assertSame(['allowed' => false, 'kind' => 'game', 'village' => true], ['allowed' => $session['allowed'], 'kind' => $session['kind'], 'village' => $session['village']]);
        $this->get('/account')->assertOk()->assertSee('ابدأوا تجربة بستان المجانية');

        // the game's answers sync; the server counts the practice stone from them
        $s = $u->students()->first();
        $this->sendItems($s, [Village::LOG => $this->answers(4, 0, 'g4_big', 7)]);
        $v = $this->getJson("/api/students/{$s->id}/village")->assertOk()->json();
        $this->assertSame([4, 70, 70], [$v['grade'], $v['earned'], $v['practice']]);
        $rep = $this->getJson("/api/students/{$s->id}/village/report")->assertOk()->json();
        $this->assertSame([true, 4, 7, 'g4_big'], [$rep['enabled'], $rep['grade'], $rep['total'], $rep['skills'][0]['sk']]);

        // one tap starts the normal trial, once
        $this->post('/account/qaryati/trial')->assertRedirect();
        $u->refresh();
        $this->assertNotNull($u->trial_ends_at);
        $this->assertSame('trial', $this->getJson('/api/session')->json('access.kind'));
        $ends = $u->trial_ends_at->toIso8601String();
        $this->post('/account/qaryati/trial')->assertRedirect();
        $this->assertSame($ends, $u->fresh()->trial_ends_at->toIso8601String(), 'a second tap changes nothing');
        $this->assertTrue($this->getJson('/api/session')->json('access.village'), 'the village stays during the trial');
    }

    public function test_a_used_trial_is_not_given_again_through_the_game(): void
    {
        Setting::put(['gating_enabled' => '1', 'payments_enabled' => '1', 'registration_open' => '1', 'village_free_enabled' => '1']);
        \Illuminate\Support\Facades\DB::table('trial_claims')->insert(['email_hash' => \App\Support\Access::normalizedEmailHash('m0599123456@'.User::PHONE_EMAIL_DOMAIN), 'created_at' => now()]);
        $this->gameSignup()->assertRedirect();
        $this->post('/account/qaryati/trial')->assertRedirect(route('account.subscribe'));
        $this->assertNull(User::where('phone', '0599123456')->first()->trial_ends_at);
    }

    public function test_the_log_merges_by_union_and_is_refused_while_the_village_is_off(): void
    {
        $s = $this->student();
        $this->assertSame([Village::LOG], $this->sendItems($s, [Village::LOG => $this->answers(3, 0, 'g3_pv4', 2)])->json('rejected'));
        Setting::put(['village_enabled' => '1']);
        $this->sendItems($s, [Village::LOG => $this->answers(3, 0, 'g3_pv4', 3, p: 'tab')]);
        $r = $this->sendItems($s, [Village::LOG => $this->answers(3, 1, 'g3_addsub4', 2, 1_767_225_700_000, 'pho')]);
        $m = json_decode($r->json('items.'.Village::LOG.'.value'), true);
        $this->assertSame(['tab-0000', 'tab-0001', 'tab-0002', 'pho-0000', 'pho-0001'], array_column($m['q'], 'id'));
        $this->assertSame(50, $this->getJson("/api/students/{$s->id}/village")->json('practice'));
    }

    public function test_game_only_accounts_lose_the_village_when_the_free_switch_goes_off(): void
    {
        $u = User::factory()->create(['game_only' => true]);
        Setting::put(['village_free_enabled' => '1']);
        $this->assertTrue(Village::on($u));
        Setting::put(['village_free_enabled' => '0']);
        $this->assertFalse(Village::on($u));
    }
}
