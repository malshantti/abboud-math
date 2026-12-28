<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Student;
use Illuminate\Database\Query\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Which lessons and questions children get wrong, for the admin (manage/answers and the overview).
 *
 * Counted from the answers themselves (Answers::KEEP_DAYS), because the daily numbers leave out a question that only one child
 * met that day. The rate is always of first tries: a second try after «wrong» says little about the question.
 * A quarter of a million answers take two or three seconds to count, so every result is kept for ten minutes.
 */
final class AnswerStats
{
    public const DAYS = [7 => 'آخر 7 أيام', 30 => 'آخر 30 يومًا', Answers::KEEP_DAYS => 'آخر 90 يومًا'];

    /** Fewer than this says more about one child than about the lesson: such rows come last and never reach the overview. */
    public const CHILDREN = 2;

    private const PER_PAGE = 30;

    private const KEEP = 600;

    /** Subjects of the site: "math" => «الرياضيات». */
    public static function subjects(): array
    {
        $out = [];
        foreach (Setting::catalog() as $code => [, $name]) {
            $out[substr($code, 3)] ??= $name;
        }

        return $out;
    }

    /** The codes a filter means, null when it leaves nothing out. */
    public static function codes(int $grade = 0, string $subject = ''): ?array
    {
        if (! $grade && $subject === '') {
            return null;
        }

        return array_values(array_filter(array_keys(Setting::catalog()), fn ($c) => (! $grade || str_starts_with($c, 'g'.$grade.'-')) && ($subject === '' || substr($c, 3) === $subject)));
    }

    /** Answers of real children: not of staff trying a lesson, test accounts or the test school. */
    private static function answers(int $days, ?array $codes, ?string $lesson = null): Builder
    {
        $test = Student::where(fn ($q) => $q->whereHas('user', fn ($u) => $u->test())
            ->orWhereHas('user', fn ($u) => $u->where('role', '!=', 'school')->where(fn ($w) => $w->where('role', '!=', 'parent')->orWhere('is_admin', true)))
            ->orWhereIn('school_section_id', DB::table('school_sections')->join('schools', 'schools.id', '=', 'school_sections.school_id')->where('schools.is_test', true)->select('school_sections.id')))->pluck('id');

        return DB::table('answer_events')->where('kind', 'answer')->where('day', '>=', now((string) config('app.display_timezone', 'Asia/Gaza'))->subDays($days - 1)->format('Y-m-d'))
            ->when($codes !== null, fn ($q) => $q->whereIn('subject_key', $codes))->when($lesson !== null, fn ($q) => $q->where('lesson', $lesson))
            ->when($test->isNotEmpty(), fn ($q) => $q->whereNotIn('student_id', $test));
    }

    /** One row for each lesson or question, the most wrong first. Per child first and then together, which is quicker than count(distinct). */
    private static function ranked(Builder $answers, array $by): Builder
    {
        $child = $answers->groupBy([...$by, 'student_id'])->select($by)
            ->selectRaw('count(*) as a, sum(case when attempt = 1 then 1 else 0 end) as f, sum(case when attempt = 1 and correct = 1 then 1 else 0 end) as ok');
        $all = DB::query()->fromSub($child, 'c')->groupBy($by)->select($by)->selectRaw('count(*) as children, sum(a) as answers, sum(f) as firsts, sum(ok) as first_ok');

        return DB::query()->fromSub($all, 'r')->where('firsts', '>', 0)->select('r.*')
            ->selectRaw('case when firsts >= ? and children >= ? then 1 else 0 end as enough', [Answers::ENOUGH, self::CHILDREN])
            ->orderByDesc('enough')->orderByRaw('first_ok * 1.0 / firsts')->orderByDesc('firsts')->orderBy(end($by));
    }

    public static function lessons(int $days, ?array $codes = null): LengthAwarePaginator
    {
        return self::page(['subject_key', 'lesson'], $days, $codes, null, fn ($rows) => self::named($rows));
    }

    public static function questions(int $days, ?array $codes = null, ?string $lesson = null): LengthAwarePaginator
    {
        return self::page(['question_id'], $days, $codes, $lesson, fn ($rows) => self::worded($rows, $days));
    }

    private static function page(array $by, int $days, ?array $codes, ?string $lesson, callable $dress): LengthAwarePaginator
    {
        $no = LengthAwarePaginator::resolveCurrentPage();
        $all = fn () => self::ranked(self::answers($days, $codes, $lesson), $by);
        $total = self::keep([$by, $days, $codes, $lesson], fn () => $all()->count());
        $rows = self::keep([$by, $days, $codes, $lesson, $no], fn () => array_map(fn ($r) => (array) $r, $dress($all()->forPage($no, self::PER_PAGE)->get()->all())));

        return new LengthAwarePaginator(array_map(fn ($r) => (object) $r, $rows), $total, self::PER_PAGE, $no, ['path' => LengthAwarePaginator::resolveCurrentPath()]);
    }

    private static function keep(array $what, callable $make): mixed
    {
        return Cache::remember('answers.stats.'.sha1(json_encode($what)), self::KEEP, $make);
    }

    /** One line about everything the filter holds. */
    public static function total(int $days, ?array $codes = null, ?string $lesson = null): array
    {
        return self::keep(['total', $days, $codes, $lesson], fn () => self::sum($days, $codes, $lesson));
    }

    private static function sum(int $days, ?array $codes, ?string $lesson): array
    {
        $t = DB::query()->fromSub(self::answers($days, $codes, $lesson)->groupBy('student_id')->select('student_id')
            ->selectRaw('count(*) as a, sum(case when attempt = 1 then 1 else 0 end) as f, sum(case when attempt = 1 and correct = 1 then 1 else 0 end) as ok'), 'c')
            ->selectRaw('count(*) as children, sum(a) as answers, sum(f) as firsts, sum(ok) as first_ok')->first();

        return ['children' => (int) $t->children, 'answers' => (int) $t->answers, 'right' => $t->firsts > 0 ? (int) round(100 * $t->first_ok / $t->firsts) : null];
    }

    /** For the overview: the five hardest lessons and most wrong questions of a month. */
    public static function top(int $n = 5): array
    {
        return self::keep(['top', $n], function () use ($n) {
            $take = fn (array $by) => self::ranked(self::answers(30, null), $by)->where('firsts', '>=', Answers::ENOUGH)->where('children', '>=', self::CHILDREN)->whereColumn('first_ok', '<', 'firsts')->limit($n)->get()->all();

            return ['lessons' => array_map(fn ($r) => (array) $r, self::named($take(['subject_key', 'lesson']))), 'questions' => array_map(fn ($r) => (array) $r, self::worded($take(['question_id']), 30))];
        });
    }

    private static function wrong(object $r): int
    {
        return (int) round(100 * ($r->firsts - $r->first_ok) / $r->firsts);
    }

    /** Adds the title children see now, and whether the editor can open the lesson. */
    private static function named(array $rows): array
    {
        $have = [];
        foreach ($rows ? DB::table('content_lessons')->whereIn('subject_key', array_unique(array_column($rows, 'subject_key')))->whereIn('local_id', array_unique(array_column($rows, 'lesson')))
            ->whereNull('removed_at')->get(['subject_key', 'local_id', 'title', 'live_version_id', 'site_version_id']) : [] as $l) {
            $have[$l->subject_key."\n".$l->local_id] = ($l->live_version_id && $l->live_version_id !== $l->site_version_id ? LiveContent::title((int) $l->live_version_id) : null) ?? $l->title;
        }
        foreach ($rows as $r) {
            $title = $have[$r->subject_key."\n".$r->lesson] ?? null;
            $r->edit = $title !== null;
            // A lesson that is gone from the site keeps the name it had when it was answered.
            $r->title = $title ?? DB::table('answer_questions')->where('subject_key', $r->subject_key)->where('lesson', $r->lesson)->whereNotNull('title')->orderByDesc('seen_on')->value('title') ?? $r->lesson;
            $r->wrong = isset($r->firsts) ? self::wrong($r) : null;
        }

        return $rows;
    }

    /** Adds the words of each question, its lesson, and the wrong answer most first tries gave. */
    private static function worded(array $rows, int $days): array
    {
        $ids = array_map('strval', array_column($rows, 'question_id'));
        if (! $ids) {
            return [];
        }
        $words = DB::table('answer_questions')->whereIn('id', $ids)->get()->keyBy('id');
        $wrong = [];
        foreach (self::answers($days, null)->whereIn('question_id', $ids)->where('attempt', 1)->where('correct', false)->whereNotNull('choice')->groupBy('question_id', 'choice')
            ->selectRaw('question_id, choice, count(*) as n')->orderByRaw('count(*) desc')->orderBy('choice')->get() as $w) {
            $wrong[$w->question_id] ??= $w;
        }
        $out = [];
        foreach ($rows as $r) {
            if ($q = $words[$r->question_id] ?? null) {
                $w = $wrong[$r->question_id] ?? null;
                $r->subject_key = $q->subject_key;
                $r->lesson = $q->lesson;
                $r->text = $q->text;
                $r->right_answer = $q->right_answer;
                $r->choice = $w->choice ?? null;
                $r->choice_n = (int) ($w->n ?? 0);
                $out[] = $r;
            }
        }

        return self::named($out);
    }
}
