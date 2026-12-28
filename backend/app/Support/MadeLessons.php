<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Lessons and units that the admin adds to a subject. They live in the same tables as the site's own lessons, with made = 1,
 * and are edited, tried and published in the same way. Three things are different:
 *
 * - Their ids have an x before the number (U4Lx1, Ux1, S1-2-x1), which no lesson of the site has (tests/live-subjects.cjs), so
 *   the progress a child saves under them can never be taken for the progress of a lesson that the site adds later.
 * - Their first version is an empty lesson of the subject's shape. It takes the place of «the site's version»: a draft is
 *   checked against it, and it is never published.
 * - Until they are published for the first time live_version_id is null, and only the admin knows of them.
 *
 * The site's pages know nothing about this: live-merge.js puts the lesson where the subject keeps its lessons.
 *
 * Labs and adventures (PLACES) are added in the same way, but belong to no unit and are not lessons: they are never counted,
 * and live-play.js draws them under the subject's own labs and adventures. Their kind says where and what: lab-cards, adv-quiz.
 */
class MadeLessons
{
    private const ID = '/(?:^|[UL-])x\d+/';

    /** Kinds of sections in a unit of Arabic of grades 6 and 8, in the order of the page. */
    public const SECTIONS = ['read' => 'القراءة', 'poem' => 'النص الشعري', 'grammar' => 'القواعد', 'balagha' => 'البلاغة', 'imla' => 'الإملاء', 'khatt' => 'الخط', 'taabir' => 'التعبير'];

    /** Where an activity is shown. */
    public const PLACES = ['lab' => 'مختبر', 'adv' => 'مغامرة'];

    /** What a child does in an activity. live-play.js draws each of these. */
    public const PLAYS = ['quiz' => 'جولة أسئلة', 'match' => 'مطابقة: كل كلمة ومعناها', 'order' => 'ترتيب كلمات الجملة', 'cards' => 'بطاقات تنقلب', 'steps' => 'تجربة بخطوات وصور'];

    /** A lesson of this many questions at least can be tested. */
    private const QUESTIONS = 5;

    /** $id: a lesson's or a unit's, with its subject before it (g4-math/U4Lx1) or without. */
    public static function is(string $id): bool
    {
        return preg_match(self::ID, substr($id, (int) strrpos('/'.$id, '/'))) === 1;
    }

    /** $kind: of a lesson, or of a lab or adventure. */
    public static function isPlay(?string $kind): bool
    {
        return preg_match('/^(lab|adv)-/', (string) $kind) === 1;
    }

    /** Subjects that keep questions beside the lesson and ask them in its test. */
    private static function banked(string $key, string $shape): bool
    {
        return $shape === 'CURR' || ($shape === 'UNITS' && in_array((int) $key[1], [4, 5, 7], true));
    }

    // ———— Adding ————

    /**
     * Where a lesson can be added. units: id => title and part. parts: part => how the page calls it. sections: kinds to choose from,
     * only where a unit is made of them. one: a unit is one lesson.
     *
     * @return array{units:array<string,array{title:string,part:string,has:list<string>}>,parts:list<string>,sections:array<string,string>,one:bool}
     */
    public static function places(string $key): array
    {
        $shape = DB::table('content_subjects')->where('key', $key)->value('shape');
        $kinds = DB::table('content_lessons')->where('subject_key', $key)->whereNotNull('unit_id')->whereNull('removed_at')->distinct()->pluck('kind')->all();
        $sections = in_array('section', $kinds, true);
        $one = $shape === 'ENC';
        $units = $parts = [];
        foreach (LiveContent::tree($key, true) as $id => $u) {
            $parts[(string) $u['part']] = true;
            // The sections of a unit of the site are those of the book; only a unit that was added can get more of them.
            if (! $one && (! $sections || $u['made'])) {
                $units[$id] = ['title' => $u['title'], 'part' => (string) $u['part'], 'has' => $sections ? array_map(fn ($l) => explode(':', $l)[1], $u['site']) : []];
            }
        }
        $have = $sections ? DB::table('content_lessons')->where('subject_key', $key)->where('kind', 'section')->pluck('local_id')->map(fn ($id) => explode(':', $id)[1] ?? '')->unique()->all() : [];

        return ['units' => $units, 'parts' => array_map('strval', array_keys($parts)), 'sections' => array_intersect_key(self::SECTIONS, array_flip($have)), 'one' => $one];
    }

    /**
     * Adds an empty lesson, in a unit that is there or in a new one, and returns its id. Children see nothing until it is published.
     *
     * @param  array{unit?:?string,part?:?string,unit_title?:?string,section?:?string,title:string}  $want
     */
    public static function create(string $key, array $want, ?int $user): string
    {
        return DB::transaction(function () use ($key, $want, $user) {
            $subject = in_array($key, LiveContent::READY, true) ? DB::table('content_subjects')->where('key', $key)->whereNull('removed_at')->lockForUpdate()->first(['key', 'shape']) : null;
            if (! $subject) {
                throw new RuntimeException('هذه المادة غير جاهزة للنشر من اللوحة بعد.');
            }
            $places = self::places($key);
            $title = self::words($want['title']);
            $kind = $places['one'] ? 'unit' : ($places['sections'] ? 'section' : 'lesson');
            $section = null;
            if ($kind === 'section' && ! isset($places['sections'][$section = (string) ($want['section'] ?? '')])) {
                throw new RuntimeException('اختر القسم الذي تريد إضافته.');
            }
            $now = ['created_at' => now(), 'updated_at' => now()];
            if ($want['unit'] ?? null) {
                $unit = $places['units'][$want['unit']] ?? null;
                if (! $unit) {
                    throw new RuntimeException('هذه الوحدة لم تعد في المادة. أعد فتح الصفحة ثم جرّب.');
                }
                if ($section !== null && in_array($section, $unit['has'], true)) {
                    throw new RuntimeException('في هذه الوحدة قسم «'.self::SECTIONS[$section].'» من قبل. افتحه وعدّله.');
                }
                $unitId = $want['unit'];
                $part = $unit['part'];
                $row = DB::table('content_units')->where('subject_key', $key)->where('local_id', $unitId)->value('id');
            } else {
                $part = (string) ($want['part'] ?? '');
                $name = $kind === 'unit' ? $title : self::words((string) ($want['unit_title'] ?? ''));
                if (! in_array($part, $places['parts'], true)) {
                    throw new RuntimeException('اختر الجزء الذي توضع فيه الوحدة.');
                }
                if ($name === '') {
                    throw new RuntimeException('اكتب اسم الوحدة الجديدة.');
                }
                $unitId = ($kind === 'section' ? 'P'.$part : '').(in_array($subject->shape, ['G1_COURSE', 'G3'], true) ? 'u' : 'U').'x'.self::next('content_units', $key);
                $row = DB::table('content_units')->insertGetId(['subject_key' => $key, 'local_id' => $unitId, 'title' => $name, 'part' => $part === '' ? null : $part, 'sort' => 1 + (int) DB::table('content_units')->where('subject_key', $key)->max('sort'), 'made' => true] + $now);
            }
            $n = 'x'.self::next('content_lessons', $key);
            $id = match (true) {
                $kind === 'unit' => $unitId,
                $kind === 'section' => $unitId.':'.$section,
                $subject->shape === 'UNITS' => $unitId.'L'.$n,
                $subject->shape === 'CURR' => $part.'-'.substr($unitId, 1).'-'.$n,
                default => $n,
            };
            [$payload, $attached] = self::blank($subject->shape, $kind, $key, $id, $title, $part, $unitId);
            DB::table('content_lessons')->insert(['key' => "$key/$id", 'subject_key' => $key, 'unit_id' => $row, 'local_id' => $id, 'kind' => $kind, 'title' => $section === null ? $title : self::sectionTitle($id, $title), 'sort' => 1 + (int) DB::table('content_lessons')->where('subject_key', $key)->max('sort'), 'made' => true] + $now);
            $hash = hash('sha256', $payload."\n".$attached);
            $v = DB::table('content_versions')->insertGetId(['lesson_key' => "$key/$id", 'no' => 1, 'origin' => 'admin', 'state' => 'draft', 'payload' => $payload, 'attached' => $attached,
                'payload_hash' => $hash, 'review_hash' => 'admin:'.$hash, 'author_id' => $user] + $now);
            DB::table('content_lessons')->where('key', "$key/$id")->update(['site_version_id' => $v, 'draft_version_id' => $v]);

            return $id;
        });
    }

    /** Adds an empty lab or adventure and returns its id. */
    public static function createPlay(string $key, string $place, string $play, string $title, ?int $user): string
    {
        return DB::transaction(function () use ($key, $place, $play, $title, $user) {
            if (! in_array($key, LiveContent::READY, true) || ! DB::table('content_subjects')->where('key', $key)->whereNull('removed_at')->lockForUpdate()->exists()) {
                throw new RuntimeException('هذه المادة غير جاهزة للنشر من اللوحة بعد.');
            }
            if (! isset(self::PLACES[$place], self::PLAYS[$play])) {
                throw new RuntimeException('اختر المكان والنوع.');
            }
            $id = $place.'-x'.self::next('content_lessons', $key);
            $title = self::words($title);
            $now = ['created_at' => now(), 'updated_at' => now()];
            $payload = LessonForm::enc(['id' => $id, 'play' => $play, 't' => $title, 's' => '', 'items' => []] + ($play === 'steps' ? ['facts' => []] : []));
            $hash = hash('sha256', $payload."\n");
            DB::table('content_lessons')->insert(['key' => "$key/$id", 'subject_key' => $key, 'local_id' => $id, 'kind' => $place.'-'.$play, 'title' => $title, 'made' => true,
                'sort' => 1 + (int) DB::table('content_lessons')->where('subject_key', $key)->max('sort')] + $now);
            $v = DB::table('content_versions')->insertGetId(['lesson_key' => "$key/$id", 'no' => 1, 'origin' => 'admin', 'state' => 'draft', 'payload' => $payload, 'attached' => null,
                'payload_hash' => $hash, 'review_hash' => 'admin:'.$hash, 'author_id' => $user] + $now);
            DB::table('content_lessons')->where('key', "$key/$id")->update(['site_version_id' => $v, 'draft_version_id' => $v]);

            return $id;
        });
    }

    /** Labs and adventures of a subject, for the panel. was: children saw it once, so it is hidden and not deleted. */
    public static function plays(string $key): array
    {
        return DB::table('content_lessons')->where('subject_key', $key)->where('made', true)->whereNull('unit_id')->whereNull('removed_at')->orderBy('sort')
            ->get(['key', 'local_id', 'kind', 'title', 'hidden', 'live_version_id', 'draft_version_id'])->filter(fn ($l) => self::isPlay($l->kind))
            ->map(fn ($l) => ['id' => $l->local_id, 'title' => LiveContent::title((int) ($l->draft_version_id ?: $l->live_version_id)) ?? $l->title, 'place' => self::PLACES[strtok($l->kind, '-')],
                'play' => self::PLAYS[substr($l->kind, 4)], 'hidden' => (bool) $l->hidden, 'live' => $l->live_version_id !== null, 'draft' => $l->draft_version_id !== null, 'was' => self::published($l->key)])->values()->all();
    }

    /** Lessons that were added and children do not see: never published, or taken back with an earlier release. */
    public static function pending(string $key): array
    {
        return DB::table('content_lessons as l')->join('content_units as u', 'u.id', '=', 'l.unit_id')->where('l.subject_key', $key)->where('l.made', true)
            ->whereNull('l.live_version_id')->whereNull('l.removed_at')->whereNull('u.removed_at')->orderBy('l.sort')
            ->get(['l.key', 'l.local_id', 'l.title', 'l.draft_version_id', 'u.title as unit', 'u.made as unit_made'])
            ->map(fn ($l) => ['id' => $l->local_id, 'title' => ($l->draft_version_id ? LiveContent::title((int) $l->draft_version_id) : null) ?? $l->title, 'unit' => $l->unit, 'new_unit' => (bool) $l->unit_made, 'was' => self::published($l->key)])->all();
    }

    /** Units that were added, also those that children do not see yet. */
    public static function units(string $key): array
    {
        return DB::table('content_units')->where('subject_key', $key)->where('made', true)->whereNull('removed_at')->orderBy('sort')->pluck('title', 'local_id')->all();
    }

    /** Takes an added lesson away. Only one that was never published: progress may be saved under the others. */
    public static function discard(string $key, string $id): void
    {
        DB::transaction(function () use ($key, $id) {
            $l = DB::table('content_lessons')->where('key', "$key/$id")->where('made', true)->whereNull('removed_at')->lockForUpdate()->first(['key', 'unit_id', 'live_version_id']);
            if (! $l || $l->live_version_id !== null || self::published($l->key)) {
                throw new RuntimeException('نُشر هذا الدرس من قبل، فقد يكون لطفل تقدّم فيه. أخفِه بدلًا من حذفه.');
            }
            DB::table('content_lessons')->where('key', $l->key)->update(['removed_at' => now(), 'updated_at' => now()]);
            if (! DB::table('content_lessons')->where('unit_id', $l->unit_id)->whereNull('removed_at')->exists()) {
                DB::table('content_units')->where('id', $l->unit_id)->where('made', true)->update(['removed_at' => now(), 'updated_at' => now()]);
            }
        });
    }

    private static function published(string $lesson): bool
    {
        return DB::table('content_versions')->where('lesson_key', $lesson)->whereNotNull('published_at')->exists();
    }

    /** The next number for an id. Removed ones keep theirs, so no id is ever used twice. */
    private static function next(string $table, string $key): int
    {
        return 1 + (int) DB::table($table)->where('subject_key', $key)->where('made', true)->pluck('local_id')->map(fn ($id) => preg_match_all('/x(\d+)/', $id, $m) ? (int) end($m[1]) : 0)->max();
    }

    /** What the panel calls a section, as it does for those of the book. */
    public static function sectionTitle(string $id, string $title): string
    {
        return self::SECTIONS[explode(':', $id)[1]].': '.self::words($title);
    }

    public static function words(string $s): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', $s));
    }

    // ———— An empty lesson of each shape ————

    /** @return array{0:string,1:?string} the lesson as the site writes it, and what is kept beside it */
    private static function blank(string $shape, string $kind, string $key, string $id, string $title, string $part, string $unit): array
    {
        $data = match (true) {
            $shape === 'G1_COURSE' => ['id' => $id, 'title' => $title, 'goal' => '', 'book' => $part, 'page' => 0, 'steps' => [], 'passage' => [], 'vocabulary' => [], 'tasks' => [], 'hint' => '', 'guidedPractice' => [], 'homeActivity' => ['title' => '', 'text' => '']],
            $shape === 'G3' => ['id' => $id, 't' => $title, 'pg' => 0, 'goals' => [], 'steps' => [], 'qs' => []],
            $shape === 'CURR' => ['item' => ['id' => $id, 'number' => '+', 'title' => $title, 'page' => 0, 'verified_title' => false, 'skills' => [], 'prerequisites' => []],
                'content' => ['b' => $part === 'S2' ? 2 : 1, 'pg' => '', 't' => '', 'r' => [], 'ex' => [], 'act' => '', 'err' => []]],
            $shape === 'ENC' => self::unit($key, $id, $title, (int) $part),
            $kind === 'section' => ['section' => ['t' => $title, 'pg' => 0] + match (explode(':', $id)[1]) {
                'read' => ['paras' => [], 'voc' => []],
                'poem' => ['verses' => [], 'lines' => [], 'voc' => []],
                'grammar' => ['pts' => [], 'q' => []],
                default => ['pts' => []],
            } + ['img' => []]],
            in_array((int) $key[1], [6, 8], true) => ['id' => $id, 't' => $title, 'pg' => 0, 'acts' => [], 'pts' => [], 'terms' => [], 'facts' => [], 'img' => []],
            default => ['id' => $id, 't' => $title, 'pg' => 0, 'pts' => [], 'terms' => [], 'facts' => [], 'ex' => [], 'bq' => [], 'bmc' => [], 'img' => []],
        };

        return [LessonForm::enc($data), self::banked($key, $shape) ? '{"qbank":[]}' : null];
    }

    /** A unit of English of grades 6 and 8, in both of the forms the pages read. Its number goes on from the book's last one. */
    private static function unit(string $key, string $id, string $title, int $sem): array
    {
        $n = DB::table('content_units')->where('subject_key', $key)->where('made', false)->pluck('local_id')->map(fn ($u) => (int) substr($u, 1))->max() + (int) substr($id, 2);

        return ['unit' => ['id' => $id, 'n' => $n, 'sem' => $sem, 'title' => $title, 'titleAr' => '', 'page' => 0, 'revision' => false, 'gaza' => '', 'vocab' => [], 'dialogues' => [], 'texts' => [], 'grammar' => [], 'pron' => [],
            'sentences' => [], 'functions' => [], 'everyday' => [], 'writing' => [], 'verified' => false, 'notes' => '', 'gramEn' => [], 'task' => '', 'seeds' => []],
            'content' => ['number' => $n, 'semester' => $sem, 'title' => $title, 'page' => 0, 'pages' => [], 'revision' => false, 'vocabulary' => [], 'sentences' => [], 'dialogues' => [], 'texts' => [], 'grammar' => [], 'grammar_en' => [],
                'pronunciation' => [], 'functions' => [], 'writing' => [], 'task' => '', 'seeds' => [], 'verified' => false, 'notes' => '']];
    }

    // ———— Before children see it ————

    /**
     * What an added lesson still needs before it can be published: the pages and the tests of its subject would be empty without it.
     *
     * @return list<string>
     */
    public static function missing(object $lesson, string $shape): array
    {
        $d = $lesson->data;
        $n = fn ($v) => is_array($v) ? count($v) : 0;
        if (self::isPlay($lesson->kind)) {
            return self::missingPlay($d, substr($lesson->kind, 4));
        }
        $need = [];
        $text = function (mixed $v, string $name) use (&$need) {
            trim((string) $v) === '' && $need[] = $name;
        };
        $some = function (mixed $list, int $min, string $one, string $many) use (&$need, $n) {
            $n($list) < $min && $need[] = $min === 1 ? $one : $many;
        };
        if ($shape === 'G1_COURSE') {
            $text($d->title, 'عنوان الدرس');
            $text($d->goal, 'هدف الدرس');
            $some($d->steps, 1, 'خطوة شرح واحدة', '');
            $some($d->tasks, 3, '', 'ثلاثة أسئلة');
        } elseif ($shape === 'G3') {
            $text($d->t, 'عنوان الدرس');
            $some($d->goals, 1, 'هدف واحد', '');
            $some($d->steps, 1, 'خطوة شرح واحدة', '');
            $some($d->qs, self::QUESTIONS, '', 'خمسة أسئلة');
        } elseif ($shape === 'CURR') {
            $text($d->item->title, 'عنوان الدرس');
            $text($d->content->t, 'الفكرة');
            $some($d->content->ex, 1, 'مثال محلول واحد', '');
            $some($lesson->bank, self::QUESTIONS, '', 'خمسة أسئلة');
        } elseif ($shape === 'ENC') {
            $u = $d->unit;
            $text($u->title, 'عنوان الوحدة');
            $some($u->vocab, 6, '', 'ست كلمات');
            $some($u->sentences, 3, '', 'ثلاث جمل');
        } elseif ($lesson->kind === 'section') {
            $s = $d->section;
            $text($s->t, 'عنوان القسم');
            switch (explode(':', $lesson->key)[1]) {
                case 'read':
                    $some($s->paras, 1, 'فقرة واحدة من النص', '');
                    // The page asks only about words it can write in a question (g6/arabic/ar.js, okVoc).
                    $ask = array_filter($s->voc, fn ($v) => ! preg_match('/[()﴾﴿\[\]0-9٠-٩ﷺ]/u', $v[0].' '.$v[1]) && preg_match('/[ء-ي]{2}/u', (string) preg_replace('/[\x{064B}-\x{0652}\x{0640}\x{0670}]/u', '', $v[1])) && mb_strlen($v[1]) < 90);
                    count(array_unique(array_map(fn ($v) => $v[0], $ask))) < 4 && $need[] = 'أربع كلمات بمعانيها، بلا أرقام أو أقواس';
                    break;
                case 'poem':
                    // A line is asked about by the one after it (verseQs).
                    $pairs = 0;
                    $lines = array_values(array_filter($s->lines, fn ($l) => $l !== '*'));
                    foreach ($lines as $i => $l) {
                        $pairs += mb_strlen($l) > 8 && mb_strlen($lines[$i + 1] ?? '') > 12 ? 1 : 0;
                    }
                    ($s->verses || $pairs < 4) && $some($s->verses, 4, '', 'أربعة أبيات، أو ستة أسطر طويلة من الشعر الحر');
                    break;
                case 'grammar':
                    $some($s->pts, 1, 'فكرة أو قاعدة واحدة', '');
                    $some($s->q, self::QUESTIONS, '', 'خمسة أسئلة');
                    break;
                case 'balagha':
                    // The page makes its questions out of ideas written as a term and its meaning (g6/arabic/ar.js, POOL.terms).
                    count(preg_grep('/^[^:：]{2,40}[:：]\s*.{8,}$/u', $s->pts)) < 3 && $need[] = 'ثلاث أفكار مكتوبة هكذا: «المصطلح: معناه»، فمنها تُصنع الأسئلة';
                    break;
                case 'khatt':
                    break;
                default:
                    $some($s->pts, 1, 'فكرة واحدة', '');
            }
        } else {
            $text($d->t, 'عنوان الدرس');
            $some($d->pts, 1, 'فكرة رئيسة واحدة', '');
            if (property_exists($d, 'acts')) {
                $some($d->terms, 3, '', 'ثلاثة مفاهيم');
                $some($d->facts, 3, '', 'ثلاث عبارات «صواب أم خطأ»');
                $d->img && ! $d->acts && $need[] = 'نشاط واحد، فالصور تظهر تحت الأنشطة';
            } elseif ($n($lesson->bank) + $n($d->bmc) + min(4, $n($d->facts)) + min(4, $n($d->terms)) < self::QUESTIONS) {
                $need[] = 'خمسة أسئلة على الأقل (من «أسئلة الدرس» أو أسئلة الكتاب أو المفاهيم أو «صواب أم خطأ»)';
            }
        }

        return $need;
    }

    /** The same for a lab or an adventure: enough to play with, and nothing half written. */
    private static function missingPlay(object $d, string $play): array
    {
        $full = fn (string ...$x) => ! in_array('', array_map('trim', $x), true);
        $count = fn (string $s) => count(preg_split('/\s+/u', trim($s)));
        [$min, $many, $one, $ok] = match ($play) {
            'quiz' => [3, 'ثلاثة أسئلة', 'السؤال', fn ($x) => $full($x->q, ...$x->o)],
            'match' => [4, 'أربعة أزواج', 'الزوج', fn ($x) => $full(...$x)],
            'order' => [2, 'جملتان', 'الجملة (ثلاث كلمات على الأقل)', fn ($x) => $count($x) >= 3],
            'cards' => [3, 'ثلاث بطاقات', 'البطاقة', fn ($x) => $full(...$x)],
            'steps' => [2, 'خطوتان', 'الخطوة', fn ($x) => $full($x->b)],
        };
        $need = trim($d->t) === '' ? ['العنوان'] : [];
        count($d->items) < $min && $need[] = $many;
        foreach ($d->items as $i => $x) {
            $ok($x) || $need[] = 'إكمال '.$one.' رقم '.($i + 1);
        }
        foreach ($d->facts ?? [] as $i => $x) {
            $full($x[0]) || $need[] = 'إكمال العبارة رقم '.($i + 1);
        }
        // Two pairs with the same word on one side have two right answers.
        foreach ($play === 'match' ? [0, 1] : [] as $side) {
            $words = array_filter(array_map(fn ($x) => self::words($x[$side]), $d->items), fn ($w) => $w !== '');
            count(array_unique($words)) < count($words) && $need[] = 'ألّا تتكرّر كلمة في '.($side ? 'العمود الثاني' : 'العمود الأول');
        }

        return $need;
    }

    /** What the published file gets: fields that were left empty are taken out where the subject's own lessons do without them. */
    public static function lean(string $payload, string $shape): string
    {
        $d = json_decode($payload);
        $drop = match ($shape) {
            'G1_COURSE' => ['page', 'passage', 'vocabulary', 'hint', 'guidedPractice', 'homeActivity'],
            'CURR' => ['pg', 'act', 'err'],
            default => ['pg', 'lines', 'img', 'ex', 'bq', 'bmc'],
        };
        foreach ([$d, $d->section ?? null, $d->content ?? null] as $o) {
            foreach (is_object($o) && ! isset($o->vocabulary, $o->seeds) ? $drop : [] as $k) {
                $v = $o->$k ?? null;
                // A lesson of science always has its list of pictures (g6/science/sc.js).
                if (($k !== 'img' || ! isset($o->acts)) && (! $v || (is_object($v) && trim(implode('', get_object_vars($v))) === ''))) {
                    unset($o->$k);
                }
            }
        }

        return LessonForm::enc($d);
    }

    /** Pages of the second book are written as 1000 and more in most subjects: what the site's own lessons of the same part have. */
    public static function base(string $lesson): int
    {
        [$key, $id] = explode('/', $lesson, 2);
        $tree = LiveContent::tree($key, true);
        $part = current(array_filter($tree, fn ($u) => isset($u['lessons'][$id])))['part'] ?? null;
        foreach ($tree as $u) {
            foreach ($u['part'] === $part ? $u['lessons'] : [] as $site => $l) {
                if (! $l['made']) {
                    $p = json_decode((string) DB::table('content_lessons as l')->join('content_versions as v', 'v.id', '=', 'l.site_version_id')->where('l.key', "$key/$site")->value('v.payload'));

                    return is_int($n = $p->pg ?? $p->section->pg ?? null) && $n >= 1000 ? 1000 : 0;
                }
            }
        }

        return 0;
    }

    // ———— What follows from what the admin wrote ————

    /** Fields of an added lesson that are made out of the others, after every save. */
    public static function finish(object $lesson, string $shape): void
    {
        if (self::isPlay($lesson->kind)) {
            return;
        }
        $d = $lesson->data;
        if ($shape === 'CURR') {
            $d->content->pg = $d->item->page ? (string) ($d->item->page % 1000) : '';
            foreach ($d->item->skills as $i => $s) {
                $s->id = $d->item->id.'-k'.($i + 1);
            }
        } elseif ($shape === 'ENC') {
            $u = $d->unit;
            $c = $d->content;
            foreach ([...$u->dialogues, ...$u->texts] as $x) {
                $x->page = $u->page;
            }
            $u->gramEn = array_map(fn ($g) => $g->title, $u->grammar);
            $u->seeds = self::questions($u);
            [$c->title, $c->page, $c->pages, $c->seeds] = [$u->title, $u->page, $u->page ? [$u->page] : [], unserialize(serialize($u->seeds))];
            $c->vocabulary = array_map(fn ($w) => (object) ['word' => $w->en, 'arabic' => $w->ar, 'example' => $w->ex, 'source' => 'admin', 'example_note' => ''], $u->vocab);
            $c->sentences = array_map(fn ($s) => $s->en, $u->sentences);
            $c->dialogues = array_map(fn ($x) => (object) ['title' => $x->title, 'page' => $u->page, 'source' => 'admin', 'lines' => array_map(fn ($l) => (object) ['speaker' => $l->sp, 'gender' => $l->g, 'gender_verified' => false, 'text' => $l->en], $x->lines)], $u->dialogues);
            $c->texts = array_map(fn ($t) => (object) ['title' => $t->title, 'page' => $u->page, 'paragraphs' => preg_split('/\n\s*\n/u', $t->en)], $u->texts);
            $c->grammar = array_map(fn ($g) => (object) ['title' => $g->title, 'explanation' => $g->ar, 'examples' => $g->examples], $u->grammar);
            $c->grammar_en = $u->gramEn;
        }
    }

    /** The ready questions of an English unit, of the kinds the site's own units have. The same unit always gives the same ones. */
    private static function questions(object $u): array
    {
        $out = [];
        $means = array_values(array_unique(array_map(fn ($w) => $w->ar, $u->vocab)));
        foreach ($u->vocab as $w) {
            $others = array_values(array_diff($means, [$w->ar]));
            usort($others, fn ($a, $b) => crc32($w->en.$a) <=> crc32($w->en.$b));
            $out[] = (object) ['type' => 'meaning_mcq', 'prompt' => $w->en, 'answer' => $w->ar, 'distractors' => array_slice($others, 0, 3)];
            $gap = preg_replace('/(?<![\p{L}])'.preg_quote($w->en, '/').'(?![\p{L}])/iu', '_____', $w->ex, 1, $n);
            if ($n) {
                $out[] = (object) ['type' => 'gap_fill', 'prompt' => $gap, 'answer' => $w->en];
            }
        }
        foreach ($u->dialogues as $d) {
            $lines = array_values(array_unique(array_map(fn ($l) => $l->en, $d->lines)));
            if (count($lines) >= 3) {
                $out[] = (object) ['type' => 'dialogue_order', 'lines' => array_slice($lines, 0, 6)];
            }
        }
        foreach ($u->grammar as $g) {
            foreach ($g->examples as $s) {
                $words = preg_split('/\s+/u', (string) preg_replace('/[.?!]+$/u', '', $s));
                if (preg_match('/^[A-Z][^:]*[.?!]$/u', $s) && count($words) >= 3) {
                    usort($words, fn ($a, $b) => [crc32($a), $a] <=> [crc32($b), $b]);
                    $out[] = (object) ['type' => 'grammar_reorder', 'prompt' => implode(' / ', $words), 'answer' => $s];
                }
            }
        }

        return $out;
    }
}
