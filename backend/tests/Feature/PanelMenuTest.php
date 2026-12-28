<?php

namespace Tests\Feature;

use App\Models\ProblemReport;
use App\Models\User;
use App\Support\PanelMenu;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** The panel's seven sections and their tabs, and where the old content workspace's links lead. */
class PanelMenuTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $u = User::factory()->create();
        $u->setRole('admin');
        $u->save();

        return $u;
    }

    public function test_every_page_of_the_panel_belongs_to_one_section(): void
    {
        $lost = [];
        foreach (Route::getRoutes()->getRoutes() as $r) {
            $name = (string) $r->getName();
            if (in_array('GET', $r->methods(), true) && (str_starts_with($name, 'manage.') || str_starts_with($name, 'review.')) && $name !== 'manage.export' && PanelMenu::find($name)[0] === null) {
                $lost[] = $name;
            }
        }
        $this->assertSame([], $lost, 'New page: add it to App\\Support\\PanelMenu');
        $this->assertSame(['problems', 0], PanelMenu::find('manage.problems.image'));
        $this->assertSame(['problems', 1], PanelMenu::find('manage.problems.errors'));
        $this->assertSame(['people', 0], PanelMenu::find('manage.student.report'));
        $this->assertSame(['money', 2], PanelMenu::find('manage.funnel.family'));
        $this->assertSame([null, null], PanelMenu::find('manage.livestock'));
        $this->assertSame([null, null], PanelMenu::find('account.home'));
    }

    public function test_each_page_opens_and_marks_its_own_section_and_tab(): void
    {
        $this->actingAs($this->admin());
        $menu = PanelMenu::for(null);
        $this->assertSame(['نظرة عامة', 'المحتوى', 'المراجعة', 'البلاغات', 'الناس', 'الاشتراكات', 'الإعدادات'], array_column($menu, 'label'));
        $pages = 0;
        foreach ($menu as $s) {
            foreach ($s['tabs'] as $i => $t) {
                $pages++;
                $html = $this->get($t['url'])->assertOk()->getContent();
                $this->assertSame(7, substr_count($html, 'data-section="'), $t['url']);
                $this->assertMatchesRegularExpression('/data-section="'.$s['key'].'"\s+aria-current="'.($i ? 'true' : 'page').'"/', $html, $t['url']);
                $this->assertSame(count($s['tabs']) > 1 ? 1 : 0, substr_count($html, '<nav class="sec-tabs"'), $t['url']);
                if (count($s['tabs']) > 1) {
                    $this->assertMatchesRegularExpression('/aria-current="page"\s*>'.$t['label'].'/u', $html, $t['url']);
                }
            }
        }
        $this->assertSame(19, $pages);
    }

    public function test_what_waits_shows_on_the_section_and_its_tab(): void
    {
        ProblemReport::create(['client_id' => 'menu-test-1', 'source' => 'child', 'category' => 'answer', 'body' => 'الجواب خطأ']);
        $menu = collect(PanelMenu::for('manage.problems'))->keyBy('key');
        $this->assertSame([1, 'بلاغات جديدة', 1, 0], [$menu['problems']['waiting'], $menu['problems']['title'], $menu['problems']['tabs'][0]['waiting'], $menu['problems']['tabs'][1]['waiting']]);
        $this->assertSame(0, $menu['money']['waiting']);
    }

    public function test_the_old_workspace_leads_to_the_new_pages(): void
    {
        $this->actingAs($this->admin());
        $this->get('/admin')->assertRedirect('/admin/manage');
        $html = $this->get('/admin/manage')->assertOk()->getContent();
        foreach (['library', 'content-builder', 'courses', 'quiz-builder', 'students', 'accounts'] as $old) {
            $this->assertMatchesRegularExpression('/\\\\u0022'.$old.'\\\\u0022:/', $html, $old);
        }
        foreach (['/admin/api/summary', '/admin/api/documents', '/admin/assets/dashboard.js'] as $url) {
            $this->get($url)->assertNotFound();
        }
    }

    public function test_a_reviewer_keeps_their_own_menu(): void
    {
        $u = User::factory()->create();
        $u->setRole('reviewer');
        $u->save();
        $this->actingAs($u)->get('/admin/review')->assertOk()->assertDontSee('data-section="', false)->assertDontSee('<nav class="sec-tabs"', false);
        $this->get('/admin')->assertRedirect(route('review.home'));
    }
}
