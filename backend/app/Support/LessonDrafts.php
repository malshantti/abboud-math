<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Lessons being edited in the admin panel. Every save is a version of its own that never changes afterwards, so a save made on
 * top of an older one can be refused and compared, and any earlier version can be looked at or taken again.
 * Children see none of this until LiveContent::publishDraft().
 */
class LessonDrafts
{
    /** The lesson, or null if it is not on the site (any more) or its subject cannot be published. */
    public static function find(string $subject, string $id): ?object
    {
        if (! in_array($subject, LiveContent::READY, true)) {
            return null;
        }

        return DB::table('content_lessons as l')->join('content_subjects as s', 's.key', '=', 'l.subject_key')->leftJoin('content_units as u', 'u.id', '=', 'l.unit_id')
            ->where('l.key', $subject.'/'.$id)->whereNull('l.removed_at')->whereNull('s.removed_at')
            ->first(['l.key', 'l.subject_key', 'l.local_id', 'l.kind', 'l.title', 'l.hidden', 'l.made', 'l.site_version_id', 'l.live_version_id', 'l.draft_version_id', 's.shape', 'u.title as unit', 'u.hidden as unit_hidden']);
    }

    /** The version to go on from: the draft, or else what is published. */
    public static function current(object $lesson): int
    {
        return (int) ($lesson->draft_version_id ?: $lesson->live_version_id);
    }

    public static function version(object $lesson, int $id): ?object
    {
        return DB::table('content_versions as v')->leftJoin('users as u', 'u.id', '=', 'v.author_id')->where('v.id', $id)->where('v.lesson_key', $lesson->key)
            ->first(['v.id', 'v.no', 'v.origin', 'v.state', 'v.payload', 'v.attached', 'v.payload_hash', 'v.review_hash', 'v.submitted_at', 'v.created_at', 'v.published_at', 'u.name']);
    }

    public static function content(object $lesson, object $version): object
    {
        return LessonForm::lesson($version->payload, $version->attached, $lesson->kind, $lesson->key);
    }

    /** Differences between two versions of a lesson, or null if one of them is not there. */
    public static function diff(object $lesson, int $a, int $b): ?array
    {
        [$x, $y] = [self::version($lesson, $a), self::version($lesson, $b)];

        return $x && $y ? LessonForm::diff(self::content($lesson, $x), self::content($lesson, $y), $lesson->shape) : null;
    }

    /**
     * Saves what the editor sent as a new draft. $from: the version the editor was opened with. $seen: the newest version the
     * admin knows of; it differs from $from only after they were shown a newer save and chose to keep their own.
     *
     * @return array{version?:int,errors?:array<string,string>,conflict?:int}
     */
    public static function save(object $lesson, int $from, int $seen, array $sent, ?int $user): array
    {
        return DB::transaction(function () use ($lesson, $from, $seen, $sent, $user) {
            $lesson = self::lock($lesson);
            $current = self::current($lesson);
            if ($seen !== $current) {
                return ['conflict' => $current];
            }
            $base = self::version($lesson, $from);
            $site = self::version($lesson, (int) $lesson->site_version_id);
            if (! $base || ! $site) {
                throw new RuntimeException('تغيّر هذا الدرس منذ فتحت الصفحة. أعد فتحها ثم جرّب.');
            }
            $errors = [];
            $old = self::content($lesson, $base);
            $new = LessonForm::apply($old, $lesson->shape, $sent, $errors);
            if ($errors) {
                return ['errors' => $errors];
            }
            $payload = LessonForm::enc($new->data);
            if (! LiveContent::fits(json_decode($payload), json_decode($site->payload))) {
                throw new RuntimeException('ينقص هذا الدرس شيء موجود في درس الموقع، فلم يُحفظ. تأكّد أنك لم تترك قائمة فارغة.');
            }
            if ($lesson->made && $lesson->kind === 'section') {
                DB::table('content_lessons')->where('key', $lesson->key)->update(['title' => MadeLessons::sectionTitle($lesson->key, $new->data->section->t)]);
            }
            $attached = LessonForm::attach($base->attached, $old, $new);
            $hash = hash('sha256', $payload."\n".$attached);
            // Nothing new, or exactly what is published or on the site: point to that version instead of storing it again.
            foreach ([$current, (int) $lesson->live_version_id, (int) $lesson->site_version_id] as $id) {
                if (hash_equals((string) self::version($lesson, $id)?->payload_hash, $hash)) {
                    self::point($lesson, $id);

                    return ['version' => $id];
                }
            }
            $id = DB::table('content_versions')->insertGetId([
                'lesson_key' => $lesson->key, 'no' => 1 + (int) DB::table('content_versions')->where('lesson_key', $lesson->key)->max('no'), 'origin' => 'admin', 'state' => 'draft',
                'payload' => $payload, 'attached' => $attached, 'payload_hash' => $hash, 'review_hash' => 'admin:'.$hash, 'based_on' => $from, 'author_id' => $user, 'created_at' => now(), 'updated_at' => now(),
            ]);
            self::point($lesson, $id);

            return ['version' => $id];
        });
    }

    /** Goes on from an earlier version: it becomes the draft. $version null: leaves the draft for what is published. */
    public static function take(object $lesson, ?int $version, int $seen): void
    {
        DB::transaction(function () use ($lesson, $version, $seen) {
            $lesson = self::lock($lesson);
            if (self::current($lesson) !== $seen) {
                throw new RuntimeException('حُفظ تعديل آخر على هذا الدرس منذ فتحت الصفحة. راجعه أولًا.');
            }
            $version ??= (int) $lesson->live_version_id;
            $v = self::version($lesson, $version);
            $site = self::version($lesson, (int) $lesson->site_version_id);
            if (! $v || ! $site || ! LiveContent::fits(json_decode($v->payload), json_decode($site->payload))) {
                throw new RuntimeException('هذه النسخة لا تناسب درس الموقع الحالي، فلم تُستعمل.');
            }
            self::point($lesson, $version);
        });
    }

    /** Makes a version the draft; the published one is no draft. The version that was the draft stays, as an earlier one. */
    private static function point(object $lesson, int $version): void
    {
        $draft = $version === (int) $lesson->live_version_id ? null : $version;
        $was = $lesson->draft_version_id ? (int) $lesson->draft_version_id : null;
        if ($was === $draft && $draft !== null) {
            return;
        }
        if ($was !== null && $was !== $draft) {
            DB::table('content_versions')->where('id', $was)->where('state', 'draft')->update(['state' => 'archived', 'updated_at' => now()]);
        }
        if ($draft !== null) {
            DB::table('content_versions')->where('id', $draft)->update(['state' => 'draft', 'updated_at' => now()]);
        }
        DB::table('content_lessons')->where('key', $lesson->key)->update(['draft_version_id' => $draft, 'updated_at' => now()]);
    }

    private static function lock(object $lesson): object
    {
        DB::table('content_lessons')->where('key', $lesson->key)->lockForUpdate()->value('key');

        return self::find($lesson->subject_key, $lesson->local_id) ?? throw new RuntimeException('هذا الدرس لم يعد في الموقع.');
    }

    /** Where the lesson opens in the site's own page. */
    public static function hash(object $lesson): string
    {
        $id = $lesson->local_id;

        return match (true) {
            MadeLessons::isPlay($lesson->kind) => str_starts_with($lesson->kind, 'lab') ? '#/lab' : '#/play',
            $lesson->shape === 'G1_COURSE' => '#/home?l='.rawurlencode($id),
            $lesson->shape === 'G3' && $lesson->kind === 'basic' => '#/b/'.$id,
            $lesson->shape === 'CURR' => '#/lesson/'.$id,
            $lesson->shape === 'ENC' && $lesson->kind !== 'unit' => '#/f/'.$id,
            default => '#/u/'.str_replace(':', '/', $id),
        };
    }
}
