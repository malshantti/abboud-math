<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\SyncController;
use App\Models\ActivityLog;
use App\Models\School;
use App\Models\SchoolHomework;
use App\Models\SchoolSection;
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
        $this->actingAs($this->user('reviewer'))->get('/admin/manage/lessons')->assertRedirect(route('review.home'));
        $this->actingAs($this->user('reviewer'))->post('/admin/manage/lessons/g4-math', $this->form(['hidden_lessons' => []]))->assertForbidden();
        $this->assertSame(['U1L2'], LiveContent::off('g4-math'));
    }

    /** A subject of another shape. $units: id => [part, kind, [lesson id => [title, payload]]]; basics have no unit. */
    private function subject(string $key, string $shape, array $units, array $basics = []): void
    {
        $now = ['created_at' => now(), 'updated_at' => now()];
        DB::table('content_subjects')->insert(['key' => $key, 'grade' => (int) substr($key, 1), 'subject' => substr($key, 3), 'shape' => $shape, 'sort' => DB::table('content_subjects')->count(), 'data' => '{}'] + $now);
        $n = 0;
        foreach ($units + ['' => [null, 'basic', $basics]] as $u => [$part, $kind, $lessons]) {
            $unit = $u === '' ? null : DB::table('content_units')->insertGetId(['subject_key' => $key, 'local_id' => $u, 'title' => 'وحدة '.$u, 'part' => $part, 'sort' => $n] + $now);
            foreach ($lessons as $id => [$title, $payload]) {
                DB::table('content_lessons')->insert(['key' => $key.'/'.$id, 'subject_key' => $key, 'unit_id' => $unit, 'local_id' => $id, 'kind' => $kind, 'title' => $title, 'sort' => $n++] + $now);
                $v = $this->stored($key.'/'.$id, $payload, 'site');
                DB::table('content_lessons')->where('key', $key.'/'.$id)->update(['site_version_id' => $v, 'live_version_id' => $v]);
            }
        }
    }

    private function stored(string $lesson, string $payload, string $origin = 'admin'): int
    {
        return DB::table('content_versions')->insertGetId(['lesson_key' => $lesson, 'no' => 1 + DB::table('content_versions')->where('lesson_key', $lesson)->count(), 'origin' => $origin, 'state' => 'published',
            'payload' => $payload, 'payload_hash' => hash('sha256', $payload."\n"), 'review_hash' => 'x', 'created_at' => now(), 'updated_at' => now()]);
    }

    /** Publishes the page of $key as it is, with changes, and returns the manifest of the active release. */
    private function send(string $key, array $change = [], ?string $error = null): ?array
    {
        $tree = LiveContent::tree($key);
        $r = $this->actingAs($this->user())->post('/admin/manage/lessons/'.$key, $change + ['seen' => LiveContent::active($key)->id ?? 0, 'units' => array_keys($tree), 'lessons' => array_map(fn ($u) => array_keys($u['lessons']), $tree)]);
        $error ? $r->assertSessionHasErrors(['lessons' => $error]) : $r->assertSessionHasNoErrors();

        return json_decode((string) (LiveContent::active($key)->manifest ?? ''), true);
    }

    public function test_every_subject_can_be_published(): void
    {
        $this->assertSame(32, count(array_unique(LiveContent::READY)));
        $keys = array_map(fn ($k) => SyncController::subjectOf($k), array_keys(Ar::LESSON_TOTALS));
        $this->assertSame([], array_diff(LiveContent::READY, $keys), 'each one has a count of lessons to subtract from');
        $this->assertSame([], array_diff($keys, LiveContent::READY));
    }

    public function test_general_exercises_and_merged_lessons_follow_their_unit(): void
    {
        $l = fn (string $id, string $t) => [$t, '{"item":{"id":"'.$id.'","title":"'.$t.'"},"content":{"steps":["أ"]}}'];
        $this->subject('g6-math', 'CURR', [
            'U1' => ['S1', 'lesson', ['S1-1-1' => $l('S1-1-1', 'أولويات'), 'S1-1-2' => $l('S1-1-2', 'أسس'), 'S1-1-6' => $l('S1-1-6', 'تمارين عامة')]],
            'U2' => ['S1', 'lesson', ['S1-2-1' => $l('S1-2-1', 'نسبة')]],
        ], ['P01' => $l('P01', 'أساس')]);
        $this->assertSame(['S1-1-1', 'S1-1-2'], array_keys(LiveContent::tree('g6-math')['U1']['lessons']));
        $m = $this->send('g6-math', ['hidden_lessons' => ['S1-1-1']]);
        $this->assertSame([['S1-1-1'], []], [$m['off'], $m['free']]);
        $key = 'bustan_g6_math_v1';
        $total = Ar::LESSON_TOTALS[$key];
        $blob = json_encode(['skills' => array_fill_keys(['S1-1-1', 'S1-1-2', 'S1-1-6', 'S1-2-1'], ['status' => 'mastered'])]);
        $this->assertSame([3, $total - 1], [Ar::progress($key, $blob)['done'], Ar::progress($key, $blob)['total']]);

        // the whole unit, in one go or lesson by lesson: its general exercises leave too, and only counted lessons are subtracted
        foreach ([['hidden_units' => ['U1']], ['hidden_lessons' => ['S1-1-1', 'S1-1-2']]] as $how) {
            $m = $this->send('g6-math', $how);
            $this->assertSame([['S1-1-1', 'S1-1-2'], ['S1-1-6']], [$m['off'], $m['free']]);
            $this->assertSame([1, $total - 2], [Ar::progress($key, $blob)['done'], Ar::progress($key, $blob)['total']]);
        }
        $ids = array_merge(...array_map(fn ($u) => array_column($u['les'], 'id'), SchoolTasks::offered('g6-math')));
        $this->assertSame([false, true], [in_array('S1-1-6', $ids, true), in_array('S1-2-6', $ids, true)]);
        $this->send('g6-math', ['hidden_units' => ['U1', 'U2']], 'لا يمكن إخفاء كل دروس جزء كامل. أبقِ درسًا واحدًا ظاهرًا على الأقل في كل جزء.');

        // grade 1 life: a lesson merged into another one is not a row, and its old progress goes with that other lesson
        $one = fn (string $id) => ['درس '.$id, '{"id":"'.$id.'","title":"درس '.$id.'"}'];
        $this->subject('g1-life', 'G1_COURSE', ['l-u1' => ['p1', 'lesson', ['l-1-1' => $one('l-1-1'), 'l-1-touch-taste' => $one('l-1-touch-taste'), 'l-1-2' => $one('l-1-2')]]]);
        $this->assertSame(['l-1-1', 'l-1-2'], array_keys(LiveContent::tree('g1-life')['l-u1']['lessons']));
        $key = 'bustan_g1_life_v1';
        $blob = json_encode(['completed' => ['l-1-touch-taste' => ['at' => 1], 'l-1-2' => ['at' => 1]]]);
        $this->assertSame(2, Ar::progress($key, $blob)['done']);
        $this->assertSame([['l-1-1'], []], array_values(array_intersect_key($this->send('g1-life', ['hidden_lessons' => ['l-1-1']]), ['off' => 1, 'free' => 1])));
        $this->assertSame([1, Ar::LESSON_TOTALS[$key] - 1], [Ar::progress($key, $blob)['done'], Ar::progress($key, $blob)['total']]);
    }

    public function test_grade_three_parts_run_until_the_next_heading(): void
    {
        $l = fn (string $id) => [$id => ['درس '.$id, '{"id":"'.$id.'","t":"درس '.$id.'"}']];
        $this->subject('g3-math', 'G3', ['u1' => [null, 'lesson', $l('m1')], 'u2' => [null, 'lesson', $l('m2')], 'u3' => ['الفصل الثاني', 'lesson', $l('m3')], 'u4' => [null, 'lesson', $l('m4')]], $l('b1'));
        $this->assertSame([null, null, 'الفصل الثاني', 'الفصل الثاني'], array_column(LiveContent::tree('g3-math'), 'part'));
        $this->assertSame(['m3'], $this->send('g3-math', ['hidden_units' => ['u3'], 'units' => ['u2', 'u1', 'u4', 'u3']])['off']);
        $before = LiveContent::active('g3-math')->id;
        $this->send('g3-math', ['hidden_units' => ['u3', 'u4']], 'لا يمكن إخفاء كل دروس جزء كامل. أبقِ درسًا واحدًا ظاهرًا على الأقل في كل جزء.');
        $this->send('g3-math', ['units' => ['u1', 'u4', 'u2', 'u3']], 'لا يمكن نقل وحدة من جزء إلى جزء آخر.');
        $this->assertSame($before, LiveContent::active('g3-math')->id);

        // an edited foundation has no unit, and is still published
        $edit = '{"id":"b1","t":"أساس جديد"}';
        DB::table('content_lessons')->where('key', 'g3-math/b1')->update(['live_version_id' => $v = $this->stored('g3-math/b1', $edit)]);
        $this->assertSame(['b1' => $v], $this->send('g3-math', ['hidden_units' => []])['lessons']);
        $this->assertStringContainsString(addcslashes('"b1":{"data":'.$edit.'}', '"'), (string) $this->file('content-live/g3-math/current.js'));
    }

    public function test_sections_of_a_unit_and_units_that_are_one_lesson(): void
    {
        $s = fn (string $t, string $more = '') => [$t, '{"section":{"t":"'.$t.'","q":["س"]}'.$more.'}'];
        $this->subject('g6-arabic', 'UNITS', [
            'P1U1' => ['1', 'section', ['P1U1:read' => $s('القراءة', ',"listen":{"t":"استماع","q":["س"]}'), 'P1U1:grammar' => $s('النحو'), 'P1U1:poem' => $s('النص')]],
            'P1U2' => ['1', 'section', ['P1U2:read' => $s('القراءة ٢'), 'P1U2:grammar' => $s('النحو ٢')]],
        ]);
        $this->send('g6-arabic', ['lessons' => ['P1U1' => ['P1U1:grammar', 'P1U1:read', 'P1U1:poem'], 'P1U2' => ['P1U2:read', 'P1U2:grammar']]], 'ترتيب أقسام الوحدة ثابت في صفحات هذه المادة.');
        $m = $this->send('g6-arabic', ['hidden_lessons' => ['P1U1:grammar'], 'units' => ['P1U2', 'P1U1']]);
        $this->assertSame([['P1U1:grammar'], ['units' => ['P1U2', 'P1U1']]], [$m['off'], $m['order']]);
        $ids = fn (string $k) => array_merge(...array_map(fn ($u) => array_column($u['les'], 'id'), SchoolTasks::offered($k)));
        $all = array_merge(...array_map(fn ($u) => array_column($u['les'], 'id'), SchoolTasks::bank('g6-arabic')));
        $this->assertSame(['P1U1L2'], array_values(array_diff($all, $ids('g6-arabic'))));

        // each half of an edited section is checked, and its label on the home page stays
        $live = fn (string $lesson, string $payload) => DB::table('content_lessons')->where('key', $lesson)->update(['live_version_id' => $this->stored($lesson, $payload)]);
        $bad = 'الدرس P1U1:read ناقص أو تالف، فلم يُنشر شيء.';
        foreach (['{"section":{"t":"القراءة","q":[]},"listen":{"t":"استماع","q":["س"]}}', '{"section":{"t":"القراءة","q":["س"]},"listen":{"t":"استماع"}}', '{"section":{"t":"القراءة","q":["س"]}}'] as $broken) {
            $live('g6-arabic/P1U1:read', $broken);
            $this->send('g6-arabic', [], $bad);
        }
        $live('g6-arabic/P1U1:read', '{"section":{"t":"القراءة الجديدة","q":["س","ص"]},"listen":{"t":"استماع","q":["س"]}}');
        $this->send('g6-arabic');
        $this->assertStringNotContainsString('titles', (string) $this->file(LiveContent::INDEX));

        $u = fn (string $id, string $t) => ['Unit: '.$t, '{"unit":{"id":"'.$id.'","title":"'.$t.'"},"content":{"words":["a"]}}'];
        $this->subject('g6-english', 'ENC', ['U1' => ['1', 'unit', ['U1' => $u('U1', 'Holiday')]], 'U2' => ['1', 'unit', ['U2' => $u('U2', 'School')]]]);
        $live('g6-english/U2', $u('U2', 'New school')[1]);
        $this->assertSame(['U1'], $this->send('g6-english', ['hidden_units' => ['U1']])['off']);
        $this->assertStringContainsString('New school', (string) $this->file(LiveContent::INDEX));
        $this->assertSame([false, true], [in_array('U1L1', $ids('g6-english'), true), in_array('U2L1', $ids('g6-english'), true)]);
        $key = 'bustan_g6_english_v1';
        $blob = json_encode(['units' => ['U1' => ['quiz' => ['best' => 90]], 'U2' => ['quiz' => ['best' => 90]]]]);
        $this->assertSame([1, Ar::LESSON_TOTALS[$key] - 1], [Ar::progress($key, $blob)['done'], Ar::progress($key, $blob)['total']]);

        // the page: one row for such a unit, no arrows between sections, open homework named on the lesson it is about
        $page = fn (string $k) => $this->actingAs($this->user())->get('/admin/manage/lessons?subject='.$k)->assertOk();
        $school = School::create(['name' => 'مدرسة', 'slug' => 'demo', 'color' => '#336699', 'color2' => '#ffcc00']);
        $section = $school->sections()->create(['grade' => 6, 'name' => 'أ', 'code' => SchoolSection::newCode()]);
        SchoolHomework::create(['school_id' => $school->id, 'school_section_id' => $section->id, 'teacher_id' => $this->user('reviewer')->id, 'subject' => 'g6-arabic', 'title' => 'واجب', 'items' => ['P1U1L1', 'T:P1U2'], 'due_at' => null]);
        $html = $page('g6-arabic')->assertSee('<optgroup label="الصف السادس">', false)->getContent();
        $this->assertSame(2, substr_count($html, 'واجبات مدرسية مفتوحة'));
        $this->assertStringNotContainsString('قدّم درس', $html);
        $html = $page('g6-english')->getContent();
        $this->assertSame([2, 0], [substr_count($html, 'data-off>'), substr_count($html, 'class="lv-les"')]);
        $this->assertStringContainsString('<input type="hidden" name="lessons[U1][]" value="U1">', $html);
    }

    public function test_the_question_bank_names_the_same_lessons_as_the_site(): void
    {
        $js = (string) file_get_contents(base_path('../learner-index.js'));
        $site = json_decode(substr($js, $at = strpos($js, '{"v"'), strrpos($js, '}') + 1 - $at), true)['subjects'];
        foreach (['g6-arabic', 'g8-arabic', 'g6-english', 'g6-science', 'g8-science', 'g4-math', 'g3-math', 'g3-arabic'] as $k) {
            $ids = array_map(fn ($id) => SchoolTasks::siteLesson($k, $id), array_merge(...array_map(fn ($u) => array_column($u['les'], 'id'), SchoolTasks::bank($k))) ?: []);
            $this->assertSame([], array_values(array_diff($ids, array_column($site[$k]['l'], 0))), $k);
        }
    }
}
