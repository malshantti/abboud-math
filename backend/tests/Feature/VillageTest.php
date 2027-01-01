<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use App\Support\Village;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** «قريتي»: grades 1-8, each subject builds its own buildings in its own resource, behind the village switches. Nothing changes for anyone while they are off. */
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
        $this->assertGreaterThanOrEqual(18, count($fx['cases']));
        foreach ($fx['cases'] as $c) {
            $p = Village::progress($c['progress'], $c['grade'], $c['log']);
            $a = Village::apply(Village::normalize($c['ledger']), $p);
            $groups = array_map(fn ($a) => array_map(fn ($u) => [$u['n'], $u['m']], $a), $p['subjects']);
            $this->assertSame($c['expect'], ['earned' => $p['earned'], 'practice' => $p['practice'], 'mastered' => $p['mastered'], 'market' => $p['market'], 'groups' => $groups,
                'spent' => $a['spent'], 'balance' => $a['balance'], 'levels' => $a['levels'], 'accepted' => $a['accepted'], 'decor' => $a['decor'], 'seen' => Village::normalize($c['ledger'])['seen'], 'goal' => Village::normalize($c['ledger'])['goal']], $c['name']);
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
        $units = Village::grade(3)['subjects']['math']['units'];
        $done = array_fill_keys($units[0]['lessons'], 90);
        $this->sendItems($s, ['bustan_g3_math_v1' => json_encode(['done' => $done])]);

        // the tablet builds the taboon; the phone, offline, built it too and then levelled it up
        $this->sendItems($s, [Village::KEY => $this->ledger([['id' => 'tab-1', 't' => 20, 'kind' => 'build', 'b' => 'taboon', 'lv' => 1]], 120)]);
        $r = $this->sendItems($s, [Village::KEY => $this->ledger([['id' => 'pho-1', 't' => 10, 'kind' => 'build', 'b' => 'taboon', 'lv' => 1], ['id' => 'pho-2', 't' => 30, 'kind' => 'build', 'b' => 'taboon', 'lv' => 2]], 90)]);
        $this->assertSame([], $r->json('rejected'));
        $m = json_decode($r->json('items.'.Village::KEY.'.value'), true);
        $this->assertSame(['pho-1', 'tab-1', 'pho-2'], array_column($m['ops'], 'id'), 'both devices\' builds are kept, in time order');
        $this->assertSame(['stone' => 120, 'water' => 0, 'olive' => 0, 'stamp' => 0], $m['seen'], 'the old seen.earned is read as stone');

        $v = $this->getJson("/api/students/{$s->id}/village")->assertOk()->json();
        $this->assertTrue($v['enabled']);
        $this->assertSame(['stone' => count($done) * 30, 'water' => 0, 'olive' => 0, 'stamp' => 0], $v['earned']);
        $this->assertSame([3, 'village'], [$v['grade'], $v['stage']]);
        $this->assertSame(90, $v['spent']['stone'], 'the same level built twice is paid once');
        $this->assertSame(2, $v['levels']['taboon']);
        $this->assertSame(['ops' => 3, 'accepted' => 2], ['ops' => $v['ops'], 'accepted' => $v['accepted']]);

        // a forged op (an unopened building, a level past the top) changes nothing
        $this->sendItems($s, [Village::KEY => $this->ledger([['id' => 'fake-1', 't' => 40, 'kind' => 'build', 'b' => 'school', 'lv' => 1], ['id' => 'fake-2', 't' => 41, 'kind' => 'build', 'b' => 'taboon', 'lv' => 4]])]);
        $v2 = $this->getJson("/api/students/{$s->id}/village")->json();
        $this->assertSame([90, 2, 0], [$v2['spent']['stone'], $v2['levels']['taboon'], $v2['levels']['school']]);

        // science pays water for the well; stone does not build it
        $sci = array_fill_keys(array_slice(Village::grade(3)['subjects']['science']['units'][0]['lessons'], 0, 2), 90);
        $this->sendItems($s, ['bustan_g3_science_v1' => json_encode(['done' => $sci]), Village::KEY => $this->ledger([['id' => 'wel-1', 't' => 50, 'kind' => 'build', 'b' => 'well', 'lv' => 1]])]);
        $v3 = $this->getJson("/api/students/{$s->id}/village")->json();
        $this->assertSame([60, 30, 30, 1], [$v3['earned']['water'], $v3['spent']['water'], $v3['balance']['water'], $v3['levels']['well']]);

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

    private function answers(int $grade, int $unit, string $sk, int $count, int $from = 1_767_225_600_000, string $p = 'q', string $subj = 'math'): string
    {
        $q = [];
        for ($i = 0; $i < $count; $i++) {
            $q[] = ['id' => $p.'-'.str_pad((string) $i, 4, '0', STR_PAD_LEFT), 't' => $from + $i * 1000, 'g' => $grade, 's' => $subj, 'u' => $unit, 'sk' => $sk, 'n' => 0, 'ms' => 20000];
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
        $this->gameSignup(['grade' => '10', 'phone' => '0599000001'])->assertSessionHasErrors('grade');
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
        $this->assertSame([4, 70, ['math' => 70]], [$v['grade'], $v['earned']['stone'], $v['practice']]);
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
        $this->assertSame(['math' => 50], $this->getJson("/api/students/{$s->id}/village")->json('practice'));
    }

    public function test_game_only_accounts_lose_the_village_when_the_free_switch_goes_off(): void
    {
        $u = User::factory()->create(['game_only' => true]);
        Setting::put(['village_free_enabled' => '1']);
        $this->assertTrue(Village::on($u));
        Setting::put(['village_free_enabled' => '0']);
        $this->assertFalse(Village::on($u));
    }

    public function test_every_grade_from_1_to_8_signs_up_and_grades_1_2_play_the_hakoura(): void
    {
        Setting::put(['gating_enabled' => '1', 'payments_enabled' => '1', 'registration_open' => '1', 'village_free_enabled' => '1']);
        $this->gameSignup(['grade' => '1', 'child_gender' => 'b'])->assertRedirect();
        $u = User::where('phone', '0599123456')->firstOrFail();
        $s = $u->students()->first();
        $this->assertSame([1, 'b'], [$s->grade, $s->gender]);
        $this->assertSame('b', $this->getJson('/api/session')->json('students.0.gender') ?? $s->toApi()['gender']);
        // a game-only child plays life-skills questions in the game: 5 first-try answers = 50 water and one step
        $this->sendItems($s, [Village::LOG => $this->answers(1, 0, 'lf_12', 5, subj: 'life'),
            Village::KEY => $this->ledger([['id' => 'can-1', 't' => 1, 'kind' => 'build', 'b' => 'canal', 'lv' => 1], ['id' => 'wel-1', 't' => 2, 'kind' => 'build', 'b' => 'well', 'lv' => 1]])]);
        $v = $this->getJson("/api/students/{$s->id}/village")->assertOk()->json();
        $this->assertSame(['hakoura', 30, 1, 0], [$v['stage'], $v['earned']['water'] - 20, $v['levels']['canal'], $v['levels']['well']], 'the canal runs on life skills; there is no well in the hakoura');
        \Illuminate\Support\Facades\Auth::logout();
        $this->gameSignup(['grade' => '8', 'phone' => '0599000003', 'child_gender' => 'x'])->assertSessionHasErrors('child_gender');
        $this->gameSignup(['grade' => '8', 'phone' => '0599000004'])->assertRedirect();
        \Illuminate\Support\Facades\Auth::logout();
        $this->assertNull(User::where('phone', '0599000004')->first()->students()->first()->gender, 'gender is optional');
    }

    public function test_the_family_sets_boy_or_girl_on_the_account_page(): void
    {
        $u = User::factory()->create(['trial_ends_at' => now()->addDays(3)]);
        $this->actingAs($u)->post('/account/students', ['name' => 'سامي', 'grade' => '5', 'gender' => 'b'])->assertRedirect();
        $s = $u->students()->first();
        $this->assertSame('b', $s->gender);
        $this->put("/account/students/{$s->id}", ['name' => 'سامي', 'grade' => '5', 'gender' => 'g'])->assertRedirect();
        $this->assertSame('g', $s->fresh()->gender);
        $this->put("/account/students/{$s->id}", ['name' => 'سامي', 'grade' => '5', 'gender' => 'z'])->assertSessionHasErrors('gender');
        $this->assertSame('g', $s->fresh()->toApi()['gender']);
        $this->get('/account')->assertOk()->assertSee('name="gender"', false);
    }

    private function weeklyFamily(bool $played = true, array $user = []): User
    {
        Setting::put(['village_enabled' => '1', 'mail_village_weekly_on' => '1']);
        $u = User::factory()->create(array_merge(['email' => 'mama@example.com', 'trial_ends_at' => now()->addDays(3)], $user));
        $s = $u->students()->create(['name' => 'سامي', 'grade' => 4, 'gender' => 'b']);
        $now = (int) floor(now()->getTimestamp() * 1000);
        if ($played) {
            $s->progress()->create(['key' => Village::LOG, 'value' => $this->answers(4, 0, 'g4_big', 9, $now - 86_400_000), 'client_updated_at' => $now]);
        }

        return $u;
    }

    public function test_the_weekly_email_goes_once_a_week_only_to_families_whose_child_played(): void
    {
        \Illuminate\Support\Facades\Mail::fake();
        Setting::put(['mail_village_weekly_on' => '0']);
        $this->assertSame(['sent' => 0, 'skipped' => 0, 'failed' => 0], \App\Support\VillageWeekly::run(), 'off by default: nothing is sent');

        $u = $this->weeklyFamily();
        $quiet = $this->weeklyFamily(false, ['email' => 'quiet@example.com']);
        $off = $this->weeklyFamily(true, ['email' => 'off@example.com', 'village_weekly' => false]);
        $phone = $this->weeklyFamily(true, ['email' => 'm0599111111@'.User::PHONE_EMAIL_DOMAIN]);
        $lines = \App\Support\VillageWeekly::lines($u, now());
        $this->assertCount(1, $lines);
        $this->assertStringContainsString('سامي: لعب ', $lines[0]['text'], 'a boy is written about as a boy');
        $this->assertStringContainsString('جاوب ٩ أسئلة', $lines[0]['text']);

        $r = \App\Support\VillageWeekly::run();
        $this->assertSame(1, $r['sent']);
        $log = \App\Models\MailLog::where('type', 'village_weekly')->where('status', 'sent')->get();
        $this->assertSame([$u->id], $log->pluck('user_id')->all());
        $this->assertSame('أسبوع سامي في «قريتي»', $log[0]->subject);
        $this->assertNotNull($u->fresh()->village_weekly_at);
        $this->assertSame(0, \App\Support\VillageWeekly::run()['sent'], 'once a week');
        $this->travel(7)->days();
        $this->assertSame(0, \App\Support\VillageWeekly::run()['sent'], 'a week with no play sends nothing');
        $this->assertNull($quiet->fresh()->village_weekly_at);
        $this->assertNull($off->fresh()->village_weekly_at);
        $this->assertNull($phone->fresh()->village_weekly_at);
    }

    public function test_the_email_link_and_the_account_page_turn_the_weekly_email_off(): void
    {
        $u = $this->weeklyFamily();
        $this->get('/qaryati/weekly/off/'.$u->id)->assertForbidden();
        $url = \App\Support\VillageWeekly::offUrl($u);
        $this->get($url)->assertOk()->assertSee('أوقفوا الملخّص');
        $this->assertTrue($u->fresh()->village_weekly, 'opening the link alone changes nothing');
        $page = $this->get($url)->getContent();
        preg_match('/action="([^"]+)"/', $page, $m);
        $this->post(html_entity_decode($m[1]))->assertOk()->assertSee('أوقفنا الملخّص');
        $this->assertFalse($u->fresh()->village_weekly);

        $this->actingAs($u)->get('/account')->assertOk()->assertSee('تشغيل الملخّص الأسبوعي');
        $this->post('/account/qaryati/weekly', ['on' => 1])->assertRedirect();
        $this->assertTrue($u->fresh()->village_weekly);
    }

    public function test_the_class_project_counts_the_whole_class_and_shows_no_names(): void
    {
        Setting::put(['village_enabled' => '1']);
        $now = 1_767_571_200_000 + 2 * 86_400_000; // Wednesday in the week that starts Monday 2026-01-05 UTC
        $s = $this->student();
        $this->assertSame(['kind' => 'none'], Village::project($s, $now), 'one child, no class: no project');

        $c = \App\Models\Classroom::create(['name' => 'الثالث أ', 'grade' => 3, 'code' => \App\Models\Classroom::newCode(), 'join_open' => true]);
        $mates = [];
        foreach (['سامي', 'ريم'] as $i => $nm) {
            $mates[$i] = User::factory()->create()->students()->create(['name' => $nm, 'grade' => 3]);
            $c->students()->attach($mates[$i]->id, ['joined_at' => now()]);
        }
        $c->students()->attach($s->id, ['joined_at' => now()]);
        $week = Village::weekOf($now);
        $mk = fn (string $p, int $n, int $miss = 0, int $at = 0) => json_encode(['version' => 1, 'q' => array_map(fn ($i) => ['id' => $p.'-'.str_pad((string) $i, 4, '0', STR_PAD_LEFT), 't' => ($at ?: $now - 3_600_000) + $i, 'g' => 3, 's' => 'math', 'u' => 0, 'sk' => 'g3_pv4', 'n' => $i < $miss ? 1 : 0, 'ms' => 1000], range(0, $n - 1))]);
        $s->progress()->create(['key' => Village::LOG, 'value' => $mk('mine', 7, 2), 'client_updated_at' => 1]);
        $mates[0]->progress()->create(['key' => Village::LOG, 'value' => $mk('sami', 90), 'client_updated_at' => 1]); // one busy child counts for 40 at most
        $mates[1]->progress()->create(['key' => Village::LOG, 'value' => $mk('reem', 9, 0, $now - 7 * 86_400_000), 'client_updated_at' => 1]); // last week

        $p = Village::project($s, $now);
        $this->assertSame(['class', 'الثالث أ', 3, 60, 45, 5, false, $week], [$p['kind'], $p['name'], $p['members'], $p['goal'], $p['total'], $p['mine'], $p['done'], $p['week']]);
        $this->assertSame(Village::PROJECTS[$week % 4]['n'], $p['title']);
        $j = $this->getJson("/api/students/{$s->id}/village/project")->assertOk()->json();
        $this->assertTrue($j['enabled']);
        $this->assertStringNotContainsString('سامي', json_encode($j, JSON_UNESCAPED_UNICODE), 'no classmate\'s name goes out');
        $this->getJson("/api/students/{$mates[0]->id}/village/project")->assertNotFound();

        // a friendly challenge with another class of the same grade: per-student averages, and no name of the other class
        $this->assertNull($p['duel'], 'one class of grade 3: nobody to play with');
        $c2 = \App\Models\Classroom::create(['name' => 'صف بعيد', 'grade' => 3, 'code' => \App\Models\Classroom::newCode(), 'join_open' => true]);
        $o = User::factory()->create()->students()->create(['name' => 'علي', 'grade' => 3]);
        $c2->students()->attach($o->id, ['joined_at' => now()]);
        $o->progress()->create(['key' => Village::LOG, 'value' => $mk('ali1', 12), 'client_updated_at' => 1]);
        $d = Village::project($s, $now)['duel'];
        $this->assertSame(['mine' => 15.0, 'them' => 12.0, 'grade' => 3], $d, '(5 + 40 + 0) / 3 against 12 / 1');
        $this->assertStringNotContainsString('صف بعيد', json_encode($this->getJson("/api/students/{$s->id}/village/project")->json(), JSON_UNESCAPED_UNICODE));

        // the teacher sees the same numbers and each student's answers this week on the class page
        $w = Village::classWeek($c, $now);
        $this->assertSame([45, 60, 2, 3, 90, 15.0], [$w['total'], $w['goal'], $w['playing'], $w['members'], $w['per'][$mates[0]->id], $w['duel']['mine']]);
        $t = User::factory()->create(['role' => 'teacher']);
        $t->setRole('teacher');
        $t->save();
        $c->teachers()->attach($t->id);
        $this->actingAs($t)->get("/admin/manage/classes/{$c->id}")->assertOk()->assertSee('مشروع الصف هذا الأسبوع');
        $this->actingAs($s->user);

        // brothers and sisters without a class share a family project
        $sis = $s->user->students()->create(['name' => 'لين', 'grade' => 1]);
        $this->assertSame(['family', null, 2], array_values(array_intersect_key(Village::project($sis, $now), array_flip(['kind', 'name', 'members']))));
    }

    public function test_the_ledger_merge_keeps_decorations_and_the_parents_newest_goal(): void
    {
        $a = json_encode(['version' => 1, 'ops' => [['id' => 'dec-1', 't' => 5, 'kind' => 'deco', 'b' => 'lantern', 'lv' => 1]], 'goal' => ['sk' => 'g3_mul', 't' => 100]]);
        $b = json_encode(['version' => 1, 'ops' => [['id' => 'dec-2', 't' => 6, 'kind' => 'deco', 'b' => 'bench', 'lv' => 1]], 'goal' => ['sk' => '', 't' => 200]]);
        $m = json_decode(Village::merge($a, $b), true);
        $this->assertSame(['dec-1', 'dec-2'], array_column($m['ops'], 'id'));
        $this->assertSame(['sk' => '', 't' => 200], $m['goal'], 'the parents cleared the goal later');
        $this->assertSame(['sk' => 'g3_mul', 't' => 300], json_decode(Village::merge($b, json_encode(['version' => 1, 'ops' => [], 'goal' => ['sk' => 'g3_mul', 't' => 300]])), true)['goal'], 'a newer choice wins again');
    }
}
