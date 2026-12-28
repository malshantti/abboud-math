<?php

namespace App\Support;

use App\Models\SchoolHomework;
use App\Models\SchoolSection;
use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * What a class teacher needs on one screen: this week, the skill the class needs, who to ask about, every student in every skill, homework.
 * Progress and minutes come from SchoolStats (what the devices sync), skills and first tries from the recorded answers (Answers).
 */
class ClassBoard
{
    /** Skills shown side by side. */
    public const COLUMNS = 12;

    /** Finishing one lesson this often in two weeks without learning it. */
    private const AGAIN = 3;

    /** The subject the screen opens on: the teacher's own when there is one only, else all. */
    public static function subjectOf(User $u, SchoolSection $section): ?string
    {
        $own = $u->school_role === 'manager' ? [] : array_filter(explode(',', (string) $section->teachers()->whereKey($u->id)->first()?->pivot->subjects));

        return count($own) === 1 ? reset($own) : null;
    }

    /** Lessons of these subjects in the order of the book: "g4-math\nU4L1" → [title, subject, code, id]. */
    public static function lessons(array $codes): array
    {
        $out = [];
        foreach ($codes as $code) {
            foreach (LiveContent::tree($code) as $u) {
                foreach ($u['hidden'] ? [] : $u['lessons'] as $l) {
                    if (! $l['hidden']) {
                        $out[$code."\n".$l['id']] = ['title' => $l['title'], 'subject' => SchoolStats::subjectName($code), 'code' => $code, 'id' => (string) $l['id']];
                    }
                }
            }
        }

        return $out;
    }

    /** The bank's id of a lesson of the site, or null when homework cannot name it. */
    public static function bankId(string $code, string $lesson): ?string
    {
        foreach (SchoolTasks::offered($code) as $u) {
            foreach ($u['les'] as $l) {
                if (SchoolTasks::siteLesson($code, $l['id']) === $lesson) {
                    return $l['id'];
                }
            }
        }

        return null;
    }

    public static function make(SchoolSection $section, ?string $subject = null): array
    {
        $stats = SchoolStats::section($section, $subject);
        $rows = $stats['rows']->sortBy('name')->values();
        $only = $stats['subject'];
        $codes = $only ? [$only] : array_keys($stats['subjects']);
        $ids = $rows->pluck('id')->all();
        $week = now(SchoolStats::tz())->subDays(6)->format('Y-m-d');
        $events = fn (string $from) => DB::table('answer_events')->whereIn('student_id', $ids)->where('day', '>=', $from)->whereIn('subject_key', $codes);

        // This week.
        $first = $events($week)->where('kind', '!=', 'open')->groupBy('student_id')
            ->selectRaw('student_id, sum(case when attempt = 1 then 1 else 0 end) as n, sum(case when attempt = 1 and correct = 1 then 1 else 0 end) as ok')->get()->keyBy('student_id');
        $min = $rows->mapWithKeys(fn ($r) => [$r['id'] => $only ? $r['subjects'][$only]['week_min'] : $r['week_min']]);
        $tries = (int) $first->sum('n');

        // Skills: only lessons the class can open now.
        $lessons = self::lessons($codes);
        $skills = [];
        foreach (DB::table('student_skills')->whereIn('student_id', $ids)->whereIn('subject_key', $codes)->get() as $s) {
            if (isset($lessons[$k = $s->subject_key."\n".$s->lesson])) {
                $skills[$k][$s->student_id] = $s;
            }
        }
        $names = $rows->pluck('name', 'id');
        $homework = SchoolHomework::where('school_section_id', $section->id)->whereIn('subject', $codes)->latest('id')->take(30)->get();
        $need = self::need($skills, $lessons, $names, $homework, $rows, $only);

        $done = $homework->reject(fn ($h) => $h->practice)->first();
        $doneRows = $done ? SchoolTasks::homeworkRows($done, $rows) : [];

        return [
            'n' => $rows->count(), 'subject' => $only, 'subjects' => $stats['subjects'], 'on' => Answers::on(),
            'learned' => $rows->filter(fn ($r) => isset($first[$r['id']]) || $min[$r['id']] > 0)->count(),
            'minutes' => $rows->count() ? (int) round($min->avg()) : 0,
            'first' => $tries >= Answers::ENOUGH ? (int) round(100 * $first->sum('ok') / $tries) : null,
            'last' => $done ? ['hw' => $done] + SchoolTasks::homeworkSummary($doneRows) : null,
            'need' => $need,
            'ask' => self::ask($rows, $skills, $lessons, $doneRows, $done, $events),
            'columns' => $columns = self::columns($skills, $lessons),
            'more' => count($skills) - count($columns),
            'rows' => self::rows($section, $rows, $only, $min, $skills, $columns),
            'homework' => $homework->take(6)->map(fn ($h) => ['hw' => $h, 'sum' => SchoolTasks::homeworkSummary(SchoolTasks::homeworkRows($h, $rows))])->all(),
        ];
    }

    /** The lesson most of the class has not learned yet, and the mistake most of them made in it. */
    private static function need(array $skills, array $lessons, Collection $names, Collection $homework, Collection $rows, ?string $only): ?array
    {
        $best = null;
        foreach ($skills as $k => $by) {
            $help = array_keys(array_filter($by, fn ($s) => (int) $s->level === 1));
            $some = array_keys(array_filter($by, fn ($s) => (int) $s->level === 2));
            $weight = 2 * count($help) + count($some);
            if (count($help) + count($some) >= 2 && $weight > ($best['weight'] ?? 0)) {
                $best = ['key' => $k, 'weight' => $weight, 'help' => $help, 'some' => $some];
            }
        }
        if (! $best) {
            return null;
        }
        $l = $lessons[$best['key']];
        $who = array_merge($best['help'], $best['some']);
        $wrong = DB::table('answer_events')->whereIn('student_id', $names->keys())->where('day', '>=', now()->subDays(60)->format('Y-m-d'))->where('subject_key', $l['code'])->where('lesson', $l['id'])
            ->where('kind', 'answer')->where('correct', false);
        $q = (clone $wrong)->groupBy('question_id')->selectRaw('question_id, count(distinct student_id) as n')->orderByRaw('count(distinct student_id) desc')->orderBy('question_id')->first();
        $mistake = null;
        if ($q && $q->n >= 2 && ($text = DB::table('answer_questions')->where('id', $q->question_id)->first(['text', 'right_answer']))) {
            $c = (clone $wrong)->where('question_id', $q->question_id)->whereNotNull('choice')->groupBy('choice')->selectRaw('choice, count(distinct student_id) as n')
                ->orderByRaw('count(distinct student_id) desc')->orderBy('choice')->first();
            $mistake = ['q' => $text->text, 'right' => $text->right_answer, 'n' => (int) $q->n, 'choice' => $c && $c->n >= 2 ? $c->choice : null, 'choice_n' => (int) ($c->n ?? 0)];
        }
        $bank = self::bankId($l['code'], $l['id']);
        $given = $homework->first(fn ($h) => $h->practice && $h->subject === $l['code'] && $h->items === [$bank] && (! $h->due_at || $h->due_at->isFuture()));

        return $l + ['n' => count($who), 'help' => $names->only($best['help'])->all(), 'some' => $names->only($best['some'])->all(), 'mistake' => $mistake, 'bank' => $bank,
            'given' => $given ? ['hw' => $given, 'sum' => SchoolTasks::homeworkSummary(SchoolTasks::homeworkRows($given, $rows))] : null];
    }

    /** The students of a section who have not learned a lesson yet: those a practice is for. */
    public static function behind(SchoolSection $section, string $code, string $lesson): array
    {
        return DB::table('student_skills')->whereIn('student_id', $section->students()->pluck('students.id'))->where('subject_key', $code)->where('lesson', $lesson)
            ->whereIn('level', [1, 2])->orderBy('student_id')->pluck('student_id')->map(fn ($x) => (int) $x)->all();
    }

    /** Inside a sentence two is one word: «درسين», not «٢ درسين». */
    private static function many(int $n, string $noun): string
    {
        return $n === 2 ? Ar::NOUNS[$noun][2] : Ar::count($n, $noun, true);
    }

    /** One reason for each student, the most pressing first. */
    private static function ask(Collection $rows, array $skills, array $lessons, array $doneRows, ?SchoolHomework $last, \Closure $events): array
    {
        $late = array_flip(array_column(array_filter($doneRows, fn ($r) => $r['state'] === 'late'), 'id'));
        $again = [];
        foreach ($events(now(SchoolStats::tz())->subDays(13)->format('Y-m-d'))->where('kind', 'finish')->groupBy('student_id', 'subject_key', 'lesson')->havingRaw('count(*) >= '.self::AGAIN)
            ->selectRaw('student_id, subject_key, lesson, count(*) as n')->orderByRaw('count(*) desc')->get() as $x) {
            $k = $x->subject_key."\n".$x->lesson;
            if (isset($lessons[$k]) && (int) ($skills[$k][$x->student_id]->level ?? 0) !== 3) {
                $again[$x->student_id] ??= [$lessons[$k]['title'], (int) $x->n];
            }
        }
        $weak = [];
        foreach ($skills as $k => $by) {
            foreach ($by as $id => $s) {
                if ((int) $s->level === 1) {
                    $weak[$id][] = $lessons[$k]['title'];
                }
            }
        }
        $out = [];
        foreach ($rows as $r) {
            $id = $r['id'];
            $why = match (true) {
                $r['status'] === 'never' => [200, 'لم يدخل الموقع بعد', true],
                $r['status'] === 'idle7' => [100 + min(90, $r['idle']), 'لم يدخل منذ '.self::many($r['idle'], 'يوم'), true],
                isset($again[$id]) => [80, 'أعاد «'.$again[$id][0].'» '.self::many($again[$id][1], 'مرة').' في أسبوعين، ولم يتقنه بعد', false],
                count($weak[$id] ?? []) >= 2 => [50 + min(20, count($weak[$id])), 'يحتاج عونًا في '.self::many(count($weak[$id]), 'درس').'، منها «'.$weak[$id][0].'»', false],
                isset($late[$id]) => [40, 'لم يسلّم «'.$last->title.'»', false],
                default => null,
            };
            if ($why) {
                $out[] = ['id' => $id, 'name' => $r['name'], 'rank' => $why[0], 'why' => $why[1], 'away' => $why[2]];
            }
        }
        usort($out, fn ($a, $b) => [$b['rank'], $a['name']] <=> [$a['rank'], $b['name']]);

        return $out;
    }

    /** The lessons most of the class worked on lately, in the order of the book. */
    private static function columns(array $skills, array $lessons): array
    {
        $lately = now()->subDays(30)->format('Y-m-d H:i:s');
        $rank = [];
        foreach ($skills as $k => $by) {
            $last = max(array_map(fn ($s) => (string) $s->last_at, $by));
            $rank[$k] = [$last >= $lately ? 1 : 0, count($by), $last];
        }
        arsort($rank);
        $keep = array_slice($rank, 0, self::COLUMNS, true);

        return array_intersect_key($lessons, $keep);
    }

    private static function rows(SchoolSection $section, Collection $rows, ?string $only, Collection $min, array $skills, array $columns): array
    {
        $stars = SchoolMotivation::effort($section, ...[...SchoolMotivation::week(), $rows]);

        return $rows->map(fn ($r) => ['id' => $r['id'], 'name' => $r['name'], 'done' => $r['done'], 'min' => $min[$r['id']], 'stars' => $stars[$r['id']]['stars'] ?? 0,
            // null: not started. 0: too few answers to say.
            'levels' => array_map(fn ($k) => isset($skills[$k][$r['id']]) ? (int) $skills[$k][$r['id']]->level : null, array_keys($columns))])->all();
    }

    /** One student's skills for the student's own page, those that need help first. */
    public static function student(Student $s, int $grade): array
    {
        $rows = DB::table('student_skills')->where('student_id', $s->id)->where('level', '>', 0)->orderBy('level')->orderByDesc('last_at')->get();
        $lessons = $rows->isEmpty() ? [] : self::lessons($rows->pluck('subject_key')->unique()->intersect(array_keys(SchoolStats::codes($grade)))->values()->all());

        return $rows->filter(fn ($r) => isset($lessons[$r->subject_key."\n".$r->lesson]))->map(fn ($r) => $lessons[$r->subject_key."\n".$r->lesson]
            + ['level' => (int) $r->level, 'pct' => (int) round(100 * substr_count($r->recent, '1') / strlen($r->recent)), 'of' => strlen($r->recent), 'last' => $r->last_at])->values()->all();
    }
}
