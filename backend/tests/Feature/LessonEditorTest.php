<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\User;
use App\Support\LessonDrafts;
use App\Support\LessonForm;
use App\Support\LiveContent;
use App\Support\MediaLibrary;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Editing a lesson of every shape: what is saved, what is refused, what children get, and the way back. */
class LessonEditorTest extends TestCase
{
    use RefreshDatabase;

    private string $root;

    private User $admin;

    /** subject => [shape, kind, lesson id, its unit, payload, attached] */
    private const LESSONS = [
        'g1-math' => ['G1_COURSE', 'lesson', 'm-1', 'U1', '{"id":"m-1","title":"العدد ٣","goal":"أعدّ","page":7,"steps":[{"text":"هذه ثلاثة.","say":"ثَلَاثَة","scene":{"type":"count","count":3,"item":"apple"}}],"tasks":[{"prompt":"كم تفاحة؟","say":"كَمْ تُفَّاحَةً؟","scene":{"type":"count","count":3,"item":"apple"},"choices":[{"label":"٢","say":"اثنان","scene":{"type":"symbol","value":"٢"}},{"label":"٣","say":"ثلاثة","scene":{"type":"symbol","value":"٣"}}],"answer":1,"explain":"أعدّ: ٣."},{"prompt":"ضع في السلة: ٢","kind":"build","answer":2,"explain":"اثنان."},{"prompt":"أستمع وأختار.","say":"رَ","listen":true,"choices":[{"label":"رَ"},{"label":"بَ"}],"answer":0,"explain":"رَ"}],"mergedInto":null}', null],
        'g3-math' => ['G3', 'lesson', 'm1', 'u1', '{"id":"m1","t":"الجمع","pg":4,"goals":["أجمع"],"steps":[{"h":"نجمع","say":"m1s1","b":"<p>العدد <b>٥</b></p><div class=\"big-ex\">2 + 3 = 5</div><svg viewBox=\"0 0 9 9\"><path d=\"M0 0h9\"/></svg>","ck":{"q":"كم ٢ + ٣؟","o":["٥","٦"],"a":0,"ex":"خمسة"}}],"qs":[{"q":"كم <b>١</b> + ١؟","o":["٢","٣","٤"],"a":0,"ex":"اثنان","html":1}],"gen":"add"}', null],
        'g4-science' => ['UNITS', 'lesson', 'U1L1', 'U1', '{"id":"U1L1","t":"الماء","pg":1005,"pts":["الماء سائل","الثلج صلب"],"terms":[["التبخّر","تحوّل السائل إلى غاز"]],"facts":[["الماء غاز",0]],"ex":[["مثال","حلّ"]],"bq":[["ما الماء؟","سائل",1006]],"bmc":[["الثلج:",["صلب","سائل"],0,1007,"img/x.webp"]],"img":[1005],"gen":"mat"}', '{"qbank":[{"q":"البخار:","o":["غاز","صلب"],"a":0,"ex":"غاز","src":"ai"}],"note":"x"}'],
        'g6-arabic' => ['UNITS', 'section', 'P1U1:poem', 'P1U1', '{"section":{"t":"قصيدة","pg":8,"verses":[["صدر أول","عجز أول"],["صدر ثانٍ","عجز ثانٍ"]],"voc":[["كلمة","معناها"]]}}', null],
        'g6-math' => ['CURR', 'lesson', 'S1-1-1', 'S1U1', '{"item":{"id":"S1-1-1","number":1,"title":"القسمة","page":5,"skills":[{"id":"S1-1-1-a","text":"أقسم"}],"prerequisites":["P01"]},"content":{"t":"فكرة","ex":[["6 ÷ 2","3"]],"pg":"4–8","r":["قاعدة"],"err":[["خطأ","صواب"]],"tools":["div"]}}', null],
        'g6-english' => ['ENC', 'unit', 'U1', 'U1', '{"unit":{"id":"U1","n":1,"title":"At school","page":4,"vocab":[{"en":"book","ar":"كتاب","ex":"I have a book.","pos":"n","audio":"a1"},{"en":"pen","ar":"قلم","ex":"","pos":"n","audio":""},{"en":"desk","ar":"مكتب","ex":"","pos":"n","audio":""},{"en":"door","ar":"باب","ex":"","pos":"n","audio":""},{"en":"map","ar":"خريطة","ex":"","pos":"n","audio":""}],"dialogues":[{"title":"Hello","lines":[{"sp":"Amy","en":"Hi!","g":"f"},{"sp":"Ben","en":"Hello!","g":"m"},{"sp":"Amy","en":"Bye!","g":"f"}]}],"texts":[{"title":"Text","en":"One.\n\nTwo."}],"grammar":[{"title":"Be","ar":"شرح","examples":["This is a book."]}],"sentences":[{"en":"I am here.","ar":""}],"seeds":[{"type":"meaning_mcq","prompt":"book","answer":"كتاب","distractors":["قلم","مكتب","باب"]},{"type":"gap_fill","prompt":"I have a _____.","answer":"book"},{"type":"meaning_mcq","prompt":"pen","answer":"قلم","distractors":["كتاب","مكتب","باب"]},{"type":"dialogue_order","lines":["Hi!","Hello!","Bye!"]},{"type":"grammar_reorder","prompt":"a / is / book / This","answer":"This is a book."}]},"content":{"number":1,"title":"At school","page":4,"vocabulary":[{"word":"book","arabic":"كتاب","example":"I have a book.","source":"p4"},{"word":"pen","arabic":"قلم","example":"","source":"p4"},{"word":"desk","arabic":"مكتب","example":"","source":"p4"},{"word":"door","arabic":"باب","example":"","source":"p4"},{"word":"map","arabic":"خريطة","example":"","source":"p4"}],"dialogues":[{"title":"Hello","lines":[{"speaker":"Amy","gender":"f","gender_verified":true,"text":"Hi!"},{"speaker":"Ben","gender":"m","gender_verified":true,"text":"Hello!"},{"speaker":"Amy","gender":"f","gender_verified":true,"text":"Bye!"}]}],"texts":[{"title":"Text","paragraphs":["One.","Two."]}],"grammar":[{"title":"Be","explanation":"شرح","examples":["This is a book."]}],"sentences":["I am here."],"seeds":[{"type":"meaning_mcq","prompt":"book","answer":"كتاب","distractors":["قلم","مكتب","باب"]},{"type":"gap_fill","prompt":"I have a _____.","answer":"book"},{"type":"meaning_mcq","prompt":"pen","answer":"قلم","distractors":["كتاب","مكتب","باب"]},{"type":"dialogue_order","lines":["Hi!","Hello!","Bye!"]},{"type":"grammar_reorder","prompt":"a / is / book / This","answer":"This is a book."}]}}', null],
        'g3-arabic' => ['G3', 'basic', 'letters', null, '{"id":"letters","t":"الحروف","d":"وصف","ic":"book","ask":"ما الحرف؟","cards":[["أ","ألف"],["ب","باء"],["ت","تاء"],["ث","ثاء"]],"ex":{"أ":"شرح أ","ب":"شرح ب","ت":"شرح ت","ث":"شرح ث"}}', null],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/bustan-edit-'.bin2hex(random_bytes(6));
        File::makeDirectory($this->root);
        config(['app.static_root' => $this->root]);
        $this->admin = User::factory()->create();
        $this->admin->setRole('admin');
        $this->admin->save();
        $now = ['created_at' => now(), 'updated_at' => now()];
        $sort = 0;
        foreach (self::LESSONS as $key => [$shape, $kind, $id, $unit, $payload, $attached]) {
            DB::table('content_subjects')->insert(['key' => $key, 'grade' => (int) $key[1], 'subject' => substr($key, 3), 'shape' => $shape, 'sort' => $sort++, 'data' => '{}'] + $now);
            $first = DB::table('content_units')->insertGetId(['subject_key' => $key, 'local_id' => $unit ?? 'u0', 'title' => 'الوحدة', 'part' => '1', 'sort' => 0] + $now);
            $this->lesson($key, $id, $unit ? $first : null, $kind, $payload, $attached);
            // A second lesson, so that one can be hidden.
            $other = DB::table('content_units')->insertGetId(['subject_key' => $key, 'local_id' => 'other', 'title' => 'أخرى', 'part' => '1', 'sort' => 1] + $now);
            $this->lesson($key, 'other', $other, $kind, '{"id":"other","t":"آخر"}', null);
        }
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->root);
        parent::tearDown();
    }

    private function lesson(string $key, string $id, ?int $unit, string $kind, string $payload, ?string $attached): void
    {
        $now = ['created_at' => now(), 'updated_at' => now()];
        DB::table('content_lessons')->insert(['key' => "$key/$id", 'subject_key' => $key, 'unit_id' => $unit, 'local_id' => $id, 'kind' => $kind, 'title' => 'درس '.$id, 'sort' => $id === 'other' ? 1 : 0] + $now);
        $v = DB::table('content_versions')->insertGetId(['lesson_key' => "$key/$id", 'no' => 1, 'origin' => 'site', 'state' => 'published', 'payload' => $payload, 'attached' => $attached,
            'payload_hash' => hash('sha256', $payload."\n".$attached), 'review_hash' => 'x'] + $now);
        DB::table('content_lessons')->where('key', "$key/$id")->update(['site_version_id' => $v, 'live_version_id' => $v]);
    }

    /** Lessons that were added in the test, by subject: the helpers below then speak of them. */
    private array $added = [];

    private function id(string $key): string
    {
        return $this->added[$key] ?? self::LESSONS[$key][2];
    }

    private function find(string $key): object
    {
        return LessonDrafts::find($key, $this->id($key));
    }

    /** The form as the page has it now. */
    private function form(string $key, ?int $version = null): array
    {
        $l = $this->find($key);
        $out = [];
        foreach (LessonForm::model(LessonDrafts::content($l, LessonDrafts::version($l, $version ?? LessonDrafts::current($l))), $l->shape) as $s) {
            $out[$s['path']] = json_decode(json_encode($s['value']), true);
        }

        return $out;
    }

    private function url(string $key, string $more = ''): string
    {
        return "/admin/manage/lessons/$key/edit/".$this->id($key).$more;
    }

    /** Saves the form after $change. */
    private function save(string $key, callable $change, ?int $from = null, ?int $seen = null)
    {
        $now = LessonDrafts::current($this->find($key));
        $form = $this->form($key, $from);
        $change($form);

        return $this->actingAs($this->admin)->postJson($this->url($key), ['from' => $from ?? $now, 'seen' => $seen ?? $from ?? $now, 'data' => json_encode($form, JSON_UNESCAPED_UNICODE)]);
    }

    /** The lesson as saved in the newest version. */
    private function stored(string $key): object
    {
        $l = $this->find($key);
        $v = LessonDrafts::version($l, LessonDrafts::current($l));
        $this->assertSame(hash('sha256', $v->payload."\n".$v->attached), $v->payload_hash);

        return json_decode($v->payload);
    }

    /** What children get for this lesson, or null if it is the site's own. */
    private function live(string $key): ?object
    {
        $f = $this->root.'/'.LiveContent::path($key);
        if (! is_file($f)) {
            return null;
        }
        $this->assertSame(1, preg_match('/^window\.BUSTAN_LIVE&&BUSTAN_LIVE\("[^"]+",\d+,"([^"]+)",(".*")\);$/mu', file_get_contents($f), $m));
        $this->assertSame($m[1], LiveContent::hash(json_decode($m[2])));

        return json_decode(json_decode($m[2]))->lessons->{$this->id($key)} ?? null;
    }

    public static function edits(): array
    {
        return [
            'grades 1 and 2' => ['g1-math', function (&$f) {
                $f['title'] = 'العدد أربعة';
                $f['tasks'][0]['v']['*']['o'][0]['v'] = '٤';
                $f['tasks'][0]['v']['*']['a'] = 0;
            }, function ($t, $p) {
                $t->assertSame(['العدد أربعة', '٤', '٤', 0], [$p->title, $p->tasks[0]->choices[0]->label, $p->tasks[0]->choices[0]->scene->value, $p->tasks[0]->answer]);
                $t->assertSame([3, 2, 'build'], [$p->tasks[0]->scene->count, $p->tasks[1]->answer, $p->tasks[1]->kind]);
            }],
            'grade 3' => ['g3-math', function (&$f) {
                $f['steps'][0]['v']['b'] = str_replace('</p>', ' وأكثر</p><p>فقرة <b>جديدة</b></p>', $f['steps'][0]['v']['b']);
                $f['qs'][] = ['i' => null, 'v' => ['q' => 'كم ٢ + ٢؟', '*' => ['o' => [['i' => null, 'v' => '٤'], ['i' => null, 'v' => '٥']], 'a' => 0], 'ex' => 'أربعة']];
            }, function ($t, $p) {
                $t->assertSame('<p>العدد <b>٥</b> وأكثر</p><p>فقرة <b>جديدة</b></p><div class="big-ex">2 + 3 = 5</div><svg viewBox="0 0 9 9"><path d="M0 0h9"/></svg>', $p->steps[0]->b);
                $t->assertSame(['m1s1', 'add', 'كم ٢ + ٢؟', ['٤', '٥'], 0], [$p->steps[0]->say, $p->gen, $p->qs[1]->q, $p->qs[1]->o, $p->qs[1]->a]);
            }],
            'cards of the basics' => ['g3-arabic', function (&$f) {
                $f['cards'][0]['v'][0] = 'إ';
                $f['cards'] = array_reverse($f['cards']);
            }, function ($t, $p) {
                $t->assertSame([['ث', 'ثاء'], ['ت', 'تاء'], ['ب', 'باء'], ['إ', 'ألف']], $p->cards);
                $t->assertSame(['ث' => 'شرح ث', 'ت' => 'شرح ت', 'ب' => 'شرح ب', 'إ' => 'شرح أ'], (array) $p->ex);
            }],
            'grades 4 to 8' => ['g4-science', function (&$f) {
                $f['bmc'] = [['i' => null, 'v' => [0 => 'الهواء:', '*' => ['o' => [['i' => null, 'v' => 'غاز'], ['i' => null, 'v' => 'سائل']], 'a' => 0], 3 => 1009]], $f['bmc'][0]];
                $f['facts'][0]['v'][1] = 1;
                $f['@bank'][0]['v']['q'] = 'بخار الماء:';
            }, function ($t, $p) {
                $t->assertSame([['الهواء:', ['غاز', 'سائل'], 0, 1009], ['الثلج:', ['صلب', 'سائل'], 0, 1007, 'img/x.webp']], $p->bmc);
                $t->assertSame([[['الماء غاز', 1]], [1005]], [$p->facts, $p->img]);
            }],
            'Arabic of grades 6 and 8' => ['g6-arabic', function (&$f) {
                $f['section.verses'] = [$f['section.verses'][1], $f['section.verses'][0]];
                $f['section.t'] = 'قصيدة الوطن';
            }, fn ($t, $p) => $t->assertSame(['قصيدة الوطن', [['صدر ثانٍ', 'عجز ثانٍ'], ['صدر أول', 'عجز أول']]], [$p->section->t, $p->section->verses])],
            'math of grades 6 and 8' => ['g6-math', function (&$f) {
                $f['item.title'] = 'قسمة الأعداد';
                $f['item.skills'][0]['v']['text'] = 'أقسم عددين';
                $f['content.ex'][0]['v'][1] = 'ثلاثة';
            }, fn ($t, $p) => $t->assertSame(['قسمة الأعداد', 'S1-1-1-a', 'أقسم عددين', 'ثلاثة', '4–8', ['P01']], [$p->item->title, $p->item->skills[0]->id, $p->item->skills[0]->text, $p->content->ex[0][1], $p->content->pg, $p->item->prerequisites])],
            'English of grades 6 and 8' => ['g6-english', function (&$f) {
                $f['unit.vocab'][0]['v'] = ['en' => 'notebook', 'ar' => 'دفتر', 'ex' => 'I have a notebook.'];
                array_splice($f['unit.vocab'], 1, 1);
                $f['unit.dialogues'][0]['v']['lines'][2]['v']['en'] = 'Goodbye!';
                $f['unit.grammar'][0]['v']['examples'][0]['v'] = 'This is my new book.';
                $f['unit.texts'][0]['v']['en'] = "One.\n\nThree.";
            }, function ($t, $p) {
                $t->assertSame(['notebook', 'دفتر', 'I have a notebook.', 'p4'], [$p->content->vocabulary[0]->word, $p->content->vocabulary[0]->arabic, $p->content->vocabulary[0]->example, $p->content->vocabulary[0]->source]);
                $t->assertSame(['notebook', 'desk', 'door', 'map'], array_column($p->content->vocabulary, 'word'));
                $t->assertSame(['One.', 'Three.'], $p->content->texts[0]->paragraphs);
                $t->assertSame([true, 'Goodbye!'], [$p->content->dialogues[0]->lines[2]->gender_verified, $p->content->dialogues[0]->lines[2]->text]);
                $s = $p->unit->seeds;
                $t->assertSame(['notebook', 'دفتر'], [$s[0]->prompt, $s[0]->answer]);
                $t->assertSame(['I have a _____.', 'notebook'], [$s[1]->prompt, $s[1]->answer]);
                $t->assertCount(4, $s, 'the question of the removed word is gone');
                $t->assertSame(['Hi!', 'Hello!', 'Goodbye!'], $s[2]->lines);
                $words = explode(' / ', $s[3]->prompt);
                sort($words);
                $t->assertSame([['This', 'book', 'is', 'my', 'new'], 'This is my new book.'], [$words, $s[3]->answer]);
                $t->assertEquals($s, $p->content->seeds);
            }],
        ];
    }

    #[DataProvider('edits')]
    public function test_a_lesson_of_every_shape_is_edited_published_and_put_back(string $key, callable $change, callable $check): void
    {
        $site = $this->stored($key);
        $this->actingAs($this->admin)->get($this->url($key))->assertOk()->assertSee('le-data', false);

        // Nothing changed: no new version.
        $this->save($key, fn () => null)->assertOk()->assertJson(['draft' => 0, 'changes' => null]);
        $this->assertSame(1, DB::table('content_versions')->where('lesson_key', $this->find($key)->key)->count());

        $r = $this->save($key, $change)->assertOk();
        $this->assertNotEmpty($r->json('changes'));
        $check($this, $this->stored($key));
        $this->assertNull($this->live($key), 'a draft does not reach children');
        $draft = $r->json('draft');
        $this->assertSame($r->json('version'), $draft);
        // Saving it again as it is keeps the same version.
        $this->save($key, fn () => null)->assertOk()->assertJson(['version' => $draft]);
        $this->get($this->url($key))->assertOk()->assertSee('مسودة لم تُنشر');
        $this->get('/admin/manage/lessons?subject='.$key)->assertOk()->assertSee('مسودة');

        $this->post($this->url($key, '/publish'), ['version' => $draft])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertEquals($this->stored($key), $this->live($key)->data);
        $check($this, $this->live($key)->data);
        $this->assertSame([null, 'published'], [$this->find($key)->draft_version_id, DB::table('content_versions')->where('id', $draft)->value('state')]);
        $this->assertSame(1, ActivityLog::where('action', 'content.publish')->count());

        $this->post("/admin/manage/lessons/$key/original", ['seen' => LiveContent::active($key)->id])->assertSessionHasNoErrors();
        $this->assertNull($this->live($key));
        $this->assertEquals($site, $this->stored($key));
        // The edited version is still there, and can be taken again.
        $this->post($this->url($key, '/take'), ['seen' => LessonDrafts::current($this->find($key)), 'version' => $draft])->assertSessionHasNoErrors();
        $check($this, $this->stored($key));
        $this->assertNull($this->live($key));
    }

    public function test_the_extra_questions_are_kept_with_the_lesson(): void
    {
        $r = $this->save('g4-science', function (&$f) {
            $f['@bank'][0]['v']['*']['o'][1]['v'] = 'صلب جدًا';
        })->assertOk();
        $this->assertStringContainsString('أسئلة إضافية', $r->json('changes.0.at'));
        $this->post($this->url('g4-science', '/publish'), ['version' => $r->json('version')]);
        $this->assertEquals([(object) ['q' => 'البخار:', 'o' => ['غاز', 'صلب جدًا'], 'a' => 0, 'ex' => 'غاز', 'src' => 'ai']], $this->live('g4-science')->qbank);
        $l = $this->find('g4-science');
        $this->assertSame('x', json_decode(LessonDrafts::version($l, (int) $l->live_version_id)->attached)->note);
    }

    public function test_a_save_from_an_old_page_is_refused_and_shows_the_other_one(): void
    {
        $start = LessonDrafts::current($this->find('g4-science'));
        $first = $this->save('g4-science', function (&$f) {
            $f['t'] = 'الماء والهواء';
        })->json('version');

        $r = $this->save('g4-science', function (&$f) {
            $f['pts'][0]['v'] = 'الماء سائل شفاف';
        }, $start)->assertStatus(409);
        $this->assertSame([$first, $this->admin->name], [$r->json('conflict.version'), $r->json('conflict.by')]);
        $this->assertIsString($r->json('conflict.when'));
        $this->assertSame([['at' => 'عنوان الدرس', 'kind' => 'changed', 'before' => 'الماء', 'after' => 'الماء والهواء']], $r->json('conflict.changes'));
        $this->assertSame('الماء والهواء', $this->stored('g4-science')->t, 'nothing was saved');

        // Seen, and theirs is wanted: it is saved, and the other one stays as an earlier version.
        $this->save('g4-science', function (&$f) {
            $f['pts'][0]['v'] = 'الماء سائل شفاف';
        }, $start, $first)->assertOk();
        $this->assertSame(['الماء', 'الماء سائل شفاف'], [$this->stored('g4-science')->t, $this->stored('g4-science')->pts[0]]);
        $this->assertSame('archived', DB::table('content_versions')->where('id', $first)->value('state'));

        // Publishing, taking and leaving are refused from an old page too.
        $this->post($this->url('g4-science', '/publish'), ['version' => $first])->assertSessionHasErrors('lesson');
        $this->post($this->url('g4-science', '/take'), ['seen' => $first])->assertSessionHasErrors('lesson');
        $this->assertNull($this->live('g4-science'));
        $this->post($this->url('g4-science', '/take'), ['seen' => LessonDrafts::current($this->find('g4-science'))])->assertSessionHasNoErrors();
        $this->assertSame($start, LessonDrafts::current($this->find('g4-science')));
    }

    public static function mistakes(): array
    {
        $q = ['i' => null, 'v' => [0 => 'سؤال', '*' => ['o' => [['i' => null, 'v' => 'أ'], ['i' => null, 'v' => 'ب']], 'a' => 0], 3 => 5]];

        return [
            'an empty title' => ['g4-science', 't', fn (&$f) => $f['t'] = '  '],
            'a tag in a plain text' => ['g4-science', 'pts.1', fn (&$f) => $f['pts'][1]['v'] = 'x<script>alert(1)</script>'],
            'a title that is too long' => ['g4-science', 't', fn (&$f) => $f['t'] = str_repeat('ا', 161)],
            'the same option twice' => ['g4-science', 'bmc.0.*.1', fn (&$f) => $f['bmc'][0]['v']['*']['o'][1]['v'] = ' صلب '],
            'an empty option' => ['g4-science', 'bmc.0.*.1', fn (&$f) => $f['bmc'][0]['v']['*']['o'][1]['v'] = ''],
            'one option' => ['g4-science', 'bmc.0.*', fn (&$f) => array_pop($f['bmc'][0]['v']['*']['o'])],
            'no right answer' => ['g4-science', 'bmc.0.*', fn (&$f) => $f['bmc'][0]['v']['*']['a'] = -1],
            'a page that is not in the book' => ['g4-science', 'pg', fn (&$f) => $f['pg'] = 1900],
            'no page' => ['g4-science', 'pg', fn (&$f) => $f['pg'] = null],
            'an empty list' => ['g4-science', 'pts', fn (&$f) => $f['pts'] = []],
            'the same question twice' => ['g4-science', 'bmc.2', fn (&$f) => array_push($f['bmc'], $q, $q)],
            'an item that is not in the lesson' => ['g4-science', 'pts', fn (&$f) => $f['pts'][0]['i'] = 9],
            'an item used twice' => ['g4-science', 'pts', fn (&$f) => $f['pts'][1]['i'] = 0],
            'a missing part' => ['g4-science', 'terms', function (&$f) {
                unset($f['terms']);
            }],
            'skills of a lesson are fixed' => ['g6-math', 'item.skills', fn (&$f) => $f['item.skills'][] = ['i' => null, 'v' => ['text' => 'مهارة']]],
            'a new question without its text' => ['g3-math', 'qs.1.q', fn (&$f) => $f['qs'][] = ['i' => null, 'v' => ['q' => '', '*' => $q['v']['*'], 'ex' => 'x']]],
            'a new question without its options' => ['g4-science', 'bmc.1.*.1', fn (&$f) => $f['bmc'][] = ['i' => null, 'v' => [0 => 'جديد', '*' => ['o' => [['i' => 0, 'v' => 'أ'], ['i' => 1, 'v' => '']], 'a' => 0], 3 => 5]]],
            'a script in a rich text' => ['g3-math', 'steps.0.b', fn (&$f) => $f['steps'][0]['v']['b'] .= '<img src=x onerror=alert(1)>'],
            'an attribute on a known tag' => ['g3-math', 'steps.0.b', fn (&$f) => $f['steps'][0]['v']['b'] = '<p onclick="x()">نص</p>'],
            'an open tag' => ['g3-math', 'steps.0.b', fn (&$f) => $f['steps'][0]['v']['b'] = '<p>نص<b>ناقص</p>'],
            'half a tag' => ['g3-math', 'steps.0.b', fn (&$f) => $f['steps'][0]['v']['b'] = '<p>نص</p><svg onload=x'],
            'an empty rich text' => ['g3-math', 'steps.0.b', fn (&$f) => $f['steps'][0]['v']['b'] = '<p> </p>'],
        ];
    }

    #[DataProvider('mistakes')]
    public function test_a_mistake_is_named_where_it_is_and_nothing_is_saved(string $key, string $at, callable $change): void
    {
        $r = $this->save($key, $change)->assertStatus(422);
        $this->assertSame([$at], array_keys($r->json('errors')));
        $this->assertSame(1, DB::table('content_versions')->where('lesson_key', $this->find($key)->key)->count());
        $this->assertNull($this->find($key)->draft_version_id);
    }

    /** A picture or a recording that is on the site. */
    private function onSite(string $path, int $w = 60, int $h = 40): string
    {
        File::ensureDirectoryExists(dirname($this->root.'/'.$path));
        file_put_contents($this->root.'/'.$path, str_ends_with($path, '.mp3') ? self::MP3 : self::png($w, $h));
        MediaLibrary::index(true);

        return $path;
    }

    private const MP3 = "ID3\x04\0\0\0\0\0\0\xff\xfb\x90\x64 a recording";

    private static function png(int $w, int $h): string
    {
        $part = fn (string $t, string $d) => pack('N', strlen($d)).$t.$d.pack('N', crc32($t.$d));

        return "\x89PNG\r\n\x1a\n".$part('IHDR', pack('NNC5', $w, $h, 8, 0, 0, 0, 0)).$part('IDAT', gzcompress(str_repeat("\0".str_repeat("\x99", $w), $h))).$part('IEND', '');
    }

    public static function pictures(): array
    {
        $new = 'media/u/new.png';

        return [
            'a picture with a question, and book pages' => ['g4-science', function (&$f) use ($new) {
                $f['bmc'][0]['v'][4] = $new;
                $f['img'] = [['i' => 0, 'v' => ['p' => 1005, 'f' => $new]], ['i' => null, 'v' => ['p' => 1006, 'f' => '']]];
            }, fn ($t, $p) => $t->assertSame(['../../media/u/new.png', [[1005, '../../media/u/new.png'], 1006]], [$p->bmc[0][4], $p->img])],
            'a picture in place of a drawing' => ['g1-math', function (&$f) use ($new) {
                $f['steps'][0]['v']['scene'] = ['f' => $new, 'alt' => 'ثلاث تفاحات'];
            }, fn ($t, $p) => $t->assertEquals((object) ['type' => 'photo', 'src' => '../../media/u/new.png', 'alt' => 'ثلاث تفاحات', 'w' => 60, 'h' => 40, 'was' => (object) ['type' => 'count', 'count' => 3, 'item' => 'apple']], $p->steps[0]->scene)],
            'a picture inside a rich text' => ['g3-math', function (&$f) {
                $f['steps'][0]['v']['b'] .= '<img class="g3-pic" src="../../media/u/new.png" alt="تفاح" loading="lazy">';
            }, fn ($t, $p) => $t->assertStringEndsWith('<img class="g3-pic" src="../../media/u/new.png" alt="تفاح" loading="lazy">', $p->steps[0]->b)],
        ];
    }

    #[DataProvider('pictures')]
    public function test_a_picture_is_put_in_a_lesson_and_taken_out_again(string $key, callable $change, callable $check): void
    {
        $this->onSite('media/u/new.png');
        array_map($this->onSite(...), ['g4/science/bookimg/p1005.webp', 'g4/science/bookimg/p1006.webp', 'g4/science/img/x.webp']);
        $site = $this->stored($key);
        $draft = $this->save($key, $change)->assertOk()->json('version');
        $check($this, $this->stored($key));
        $this->save($key, fn () => null)->assertOk()->assertJson(['version' => $draft]);
        $this->post($this->url($key, '/publish'), ['version' => $draft])->assertSessionHasNoErrors();
        $check($this, $this->live($key)->data);

        // Out again: the drawing, the page and the text are the site's own once more.
        $was = $this->form($key, (int) $this->find($key)->site_version_id);
        $this->save($key, fn (&$f) => $f = $was)->assertOk();
        $this->assertEquals($site, $this->stored($key));
    }

    public function test_the_pictures_beside_a_lesson_reach_children(): void
    {
        $this->onSite('g6/math/bookimg/a.png', 30, 30);
        $this->onSite('media/u/new.png');
        $r = $this->save('g6-math', function (&$f) {
            $f['@pics'] = [['i' => null, 'v' => ['f' => 'media/u/new.png', 'p' => 5]], ['i' => null, 'v' => ['f' => 'g6/math/bookimg/a.png', 'p' => 6]]];
        })->assertOk();
        $this->assertSame(['added', 'added'], array_column($r->json('changes'), 'kind'));
        $this->post($this->url('g6-math', '/publish'), ['version' => $r->json('version')])->assertSessionHasNoErrors();
        $pics = $this->live('g6-math')->pics;
        $this->assertSame([['../../../media/u/new.png', 5, 60, 40], ['a.png', 6, 30, 30]], array_map(fn ($p) => [$p->f, $p->p, $p->w, $p->h], $pics));
        $this->assertObjectNotHasProperty('pics', (object) ($this->live('g4-science') ?? []));
    }

    public static function recordings(): array
    {
        return [
            'grades 1 and 2' => ['g1-math', ['tasks.0.prompt' => 'media/u/a.mp3', 'tasks.0.*.1' => ''], [['media/u/a.mp3', 'tasks.0.prompt'], ['', 'tasks.0.choices.1']]],
            'grade 3' => ['g3-math', ['steps.0' => 'media/u/a.mp3'], [['media/u/a.mp3', 'steps.0']]],
            'Arabic' => ['g6-arabic', ['section.verses.1' => 'media/u/a.mp3'], [['media/u/a.mp3', 1]]],
            'math of grades 6 and 8' => ['g6-math', ['content.t' => '', 'content.ex.0' => 'media/u/a.mp3'], [['', 'idea'], ['media/u/a.mp3', 'ex0']]],
            'English' => ['g6-english', ['unit.vocab.1.en' => 'media/u/a.mp3'], [['media/u/a.mp3', 'pen']]],
        ];
    }

    #[DataProvider('recordings')]
    public function test_a_recording_is_chosen_for_a_text_and_reaches_children(string $key, array $chosen, array $rows): void
    {
        $this->onSite('media/u/a.mp3');
        $data = $this->stored($key);
        $this->actingAs($this->admin)->get($this->url($key))->assertOk()->assertSee('lesson-media.js', false);
        $r = $this->save($key, fn (&$f) => $f['@sounds'] = $chosen)->assertOk();
        $this->assertSame(array_fill(0, count($chosen), 'audio'), array_column($r->json('changes'), 'media'));
        $this->assertEqualsCanonicalizing(array_values($chosen), array_column($r->json('changes'), 'after'));
        $this->assertEquals($data, $this->stored($key), 'the words of the lesson did not change');

        // A page that was open before recordings could be chosen does not send them: they stay.
        $this->save($key, fn () => null)->assertOk()->assertJson(['version' => $r->json('version')]);
        $this->post($this->url($key, '/publish'), ['version' => $r->json('version')])->assertSessionHasNoErrors();
        $this->assertEquals($rows, $this->live($key)->sounds);

        // None chosen any more: as on the site.
        $this->save($key, fn (&$f) => $f['@sounds'] = [])->assertOk();
        $l = $this->find($key);
        $this->assertSame(self::LESSONS[$key][5], LessonDrafts::version($l, LessonDrafts::current($l))->attached);
    }

    public function test_a_recording_goes_with_its_words(): void
    {
        $this->onSite('media/u/a.mp3');
        $this->save('g6-arabic', fn (&$f) => $f['@sounds'] = ['section.verses.1' => 'media/u/a.mp3'])->assertOk();
        // Moved up, from a page that does not send recordings.
        $v = $this->save('g6-arabic', fn (&$f) => $f['section.verses'] = array_reverse($f['section.verses']))->assertOk()->json('version');
        $this->post($this->url('g6-arabic', '/publish'), ['version' => $v])->assertSessionHasNoErrors();
        $this->assertSame([['media/u/a.mp3', 0]], $this->live('g6-arabic')->sounds);
        // Other words: that recording is not theirs.
        $this->save('g6-arabic', fn (&$f) => $f['section.verses'][0]['v'][0] = 'صدر آخر')->assertOk();
        $l = $this->find('g6-arabic');
        $this->assertNull(LessonDrafts::version($l, LessonDrafts::current($l))->attached);
    }

    public static function badMedia(): array
    {
        return [
            'a picture that is not on the site' => ['g4-science', 'bmc.0.4', fn (&$f) => $f['bmc'][0]['v'][4] = 'media/u/none.png'],
            'a picture from outside' => ['g4-science', 'bmc.0.4', fn (&$f) => $f['bmc'][0]['v'][4] = 'https://x.test/a.png'],
            'a path that leaves the site' => ['g4-science', 'bmc.0.4', fn (&$f) => $f['bmc'][0]['v'][4] = 'media/u/../../media/u/new.png'],
            'a recording in place of a picture' => ['g4-science', 'bmc.0.4', fn (&$f) => $f['bmc'][0]['v'][4] = 'media/u/a.mp3'],
            'a picture without its words' => ['g1-math', 'steps.0.scene', fn (&$f) => $f['steps'][0]['v']['scene'] = ['f' => 'media/u/new.png', 'alt' => ' ']],
            'another picture tag in a rich text' => ['g3-math', 'steps.0.b', fn (&$f) => $f['steps'][0]['v']['b'] .= '<img class="g3-pic" src="../../media/u/new.png" alt="x" loading="lazy" onload="x()">'],
            'a picture of a rich text that is not on the site' => ['g3-math', 'steps.0.b', fn (&$f) => $f['steps'][0]['v']['b'] .= '<img class="g3-pic" src="../../media/u/none.png" alt="x" loading="lazy">'],
            'a recording that is not on the site' => ['g6-math', 'content.t', fn (&$f) => $f['@sounds'] = ['content.t' => 'media/u/none.mp3']],
            'a picture in place of a recording' => ['g6-math', 'content.t', fn (&$f) => $f['@sounds'] = ['content.t' => 'media/u/new.png']],
            'a recording for a text that has none' => ['g6-math', 'item.title', fn (&$f) => $f['@sounds'] = ['item.title' => '']],
        ];
    }

    #[DataProvider('badMedia')]
    public function test_a_picture_or_a_recording_that_would_not_work_is_refused(string $key, string $at, callable $change): void
    {
        $this->onSite('media/u/new.png');
        $this->onSite('media/u/a.mp3');
        $r = $this->save($key, $change)->assertStatus(422);
        $this->assertSame([$at], array_keys($r->json('errors')));
        $this->assertNull($this->find($key)->draft_version_id);
    }

    public function test_files_are_sent_from_the_editor(): void
    {
        $url = $this->url('g4-science', '/media');
        $send = fn (string $kind, string $name, string $bytes) => $this->postJson($url, ['kind' => $kind, 'file' => UploadedFile::fake()->createWithContent($name, $bytes)]);
        $send('image', 'a.png', self::png(60, 40))->assertUnauthorized();
        $this->actingAs(User::factory()->create());
        $this->assertContains($send('image', 'a.png', self::png(60, 40))->status(), [302, 403]);
        $this->assertDirectoryDoesNotExist($this->root.'/media/u');

        $this->actingAs($this->admin);
        $r = $send('image', 'g4-science-U1L1.png', self::png(60, 40))->assertOk();
        $this->assertSame([60, 40], [$r->json('w'), $r->json('h')]);
        $this->assertStringStartsWith('media/u/', $r->json('path'));
        $this->assertSame(self::png(60, 40), file_get_contents($this->root.'/'.$r->json('path')));
        $this->assertSame(1, ActivityLog::where('action', 'media.upload')->count());
        $this->assertStringEndsWith('.mp3', $send('audio', 'x.mp3', self::MP3)->assertOk()->json('path'));
        // It can be used at once.
        $this->save('g4-science', fn (&$f) => $f['bmc'][0]['v'][4] = $r->json('path'))->assertOk();

        foreach ([['image', 'a.png', '<?php echo 1;'], ['image', 'a.png', self::MP3], ['audio', 'a.mp3', self::png(60, 40)], ['image', 'a.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>'],
            ['image', 'a.png', self::png(10, 10)], ['image', 'a.png', self::png(60, 40).str_repeat("\0", 3 * 1024 * 1024)], ['video', 'a.png', self::png(60, 40)]] as $bad) {
            $send(...$bad)->assertStatus(422);
        }
        $this->postJson($url, ['kind' => 'image'])->assertStatus(422);
        $this->postJson('/admin/manage/lessons/g4-science/edit/none/media', ['kind' => 'image'])->assertNotFound();
        $this->assertCount(2, File::files($this->root.'/media/u'));
    }

    public function test_what_the_editor_does_not_show_cannot_be_changed_through_it(): void
    {
        $this->save('g1-math', function (&$f) {
            $f['tasks'][0]['v']['say'] = 'x';
            $f['tasks'][0]['v']['kind'] = 'build';
            $f['tasks'][0]['v']['*']['o'][0]['scene'] = 'x';
            $f['id'] = 'm-2';
            $f['mergedInto'] = 'm-9';
        })->assertOk()->assertJson(['draft' => 0]);
        $this->assertSame(1, DB::table('content_versions')->where('lesson_key', 'g1-math/m-1')->count());
        $this->actingAs($this->admin)->postJson($this->url('g1-math'), ['from' => 1, 'seen' => 1, 'data' => 'not json'])->assertStatus(422);
        foreach (['/admin/manage/lessons/g1-math/edit/none', '/admin/manage/lessons/g9-math/edit/m-1', '/admin/manage/try/99999/g1/math/index.html'] as $u) {
            $this->get($u)->assertNotFound();
        }
    }

    public function test_the_preview_is_the_sites_own_page_with_the_draft_in_it(): void
    {
        File::makeDirectory($this->root.'/g4/science', 0755, true);
        file_put_contents($this->root.'/g4/science/index.html', '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="core.css?v=1"></head><body><a href="#/x">x</a><a href="../../">home</a><script src="content.js?v=2"></script><script src="../../live-merge.js?v=lm3"></script><script src="../../content-live/g4-science/current.js"></script><script src="https://x.test/a.js"></script></body></html>');
        DB::table('content_lessons')->where('key', 'g4-science/U1L1')->update(['hidden' => true]);
        $draft = $this->save('g4-science', function (&$f) {
            $f['t'] = 'الماء "$1" & الهواء';
        })->json('version');
        $try = "/admin/manage/try/$draft/";

        $r = $this->get($try.'g4/science/index.html')->assertOk();
        $this->assertStringContainsString('no-store', $r->headers->get('Cache-Control'));
        $html = $r->getContent();
        foreach (['href="/g4/science/core.css?v=1"', 'src="/g4/science/content.js?v=2"', 'src="/live-merge.js?v=lm3"', 'src="../../content-live/g4-science/current.js"', 'src="https://x.test/a.js"', 'href="#/x"', 'href="../../"', 'data-title="الماء &quot;$1&quot; &amp; الهواء (النسخة 2)"'] as $s) {
            $this->assertStringContainsString($s, $html);
        }
        $this->assertLessThan(strpos($html, 'core.css'), strpos($html, 'lesson-preview.js'), 'the safety script runs first');

        $js = $this->get($try.'content-live/g4-science/current.js')->assertOk()->getContent();
        preg_match('/,"([^"]+)",(".*")\);$/mu', $js, $m);
        $data = json_decode(json_decode($m[2]));
        $this->assertSame(['الماء "$1" & الهواء', []], [$data->lessons->U1L1->data->t, $data->hidden->lessons], 'shown even though it is hidden');
        $this->assertFileDoesNotExist($this->root.'/content-live/g4-science/current.js');

        $this->get($try.'g4/science/img/a.webp')->assertRedirect('/g4/science/img/a.webp');
        $this->get($try.'g4/science')->assertRedirect();
        $this->get($try.'g4/math/index.html')->assertNotFound()->assertSee('خارج المعاينة');
        $this->get($try.'admin-api/x.js')->assertNotFound();

        // A section of an Arabic unit has no title in its own text: the bar shows the lesson's name in the list.
        File::makeDirectory($this->root.'/g6/arabic', 0755, true);
        file_put_contents($this->root.'/g6/arabic/index.html', '<!doctype html><html><head></head><body></body></html>');
        $this->get('/admin/manage/try/'.LessonDrafts::current($this->find('g6-arabic')).'/g6/arabic/index.html')->assertOk()->assertSee('data-title="درس P1U1:poem (النسخة 1)"', false);
    }

    public function test_a_hidden_lesson_stays_hidden_when_it_is_published(): void
    {
        $this->actingAs($this->admin);
        $tree = LiveContent::tree('g4-science');
        $this->post('/admin/manage/lessons/g4-science', ['seen' => 0, 'units' => array_keys($tree), 'lessons' => array_map(fn ($u) => array_keys($u['lessons']), $tree), 'hidden_lessons' => ['U1L1']])->assertSessionHasNoErrors();
        $v = $this->save('g4-science', function (&$f) {
            $f['t'] = 'جديد';
        })->json('version');
        $this->post($this->url('g4-science', '/publish'), ['version' => $v])->assertSessionHasNoErrors();
        $this->assertStringContainsString('مخفي', session('status'));
        $this->assertSame(['U1L1'], LiveContent::off('g4-science'));

        // Another admin publishes an older release while a draft is open: the draft stays a draft.
        $draft = $this->save('g4-science', function (&$f) {
            $f['t'] = 'أجدد';
        })->json('version');
        $first = DB::table('content_releases')->where('subject_key', 'g4-science')->where('no', 1)->value('id');
        $this->post("/admin/manage/lessons/g4-science/releases/$first", ['seen' => LiveContent::active('g4-science')->id])->assertSessionHasNoErrors();
        $this->assertSame([$draft, null], [(int) $this->find('g4-science')->draft_version_id, $this->live('g4-science')]);
    }

    // ———— Lessons and units that the admin adds (MadeLessons.php) ————

    /** Adds a lesson; the helpers speak of it from then on. */
    private function add(string $key, array $want): string
    {
        $r = $this->actingAs($this->admin)->post("/admin/manage/lessons/$key/add", $want + ['title' => 'درس جديد'])->assertSessionHasNoErrors();

        return $this->added[$key] = substr((string) strrchr((string) $r->headers->get('Location'), '/'), 1);
    }

    /** Items of a list as the editor sends new ones. */
    private static function rows(array ...$v): array
    {
        return array_map(fn ($x) => ['i' => null, 'v' => count($x) === 1 && isset($x[0]) ? $x[0] : $x], $v);
    }

    private static function asks(int $n, string $q = 'q', string $ex = 'ex'): array
    {
        return self::rows(...array_map(fn ($i) => [$q => "كم $i + ١؟", '*' => ['o' => [['i' => null, 'v' => "جواب $i"], ['i' => null, 'v' => 'غيره']], 'a' => 0], $ex => "شرح $i"], range(1, $n)));
    }

    public static function additions(): array
    {
        return [
            'grades 1 and 2' => ['g1-math', ['unit' => 'U1'], 'x1', 'ثلاثة أسئلة', function (&$f) {
                $f['goal'] = 'أعدّ';
                $f['steps'] = self::rows(['text' => 'نعدّ معًا.', 'scene' => ['d' => null, 'f' => '', 'alt' => '']]);
                $f['tasks'] = self::asks(3, 'prompt', 'explain');
            }, fn ($t, $p) => $t->assertSame(['x1', 'نعدّ معًا.', 3, 'جواب 1', false, false], [$p->id, $p->steps[0]->text, count($p->tasks), $p->tasks[0]->choices[0]->label, isset($p->hint), isset($p->homeActivity)])],
            'grade 3, a new unit' => ['g3-math', ['unit' => '', 'part' => '1', 'unit_title' => 'وحدة  جديدة '], 'x1', 'خمسة أسئلة', function (&$f) {
                $f['goals'] = self::rows(['أجمع']);
                $f['steps'] = self::rows(['h' => 'نجمع', 'b' => '<p>شرح <b>جديد</b></p>', 'ck' => null]);
                unset($f['steps'][0]['v']['ck']);
                $f['qs'] = self::asks(5);
            }, fn ($t, $p) => $t->assertSame(['x1', '<p>شرح <b>جديد</b></p>', 5, false], [$p->id, $p->steps[0]->b, count($p->qs), isset($p->pg)])],
            'grades 4, 5 and 7' => ['g4-science', ['unit' => 'U1'], 'U1Lx1', 'خمسة أسئلة', function (&$f) {
                $f['pg'] = 1012;
                $f['pts'] = self::rows(['فكرة']);
                $f['@bank'] = self::asks(5);
            }, fn ($t, $p) => $t->assertSame(['U1Lx1', 1012, ['فكرة'], false], [$p->id, $p->pg, $p->pts, isset($p->bmc)])],
            'a section of Arabic' => ['g6-arabic', ['unit' => '', 'part' => '1', 'unit_title' => 'وحدة جديدة', 'section' => 'poem'], 'P1Ux1:poem', 'أربعة أبيات', function (&$f) {
                $f['section.verses'] = self::rows(['ص1', 'ع1'], ['ص2', 'ع2'], ['ص3', 'ع3'], ['ص4', 'ع4']);
            }, fn ($t, $p) => $t->assertSame(['درس جديد', ['ص1', 'ع1'], false], [$p->section->t, $p->section->verses[0], isset($p->section->lines)])],
            'math of grades 6 and 8' => ['g6-math', ['unit' => '', 'part' => '1', 'unit_title' => 'وحدة جديدة'], '1-x1-x1', 'خمسة أسئلة', function (&$f) {
                $f['item.page'] = 40;
                $f['item.skills'] = self::rows(['text' => 'أقسم']);
                $f['content.t'] = 'الفكرة';
                $f['content.ex'] = self::rows(['٦ ÷ ٢', '٣']);
                $f['@bank'] = self::asks(5);
            }, fn ($t, $p) => $t->assertSame(['1-x1-x1', '1-x1-x1-k1', '40', ['٦ ÷ ٢', '٣'], false], [$p->item->id, $p->item->skills[0]->id, $p->content->pg, $p->content->ex[0], isset($p->content->act)])],
            'English of grades 6 and 8' => ['g6-english', ['part' => '1', 'title' => 'At the market'], 'Ux1', 'ست كلمات', function (&$f) {
                $f['unit.vocab'] = self::rows(...array_map(fn ($i) => ['en' => "word$i", 'ar' => "كلمة $i", 'ex' => $i === 1 ? 'I see word1.' : ''], range(1, 6)));
                $f['unit.sentences'] = self::rows(['en' => 'One is here.'], ['en' => 'Two is here.'], ['en' => 'Three is here.']);
                $f['unit.grammar'] = self::rows(['title' => 'Is', 'ar' => 'شرح', 'examples' => self::rows(['This is a book.'])]);
            }, function ($t, $p) {
                $t->assertSame(['Ux1', 2, 'word1', 'كلمة 1', 'One is here.', ['Is']], [$p->unit->id, $p->unit->n, $p->content->vocabulary[0]->word, $p->content->vocabulary[0]->arabic, $p->content->sentences[0], $p->content->grammar_en]);
                $t->assertSame(['meaning_mcq' => 6, 'gap_fill' => 1, 'grammar_reorder' => 1], array_count_values(array_column($p->content->seeds, 'type')));
                $t->assertCount(3, array_unique($p->content->seeds[0]->distractors));
            }],
        ];
    }

    /** What the page gets for the whole subject. */
    private function published(string $key): ?object
    {
        preg_match('/,"[^"]+",(".*")\);$/mu', (string) @file_get_contents($this->root.'/'.LiveContent::path($key)), $m);

        return $m ? json_decode(json_decode($m[1])) : null;
    }

    private function home(string $key): ?object
    {
        preg_match('/,(".*")\);$/mu', (string) @file_get_contents($this->root.'/'.LiveContent::INDEX), $m);

        return $m ? (json_decode(json_decode($m[1]))->$key ?? null) : null;
    }

    #[DataProvider('additions')]
    public function test_a_lesson_is_added_to_every_shape_and_taken_back(string $key, array $want, string $id, string $missing, callable $fill, callable $check): void
    {
        $this->actingAs($this->admin)->get("/admin/manage/lessons/$key/add")->assertOk()->assertSee('name="title"', false);
        $this->assertSame($id, $this->add($key, $want));
        $page = '/admin/manage/lessons?subject='.$key;
        $total = LiveContent::total('bustan_'.str_replace('-', '_', $key).'_v1', 10);

        // Children see nothing of it, and neither do the totals; the admin sees what it still needs.
        $this->assertFileDoesNotExist($this->root.'/'.LiveContent::path($key));
        $this->assertCount(2, LiveContent::tree($key));
        $this->get($page)->assertOk()->assertSee('جديد لم يُنشر')->assertSee(route('manage.lessons.edit', [$key, $id]));
        $this->get($this->url($key))->assertOk()->assertSee('درس مضاف')->assertSee('قبل النشر')->assertSee($missing);
        $empty = LessonDrafts::current($this->find($key));
        $this->post($this->url($key, '/publish'), ['version' => $empty])->assertSessionHasErrors();
        $this->assertStringContainsString($missing, session('errors')->first());
        $this->assertNull($this->find($key)->live_version_id);

        // Half of it can be saved and finished later.
        $r = $this->save($key, $fill)->assertOk()->assertJson(['missing' => [], 'changes' => null]);
        $check($this, json_decode(\App\Support\MadeLessons::lean(json_encode($this->stored($key), JSON_UNESCAPED_UNICODE), $this->find($key)->shape)));
        $this->save($key, fn () => null)->assertOk()->assertJson(['version' => $r->json('version')]);
        $this->assertFileDoesNotExist($this->root.'/'.LiveContent::path($key));

        // Tried as a student before it is published.
        File::makeDirectory($this->root.'/'.str_replace('-', '/', $key), 0755, true, true);
        file_put_contents($this->root.'/'.str_replace('-', '/', $key).'/index.html', '<!doctype html><html><head></head><body></body></html>');
        $js = $this->get('/admin/manage/try/'.$r->json('version').'/content-live/'.$key.'/current.js')->assertOk()->getContent();
        $this->assertStringContainsString('added', $js);
        $this->assertFileDoesNotExist($this->root.'/'.LiveContent::path($key));

        $this->post($this->url($key, '/publish'), ['version' => $r->json('version')])->assertRedirect()->assertSessionHasNoErrors();
        $check($this, $this->live($key)->data);
        $new = ($want['unit'] ?? '') === '';
        $unit = DB::table('content_units as u')->join('content_lessons as l', 'l.unit_id', '=', 'u.id')->where('l.key', "$key/$id")->first(['u.local_id', 'u.title']);
        $made = $this->published($key)->added;
        $this->assertSame([$id => $unit->local_id], (array) $made->lessons);
        $name = $key === 'g6-english' ? 'At the market' : 'وحدة جديدة';
        $this->assertEquals($new ? [(object) ['id' => $unit->local_id, 'title' => $name, 'part' => '1']] : [], $made->units);
        $order = array_merge(...array_values(array_map(fn ($u) => array_keys($u['lessons']), LiveContent::tree($key))));
        $before = $new ? 'other' : self::LESSONS[$key][2];
        $this->assertSame($new ? [self::LESSONS[$key][2], 'other', $id] : [self::LESSONS[$key][2], $id, 'other'], array_map('strval', $order));
        $title = $want['title'] ?? ($key === 'g6-arabic' ? 'النص الشعري' : 'درس جديد');
        $this->assertEquals([[$id, $title, $before, $new ? null : self::LESSONS[$key][2], $new ? $name : 'الوحدة']], $this->home($key)->add);
        $total === null || $this->assertSame($total + 1, LiveContent::total('bustan_'.str_replace('-', '_', $key).'_v1', 10));
        $this->get($page)->assertOk()->assertDontSee('جديد لم يُنشر')->assertSee($new ? 'مضافة' : 'مضاف');
        $this->post("/admin/manage/lessons/$key/discard/$id")->assertSessionHasErrors('lessons');
        $this->assertNotNull($this->find($key)->live_version_id);

        // Hidden and shown again like any other lesson.
        $draft = $this->save($key, fn (&$f) => $f[array_key_first($f)] = 'New title')->assertOk()->json('version');
        $this->post($this->url($key, '/publish'), ['version' => $draft])->assertSessionHasNoErrors();
        $this->assertSame($key === 'g6-arabic' ? 'النص الشعري' : 'New title', $this->home($key)->add[0][1]);
        $this->get($page)->assertSee(($key === 'g6-arabic' ? 'النص الشعري: ' : '').'New title');

        // The first release of it, then the site's own lessons: children stop seeing it, and it stays with the admin.
        $first = DB::table('content_releases')->where('subject_key', $key)->orderBy('id')->value('id');
        $this->post("/admin/manage/lessons/$key/releases/$first", ['seen' => LiveContent::active($key)->id])->assertSessionHasNoErrors();
        $check($this, $this->live($key)->data);
        $this->post("/admin/manage/lessons/$key/original", ['seen' => LiveContent::active($key)->id])->assertSessionHasNoErrors();
        $this->assertNull($this->live($key));
        $this->assertCount(2, LiveContent::tree($key));
        $this->get($page)->assertOk()->assertSee('جديد لم يُنشر');
        $this->assertNotNull($this->find($key)->draft_version_id);
        $this->post("/admin/manage/lessons/$key/discard/$id")->assertSessionHasErrors('lessons');
        $this->post($this->url($key, '/publish'), ['version' => LessonDrafts::current($this->find($key))])->assertSessionHasNoErrors();
        $this->assertNotNull($this->live($key));
    }

    public function test_an_added_lesson_that_was_never_published_can_be_thrown_away_and_its_id_is_not_used_again(): void
    {
        $this->assertSame('Ux1Lx1', $this->add('g4-science', ['unit' => '', 'part' => '1', 'unit_title' => 'وحدة']));
        $this->assertSame('Ux1Lx2', $this->add('g4-science', ['unit' => 'Ux1']));
        foreach (['Ux1Lx1', 'Ux1Lx2'] as $id) {
            $this->post("/admin/manage/lessons/g4-science/discard/$id")->assertSessionHasNoErrors();
        }
        $this->assertSame([], \App\Support\MadeLessons::units('g4-science'));
        $this->get('/admin/manage/lessons/g4-science/edit/Ux1Lx1')->assertNotFound();
        $this->post('/admin/manage/lessons/g4-science/discard/U1L1')->assertSessionHasErrors('lessons');
        $this->assertSame('Ux2Lx3', $this->add('g4-science', ['unit' => '', 'part' => '1', 'unit_title' => 'وحدة']));
        $this->assertSame(['content.create' => 3, 'content.discard' => 2], ActivityLog::whereIn('action', ['content.create', 'content.discard'])->pluck('action')->countBy()->all());
    }

    public function test_what_cannot_be_added(): void
    {
        $this->actingAs($this->admin);
        foreach ([['title' => ''], ['title' => 'x<b>'], ['title' => 'درس', 'unit' => 'U9'], ['title' => 'درس', 'unit' => '', 'part' => '7', 'unit_title' => 'و'], ['title' => 'درس', 'unit' => '', 'part' => '1', 'unit_title' => ' ']] as $want) {
            $this->post('/admin/manage/lessons/g4-science/add', $want)->assertSessionHasErrors();
        }
        // The sections of a unit of the book are the book's; a section is there once.
        $this->post('/admin/manage/lessons/g6-arabic/add', ['title' => 'درس', 'unit' => 'P1U1', 'section' => 'poem'])->assertSessionHasErrors();
        $this->post('/admin/manage/lessons/g6-arabic/add', ['title' => 'درس', 'unit' => '', 'part' => '1', 'unit_title' => 'و', 'section' => 'zz'])->assertSessionHasErrors();
        $this->add('g6-arabic', ['unit' => '', 'part' => '1', 'unit_title' => 'و', 'section' => 'poem']);
        $this->post('/admin/manage/lessons/g6-arabic/add', ['title' => 'درس', 'unit' => 'P1Ux1', 'section' => 'poem'])->assertSessionHasErrors();
        $this->post('/admin/manage/lessons/g9-x/add', ['title' => 'درس'])->assertSessionHasErrors();
        $this->assertSame(1, DB::table('content_lessons')->where('made', true)->count());
    }

    public function test_an_added_unit_gets_another_name_and_progress_counts_only_while_its_lesson_is_published(): void
    {
        $id = $this->add('g4-science', ['unit' => '', 'part' => '1', 'unit_title' => 'وحدة']);
        $this->post('/admin/manage/lessons/g4-science/units/Ux1', ['title' => 'قبل النشر'])->assertSessionHasNoErrors();
        $this->assertSame(0, DB::table('content_releases')->count(), 'nothing to tell children yet');
        $done = ['done' => ['U1L1' => 90, $id => 80, 'T:Ux1' => 70]];
        $this->assertSame(['U1L1' => 90], LiveContent::visible('bustan_g4_science_v1', $done)['done'] ?? null);
        $r = $this->save('g4-science', function (&$f) {
            $f['pts'] = self::rows(['فكرة']);
            $f['@bank'] = self::asks(5);
        })->assertOk();
        $this->post($this->url('g4-science', '/publish'), ['version' => $r->json('version')])->assertSessionHasNoErrors();
        $this->assertSame('قبل النشر', $this->published('g4-science')->added->units[0]->title);
        $this->assertEquals($done, LiveContent::visible('bustan_g4_science_v1', $done));
        $this->post('/admin/manage/lessons/g4-science/units/Ux1', ['title' => 'بعد النشر'])->assertSessionHasNoErrors();
        $this->assertSame(['بعد النشر', 'بعد النشر'], [$this->published('g4-science')->added->units[0]->title, $this->home('g4-science')->add[0][4]]);
        $this->post('/admin/manage/lessons/g4-science/units/U1', ['title' => 'وحدة الكتاب'])->assertSessionHasErrors('lessons');
    }

    public function test_a_reading_section_needs_words_that_the_page_can_ask_about(): void
    {
        $lesson = fn (array $voc) => (object) ['key' => 'g6-arabic/P1Ux1:read', 'kind' => 'section', 'bank' => null, 'data' => (object) ['section' => (object) ['t' => 'نص', 'paras' => ['فقرة'], 'voc' => $voc]]];
        $good = [['حقل', 'أرض مزروعة'], ['نهر', 'مجرى ماء'], ['قمر', 'جرم في السماء'], ['بيت', 'مكان السكن']];
        $this->assertSame([], \App\Support\MadeLessons::missing($lesson($good), 'UNITS'));
        foreach ([['بيت٢', 'مكان السكن'], ['بيت', '(مكان)'], ['بيت', 'م'], ['حقل', 'معنى آخر'], ['بيت', str_repeat('مكان ', 20)]] as $bad) {
            $this->assertCount(1, \App\Support\MadeLessons::missing($lesson([...array_slice($good, 0, 3), $bad]), 'UNITS'), $bad[0].' '.$bad[1]);
        }
        $poem = fn (array $lines) => (object) ['key' => 'g6-arabic/P1Ux1:poem', 'kind' => 'section', 'bank' => null, 'data' => (object) ['section' => (object) ['t' => 'نص', 'verses' => [], 'lines' => $lines, 'voc' => []]]];
        $this->assertSame([], \App\Support\MadeLessons::missing($poem(array_fill(0, 6, 'سطر طويل من الشعر الحر')), 'UNITS'));
        $this->assertCount(1, \App\Support\MadeLessons::missing($poem(array_fill(0, 6, 'قصير')), 'UNITS'));
    }

    // ———— Labs and adventures that the admin adds ————

    public static function plays(): array
    {
        $o = fn (string ...$x) => ['o' => array_map(fn ($v) => ['i' => null, 'v' => $v], $x), 'a' => 1];
        $quiz = self::rows(...array_map(fn ($i) => ['q' => "سؤال $i", '*' => $o('خطأ', "صحيح $i"), 'ex' => '', 'img' => ''], [1, 2, 3]));

        return [
            'cards, grades 1 and 2' => ['g1-math', 'lab', 'cards', self::rows(['أ', 'ب'], ['ج', 'د'], ['هـ', 'و']), [], ['أ', 'ب']],
            'match, grade 3' => ['g3-math', 'adv', 'match', self::rows(['أ', 'ب'], ['ج', 'د'], ['هـ', 'و'], ['ز', 'ح']), [], ['أ', 'ب']],
            'order, grades 4, 5 and 7' => ['g4-science', 'adv', 'order', self::rows(['يلعب الطفل هنا'], ['The boy runs.']), [], 'يلعب الطفل هنا'],
            'quiz, Arabic of grades 6 and 8' => ['g6-arabic', 'adv', 'quiz', $quiz, [], (object) ['q' => 'سؤال 1', 'o' => ['خطأ', 'صحيح 1'], 'a' => 1, 'ex' => '', 'img' => '']],
            'steps, math of grades 6 and 8' => ['g6-math', 'lab', 'steps', self::rows(['h' => 'أولًا', 'b' => 'نقيس.', 'img' => ''], ['h' => '', 'b' => 'نكتب.', 'img' => '']), self::rows(['عبارة', 0, 'لأن']), (object) ['h' => 'أولًا', 'b' => 'نقيس.', 'img' => '']],
            'quiz, English of grades 6 and 8' => ['g6-english', 'lab', 'quiz', $quiz, [], (object) ['q' => 'سؤال 1', 'o' => ['خطأ', 'صحيح 1'], 'a' => 1, 'ex' => '', 'img' => '']],
        ];
    }

    #[DataProvider('plays')]
    public function test_a_lab_or_adventure_is_added_published_hidden_and_taken_back(string $key, string $place, string $play, array $items, array $facts, mixed $first): void
    {
        $page = '/admin/manage/lessons?subject='.$key;
        $total = LiveContent::total('bustan_'.str_replace('-', '_', $key).'_v1');
        $this->actingAs($this->admin)->get("/admin/manage/lessons/$key/play")->assertOk()->assertSee('name="play"', false);
        $r = $this->post("/admin/manage/lessons/$key/play", ['place' => $place, 'play' => $play, 'title' => ' نشاط  جديد '])->assertSessionHasNoErrors();
        $this->added[$key] = $id = substr((string) strrchr((string) $r->headers->get('Location'), '/'), 1);
        $this->assertSame($place.'-x1', $id);
        $this->get($page)->assertOk()->assertSee('نشاط جديد')->assertDontSee('الأساسيات</h2>', false)->assertDontSee('جديد لم يُنشر');
        $this->get($this->url($key))->assertOk()->assertSee($place === 'lab' ? 'مختبر مضاف' : 'مغامرة مضافة')->assertSee('قبل النشر');
        $this->post($this->url($key, '/publish'), ['version' => LessonDrafts::current($this->find($key))])->assertSessionHasErrors();
        $this->assertFileDoesNotExist($this->root.'/'.LiveContent::path($key));

        $v = $this->save($key, function (&$f) use ($items, $facts) {
            $f['items'] = $items;
            $facts && $f['facts'] = $facts;
        })->assertOk()->assertJson(['missing' => []])->json('version');
        File::makeDirectory($this->root.'/'.str_replace('-', '/', $key), 0755, true, true);
        file_put_contents($this->root.'/'.str_replace('-', '/', $key).'/index.html', '<!doctype html><html><head></head><body></body></html>');
        $this->assertStringContainsString('\"open\":\"'.$id, $this->get("/admin/manage/try/$v/content-live/$key/current.js")->assertOk()->getContent());

        // Published: beside the lessons, and never one of them.
        $this->post($this->url($key, '/publish'), ['version' => $v])->assertSessionHasNoErrors();
        $d = $this->published($key);
        $this->assertSame([[$id], false, false], [$d->play, isset($d->open), isset($d->added)]);
        $this->assertEquals([$id, $play, 'نشاط جديد', $first], [$d->lessons->$id->data->id, $d->lessons->$id->data->play, $d->lessons->$id->data->t, $d->lessons->$id->data->items[0]]);
        $this->assertSame([null, $total, 2], [$this->home($key), LiveContent::total('bustan_'.str_replace('-', '_', $key).'_v1'), count(LiveContent::tree($key))]);
        $this->assertSame('مختبرات ومغامرات مضافة: 1', LiveContent::active($key)->note);
        $this->post("/admin/manage/lessons/$key/discard/$id")->assertSessionHasErrors('lessons');
        $shown = LiveContent::active($key)->id;

        // Hidden: it leaves the file, and publishing the lessons does not bring it back.
        $this->post("/admin/manage/lessons/$key/play/$id", ['hide' => 1])->assertSessionHasNoErrors();
        $this->assertSame([false, false], [isset($this->published($key)->play), isset($this->published($key)->lessons->$id)]);
        $tree = LiveContent::tree($key);
        $hide = array_key_last($tree[array_key_first($tree)]['lessons']);
        $this->post("/admin/manage/lessons/$key", ['seen' => LiveContent::active($key)->id, 'units' => array_keys($tree), 'lessons' => array_map(fn ($u) => array_keys($u['lessons']), $tree), 'hidden_lessons' => count($tree) > 1 || count($tree[array_key_first($tree)]['lessons']) > 1 ? [$hide] : []]);
        $this->assertFalse(isset($this->published($key)->play));
        $this->assertTrue((bool) $this->find($key)->hidden);
        $this->post("/admin/manage/lessons/$key/play/$id", ['hide' => 0])->assertSessionHasNoErrors();
        $this->assertSame([$id], $this->published($key)->play);

        // Back to the site's own lessons, and back to the release that had it.
        $this->post("/admin/manage/lessons/$key/original", ['seen' => LiveContent::active($key)->id])->assertSessionHasNoErrors();
        $this->assertNull($this->find($key)->live_version_id);
        $this->post("/admin/manage/lessons/$key/play/$id", ['hide' => 1])->assertSessionHasErrors('lessons');
        $this->post("/admin/manage/lessons/$key/releases/$shown", ['seen' => LiveContent::active($key)->id])->assertSessionHasNoErrors();
        $this->assertSame([[$id], $v], [$this->published($key)->play, (int) $this->find($key)->live_version_id]);
    }

    public function test_an_unfinished_activity_says_what_it_needs_and_a_wrong_one_is_not_made(): void
    {
        $this->actingAs($this->admin);
        foreach ([['title' => ''], ['place' => 'home'], ['play' => 'x'], ['title' => '<b>'], ['title' => str_repeat('ا', 81)]] as $bad) {
            $this->post('/admin/manage/lessons/g4-science/play', $bad + ['place' => 'lab', 'play' => 'quiz', 'title' => 'نشاط'])->assertSessionHasErrors();
        }
        $this->post('/admin/manage/lessons/g9-x/play', ['place' => 'lab', 'play' => 'quiz', 'title' => 'نشاط'])->assertSessionHasErrors();
        $this->assertSame(0, DB::table('content_lessons')->where('made', true)->count());
        $need = fn (string $play, array $items, array $more = []) => \App\Support\MadeLessons::missing((object) ['key' => 'g4-science/lab-x1', 'kind' => 'lab-'.$play, 'bank' => null, 'data' => (object) (['t' => 'نشاط', 'items' => $items] + $more)], 'UNITS');
        $q = fn (string ...$o) => (object) ['q' => 'س', 'o' => $o, 'a' => 0];
        $this->assertSame([], $need('quiz', [$q('أ', 'ب'), $q('ج', 'د'), $q('هـ', 'و')]));
        $this->assertSame(['ثلاثة أسئلة', 'إكمال السؤال رقم 1'], $need('quiz', [$q('أ', '')]));
        $this->assertSame(['إكمال الزوج رقم 4', 'ألّا تتكرّر كلمة في العمود الثاني'], $need('match', [['أ', 'ب'], ['ج', 'ب'], ['د', 'هـ'], ['و', ' ']]));
        $this->assertSame(['إكمال الجملة (ثلاث كلمات على الأقل) رقم 2'], $need('order', ['واحد اثنان ثلاثة', 'كلمة  واحدة ']));
        $this->assertSame(['إكمال العبارة رقم 1'], $need('steps', [(object) ['b' => 'أ'], (object) ['b' => 'ب']], ['facts' => [['', 1, '']]]));
    }
}
