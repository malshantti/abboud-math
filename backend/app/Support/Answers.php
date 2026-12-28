<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Student;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * What children answer in the lessons: takes the batches of answers.js, keeps the level of every student in every lesson,
 * and makes the daily numbers. Names are never stored here, only the student's number.
 */
class Answers
{
    /** Most items in one batch (answers.js BATCH; tests/answers.cjs checks both). */
    public const BATCH = 50;

    public const KEEP_DAYS = 90;

    /** An answer given offline waits on the device this long (answers.js KEEP). */
    private const LATE_DAYS = 14;

    /** More than a child can answer in a day: a page gone wrong cannot fill the disk. */
    private const PER_DAY = 3000;

    private const KINDS = ['a' => 'answer', 'o' => 'open', 'f' => 'finish'];

    /** student_skills.level. Too few first tries say nothing yet. */
    public const LEVELS = [0 => 'لا يكفي للحكم', 1 => 'يحتاج عونًا', 2 => 'يتدرّب', 3 => 'متقن'];

    public const ENOUGH = 5;

    public static function on(): bool
    {
        return Setting::flag('answers_enabled');
    }

    private static function tz(): string
    {
        return (string) config('app.display_timezone', 'Asia/Gaza');
    }

    /** From the last ten first tries, newest last. */
    public static function level(string $recent): int
    {
        $n = strlen($recent);
        if ($n < self::ENOUGH) {
            return 0;
        }
        $pct = 100 * substr_count($recent, '1') / $n;

        return $pct >= 80 ? 3 : ($pct >= 50 ? 2 : 1);
    }

    /** One item of a batch as a row, or null when it is not one. */
    private static function clean(Student $s, array $i, array $names): ?array
    {
        $text = fn ($v, int $max) => is_scalar($v) && ($t = trim(preg_replace('/[^\P{C}]+|\s+/u', ' ', mb_substr(mb_scrub((string) $v, 'UTF-8'), 0, $max * 2)) ?? '')) !== '' ? mb_substr($t, 0, $max) : null;
        $int = fn ($v, int $max) => is_numeric($v) && $v >= 0 ? (int) min($v, $max) : null;
        $kind = is_string($i['k'] ?? null) ? (self::KINDS[$i['k']] ?? null) : null;
        $subject = Scrub::subject($i['g'] ?? null);
        $lesson = $text($i['l'] ?? null, 80);
        $now = now();
        $at = is_numeric($i['t'] ?? null) ? (int) ($i['t'] / 1000) : 0;
        if (! $kind || ! $lesson || ! $subject || ! str_starts_with($subject, 'g'.$s->grade.'-') || $at < $now->copy()->subDays(self::LATE_DAYS + 1)->getTimestamp()
            || ! is_string($i['i'] ?? null) || ! preg_match('/^[a-z0-9]{8,24}$/', $i['i'])) {
            return null;
        }
        $at = Carbon::createFromTimestamp(min($at, $now->getTimestamp())); // a clock that is ahead
        $row = ['student_id' => $s->id, 'client_id' => $i['i'], 'kind' => $kind, 'subject_key' => $subject, 'lesson' => $lesson, 'question_id' => null, 'choice' => null,
            'correct' => null, 'attempt' => null, 'ms' => null, 'score' => null, 'day' => $at->copy()->timezone(self::tz())->format('Y-m-d'), 'at' => $at->copy()->utc()->format('Y-m-d H:i:s')];
        if ($kind === 'finish') {
            $row['score'] = $int($i['z'] ?? null, 100);
        }
        if ($kind !== 'answer') {
            return ['row' => $row, 'question' => null];
        }
        if (($q = $text($i['q'] ?? null, 200)) === null) {
            return null;
        }
        // What the child typed may be a name or a number to call. The words on a button are the site's own.
        $choice = ! empty($i['w']) ? Scrub::text($i['c'] ?? null, 80, $names) : $text($i['c'] ?? null, 80);
        $id = substr(sha1(implode("\n", [$subject, $lesson, $q, $text($i['o'] ?? null, 12) ?? ''])), 0, 20);

        return ['row' => ['question_id' => $id, 'choice' => $choice, 'correct' => (bool) ($i['y'] ?? false), 'attempt' => max(1, $int($i['n'] ?? 1, 20) ?? 1), 'ms' => $int($i['m'] ?? 0, 300000) ?? 0] + $row,
            'question' => ['id' => $id, 'subject_key' => $subject, 'lesson' => $lesson, 'title' => $text($i['h'] ?? null, 80), 'text' => $q,
                'right_answer' => ! empty($i['w']) ? null : $text($i['r'] ?? null, 80), 'seen_on' => $row['day']]];
    }

    /** Stores a batch and returns how many were new. The same batch again changes nothing. */
    public static function store(Student $student, array $items): int
    {
        $typed = array_filter($items, fn ($i) => is_array($i) && ! empty($i['w']));
        $names = $typed ? Scrub::names($student->user) : [];
        $rows = $questions = [];
        foreach (array_slice($items, 0, self::BATCH) as $i) {
            if (is_array($i) && ($x = self::clean($student, $i, $names)) && ! isset($rows[$x['row']['client_id']])) {
                $rows[$x['row']['client_id']] = $x['row'];
                if ($q = $x['question']) {
                    $questions[$q['id']] = ['right_answer' => $q['right_answer'] ?? $questions[$q['id']]['right_answer'] ?? null] + $q;
                }
            }
        }
        if (! $rows) {
            return 0;
        }

        return DB::transaction(function () use ($student, $rows, $questions) {
            // Two tabs of one child wait for each other here, so nothing below is counted twice.
            DB::table('students')->where('id', $student->id)->lockForUpdate()->value('id');
            $have = DB::table('answer_events')->where('student_id', $student->id)->whereIn('client_id', array_map('strval', array_keys($rows)))->pluck('client_id')->flip();
            $rows = array_filter($rows, fn ($r) => ! isset($have[$r['client_id']]));
            $today = DB::table('answer_events')->where('student_id', $student->id)->where('day', now(self::tz())->format('Y-m-d'))->count();
            if (! $rows || $today >= self::PER_DAY) {
                return 0;
            }
            DB::table('answer_events')->insert(array_values($rows));
            self::questions($questions);
            self::skills($student->id, $rows);
            foreach ($student->school_section_id ? $rows : [] as $r) {
                if ($r['kind'] === 'finish') {
                    SchoolTasks::practised($student, $r['subject_key'], $r['lesson'], $r['score'], Carbon::parse($r['at'], 'UTC'));
                }
            }

            return count($rows);
        }, 3);
    }

    private static function questions(array $questions): void
    {
        if (! $questions) {
            return;
        }
        $have = DB::table('answer_questions')->whereIn('id', array_map('strval', array_keys($questions)))->get()->keyBy('id');
        DB::table('answer_questions')->insertOrIgnore(array_values(array_filter($questions, fn ($q) => ! isset($have[$q['id']]))));
        foreach ($questions as $id => $q) {
            $old = $have[$id] ?? null;
            $set = $old ? array_filter(['right_answer' => $old->right_answer === null ? $q['right_answer'] : null, 'seen_on' => $q['seen_on'] > substr($old->seen_on, 0, 10) ? $q['seen_on'] : null]) : [];
            if ($set) {
                DB::table('answer_questions')->where('id', $id)->update($set);
            }
        }
    }

    private static function skills(int $student, array $rows): void
    {
        $by = [];
        foreach ($rows as $r) {
            if ($r['kind'] === 'answer') {
                $by[$r['subject_key']."\n".$r['lesson']][] = $r;
            }
        }
        foreach ($by as $list) {
            usort($list, fn ($a, $b) => $a['at'] <=> $b['at']);
            $key = ['student_id' => $student, 'subject_key' => $list[0]['subject_key'], 'lesson' => $list[0]['lesson']];
            $s = DB::table('student_skills')->where($key)->first();
            $first = array_filter($list, fn ($r) => $r['attempt'] === 1);
            $recent = substr(($s->recent ?? '').implode('', array_map(fn ($r) => $r['correct'] ? '1' : '0', $first)), -10);
            DB::table('student_skills')->updateOrInsert($key, ['answers' => ($s->answers ?? 0) + count($list), 'firsts' => ($s->firsts ?? 0) + count($first),
                'first_ok' => ($s->first_ok ?? 0) + count(array_filter($first, fn ($r) => $r['correct'])), 'recent' => $recent, 'level' => self::level($recent),
                'last_at' => max((string) ($s->last_at ?? ''), end($list)['at'])]);
        }
    }

    /**
     * The daily numbers, then the deletion of old answers. A day is always made again from all of its answers, so running this
     * twice changes nothing, and answers that arrive days late (no internet) are counted in the day they were given.
     */
    public static function roll(): array
    {
        $today = now(self::tz())->format('Y-m-d');
        $oldest = now(self::tz())->subDays(self::KEEP_DAYS)->format('Y-m-d');
        $max = (int) DB::table('answer_events')->max('id');
        $days = DB::table('answer_events')->where('id', '>', (int) Cache::get('answers.rolled_id', 0))->where('day', '>=', $oldest)->distinct()->orderBy('day')->pluck('day')
            ->push(now(self::tz())->subDay()->format('Y-m-d'))->map(fn ($d) => substr((string) $d, 0, 10))->unique()->filter(fn ($d) => $d <= $today)->values();
        foreach ($days as $d) {
            self::rollDay($d);
        }
        Cache::forever('answers.rolled_id', $max);
        Cache::forever('answers.rolled_at', now()->getTimestamp());
        $gone = 0;
        do { // in pieces: a long delete would hold up children who are answering now
            $n = DB::table('answer_events')->whereIn('id', DB::table('answer_events')->where('day', '<', $oldest)->orderBy('id')->limit(5000)->pluck('id'))->delete();
            $gone += $n;
        } while ($n === 5000);
        // Questions made of random numbers are met once and never again. Those with daily numbers of their own stay.
        $q = DB::table('answer_questions')->where('seen_on', '<', $oldest)->whereNotIn('id', DB::table('stat_question_day')->select('question_id'))->delete();

        return ['days' => $days->count(), 'deleted' => $gone, 'questions' => $q];
    }

    public static function rollDay(string $day): void
    {
        $sum = 'sum(case when kind = \'answer\' then 1 else 0 end) as answers, sum(case when kind = \'answer\' and attempt = 1 then 1 else 0 end) as firsts,'
            .' sum(case when kind = \'answer\' and attempt = 1 and correct = 1 then 1 else 0 end) as first_ok, coalesce(sum(ms), 0) as ms';
        $ev = fn () => DB::table('answer_events')->where('day', $day);
        $students = $ev()->groupBy('student_id')->selectRaw('student_id, '.$sum.', count(distinct case when kind = \'finish\' then '.self::concat().' end) as finishes')->get()
            ->map(fn ($r) => ['day' => $day] + (array) $r)->all();
        $lessons = $ev()->groupBy('subject_key', 'lesson')->selectRaw('subject_key, lesson, '.$sum.', count(distinct student_id) as students,'
            .' count(distinct case when kind = \'open\' then student_id end) as opens, count(distinct case when kind = \'finish\' then student_id end) as finishes')->get()
            ->map(fn ($r) => ['day' => $day] + (array) $r)->all();
        // A question one child met once says nothing about the question.
        $questions = $ev()->where('kind', 'answer')->groupBy('question_id')->havingRaw('count(distinct student_id) > 1')
            ->selectRaw('question_id, count(*) as answers, sum(case when attempt = 1 then 1 else 0 end) as firsts, sum(case when attempt = 1 and correct = 1 then 1 else 0 end) as first_ok')->get()->keyBy('question_id');
        $wrong = [];
        foreach ($questions->keys()->chunk(500) as $ids) {
            foreach ($ev()->where('kind', 'answer')->where('correct', false)->whereNotNull('choice')->whereIn('question_id', $ids->map(fn ($x) => (string) $x)->all())
                ->groupBy('question_id', 'choice')->selectRaw('question_id, choice, count(*) as n')->orderByRaw('count(*) desc')->orderBy('choice')->get() as $w) {
                $wrong[$w->question_id] ??= $w;
            }
        }
        $questions = $questions->map(fn ($q) => ['day' => $day] + (array) $q + ['top_wrong' => $wrong[$q->question_id]->choice ?? null, 'top_wrong_n' => $wrong[$q->question_id]->n ?? 0])->values()->all();
        DB::transaction(function () use ($day, $students, $lessons, $questions) {
            foreach (['stat_student_day' => $students, 'stat_lesson_day' => $lessons, 'stat_question_day' => $questions] as $table => $rows) {
                DB::table($table)->where('day', $day)->delete();
                foreach (array_chunk($rows, 200) as $c) {
                    DB::table($table)->insert($c);
                }
            }
        });
    }

    private static function concat(): string
    {
        return DB::getDriverName() === 'sqlite' ? "subject_key || '/' || lesson" : "concat(subject_key, '/', lesson)";
    }

    /** The nightly job does this. If the server's scheduler is off, the first batch of the day does it after its answer. */
    public static function rollIfLate(): void
    {
        if (now()->getTimestamp() - (int) Cache::get('answers.rolled_at', 0) > 30 * 3600 && Cache::add('answers.rolling', 1, 3600)) {
            app()->terminating(fn () => rescue(fn () => self::roll()));
        }
    }
}
