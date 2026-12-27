<?php

namespace Tests\Feature;

use App\Support\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/** Every lesson goes into the database and comes back letter for letter; importing again is safe; nothing is ever deleted. */
class SiteContentTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = sys_get_temp_dir().'/bustan-content-'.bin2hex(random_bytes(6));
        File::makeDirectory($this->dir);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    /** A small file with the things that are easy to lose: key order, tashkeel, an emoji, slashes, U+2028, big and small numbers. */
    private function lessons(): array
    {
        return [
            'U1L1' => ['{"t":"الجَمْعُ","id":"U1L1","z":1,"a":[1.5,0.1,1e+21,null,true],"h":"<b>½ \\\\ / \\"</b>"}', null],
            'u1l1' => ["{\"id\":\"u1l1\",\"t\":\"🌳 x\u{2028}y\"}", '{"qbank":[{"q":"٣+٤","a":7}]}'],
            'U1L2' => ['{"id":"U1L2","t":"الطَّرْح"}', null],
        ];
    }

    private function snapshot(array $lessons, ?callable $break = null, string $unitTitle = 'الوحدة ١'): string
    {
        $enc = fn ($row) => json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS)."\n";
        $rows = [
            ['t' => 'subject', 'key' => 'g4-math', 'grade' => 4, 'subject' => 'math', 'shape' => 'UNITS', 'sort' => 0, 'data' => '{"UNITS":[{"$unit":"U1"}]}'],
            ['t' => 'unit', 'subject' => 'g4-math', 'id' => 'U1', 'title' => $unitTitle, 'part' => null, 'sort' => 0, 'data' => '{"id":"U1","les":[]}'],
        ];
        $i = 0;
        foreach ($lessons as $id => [$payload, $attached]) {
            $rows[] = ['t' => 'lesson', 'key' => 'g4-math/'.$id, 'subject' => 'g4-math', 'unit' => $i ? 'U1' : null, 'id' => $id, 'kind' => 'lesson', 'title' => 'درس '.$id, 'page' => $i ? '12' : null,
                'sort' => $i++, 'payload' => $payload, 'attached' => $attached, 'hash' => hash('sha256', $payload."\n".$attached), 'review' => 'sha256:'.hash('sha256', $payload)];
        }
        $rows = $break ? $break($rows) : $rows;
        $body = $enc(['t' => 'head', 'schema' => 'bustan-content/1', 'subjects' => 1, 'units' => 1, 'lessons' => count($lessons)]).implode('', array_map($enc, $rows));
        $file = $this->dir.'/'.bin2hex(random_bytes(4)).'.ndjson.gz';
        file_put_contents($file, gzencode($body.json_encode(['t' => 'end', 'sha256' => hash('sha256', $body)])."\n"));

        return $file;
    }

    private function text(string $file): string
    {
        return gzdecode(file_get_contents($file));
    }

    private function dump(): array
    {
        return array_map(fn ($t) => DB::table($t)->get()->map(fn ($r) => (array) $r)->all(), ['content_subjects', 'content_units', 'content_lessons', 'content_versions']);
    }

    public function test_the_same_file_comes_back_and_a_second_import_writes_nothing(): void
    {
        $file = $this->snapshot($this->lessons());
        $this->artisan('content:import', ['file' => $file])->expectsOutputToContain('OK lessons 3: new 3, changed 0, same 0, removed 0')->assertExitCode(0);
        $out = $this->dir.'/out.gz';
        $this->artisan('content:export', ['file' => $out])->assertExitCode(0);
        $this->assertSame($this->text($file), $this->text($out));
        $this->assertSame('{"id":"U1L2","t":"الطَّرْح"}', DB::table('content_versions')->where('lesson_key', 'g4-math/U1L2')->value('payload'));

        $before = $this->dump();
        $this->travel(1)->hours();
        $this->artisan('content:import', ['file' => $file])->expectsOutputToContain('new 0, changed 0, same 3, removed 0; other rows changed 0')->assertExitCode(0);
        $this->artisan('content:import', ['file' => $file, '--check' => true])->expectsOutputToContain('SAME')->assertExitCode(0);
        $this->assertSame($before, $this->dump());
    }

    public function test_a_changed_lesson_gets_a_new_version_and_keeps_the_old_one(): void
    {
        $this->artisan('content:import', ['file' => $this->snapshot($this->lessons())])->assertExitCode(0);
        $new = $this->lessons();
        $new['U1L2'][0] = '{"id":"U1L2","t":"الطَّرْحُ"}';
        $file = $this->snapshot($new, null, 'الوحدة الأولى');

        $before = $this->dump();
        $this->artisan('content:import', ['file' => $file, '--check' => true])->expectsOutputToContain('DIFFERENT lessons 3: new 0, changed 1, same 2, removed 0; other rows changed 1')->assertExitCode(1);
        $this->assertSame($before, $this->dump(), '--check writes nothing');

        $this->artisan('content:import', ['file' => $file])->assertExitCode(0);
        $v = DB::table('content_versions')->where('lesson_key', 'g4-math/U1L2')->orderBy('no')->get();
        $this->assertSame([[1, 'archived'], [2, 'published']], $v->map(fn ($x) => [(int) $x->no, $x->state])->all());
        $this->assertSame('{"id":"U1L2","t":"الطَّرْح"}', $v[0]->payload);
        $lesson = DB::table('content_lessons')->where('key', 'g4-math/U1L2')->first();
        $this->assertEquals([$v[1]->id, $v[1]->id, $v[0]->id], [$lesson->live_version_id, $lesson->site_version_id, $v[1]->based_on]);
        $this->assertSame(4, DB::table('content_versions')->count());
        $this->assertSame('الوحدة الأولى', DB::table('content_units')->value('title'));
    }

    public function test_what_the_admin_published_or_hid_stays(): void
    {
        $this->artisan('content:import', ['file' => $this->snapshot($this->lessons())])->assertExitCode(0);
        $id = DB::table('content_versions')->insertGetId(['lesson_key' => 'g4-math/U1L2', 'no' => 2, 'origin' => 'admin', 'state' => 'published', 'payload' => '{}', 'payload_hash' => str_repeat('a', 64), 'review_hash' => 'x']);
        DB::table('content_lessons')->where('key', 'g4-math/U1L2')->update(['live_version_id' => $id, 'hidden' => true]);
        DB::table('content_subjects')->update(['visible' => false]);

        $new = $this->lessons();
        $new['U1L2'][0] = '{"id":"U1L2","t":"جديد"}';
        $file = $this->snapshot($new);
        $this->artisan('content:import', ['file' => $file])->assertExitCode(0);
        $lesson = DB::table('content_lessons')->where('key', 'g4-math/U1L2')->first();
        $this->assertEquals([$id, 1], [$lesson->live_version_id, $lesson->hidden]);
        $this->assertEquals([1 => 'published', 2 => 'published', 3 => 'archived'], DB::table('content_versions')->where('lesson_key', 'g4-math/U1L2')->pluck('state', 'no')->all());
        $this->assertEquals(0, DB::table('content_subjects')->value('visible'));
        SiteContent::export($this->dir.'/out.gz'); // the site's own text, not the admin's
        $this->assertSame($this->text($file), $this->text($this->dir.'/out.gz'));
    }

    public function test_a_missing_lesson_is_refused_unless_allowed_and_is_never_deleted(): void
    {
        $all = $this->snapshot($this->lessons());
        $this->artisan('content:import', ['file' => $all])->assertExitCode(0);
        $less = $this->snapshot(array_diff_key($this->lessons(), ['U1L2' => 1]));
        $before = $this->dump();
        $this->artisan('content:import', ['file' => $less])->expectsOutputToContain('g4-math/U1L2')->assertExitCode(1);
        $this->assertSame($before, $this->dump());

        $this->artisan('content:import', ['file' => $less, '--allow-removed' => true])->expectsOutputToContain('removed 1')->assertExitCode(0);
        $this->assertNotNull(DB::table('content_lessons')->where('key', 'g4-math/U1L2')->value('removed_at'));
        $this->assertSame(3, DB::table('content_versions')->count());
        SiteContent::export($this->dir.'/out.gz');
        $this->assertSame($this->text($less), $this->text($this->dir.'/out.gz'));

        $this->artisan('content:import', ['file' => $all])->assertExitCode(0); // it is back, with its version
        $this->assertNull(DB::table('content_lessons')->where('key', 'g4-math/U1L2')->value('removed_at'));
        $this->assertSame(3, DB::table('content_versions')->count());
    }

    public function test_a_damaged_file_changes_nothing(): void
    {
        $good = $this->snapshot($this->lessons());
        $cut = $this->dir.'/cut.gz';
        file_put_contents($cut, gzencode(implode("\n", array_slice(explode("\n", $this->text($good)), 0, 5))."\n"));
        $edited = $this->dir.'/edited.gz';
        file_put_contents($edited, gzencode(str_replace('الطَّرْح', 'الطرح', $this->text($good))));
        $bad = [
            $cut, $edited, $this->dir.'/none.gz',
            $this->snapshot($this->lessons(), function ($r) { $r[3]['payload'] = '{"other":1}'; return $r; }),
            $this->snapshot($this->lessons(), function ($r) { $r[3]['unit'] = 'U9'; return $r; }),
            $this->snapshot($this->lessons(), function ($r) { $r[4] = $r[3]; return $r; }),
            $this->snapshot($this->lessons(), function ($r) { unset($r[4]); return $r; }),
            $this->snapshot($this->lessons(), function ($r) { $r[0]['data'] = '{'; return $r; }),
            $this->snapshot($this->lessons(), function ($r) { $r[2]['more'] = 1; return $r; }),
        ];
        foreach ($bad as $i => $file) {
            $this->artisan('content:import', ['file' => $file])->assertExitCode(1);
            $this->assertSame([[], [], [], []], $this->dump(), "file $i");
        }
        // stored text that would not read back is undone too: two lessons with the same place in the order
        $swap = $this->snapshot($this->lessons(), function ($r) { [$r[2], $r[3]] = [$r[3], $r[2]]; return $r; });
        $this->artisan('content:import', ['file' => $swap])->expectsOutputToContain('Nothing was kept')->assertExitCode(1);
        $this->assertSame([[], [], [], []], $this->dump());
    }

    /** The real thing: all the lessons of the site, through the database and back. */
    public function test_every_lesson_of_the_site_comes_back_letter_for_letter(): void
    {
        $node = (new ExecutableFinder)->find('node');
        if (! $node) {
            $this->assertFalse((bool) getenv('CI'), 'node is needed in CI');
            $this->markTestSkipped('node is not installed');
        }
        $file = $this->dir.'/site.gz';
        (new Process([$node, base_path('../tools/content-snapshot.cjs'), $file], null, null, null, 120))->mustRun();
        $total = json_decode(file_get_contents(base_path('../content/review/registry.json')), true)['totals']['lessons'];
        $this->assertGreaterThan(1900, $total);
        $this->artisan('content:import', ['file' => $file])->expectsOutputToContain("OK lessons $total: new $total, changed 0")->assertExitCode(0);
        $this->artisan('content:import', ['file' => $file])->expectsOutputToContain("new 0, changed 0, same $total, removed 0; other rows changed 0")->assertExitCode(0);
        $this->artisan('content:export', ['file' => $this->dir.'/out.gz'])->assertExitCode(0);
        $this->assertTrue($this->text($file) === $this->text($this->dir.'/out.gz'), 'the exported file is the imported one');
        $this->assertSame($total, DB::table('content_lessons')->whereColumn('live_version_id', 'site_version_id')->count());
        $this->assertSame($total, DB::table('content_versions')->where('state', 'published')->count());
    }
}
