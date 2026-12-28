<?php

namespace App\Support;

/**
 * What an admin may change in a lesson, for each of the ways the site writes lessons. The same description draws the editor
 * (public/ui/lesson-editor.js), checks what comes back from it, and names the fields when two versions are compared.
 *
 * The editor never sees or sends the rest of a lesson (ids, drawings, generators): apply() starts from the stored
 * lesson and puts only the described fields into it. An item of a list says which stored item it came from («i»), so whatever
 * the form does not show stays with its item when the list is reordered.
 *
 * Pictures are fields like any other (LessonMedia). Recordings are kept beside the lesson: voices() lists the texts that are
 * read aloud, and «@sounds» holds what the admin chose for them.
 */
class LessonForm
{
    private const MAX_BYTES = 600000;

    /** Tags that can be typed into a rich text. Any other tag must already be in the lesson, exactly as it is. */
    private const PLAIN_TAGS = ['<p>', '</p>', '<br>', '<b>', '</b>', '<i>', '</i>', '<ul>', '</ul>', '<ol>', '</ol>', '<li>', '</li>'];

    /** Shown in the editor but not changed by it: what is heard with a text. */
    private const LOCKED = ['heard'];

    /** An uploaded picture inside a rich text (grade 3), exactly as the editor writes it. */
    private const PICTURE = '~^<img class="g3-pic" src="\.\./\.\./(media/u/[a-z0-9-]+\.(?:webp|png|jpg|gif))" alt="[^"<>]+" loading="lazy">$~u';

    private const VOID_TAGS = ['br', 'img', 'hr', 'wbr', 'col', 'input'];

    // ———— The description ————

    private static function text(string $label, int $max = 500, array $more = []): array
    {
        return ['type' => 'text', 'label' => $label, 'max' => $max] + $more;
    }

    /** Rich text: paragraphs and bold can be typed; drawings, tables and buttons in it stay as they are. */
    private static function html(string $label, int $max = 20000): array
    {
        return ['type' => 'html', 'label' => $label, 'max' => $max];
    }

    private static function page(string $label = 'الصفحة في الكتاب'): array
    {
        return ['type' => 'page', 'label' => $label];
    }

    private static function flag(string $label, string $yes, string $no): array
    {
        return ['type' => 'flag', 'label' => $label, 'yes' => $yes, 'no' => $no];
    }

    /** Options of a question and which one is right. $text: the field of an option that holds its words, if options are objects. */
    private static function choice(string|int $options, string|int $answer, ?string $text = null, int $min = 2): array
    {
        return ['type' => 'choice', 'label' => 'الخيارات', 'options' => $options, 'answer' => $answer, 'text' => $text, 'min' => $min, 'max' => 6];
    }

    /** $blank: what a new item starts from. Without it, items can be changed but not added or removed. */
    private static function list(string $label, string $one, array $of, mixed $blank = null, array $more = []): array
    {
        return ['type' => 'list', 'label' => $label, 'one' => $one, 'of' => $of, 'blank' => $blank, 'min' => 1, 'max' => 120] + $more;
    }

    private static function row(array $fields): array
    {
        return ['type' => 'row', 'fields' => $fields];
    }

    private static function pairs(string $label, string $one, string $a, string $b, int $max = 600, bool $voice = false): array
    {
        return self::list($label, $one, self::row([[0, self::text($a, $max)], [1, self::text($b, $max)]]) + ($voice ? ['voice' => [0, 1]] : []), ['', '']);
    }

    private static function lines(string $label, string $one, int $max = 500, array $more = [], array $text = []): array
    {
        return self::list($label, $one, self::text($one, $max, $text), '', $more);
    }

    /** A picture. $book: the lesson has only its name in bookimg/. $size: where its width, height and bytes are kept beside it. */
    private static function image(string $label, string $dir, bool $book = false, array $size = []): array
    {
        return ['type' => 'image', 'label' => $label, 'dir' => $dir, 'book' => $book, 'size' => $size];
    }

    /** The fields of one lesson: [path in the lesson, field]. A path that the lesson does not have is left out. */
    public static function of(string $shape, string $kind, string $key): array
    {
        $fields = self::fields($shape, $kind, $key);

        return MadeLessons::is($key) ? self::open($fields, MadeLessons::isPlay($kind) ? 0 : MadeLessons::base($key)) : $fields;
    }

    /**
     * The same for a lesson that was added in the panel (MadeLessons.php). It starts empty and is written over several saves, so
     * only its title is asked for before it is published, its lists may be empty, and items can be added to all of them.
     */
    private static function open(array $fields, int $base): array
    {
        $blank = [
            'item.skills' => (object) ['id' => '', 'text' => '', 'verified' => false],
            'unit.dialogues' => (object) ['title' => '', 'page' => 0, 'period' => 1, 'lines' => [(object) ['sp' => '', 'en' => '', 'g' => 'f'], (object) ['sp' => '', 'en' => '', 'g' => 'm']]],
            'unit.texts' => (object) ['title' => '', 'en' => '', 'page' => 0, 'topic' => ''],
            'unit.grammar' => (object) ['title' => '', 'ar' => '', 'examples' => ['']],
        ];
        $free = function (array $f) use (&$free): array {
            return match ($f['type']) {
                'text' => ['empty' => true] + $f,
                'page' => ['none' => true] + $f,
                'list' => ['min' => 0] + $f,
                'row' => ['fields' => array_map(fn ($x) => [$x[0], $free($x[1])], $f['fields'])] + $f,
                default => $f,
            };
        };
        foreach ($fields as [$path, &$f]) {
            $f = in_array($path, ['title', 't', 'item.title', 'unit.title', 'section.t'], true) ? $f : $free($f);
            isset($blank[$path]) && $f['blank'] = $blank[$path];
            $f['type'] === 'page' && $f['base'] = $base;
        }

        return $fields;
    }

    private static function fields(string $shape, string $kind, string $key): array
    {
        $o = fn (array $v): object => (object) $v;
        $subject = explode('/', $key)[0];
        $grade = (int) substr($subject, 1);
        $dir = LessonMedia::dir($subject);
        if (MadeLessons::isPlay($kind)) {
            return self::play(substr($kind, 4), $dir);
        }
        // Texts that are read aloud: true: any of them may have a recording. 'known': only a few do, so only those show it.
        $voice = LessonSound::family($subject);
        if ($shape === 'G1_COURSE') {
            $g1 = $voice === 'g1';
            $scene = ['type' => 'scene', 'dir' => $dir];
            $option = self::choice('choices', 'answer', 'label') + ['voice' => $g1 ? true : ($voice ? 'known' : false)];

            return [
                ['title', self::text('عنوان الدرس', 120)], ['goal', self::text('هدف الدرس', 200)], ['page', self::page()],
                ['steps', self::list('خطوات الشرح', 'خطوة', self::row([['text', self::text('الشرح', 400, ['voice' => $g1])], ['say', ['type' => 'heard']], ['scene', $scene]]), $o(['text' => '', 'scene' => null]))],
                ['passage', self::lines('النص المقروء', 'سطر', 200)], ['vocabulary', self::lines('كلمات الدرس', 'كلمة', 60, [], ['voice' => $voice === 'en'])],
                ['tasks', self::list('الأسئلة', 'سؤال', self::row([['prompt', self::text('السؤال', 300, ['voice' => $g1])], ['say', ['type' => 'heard']], ['scene', $scene], ['*', $option],
                    ['explain', self::text('شرح الجواب', 400, ['voice' => $g1 ? 'known' : false, 'say' => 'sayExplain'])], ['hint', self::text('تلميح', 400)]]), $o(['prompt' => '', 'scene' => null, 'choices' => [$o(['label' => '']), $o(['label' => ''])], 'answer' => 0, 'explain' => '']))],
                ['hint', self::text('تلميح الدرس', 400)],
                ['guidedPractice', self::list('مع الكبير', 'نشاط', self::row([['title', self::text('العنوان', 80)], ['text', self::text('النشاط', 400, ['voice' => $g1 ? 'known' : false])]]), $o(['title' => '', 'text' => '']))],
                ['homeActivity', self::row([['title', self::text('نشاط البيت: العنوان', 80)], ['text', self::text('نشاط البيت', 400, ['voice' => $g1 ? 'known' : false])]])],
            ];
        }
        if ($shape === 'G3') {
            $q = self::list('أسئلة الاختبار', 'سؤال', self::row([['q', self::html('السؤال', 2000) + ['dir' => $dir]], ['*', self::choice('o', 'a')], ['ex', self::text('شرح الجواب', 400)]]), $o(['q' => '', 'o' => ['', '', ''], 'a' => 0, 'ex' => '']));

            return $kind === 'basic' ? [
                ['t', self::text('العنوان', 120)], ['d', self::text('الوصف', 200)], ['ask', self::text('السؤال فوق كل بطاقة', 120)],
                ['cards', self::list('البطاقات', 'بطاقة', self::row([[0, self::text('وجه البطاقة', 80)], [1, self::text('الجواب', 120)], [2, self::text('شرح الجواب', 300)]]), ['', '', ''], ['min' => 4])],
            ] : [
                ['t', self::text('عنوان الدرس', 120)], ['pg', self::page()], ['goals', self::lines('أهداف الدرس', 'هدف', 200)],
                ['steps', self::list('خطوات الشرح', 'خطوة', self::row([['h', self::text('العنوان', 120)], ['b', self::html('الشرح') + ['dir' => $dir]],
                    ['ck', self::row([['q', self::html('سؤال سريع بعد الخطوة', 2000) + ['dir' => $dir]], ['*', self::choice('o', 'a')], ['ex', self::text('شرح الجواب', 400)]])]]) + ['voice' => $voice ? ['h', 'b'] : false], $o(['h' => '', 'b' => '<p></p>']))],
                ['qs', $q],
            ];
        }
        if ($shape === 'CURR') {
            return [
                ['item.title', self::text('عنوان الدرس', 160)], ['item.page', self::page()],
                ['item.skills', self::list('مهارات الدرس', 'مهارة', self::row([['text', self::text('المهارة', 200)]]))],
                ['content.t', self::text('الفكرة', 800, ['voice' => true])], ['content.r', self::lines('القواعد', 'قاعدة', 500, [], ['voice' => true])],
                ['content.ex', self::pairs('أمثلة محلولة', 'مثال', 'المثال', 'الحل', 800, true)], ['content.act', self::text('نشاط', 800, ['voice' => true])],
                ['content.err', self::pairs('أخطاء شائعة', 'خطأ', 'الحل الخطأ', 'التصحيح', 600, true)],
            ];
        }
        if ($shape === 'ENC') {
            $word = self::row([['en', self::text('بالإنجليزية', 80, ['ltr' => true, 'voice' => true])], ['ar', self::text('بالعربية', 160, ['empty' => true])]]);
            $en = fn (string $label, int $max = 300, array $more = []) => self::text($label, $max, ['ltr' => true] + $more);

            return $kind !== 'unit' ? [
                ['title', $en('العنوان', 120)], ['ar', self::text('العنوان بالعربية', 160)], ['desc', self::text('الوصف', 300)],
                ['items', self::list('الكلمات', 'كلمة', $word)], ['groups', self::list('المجموعات', 'مجموعة', self::row([['title', $en('العنوان', 120)], ['ar', self::text('الشرح', 400, ['voice' => true, 'lang' => 'ar'])], ['items', self::list('الكلمات', 'كلمة', $word)]]))],
            ] : [
                ['unit.title', $en('عنوان الوحدة', 120)], ['unit.page', self::page()],
                ['unit.vocab', self::list('الكلمات', 'كلمة', self::row([['en', $en('الكلمة', 80, ['voice' => true])], ['ar', self::text('المعنى', 160)], ['ex', $en('مثال', 300, ['voice' => true, 'empty' => true])]]),
                    $o(['en' => '', 'ar' => '', 'ex' => '', 'pos' => '', 'audio' => '']), ['min' => 4])],
                ['unit.dialogues', self::list('المحادثات', 'محادثة', self::row([['title', $en('العنوان', 120)], ['lines', self::list('الجمل', 'جملة', self::row([['sp', $en('المتحدّث', 40)], ['en', $en('الجملة', 400, ['voice' => true])]]),
                    $o(['sp' => '', 'en' => '', 'g' => 'f']), ['min' => 2])]]))],
                ['unit.texts', self::list('نصوص القراءة', 'نص', self::row([['title', $en('العنوان', 120)], ['en', $en('النص', 4000, ['voice' => 'sentences'])]]))],
                ['unit.sentences', self::list('جمل الوحدة', 'جملة', self::row([['en', $en('الجملة', 300, ['voice' => true])]]), $o(['en' => '', 'ar' => '']))],
                ['unit.grammar', self::list('القواعد', 'قاعدة', self::row([['title', self::text('العنوان', 160)], ['ar', self::text('الشرح', 800, ['voice' => true, 'lang' => 'ar'])], ['examples', self::list('الأمثلة', 'مثال', $en('المثال', 200, ['voice' => true]), '')]]))],
            ];
        }
        if ($kind === 'section') {
            [, $part] = array_pad(explode(':', $key), 2, '');

            return [
                ['section.t', self::text('عنوان القسم', 160)], ['section.pg', self::page()], ['listen', self::text('نص الاستماع', 160)],
                ['section.paras', self::list('فقرات النص', 'فقرة', self::text('الفقرة', 3500, ['voice' => $part === 'read']), '')],
                ['section.verses', self::list('أبيات القصيدة', 'بيت', self::row([[0, self::text('صدر البيت', 160)], [1, self::text('عجز البيت', 160)]]) + ['voice' => $part === 'poem' ? [0, 1] : false], ['', ''])],
                ['section.lines', self::list('أسطر القصيدة', 'سطر', self::text('السطر', 200, ['voice' => $part === 'poem']), '')],
                ['section.voc', self::pairs('معاني الكلمات', 'كلمة', 'الكلمة', 'المعنى', 300)],
                ['section.pts', self::lines('الأفكار والقواعد', 'فكرة', 500, [], ['voice' => $part === 'grammar'])],
                ['section.q', self::list('الأسئلة', 'سؤال', self::row([[0, self::text('السؤال', 300)], ['*', self::choice(1, 2)], [3, self::text('شرح الجواب', 300)]]), ['', ['', '', ''], 0, ''])],
                ['section.img', self::pictures($dir)],
            ];
        }
        // Grades 6 and 8 have pictures cut out of the book; the others show whole pages of it, by their numbers.
        $book = $grade === 6 || $grade === 8 ? self::pictures($dir, [2, 3])
            : self::list('صفحات الدرس من كتاب الطالب', 'صفحة', ['type' => 'leaf', 'label' => 'الصفحة', 'dir' => $dir], 0, ['maybe' => true, 'max' => 40]);

        // The activities of the book are part of the site's own lessons; only an added lesson gets them from here.
        $activities = MadeLessons::is($key) && ($grade === 6 || $grade === 8) ? self::list('أنشطة من الكتاب', 'نشاط', self::row([[0, self::text('النشاط', 200)], [1, self::page()]]), ['', 1]) : null;

        return [
            ['t', self::text('عنوان الدرس', 160)], ['pg', self::page()], ...($activities ? [['acts', $activities]] : []), ['pts', self::lines('الأفكار الرئيسة', 'فكرة', 600, [], ['voice' => $voice !== null])],
            ['terms', self::list('المفاهيم', 'مفهوم', self::row([[0, self::text('المفهوم', 600, ['voice' => $voice === 'en'])], [1, self::text('المعنى', 600)]]), ['', ''])],
            ['facts', self::list('صواب أم خطأ', 'عبارة', self::row([[0, self::text('العبارة', 300)], [1, self::flag('الجواب', 'صواب', 'خطأ')]]), ['', 1])],
            ['ex', self::pairs('أمثلة محلولة', 'مثال', 'المثال', 'الحل')],
            ['bq', self::list('من تمارين الكتاب', 'تمرين', self::row([[0, self::text('التمرين', 500)], [1, self::text('الإجابة', 500)], [2, self::page()]]), ['', '', 1])],
            ['bmc', self::list('أسئلة كتاب الطالب', 'سؤال', self::row([[0, self::text('السؤال', 600)], ['*', self::choice(1, 2)], [3, self::page()], [4, self::image('صورة مع السؤال', $dir) + ['maybe' => true]]]), ['', ['', '', ''], 0, 1])],
            ['img', $book],
        ];
    }

    /** A lab or an adventure that was added in the panel. live-play.js draws it. */
    private static function play(string $play, string $dir): array
    {
        $o = fn (array $v): object => (object) $v;
        $image = ['maybe' => true] + self::image('صورة (إن أردت)', $dir);
        $of = match ($play) {
            'quiz' => self::list('الأسئلة', 'سؤال', self::row([['q', self::text('السؤال', 400)], ['*', self::choice('o', 'a')], ['ex', self::text('شرح الجواب (إن أردت)', 400, ['empty' => true])], ['img', $image]]), $o(['q' => '', 'o' => ['', '', ''], 'a' => 0, 'ex' => '', 'img' => ''])),
            'match' => self::pairs('الأزواج', 'زوج', 'العمود الأول', 'ما يناسبه في العمود الثاني', 120),
            'order' => self::lines('الجمل', 'جملة', 200),
            'cards' => self::pairs('البطاقات', 'بطاقة', 'وجه البطاقة', 'ظهر البطاقة', 200),
            'steps' => self::list('خطوات التجربة', 'خطوة', self::row([['h', self::text('عنوان الخطوة (إن أردت)', 80, ['empty' => true])], ['b', self::text('ماذا نفعل؟', 600)], ['img', $image]]), $o(['h' => '', 'b' => '', 'img' => ''])),
        };
        $facts = self::list('أتوقّع ثم أتحقّق', 'عبارة', self::row([[0, self::text('العبارة', 300)], [1, self::flag('الجواب', 'صواب', 'خطأ')], [2, self::text('لماذا؟ (إن أردت)', 300, ['empty' => true])]]), ['', 1, '']);

        return [['t', self::text('العنوان', 80)], ['s', self::text('وصف قصير يظهر تحت العنوان', 120)], ['items', ['max' => 40] + $of], ...($play === 'steps' ? [['facts', ['max' => 20] + $facts]] : [])];
    }

    /** Pictures cut out of the book, each with its page. */
    private static function pictures(string $dir, array $size = []): array
    {
        return self::list('صور من كتاب الطالب', 'صورة', self::row([[0, self::image('الصورة', $dir, true, $size)], [1, self::page()]]), ['', 1, ...array_map(fn () => 0, $size)], ['maybe' => true, 'max' => 60]);
    }

    /** The pictures of English and mathematics of grades 6 and 8 are kept beside the lesson. */
    private static function beside(object $lesson): ?array
    {
        $name = self::picturesOf($lesson);
        if ($name === null) {
            return null;
        }
        // b: the book, by the way the subject names its books (1 and 2, or 6A and 6B).
        $sem = $lesson->data->unit->sem ?? $lesson->data->content->b ?? 1;
        $blank = ['f' => '', 'p' => 1, 'b' => $lesson->pics[0]->b ?? ($name === 'bookImages' ? substr($lesson->key, 1, 1).($sem === 2 ? 'B' : 'A') : $sem), 'w' => 0, 'h' => 0, 'z' => 0];
        $fields = [['f', self::image('الصورة', LessonMedia::dir(explode('/', $lesson->key)[0]), true, ['w', 'h', 'z'])], ['p', self::page()]];
        if ($name === 'bookImages') {
            $blank += ['words' => [], 'role' => []];
            $fields[] = ['words', ['type' => 'tags', 'label' => 'كلمة الوحدة التي في الصورة (إن وُجدت)', 'max' => 80, 'ltr' => true]];
        }

        return self::list('صور من كتاب الطالب', 'صورة', self::row($fields), (object) $blank, ['maybe' => true, 'min' => 0, 'max' => 60]);
    }

    private static function picturesOf(object $lesson): ?string
    {
        return MadeLessons::isPlay($lesson->kind) ? null : match (explode('/', $lesson->key)[0]) {
            'g6-english', 'g8-english' => $lesson->kind === 'unit' ? 'bookImages' : null,
            'g6-math', 'g8-math' => 'figures',
            default => null,
        };
    }

    /** The extra questions kept beside the lesson. */
    private static function bank(bool $made): array
    {
        return ($made ? ['min' => 0] : []) + self::list($made ? 'أسئلة الدرس' : 'أسئلة إضافية', 'سؤال', self::row([['q', self::text('السؤال', 600)], ['*', self::choice('o', 'a')], ['ex', self::text('شرح الجواب', 500)]]), (object) ['q' => '', 'o' => ['', '', ''], 'a' => 0, 'ex' => '', 'src' => 'admin']);
    }

    // ———— From a stored lesson to the form, and back ————

    /**
     * What the editor draws: sections with their description and their values.
     *
     * @return array<int,array{path:string,field:array,value:mixed}>
     */
    public static function model(object $lesson, string $shape): array
    {
        $out = [];
        foreach (self::sections($lesson, $shape) as [$path, $field, $value]) {
            $out[] = ['path' => $path, 'field' => self::face($field), 'value' => self::read($field, $value)];
        }

        return $out;
    }

    /** The description as the editor needs it: what a new item starts from is given in the form's own way («new»). */
    private static function face(array $f): array
    {
        if ($f['type'] === 'row') {
            $f['fields'] = array_map(fn ($x) => [$x[0], self::face($x[1])], $f['fields']);
        } elseif ($f['type'] === 'list') {
            if ($f['blank'] !== null) {
                $f['new'] = self::read($f['of'], $f['blank']);
            }
            $f['of'] = self::face($f['of']);
        }
        unset($f['blank']);

        return $f;
    }

    /** Puts what the editor sent into the stored lesson. Problems are listed in $errors as [path in the form => message]. */
    public static function apply(object $lesson, string $shape, array $sent, array &$errors): object
    {
        $new = self::copy($lesson);
        $tags = self::tags($lesson);
        foreach (self::sections($lesson, $shape) as [$path, $field, $value]) {
            if (! array_key_exists($path, $sent)) {
                if ($field['maybe'] ?? false) {
                    continue; // a page that was opened before this field was there
                }
                $errors[$path] = 'ينقص هذا القسم. أعد فتح الصفحة.';

                continue;
            }
            $was = $value;
            $value = self::write($field, $value, $sent[$path], $path, $errors, $tags);
            if ($value === $was) {
                continue;
            }
            match ($path) {
                '@bank' => $new->bank = $value,
                '@pics' => $new->pics = $value,
                default => self::put($new, $path, $value),
            };
        }
        if ($errors) {
            return $new;
        }
        if ($shape === 'G3' && isset($new->data->cards[0][2])) {
            self::cards($new->data);
        }
        $new->sounds = self::sounds($lesson, $new, $shape, $sent['@sounds'] ?? null, $errors);
        if ($lesson->made) {
            MadeLessons::finish($new, $shape);
        } elseif ($shape === 'ENC' && isset($new->data->unit)) {
            $new->data->unit->seeds = self::seeds($new->data->unit, $lesson->data->unit, $sent);
            self::mirror($new->data);
        }
        if (strlen(self::enc($new)) > self::MAX_BYTES) {
            $errors[''] = 'الدرس طويل جدًا.';
        }

        return $new;
    }

    /**
     * The recordings the admin chose, for the texts as they are now. $sent: place in the form => file, or '' for none. Without it
     * (a page opened before this was there) each text keeps what it had.
     */
    private static function sounds(object $lesson, object $new, string $shape, mixed $sent, array &$errors): array
    {
        $out = [];
        if (! is_array($sent)) {
            $had = [];
            foreach ($lesson->sounds ? self::voices($lesson, $shape) : [] as $p) {
                isset($lesson->sounds[$p['path']]) && $had[$p['text']] = $lesson->sounds[$p['path']];
            }
            foreach ($had ? self::voices($new, $shape) : [] as $p) {
                isset($had[$p['text']]) && $out[$p['path']] = $had[$p['text']];
            }

            return $out;
        }
        foreach ($sent ? self::voices($new, $shape) : [] as $p) {
            $f = $sent[$p['at']] ?? null;
            unset($sent[$p['at']]);
            if ($f === '' || (is_string($f) && LessonMedia::exists($f, 'audio'))) {
                $out[$p['path']] = $f;
            } elseif ($f !== null) {
                $errors[$p['at']] = 'لم نجد هذا التسجيل على الموقع. ارفعه من جديد.';
            }
        }
        if ($sent) {
            $errors[(string) array_key_first($sent)] = 'تغيّر مكان هذا التسجيل. أعد فتح الصفحة.';
        }

        return $out;
    }

    /**
     * The texts of a lesson that are read aloud. at: place in the form. path: place in the stored lesson. text: the words.
     * list: what it is counted in. owner, say: the part of the lesson that names its recording. lang: the language, if not the lesson's.
     *
     * @return list<array{at:string,path:string,text:string,name:string,list:string,owner:mixed,say:string,lang:?string}>
     */
    public static function voices(object $lesson, string $shape): array
    {
        $out = [];
        foreach (self::sections($lesson, $shape) as [$path, $field, $value]) {
            if ($path[0] !== '@') {
                self::voice($field, $value, $path, $path, $path, $field['label'] ?? '', $lesson->data, $out);
            }
        }

        return $out;
    }

    private static function voice(array $f, mixed $v, string $at, string $path, string $list, string $name, mixed $owner, array &$out): void
    {
        $on = $f['voice'] ?? false;
        $add = function (string $text, string $sub = '', string $deep = '', mixed $who = null) use (&$out, $f, $at, $path, $list, $name, $owner) {
            // «*» is a line between two parts of a text.
            if ($text !== '' && $text !== '*') {
                $out[] = ['at' => $at.$sub, 'path' => $path.$deep, 'text' => $text, 'name' => $name, 'list' => $list, 'owner' => $who ?? $owner, 'say' => $f['say'] ?? 'say', 'lang' => $f['lang'] ?? null];
            }
        };
        switch ($f['type']) {
            case 'text':
                if ($on === 'sentences') {
                    foreach (self::sentences((string) $v) as $n => $s) {
                        $add($s, '.'.$n, '.'.$n);
                    }
                } elseif ($on) {
                    $add(self::clean((string) $v));
                }
                break;
            case 'row':
                if ($on) {
                    $add(self::clean(implode(' ', array_map(fn ($k) => strip_tags((string) preg_replace('/<[^>]*>/', ' ', (string) self::prop($v, $k))), $on))), '', '', $v);
                }
                foreach (self::shown($f, $v) as [$k, $sub]) {
                    if ($k === '*') {
                        foreach ($sub['voice'] ?? false ? self::prop($v, $sub['options']) : [] as $n => $x) {
                            $words = self::clean((string) ($sub['text'] ? $x->{$sub['text']} : $x));
                            $add($words, '.*.'.$n, '.'.$sub['options'].'.'.$n, $x);
                        }
                    } else {
                        self::voice($sub, self::prop($v, $k), $at.'.'.$k, $path.'.'.$k, $list, trim($name.' › '.($sub['label'] ?? ''), ' ›'), $v, $out);
                    }
                }
                break;
            case 'list':
                foreach ($v as $i => $x) {
                    self::voice($f['of'], $x, $at.'.'.$i, $path.'.'.$i, $path, $name.' › '.$f['one'].' '.($i + 1), is_object($x) ? $x : $owner, $out);
                }
        }
    }

    /** English texts are read one sentence at a time (g6/english/app.js). */
    private static function sentences(string $s): array
    {
        $out = [];
        foreach (preg_split('/\n\s*\n/u', $s) as $p) {
            array_push($out, ...preg_split('/(?<=[.!?])\s+(?=[A-Z"\'])/u', $p));
        }

        return array_values(array_filter(array_map(fn ($x) => self::clean(str_replace("\n", ' ', $x)), $out), fn ($x) => $x !== ''));
    }

    /** What is kept beside the lesson, after a change. Nothing changed: the same text, byte for byte. */
    public static function attach(?string $attached, object $old, object $new): ?string
    {
        $a = json_decode((string) $attached);
        $a = is_object($a) ? $a : new \stdClass;
        $was = self::enc($a);
        if (self::enc($new->bank) !== self::enc($old->bank)) {
            $a->qbank = $new->bank;
        }
        if (self::enc($new->pics) !== self::enc($old->pics)) {
            $a->{self::picturesOf($new)} = $new->pics;
        }
        if ($new->sounds !== $old->sounds) {
            if ($new->sounds) {
                $a->sounds = (object) $new->sounds;
            } else {
                unset($a->sounds);
            }
        }

        return self::enc($a) === $was ? $attached : (get_object_vars($a) ? self::enc($a) : null);
    }

    /** What the published file needs beside the lesson and its extra questions: pictures and recordings that are not the site's. */
    public static function extra(object $lesson, object $site, string $shape): array
    {
        return array_filter([
            'pics' => self::enc($lesson->pics) === self::enc($site->pics) ? null : ($lesson->pics ?? []),
            'sounds' => LessonSound::site(explode('/', $lesson->key)[0], $lesson, $shape) ?: null,
        ], fn ($x) => $x !== null);
    }

    /** A stored version as one object: data (the lesson), kind, key, made (added in the panel), and what is beside it: bank, pics (or null) and sounds. */
    public static function lesson(string $payload, ?string $attached, string $kind, string $key): object
    {
        $a = json_decode((string) $attached);

        $a = is_object($a) ? $a : new \stdClass;
        $l = (object) ['data' => json_decode($payload, false, 512, JSON_THROW_ON_ERROR), 'kind' => $kind, 'key' => $key, 'made' => MadeLessons::is($key), 'bank' => is_array($a->qbank ?? null) ? $a->qbank : null, 'pics' => null, 'sounds' => (array) ($a->sounds ?? [])];
        $l->pics = ($name = self::picturesOf($l)) && is_array($a->$name ?? null) ? $a->$name : null;

        return $l;
    }

    private static function sections(object $lesson, string $shape): array
    {
        $out = [];
        $data = $lesson->data;
        if ($shape === 'G3' && isset($data->cards)) {
            // The explanations of the cards are kept apart, under the words on the front of the card.
            $data = self::copy($data);
            $data->cards = array_map(fn ($c) => [$c[0], $c[1], $data->ex->{$c[0]} ?? ''], $data->cards);
        }
        foreach (self::of($shape, $lesson->kind, $lesson->key) as [$path, $field]) {
            $v = self::get($data, $path);
            if (($field['maybe'] ?? false) ? $v === null || is_array($v) : $v !== null && ($lesson->made || ! ($v === [] && $field['type'] === 'list'))) {
                $out[] = [$path, $field, $v ?? []];
            }
        }
        if ($field = self::beside($lesson)) {
            $out[] = ['@pics', $field, $lesson->pics ?? []];
        }
        if ($lesson->bank || ($lesson->made && $lesson->bank !== null)) {
            $out[] = ['@bank', self::bank($lesson->made), $lesson->bank];
        }

        return $out;
    }

    private static function read(array $f, mixed $v): mixed
    {
        switch ($f['type']) {
            case 'row':
                $out = [];
                foreach (self::shown($f, $v) as [$k, $sub]) {
                    $out[$k] = self::read($sub, $k === '*' ? $v : self::prop($v, $k));
                }

                return (object) $out;
            case 'list':
                return array_map(fn ($i, $x) => ['i' => $i, 'v' => self::read($f['of'], $x)], array_keys($v), $v);
            case 'choice':
                $o = self::prop($v, $f['options']);

                return ['o' => array_map(fn ($i, $x) => ['i' => $i, 'v' => $f['text'] ? $x->{$f['text']} : $x] + ($f['text'] && ($s = self::scene($x->scene ?? null)) ? ['scene' => $s] : []), array_keys($o), $o), 'a' => self::prop($v, $f['answer'])];
            case 'scene':
                // A picture, and in words the drawing it was put in place of; or the drawing alone.
                $photo = ($v->type ?? null) === 'photo';

                return ['d' => self::drawn($photo ? $v->was ?? null : $v), 'f' => $photo ? LessonMedia::full($v->src, $f['dir'], false) : '', 'alt' => $photo ? $v->alt : ''];
            case 'image':
                return LessonMedia::full(is_string($v) ? $v : '', $f['dir'], $f['book']);
            case 'leaf':
                [$n, $src] = is_array($v) ? $v : [(int) $v, null];

                return ['p' => $n ?: null, 'f' => $src === null ? '' : LessonMedia::full($src, $f['dir'], false)];
            case 'tags':
                return implode(', ', (array) $v);
            default:
                return $v;
        }
    }

    /** The fields this item has: not every question has a hint, and a counting question has no options. */
    private static function shown(array $f, mixed $v): array
    {
        return array_values(array_filter($f['fields'], function ($x) use ($v) {
            [$k, $sub] = $x;
            if ($sub['type'] === 'choice') {
                $o = self::prop($v, $sub['options']);

                return is_array($o) && count($o) >= 2 && is_int(self::prop($v, $sub['answer']));
            }
            $p = self::prop($v, $k);

            if ($sub['type'] === 'heard') {
                // Only when it says something other than the text itself: in a listening question it is what the child must recognise.
                return is_string($p) && trim($p) !== '' && (($v->listen ?? false) || self::words($p) !== self::words($v->prompt ?? $v->text ?? ''));
            }

            if ($sub['type'] === 'scene') {
                // Where the child moves things in the drawing itself, it stays.
                return ! isset($v->kind) || self::scene($p) !== null;
            }

            return ($sub['maybe'] ?? false) || ($p !== null && ! ($p === [] && $sub['type'] === 'list'));
        }));
    }

    private static function write(array $f, mixed $old, mixed $new, string $at, array &$errors, array $tags): mixed
    {
        $bad = function (string $why) use ($at, &$errors, $old) {
            $errors[$at] ??= $why;

            return $old;
        };
        switch ($f['type']) {
            case 'text':
                if (! is_string($new)) {
                    return $bad('هذا الحقل ناقص. أعد فتح الصفحة.');
                }
                $s = self::clean($new);
                if ($s === '' && ! ($f['empty'] ?? false) && (($f['fresh'] ?? false) || self::clean((string) $old) !== '')) {
                    return $bad('اكتب هنا شيئًا.');
                }
                if ($s === self::clean((string) $old)) {
                    return $old;
                }
                if (mb_strlen($s) > max($f['max'], mb_strlen((string) $old))) {
                    return $bad('النص طويل: الحد '.$f['max'].' حرف.');
                }

                return preg_match('/<[a-z\/!?]/i', $s) ? $bad('اترك فراغًا بعد إشارة «<» حتى لا يختفي ما بعدها.') : $s;
            case 'html':
                if (! is_string($new)) {
                    return $bad('هذا الحقل ناقص. أعد فتح الصفحة.');
                }
                if ($new === $old && ! ($f['fresh'] ?? false)) {
                    return $old;
                }
                $s = self::clean($new, true);
                if (mb_strlen($s) > max($f['max'], mb_strlen((string) $old) + 2000)) {
                    return $bad('النص طويل جدًا.');
                }
                if (trim(html_entity_decode(strip_tags($s))) === '' && ! str_contains($s, '<svg') && ! str_contains($s, '<img')) {
                    return $bad('اكتب هنا شيئًا.');
                }

                return ($why = self::unsafe($s, $tags)) ? $bad($why) : $s;
            case 'image':
                if (! is_string($new)) {
                    return $bad('هذه الصورة ناقصة. أعد فتح الصفحة.');
                }
                if ($new === self::read($f, $old)) {
                    return $new === '' && ! ($f['maybe'] ?? false) ? $bad('اختر الصورة.') : $old;
                }
                if ($new === '') {
                    return ($f['maybe'] ?? false) ? '' : $bad('اختر الصورة.');
                }

                return LessonMedia::exists($new, 'image') ? LessonMedia::stored($new, $f['dir'], $f['book']) : $bad('لم نجد هذه الصورة على الموقع. ارفعها من جديد.');
            case 'leaf':
                $n = is_array($new) ? ($new['p'] ?? null) : null;
                $src = is_array($new) ? ($new['f'] ?? null) : null;
                if (['p' => $n, 'f' => $src] === self::read($f, $old) && $n) {
                    return $old;
                }
                if (! is_int($n) || $n % 1000 < 1 || $n % 1000 > 400 || $n < 1 || $n >= 2000 || ! is_string($src)) {
                    return $bad('رقم الصفحة بين 1 و400.');
                }
                if ($src === '') {
                    return LessonMedia::exists($f['dir'].'bookimg/p'.$n.'.webp', 'image') ? $n : $bad('لا توجد على الموقع صورة لهذه الصفحة. اختر صورة لها.');
                }

                return LessonMedia::exists($src, 'image') ? [$n, LessonMedia::stored($src, $f['dir'], false)] : $bad('لم نجد هذه الصورة على الموقع. ارفعها من جديد.');
            case 'scene':
                $src = is_array($new) ? ($new['f'] ?? null) : null;
                $alt = is_array($new) && is_string($new['alt'] ?? null) ? self::clean($new['alt']) : null;
                if (! is_string($src) || $alt === null) {
                    return $bad('هذه الصورة ناقصة. أعد فتح الصفحة.');
                }
                $photo = ($old->type ?? null) === 'photo';
                if ($src === '') {
                    return $photo ? $old->was ?? null : $old; // without a picture the lesson's own drawing is back
                }
                if (mb_strlen($alt) > 120 || preg_match('/[<>"]/', $alt)) {
                    return $bad('وصف الصورة كلمات قليلة: الحد 120 حرفًا.');
                }
                if ($photo && $alt !== '' && $src === LessonMedia::full($old->src, $f['dir'], false)) {
                    return $alt === $old->alt ? $old : (object) array_replace(get_object_vars($old), ['alt' => $alt]);
                }
                if ($alt === '') {
                    return $bad('اكتب ما في الصورة بكلمات قليلة: يسمعها الطفل الذي لا يرى.');
                }
                if (! LessonMedia::exists($src, 'image')) {
                    return $bad('لم نجد هذه الصورة على الموقع. ارفعها من جديد.');
                }
                [$w, $h] = LessonMedia::size($src);

                return (object) ['type' => 'photo', 'src' => LessonMedia::stored($src, $f['dir'], false), 'alt' => $alt, 'w' => $w, 'h' => $h, 'was' => $photo ? $old->was ?? null : $old];
            case 'tags':
                if (! is_string($new) || mb_strlen($new) > $f['max'] || preg_match('/[<>]/', $new)) {
                    return $bad('اكتب كلمة أو كلمتين، وبينهما فاصلة.');
                }

                return $new === self::read($f, $old) ? $old : array_values(array_unique(array_filter(array_map(self::clean(...), preg_split('/[,،]/u', $new)), fn ($x) => $x !== '')));
            case 'page':
                // Pages of the second book are written as 1000 and more; the form shows the printed number.
                return $new === $old || (($f['none'] ?? false) && $new === 0) || (is_int($new) && $new % 1000 >= 1 && $new % 1000 <= 400 && $new > 0 && $new < 2000) ? $new : $bad('رقم الصفحة بين 1 و400.');
            case 'flag':
                return in_array($new, [0, 1], true) ? $new : $bad('اختر الجواب.');
            case 'row':
                if (! is_array($new)) {
                    return $bad('هذا الجزء ناقص. أعد فتح الصفحة.');
                }
                $out = self::copy($old);
                foreach (self::shown($f, $old) as [$k, $sub]) {
                    if (in_array($sub['type'], self::LOCKED, true) || (in_array($sub['type'], ['image', 'scene', 'tags'], true) && ! array_key_exists($k, $new))) {
                        continue; // not sent: as it was. A picture that must be there is missed below.
                    }
                    if ($k === '*') {
                        $out = self::choose($sub, $out, $new['*'] ?? null, $at, $errors);
                    } else {
                        $was = self::prop($old, $k);
                        $now = self::write($sub, $was, $new[$k] ?? null, $at.'.'.$k, $errors, $tags);
                        if ($now === $was) {
                            continue; // also a picture or a drawing that is not there: the item stays as it is stored
                        }
                        self::set($out, $k, $now);
                        if ($sub['type'] === 'image') {
                            self::resize($out, $sub, $was, (string) $now);
                            if ($now === '' && is_array($out) && $k === count($out) - 1) {
                                array_pop($out); // a question without a picture has no place for one
                            }
                        }
                    }
                }

                return $out;
            case 'list':
                return self::items($f, $old, $new, $at, $errors, $tags);
        }

        return $old;
    }

    /** The size kept beside a picture follows it. Where missions of the site ask for the book's picture by name, «was» keeps that name. */
    private static function resize(mixed &$item, array $f, mixed $was, string $now): void
    {
        if ($f['size'] && $now !== '') {
            foreach (array_combine($f['size'], array_slice(LessonMedia::size(LessonMedia::full($now, $f['dir'], $f['book'])), 0, count($f['size']))) as $k => $n) {
                self::set($item, $k, $n);
            }
        }
        if (is_object($item) && (string) $was !== '') {
            $item->was ??= $was;
            if ($item->was === $now) {
                unset($item->was);
            }
        }
    }

    private static function items(array $f, array $old, mixed $new, string $at, array &$errors, array $tags): array
    {
        $fixed = $f['blank'] === null;
        if (! is_array($new) || ! array_is_list($new) || ($fixed && count($new) !== count($old))) {
            $errors[$at] = 'هذه القائمة ناقصة. أعد فتح الصفحة.';

            return $old;
        }
        $whole = $f['fresh'] ?? false;
        if (count($new) < ($whole ? $f['min'] : min($f['min'], count($old))) || count($new) > max($f['max'], count($old))) {
            $errors[$at] = count($new) < $f['min'] ? 'أبقِ '.$f['min'].' على الأقل في هذه القائمة.' : 'هذه القائمة طويلة: الحد '.$f['max'].'.';

            return $old;
        }
        $out = $seen = $used = [];
        foreach ($new as $n => $x) {
            $i = is_array($x) ? ($x['i'] ?? null) : false;
            $known = is_int($i) && isset($old[$i]) && ! isset($used[$i]);
            if ($i === false || ($i !== null && ! $known) || ($fixed && $i !== $n)) {
                $errors[$at] = 'تغيّرت هذه القائمة. أعد فتح الصفحة.';

                return $old;
            }
            $known && $used[$i] = true;
            $before = count($errors);
            $v = self::write($known && ! $whole ? $f['of'] : self::fresh($f['of']), $known ? $old[$i] : self::copy($f['blank']), $x['v'] ?? null, $at.'.'.$n, $errors, $tags);
            $same = is_string($v) ? self::clean($v) : self::enc($v);
            if (isset($seen[$same]) && ! ($known && $seen[$same]) && count($errors) === $before) {
                $errors[$at.'.'.$n] = 'هذا مكرّر في القائمة نفسها.';
            }
            $seen[$same] = $known;
            $out[] = $v;
        }

        return $out;
    }

    /** In a new item an empty text is not «as it was»: it must be filled. */
    private static function fresh(array $f): array
    {
        if (in_array($f['type'], ['text', 'html', 'choice', 'list'], true)) {
            return $f + ['fresh' => true];
        }
        if ($f['type'] === 'row') {
            $f['fields'] = array_map(fn ($x) => [$x[0], self::fresh($x[1])], $f['fields']);
        }

        return $f;
    }

    /** The options and the right one. A drawing that only shows the words of its option follows them. */
    private static function choose(array $f, mixed $old, mixed $new, string $at, array &$errors): mixed
    {
        $out = self::copy($old);
        $have = self::prop($old, $f['options']);
        $list = is_array($new) ? ($new['o'] ?? null) : null;
        $a = is_array($new) ? ($new['a'] ?? null) : null;
        if (! is_array($list) || ! array_is_list($list) || ! is_int($a)) {
            $errors[$at.'.*'] = 'الخيارات ناقصة. أعد فتح الصفحة.';

            return $out;
        }
        if (count($list) < $f['min'] || count($list) > max($f['max'], count($have)) || ! isset($list[$a])) {
            $errors[$at.'.*'] = ! isset($list[$a]) && count($list) >= $f['min'] ? 'حدّد الجواب الصحيح.' : 'الخيارات بين '.$f['min'].' و'.$f['max'].'.';

            return $out;
        }
        $opts = $texts = [];
        foreach ($list as $n => $x) {
            $i = is_array($x) ? ($x['i'] ?? null) : null;
            $s = is_array($x) && is_string($x['v'] ?? null) ? self::clean($x['v']) : '';
            $was = is_int($i) && isset($have[$i]) ? $have[$i] : null;
            $words = $f['text'] && $was ? $was->{$f['text']} : $was;
            // Options that are drawings only have no words of their own (grade 1), and stay without.
            if ($s === '' && (($f['fresh'] ?? false) || $was === null || trim((string) $words) !== '')) {
                $errors[$at.'.*.'.$n] = 'اكتب هذا الخيار أو احذفه.';
            } elseif (mb_strlen($s) > max(200, mb_strlen((string) $words))) {
                $errors[$at.'.*.'.$n] = 'الخيار طويل: الحد 200 حرف.';
            } elseif (preg_match('/<[a-z\/!?]/i', $s) && $s !== self::clean((string) $words)) {
                $errors[$at.'.*.'.$n] = 'اترك فراغًا بعد إشارة «<» حتى لا يختفي ما بعدها.';
            } elseif ($s !== '' && in_array($s, $texts, true)) {
                $errors[$at.'.*.'.$n] = 'هذا الخيار مكرّر.';
            }
            $texts[] = $s;
            $s = $s === self::clean((string) $words) ? $words : $s;
            if (! $f['text']) {
                $opts[] = $s;

                continue;
            }
            $o = $was ? self::copy($was) : (object) [$f['text'] => ''];
            if (($o->scene->type ?? null) === 'symbol' && self::clean($o->scene->value ?? '') === self::clean((string) $words)) {
                $o->scene->value = $s;
            }
            $o->{$f['text']} = $s;
            $opts[] = $o;
        }
        self::set($out, $f['options'], $opts);
        self::set($out, $f['answer'], $a);

        return $out;
    }

    /** The explanations of grade 3 cards go back under the words on the front of each card. */
    private static function cards(object $data): void
    {
        $ex = new \stdClass;
        foreach ($data->cards as $c) {
            $ex->{$c[0]} = $c[2];
        }
        $data->cards = array_map(fn ($c) => [$c[0], $c[1]], $data->cards);
        $data->ex = $ex;
    }

    /** Grades 6 and 8 English keep every unit twice, in two forms (ENC and EN_CONTENT). Only the first one is edited. */
    private static function mirror(object $data): void
    {
        $u = $data->unit;
        $c = $data->content;
        $pair = function (array $from, array $to, array $names, array $blank = []) {
            // An item keeps its other fields (its source, its notes) while its words are the same; a new one starts with none.
            $left = $to;
            $key = array_key_first($names);

            return array_map(function ($x, $n) use (&$left, $names, $key, $blank) {
                $at = null;
                foreach ($left as $i => $y) {
                    if ($y->{$names[$key]} === $x->$key) {
                        $at = $i;
                        break;
                    }
                }
                $at ??= isset($left[$n]) ? $n : null;
                $y = $at === null ? (object) $blank : self::copy($left[$at]);
                unset($left[$at ?? -1]);
                foreach ($names as $a => $b) {
                    $y->$b = $x->$a;
                }

                return $y;
            }, $from, array_keys($from));
        };
        $c->title = $u->title;
        $c->page = $u->page;
        $c->vocabulary = $pair($u->vocab, $c->vocabulary, ['en' => 'word', 'ar' => 'arabic', 'ex' => 'example'], ['word' => '', 'arabic' => '', 'example' => '', 'source' => 'admin', 'example_note' => '']);
        $c->sentences = array_map(fn ($s) => $s->en, $u->sentences);
        foreach ($u->dialogues as $i => $d) {
            $c->dialogues[$i]->title = $d->title;
            $c->dialogues[$i]->lines = $pair($d->lines, $c->dialogues[$i]->lines, ['en' => 'text', 'sp' => 'speaker', 'g' => 'gender'], ['speaker' => '', 'gender' => 'f', 'gender_verified' => false, 'text' => '']);
        }
        foreach ($u->texts as $i => $t) {
            $c->texts[$i]->title = $t->title;
            $c->texts[$i]->paragraphs = preg_split('/\n\s*\n/u', $t->en);
        }
        foreach ($u->grammar as $i => $g) {
            [$c->grammar[$i]->title, $c->grammar[$i]->explanation, $c->grammar[$i]->examples] = [$g->title, $g->ar, $g->examples];
        }
        $c->seeds = self::copy($u->seeds);
    }

    /**
     * The ready questions of an English unit are made from its words, its conversations and its examples, so they follow them:
     * a changed word changes its questions, a removed one takes them with it, and a new one brings its own.
     */
    private static function seeds(object $u, object $was, array $sent): array
    {
        $seeds = self::copy($u->seeds);
        // Which new item each old one became, or null if it was removed.
        $now = function (string $path, array $old, array $new, ?string $sub = null, ?int $n = null) use ($sent) {
            $rows = $sub === null ? $sent[$path] : $sent[$path][$n]['v'][$sub];
            $at = [];
            foreach ($rows as $k => $x) {
                $x['i'] === null || $at[$x['i']] = $k;
            }

            return array_map(fn ($i) => isset($at[$i]) ? $new[$at[$i]] : null, array_keys($old));
        };
        $gap = function (object $w): ?string {
            $s = preg_replace('/(?<![\p{L}])'.preg_quote($w->en, '/').'(?![\p{L}])/iu', '_____', $w->ex, 1, $n);

            return $n ? $s : null;
        };
        if (isset($sent['unit.vocab'])) {
            foreach ($now('unit.vocab', $was->vocab, $u->vocab) as $i => $w) {
                $o = $was->vocab[$i];
                if ($w && $w->en === $o->en && $w->ar === $o->ar && $w->ex === $o->ex) {
                    continue;
                }
                foreach ($seeds as $k => $q) {
                    if ($q->type === 'meaning_mcq') {
                        if ($q->prompt === $o->en && $q->answer === $o->ar) {
                            if ($w) {
                                [$q->prompt, $q->answer] = [$w->en, $w->ar];
                            } else {
                                unset($seeds[$k]);
                            }
                        } elseif ($w) {
                            $q->distractors = array_map(fn ($d) => $d === $o->ar ? $w->ar : $d, $q->distractors);
                        }
                    } elseif ($q->type === 'gap_fill' && $q->answer === $o->en && mb_strtolower((string) preg_replace('/_{3,}/', $o->en, $q->prompt)) === mb_strtolower($o->ex)) {
                        $s = $w ? $gap($w) : null;
                        if ($s === null) {
                            unset($seeds[$k]);
                        } else {
                            [$q->prompt, $q->answer] = [$s, $w->en];
                        }
                    }
                }
            }
            $words = array_values(array_unique(array_map(fn ($w) => $w->ar, $u->vocab)));
            foreach ($sent['unit.vocab'] as $n => $x) {
                if ($x['i'] === null) {
                    $w = $u->vocab[$n];
                    $seeds[] = (object) ['type' => 'meaning_mcq', 'prompt' => $w->en, 'answer' => $w->ar, 'distractors' => []];
                    if (($s = $gap($w)) !== null) {
                        $seeds[] = (object) ['type' => 'gap_fill', 'prompt' => $s, 'answer' => $w->en];
                    }
                }
            }
            foreach ($seeds as $q) {
                if ($q->type === 'meaning_mcq' && (count($q->distractors) < 3 || in_array($q->answer, $q->distractors, true) || count(array_unique($q->distractors)) < count($q->distractors))) {
                    $d = array_values(array_diff(array_unique($q->distractors), [$q->answer]));
                    $q->distractors = array_slice(array_merge($d, array_values(array_diff($words, $d, [$q->answer]))), 0, 3);
                }
            }
        }
        $swap = [];
        foreach (isset($sent['unit.dialogues']) ? $was->dialogues : [] as $n => $d) {
            foreach ($now('unit.dialogues', $d->lines, $u->dialogues[$n]->lines, 'lines', $n) as $i => $l) {
                $swap[$d->lines[$i]->en] = $l?->en;
            }
        }
        foreach (isset($sent['unit.grammar']) ? $was->grammar : [] as $n => $g) {
            foreach (isset($sent['unit.grammar'][$n]['v']['examples']) ? $now('unit.grammar', $g->examples, $u->grammar[$n]->examples, 'examples', $n) : [] as $i => $s) {
                $swap[$g->examples[$i]] = $s;
            }
        }
        $swap = array_filter($swap, fn ($new, $old) => $new !== $old, ARRAY_FILTER_USE_BOTH);
        foreach ($swap ? $seeds : [] as $k => $q) {
            if ($q->type === 'dialogue_order') {
                $q->lines = array_values(array_filter(array_map(fn ($l) => array_key_exists($l, $swap) ? $swap[$l] : $l, $q->lines), fn ($l) => $l !== null));
                if (count($q->lines) < 3) {
                    unset($seeds[$k]);
                }
            } elseif ($q->type === 'grammar_reorder' && array_key_exists($q->answer, $swap)) {
                $s = $swap[$q->answer];
                $words = preg_split('/\s+/u', (string) preg_replace('/[.?!]+$/u', '', (string) $s));
                if ($s === null || ! preg_match('/^[A-Z][^:]*[.?!]$/u', $s) || count($words) < 3) {
                    unset($seeds[$k]);

                    continue;
                }
                usort($words, fn ($a, $b) => [crc32($a), $a] <=> [crc32($b), $b]);
                $q->answer = $s;
                isset($q->tokens) && $q->tokens = $words;
                isset($q->prompt) && $q->prompt = implode(' / ', $words);
            }
        }

        return array_values($seeds);
    }

    // ———— Safety of rich text ————

    /** Every tag in the lesson as it is, so that its drawings and tables may stay. */
    private static function tags(object $lesson): array
    {
        $all = [];
        $walk = function ($v) use (&$walk, &$all) {
            if (is_string($v)) {
                preg_match_all('/<[^>]*>/u', $v, $m);
                foreach ($m[0] as $t) {
                    $all[$t] = true;
                }
            } elseif (is_array($v) || is_object($v)) {
                foreach ($v as $x) {
                    $walk($x);
                }
            }
        };
        $walk($lesson->data);

        return $all;
    }

    private static function unsafe(string $s, array $known): ?string
    {
        $open = [];
        preg_match_all('/<[^>]*>?/u', $s, $m);
        foreach ($m[0] as $t) {
            if (preg_match(self::PICTURE, $t, $pic) && LessonMedia::exists($pic[1], 'image')) {
                continue;
            }
            if (! isset($known[$t]) && ! in_array($t, self::PLAIN_TAGS, true)) {
                return 'في النص رمز لا يُقبل: '.mb_substr($t, 0, 40).'. إن أردت إشارة «أصغر من» فاكتبها من لوحة المفاتيح داخل النص.';
            }
            if (! preg_match('/^<(\/?)([a-z][a-z0-9]*)/i', $t, $n)) {
                return 'في النص رمز لا يُقبل.';
            }
            if ($n[1] === '' && ! str_ends_with($t, '/>') && ! in_array(strtolower($n[2]), self::VOID_TAGS, true)) {
                $open[] = $n[2];
            } elseif ($n[1] !== '' && array_pop($open) !== $n[2]) {
                return 'ترتيب التنسيق في النص غير سليم. تراجع عن آخر تعديل فيه.';
            }
        }

        return $open ? 'ترتيب التنسيق في النص غير سليم. تراجع عن آخر تعديل فيه.' : null;
    }

    private static function clean(string $s, bool $rich = false): string
    {
        $s = str_replace(["\r\n", "\r", "\u{2028}", "\u{2029}"], "\n", $s);
        $s = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s);

        return $rich ? $s : trim((string) preg_replace('/[ \t\x{00A0}]+/u', ' ', $s));
    }

    // ———— What differs between two versions ————

    /**
     * The changed fields, by name.
     *
     * @return array<int,array{at:string,kind:string,before:?string,after:?string}>
     */
    public static function diff(object $a, object $b, string $shape): array
    {
        $out = [];
        $x = $y = $names = [];
        foreach (self::sections($a, $shape) as [$path, $f, $v]) {
            [$x[$path], $names[$path]] = [$v, $f];
        }
        foreach (self::sections($b, $shape) as [$path, $f, $v]) {
            [$y[$path], $names[$path]] = [$v, $f];
        }
        foreach ($names as $path => $f) {
            self::compare($f, $x[$path] ?? null, $y[$path] ?? null, $f['label'] ?? '', $out);
        }
        self::heard($a, $b, $shape, $out);

        return $out;
    }

    /** Recordings that differ, each beside its text. A text that is new or gone is already in the list. */
    private static function heard(object $a, object $b, string $shape, array &$out): void
    {
        if ($a->sounds === $b->sounds) {
            return;
        }
        $had = $now = [];
        foreach (self::voices($a, $shape) as $p) {
            $had[$p['text']][] = $a->sounds[$p['path']] ?? null;
        }
        foreach (self::voices($b, $shape) as $p) {
            $new = $b->sounds[$p['path']] ?? null;
            // The same words may be in the lesson more than once: the first with the first, the second with the second.
            $old = $had[$p['text']][$now[$p['text']] = ($now[$p['text']] ?? -1) + 1] ?? null;
            if ($new === $old) {
                continue;
            }
            $out[] = ['at' => $p['name'].' › التسجيل', 'kind' => 'changed', 'before' => $old, 'after' => $new, 'media' => 'audio', 'text' => mb_strimwidth($p['text'], 0, 90, '…')];
        }
    }

    private static function compare(array $f, mixed $a, mixed $b, string $at, array &$out): void
    {
        if (self::enc($a) === self::enc($b) || in_array($f['type'], self::LOCKED, true)) {
            return;
        }
        if (in_array($f['type'], ['image', 'leaf', 'scene'], true)) {
            $x = $a === null ? '' : self::picture($f, $a);
            $y = $b === null ? '' : self::picture($f, $b);
            if ($x !== $y) {
                $out[] = ['at' => $at, 'kind' => $x === '' ? 'added' : ($y === '' ? 'removed' : 'changed'), 'before' => $x ?: null, 'after' => $y ?: null, 'media' => 'image'];
            }

            return;
        }
        if ($a === null || $b === null || ! in_array($f['type'], ['row', 'list'], true)) {
            $x = $a === null ? null : self::say($f, $a);
            $y = $b === null ? null : self::say($f, $b);
            if ($x !== $y) {
                $out[] = ['at' => $at, 'kind' => $x === null ? 'added' : ($y === null ? 'removed' : 'changed'), 'before' => $x, 'after' => $y];
            }

            return;
        }
        if ($f['type'] === 'row') {
            foreach ($f['fields'] as [$k, $sub]) {
                $has = fn ($v) => (bool) array_filter(self::shown($f, $v), fn ($s) => $s[0] === $k);
                $name = $sub['label'] ?? '';
                self::compare($sub, $has($a) ? ($k === '*' ? $a : self::prop($a, $k)) : null, $has($b) ? ($k === '*' ? $b : self::prop($b, $k)) : null, trim($at.($name !== '' ? ' › '.$name : '')), $out);
            }

            return;
        }
        $name = fn (int $n) => $at.' › '.$f['one'].' '.($n + 1);
        foreach (self::align(array_map(self::enc(...), $a), array_map(self::enc(...), $b)) as [$i, $j]) {
            if ($i !== null && $j !== null) {
                self::compare($f['of'], $a[$i], $b[$j], $name($j), $out);
            } else {
                $one = fn (?array $l, ?int $n) => $n === null ? null : self::say($f['of'], $l[$n]);
                $pic = array_values(array_filter([$f['of'], ...array_map(fn ($x) => $x[1], $f['of']['fields'] ?? [])], fn ($x) => in_array($x['type'], ['image', 'leaf'], true) && ! ($x['maybe'] ?? false)))[0] ?? null;
                if ($pic) {
                    // A list of pictures: the picture itself says more than its page.
                    $one = fn (?array $l, ?int $n) => $n === null ? null : self::picture($pic, $pic['type'] === 'leaf' ? $l[$n] : self::prop($l[$n], $f['of']['fields'][0][0]));
                }
                $out[] = ['at' => $name($i ?? $j), 'kind' => $i === null ? 'added' : 'removed', 'before' => $one($a, $i), 'after' => $one($b, $j)] + ($pic ? ['media' => 'image'] : []);
            }
        }
    }

    /** A picture as its file, or the words of a drawing. */
    private static function picture(array $f, mixed $v): string
    {
        $x = self::read($f, $v);

        return match ($f['type']) {
            'image' => $x,
            'scene' => $x['f'] !== '' ? $x['f'] : (string) $x['d'],
            'leaf' => $x['f'] !== '' ? $x['f'] : ($x['p'] ? $f['dir'].'bookimg/p'.$x['p'].'.webp' : ''),
        };
    }

    /** Pairs the items of two lists: equal ones first (longest common order), and what lies between them in turn. */
    private static function align(array $a, array $b): array
    {
        [$n, $m] = [count($a), count($b)];
        $len = array_fill(0, $n + 1, array_fill(0, $m + 1, 0));
        for ($i = $n - 1; $i >= 0; $i--) {
            for ($j = $m - 1; $j >= 0; $j--) {
                $len[$i][$j] = $a[$i] === $b[$j] ? $len[$i + 1][$j + 1] + 1 : max($len[$i + 1][$j], $len[$i][$j + 1]);
            }
        }
        $out = $left = $right = [];
        $flush = function () use (&$out, &$left, &$right) {
            for ($k = 0; $k < max(count($left), count($right)); $k++) {
                $out[] = [$left[$k] ?? null, $right[$k] ?? null];
            }
            $left = $right = [];
        };
        for ($i = $j = 0; $i < $n || $j < $m;) {
            if ($i < $n && $j < $m && $a[$i] === $b[$j]) {
                $flush();
                $out[] = [$i++, $j++];
            } elseif ($j >= $m || ($i < $n && $len[$i + 1][$j] >= $len[$i][$j + 1])) {
                $left[] = $i++;
            } else {
                $right[] = $j++;
            }
        }
        $flush();

        return $out;
    }

    /** A value in words, for the list of differences. */
    private static function say(array $f, mixed $v): string
    {
        switch ($f['type']) {
            case 'html':
                return trim((string) preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags((string) preg_replace(['/<svg.*?<\/svg>/us', '/<img[^>]*>/u', '/<\/(p|div|li|tr|td|th|h\d)>|<br>/u'], [' [رسم] ', ' [صورة] ', ' '], $v)))));
            case 'page':
                return ! $v ? '' : 'ص '.($v >= 1000 ? ($v - 1000).' ج2' : $v);
            case 'flag':
                return $v ? $f['yes'] : $f['no'];
            case 'image':
                return (string) $v === '' ? '' : '[صورة]';
            case 'scene':
                return self::picture($f, $v) === '' ? '' : '[صورة]';
            case 'tags':
                return implode(', ', (array) $v);
            case 'choice':
                $right = self::prop($v, $f['answer']);

                return implode("\n", array_map(fn ($i, $o) => ($i === $right ? '✓ ' : '• ').($f['text'] ? $o->{$f['text']} : $o), array_keys($o = self::prop($v, $f['options'])), $o));
            case 'row':
                return implode(count($f['fields']) > 2 ? "\n" : ': ', array_filter(array_map(fn ($x) => in_array($x[1]['type'], self::LOCKED, true) ? '' : self::say($x[1], $x[0] === '*' ? $v : self::prop($v, $x[0])), self::shown($f, $v)), fn ($s) => $s !== ''));
            case 'list':
                return implode("\n", array_map(fn ($x) => self::say($f['of'], $x), $v));
        }

        return (string) $v;
    }

    /** What a drawing shows, in a few words: it cannot be changed here. A drawing that is only words is not mentioned. */
    private static function scene(mixed $s): ?string
    {
        if (! is_object($s) || ! isset($s->type) || (($s->type === 'symbol') && count(array_diff(array_keys(get_object_vars($s)), ['type', 'value', 'caption'])) === 0)) {
            return null;
        }

        return 'رسم'.(is_int($s->count ?? null) ? ' ('.$s->count.')' : '');
    }

    /** The same for the picture field, where a drawing that is only words counts too, because a picture would take its place. */
    private static function drawn(mixed $s): ?string
    {
        return self::scene($s) ?? (is_object($s) && ($s->type ?? null) === 'symbol' ? 'رمز «'.self::clean((string) ($s->value ?? '')).'»' : null);
    }

    // ———— Small tools ————

    /** The words alone, without diacritics, punctuation or the invisible marks the site adds to questions. */
    public static function words(string $s): string
    {
        return trim((string) preg_replace(['/[\x{0610}-\x{061A}\x{0640}\x{064B}-\x{065F}\x{0670}]/u', '/[^\p{L}\p{N}]+/u'], ['', ' '], $s));
    }

    private static function get(mixed $v, string $path): mixed
    {
        foreach (explode('.', $path) as $k) {
            $v = self::prop($v, $k);
        }

        return $v;
    }

    private static function put(object $lesson, string $path, mixed $value): void
    {
        $o = $lesson->data;
        $keys = explode('.', $path);
        $last = array_pop($keys);
        foreach ($keys as $k) {
            $o = $o->$k;
        }
        $o->$last = $value;
    }

    private static function prop(mixed $v, string|int $k): mixed
    {
        return is_array($v) ? ($v[$k] ?? null) : (is_object($v) ? ($v->{$k} ?? null) : null);
    }

    private static function set(mixed &$v, string|int $k, mixed $x): void
    {
        is_array($v) ? $v[$k] = $x : $v->{$k} = $x;
    }

    private static function copy(mixed $v): mixed
    {
        return is_object($v) || is_array($v) ? unserialize(serialize($v)) : $v;
    }

    /** The same text the site's snapshot writes. */
    public static function enc(mixed $v): string
    {
        return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_THROW_ON_ERROR);
    }
}
