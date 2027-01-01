<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Student;
use App\Models\User;

/**
 * قريتي: the server twin of qaryati/village.js, with the same rules file
 * (backend/resources/village-rules.json, a copy of qaryati/village-rules.json made by tools/build-village-rules.cjs).
 * - Resources are never stored. Each comes from one subject of the student's grade: stone from math, water from science
 *   (life skills in grades 1-2), olive from Arabic, stamps from English. Mastered lessons (the subject engine's own rule),
 *   grade 3 unit reviews and finished «نراجع» reviews, plus the game's practice log bustan_village_log_v1
 *   (10 a first-try answer, 5 after a miss, at most 150 a subject and a UTC day). A device cannot add any.
 * - The ledger bustan_village_v1 keeps only spending: {version:1, ops:[{id,t,kind:'build',b,lv}], seen:{}}.
 *   An op counts when it is the next level of its building, the building's unit group is far enough, and its resource covers it.
 * - Grades 1-2 play the «hakoura» layout (4 plots), grades 3-8 the village (10 buildings).
 * - Open for staff always; for families when the admin turns it on (village_enabled, optionally limited to village_accounts);
 *   and for «game only» accounts (users.game_only) while village_free_enabled is on.
 */
class Village
{
    public const KEY = 'bustan_village_v1';

    public const LOG = 'bustan_village_log_v1';

    public const GRADES = [1, 2, 3, 4, 5, 6, 7, 8];

    public const RES = ['stone', 'water', 'olive', 'stamp'];

    private const SUBJ = ['math', 'science', 'life', 'arabic', 'english'];

    private const ID = '/^[\w-]{4,40}$/';

    private const SK = '/^[a-z0-9_]{1,24}$/';

    private const DAY = 86_400_000;

    private static ?array $rules = null;

    public static function rules(): array
    {
        return self::$rules ??= json_decode((string) file_get_contents(base_path('resources/village-rules.json')), true) ?: [];
    }

    /** The rules of one grade (3 when the grade has none). */
    public static function grade(int|string|null $g): array
    {
        $r = self::rules();

        return $r['grades'][(string) self::gradeNo($g)];
    }

    public static function gradeNo(int|string|null $g): int
    {
        return isset(self::rules()['grades'][(string) (int) $g]) ? (int) $g : 3;
    }

    /** [subject, group] of a building in this grade's layout, null for the guesthouse, false when not in the layout. */
    public static function place(string $b, int $grade): array|null|false
    {
        $l = self::rules()['layouts'][self::grade($grade)['stage']];

        return array_key_exists($b, $l) ? $l[$b] : false;
    }

    public static function resOf(string $b, int $grade): string
    {
        $p = self::place($b, $grade);

        return is_array($p) ? self::rules()['res'][$p[0]] : 'stone';
    }

    private static function zero(): array
    {
        return ['stone' => 0, 'water' => 0, 'olive' => 0, 'stamp' => 0];
    }

    /** Is the village open for this account? */
    public static function on(?User $user): bool
    {
        if (! $user || $user->isDisabled()) {
            return false;
        }
        if ($user->isStaff()) {
            return true;
        }
        if ($user->game_only && Setting::flag('village_free_enabled')) {
            return true;
        }
        if (! Setting::flag('village_enabled')) {
            return false;
        }
        $list = array_values(array_filter(array_map(fn ($l) => mb_strtolower(trim($l)), preg_split('/[\r\n,]+/', Setting::get('village_accounts')) ?: [])));

        return $list === [] || in_array(mb_strtolower((string) $user->email), $list, true);
    }

    private static function obj(mixed $v): ?array
    {
        return is_array($v) && ($v === [] || ! array_is_list($v)) ? $v : null;
    }

    private static function num(mixed $v): bool
    {
        return (is_int($v) || is_float($v)) && is_finite((float) $v);
    }

    private static function int(mixed $v, int $a, int $b): bool
    {
        return is_int($v) && $v >= $a && $v <= $b;
    }

    private static function byTime(array $x, array $y): int
    {
        return $x['t'] <=> $y['t'] ?: strcmp($x['id'], $y['id']);
    }

    public static function parse(mixed $raw): array
    {
        if (is_array($raw)) {
            return self::obj($raw) ?? [];
        }
        if (! is_string($raw) || $raw === '') {
            return [];
        }

        return self::obj(json_decode($raw, true)) ?? [];
    }

    /** The subject engine's own rule (learner.js lessonStates): early a valid completion (or an old id of it), g3 80% / old mark / 70% before
     * the loop, core and sec 70% or a «mastered» skill, ui7m a «mastered» skill, ui7e the unit quiz at 80%. */
    public static function mastered(array $s, string $k, string $family = 'g3', array $alias = []): bool
    {
        $m = self::rules()['mastery'];
        $done = self::obj($s['done'] ?? null) ?? [];
        $v = $done[$k] ?? null;
        $sk = self::obj((self::obj($s['skills'] ?? null) ?? [])[$k] ?? null) ?? [];
        if ($family === 'early') {
            if (($s['version'] ?? null) !== 1) {
                return false;
            }
            $c = self::obj($s['completed'] ?? null) ?? [];
            $ok = function (string $id) use ($c) {
                $r = self::obj($c[$id] ?? null);

                return $r !== null && is_string($r['at'] ?? null) && $r['at'] !== '' && self::int($r['attempts'] ?? null, 1, 10000);
            };
            foreach (array_merge([$k], $alias[$k] ?? []) as $id) {
                if ($ok((string) $id)) {
                    return true;
                }
            }

            return false;
        }
        if ($family === 'ui7m') {
            return ($sk['status'] ?? null) === 'mastered';
        }
        if ($family === 'ui7e') {
            $q = self::obj((self::obj((self::obj($s['units'] ?? null) ?? [])[$k] ?? null) ?? [])['quiz'] ?? null);

            return $q !== null && self::num($q['best'] ?? null) && $q['best'] >= $m['ui7e'];
        }
        if ($family === 'core' || $family === 'sec') {
            return (self::num($v) && $v >= $m[$family]) || ($sk['status'] ?? null) === 'mastered';
        }
        if (self::num($v) && $v >= $m['g3']) {
            return true;
        }
        $seen = self::obj($s['seen'] ?? null);
        if ($seen && ! empty($seen['ms:'.$k])) {
            return true;
        }

        return ! self::num($s['ll'] ?? null) && self::num($v) && $v >= $m['legacy'];
    }

    /** The question log, read leniently: a bad entry is dropped alone, the newest maxLog stay. */
    public static function logNormalize(mixed $raw): array
    {
        $j = self::parse($raw);
        $out = [];
        $seen = [];
        foreach (is_array($j['q'] ?? null) && array_is_list($j['q']) ? $j['q'] : [] as $e) {
            if (! self::obj($e)) {
                continue;
            }
            $sj = array_key_exists('s', $e) && $e['s'] !== null ? $e['s'] : 'math';
            if (! is_string($e['id'] ?? null) || ! preg_match(self::ID, $e['id']) || isset($seen[$e['id']]) || ! in_array($sj, self::SUBJ, true)
                || ! self::int($e['t'] ?? null, 1, 100_000_000_000_000) || ! self::int($e['g'] ?? null, 1, 8) || ! self::int($e['u'] ?? null, 0, 30)
                || ! is_string($e['sk'] ?? null) || ! preg_match(self::SK, $e['sk']) || ! self::int($e['n'] ?? null, 0, 9) || ! self::int($e['ms'] ?? null, 0, 600_000)) {
                continue;
            }
            $seen[$e['id']] = true;
            $out[] = ['id' => $e['id'], 't' => $e['t'], 'g' => $e['g'], 's' => $sj, 'u' => $e['u'], 'sk' => $e['sk'], 'n' => $e['n'], 'ms' => $e['ms']];
        }
        usort($out, [self::class, 'byTime']);
        $max = self::rules()['maxLog'];

        return ['version' => 1, 'q' => count($out) > $max ? array_slice($out, -$max) : $out];
    }

    /** ProgressMerge for bustan_village_log_v1: union of the answers by id. */
    public static function logMerge(?string $old, ?string $new): ?string
    {
        if ($old === null || $new === null || $old === $new) {
            return null;
        }
        $a = self::logNormalize($old)['q'];
        $ids = array_flip(array_column($a, 'id'));
        $b = array_values(array_filter(self::logNormalize($new)['q'], fn ($e) => ! isset($ids[$e['id']])));

        return json_encode(self::logNormalize(['q' => array_merge($a, $b)]), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** Practice resources from the log for one grade, per subject, capped per subject and UTC day; first-try answers per subject group. */
    public static function practice(mixed $logRaw, int $grade): array
    {
        $p = self::rules()['earn']['practice'];
        $g = self::gradeNo($grade);
        $points = [];
        $days = [];
        $per = [];
        $first = [];
        foreach (self::logNormalize($logRaw)['q'] as $e) {
            if ($e['g'] !== $g) {
                continue;
            }
            $dk = $e['s'].':'.intdiv($e['t'], self::DAY);
            $gk = $e['s'].':'.$e['u'];
            $add = min($e['n'] === 0 ? $p['first'] : ($e['n'] <= $p['upto'] ? $p['later'] : 0), $p['daily'] - ($days[$dk] ?? 0));
            if ($add > 0) {
                $days[$dk] = ($days[$dk] ?? 0) + $add;
                $points[$e['s']] = ($points[$e['s']] ?? 0) + $add;
            }
            $per[$gk] = ($per[$gk] ?? 0) + 1;
            if ($e['n'] === 0) {
                $first[$gk] = ($first[$gk] ?? 0) + 1;
            }
        }

        return ['points' => $points, 'per' => $per, 'first' => $first, 'days' => $days];
    }

    /** Earned resources and per-subject group progress (overdue reviews are left to the device). $raws = [subject => raw save]. */
    public static function progress(array $raws, int $grade = 3, mixed $logRaw = null): array
    {
        $r = self::rules();
        $g = self::gradeNo($grade);
        $pr = self::practice($logRaw, $g);
        $earned = self::zero();
        $total = 0;
        $market = false;
        $subjects = [];
        foreach (self::grade($g)['subjects'] as $sj => $d) {
            $s = self::parse($raws[$sj] ?? null);
            $gone = self::obj($s['rgone'] ?? null) ?? [];
            $res = $r['res'][$sj];
            $ok = fn ($k) => self::mastered($s, (string) $k, $d['family'], $d['alias'] ?? []);
            $earned[$res] += $pr['points'][$sj] ?? 0;
            $subjects[$sj] = [];
            foreach ($d['units'] as $i => $u) {
                $lm = count(array_filter($u['lessons'], $ok));
                $steps = intdiv($pr['first'][$sj.':'.$i] ?? 0, $r['earn']['practice']['step']);
                $n = count($u['lessons']);
                $m = min($n, $lm + $steps);
                $rd = count(array_filter($u['reviews'], $ok));
                $rev = count(array_filter(array_merge($u['lessons'], $u['reviews']), fn ($k) => array_key_exists($k, $gone) && self::num($gone[$k]) && $gone[$k] > 0));
                $earned[$res] += $lm * $r['earn']['lesson'] + $rd * $r['earn']['unitReview'] + $rev * $r['earn']['review'];
                $total += $m;
                $market = $market || $rd > 0 || ($n > 0 && $steps >= min($n, $r['unlockCap']));
                $subjects[$sj][] = ['n' => $n, 'm' => $m, 'lessons' => $lm, 'steps' => $steps, 'reviews' => $rd, 'reviewed' => $rev];
            }
        }

        return ['grade' => $g, 'earned' => $earned, 'practice' => $pr['points'], 'mastered' => $total, 'market' => $market, 'subjects' => $subjects];
    }

    public static function unlocked(string $b, int $lv, array $prog): bool
    {
        $r = self::rules();
        $rule = $r['buildings'][$b] ?? null;
        if ($rule === null || $lv < 1 || $lv > count($r['cost'])) {
            return false;
        }
        $p = self::place($b, $prog['grade']);
        if ($p === false) {
            return false;
        }
        if (! empty($rule['market']) && ! $prog['market']) {
            return false;
        }
        if (isset($rule['total']) && is_array($rule['total'])) {
            return $prog['mastered'] >= ($rule['total'][$lv - 1] ?? 0);
        }
        $u = $prog['subjects'][$p[0]][$p[1]] ?? null;

        return $u !== null && $u['n'] > 0 && $u['m'] >= max(1, (int) ceil($r['unlock'][$lv - 1] * min($u['n'], $r['unlockCap'])));
    }

    public static function normalize(mixed $raw): array
    {
        $r = self::rules();
        $j = self::parse($raw);
        $ops = [];
        $seen = [];
        foreach (is_array($j['ops'] ?? null) && array_is_list($j['ops']) ? $j['ops'] : [] as $o) {
            if (! self::obj($o) || ! is_string($o['id'] ?? null) || ! preg_match(self::ID, $o['id']) || isset($seen[$o['id']])
                || ! is_int($o['t'] ?? null) || $o['t'] <= 0 || ! is_string($o['b'] ?? null)) {
                continue;
            }
            if (($o['kind'] ?? null) === 'deco') { // a decoration: once each, level 1
                if (array_key_exists($o['b'], $r['decor']) && ($o['lv'] ?? null) === 1) {
                    $seen[$o['id']] = true;
                    $ops[] = ['id' => $o['id'], 't' => $o['t'], 'kind' => 'deco', 'b' => $o['b'], 'lv' => 1];
                }

                continue;
            }
            if (($o['kind'] ?? null) !== 'build' || ! array_key_exists($o['b'], $r['buildings']) || ! is_int($o['lv'] ?? null) || $o['lv'] < 1 || $o['lv'] > count($r['cost'])) {
                continue;
            }
            $seen[$o['id']] = true;
            $ops[] = ['id' => $o['id'], 't' => $o['t'], 'kind' => 'build', 'b' => $o['b'], 'lv' => $o['lv']];
        }
        usort($ops, [self::class, 'byTime']);
        $ops = array_slice($ops, 0, $r['maxOps']);
        $se = self::obj($j['seen'] ?? null) ?? [];
        $seen = self::zero();
        foreach (self::RES as $res) {
            $v = $res === 'stone' && ! array_key_exists('stone', $se) ? ($se['earned'] ?? null) : ($se[$res] ?? null);
            if (is_int($v) && $v > 0) {
                $seen[$res] = $v;
            }
        }

        $g = self::obj($j['goal'] ?? null);
        $goal = $g && is_string($g['sk'] ?? null) && ($g['sk'] === '' || array_key_exists($g['sk'], $r['skills'])) && is_int($g['t'] ?? null) && $g['t'] > 0 ? ['sk' => $g['sk'], 't' => $g['t']] : null;

        return array_merge($j, ['version' => 1, 'ops' => $ops, 'seen' => $seen, 'goal' => $goal]);
    }

    public static function apply(array $ledger, array $prog): array
    {
        $r = self::rules();
        $levels = [];
        foreach ($r['buildings'] as $b => $rule) {
            $levels[$b] = (int) ($rule['start'] ?? 0);
        }
        $spent = self::zero();
        $accepted = [];
        $decor = [];
        $have = self::gradeRes($prog['grade']);
        foreach ($ledger['ops'] as $o) {
            if ($o['kind'] === 'deco') {
                $d = $r['decor'][$o['b']];
                if (in_array($o['b'], $decor, true) || ! in_array($d['res'], $have, true) || $spent[$d['res']] + $d['cost'] > $prog['earned'][$d['res']]) {
                    continue;
                }
                $spent[$d['res']] += $d['cost'];
                $decor[] = $o['b'];
                $accepted[] = $o['id'];

                continue;
            }
            if ($o['lv'] !== $levels[$o['b']] + 1 || ! self::unlocked($o['b'], $o['lv'], $prog)) {
                continue;
            }
            $res = self::resOf($o['b'], $prog['grade']);
            $c = $r['cost'][$o['lv'] - 1];
            if ($spent[$res] + $c > $prog['earned'][$res]) {
                continue;
            }
            $spent[$res] += $c;
            $levels[$o['b']] = $o['lv'];
            $accepted[] = $o['id'];
        }
        $balance = self::zero();
        foreach (self::RES as $res) {
            $balance[$res] = $prog['earned'][$res] - $spent[$res];
        }

        return ['levels' => $levels, 'spent' => $spent, 'balance' => $balance, 'accepted' => $accepted, 'decor' => $decor];
    }

    /** The resources a grade has: one per subject. */
    public static function gradeRes(int $grade): array
    {
        return array_values(array_unique(array_map(fn ($s) => self::rules()['res'][$s], array_keys(self::grade($grade)['subjects']))));
    }

    /** ProgressMerge for bustan_village_v1: union of ops by id, the larger "seen" per resource, the parents' newest goal. */
    public static function merge(?string $old, ?string $new): ?string
    {
        if ($old === null || $new === null || $old === $new) {
            return null;
        }
        $a = self::normalize($old);
        $b = self::normalize($new);
        $ids = array_flip(array_column($a['ops'], 'id'));
        $out = array_merge($b, $a, [
            'version' => 1,
            'ops' => array_merge($a['ops'], array_values(array_filter($b['ops'], fn ($o) => ! isset($ids[$o['id']])))),
            'seen' => array_combine(self::RES, array_map(fn ($res) => max($a['seen'][$res], $b['seen'][$res]), self::RES)),
            'goal' => $a['goal'] && $b['goal'] ? ($b['goal']['t'] > $a['goal']['t'] ? $b['goal'] : $a['goal']) : ($a['goal'] ?? $b['goal']), // the parents' newest choice
        ]);

        return json_encode(self::normalize($out), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private static function pct(array $a): int
    {
        return $a === [] ? 0 : (int) round(100 * count(array_filter($a, fn ($e) => $e['n'] === 0)) / count($a));
    }

    /** The parents' report from the question log alone (village.js report() counts the same numbers). $now in ms. */
    public static function report(mixed $logRaw, int $now, int $grade): array
    {
        $r = self::rules();
        $grade = self::gradeNo($grade);
        $all = array_values(array_filter(self::logNormalize($logRaw)['q'], fn ($e) => $e['g'] === $grade));
        $from = $now - 7 * self::DAY;
        $week = array_values(array_filter($all, fn ($e) => $e['t'] > $from));
        $by = [];
        foreach ($all as $e) {
            if (isset($r['skills'][$e['sk']])) {
                $by[$e['sk']][] = $e;
            }
        }
        $skills = [];
        foreach ($by as $k => $a) {
            $h = intdiv(count($a), 2);
            $old = self::pct(array_slice($a, 0, $h));
            $neu = self::pct(array_slice($a, $h));
            $skills[] = ['sk' => $k, 'name' => $r['skills'][$k]['n'], 'subject' => $r['skills'][$k]['s'], 'n' => count($a),
                'week' => count(array_filter($a, fn ($e) => $e['t'] > $from)), 'p' => self::pct($a), 'old' => $old, 'neu' => $neu,
                'trend' => count($a) >= 6 ? ($neu - $old >= 15 ? 1 : ($old - $neu >= 15 ? -1 : 0)) : 0];
        }
        usort($skills, fn ($x, $y) => $y['n'] <=> $x['n'] ?: strcmp($x['sk'], $y['sk']));
        $enough = array_values(array_filter($skills, fn ($s) => $s['n'] >= 4));
        $pick = function (array $list, callable $better) {
            $best = null;
            foreach ($list as $s) {
                if ($best === null || $better($s, $best)) {
                    $best = $s;
                }
            }

            return $best['sk'] ?? null;
        };

        $subjects = [];
        foreach ($week as $e) {
            $subjects[$e['s']] = ($subjects[$e['s']] ?? 0) + 1;
        }

        return ['grade' => $grade, 'days' => count(array_unique(array_map(fn ($e) => intdiv($e['t'], self::DAY), $week))),
            'questions' => count($week), 'first' => self::pct($week), 'minutes' => (int) round(array_sum(array_column($week, 'ms')) / 60000),
            'total' => count($all), 'subjects' => $subjects, 'skills' => $skills,
            'best' => $pick(array_filter($enough, fn ($s) => $s['p'] >= 65), fn ($s, $b) => $s['p'] > $b['p']),
            'weak' => $pick(array_filter($enough, fn ($s) => $s['p'] < 65), fn ($s, $b) => $s['p'] < $b['p']),
            'up' => $pick(array_filter($enough, fn ($s) => $s['trend'] > 0), fn ($s, $b) => $s['neu'] - $s['old'] > $b['neu'] - $b['old']),
            'enough' => count($all) >= 8];
    }

    private static function gradeOf(Student $student): int
    {
        return self::gradeNo($student->grade);
    }

    /** The raw saves of the student's subjects for their grade, and the log and ledger. */
    private static function rows(Student $student, int $g): array
    {
        $keys = array_map(fn ($d) => $d['key'], self::grade($g)['subjects']);
        $rows = $student->progress()->whereIn('key', array_merge(array_values($keys), [self::KEY, self::LOG]))->get()->keyBy('key');

        return [array_map(fn ($k) => $rows[$k]->value ?? null, $keys), $rows[self::KEY]->value ?? null, $rows[self::LOG]->value ?? null];
    }

    /** What the server knows about one student's village. */
    public static function state(Student $student): array
    {
        $g = self::gradeOf($student);
        [$raws, $ledgerRaw, $logRaw] = self::rows($student, $g);
        $prog = self::progress($raws, $g, $logRaw);
        $ledger = self::normalize($ledgerRaw);
        $st = self::apply($ledger, $prog);

        return ['grade' => $g, 'stage' => self::grade($g)['stage'], 'earned' => $prog['earned'], 'practice' => $prog['practice'],
            'spent' => $st['spent'], 'balance' => $st['balance'], 'mastered' => $prog['mastered'], 'market' => $prog['market'], 'levels' => $st['levels'], 'decor' => $st['decor'], 'goal' => $ledger['goal'],
            'ops' => count($ledger['ops']), 'accepted' => count($st['accepted'])];
    }

    /** «مشروع الصف»: one project a week that the whole class builds together (or the brothers and sisters of one family). */
    public const PROJECTS = [['id' => 'bridge', 'n' => 'جسر الوادي'], ['id' => 'threshing', 'n' => 'بيادر القرية'], ['id' => 'square', 'n' => 'ساحة العيد'], ['id' => 'spring', 'n' => 'عين المي']];

    /** First-try answers each member is asked for in a week; a member counts for at most twice that, so one child cannot carry the class. */
    public const PROJECT_PER = 20;

    /** The week (Monday 00:00 UTC) a time in ms falls in. */
    public static function weekOf(int $ms): int
    {
        return intdiv(intdiv($ms, self::DAY) + 3, 7);
    }

    /** First-try answers in the week, from one log. */
    public static function weekFirst(mixed $logRaw, int $week): int
    {
        return count(array_filter(self::logNormalize($logRaw)['q'], fn ($e) => $e['n'] === 0 && self::weekOf($e['t']) === $week));
    }

    /**
     * The student's shared project this week. The class is the first classroom the student joined; with none, the family's children
     * when there are two or more. Only counts go out: no classmate's name or answers.
     */
    public static function project(Student $student, ?int $now = null): array
    {
        $now ??= (int) floor(microtime(true) * 1000);
        $week = self::weekOf($now);
        $class = $student->classrooms()->orderBy('classroom_student.joined_at')->orderBy('classrooms.id')->first();
        if ($class) {
            $members = $class->students()->whereNull('students.archived_at')->pluck('students.id')->all();
            $kind = 'class';
        } else {
            $members = $student->user ? $student->user->students()->whereNull('archived_at')->pluck('id')->all() : [];
            $kind = 'family';
            if (count($members) < 2) {
                return ['kind' => 'none'];
            }
        }
        $members = array_slice($members, 0, 60);
        if (! in_array($student->id, $members, true)) {
            $members[] = $student->id;
        }
        $logs = \App\Models\StudentProgress::whereIn('student_id', $members)->where('key', self::LOG)->pluck('value', 'student_id');
        $total = 0;
        $mine = 0;
        foreach ($members as $id) {
            $n = self::weekFirst($logs[$id] ?? null, $week);
            $total += min($n, 2 * self::PROJECT_PER);
            if ($id === $student->id) {
                $mine = $n;
            }
        }
        $goal = count($members) * self::PROJECT_PER;
        $p = self::PROJECTS[$week % count(self::PROJECTS)];
        $duel = $kind === 'class' ? self::duel($class, $week) : null;

        return ['duel' => $duel, 'kind' => $kind, 'name' => $kind === 'class' ? $class->name : null, 'project' => $p['id'], 'title' => $p['n'], 'week' => $week,
            'members' => count($members), 'goal' => $goal, 'total' => min($total, $goal), 'mine' => $mine, 'done' => $total >= $goal,
            'ends' => (($week + 1) * 7 - 3) * self::DAY];
    }

    /**
     * «تحدّي ودّي»: each week every class is paired with another class of the same grade (the classes in id order, turned by the week,
     * then two by two; an odd one out has no partner that week). The score is first-try answers per student this week, so a small class
     * can win too. Only the grade of the other class goes out, never its name or its students.
     */
    public static function duel(\App\Models\Classroom $c, int $week): ?array
    {
        if (! $c->grade) {
            return null;
        }
        $ids = \App\Models\Classroom::where('grade', $c->grade)->whereHas('students')->orderBy('id')->limit(200)->pluck('id')->all();
        $n = count($ids);
        if ($n < 2) {
            return null;
        }
        $k = $week % $n;
        $order = array_merge(array_slice($ids, $k), array_slice($ids, 0, $k));
        $i = array_search($c->id, $order, true);
        if ($i === false || ($i ^ 1) >= $n) {
            return null;
        }
        $other = \App\Models\Classroom::find($order[$i ^ 1]);

        return ['mine' => self::classAvg($c, $week), 'them' => self::classAvg($other, $week), 'grade' => (int) $c->grade];
    }

    /** First-try answers per student this week, to one decimal (each student counts for at most twice the project share). */
    public static function classAvg(\App\Models\Classroom $c, int $week): float
    {
        $ids = $c->students()->whereNull('students.archived_at')->pluck('students.id')->all();
        if ($ids === []) {
            return 0.0;
        }
        $logs = \App\Models\StudentProgress::whereIn('student_id', $ids)->where('key', self::LOG)->pluck('value', 'student_id');
        $sum = 0;
        foreach ($ids as $id) {
            $sum += min(self::weekFirst($logs[$id] ?? null, $week), 2 * self::PROJECT_PER);
        }

        return round($sum / count($ids), 1);
    }

    /** «مشروع الصف» for the teacher's class page: the same numbers as the students see, with each student's first-try answers this week. */
    public static function classWeek(\App\Models\Classroom $c, ?int $now = null): ?array
    {
        $now ??= (int) floor(microtime(true) * 1000);
        $week = self::weekOf($now);
        $ids = $c->students()->whereNull('students.archived_at')->pluck('students.id')->all();
        $logs = \App\Models\StudentProgress::whereIn('student_id', $ids)->where('key', self::LOG)->pluck('value', 'student_id');
        if ($ids === [] || $logs->isEmpty()) {
            return null; // nobody in the class plays yet
        }
        $per = [];
        $total = 0;
        foreach (array_slice($ids, 0, 60) as $id) {
            $per[$id] = self::weekFirst($logs[$id] ?? null, $week);
            $total += min($per[$id], 2 * self::PROJECT_PER);
        }
        $goal = count($per) * self::PROJECT_PER;
        $p = self::PROJECTS[$week % count(self::PROJECTS)];

        return ['title' => $p['n'], 'goal' => $goal, 'total' => min($total, $goal), 'per' => $per, 'playing' => count(array_filter($per)), 'members' => count($per), 'duel' => self::duel($c, $week)];
    }

    public static function studentReport(Student $student, ?int $now = null): array
    {
        $row = $student->progress()->where('key', self::LOG)->first();

        return self::report($row->value ?? null, $now ?? (int) floor(microtime(true) * 1000), self::gradeOf($student));
    }
}
