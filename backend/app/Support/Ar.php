<?php

namespace App\Support;

class Ar
{
    /** Western digits (0–9) instead of Arabic-Indic: on for the admin panel's own pages (LatinDigits middleware). */
    private static bool $latin = false;

    public static function useLatinDigits(bool $on = true): void
    {
        self::$latin = $on;
    }

    public static function latinDigits(): bool
    {
        return self::$latin;
    }

    /** Runs $fn with Arabic-Indic digits: anything sent to families (emails, messages) keeps them even when built in an admin request. */
    public static function forFamilies(callable $fn): mixed
    {
        $was = self::$latin;
        self::$latin = false;
        try {
            return $fn();
        } finally {
            self::$latin = $was;
        }
    }

    public static function num(mixed $value): string
    {
        if (self::$latin) {
            return (string) $value;
        }

        return strtr((string) $value, ['0' => '٠', '1' => '١', '2' => '٢', '3' => '٣', '4' => '٤', '5' => '٥', '6' => '٦', '7' => '٧', '8' => '٨', '9' => '٩', ',' => '٬', '.' => ',']);
    }

    /** العدد والمعدود: [مفرد، مثنى رفع، مثنى نصب/جر، جمع ٣–١٠، تمييز منصوب ١١–٩٩] */
    public const NOUNS = [
        'يوم' => ['يوم', 'يومان', 'يومين', 'أيام', 'يومًا'],
        'دقيقة' => ['دقيقة', 'دقيقتان', 'دقيقتين', 'دقائق', 'دقيقةً'],
        'ثانية' => ['ثانية', 'ثانيتان', 'ثانيتين', 'ثوانٍ', 'ثانيةً'],
        'سؤال' => ['سؤال', 'سؤالان', 'سؤالين', 'أسئلة', 'سؤالًا'],
        'محاولة' => ['محاولة', 'محاولتان', 'محاولتين', 'محاولات', 'محاولةً'],
        'طالب' => ['طالب', 'طالبان', 'طالبين', 'طلاب', 'طالبًا'],
        'درس' => ['درس', 'درسان', 'درسين', 'دروس', 'درسًا'],
        'مرة' => ['مرة', 'مرتان', 'مرتين', 'مرات', 'مرةً'],
        'إجابة' => ['إجابة', 'إجابتان', 'إجابتين', 'إجابات', 'إجابةً'],
        'شهادة' => ['شهادة', 'شهادتان', 'شهادتين', 'شهادات', 'شهادةً'],
        'بطاقة' => ['بطاقة', 'بطاقتان', 'بطاقتين', 'بطاقات', 'بطاقةً'],
        'واجب' => ['واجب', 'واجبان', 'واجبين', 'واجبات', 'واجبًا'],
        'مهمة' => ['مهمة', 'مهمتان', 'مهمتين', 'مهام', 'مهمةً'],
        'نجمة' => ['نجمة', 'نجمتان', 'نجمتين', 'نجوم', 'نجمةً'],
    ];

    /** "<رقم> <معدود>" بالصيغة الصحيحة؛ $oblique للمثنى بعد حرف جر/مفعول. الرقم لا يتغير. */
    public static function count(mixed $n, string $noun, bool $oblique = false): string
    {
        $f = self::NOUNS[$noun] ?? throw new \InvalidArgumentException("unknown noun $noun");
        $v = is_numeric($n) ? $n + 0 : 0;
        if (! is_int($v) || $v < 0) {
            $w = $f[0];
        } else {
            $r = $v % 100;
            $w = match (true) {
                $v === 1 => $f[0],
                $v === 2 => $f[$oblique ? 2 : 1],
                $r >= 3 && $r <= 10 => $f[3],
                $r >= 11 => $f[4],
                default => $f[0], // 0 و١٠٠+ (١٠٠، ١٠١، ١٠٢…) مفرد مجرور
            };
        }

        return self::num($n).' '.$w;
    }

    /** One money format everywhere in the admin: "25 شيكل" (ILS, NIS and ₪ are the same shekel). */
    public static function money(mixed $amount, ?string $currency = null): string
    {
        $c = trim((string) ($currency ?? (\App\Models\Setting::get('currency') ?: 'شيكل')));
        $c = in_array(mb_strtoupper($c), ['ILS', 'NIS', '₪', 'شيكل', 'شيقل'], true) ? 'شيكل' : $c;

        return static::num((int) $amount).' '.$c;
    }

    public static function date($date, bool $time = true, ?string $tz = null): string
    {
        if (! $date) {
            return '—';
        }
        $d = \Illuminate\Support\Carbon::parse($date)->timezone($tz ?: config('app.display_timezone', 'Asia/Gaza'));
        $out = $d->format('d/m/Y');
        if ($time) {
            $out .= ' — '.$d->format('h:i').' '.($d->format('A') === 'AM' ? 'ص' : 'م');
        }

        return static::num($out);
    }

    /** Escaped HTML in which every Arabic-Indic zero is drawn as a clear ring (Baloo/Cairo render ٠ as a dot). */
    public static function html(mixed $value): \Illuminate\Support\HtmlString
    {
        $text = e(static::num($value));
        if (! str_contains($text, '٠')) {
            return new \Illuminate\Support\HtmlString($text);
        }

        // Bidi treats the drawn zero as a neutral and would reorder the digits around it (١٠ as ٠١),
        // so the pieces sit in a left-to-right inline flex row: order is fixed by layout, not by bidi.
        $parts = preg_split('/(٠)/u', $text, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY);
        $html = implode('', array_map(fn ($p) => $p === '٠' ? '<i class="z0">٠</i>' : '<span>'.$p.'</span>', $parts));

        return new \Illuminate\Support\HtmlString('<span class="n" dir="ltr">'.$html.'</span>');
    }

    /** date() as HTML: readable zeros, and date/time isolated so the order survives RTL ("٢٢/١٠/٢٠٢٦ — ١٢:٥٧ ص"). */
    public static function when($date, bool $time = true, ?string $tz = null): \Illuminate\Support\HtmlString
    {
        $text = static::date($date, $time, $tz);
        if ($text === '—') {
            return new \Illuminate\Support\HtmlString('—');
        }
        $parts = explode(' — ', $text);
        $html = '<bdi dir="ltr">'.static::html($parts[0]).'</bdi>';
        if (isset($parts[1])) {
            [$clock, $ampm] = explode(' ', $parts[1]);
            $html .= ' — <bdi dir="ltr">'.static::html($clock).'</bdi> '.e($ampm);
        }

        return new \Illuminate\Support\HtmlString('<span class="dt">'.$html.'</span>');
    }

    public const GRADES = [1 => 'الصف الأول', 2 => 'الصف الثاني', 6 => 'الصف السادس', 8 => 'الصف الثامن'];

    /** Every grade of the Palestinian curriculum, as words (grades with content are in GRADES). */
    public const GRADE_WORDS = [1 => 'الصف الأول', 2 => 'الصف الثاني', 3 => 'الصف الثالث', 4 => 'الصف الرابع', 5 => 'الصف الخامس', 6 => 'الصف السادس',
        7 => 'الصف السابع', 8 => 'الصف الثامن', 9 => 'الصف التاسع', 10 => 'الصف العاشر', 11 => 'الصف الحادي عشر', 12 => 'الصف الثاني عشر'];

    public static function grade(?int $g): string
    {
        return static::GRADE_WORDS[$g] ?? 'غير محدد';
    }

    /** Grade names as words for a group, e.g. [1, 2] => «الصفان الأول والثاني». */
    public static function gradeGroup(array $grades): string
    {
        $words = array_map(fn ($g) => preg_replace('/^الصف /u', '', static::grade($g)), $grades);
        if (count($words) === 1) {
            return 'الصف '.$words[0];
        }
        $last = array_pop($words);

        return (count($words) === 1 ? 'الصفان ' : 'الصفوف ').implode('، ', $words).' و'.$last;
    }

    /** Progress key => [grade, subject label]. Mirrors the static site's localStorage keys. */
    public const KEYS = [
        'abboud_math_v1' => [8, 'الرياضيات'], 'bustan_g8_english_v1' => [8, 'الإنجليزية'], 'bustan_g8_arabic_v1' => [8, 'العربية'], 'bustan_g8_science_v1' => [8, 'العلوم'],
        'bustan_g6_math_v1' => [6, 'الرياضيات'], 'bustan_g6_english_v1' => [6, 'الإنجليزية'], 'bustan_g6_arabic_v1' => [6, 'العربية'], 'bustan_g6_science_v1' => [6, 'العلوم'],
        'bustan_g1_math_v1' => [1, 'الرياضيات'], 'bustan_g1_arabic_v1' => [1, 'العربية'], 'bustan_g1_english_v1' => [1, 'الإنجليزية'], 'bustan_g1_life_v1' => [1, 'التربية الحياتية'],
        'bustan_g2_math_v1' => [2, 'الرياضيات'], 'bustan_g2_arabic_v1' => [2, 'العربية'], 'bustan_g2_english_v1' => [2, 'الإنجليزية'], 'bustan_g2_life_v1' => [2, 'التربية الحياتية'],
        'bustan_g4_math_v1' => [4, 'الرياضيات'], 'bustan_g5_math_v1' => [5, 'الرياضيات'], 'bustan_g7_math_v1' => [7, 'الرياضيات'], 'bustan_g4_arabic_v1' => [4, 'العربية'], 'bustan_g5_arabic_v1' => [5, 'العربية'], 'bustan_g4_english_v1' => [4, 'الإنجليزية'], 'bustan_g5_english_v1' => [5, 'الإنجليزية'], 'bustan_g4_science_v1' => [4, 'العلوم'], 'bustan_g5_science_v1' => [5, 'العلوم'], 'bustan_g7_science_v1' => [7, 'العلوم'], 'bustan_g7_english_v1' => [7, 'الإنجليزية'], 'bustan_g7_arabic_v1' => [7, 'العربية'],
        'bustan_g3_math_v1' => [3, 'الرياضيات'], 'bustan_g3_arabic_v1' => [3, 'العربية'], 'bustan_g3_english_v1' => [3, 'الإنجليزية'], 'bustan_g3_science_v1' => [3, 'العلوم'],
    ];

    /** Subscription units: grade+subject code => [grade, subject]. Code = folder on the static site (g6/math). */
    public const SUBJECTS = [
        'g1-math' => [1, 'الرياضيات'], 'g1-arabic' => [1, 'العربية'], 'g1-english' => [1, 'الإنجليزية'], 'g1-life' => [1, 'التربية الحياتية'],
        'g2-math' => [2, 'الرياضيات'], 'g2-arabic' => [2, 'العربية'], 'g2-english' => [2, 'الإنجليزية'], 'g2-life' => [2, 'التربية الحياتية'],
        'g3-math' => [3, 'الرياضيات'], 'g3-arabic' => [3, 'العربية'], 'g3-english' => [3, 'الإنجليزية'], 'g3-science' => [3, 'العلوم'],
        'g4-math' => [4, 'الرياضيات'], 'g5-math' => [5, 'الرياضيات'], 'g7-math' => [7, 'الرياضيات'], 'g4-arabic' => [4, 'العربية'], 'g5-arabic' => [5, 'العربية'], 'g4-english' => [4, 'الإنجليزية'], 'g5-english' => [5, 'الإنجليزية'], 'g4-science' => [4, 'العلوم'], 'g5-science' => [5, 'العلوم'], 'g7-science' => [7, 'العلوم'], 'g7-english' => [7, 'الإنجليزية'], 'g7-arabic' => [7, 'العربية'],
        'g6-math' => [6, 'الرياضيات'], 'g6-arabic' => [6, 'العربية'], 'g6-english' => [6, 'الإنجليزية'], 'g6-science' => [6, 'العلوم'],
        'g8-math' => [8, 'الرياضيات'], 'g8-arabic' => [8, 'العربية'], 'g8-english' => [8, 'الإنجليزية'], 'g8-science' => [8, 'العلوم'],
    ];

    public static function subject(string $code): string
    {
        $c = \App\Models\Setting::catalog();

        return isset($c[$code]) ? $c[$code][1].' — '.static::grade($c[$code][0]) : $code;
    }

    /** Keys the sync API accepts: exactly profiles.js PER (checked by tests/progress-keys.cjs). Anything else comes back as rejected. */
    public const SYNC_KEYS = ['abboud_math_v1', 'bustan_g8_english_v1', 'bustan_g6_math_v1', 'bustan_g6_english_v1', 'bustan_g6_arabic_v1', 'bustan_g6_science_v1', 'bustan_g8_arabic_v1', 'bustan_g8_science_v1', 'en_rate', 'en_sfx', 'en_zay', 'abboud_coach_cfg', 'bustan_last', 'bustan_grade', 'bustan_student_name', 'bustan_g1_math_v1', 'bustan_g1_arabic_v1', 'bustan_g1_english_v1', 'bustan_g1_life_v1', 'bustan_g2_math_v1', 'bustan_g2_arabic_v1', 'bustan_g2_english_v1', 'bustan_g2_life_v1', 'bustan_g3_math_v1', 'bustan_g3_arabic_v1', 'bustan_g3_english_v1', 'bustan_g3_science_v1', 'bustan_report_v1', 'bustan_g4_math_v1', 'bustan_g5_math_v1', 'bustan_g7_math_v1', 'bustan_g4_arabic_v1', 'bustan_g5_arabic_v1', 'bustan_g7_arabic_v1', 'bustan_g4_english_v1', 'bustan_g5_english_v1', 'bustan_g7_english_v1', 'bustan_g4_science_v1', 'bustan_g5_science_v1', 'bustan_g7_science_v1', 'bustan_journal_v1', 'bustan_village_v1', 'bustan_village_log_v1'];

    /**
     * Lessons per course, for every active subject, counted from the subject data by tools/lesson-totals.cjs
     * (tests/lesson-totals.cjs fails when they drift). "A lesson" is what lessonsDone() counts for that engine family.
     */
    public const LESSON_TOTALS = ['abboud_math_v1' => 37, 'bustan_g1_arabic_v1' => 174, 'bustan_g1_english_v1' => 157, 'bustan_g1_life_v1' => 42, 'bustan_g1_math_v1' => 79, 'bustan_g2_arabic_v1' => 90, 'bustan_g2_english_v1' => 156, 'bustan_g2_life_v1' => 50, 'bustan_g2_math_v1' => 91, 'bustan_g3_arabic_v1' => 90, 'bustan_g3_english_v1' => 32, 'bustan_g3_math_v1' => 52, 'bustan_g3_science_v1' => 18, 'bustan_g4_arabic_v1' => 30, 'bustan_g4_english_v1' => 25, 'bustan_g4_math_v1' => 52, 'bustan_g4_science_v1' => 29, 'bustan_g5_arabic_v1' => 50, 'bustan_g5_english_v1' => 25, 'bustan_g5_math_v1' => 48, 'bustan_g5_science_v1' => 17, 'bustan_g6_arabic_v1' => 112, 'bustan_g6_english_v1' => 18, 'bustan_g6_math_v1' => 37, 'bustan_g6_science_v1' => 23, 'bustan_g7_arabic_v1' => 55, 'bustan_g7_english_v1' => 25, 'bustan_g7_math_v1' => 41, 'bustan_g7_science_v1' => 30, 'bustan_g8_arabic_v1' => 99, 'bustan_g8_english_v1' => 14, 'bustan_g8_science_v1' => 25];

    /** Lessons of an older app version that became part of another lesson (learner-index.js `m`): both count as that one lesson. */
    public const MERGED_LESSONS = ['bustan_g1_life_v1' => ['l-1-touch-taste' => 'l-1-1', 'l-book-taste-texture' => 'l-1-1', 'l-book-soil' => 'l-3-3', 'l-book-weather' => 'l-6-2', 'l-book-autumn-harvest' => 'l-6-3']];

    /**
     * Useful progress for the owner from one subject's JSON blob, without assuming a single schema.
     * Returns null when the blob cannot be read.
     *
     * @return array{done:?int,total:?int,pct:?int,points:?int,streak:?int,quiz_avg:?int,quiz_count:int,quiz_last:list<int>,last:?string}|null
     */
    public static function progress(string $key, ?string $json, ?int $updatedMs = null): ?array
    {
        $data = json_decode((string) $json, true);
        if (! is_array($data)) {
            return null;
        }
        $data = LiveContent::visible($key, $data); // a lesson hidden from the panel is not counted, and stays saved
        $done = static::lessonsDone($key, $data);
        $total = LiveContent::total($key);
        if ($total === null && ! in_array($key, ProgressMerge::EN_KEYS, true) && isset($data['skills']) && is_array($data['skills'])) {
            $total = count($data['skills']) ?: null;
        }
        if ($total !== null && $done !== null) {
            $done = min($done, $total);
        }
        $scores = [];
        foreach ((array) ($data['quizzes'] ?? []) as $q) {
            if (is_array($q) && isset($q['score']) && is_numeric($q['score'])) {
                $scores[] = max(0, min(100, (int) round($q['score'])));
            }
        }
        $last = null;
        foreach ([$data['lastDay'] ?? null, $data['last'] ?? null, (is_array($data['quizzes'] ?? null) && $data['quizzes'] ? end($data['quizzes']) : null)] as $c) {
            $c = is_array($c) ? ($c['date'] ?? null) : $c;
            if (is_string($c) && strtotime($c)) {
                $last = max($last ?? '', date('c', strtotime($c)));
            }
        }
        if ($updatedMs) {
            $last = max($last ?? '', date('c', intdiv($updatedMs, 1000)));
        }
        $int = fn ($k) => isset($data[$k]) && is_numeric($data[$k]) ? (int) $data[$k] : null;
        // Questions answered / answered correctly, and lessons opened but not finished yet.
        $answered = ($n = $int('qs')) !== null ? max(0, $n) : null;
        $correct = $answered !== null && ($ok = $int('ok')) !== null ? max(0, min($answered, $ok)) : null;
        $opened = null;
        if (isset($data['seen']) && is_array($data['seen'])) {
            $d = is_array($data['done'] ?? null) ? $data['done'] : [];
            $finished = array_is_list($d) ? array_filter($d, 'is_scalar') : array_keys(array_filter($d));
            $opened = count(array_diff(array_map('strval', array_keys(array_filter($data['seen']))), array_map('strval', $finished)));
        }

        return [
            'answered' => $answered, 'correct' => $correct, 'opened' => $opened,
            'done' => $done, 'total' => $total, 'pct' => $total && $done !== null ? (int) round(100 * $done / $total) : null,
            'points' => $int('points') ?? $int('xp') ?? $int('stars'), 'streak' => $int('streak'),
            'quiz_avg' => $scores ? (int) round(array_sum($scores) / count($scores)) : null, 'quiz_count' => count($scores),
            'quiz_last' => array_reverse(array_slice($scores, -3)), 'last' => $last ?: null,
        ];
    }

    /** Unit tests, labs, adventures, basics and standards are not lessons; early-grade foundation lessons are counted apart by the app. */
    private const NOT_LESSON = '/^(T|lab|adv|b|std):/';

    /**
     * Lessons finished in one subject blob, in the unit LESSON_TOTALS counts (tools/lesson-totals.cjs), or null when the blob has no
     * lesson record. The same rule as the child's own page (learner.js lessonStates), so the family sees one number:
     * ui7 math: mastered book lessons (S…; prerequisites P… and unit quizzes are not lessons). ui7 English: book units whose quiz best
     * is 80% or more. Engine and Arabic: done[lesson] of 70% or more. Grade 3: 80%, and 70% where it was earned under the old rule
     * (g3/shared/loop.js mastered()). Early g1/g2: completed[lesson] (foundations excluded, merged lessons counted once).
     */
    public static function lessonsDone(string $key, array $data): ?int
    {
        if (in_array($key, ProgressMerge::EN_KEYS, true)) {
            if (! is_array($data['units'] ?? null)) {
                return isset($data['units']) || isset($data['xp']) ? 0 : null;
            }
            $n = 0;
            foreach ($data['units'] as $id => $u) {
                $best = is_array($u) && is_array($u['quiz'] ?? null) ? ($u['quiz']['best'] ?? null) : null;
                $n += preg_match('/^Ux?\d+$/', (string) $id) && is_numeric($best) && $best >= 80 ? 1 : 0;
            }

            return $n;
        }
        if (isset($data['skills']) && is_array($data['skills'])) {
            $math = in_array($key, ProgressMerge::CURR_KEYS, true);
            $mastered = array_filter($data['skills'], fn ($s, $id) => is_array($s) && ($s['status'] ?? null) === 'mastered' && (! $math || preg_match('/^S\d/', (string) $id)), ARRAY_FILTER_USE_BOTH);
            if ($math || ! is_array($data['done'] ?? null)) {
                return count($mastered);
            }
        }
        $g3 = preg_match('/^bustan_g3_/', $key) === 1;
        $seen = is_array($data['seen'] ?? null) ? $data['seen'] : [];
        $oldRule = $g3 && ! is_int($data['ll'] ?? null) && ! is_float($data['ll'] ?? null);
        $finished = fn (string $id, $v) => (is_numeric($v) && ($v >= ($g3 && ! $oldRule ? 80 : 70) || ($g3 && ! empty($seen['ms:'.$id]))))
            || ($data['skills'][$id]['status'] ?? null) === 'mastered';
        foreach (['done', 'completed', 'lessons'] as $k) {
            if (isset($data[$k]) && is_array($data[$k])) {
                if (array_is_list($data[$k])) {
                    return count(array_filter($data[$k]));
                }
                $ids = [];
                foreach ($data[$k] as $id => $v) {
                    $id = (string) $id;
                    if (($k === 'done' ? $finished($id, $v) : $v) && ! preg_match(self::NOT_LESSON, $id) && ! ($k === 'completed' && str_contains($id, 'found'))) {
                        $ids[self::MERGED_LESSONS[$key][$id] ?? $id] = true;
                    }
                }

                return count($ids);
            }
        }

        return null;
    }

    /**
     * Finished items of one subject blob, id => score 0..100, in the ids homework uses (school bank lesson ids and 'T:unit' tests).
     * Engine: done[lesson] and done['T:U1']. ui7 math: mastered skills, and 'T:U1' once the unit quiz was taken.
     * ui7 English: unit 'U3' (quiz best, or practice accuracy after at least 5 practice answers) and 'T:U3' (quiz best). Early: completed[lesson] → 100.
     */
    public static function doneItems(string $key, array $data): array
    {
        $pct = fn ($v) => max(0, min(100, (int) round((float) $v)));
        $out = [];
        if (in_array($key, ProgressMerge::EN_KEYS, true)) {
            foreach ((is_array($data['units'] ?? null) ? $data['units'] : []) as $id => $u) {
                if (! is_array($u)) {
                    continue;
                }
                $id = (string) $id;
                $best = is_array($u['quiz'] ?? null) ? ($u['quiz']['best'] ?? null) : null;
                $n = is_array($u['prac'] ?? null) && is_numeric($u['prac']['n'] ?? null) ? (int) $u['prac']['n'] : 0;
                if (is_numeric($best)) {
                    $out[$id] = $pct($best);
                    $out['T:'.$id] = $pct($best);
                } elseif ($n >= 5) { // a few practice answers are not a finished lesson: at least 5 before it counts
                    $out[$id] = $pct(100 * (is_numeric($u['prac']['ok'] ?? null) ? (int) $u['prac']['ok'] : 0) / $n);
                }
            }

            return $out;
        }
        if (isset($data['skills']) && is_array($data['skills'])) {
            foreach ($data['skills'] as $id => $s) {
                $id = (string) $id;
                if (! is_array($s)) {
                    continue;
                }
                $best = is_numeric($s['best'] ?? null) ? $pct($s['best']) : null;
                if (preg_match('/^Ux?\d+$/', $id)) {
                    if ($best !== null) {
                        $out['T:'.$id] = $best; // the unit quiz (#/quiz/U1) records its best score on the unit
                    }
                } elseif (($s['status'] ?? null) === 'mastered') {
                    $out[$id] = $best === null ? 100 : max(80, $best); // mastery needs 80%; a diagnostic mastery has no score
                }
            }

            return $out;
        }
        foreach ((is_array($data['done'] ?? null) && ! array_is_list($data['done']) ? $data['done'] : []) as $k => $v) {
            if (is_string($k) && ! str_starts_with($k, 'lab:') && ! str_starts_with($k, 'adv:') && is_numeric($v) && $v > 0) {
                $out[$k] = $pct($v);
            }
        }
        foreach ((is_array($data['completed'] ?? null) && ! array_is_list($data['completed']) ? $data['completed'] : []) as $k => $v) {
            if ($v) {
                $out[(string) $k] = 100;
            }
        }

        return $out;
    }
}
