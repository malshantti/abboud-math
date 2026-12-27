<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\User;
use App\Support\LessonDrafts;
use App\Support\LessonForm;
use App\Support\LiveContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    private function find(string $key): object
    {
        return LessonDrafts::find($key, self::LESSONS[$key][2]);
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
        return "/admin/manage/lessons/$key/edit/".self::LESSONS[$key][2].$more;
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

        return json_decode(json_decode($m[2]))->lessons->{self::LESSONS[$key][2]} ?? null;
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

    public function test_what_the_editor_does_not_show_cannot_be_changed_through_it(): void
    {
        $this->save('g1-math', function (&$f) {
            $f['tasks'][0]['v']['scene'] = ['type' => 'x'];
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
}
