<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\User;
use App\Support\Ar;
use App\Support\LiveContent;
use App\Support\SchoolTasks;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/** Hiding, ordering, publishing and restoring lessons: the database and the site's file always say the same thing. */
class LiveContentTest extends TestCase
{
    use RefreshDatabase;

    private string $root;

    private const FILE = 'content-live/g4-math/current.js';

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/bustan-live-'.bin2hex(random_bytes(6));
        File::makeDirectory($this->root);
        config(['app.static_root' => $this->root]);
        $now = ['created_at' => now(), 'updated_at' => now()];
        DB::table('content_subjects')->insert(['key' => 'g4-math', 'grade' => 4, 'subject' => 'math', 'shape' => 'UNITS', 'sort' => 0, 'data' => '{}'] + $now);
        $n = 0;
        foreach ([['U1', '1', 4], ['U2', '1', 3], ['U7', '2', 2]] as $i => [$u, $part, $count]) {
            $unit = DB::table('content_units')->insertGetId(['subject_key' => 'g4-math', 'local_id' => $u, 'title' => 'وحدة '.$u, 'part' => $part, 'sort' => $i] + $now);
            for ($k = 1; $k <= $count; $k++) {
                $id = $u.'L'.$k;
                DB::table('content_lessons')->insert(['key' => 'g4-math/'.$id, 'subject_key' => 'g4-math', 'unit_id' => $unit, 'local_id' => $id, 'kind' => 'lesson', 'title' => 'درس '.$id, 'sort' => $n++] + $now);
                $v = $this->version($id, '{"t":"درس '.$id.'","id":"'.$id.'","pts":["أ"],"pg":'.$n.'}', 'site');
                DB::table('content_lessons')->where('key', 'g4-math/'.$id)->update(['site_version_id' => $v, 'live_version_id' => $v]);
            }
        }
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->root);
        parent::tearDown();
    }

    private function version(string $id, string $payload, string $origin = 'admin', ?string $attached = null): int
    {
        return DB::table('content_versions')->insertGetId(['lesson_key' => 'g4-math/'.$id, 'no' => 1 + DB::table('content_versions')->where('lesson_key', 'g4-math/'.$id)->count(), 'origin' => $origin, 'state' => 'published',
            'payload' => $payload, 'attached' => $attached, 'payload_hash' => hash('sha256', $payload."\n".$attached), 'review_hash' => 'x', 'created_at' => now(), 'updated_at' => now()]);
    }

    private function user(string $role = 'admin'): User
    {
        $u = User::factory()->create();
        $u->setRole($role);
        $u->save();

        return $u;
    }

    /** The form as the page sends it, with changes. */
    private function form(array $change = []): array
    {
        $tree = LiveContent::tree('g4-math');

        return $change + ['seen' => LiveContent::active('g4-math')->id ?? 0, 'units' => array_keys($tree), 'lessons' => array_map(fn ($u) => array_keys($u['lessons']), $tree),
            'hidden_units' => array_keys(array_filter($tree, fn ($u) => $u['hidden'])),
            'hidden_lessons' => array_merge(...array_values(array_map(fn ($u) => array_keys(array_filter($u['lessons'], fn ($l) => $l['hidden'])), $tree)))];
    }

    private function publish(array $change = [])
    {
        return $this->actingAs($this->user())->post('/admin/manage/lessons/g4-math', $this->form($change));
    }

    private function file(string $f = self::FILE): ?string
    {
        return is_file($this->root.'/'.$f) ? file_get_contents($this->root.'/'.$f) : null;
    }

    /** What the browser would read out of the file, after checking the sum the way live-merge.js does. */
    private function data(string $f = self::FILE): array
    {
        $this->assertSame(1, preg_match('/^window\.BUSTAN_LIVE(?:_INDEX)?&&BUSTAN_LIVE(?:_INDEX)?\((?:"g4-math",\d+,)?"([^"]+)",(".*")\);$/mu', (string) $this->file($f), $m));
        $json = json_decode($m[2]);
        $this->assertSame($m[1], LiveContent::hash($json));

        return json_decode($json, true);
    }

    private function state(): array
    {
        return [LiveContent::tree('g4-math'), DB::table('content_releases')->orderBy('id')->get(['no', 'active', 'file_hash'])->map(fn ($r) => (array) $r)->all(), $this->file(), $this->file(LiveContent::INDEX)];
    }

    public function test_hiding_and_ordering_is_published_and_can_be_put_back(): void
    {
        $this->assertSame('none', LiveContent::status('g4-math'));
        $f = $this->form(['hidden_lessons' => ['U1L2'], 'hidden_units' => ['U2']]);
        $f['lessons']['U7'] = ['U7L2', 'U7L1'];
        $this->actingAs($this->user())->post('/admin/manage/lessons/g4-math', $f)->assertRedirect('/admin/manage/lessons?subject=g4-math')->assertSessionHasNoErrors();
        $first = $this->file();
        $d = $this->data();
        $this->assertSame(['units' => ['U2'], 'lessons' => ['U1L2']], $d['hidden']);
        $this->assertSame(['lessons' => ['U7' => ['U7L2', 'U7L1']]], $d['order']);
        $this->assertSame([], $d['lessons']);
        $this->assertSame(['g4-math' => ['off' => ['U1L2', 'U2L1', 'U2L2', 'U2L3'], 'order' => ['U1L1', 'U1L2', 'U1L3', 'U1L4', 'U2L1', 'U2L2', 'U2L3', 'U7L2', 'U7L1']]], $this->data(LiveContent::INDEX));
        $this->assertSame('ok', LiveContent::status('g4-math'));
        $this->assertSame(1, ActivityLog::where('action', 'content.publish')->count());
        $one = $this->state();

        // the same again is not a new release
        $this->publish()->assertSessionHas('status', 'لم تغيّر شيئًا، فلم يُنشر إصدار جديد.');
        $this->assertSame($one, $this->state());

        $this->publish(['hidden_units' => [], 'hidden_lessons' => ['U7L1'], 'units' => ['U2', 'U1', 'U7']])->assertSessionHasNoErrors();
        $this->assertSame(['U2', 'U1', 'U7'], array_keys(LiveContent::tree('g4-math')));
        $this->assertSame(['U7L1'], LiveContent::off('g4-math'));

        // the first release comes back byte for byte, and so does everything it hid and ordered
        $id = DB::table('content_releases')->where('no', 1)->value('id');
        $this->actingAs($this->user())->post('/admin/manage/lessons/g4-math/releases/'.$id, ['seen' => LiveContent::active('g4-math')->id])->assertSessionHasNoErrors();
        $this->assertSame($first, $this->file());
        $this->assertSame($one[0], LiveContent::tree('g4-math'));
        $this->assertSame('ok', LiveContent::status('g4-math'));

        $this->actingAs($this->user())->post('/admin/manage/lessons/g4-math/original', ['seen' => LiveContent::active('g4-math')->id])->assertSessionHasNoErrors();
        $this->assertSame([], LiveContent::off('g4-math'));
        $this->assertNull(DB::table('content_subjects')->value('arrange'));
        $this->assertSame(['lessons' => [], 'order' => [], 'hidden' => ['units' => [], 'lessons' => []]], $this->data());
        $this->assertSame([], $this->data(LiveContent::INDEX));
        $this->assertSame(1, DB::table('content_releases')->where('active', true)->count());
        $this->assertSame([], glob($this->root.'/content-live/*.tmp') + glob($this->root.'/content-live/*/*.tmp'));
    }

    public function test_what_would_break_the_page_is_refused(): void
    {
        $this->publish(['hidden_lessons' => ['U1L1']])->assertSessionHasNoErrors();
        $before = $this->state();
        $lessons = $this->form()['lessons'];
        foreach ([
            'a whole part hidden' => ['hidden_units' => ['U7']],
            'a part hidden lesson by lesson' => ['hidden_lessons' => ['U7L1', 'U7L2']],
            'a unit moved to the other part' => ['units' => ['U1', 'U7', 'U2']],
            'a unit missing' => ['units' => ['U1', 'U2']],
            'a lesson missing' => ['lessons' => ['U1' => ['U1L1']] + $lessons],
            'a lesson twice' => ['lessons' => ['U1' => ['U1L1', 'U1L2', 'U1L3', 'U1L3']] + $lessons],
            'a lesson from another unit' => ['lessons' => ['U1' => ['U1L1', 'U1L2', 'U1L3', 'U2L1']] + $lessons],
            'an unknown lesson hidden' => ['hidden_lessons' => ['U9L9']],
            'a page opened before the last release' => ['seen' => 0, 'hidden_lessons' => []],
        ] as $why => $change) {
            $this->publish($change)->assertSessionHasErrors('lessons');
            $this->assertSame($before, $this->state(), $why);
        }
        $this->publish(['units' => 'x'])->assertSessionHasErrors('units');
        $this->actingAs($this->user())->post('/admin/manage/lessons/g5-math', $this->form())->assertSessionHasErrors('lessons');
        $this->assertSame($before, $this->state());
    }

    public function test_nothing_is_saved_when_the_file_cannot_be_written(): void
    {
        $this->publish(['hidden_lessons' => ['U1L1']])->assertSessionHasNoErrors();
        $before = $this->state();
        // the home page file cannot be replaced: a folder is in its place, so the subject's file must go back too
        File::delete($this->root.'/'.LiveContent::INDEX);
        File::makeDirectory($this->root.'/'.LiveContent::INDEX.'/x', 0755, true);
        $this->publish(['hidden_lessons' => ['U1L2']])->assertSessionHasErrors('lessons');
        File::deleteDirectory($this->root.'/'.LiveContent::INDEX);
        File::put($this->root.'/'.LiveContent::INDEX, $before[3]);
        $this->assertSame($before, $this->state());
        $this->assertSame([], glob($this->root.'/content-live/{,*/}*.tmp', GLOB_BRACE));

        config(['app.static_root' => $this->root.'/gone']);
        $this->publish(['hidden_lessons' => ['U1L2']])->assertSessionHasErrors('lessons');
        config(['app.static_root' => $this->root]);
        $this->assertSame($before, $this->state());
    }

    public function test_a_deleted_or_changed_file_is_noticed_and_written_again(): void
    {
        $this->publish(['hidden_lessons' => ['U1L1']]);
        $before = $this->state();
        $admin = $this->user();
        File::deleteDirectory($this->root.'/content-live');
        $this->assertSame('missing', LiveContent::status('g4-math'));
        $this->actingAs($admin)->get('/admin/manage/lessons')->assertOk()->assertSee('ملف الدروس المنشور غير موجود');
        $this->actingAs($admin)->post('/admin/manage/lessons/g4-math/rewrite')->assertSessionHasNoErrors();
        $this->assertSame($before, $this->state());
        File::append($this->root.'/'.self::FILE, ' ');
        $this->assertSame('changed', LiveContent::status('g4-math'));
        $this->actingAs($admin)->post('/admin/manage/lessons/g4-math/rewrite');
        $this->assertSame('ok', LiveContent::status('g4-math'));
    }

    public function test_an_edited_lesson_is_published_as_stored_and_a_broken_one_is_refused(): void
    {
        $edit = "{\"t\":\"عنوان  جديد\",\"id\":\"U2L1\",\"pts\":[\"½ \\\\ \\\"</script> \u{2028}🌳\"],\"pg\":3.0,\"o\":{}}";
        $v = $this->version('U2L1', $edit, 'admin', '{"qbank":[{"q":"٣+٤","a":7,"o":{}}],"gen":{"x":{"$fn":true}}}');
        $live = fn (int $id) => DB::table('content_lessons')->where('key', 'g4-math/U2L1')->update(['live_version_id' => $id]);
        $live($v);
        $this->publish(['hidden_lessons' => ['U1L1']])->assertSessionHasNoErrors();
        $this->assertStringContainsString('"U2L1":{"data":'.$edit.',"qbank":[{"q":"٣+٤","a":7,"o":{}}]}', json_decode('"'.explode('","', rtrim(explode("\n", $this->file())[1], ');'), 2)[1]));
        $this->assertSame('عنوان جديد', $this->data(LiveContent::INDEX)['g4-math']['titles']['U2L1']);
        $before = $this->state();
        foreach (['{"t":"س","id":"U2L2","pts":["أ"],"pg":3}', '{"t":"س","id":"U2L1","pg":3}', '{"t":"س","id":"U2L1","pts":[],"pg":3}', '{"t":" ","id":"U2L1","pts":["أ"],"pg":3}', '{"t":"س","id":"U2L1","pts":"أ","pg":3}'] as $bad) {
            $live($this->version('U2L1', $bad));
            $this->publish(['hidden_lessons' => []])->assertSessionHasErrors('lessons');
            $live($v);
            $this->assertSame($before, $this->state(), $bad);
        }
        // back to the site's lessons, then the edited one again
        $id = LiveContent::active('g4-math')->id;
        $this->actingAs($this->user())->post('/admin/manage/lessons/g4-math/original', ['seen' => $id])->assertSessionHasNoErrors();
        $this->assertSame([], $this->data()['lessons']);
        $this->actingAs($this->user())->post('/admin/manage/lessons/g4-math/releases/'.$id, ['seen' => LiveContent::active('g4-math')->id])->assertSessionHasNoErrors();
        $this->assertSame($v, (int) DB::table('content_lessons')->where('key', 'g4-math/U2L1')->value('live_version_id'));
        $this->assertSame('published', DB::table('content_versions')->where('id', $v)->value('state'));
    }

    public function test_hidden_lessons_are_not_counted_and_not_offered_for_homework(): void
    {
        $key = 'bustan_g4_math_v1';
        $total = Ar::LESSON_TOTALS[$key];
        $blob = json_encode(['done' => ['U1L1' => 90, 'U1L2' => 90, 'U2L1' => 40, 'T:U1' => 80], 'seen' => ['U1L1' => 1, 'U7L1' => 1]]);
        $this->assertSame([2, $total], [Ar::progress($key, $blob)['done'], Ar::progress($key, $blob)['total']]);
        $ids = fn () => array_merge(...array_map(fn ($u) => array_column($u['les'], 'id'), SchoolTasks::offered('g4-math')));
        $this->assertContains('U1L1', $ids());
        $this->publish(['hidden_lessons' => ['U1L1', 'U7L1']]);
        $p = Ar::progress($key, $blob);
        $this->assertSame([1, $total - 2, 0], [$p['done'], $p['total'], $p['opened']]);
        $this->assertNotContains('U1L1', $ids());
        $this->assertContains('U1L2', $ids());
        $this->publish(['hidden_units' => ['U1']]);
        $known = SchoolTasks::lessons('g4-math', SchoolTasks::offered('g4-math'));
        $this->assertSame([0, 1], [count(array_intersect(['U1L1', 'U1L2'], array_keys($known))), count(array_intersect(['T:U1', 'T:U2'], array_keys($known)))]);
        $this->assertSame(SchoolTasks::bank('g4-arabic'), SchoolTasks::offered('g4-arabic'));
    }

    public function test_the_page_shows_the_lessons_and_is_for_admins_only(): void
    {
        $this->publish(['hidden_lessons' => ['U1L2']]);
        $this->actingAs($this->user())->get('/admin/manage/lessons')->assertOk()->assertSee('درس U1L2')->assertSee('الجزء الثاني')->assertSee('المنشور الآن')->assertDontSee('ملف الدروس المنشور غير موجود');
        $this->actingAs($this->user('teacher'))->get('/admin/manage/lessons')->assertForbidden();
        $this->actingAs($this->user('teacher'))->post('/admin/manage/lessons/g4-math', $this->form(['hidden_lessons' => []]))->assertForbidden();
        $this->assertSame(['U1L2'], LiveContent::off('g4-math'));
    }
}
