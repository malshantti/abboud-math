<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Teachers' review of the lessons. A reviewer sees the subjects given to them and nothing else; what they decide is about one
 * version of a lesson, so any later change to the lesson cancels an approval.
 *
 * A decision is written only by decide(), for a signed-in person. import() stores the results of automatic checks, which have a
 * track and statuses of their own: they are shown as notes and never count as a review.
 */
class Reviews
{
    /** State of a lesson => its name in the panel. */
    public const STATES = ['waiting' => 'تنتظر المراجعة', 'changes' => 'طُلب تعديلها', 'stale' => 'تغيّرت بعد الاعتماد', 'approved' => 'معتمدة'];

    /** What a reviewer confirms to approve a lesson. */
    public const CHECKS = [
        'answers' => 'راجعت كل سؤال وجوابه، والأجوبة صحيحة', 'book' => 'الدرس يطابق الكتاب، ورقم الصفحة صحيح',
        'language' => 'اللغة سليمة وواضحة', 'age' => 'الشرح والأسئلة تناسب عمر الطفل',
    ];

    public const VERDICTS = ['fix' => 'يحتاج تعديلًا', 'wrong' => 'خطأ'];

    public const AUTO = ['ai_reviewed', 'ai_flagged'];

    private const MAX_COMMENTS = 200;

    // ———— Who may review what ————

    /** @return list<string> the subjects this person may review, in the site's order */
    public static function subjects(User $u): array
    {
        if ($u->isDisabled() || ! ($u->isAdminRole() || $u->isReviewer())) {
            return [];
        }
        $q = DB::table('content_subjects')->whereNull('removed_at')->whereIn('key', LiveContent::READY)->orderBy('sort');
        if (! $u->isAdminRole()) {
            $q->whereIn('key', DB::table('reviewer_assignments')->where('user_id', $u->id)->whereNull('revoked_at')->select('subject_key'));
        }

        return $q->pluck('key')->all();
    }

    /** Gives a reviewer exactly these subjects. A subject taken away stays in the table with the time it was taken. */
    public static function assign(User $reviewer, array $subjects, ?int $by): void
    {
        DB::transaction(function () use ($reviewer, $subjects, $by) {
            $have = DB::table('reviewer_assignments')->where('user_id', $reviewer->id)->whereNull('revoked_at')->lockForUpdate()->pluck('subject_key')->all();
            DB::table('reviewer_assignments')->where('user_id', $reviewer->id)->whereNull('revoked_at')->whereNotIn('subject_key', $subjects)->update(['revoked_at' => now(), 'updated_at' => now()]);
            foreach (array_diff(array_unique($subjects), $have) as $key) {
                DB::table('reviewer_assignments')->insert(['user_id' => $reviewer->id, 'subject_key' => $key, 'assigned_by' => $by, 'created_at' => now(), 'updated_at' => now()]);
            }
        });
    }

    // ———— Lessons and their state ————

    /**
     * The lessons to review in these subjects, in the site's order, each with the version to look at: a draft the admin has
     * sent for review, or else what children see now. Drafts that were not sent and hidden lessons are not in the list.
     *
     * @return Collection<string,object>
     */
    public static function lessons(array $subjects, ?string $only = null): Collection
    {
        $rows = DB::table('content_lessons as l')->join('content_subjects as s', 's.key', '=', 'l.subject_key')->leftJoin('content_units as u', 'u.id', '=', 'l.unit_id')
            ->leftJoin('content_versions as d', fn ($j) => $j->on('d.id', '=', 'l.draft_version_id')->whereNotNull('d.submitted_at'))
            ->leftJoin('content_versions as p', 'p.id', '=', 'l.live_version_id')
            ->whereIn('l.subject_key', $subjects)->whereNull('l.removed_at')->whereNull('s.removed_at')
            ->where(fn ($q) => $q->whereNotNull('d.id')->orWhere(fn ($q) => $q->whereNotNull('p.id')->where('l.hidden', false)->where(fn ($q) => $q->whereNull('u.id')->orWhere('u.hidden', false))))
            ->when($only !== null, fn ($q) => $q->where('l.key', $only))
            ->orderBy('s.sort')->orderByRaw('case when u.id is null then 1 else 0 end')->orderBy('u.sort')->orderBy('l.sort')
            ->get(['l.key', 'l.subject_key', 'l.local_id', 'l.title', 'l.book_page', 'l.site_version_id', 'u.title as unit', 'u.part',
                'd.id as draft', 'd.payload_hash as draft_hash', 'd.review_hash as draft_review', 'd.submitted_at', 'p.id as live', 'p.payload_hash as live_hash', 'p.review_hash as live_review'])
            ->keyBy('key');
        $events = DB::table('review_events')->whereIn('subject_key', $subjects)->when($only !== null, fn ($q) => $q->where('lesson_key', $only))->orderBy('id')
            ->get(['id', 'lesson_key', 'version_id', 'payload_hash', 'review_hash', 'track', 'status', 'actor_name', 'actor_role', 'created_at'])->groupBy('lesson_key');
        foreach ($rows as $key => $l) {
            [$l->version, $l->hash, $l->review] = $l->draft ? [(int) $l->draft, $l->draft_hash, $l->draft_review] : [(int) $l->live, $l->live_hash, $l->live_review];
            [$l->state, $l->event] = self::state($l->hash, $l->review, $events[$key] ?? collect());
            $l->flagged = ($events[$key] ?? collect())->contains(fn ($e) => $e->track === 'auto' && $e->status === 'ai_flagged' && $e->review_hash === $l->review);
            if ($l->version !== (int) $l->site_version_id) {
                $l->title = LiveContent::title($l->version) ?? $l->title;
            }
        }

        return $rows;
    }

    /**
     * What people have decided about these words. The newest decision about exactly this version counts; when there is none, an
     * earlier approval was cancelled by a change, and a lesson changed after someone asked for it waits for another look.
     *
     * @return array{0:string,1:?object}
     */
    private static function state(string $hash, string $review, Collection $events): array
    {
        $human = $events->where('track', 'human');
        if ($e = $human->last(fn ($e) => $e->payload_hash === $hash && $e->review_hash === $review)) {
            return [$e->status, $e];
        }
        $e = $human->last();

        return [$e && $e->status === 'approved' ? 'stale' : 'waiting', $e];
    }

    /** One lesson with its state, if this person may review it now. */
    public static function lesson(User $u, string $subject, string $id): ?object
    {
        return in_array($subject, self::subjects($u), true) ? self::lessons([$subject], $subject.'/'.$id)->first() : null;
    }

    /** What people decided about any version of the lesson, newest first, each with its notes. */
    public static function history(string $lesson): Collection
    {
        $notes = DB::table('review_comments')->where('lesson_key', $lesson)->orderBy('id')->get()->groupBy('event_id');

        return DB::table('review_events')->where('lesson_key', $lesson)->where('track', 'human')->orderByDesc('id')->get()->each(fn ($e) => $e->comments = $notes[$e->id] ?? collect());
    }

    /** What automatic checks said about the lesson, newest first. $review: the hash of the version looked at now. */
    public static function automatic(string $lesson, string $review): Collection
    {
        return DB::table('review_events')->where('lesson_key', $lesson)->where('track', 'auto')->orderByDesc('id')->get(['id', 'status', 'severity', 'note', 'review_hash', 'created_at'])
            ->each(fn ($e) => $e->current = $e->review_hash === $review);
    }

    /** What was decided about one version, for the page where the admin edits it. */
    public static function about(object $version, string $lesson): array
    {
        $events = DB::table('review_events')->where('lesson_key', $lesson)->where('track', 'human')->orderBy('id')->get();
        [$state, $event] = self::state($version->payload_hash, $version->review_hash, $events);

        return ['state' => $state, 'event' => $event, 'open' => DB::table('review_comments as c')->join('review_events as e', 'e.id', '=', 'c.event_id')->where('c.lesson_key', $lesson)->whereNull('c.resolved_at')
            ->orderBy('c.id')->get(['c.id', 'c.at', 'c.place', 'c.verdict', 'c.body', 'c.created_at', 'e.actor_name'])];
    }

    /** Subject => how many lessons are in each state, and the last decision there. */
    public static function totals(array $subjects): array
    {
        $out = array_fill_keys($subjects, array_fill_keys(array_keys(self::STATES), 0) + ['all' => 0, 'last' => null]);
        foreach (self::lessons($subjects) as $l) {
            $s = &$out[$l->subject_key];
            $s['all']++;
            $s[$l->state]++;
            if ($l->event && (! $s['last'] || $l->event->id > $s['last']->id)) {
                $s['last'] = $l->event;
            }
            unset($s);
        }

        return $out;
    }

    /** Notes of reviewers that the admin has not dealt with yet, for the menu. */
    public static function open(): int
    {
        return (int) rescue(fn () => DB::table('review_comments')->whereNull('resolved_at')->distinct()->count('lesson_key'), 0, false);
    }

    // ———— Decisions ————

    /**
     * Writes one decision. $version and $hash are what the person had on the screen: if the lesson has changed since, nothing
     * is written. $notes: [['at' => place in the lesson or null, 'verdict' => fix|wrong, 'body' => words]].
     */
    public static function decide(User $u, string $subject, string $id, int $version, string $hash, string $status, array $checks, ?string $note, array $notes): void
    {
        DB::transaction(function () use ($u, $subject, $id, $version, $hash, $status, $checks, $note, $notes) {
            DB::table('content_lessons')->where('key', $subject.'/'.$id)->lockForUpdate()->value('key');
            $l = self::lesson($u, $subject, $id) ?? throw new RuntimeException('هذا الدرس لم يعد في قائمتك.');
            if ($l->version !== $version || ! hash_equals($l->hash, $hash)) {
                throw new RuntimeException('تغيّر هذا الدرس بعد أن فتحته، فلم يُحفظ قرارك. هذه هي النسخة الجديدة: راجعها ثم قرّر.');
            }
            $note = trim((string) $note);
            if ($status === 'approved') {
                if ($notes) {
                    throw new RuntimeException('كتبت ملاحظات على الدرس. اطلب التعديل، أو احذف الملاحظات ثم اعتمد.');
                }
                if (array_diff(array_keys(self::CHECKS), $checks)) {
                    throw new RuntimeException('أكّد النقاط الأربع كلها قبل الاعتماد.');
                }
                if (! $u->isReviewer() && $note === '') {
                    throw new RuntimeException('اكتب لماذا تعتمد الدرس بنفسك من غير مدقق.');
                }
            } elseif ($status !== 'changes') {
                throw new RuntimeException('اختر: اعتماد أو طلب تعديل.');
            } elseif (! $notes && $note === '') {
                throw new RuntimeException('اكتب ما المطلوب تعديله، ولو في ملاحظة واحدة.');
            }
            if (count($notes) > self::MAX_COMMENTS) {
                throw new RuntimeException('الملاحظات كثيرة. أرسل جزءًا منها الآن.');
            }
            $places = $notes ? LessonReading::places(self::parts($l)) : [];
            $now = now();
            $event = DB::table('review_events')->insertGetId([
                'lesson_key' => $l->key, 'subject_key' => $subject, 'version_id' => $version, 'payload_hash' => $l->hash, 'review_hash' => $l->review,
                'track' => 'human', 'status' => $status, 'actor_id' => $u->id, 'actor_name' => mb_substr($u->name, 0, 120), 'actor_role' => $u->isReviewer() ? 'reviewer' : 'admin',
                'checks' => $status === 'approved' ? json_encode(array_keys(self::CHECKS)) : null, 'note' => $note === '' ? null : $note, 'created_at' => $now,
            ]);
            foreach ($notes as $n) {
                $at = $n['at'] ?? null;
                if ($at !== null && ! isset($places[$at])) {
                    throw new RuntimeException('إحدى الملاحظات على مكان غير موجود في الدرس. حدّث الصفحة ثم أعد كتابتها.');
                }
                DB::table('review_comments')->insert(['event_id' => $event, 'lesson_key' => $l->key, 'at' => $at, 'place' => mb_substr($at === null ? 'الدرس كله' : $places[$at], 0, 200),
                    'verdict' => $n['verdict'], 'body' => $n['body'], 'created_at' => $now, 'updated_at' => $now]);
            }
        });
    }

    /** The admin has dealt with a note, or takes that back. The note itself stays. */
    public static function resolve(int $comment, bool $done, int $by): ?object
    {
        DB::table('review_comments')->where('id', $comment)->update($done ? ['resolved_by' => $by, 'resolved_at' => now(), 'updated_at' => now()] : ['resolved_by' => null, 'resolved_at' => null, 'updated_at' => now()]);

        return DB::table('review_comments')->where('id', $comment)->first();
    }

    /** Sends a draft for review: until then only the admin sees it. $version: the draft the admin had on the screen. */
    public static function submit(object $lesson, int $version): void
    {
        $n = DB::table('content_versions')->where('id', $version)->where('lesson_key', $lesson->key)
            ->whereExists(fn ($q) => $q->from('content_lessons')->where('key', $lesson->key)->where('draft_version_id', $version)->selectRaw('1'))
            ->update(['submitted_at' => now(), 'updated_at' => now()]);
        if (! $n) {
            throw new RuntimeException('حُفظ تعديل آخر على هذا الدرس منذ فتحت الصفحة. راجعه أولًا.');
        }
    }

    /** The words of the version to review, ready to be read. */
    public static function parts(object $l): array
    {
        $found = LessonDrafts::find($l->subject_key, $l->local_id);
        $v = $found ? LessonDrafts::version($found, $l->version) : null;
        if (! $v) {
            throw new RuntimeException('هذا الدرس لم يعد في الموقع.');
        }

        return LessonReading::of(LessonForm::model(LessonDrafts::content($found, $v), $found->shape), LessonMedia::dir($l->subject_key));
    }

    // ———— Automatic checks ————

    /**
     * Stores records of automatic checks (JSON files, bustan-review-auto/1). Each is stored once, whatever is run again.
     *
     * @return array{new:int,same:int,current:int}
     */
    public static function import(array $file, bool $write = true): array
    {
        if (($file['schema'] ?? null) !== 'bustan-review-auto/1' || ! is_array($file['records'] ?? null)) {
            throw new RuntimeException('Not a file of automatic review records');
        }
        $lessons = DB::table('content_lessons as l')->join('content_versions as v', 'v.id', '=', 'l.site_version_id')->pluck('v.review_hash', 'l.key');
        $rows = [];
        foreach ($file['records'] as $r) {
            $id = $r['id'] ?? null;
            if (! is_string($id) || $id === '' || strlen($id) > 160 || isset($rows[$id]) || ! isset($lessons[$r['key'] ?? ''])) {
                throw new RuntimeException('Record '.json_encode($id).': no id of its own, or its lesson is not in the database');
            }
            if (! in_array($r['status'] ?? null, self::AUTO, true) || ! in_array($r['reviewer']['kind'] ?? null, ['ai', 'tool'], true)) {
                throw new RuntimeException("Record $id is not the result of an automatic check");
            }
            $rows[$id] = ['lesson_key' => $r['key'], 'subject_key' => explode('/', $r['key'])[0], 'review_hash' => (string) $r['contentHash'], 'track' => 'auto', 'status' => $r['status'],
                'actor_name' => mb_substr((string) ($r['reviewer']['agent'] ?? 'auto'), 0, 120), 'actor_role' => 'auto', 'note' => $r['note'] ?? null, 'severity' => $r['severity'] ?? null, 'source' => $id,
                'created_at' => $r['at'].' 00:00:00'];
        }

        return DB::transaction(function () use ($rows, $lessons, $write) {
            $have = [];
            foreach (array_chunk(array_keys($rows), 200) as $ids) {
                $have += DB::table('review_events')->whereIn('source', $ids)->pluck('id', 'source')->all();
            }
            $new = array_diff_key($rows, $have);
            if ($write) {
                foreach (array_chunk(array_values($new), 40) as $chunk) {
                    DB::table('review_events')->insert($chunk);
                }
            }

            return ['new' => count($new), 'same' => count($have), 'current' => count(array_filter($rows, fn ($r) => $lessons[$r['lesson_key']] === $r['review_hash']))];
        });
    }
}
